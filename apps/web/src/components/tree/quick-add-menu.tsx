import { useState } from 'react';
import {
  Baby,
  Heart,
  HeartCrack,
  UserPlus,
  Users,
  type LucideIcon,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { QuickAddDialog, type QuickAddKind } from './quick-add-dialog';

interface ActionDef {
  kind: QuickAddKind;
  label: string;
  icon: LucideIcon;
}

const actions: ActionDef[] = [
  { kind: 'partner', label: 'Partner', icon: Heart },
  { kind: 'ex', label: 'Eks-partner', icon: HeartCrack },
  { kind: 'child', label: 'Barn', icon: Baby },
  { kind: 'brother', label: 'Bror', icon: UserPlus },
  { kind: 'sister', label: 'Søster', icon: UserPlus },
  { kind: 'parents', label: 'Foreldre', icon: Users },
];

interface Props {
  treeId: string;
  personId: string;
  surname: string | null;
  variant?: 'menu' | 'toolbar';
  className?: string;
}

export function QuickAddMenu({
  treeId,
  personId,
  surname,
  variant = 'menu',
  className,
}: Props) {
  const [active, setActive] = useState<QuickAddKind | null>(null);

  if (variant === 'toolbar') {
    const total = actions.length;
    return (
      <>
        <div
          className={cn(
            'flex h-8 items-center gap-0.5 overflow-hidden rounded-full border bg-background/95 px-1 shadow-sm backdrop-blur',
            'origin-right animate-in fade-in-0 duration-300 [animation-name:grow-left]',
            className,
          )}
        >
          {actions.map((a, i) => (
            <Button
              key={a.kind}
              type="button"
              variant="ghost"
              className={cn(
                'h-6 gap-1 rounded-full px-2 text-xs font-medium',
                'animate-in fade-in-0 zoom-in-75 duration-200 [animation-fill-mode:both]',
              )}
              style={{ animationDelay: `${(total - 1 - i) * 40 + 80}ms` }}
              onClick={() => setActive(a.kind)}
              title={a.label}
            >
              <a.icon className="size-3.5" />
              <span className="hidden sm:inline">{a.label}</span>
            </Button>
          ))}
        </div>
        <QuickAddDialog
          treeId={treeId}
          relativeId={personId}
          relativeSurname={surname}
          kind={active}
          onClose={() => setActive(null)}
        />
      </>
    );
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="sm" variant="outline" className={cn('w-full justify-start', className)}>
            <UserPlus className="size-4" />
            Legg til slektning...
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56">
          {actions.map((a, i) => (
            <div key={a.kind}>
              {i === 2 && <DropdownMenuSeparator />}
              <DropdownMenuItem onSelect={() => setActive(a.kind)}>
                <a.icon className="size-4" />
                {a.label}
              </DropdownMenuItem>
            </div>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <QuickAddDialog
        treeId={treeId}
        relativeId={personId}
        relativeSurname={surname}
        kind={active}
        onClose={() => setActive(null)}
      />
    </>
  );
}
