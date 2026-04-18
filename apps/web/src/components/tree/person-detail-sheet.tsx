import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { z } from 'zod';
import {
  Sheet,
  SheetContent,
  SheetTitle,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useAppForm } from '@/components/form';
import { api } from '@/lib/api';
import { ConflictError, patchPerson } from '@/lib/sync';
import {
  childrenQuery,
  familiesQuery,
  mediaQuery,
  peopleQuery,
} from '@/queries/trees';

export type PersonRow = {
  id: string;
  treeId: string;
  givenName: string | null;
  surname: string | null;
  sex: string | null;
  birthDate: string | null;
  deathDate: string | null;
  birthPlace: string | null;
  deathPlace: string | null;
  bioMd: string | null;
  notesMd: string | null;
  version: number;
};

const editSchema = z.object({
  givenName: z.string().max(200),
  surname: z.string().max(200),
  sex: z.string(),
  birthDate: z.string().max(100),
  birthPlace: z.string().max(500),
  deathDate: z.string().max(100),
  deathPlace: z.string().max(500),
  bioMd: z.string().max(100_000),
  notesMd: z.string().max(100_000),
});

const sexLabels: Record<string, string> = {
  M: 'Mann',
  F: 'Kvinne',
  U: 'Ukjent',
  X: 'Annet',
};

const sexOptions = [
  { value: '', label: '—' },
  { value: 'M', label: 'Mann' },
  { value: 'F', label: 'Kvinne' },
  { value: 'U', label: 'Ukjent' },
  { value: 'X', label: 'Annet' },
];

interface Props {
  treeId: string;
  person: PersonRow | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onSelectPerson?: (id: string) => void;
}

function shortId(id: string) {
  const tail = id.slice(-4).toUpperCase();
  return `P${tail}`;
}

function fullName(p: { givenName: string | null; surname: string | null }) {
  return [p.givenName, p.surname].filter(Boolean).join(' ') || 'Uten navn';
}

function lifespan(p: PersonRow) {
  if (!p.birthDate && !p.deathDate) return null;
  return `${p.birthDate ?? '?'}–${p.deathDate ?? ''}`;
}

function initials(p: { givenName: string | null; surname: string | null }) {
  return [p.givenName?.[0], p.surname?.[0]].filter(Boolean).join('').toUpperCase() || '?';
}

