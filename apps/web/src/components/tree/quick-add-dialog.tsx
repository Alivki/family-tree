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
import { useQuickAdd } from '@/queries/trees';

export type QuickAddKind = 'partner' | 'child' | 'brother' | 'sister' | 'parents' | 'ex';

const sexOptions = [
  { value: '', label: '—' },
  { value: 'M', label: 'Mann' },
  { value: 'F', label: 'Kvinne' },
  { value: 'U', label: 'Ukjent' },
  { value: 'X', label: 'Annet' },
];

const labels: Record<QuickAddKind, { title: string; description: string }> = {
  partner: { title: 'Legg til partner', description: 'Oppretter personen og knytter dem som partnere.' },
  ex: { title: 'Legg til eks-partner', description: 'Oppretter en tidligere partner.' },
  child: { title: 'Legg til barn', description: 'Legger til barn i eksisterende familie, eller oppretter en ny.' },
  brother: { title: 'Legg til bror', description: 'Legger til bror i foreldrefamilien (opprettes om den mangler).' },
  sister: { title: 'Legg til søster', description: 'Legger til søster i foreldrefamilien.' },
  parents: { title: 'Legg til foreldre', description: 'Oppretter far og mor, og knytter dem som foreldre.' },
};

const singleSchema = z.object({
  givenName: z.string().max(200),
  surname: z.string().max(200),
  sex: z.string(),
});

const parentsSchema = z.object({
  fatherGivenName: z.string().max(200),
  fatherSurname: z.string().max(200),
  motherGivenName: z.string().max(200),
  motherSurname: z.string().max(200),
});

type SingleValues = z.infer<typeof singleSchema>;
type ParentsValues = z.infer<typeof parentsSchema>;

interface Props {
  treeId: string;
  relativeId: string;
  relativeSurname: string | null;
  kind: QuickAddKind | null;
  onClose: () => void;
}

export function QuickAddDialog({ treeId, relativeId, relativeSurname, kind, onClose }: Props) {
  const open = kind !== null;
  const quickAdd = useQuickAdd(treeId);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) setError(null);
  }, [open, kind]);

  if (!kind) return null;

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{labels[kind].title}</DialogTitle>
          <DialogDescription>{labels[kind].description}</DialogDescription>
        </DialogHeader>
        {kind === 'parents' ? (
          <ParentsForm
            treeId={treeId}
            relativeId={relativeId}
            relativeSurname={relativeSurname}
            onSuccess={onClose}
            onError={setError}
            pending={quickAdd.isPending}
            submit={quickAdd.mutateAsync}
          />
        ) : (
          <SingleForm
            kind={kind}
            treeId={treeId}
            relativeId={relativeId}
            relativeSurname={relativeSurname}
            onSuccess={onClose}
            onError={setError}
            pending={quickAdd.isPending}
            submit={quickAdd.mutateAsync}
          />
        )}
        {error && <p className="text-sm text-destructive">{error}</p>}
      </DialogContent>
    </Dialog>
  );
}

type SubmitFn = ReturnType<typeof useQuickAdd>['mutateAsync'];

function defaultSexForKind(kind: QuickAddKind): string {
  if (kind === 'brother') return 'M';
  if (kind === 'sister') return 'F';
  return '';
}

function SingleForm({
  kind,
  treeId,
  relativeId,
  relativeSurname,
  onSuccess,
  onError,
  pending,
  submit,
}: {
  kind: QuickAddKind;
  treeId: string;
  relativeId: string;
  relativeSurname: string | null;
  onSuccess: () => void;
  onError: (msg: string | null) => void;
  pending: boolean;
  submit: SubmitFn;
}) {
  void treeId;
  const form = useAppForm({
    defaultValues: {
      givenName: '',
      surname: relativeSurname ?? '',
      sex: defaultSexForKind(kind),
    } satisfies SingleValues,
    validators: { onChange: singleSchema },
    onSubmit: async ({ value }) => {
      onError(null);
      try {
        await submit({
          kind,
          relativeId,
          person: {
            givenName: value.givenName || undefined,
            surname: value.surname || undefined,
            sex: (value.sex || undefined) as 'M' | 'F' | 'U' | 'X' | undefined,
          },
        });
        onSuccess();
      } catch (e) {
        onError(e instanceof Error ? e.message : 'Ukjent feil');
      }
    },
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        form.handleSubmit();
      }}
      className="flex flex-col gap-3"
    >
      <div className="grid grid-cols-2 gap-3">
        <form.AppField name="givenName">
          {(field) => <field.TextField label="Fornavn" />}
        </form.AppField>
        <form.AppField name="surname">
          {(field) => <field.TextField label="Etternavn" />}
        </form.AppField>
      </div>
      <form.AppField name="sex">
        {(field) => <field.SelectField label="Kjønn" options={sexOptions} />}
      </form.AppField>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onSuccess} disabled={pending}>
          Avbryt
        </Button>
        <form.AppForm>
          <form.SubmitButton pendingLabel="Legger til...">Legg til</form.SubmitButton>
        </form.AppForm>
      </DialogFooter>
    </form>
  );
}

function ParentsForm({
  treeId,
  relativeId,
  relativeSurname,
  onSuccess,
  onError,
  pending,
  submit,
}: {
  treeId: string;
  relativeId: string;
  relativeSurname: string | null;
  onSuccess: () => void;
  onError: (msg: string | null) => void;
  pending: boolean;
  submit: SubmitFn;
}) {
  void treeId;
  const form = useAppForm({
    defaultValues: {
      fatherGivenName: '',
      fatherSurname: relativeSurname ?? '',
      motherGivenName: '',
      motherSurname: '',
    } satisfies ParentsValues,
    validators: { onChange: parentsSchema },
    onSubmit: async ({ value }) => {
      onError(null);
      try {
        await submit({
          kind: 'parents',
          relativeId,
          father: {
            givenName: value.fatherGivenName || undefined,
            surname: value.fatherSurname || undefined,
          },
          mother: {
            givenName: value.motherGivenName || undefined,
            surname: value.motherSurname || undefined,
          },
        });
        onSuccess();
      } catch (e) {
        onError(e instanceof Error ? e.message : 'Ukjent feil');
      }
    },
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        form.handleSubmit();
      }}
      className="flex flex-col gap-3"
    >
      <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Far</div>
      <div className="grid grid-cols-2 gap-3">
        <form.AppField name="fatherGivenName">
          {(field) => <field.TextField label="Fornavn" />}
        </form.AppField>
        <form.AppField name="fatherSurname">
          {(field) => <field.TextField label="Etternavn" />}
        </form.AppField>
      </div>
      <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Mor</div>
      <div className="grid grid-cols-2 gap-3">
        <form.AppField name="motherGivenName">
          {(field) => <field.TextField label="Fornavn" />}
        </form.AppField>
        <form.AppField name="motherSurname">
          {(field) => <field.TextField label="Pikenavn" />}
        </form.AppField>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onSuccess} disabled={pending}>
          Avbryt
        </Button>
        <form.AppForm>
          <form.SubmitButton pendingLabel="Legger til...">Legg til</form.SubmitButton>
        </form.AppForm>
      </DialogFooter>
    </form>
  );
}
