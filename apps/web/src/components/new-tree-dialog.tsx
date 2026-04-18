import { useEffect, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { z } from 'zod';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useAppForm } from '@/components/form';
import { useCreateTree } from '@/queries/trees';
import { api } from '@/lib/api';

const sexOptions = [
  { value: '', label: '—' },
  { value: 'M', label: 'Mann' },
  { value: 'F', label: 'Kvinne' },
  { value: 'U', label: 'Ukjent' },
  { value: 'X', label: 'Annet' },
];

const schema = z.object({
  name: z.string().min(1, 'Treet må ha et navn').max(200),
  personGiven: z.string().max(200),
  personSurname: z.string().max(200),
  personSex: z.string(),
  personBirth: z.string().max(100),
});

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}

export function NewTreeDialog({ open, onOpenChange }: Props) {
  const navigate = useNavigate();
  const createTree = useCreateTree();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) setError(null);
  }, [open]);

  const form = useAppForm({
    defaultValues: {
      name: '',
      personGiven: '',
      personSurname: '',
      personSex: '',
      personBirth: '',
    },
    validators: { onChange: schema },
    onSubmit: async ({ value }) => {
      setError(null);
      try {
        const tree = await createTree.mutateAsync({ name: value.name.trim() });
        if (value.personGiven || value.personSurname) {
          await api.api.trees[':id'].people.$post({
            param: { id: tree.id },
            json: {
              givenName: value.personGiven || undefined,
              surname: value.personSurname || undefined,
              sex: (value.personSex || undefined) as 'M' | 'F' | 'U' | 'X' | undefined,
              birthDate: value.personBirth || undefined,
            },
          });
        }
        onOpenChange(false);
        form.reset();
        navigate({ to: '/trees/$treeId/canvas', params: { treeId: tree.id } });
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Ukjent feil');
      }
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl">Begynn der du står.</DialogTitle>
          <DialogDescription>
            Et slektstre begynner ofte med én person — deg selv. Legg til deg,
            så foreldre, så besteforeldre. Bygg grein for grein.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            form.handleSubmit();
          }}
          className="flex flex-col gap-4"
        >
          <form.AppField name="name">
            {(field) => <field.TextField label="Navn på treet" placeholder="Røed-familien" />}
          </form.AppField>

          <div className="space-y-3 rounded-lg border bg-muted/30 p-4">
            <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Første person
            </div>
            <div className="grid grid-cols-2 gap-3">
              <form.AppField name="personGiven">
                {(field) => <field.TextField label="Fornavn" />}
              </form.AppField>
              <form.AppField name="personSurname">
                {(field) => <field.TextField label="Etternavn" />}
              </form.AppField>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <form.AppField name="personSex">
                {(field) => <field.SelectField label="Kjønn" options={sexOptions} />}
              </form.AppField>
              <form.AppField name="personBirth">
                {(field) => <field.TextField label="Født" placeholder="1953" />}
              </form.AppField>
            </div>
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={createTree.isPending}
            >
              Avbryt
            </Button>
            <form.AppForm>
              <form.SubmitButton pendingLabel="Oppretter...">
                Legg til første person
              </form.SubmitButton>
            </form.AppForm>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
