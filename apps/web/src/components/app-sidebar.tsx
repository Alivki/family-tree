import { useState, type ComponentProps } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  Home,
  Search,
  Settings,
  TreePine,
  Upload,
} from 'lucide-react';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from '@/components/ui/sidebar';
import { NavMain, type NavMainItem } from '@/components/nav-main';
import { NavTrees, type TreeItem } from '@/components/nav-trees';
import { NavSecondary } from '@/components/nav-secondary';
import { NavUser } from '@/components/nav-user';
import { NewTreeDialog } from '@/components/new-tree-dialog';
import { useCommandMenu } from '@/components/command-menu';
import { treesQuery } from '@/queries/trees';
import { meQuery } from '@/queries/me';

const navMain: NavMainItem[] = [
  { title: 'Hjem', to: '/', icon: Home },
  { title: 'Aktivitet', to: '/aktivitet', icon: Activity },
];

const tools = [
  { title: 'Importer GEDCOM', to: '/import', icon: Upload },
  { title: 'Innstillinger', to: '/innstillinger', icon: Settings },
];

export function AppSidebar(props: ComponentProps<typeof Sidebar>) {
  const { setOpen: setCmdOpen } = useCommandMenu();
  const [creating, setCreating] = useState(false);
  const trees = useQuery(treesQuery);
  const me = useQuery(meQuery);

  const treeItems: TreeItem[] = (trees.data ?? []).map((t) => ({
    id: t.id,
    name: t.name,
    size: Number(t.personCount ?? 0),
  }));

  return (
    <>
      <Sidebar variant="inset" {...props}>
        <SidebarHeader>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton size="lg" asChild tooltip="Family Tree">
                <Link to="/">
                  <div className="flex aspect-square size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <TreePine className="size-4" />
                  </div>
                  <div className="flex flex-1 items-center leading-tight">
                    <span className="truncate font-serif text-base tracking-tight">
                      Family Tree
                    </span>
                  </div>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>

          <button
            type="button"
            onClick={() => setCmdOpen(true)}
            className="flex h-8 w-full items-center gap-2 rounded-md border bg-background px-2 text-sm text-muted-foreground shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring group-data-[collapsible=icon]:hidden"
            aria-label="Åpne kommandomeny"
          >
            <Search className="size-4 shrink-0 opacity-60" />
            <span className="flex-1 text-left">Søk...</span>
            <kbd className="pointer-events-none ml-auto hidden select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground opacity-100 sm:flex">
              <span className="text-xs">⌘</span>K
            </kbd>
          </button>
        </SidebarHeader>

        <SidebarContent>
          <NavMain label="Navigasjon" items={navMain} />
          <NavTrees trees={treeItems} onCreate={() => setCreating(true)} />
          <NavSecondary label="Verktøy" items={tools} className="mt-auto" />
        </SidebarContent>

        <SidebarFooter>
          {me.data?.user && (
            <NavUser
              user={{
                name: me.data.user.name ?? me.data.user.email ?? 'Bruker',
                email: me.data.user.email ?? '',
                avatar: me.data.user.image ?? undefined,
              }}
            />
          )}
        </SidebarFooter>

        <SidebarRail />
      </Sidebar>
      <NewTreeDialog open={creating} onOpenChange={setCreating} />
    </>
  );
}
