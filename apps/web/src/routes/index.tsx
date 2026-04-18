import { useMemo, useState } from 'react';
import { createFileRoute, Link, redirect } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import {
  Download,
  MoreHorizontal,
  Pencil,
  Plus,
  SquareArrowOutUpRight,
  Trash2,
  TreePine,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { NewTreeDialog } from '@/components/new-tree-dialog';
import { RenameTreeDialog } from '@/components/rename-tree-dialog';
import { EmptyTreeState } from '@/components/empty-tree-state';
import { ActivityList, type ActivityEntry } from '@/components/activity-list';
import { meQuery } from '@/queries/me';
import {
  peopleQuery,
  treesQuery,
  useDeleteTree,
  userActivityQuery,
} from '@/queries/trees';
import { gedcomExportUrl } from '@/lib/sync';
import { cn } from '@/lib/utils';

export const Route = createFileRoute('/')({
  beforeLoad: async ({ context: { queryClient } }) => {
    const me = await queryClient.fetchQuery(meQuery);
    if (!me) throw redirect({ to: '/login', search: { redirect: '/' } });
  },
  component: HomePage,
});

function greeting() {
  const hr = new Date().getHours();
  if (hr < 5) return 'God natt';
  if (hr < 10) return 'God morgen';
  if (hr < 17) return 'God ettermiddag';
  return 'God kveld';
}

function relDate(d: Date) {
  const diff = Date.now() - d.getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  if (days < 1) return 'i dag';
  if (days < 2) return 'i går';
  if (days < 7) return `for ${days} dager siden`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `for ${weeks} uke${weeks === 1 ? '' : 'r'} siden`;
  const months = Math.floor(days / 30);
  if (months < 12) return `for ${months} måned${months === 1 ? '' : 'er'} siden`;
  return `for ${Math.floor(days / 365)} år siden`;
}

function extractYear(raw: string | null): number | null {
  if (!raw) return null;
  const m = raw.match(/(\d{4})/);
  return m ? Number(m[1]) : null;
}

function HomePage() {
  const me = useQuery(meQuery);
  const trees = useQuery(treesQuery);
  const activity = useQuery(userActivityQuery);
  const deleteTree = useDeleteTree();

  const [creating, setCreating] = useState(false);
  const [toDelete, setToDelete] = useState<{ id: string; name: string } | null>(null);
  const [toRename, setToRename] = useState<{ id: string; name: string } | null>(null);

  const userName = me.data?.user?.name?.split(' ')[0] ?? 'der';
  const activeList = (trees.data ?? []).slice().sort((a, b) => {
    const au = new Date(a.updatedAt).getTime();
    const bu = new Date(b.updatedAt).getTime();
    return bu - au;
  });
  const hero = activeList[0];
  const rest = activeList.slice(1);

  const heroPeople = useQuery({ ...peopleQuery(hero?.id ?? ''), enabled: !!hero });
  const heroStats = useMemo(() => {
    const rows = heroPeople.data ?? [];
    if (rows.length === 0) return null;
    const years: number[] = [];
    for (const r of rows) {
      const b = extractYear(r.birthDate);
      const d = extractYear(r.deathDate);
      if (b) years.push(b);
      if (d) years.push(d);
    }
    const minYear = years.length ? Math.min(...years) : null;
    const maxYear = years.length ? Math.max(...years) : null;
    return {
      people: rows.length,
      minYear,
      maxYear,
    };
  }, [heroPeople.data]);

  const activityEntries: ActivityEntry[] = useMemo(() => {
    return (activity.data ?? []).map((a) => ({
      id: a.id,
      treeId: a.treeId,
      treeName: a.treeName,
      entityKind: a.entityKind,
      targetName: a.targetName,
      changedFields: a.changedFields,
      at: a.at,
      actorName: a.actorName,
      actorEmail: a.actorEmail,
    }));
  }, [activity.data]);

  const lastUpdatedSummary = hero ? relDate(new Date(hero.updatedAt)) : null;

  if (!trees.isLoading && activeList.length === 0) {
    return (
      <div className="flex flex-1 flex-col px-8 py-10">
        <header className="mb-10 space-y-2">
          <h1 className="font-serif text-5xl tracking-tight">
            {greeting()}, {userName}.
          </h1>
          <p className="text-base text-muted-foreground">
            Du har ingen trær ennå — la oss begynne.
          </p>
        </header>
        <EmptyTreeState onCreate={() => setCreating(true)} />
        <NewTreeDialog open={creating} onOpenChange={setCreating} />
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col px-8 py-10">
      <header className="mb-10 space-y-2">
        <h1 className="font-serif text-5xl tracking-tight">
          {greeting()}, {userName}.
        </h1>
        {lastUpdatedSummary && (
          <p className="max-w-2xl text-base text-muted-foreground">
            Sist oppdatert {lastUpdatedSummary}.
            {hero && ` ${hero.name} er det siste treet du jobbet i.`}
          </p>
        )}
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr,360px]">
        <div className="space-y-10">
          {hero && (
            <div className="group relative overflow-hidden rounded-2xl bg-primary p-8 text-primary-foreground shadow-sm transition-shadow hover:shadow-md">
              <Link
                to="/trees/$treeId/canvas"
                params={{ treeId: hero.id }}
                className="flex min-h-[280px] flex-col justify-between gap-8"
              >
                <div className="text-xs font-semibold uppercase tracking-[0.2em] text-primary-foreground/70">
                  Hovedtre
                </div>
                <div className="space-y-4">
                  <h2 className="font-serif text-5xl tracking-tight">{hero.name}</h2>
                  {heroStats && heroStats.people > 0 && (
                    <p className="max-w-lg text-sm text-primary-foreground/90">
                      {heroStats.people} {heroStats.people === 1 ? 'person' : 'personer'}
                      {heroStats.minYear && heroStats.maxYear && (
                        <> fra {heroStats.minYear} til {heroStats.maxYear}</>
                      )}
                      .
                    </p>
                  )}
                  {hero.description && (
                    <p className="max-w-lg text-sm text-primary-foreground/80">
                      {hero.description}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-x-6 gap-y-1 pt-3 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-primary-foreground/80">
                    {heroStats && heroStats.people > 0 && (
                      <span>{heroStats.people} Personer</span>
                    )}
                    {heroStats?.minYear && heroStats.maxYear && (
                      <span>
                        {heroStats.minYear} — {heroStats.maxYear === new Date().getFullYear() ? 'I dag' : heroStats.maxYear}
                      </span>
                    )}
                    <span>v{hero.version}</span>
                    <span>GEDCOM {hero.gedcomVersion}</span>
                  </div>
                </div>
              </Link>
              <div className="absolute right-3 top-3">
                <TreeActionsMenu
                  treeId={hero.id}
                  onRename={() => setToRename({ id: hero.id, name: hero.name })}
                  onDelete={() => setToDelete({ id: hero.id, name: hero.name })}
                  variant="light"
                />
              </div>
            </div>
          )}

          <section>
            <div className="mb-4">
              <h2 className="font-serif text-3xl tracking-tight">Alle trær</h2>
            </div>
            <div className="grid grid-cols-1 gap-3">
              {rest.map((t) => (
                <div
                  key={t.id}
                  className="group relative flex flex-col gap-4 rounded-xl border bg-card p-5 shadow-sm transition-colors hover:border-primary/40"
                >
                  <Link
                    to="/trees/$treeId/canvas"
                    params={{ treeId: t.id }}
                    className="flex flex-col gap-3"
                  >
                    <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                      Oppdatert {relDate(new Date(t.updatedAt))}
                    </div>
                    <div>
                      <div className="font-serif text-xl tracking-tight">{t.name}</div>
                      {t.description ? (
                        <div className="text-sm text-muted-foreground">{t.description}</div>
                      ) : (
                        <div className="text-sm text-muted-foreground">—</div>
                      )}
                    </div>
                    <div className="pt-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                      v{t.version} · GEDCOM {t.gedcomVersion}
                    </div>
                  </Link>
                  <div className="absolute right-2 top-2">
                    <TreeActionsMenu
                      treeId={t.id}
                      onRename={() => setToRename({ id: t.id, name: t.name })}
                      onDelete={() => setToDelete({ id: t.id, name: t.name })}
                    />
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={() => setCreating(true)}
                className="flex min-h-[88px] items-center justify-center gap-2 rounded-xl border border-dashed bg-card/40 text-sm font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:bg-card hover:text-foreground"
              >
                <Plus className="size-4" />
                Nytt tre
              </button>

              {rest.length === 0 && !hero && trees.isLoading && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <TreePine className="size-4" />
                  Laster trær...
                </div>
              )}
            </div>
          </section>
        </div>

        <aside className="space-y-4">
          <div className="rounded-xl border bg-card p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                Siste aktivitet
              </h3>
              <Link
                to="/aktivitet"
                className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground transition-colors hover:text-foreground"
              >
                Se alt
                <SquareArrowOutUpRight className="size-2.5" />
              </Link>
            </div>
            <ActivityList
              entries={activityEntries.slice(0, 6)}
              selfEmail={me.data?.user?.email ?? undefined}
              compact
            />
          </div>
        </aside>
      </div>

      <NewTreeDialog open={creating} onOpenChange={setCreating} />

      {toRename && (
        <RenameTreeDialog
          open={!!toRename}
          onOpenChange={(v) => {
            if (!v) setToRename(null);
          }}
          treeId={toRename.id}
          currentName={toRename.name}
        />
      )}

      <AlertDialog
        open={toDelete !== null}
        onOpenChange={(v) => !v && setToDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Slette «{toDelete?.name}»?</AlertDialogTitle>
            <AlertDialogDescription>
              Alle personer og familier i dette treet slettes permanent.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Avbryt</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (toDelete) await deleteTree.mutateAsync(toDelete.id);
                setToDelete(null);
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Slett
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

interface TreeActionsMenuProps {
  treeId: string;
  onRename?: () => void;
  onDelete: () => void;
  variant?: 'default' | 'light';
}

function TreeActionsMenu({
  treeId,
  onRename,
  onDelete,
  variant = 'default',
}: TreeActionsMenuProps) {
  const light = variant === 'light';
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={cn(
            'h-7 w-7 transition-opacity data-[state=open]:opacity-100',
            light
              ? 'text-primary-foreground/80 opacity-70 hover:bg-primary-foreground/10 hover:text-primary-foreground'
              : 'opacity-0 group-hover:opacity-100',
          )}
          aria-label="Handlinger"
          onClick={(e) => e.stopPropagation()}
        >
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuLabel>Eksporter GEDCOM</DropdownMenuLabel>
        <DropdownMenuItem asChild>
          <a href={gedcomExportUrl(treeId, 'v7-text')}>
            <Download className="size-4" />
            v7.0 (.ged)
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <a href={gedcomExportUrl(treeId, 'v7-json')}>
            <Download className="size-4" />
            v7.0 (JSON)
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <a href={gedcomExportUrl(treeId, 'v5.5.1-text')}>
            <Download className="size-4" />
            v5.5.1 (.ged)
          </a>
        </DropdownMenuItem>
        {onRename && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={onRename}>
              <Pencil className="size-4" />
              Gi nytt navn
            </DropdownMenuItem>
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={onDelete}
          className="text-destructive focus:text-destructive"
        >
          <Trash2 className="size-4" />
          Slett tre
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
