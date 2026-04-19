import { and, desc, eq, gt, or, sql } from 'drizzle-orm';
import { ulid } from 'ulid';
import { db } from '../client';
import {
  entityChangeLog,
  person,
  family,
  tree,
  treeMember,
  type GedcomVersion,
  type NewTree,
} from '../schema/tree';
import { assertTreeAccess, treeAccessPredicate } from './access';

export async function listTreesForUser(userId: string) {
  return db
    .select({
      id: tree.id,
      name: tree.name,
      description: tree.description,
      ownerId: tree.ownerId,
      gedcomVersion: tree.gedcomVersion,
      version: tree.version,
      updatedAt: tree.updatedAt,
      personCount: sql<number>`count(${person.id})`.as('person_count'),
    })
    .from(tree)
    .leftJoin(person, eq(person.treeId, tree.id))
    .where(treeAccessPredicate(userId))
    .groupBy(tree.id)
    .orderBy(desc(tree.updatedAt));
}

export async function getTreeForUser(treeId: string, userId: string) {
  await assertTreeAccess(db, treeId, userId, 'viewer');
  const rows = await db.select().from(tree).where(eq(tree.id, treeId)).limit(1);
  return rows[0] ?? null;
}

export async function createTreeForUser(
  userId: string,
  input: Pick<NewTree, 'name' | 'description' | 'gedcomVersion'>,
) {
  const id = ulid();
  const [row] = await db
    .insert(tree)
    .values({
      id,
      ownerId: userId,
      name: input.name,
      description: input.description ?? null,
      gedcomVersion: (input.gedcomVersion ?? '7.0') as GedcomVersion,
    })
    .returning();
  await db.insert(entityChangeLog).values({
    id: ulid(),
    treeId: id,
    entityKind: 'tree',
    entityId: id,
    fromVersion: 0,
    toVersion: 0,
    changedFields: ['__created__'],
    patch: { name: input.name },
    authorId: userId,
  });
  return row!;
}

export async function deleteTreeForUser(treeId: string, userId: string) {
  await assertTreeAccess(db, treeId, userId, 'owner');
  await db.delete(tree).where(eq(tree.id, treeId));
}

/**
 * Incremental sync: rows changed since the client's last-seen version.
 * Used by the "save and sync" protocol — see plan §4.
 */
export async function getPeopleSince(
  treeId: string,
  userId: string,
  sinceVersion: number,
) {
  await assertTreeAccess(db, treeId, userId, 'viewer');
  return db
    .select()
    .from(person)
    .where(and(eq(person.treeId, treeId), gt(person.version, sinceVersion)));
}

export async function getFamiliesSince(
  treeId: string,
  userId: string,
  sinceVersion: number,
) {
  await assertTreeAccess(db, treeId, userId, 'viewer');
  return db
    .select()
    .from(family)
    .where(and(eq(family.treeId, treeId), gt(family.version, sinceVersion)));
}

export async function bumpTreeVersion(treeId: string) {
  await db
    .update(tree)
    .set({ version: sql`${tree.version} + 1`, updatedAt: new Date() })
    .where(eq(tree.id, treeId));
}

/** Snapshot of tree membership for the share/invite UI. */
export async function listTreeMembers(treeId: string, userId: string) {
  await assertTreeAccess(db, treeId, userId, 'viewer');
  return db.select().from(treeMember).where(eq(treeMember.treeId, treeId));
}

export async function addTreeMember(
  treeId: string,
  actorUserId: string,
  target: { userId: string; role: 'viewer' | 'editor' | 'owner' },
) {
  await assertTreeAccess(db, treeId, actorUserId, 'owner');
  await db
    .insert(treeMember)
    .values({
      treeId,
      userId: target.userId,
      role: target.role,
      acceptedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [treeMember.treeId, treeMember.userId],
      set: { role: target.role },
    });
}

// Used by the auth scope that lets us avoid joins in hot paths when we already
// know the user is the owner. Callers outside this module must use assertTreeAccess.
export const _internal = { and, eq, or };
