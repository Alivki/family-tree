import { useEffect, useState } from 'react';
import { Baby, Heart, HeartCrack, Users2, UserSquare2 } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useLinkPeople } from '@/queries/trees';
import { cn } from '@/lib/utils';

export type ConnectionKind = 'partner' | 'ex' | 'parent' | 'child' | 'sibling';

export interface ConnectionSpec {
  sourceId: string;
  targetId: string;
  sourceName: string;
  targetName: string;
}

interface Props {
  treeId: string;
  connection: ConnectionSpec | null;
  onClose: () => void;
}

interface Option {
  kind: ConnectionKind;
  label: (source: string, target: string) => string;
  icon: LucideIcon;
}

const options: Option[] = [
  {
    kind: 'partner',
    label: (a, b) => `${a} er partner med ${b}`,
    icon: Heart,
  },
  {
    kind: 'ex',
    label: (a, b) => `${a} er eks-partner med ${b}`,
    icon: HeartCrack,
  },
  {
    kind: 'parent',
    label: (a, b) => `${a} er forelder til ${b}`,
    icon: UserSquare2,
  },
  {
    kind: 'child',
    label: (a, b) => `${a} er barn av ${b}`,
    icon: Baby,
  },
  {
    kind: 'sibling',
    label: (a, b) => `${a} og ${b} er søsken`,
    icon: Users2,
  },
];

export function ConnectRelationDialog({ treeId, connection, onClose }: Props) {
  const [selected, setSelected] = useState<ConnectionKind>('partner');
  const [error, setError] = useState<string | null>(null);
  const link = useLinkPeople(treeId);

  useEffect(() => {
    if (connection) {
      setSelected('partner');
      setError(null);
    }
  }, [connection]);

  const open = connection !== null;

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Legg til relasjon</DialogTitle>
          <DialogDescription>
            Velg hvilken relasjon som gjelder mellom personene.
          </DialogDescription>
        </DialogHeader>
        {connection && (
          <div className="flex flex-col gap-1.5">
            {options.map((opt) => {
              const active = selected === opt.kind;
              return (
                <button
                  key={opt.kind}
                  type="button"
                  onClick={() => setSelected(opt.kind)}
                  className={cn(
                    'flex items-center gap-3 rounded-md border px-3 py-2 text-left text-sm transition-colors',
                    active
                      ? 'border-primary bg-primary/10 text-foreground'
                      : 'border-border hover:bg-accent/60',
                  )}
                >
                  <opt.icon className={cn('size-4', active ? 'text-primary' : 'text-muted-foreground')} />
                  <span>{opt.label(connection.sourceName, connection.targetName)}</span>
                </button>
              );
            })}
          </div>
        )}
        {error && <p className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={link.isPending}>
            Avbryt
          </Button>
          <Button
            type="button"
            disabled={link.isPending || !connection}
            onClick={async () => {
              if (!connection) return;
              setError(null);
              try {
                await link.mutateAsync({
                  sourceId: connection.sourceId,
                  targetId: connection.targetId,
                  kind: selected,
                });
                onClose();
              } catch (e) {
                setError(e instanceof Error ? e.message : 'Ukjent feil');
              }
            }}
          >
            {link.isPending ? 'Kobler...' : 'Koble'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
