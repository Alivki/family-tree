import { useEffect, useState } from 'react';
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
import { api } from '@/lib/api';

const sexOptions = [
  { value: '', label: '—' },
  { value: 'M', label: 'Mann' },
  { value: 'F', label: 'Kvinne' },
  { value: 'U', label: 'Ukjent' },
  { value: 'X', label: 'Annet' },
];

const schema = z.object({
  givenName: z.string().max(200),
  surname: z.string().max(200),
  sex: z.string(),
  birthDate: z.string().max(100),
  birthPlace: z.string().max(200),
});

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  treeId: string;
  onCreated?: (personId: string) => void;
}

export function NewPersonDialog({ open, onOpenChange, treeId, onCreated }: Props) {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) setError(null);
  }, [open]);

  const form = useAppForm({
    defaultValues: {
      givenName: '',
      surname: '',
      sex: '',
      birthDate: '',
      birthPlace: '',
    },
    validators: { onChange: schema },
    onSubmit: async ({ value }) => {
      setError(null);
      try {
        const res = await api.api.trees[':id'].people.$post({
          param: { id: treeId },
          json: {
            givenName: value.givenName || undefined,
            surname: value.surname || undefined,
            sex: (value.sex || undefined) as 'M' | 'F' | 'U' | 'X' | undefined,
            birthDate: value.birthDate || undefined,
            birthPlace: value.birthPlace || undefined,
          },
        });
        if (!res.ok) throw new Error(`opprett feilet: ${res.status}`);
        const row = await res.json();
        onOpenChange(false);
        form.reset();
        onCreated?.(row.id);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Ukjent feil');
      }
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl">Ny person</DialogTitle>
          <DialogDescription>
            Legg til en person i treet. Du kan fylle inn mer senere.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            form.handleSubmit();
          }}
          className="flex flex-col gap-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <form.AppField name="givenName">
              {(field) => <field.TextField label="Fornavn" />}
            </form.AppField>
            <form.AppField name="surname">
              {(field) => <field.TextField label="Etternavn" />}
            </form.AppField>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <form.AppField name="sex">
              {(field) => <field.SelectField label="Kjønn" options={sexOptions} />}
            </form.AppField>
            <form.AppField name="birthDate">
              {(field) => <field.TextField label="Født" placeholder="1953" />}
            </form.AppField>
          </div>
          <form.AppField name="birthPlace">
            {(field) => <field.TextField label="Fødested" placeholder="Oslo" />}
          </form.AppField>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Avbryt
            </Button>
            <form.AppForm>
              <form.SubmitButton pendingLabel="Oppretter...">
                Legg til
              </form.SubmitButton>
            </form.AppForm>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
