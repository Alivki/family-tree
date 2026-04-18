import { useEffect, useState, type ReactNode, createContext, useContext, useMemo } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { Activity, Home, Plus, Settings, TreeDeciduous, TreePine, Upload } from 'lucide-react';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from '@/components/ui/command';
import { treesQuery } from '@/queries/trees';

interface CommandMenuContextValue {
  open: boolean;
  setOpen: (v: boolean) => void;
}

const CommandMenuContext = createContext<CommandMenuContextValue | null>(null);

export function useCommandMenu() {
  const ctx = useContext(CommandMenuContext);
  if (!ctx) throw new Error('useCommandMenu must be used inside CommandMenuProvider');
  return ctx;
}

export function CommandMenuProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const trees = useQuery(treesQuery);
  const treeList = trees.data ?? [];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const ctx = useMemo(() => ({ open, setOpen }), [open]);

  const run = (fn: () => void) => {
    setOpen(false);
    fn();
  };

  return (
    <CommandMenuContext.Provider value={ctx}>
      {children}
      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput placeholder="Søk eller kjør en kommando..." />
        <CommandList>
          <CommandEmpty>Ingen treff.</CommandEmpty>
          <CommandGroup heading="Navigasjon">
            <CommandItem onSelect={() => run(() => navigate({ to: '/' }))}>
              <Home />
              <span>Hjem</span>
              <CommandShortcut>G H</CommandShortcut>
            </CommandItem>
            <CommandItem onSelect={() => run(() => navigate({ to: '/trees' }))}>
              <TreeDeciduous />
              <span>Trær</span>
              <CommandShortcut>G T</CommandShortcut>
            </CommandItem>
            <CommandItem onSelect={() => run(() => navigate({ to: '/aktivitet' }))}>
              <Activity />
              <span>Aktivitet</span>
            </CommandItem>
          </CommandGroup>
          <CommandSeparator />
          <CommandGroup heading="Dine trær">
            {treeList.map((t) => (
              <CommandItem
                key={t.id}
                value={`tre ${t.name}`}
                keywords={[t.name, 'tre', 'slektstre']}
                onSelect={() =>
                  run(() =>
                    navigate({
                      to: '/trees/$treeId/canvas',
                      params: { treeId: t.id },
                    }),
                  )
                }
              >
                <TreePine />
                <span>{t.name}</span>
                <CommandShortcut>v{t.version}</CommandShortcut>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandSeparator />
          <CommandGroup heading="Handlinger">
            <CommandItem onSelect={() => run(() => navigate({ to: '/trees' }))}>
              <Plus />
              <span>Nytt tre</span>
            </CommandItem>
            <CommandItem onSelect={() => run(() => navigate({ to: '/import' }))}>
              <Upload />
              <span>Importer GEDCOM</span>
            </CommandItem>
            <CommandItem onSelect={() => run(() => navigate({ to: '/innstillinger' }))}>
              <Settings />
              <span>Innstillinger</span>
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </CommandMenuContext.Provider>
  );
}
