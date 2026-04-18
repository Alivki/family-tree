import { useEffect, useState } from 'react';
import { z } from 'zod';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useAppForm } from '@/components/form';
import { usePatchTree } from '@/queries/trees';

const schema = z.object({
  name: z.string().min(1, 'Treet må ha et navn').max(200),
});

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  treeId: string;
  currentName: string;
}

export function RenameTreeDialog({ open, onOpenChange, treeId, currentName }: Props) {
  const patchTree = usePatchTree(treeId);
  const [error, setError] = useState<string | null>(null);

  const form = useAppForm({
    defaultValues: { name: currentName },
    validators: { onChange: schema },
    onSubmit: async ({ value }) => {
      setError(null);
      const next = value.name.trim();
      if (!next || next === currentName) {
        onOpenChange(false);
        return;
      }
      try {
        await patchTree.mutateAsync({ name: next });
        onOpenChange(false);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Ukjent feil');
      }
    },
  });

  useEffect(() => {
    if (open) {
      setError(null);
      form.reset({ name: currentName });
    }
  }, [open, currentName, form]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-serif text-xl">Gi treet et nytt navn</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            form.handleSubmit();
          }}
          className="flex flex-col gap-4"
        >
          <form.AppField name="name">
            {(field) => <field.TextField label="Navn" placeholder="Røed-familien" />}
          </form.AppField>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={patchTree.isPending}
            >
              Avbryt
            </Button>
            <form.AppForm>
              <form.SubmitButton pendingLabel="Lagrer...">Lagre</form.SubmitButton>
            </form.AppForm>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
