import { Link, useRouterState } from '@tanstack/react-router';
import { Plus } from 'lucide-react';
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar';

export interface TreeItem {
  id: number | string;
  name: string;
  size: number;
}

export function NavTrees({
  label = 'Dine trær',
  trees,
  onCreate,
}: {
  label?: string;
  trees: TreeItem[];
  onCreate?: () => void;
}) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (
    <SidebarGroup className="group-data-[collapsible=icon]:hidden">
      <SidebarGroupLabel>{label}</SidebarGroupLabel>
      <SidebarMenu>
        {trees.map((t) => {
          const href = `/trees/${t.id}`;
          const active = pathname.startsWith(href);
          return (
            <SidebarMenuItem key={t.id}>
              <SidebarMenuButton asChild isActive={active}>
                <Link to="/trees/$treeId" params={{ treeId: String(t.id) }}>
                  <span className="size-1.5 rounded-full bg-primary" />
                  <span className="flex-1 truncate">{t.name}</span>
                  <span className="ml-auto font-mono text-[10px] text-muted-foreground tabular-nums">
                    {t.size}
                  </span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          );
        })}
        <SidebarMenuItem>
          <SidebarMenuButton
            onClick={onCreate}
            className="text-muted-foreground hover:text-foreground"
          >
            <Plus />
            <span>Nytt tre</span>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    </SidebarGroup>
  );
}
