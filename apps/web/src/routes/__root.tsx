import { useState } from 'react';
import {
  createRootRouteWithContext,
  Link,
  Outlet,
  useNavigate,
  useRouterState,
} from '@tanstack/react-router';
import { TanStackRouterDevtools } from '@tanstack/react-router-devtools';
import type { QueryClient } from '@tanstack/react-query';
import { useQuery } from '@tanstack/react-query';
import {
  GitBranch,
  Grid3x3,
  ListTree,
  PencilLine,
  PieChart,
  Table2,
} from 'lucide-react';
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { Separator } from '@/components/ui/separator';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { AppSidebar } from '@/components/app-sidebar';
import { CommandMenuProvider } from '@/components/command-menu';
import { FocalPicker } from '@/components/tree/focal-picker';
import { RenameTreeDialog } from '@/components/rename-tree-dialog';
import { meQuery } from '@/queries/me';
import { peopleQuery, treeQuery } from '@/queries/trees';
import { cn } from '@/lib/utils';

export interface RouterContext {
  queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootComponent,
});

const routeTitles: Record<string, string> = {
  '/': 'Hjem',
  '/trees': 'Trær',
  '/aktivitet': 'Aktivitet',
  '/import': 'Importer GEDCOM',
  '/innstillinger': 'Innstillinger',
  '/login': 'Logg inn',
  '/signup': 'Opprett konto',
};

const FOCAL_VIEWS = new Set(['canvas', 'pedigree', 'descendants', 'fan']);

function RootComponent() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const me = useQuery(meQuery);

  if (pathname === '/login' || pathname === '/signup') {
    return <Outlet />;
  }
  if (me.isLoading) return null;
  if (!me.data) return <Outlet />;

  return (
    <CommandMenuProvider>
      <SidebarProvider>
        <AppSidebar />
        <SidebarInset>
          <AppHeader pathname={pathname} />
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            <Outlet />
          </div>
        </SidebarInset>
      </SidebarProvider>
      {import.meta.env.DEV && <TanStackRouterDevtools position="bottom-right" />}
    </CommandMenuProvider>
  );
}

function AppHeader({ pathname }: { pathname: string }) {
  const treeMatch = pathname.match(/^\/trees\/([^/]+)(?:\/([^/]+))?/);
  if (treeMatch) {
    return <TreeHeader treeId={treeMatch[1]!} segment={treeMatch[2] ?? 'canvas'} />;
  }
  const current = routeTitles[pathname] ?? 'Family Tree';
  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b bg-background/80 px-4 backdrop-blur">
      <SidebarTrigger className="-ml-1" />
      <Separator orientation="vertical" className="mr-2 h-4" />
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem className="hidden md:block">
            <BreadcrumbLink href="/">Family Tree</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator className="hidden md:block" />
          <BreadcrumbItem>
            <BreadcrumbPage className="font-serif text-base">{current}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
    </header>
  );
}

function tabClass(active: boolean) {
  return cn(
    'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
    active
      ? 'bg-primary/15 text-primary'
      : 'text-muted-foreground hover:bg-accent/60 hover:text-accent-foreground',
  );
}

function TreeHeader({ treeId, segment }: { treeId: string; segment: string }) {
  const navigate = useNavigate();
  const search = useRouterState({ select: (s) => s.location.search as { focal?: string } });
  const tree = useQuery(treeQuery(treeId));
  const people = useQuery(peopleQuery(treeId));
  const [renameOpen, setRenameOpen] = useState(false);
  const name = tree.data?.tree.name ?? 'Tre';
  const meta = tree.data
    ? `v${tree.data.tree.version} · GEDCOM ${tree.data.tree.gedcomVersion}`
    : '';

  const focal = search.focal;
  const showFocal = FOCAL_VIEWS.has(segment);

  function setFocal(id: string) {
    if (segment === 'canvas') navigate({ to: '/trees/$treeId/canvas', params: { treeId }, search: { focal: id } });
    else if (segment === 'pedigree') navigate({ to: '/trees/$treeId/pedigree', params: { treeId }, search: { focal: id } });
    else if (segment === 'descendants') navigate({ to: '/trees/$treeId/descendants', params: { treeId }, search: { focal: id } });
    else if (segment === 'fan') navigate({ to: '/trees/$treeId/fan', params: { treeId }, search: { focal: id } });
  }

  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b bg-background/80 px-4 backdrop-blur">
      <SidebarTrigger className="-ml-1" />
      <Separator orientation="vertical" className="mr-1 h-4" />
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem className="hidden md:block">
            <BreadcrumbLink href="/">Family Tree</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator className="hidden md:block" />
          <BreadcrumbItem className="hidden md:block">
            <BreadcrumbLink href="/trees">Trær</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator className="hidden md:block" />
          <BreadcrumbItem>
            <BreadcrumbPage className="flex items-center gap-2 font-serif text-base">
              <button
                type="button"
                className="rounded px-0.5 hover:bg-accent/60"
                onClick={() => setRenameOpen(true)}
                title="Gi nytt navn"
              >
                {name}
              </button>
              {meta && (
                <span className="font-mono text-[10px] font-normal text-muted-foreground">
                  {meta}
                </span>
              )}
              <button
                type="button"
                onClick={() => setRenameOpen(true)}
                className="text-muted-foreground opacity-0 transition-opacity hover:text-foreground group-hover:opacity-100"
                aria-label="Gi nytt navn"
              >
                <PencilLine className="size-3.5" />
              </button>
            </BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div className="ml-auto flex items-center gap-3">
        {showFocal && people.data && people.data.length > 0 && (
          <FocalPicker
            people={people.data}
            value={focal ?? people.data[0]?.id}
            onChange={setFocal}
          />
        )}
        <nav
          role="tablist"
          aria-label="Visning"
          className="inline-flex items-center gap-0.5 rounded-lg border border-border bg-card p-0.5 shadow-sm"
        >
          <Link to="/trees/$treeId/canvas" params={{ treeId }} className={tabClass(segment === 'canvas')} role="tab">
            <Grid3x3 className="size-3.5" />
            Lerret
          </Link>
          <Link to="/trees/$treeId/pedigree" params={{ treeId }} className={tabClass(segment === 'pedigree')} role="tab">
            <GitBranch className="size-3.5" />
            Stamtavle
          </Link>
          <Link to="/trees/$treeId/descendants" params={{ treeId }} className={tabClass(segment === 'descendants')} role="tab">
            <ListTree className="size-3.5" />
            Etterkommere
          </Link>
          <Link to="/trees/$treeId/fan" params={{ treeId }} className={tabClass(segment === 'fan')} role="tab">
            <PieChart className="size-3.5" />
            Vifte
          </Link>
          <Link to="/trees/$treeId/list" params={{ treeId }} className={tabClass(segment === 'list')} role="tab">
            <Table2 className="size-3.5" />
            Liste
          </Link>
        </nav>
      </div>

      <RenameTreeDialog
        open={renameOpen}
        onOpenChange={setRenameOpen}
        treeId={treeId}
        currentName={name}
      />
    </header>
  );
}
