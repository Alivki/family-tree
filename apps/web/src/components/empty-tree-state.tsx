import { TreeDeciduous } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface Props {
  onCreate: () => void;
}

export function EmptyTreeState({ onCreate }: Props) {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center gap-4 rounded-2xl border bg-card/60 px-10 py-14 text-center">
      <div className="relative flex size-24 items-center justify-center">
        <div className="absolute inset-0 rounded-full bg-primary/10" />
        <div className="absolute inset-2 rounded-full bg-primary/15" />
        <TreeDeciduous className="relative size-10 text-primary" />
      </div>
      <div className="space-y-1">
        <h2 className="font-serif text-2xl tracking-tight">Begynn der du står.</h2>
        <p className="text-sm text-muted-foreground">
          Et slektstre begynner ofte med én person — deg selv. Legg til deg,
          så foreldre, så besteforeldre. Bygg grein for grein.
        </p>
      </div>
      <Button size="lg" onClick={onCreate}>
        Legg til første person
      </Button>
    </div>
  );
}