export function PersonDetailSheet({
  treeId,
  person,
  open,
  onOpenChange,
  onSelectPerson,
}: Props) {
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (!open) setEditing(false);
  }, [open, person?.id]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        className="flex w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-lg [&>button.absolute]:hidden"
      >
        <SheetTitle className="sr-only">
          {person ? fullName(person) : 'Person'}
        </SheetTitle>
        {person ? (
          editing ? (
            <EditPersonPanel
              treeId={treeId}
              person={person}
              onCancel={() => setEditing(false)}
              onSaved={() => setEditing(false)}
              onClose={() => onOpenChange(false)}
            />
          ) : (
            <ReadPersonPanel
              treeId={treeId}
              person={person}
              onEdit={() => setEditing(true)}
              onClose={() => onOpenChange(false)}
              onSelectPerson={onSelectPerson}
            />
          )
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

function ReadPersonPanel({
  treeId,
  person,
  onEdit,
  onClose,
  onSelectPerson,
}: {
  treeId: string;
  person: PersonRow;
  onEdit: () => void;
  onClose: () => void;
  onSelectPerson?: (id: string) => void;
}) {
  const qc = useQueryClient();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const people = useQuery(peopleQuery(treeId));
  const families = useQuery(familiesQuery(treeId));
  const childLinks = useQuery(childrenQuery(treeId));
  const media = useQuery(mediaQuery(treeId));

  const relations = useMemo(
    () =>
      computeRelations(
        person.id,
        people.data ?? [],
        families.data ?? [],
        childLinks.data ?? [],
      ),
    [person.id, people.data, families.data, childLinks.data],
  );

  const deletePerson = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.api.people[':id'].$delete({ param: { id } });
      if (!res.ok) throw new Error(`slett feilet: ${res.status}`);
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tree', treeId] });
      setDeleteOpen(false);
      onClose();
    },
  });

  const photos = (media.data ?? []).slice(0, 6);
  const datePlace = [lifespan(person), person.birthPlace].filter(Boolean).join(' · ');

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-background">
      <header className="flex items-center justify-between px-5 py-3">
        <div className="flex items-center gap-3">
          <Button
            size="icon"
            variant="ghost"
            className="h-8 w-8"
            onClick={onClose}
            aria-label="Lukk"
          >
            <X className="size-4" />
          </Button>
          <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Person · {shortId(person.id)}
          </div>
        </div>
        <div className="flex items-center gap-0.5">
          <Button
            size="icon"
            variant="ghost"
            className="h-8 w-8"
            onClick={onEdit}
            aria-label="Rediger"
          >
            <Pencil className="size-4" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="h-8 w-8 text-destructive hover:text-destructive"
            onClick={() => setDeleteOpen(true)}
            aria-label="Slett"
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      </header>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Slett person?</AlertDialogTitle>
            <AlertDialogDescription>
              {fullName(person)} blir fjernet fra treet. Dette kan ikke angres.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletePerson.isPending}>Avbryt</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                deletePerson.mutate(person.id);
              }}
              disabled={deletePerson.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deletePerson.isPending ? 'Sletter...' : 'Slett'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <div className="flex-1 overflow-y-auto px-6 pb-8">
        <div className="mx-auto mt-2 flex aspect-square w-full max-w-sm items-center justify-center overflow-hidden rounded-xl bg-muted">
          {photos[0]?.cdnUrl ? (
            <img
              src={photos[0].cdnUrl}
              alt={fullName(person)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="font-serif text-6xl text-muted-foreground/70">
              {initials(person)}
            </div>
          )}
        </div>

        <div className="mt-5 space-y-2">
          <h2 className="font-serif text-4xl tracking-tight">{fullName(person)}</h2>
          {datePlace && (
            <p className="font-mono text-sm text-muted-foreground">{datePlace}</p>
          )}
          {person.bioMd && (
            <div>
              <span className="inline-flex items-center rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-medium text-primary">
                {(person.bioMd.split('\n')[0] ?? '').slice(0, 80)}
              </span>
            </div>
          )}
        </div>

        <div className="mt-8 space-y-7">
          {person.bioMd && (
            <DetailSection title="Biografi">
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">
                {person.bioMd}
              </p>
            </DetailSection>
          )}

          {person.notesMd && (
            <DetailSection title="Notater">
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">
                {person.notesMd}
              </p>
            </DetailSection>
          )}

          <DetailSection title="Detaljer">
            <dl className="grid grid-cols-[auto,1fr] gap-x-6 gap-y-2 text-sm">
              <Detail label="Født" value={joinDate(person.birthDate, person.birthPlace)} />
              <Detail label="Død" value={joinDate(person.deathDate, person.deathPlace)} />
              <Detail label="Kjønn" value={person.sex ? sexLabels[person.sex] : null} />
            </dl>
          </DetailSection>

          <DetailSection title="Relasjoner">
            <div className="divide-y rounded-lg border">
              {relations.parents.length > 0 && (
                <RelationRow
                  label="Foreldre"
                  people={relations.parents}
                  onSelect={onSelectPerson}
                />
              )}
              {relations.partners.length > 0 && (
                <RelationRow
                  label="Ektefelle"
                  people={relations.partners}
                  onSelect={onSelectPerson}
                />
              )}
              {relations.children.length > 0 && (
                <RelationRow
                  label="Barn"
                  people={relations.children}
                  onSelect={onSelectPerson}
                />
              )}
              {relations.siblings.length > 0 && (
                <RelationRow
                  label="Søsken"
                  people={relations.siblings}
                  onSelect={onSelectPerson}
                />
              )}
              {relations.parents.length === 0 &&
                relations.partners.length === 0 &&
                relations.children.length === 0 &&
                relations.siblings.length === 0 && (
                  <div className="px-4 py-6 text-sm text-muted-foreground">
                    Ingen registrerte relasjoner ennå.
                  </div>
                )}
            </div>
          </DetailSection>

          <DetailSection title="Fotografier">
            <div className="grid grid-cols-3 gap-2">
              {photos.map((m) => (
                <div key={m.id} className="aspect-square overflow-hidden rounded-md bg-muted">
                  <img src={m.cdnUrl} alt="" className="h-full w-full object-cover" />
                </div>
              ))}
              <button
                type="button"
                className="flex aspect-square items-center justify-center rounded-md border-2 border-dashed border-border text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary"
                aria-label="Legg til bilde"
              >
                <Plus className="size-5" />
              </button>
            </div>
          </DetailSection>

          <DetailSection title="Kilder">
            <p className="text-sm text-muted-foreground">
              Ingen kilder koblet til.
            </p>
          </DetailSection>
        </div>
      </div>
    </div>
  );
}

