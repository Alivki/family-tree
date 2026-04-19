import { and, eq, gt, sql } from 'drizzle-orm';
import { ulid } from 'ulid';
import { db } from '../client';
import {
  entityChangeLog,
  person,
  tree,
  type NewPerson,
  type Person,
} from '../schema/tree';
import { assertTreeAccess } from './access';

/**
 * PATCH with optimistic concurrency, field-level patches, and auto-merge.
 *
 * Returns:
 *   { ok: true, person, autoMerged } on success.
 *   { ok: false, conflicts, current } when the same field was edited twice.
 *
 * See .claude/architecture-plan.md §4 for the protocol and merge rules.
 */
export type PatchResult =
  | { ok: true; person: Person; autoMerged: boolean }
  | { ok: false; current: Person; conflicts: string[] };

export async function patchPerson(
  personId: string,
  userId: string,
  args: { expectedVersion: number; changes: Record<string, unknown> },
): Promise<PatchResult> {
  return db.transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(person)
      .where(eq(person.id, personId))
      .for('update')
      .limit(1);
    const current = rows[0];
    if (!current) throw new Error(`person ${personId} not found`);

    await assertTreeAccess(tx as unknown as typeof db, current.treeId, userId, 'editor');

    const changedFields = Object.keys(args.changes);

    // Case 1: client is current — apply directly.
    if (current.version === args.expectedVersion) {
      return applyPatch(tx, current, args.changes, userId, false);
    }

    // Case 2: client is behind — check for same-field conflicts.
    const log = await tx
      .select({ fields: entityChangeLog.changedFields })
      .from(entityChangeLog)
      .where(
        and(
          eq(entityChangeLog.entityKind, 'person'),
          eq(entityChangeLog.entityId, personId),
          gt(entityChangeLog.toVersion, args.expectedVersion),
        ),
      );
    const touched = new Set(log.flatMap((r) => r.fields));
    const conflicts = changedFields.filter((f) => touched.has(f));
    if (conflicts.length > 0) {
      return { ok: false as const, current, conflicts };
    }
    return applyPatch(tx, current, args.changes, userId, true);
  });
}

async function applyPatch(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  current: Person,
  changes: Record<string, unknown>,
  userId: string,
  autoMerged: boolean,
): Promise<PatchResult> {
  const nextVersion = current.version + 1;
  const allowed = new Set<keyof Person>([
    'givenName',
    'surname',
    'sex',
    'birthDate',
    'birthDateStart',
    'birthDateEnd',
    'birthPlace',
    'deathDate',
    'deathDateStart',
    'deathDateEnd',
    'deathPlace',
    'bioMd',
    'notesMd',
    'primaryMediaId',
    'canvasX',
    'canvasY',
  ]);
  const patch: Partial<NewPerson> = {};
  for (const [k, v] of Object.entries(changes)) {
    if (allowed.has(k as keyof Person)) {
      (patch as Record<string, unknown>)[k] = v;
    }
  }
  const [updated] = await tx
    .update(person)
    .set({
      ...patch,
      version: nextVersion,
      updatedAt: new Date(),
      updatedBy: userId,
    })
    .where(eq(person.id, current.id))
    .returning();

  const changedKeys = Object.keys(patch);
  const isCanvasOnly =
    changedKeys.length > 0 && changedKeys.every((k) => k === 'canvasX' || k === 'canvasY');

  if (!isCanvasOnly) {
    await tx.insert(entityChangeLog).values({
      id: ulid(),
      treeId: current.treeId,
      entityKind: 'person',
      entityId: current.id,
      fromVersion: current.version,
      toVersion: nextVersion,
      changedFields: changedKeys,
      patch,
      authorId: userId,
    });
    await tx
      .update(tree)
      .set({ version: sql`${tree.version} + 1`, updatedAt: new Date() })
      .where(eq(tree.id, current.treeId));
  }

  return { ok: true as const, person: updated!, autoMerged };
}

export async function listPeople(treeId: string, userId: string) {
  await assertTreeAccess(db, treeId, userId, 'viewer');
  return db.select().from(person).where(eq(person.treeId, treeId));
}

export async function getPerson(personId: string, userId: string) {
  const rows = await db
    .select()
    .from(person)
    .where(eq(person.id, personId))
    .limit(1);
  const p = rows[0];
  if (!p) return null;
  await assertTreeAccess(db, p.treeId, userId, 'viewer');
  return p;
}

export async function createPerson(
  treeId: string,
  userId: string,
  input: Omit<NewPerson, 'id' | 'treeId' | 'version' | 'updatedAt' | 'updatedBy' | 'gedcomId'> & {
    gedcomId?: string;
  },
): Promise<Person> {
  await assertTreeAccess(db, treeId, userId, 'editor');
  const id = ulid();
  const gedcomId = input.gedcomId ?? `@I${id.slice(-6)}@`;
  const [row] = await db
    .insert(person)
    .values({
      ...input,
      id,
      treeId,
      gedcomId,
      updatedBy: userId,
    })
    .returning();
  await db.insert(entityChangeLog).values({
    id: ulid(),
    treeId,
    entityKind: 'person',
    entityId: id,
    fromVersion: 0,
    toVersion: 0,
    changedFields: ['__created__'],
    patch: { givenName: row!.givenName, surname: row!.surname },
    authorId: userId,
  });
  await db
    .update(tree)
    .set({ version: sql`${tree.version} + 1`, updatedAt: new Date() })
    .where(eq(tree.id, treeId));
  return row!;
}

export async function deletePerson(personId: string, userId: string) {
  const p = await getPerson(personId, userId);
  if (!p) return;
  await assertTreeAccess(db, p.treeId, userId, 'editor');
  await db.delete(person).where(eq(person.id, personId));
  await db
    .update(tree)
    .set({ version: sql`${tree.version} + 1`, updatedAt: new Date() })
    .where(eq(tree.id, p.treeId));
}

