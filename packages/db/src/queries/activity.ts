import { and, asc, desc, eq, ilike, inArray, or, sql, type SQL } from 'drizzle-orm';
import { db } from '../client';
import { user } from '../schema/auth';
import {
  entityChangeLog,
  family,
  person,
  tree,
} from '../schema/tree';
import { treeAccessPredicate, assertTreeAccess } from './access';

export interface ActivityRow {
  id: string;
  treeId: string;
  treeName: string | null;
  entityKind: string;
  entityId: string;
  targetName: string | null;
  changedFields: string[];
  fromVersion: number;
  toVersion: number;
  at: Date;
  actorId: string | null;
  actorName: string | null;
  actorEmail: string | null;
}

export interface ActivityFilters {
  treeIds?: string[];
  search?: string;
  sortBy?: 'at' | 'treeName' | 'actorName' | 'entityKind' | 'targetName';
  sortDir?: 'asc' | 'desc';
  type?: 'all' | 'create' | 'edit';
  limit?: number;
}

export async function listUserActivity(
  userId: string,
  filters: ActivityFilters = {},
): Promise<ActivityRow[]> {
  const accessibleTrees = await db
    .select({ id: tree.id })
    .from(tree)
    .where(treeAccessPredicate(userId));
  const accessibleIds = accessibleTrees.map((r) => r.id);
  if (accessibleIds.length === 0) return [];

  let ids = accessibleIds;
  if (filters.treeIds && filters.treeIds.length > 0) {
    const allowed = new Set(accessibleIds);
    ids = filters.treeIds.filter((id) => allowed.has(id));
    if (ids.length === 0) return [];
  }
  return queryActivity(ids, filters);
}

export async function listTreeActivity(
  treeId: string,
  userId: string,
  filters: ActivityFilters = {},
): Promise<ActivityRow[]> {
  await assertTreeAccess(db, treeId, userId, 'viewer');
  return queryActivity([treeId], filters);
}

async function queryActivity(
  treeIds: string[],
  filters: ActivityFilters,
): Promise<ActivityRow[]> {
  const limit = filters.limit ?? 100;
  const conds: SQL[] = [inArray(entityChangeLog.treeId, treeIds)];

  if (filters.type === 'create') {
    conds.push(sql`${entityChangeLog.changedFields} @> '["__created__"]'::jsonb`);
  } else if (filters.type === 'edit') {
    conds.push(sql`NOT (${entityChangeLog.changedFields} @> '["__created__"]'::jsonb)`);
  }

  if (filters.search && filters.search.trim()) {
    const q = `%${filters.search.trim()}%`;
    const searchCond = or(
      ilike(user.name, q),
      ilike(user.email, q),
      ilike(tree.name, q),
      ilike(entityChangeLog.entityId, q),
    );
    if (searchCond) conds.push(searchCond);
  }

  const sortBy = filters.sortBy ?? 'at';
  const sortDir = filters.sortDir ?? 'desc';
  const dir = sortDir === 'asc' ? asc : desc;
  const orderCol =
    sortBy === 'treeName'
      ? tree.name
      : sortBy === 'actorName'
        ? user.name
        : sortBy === 'entityKind'
          ? entityChangeLog.entityKind
          : entityChangeLog.at;

  const rows = await db
    .select({
      id: entityChangeLog.id,
      treeId: entityChangeLog.treeId,
      entityKind: entityChangeLog.entityKind,
      entityId: entityChangeLog.entityId,
      changedFields: entityChangeLog.changedFields,
      fromVersion: entityChangeLog.fromVersion,
      toVersion: entityChangeLog.toVersion,
      at: entityChangeLog.at,
      actorId: entityChangeLog.authorId,
      actorName: user.name,
      actorEmail: user.email,
      treeName: tree.name,
    })
    .from(entityChangeLog)
    .leftJoin(user, eq(user.id, entityChangeLog.authorId))
    .leftJoin(tree, eq(tree.id, entityChangeLog.treeId))
    .where(and(...conds))
    .orderBy(dir(orderCol), desc(entityChangeLog.at))
    .limit(limit);

  const personIds = rows.filter((r) => r.entityKind === 'person').map((r) => r.entityId);
  const familyIds = rows.filter((r) => r.entityKind === 'family').map((r) => r.entityId);

  const personNames = new Map<string, string>();
  if (personIds.length) {
    const ps = await db
      .select({ id: person.id, givenName: person.givenName, surname: person.surname })
      .from(person)
      .where(inArray(person.id, personIds));
    for (const p of ps) {
      personNames.set(p.id, [p.givenName, p.surname].filter(Boolean).join(' ') || 'Uten navn');
    }
  }
  const familyLabels = new Map<string, string>();
  if (familyIds.length) {
    const fs = await db.select().from(family).where(inArray(family.id, familyIds));
    for (const f of fs) familyLabels.set(f.id, `Familie ${f.gedcomId}`);
  }

  let resolved: ActivityRow[] = rows.map((r) => ({
    ...r,
    targetName:
      r.entityKind === 'person'
        ? personNames.get(r.entityId) ?? null
        : r.entityKind === 'family'
          ? familyLabels.get(r.entityId) ?? null
          : null,
  }));

  if (filters.search && filters.search.trim()) {
    const q = filters.search.trim().toLowerCase();
    resolved = resolved.filter((r) => {
      if (r.targetName && r.targetName.toLowerCase().includes(q)) return true;
      if (r.actorName && r.actorName.toLowerCase().includes(q)) return true;
      if (r.actorEmail && r.actorEmail.toLowerCase().includes(q)) return true;
      if (r.treeName && r.treeName.toLowerCase().includes(q)) return true;
      return false;
    });
  }

  if (sortBy === 'targetName') {
    resolved.sort((a, b) => {
      const an = (a.targetName ?? '').toLowerCase();
      const bn = (b.targetName ?? '').toLowerCase();
      const cmp = an.localeCompare(bn);
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }

  return resolved;
}