function EditPersonPanel({
  treeId,
  person,
  onCancel,
  onSaved,
  onClose,
}: {
  treeId: string;
  person: PersonRow;
  onCancel: () => void;
  onSaved: () => void;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [conflict, setConflict] = useState<string[] | null>(null);

  const form = useAppForm({
    defaultValues: {
      givenName: person.givenName ?? '',
      surname: person.surname ?? '',
      sex: person.sex ?? '',
      birthDate: person.birthDate ?? '',
      birthPlace: person.birthPlace ?? '',
      deathDate: person.deathDate ?? '',
      deathPlace: person.deathPlace ?? '',
      bioMd: person.bioMd ?? '',
      notesMd: person.notesMd ?? '',
    },
    validators: { onChange: editSchema },
    onSubmit: async ({ value }) => {
      const changes: Record<string, string | null> = {};
      const current: Record<string, string | null> = {
        givenName: person.givenName,
        surname: person.surname,
        sex: person.sex,
        birthDate: person.birthDate,
        birthPlace: person.birthPlace,
        deathDate: person.deathDate,
        deathPlace: person.deathPlace,
        bioMd: person.bioMd,
        notesMd: person.notesMd,
      };
      for (const [k, v] of Object.entries(value)) {
        const next = v === '' ? null : v;
        if (next !== current[k]) changes[k] = next;
      }
      if (Object.keys(changes).length === 0) {
        onSaved();
        return;
      }
      try {
        setConflict(null);
        await patchPerson(person.id, {
          expectedVersion: person.version,
          changes,
        });
        qc.invalidateQueries({ queryKey: ['tree', treeId, 'people'] });
        onSaved();
      } catch (err) {
        if (err instanceof ConflictError) {
          setConflict(err.conflicts);
          qc.invalidateQueries({ queryKey: ['tree', treeId, 'people'] });
        } else {
          throw err;
        }
      }
    },
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        form.handleSubmit();
      }}
      className="flex flex-1 flex-col overflow-hidden"
    >
      <header className="flex items-center justify-between border-b px-6 py-4">
        <div>
          <h2 className="font-serif text-xl tracking-tight">Rediger person</h2>
          <p className="text-xs text-muted-foreground">
            Endringer lagres som en ny versjon.
          </p>
        </div>
        <Button size="icon" variant="ghost" className="h-8 w-8" onClick={onClose} type="button">
          <X className="size-4" />
        </Button>
      </header>

      <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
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

        <Separator />

        <div className="grid grid-cols-2 gap-3">
          <form.AppField name="birthDate">
            {(field) => <field.TextField label="Født" placeholder="ABT 1850" />}
          </form.AppField>
          <form.AppField name="birthPlace">
            {(field) => <field.TextField label="Fødested" />}
          </form.AppField>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <form.AppField name="deathDate">
            {(field) => <field.TextField label="Død" />}
          </form.AppField>
          <form.AppField name="deathPlace">
            {(field) => <field.TextField label="Dødsted" />}
          </form.AppField>
        </div>

        <Separator />

        <form.AppField name="bioMd">
          {(field) => <field.TextField label="Biografi" />}
        </form.AppField>
        <form.AppField name="notesMd">
          {(field) => <field.TextField label="Notater" />}
        </form.AppField>

        {conflict && (
          <p className="text-sm text-destructive">
            Noen andre redigerte disse feltene: {conflict.join(', ')}. Last inn på nytt og prøv igjen.
          </p>
        )}
      </div>

      <div className="flex items-center justify-end gap-2 border-t px-6 py-3">
        <Button type="button" variant="outline" onClick={onCancel}>
          Avbryt
        </Button>
        <form.AppForm>
          <form.SubmitButton pendingLabel="Lagrer...">Lagre</form.SubmitButton>
        </form.AppForm>
      </div>
    </form>
  );
}

function DetailSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-3 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        {title}
      </h3>
      {children}
    </section>
  );
}

function Detail({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null;
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-foreground">{value}</dd>
    </>
  );
}

type RelPerson = {
  id: string;
  givenName: string | null;
  surname: string | null;
  birthDate: string | null;
  deathDate: string | null;
};

function RelationRow({
  label,
  people,
  onSelect,
}: {
  label: string;
  people: RelPerson[];
  onSelect?: (id: string) => void;
}) {
  return (
    <div className="px-4 py-3">
      <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        {label}
      </div>
      <div className="space-y-1">
        {people.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => onSelect?.(p.id)}
            className="flex w-full items-center gap-3 rounded-md px-1.5 py-1.5 text-left transition-colors hover:bg-accent"
          >
            <Avatar className="size-8">
              <AvatarFallback className="text-[10px]">{initials(p)}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">{fullName(p)}</div>
            </div>
            <div className="shrink-0 font-mono text-[10px] text-muted-foreground">
              {p.birthDate ?? ''}
              {p.deathDate ? `–${p.deathDate}` : p.birthDate ? '–' : ''}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

function joinDate(date: string | null, place: string | null): string | null {
  if (!date && !place) return null;
  return [date, place].filter(Boolean).join(' · ');
}

interface ComputedRelations {
  parents: RelPerson[];
  partners: RelPerson[];
  children: RelPerson[];
  siblings: RelPerson[];
}

function computeRelations(
  personId: string,
  people: RelPerson[],
  families: { id: string; husbandPersonId: string | null; wifePersonId: string | null }[],
  childLinks: { familyId: string; personId: string }[],
): ComputedRelations {
  const peopleMap = new Map(people.map((p) => [p.id, p]));
  const famById = new Map(families.map((f) => [f.id, f]));

  const parentFamily = childLinks.find((c) => c.personId === personId);
  const parents: RelPerson[] = [];
  const siblings: RelPerson[] = [];
  if (parentFamily) {
    const fam = famById.get(parentFamily.familyId);
    if (fam) {
      for (const pid of [fam.husbandPersonId, fam.wifePersonId]) {
        if (pid && peopleMap.has(pid)) parents.push(peopleMap.get(pid)!);
      }
      for (const c of childLinks) {
        if (c.familyId === parentFamily.familyId && c.personId !== personId) {
          const p = peopleMap.get(c.personId);
          if (p) siblings.push(p);
        }
      }
    }
  }

  const spouseFamilies = families.filter(
    (f) => f.husbandPersonId === personId || f.wifePersonId === personId,
  );
  const partners: RelPerson[] = [];
  const childrenOut: RelPerson[] = [];
  for (const f of spouseFamilies) {
    const spouseId = f.husbandPersonId === personId ? f.wifePersonId : f.husbandPersonId;
    if (spouseId && peopleMap.has(spouseId)) partners.push(peopleMap.get(spouseId)!);
    for (const c of childLinks) {
      if (c.familyId === f.id) {
        const p = peopleMap.get(c.personId);
        if (p) childrenOut.push(p);
      }
    }
  }

  return { parents, partners, children: childrenOut, siblings };
}
