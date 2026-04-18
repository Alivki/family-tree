import { useMemo, useState } from 'react';
import { createFileRoute, Link, redirect } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  ChevronDown,
  Search,
} from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { meQuery } from '@/queries/me';
import { treesQuery, userActivityFilteredQuery } from '@/queries/trees';
import { cn } from '@/lib/utils';

type SortKey = 'at' | 'treeName' | 'actorName' | 'entityKind' | 'targetName';
type SortDir = 'asc' | 'desc';
type TypeFilter = 'all' | 'create' | 'edit';

export const Route = createFileRoute('/aktivitet')({
  beforeLoad: async ({ context: { queryClient } }) => {
    const me = await queryClient.fetchQuery(meQuery);
    if (!me) throw redirect({ to: '/login', search: { redirect: '/aktivitet' } });
  },
  component: AktivitetPage,
});

function formatAt(at: string | Date) {
  const d = typeof at === 'string' ? new Date(at) : at;
  return d.toLocaleString('nb-NO', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function initials(name: string | null) {
  if (!name) return '?';
  return (
    name
      .split(/[\s@]/)
      .filter(Boolean)
      .map((p) => p[0])
      .slice(0, 2)
      .join('')
      .toUpperCase() || '?'
  );
}

function kindLabel(kind: string) {
  if (kind === 'person') return 'Person';
  if (kind === 'family') return 'Familie';
  if (kind === 'tree') return 'Tre';
  return kind;
}

function changeKind(fields: string[]): { label: string; tone: 'create' | 'edit' } {
  if (fields.includes('__created__')) return { label: 'Opprettet', tone: 'create' };
  return { label: 'Redigert', tone: 'edit' };
}

function AktivitetPage() {
  const me = useQuery(meQuery);
  const trees = useQuery(treesQuery);

  const [selectedTreeIds, setSelectedTreeIds] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [sortBy, setSortBy] = useState<SortKey>('at');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  const activity = useQuery(
    userActivityFilteredQuery({
      treeIds: selectedTreeIds,
      search,
      sortBy,
      sortDir,
      type: typeFilter,
      limit: 200,
    }),
  );

  const entries = activity.data ?? [];
  const selfEmail = me.data?.user?.email ?? undefined;
  const treeOptions = trees.data ?? [];

  const selectedTreesLabel = useMemo(() => {
    if (selectedTreeIds.length === 0) return 'Alle trær';
    if (selectedTreeIds.length === 1) {
      const t = treeOptions.find((t) => t.id === selectedTreeIds[0]);
      return t?.name ?? '1 tre';
    }
    return `${selectedTreeIds.length} trær`;
  }, [selectedTreeIds, treeOptions]);

  function toggleSort(col: SortKey) {
    if (sortBy === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir(col === 'at' ? 'desc' : 'asc');
    }
  }

  return (
    <div className="flex w-full flex-col gap-6 px-8 py-10">
      <header>
        <h1 className="font-serif text-4xl tracking-tight">Aktivitet</h1>
        <p className="text-sm text-muted-foreground">
          Siste endringer i arbeidsrommet.
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Søk navn, e-post, tre..."
            className="h-8 w-64 rounded-md border bg-background pl-8 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="gap-1">
              {selectedTreesLabel}
              <ChevronDown className="size-3.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-60">
            <DropdownMenuLabel>Filtrer på tre</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {treeOptions.length === 0 && (
              <div className="px-2 py-1.5 text-xs text-muted-foreground">Ingen trær</div>
            )}
            {treeOptions.map((t) => (
              <DropdownMenuCheckboxItem
                key={t.id}
                checked={selectedTreeIds.includes(t.id)}
                onCheckedChange={(v) => {
                  setSelectedTreeIds((prev) =>
                    v ? [...prev, t.id] : prev.filter((id) => id !== t.id),
                  );
                }}
                onSelect={(e) => e.preventDefault()}
              >
                {t.name}
              </DropdownMenuCheckboxItem>
            ))}
            {selectedTreeIds.length > 0 && (
              <>
                <DropdownMenuSeparator />
                <button
                  type="button"
                  onClick={() => setSelectedTreeIds([])}
                  className="w-full px-2 py-1.5 text-left text-xs text-muted-foreground hover:bg-accent"
                >
                  Nullstill
                </button>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        <div className="inline-flex h-8 items-center gap-0.5 rounded-md border bg-card p-0.5">
          {(['all', 'create', 'edit'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={cn(
                'rounded px-2.5 py-1 text-xs font-medium transition-colors',
                typeFilter === t
                  ? 'bg-primary/15 text-primary'
                  : 'text-muted-foreground hover:bg-accent/60',
              )}
            >
              {t === 'all' ? 'Alle' : t === 'create' ? 'Opprettet' : 'Redigert'}
            </button>
          ))}
        </div>

        {activity.isFetching && (
          <span className="text-xs text-muted-foreground">Laster...</span>
        )}
      </div>

      <div className="overflow-hidden rounded-lg border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-xs font-medium text-muted-foreground">
            <tr>
              <SortHeader
                label="Når"
                col="at"
                sortBy={sortBy}
                sortDir={sortDir}
                onToggle={toggleSort}
                className="w-40"
              />
              <SortHeader
                label="Hvem"
                col="actorName"
                sortBy={sortBy}
                sortDir={sortDir}
                onToggle={toggleSort}
              />
              <SortHeader
                label="Tre"
                col="treeName"
                sortBy={sortBy}
                sortDir={sortDir}
                onToggle={toggleSort}
              />
              <SortHeader
                label="Type"
                col="entityKind"
                sortBy={sortBy}
                sortDir={sortDir}
                onToggle={toggleSort}
                className="w-28"
              />
              <SortHeader
                label="Mål"
                col="targetName"
                sortBy={sortBy}
                sortDir={sortDir}
                onToggle={toggleSort}
              />
              <th className="px-3 py-2 text-left font-medium">Endring</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {activity.isError && (
              <tr>
                <td colSpan={6} className="px-3 py-6 text-center text-destructive">
                  Kunne ikke laste aktivitet: {activity.error.message}
                </td>
              </tr>
            )}
            {!activity.isLoading && !activity.isError && entries.length === 0 && (
              <tr>
                <td colSpan={6} className="px-3 py-10 text-center text-muted-foreground">
                  Ingen aktivitet matcher filtrene.
                </td>
              </tr>
            )}
            {entries.map((a) => {
              const { label: changeLabel, tone } = changeKind(a.changedFields);
              const actorName =
                a.actorEmail && selfEmail && a.actorEmail === selfEmail
                  ? 'Du'
                  : a.actorName ?? 'Noen';
              const fields = a.changedFields.filter((f) => f !== '__created__');
              return (
                <tr key={a.id} className="hover:bg-muted/30">
                  <td className="whitespace-nowrap px-3 py-2 font-mono text-xs text-muted-foreground">
                    {formatAt(a.at)}
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2">
                      <Avatar className="size-6">
                        <AvatarFallback className="bg-primary/15 text-[10px] text-primary">
                          {initials(a.actorName ?? a.actorEmail ?? null)}
                        </AvatarFallback>
                      </Avatar>
                      <span className="truncate">{actorName}</span>
                    </div>
                  </td>
                  <td className="px-3 py-2">
                    <Link
                      to="/trees/$treeId/canvas"
                      params={{ treeId: a.treeId }}
                      className="truncate hover:underline"
                    >
                      {a.treeName ?? '—'}
                    </Link>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-[11px]">
                      {kindLabel(a.entityKind)}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <span className="truncate">{a.targetName ?? '—'}</span>
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium',
                          tone === 'create'
                            ? 'bg-primary/15 text-primary'
                            : 'bg-accent text-accent-foreground',
                        )}
                      >
                        {tone === 'create' && <Check className="size-3" />}
                        {changeLabel}
                      </span>
                      {fields.length > 0 && (
                        <span className="truncate font-mono text-[11px] text-muted-foreground">
                          {fields.join(', ')}
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SortHeader({
  label,
  col,
  sortBy,
  sortDir,
  onToggle,
  className,
}: {
  label: string;
  col: SortKey;
  sortBy: SortKey;
  sortDir: SortDir;
  onToggle: (c: SortKey) => void;
  className?: string;
}) {
  const active = sortBy === col;
  const Icon = active ? (sortDir === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown;
  return (
    <th className={cn('px-3 py-2 text-left font-medium', className)}>
      <button
        type="button"
        onClick={() => onToggle(col)}
        className={cn(
          'inline-flex items-center gap-1 transition-colors hover:text-foreground',
          active && 'text-foreground',
        )}
      >
        {label}
        <Icon className="size-3" />
      </button>
    </th>
  );
}
