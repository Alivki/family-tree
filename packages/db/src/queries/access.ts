import { and, eq, or, sql } from 'drizzle-orm';
import type { DB } from '../client';
import { tree, treeMember } from '../schema/tree';

/**
 * Shared predicate: user is owner OR accepted member of the tree.
 * Used by every query helper to enforce access control (we don't have RLS).
 */
export function treeAccessPredicate(userId: string) {
  return or(
    eq(tree.ownerId, userId),
    sql`EXISTS (
      SELECT 1 FROM ${treeMember}
      WHERE ${treeMember.treeId} = ${tree.id}
        AND ${treeMember.userId} = ${userId}
        AND ${treeMember.acceptedAt} IS NOT NULL
    )`,
  );
}

export async function assertTreeAccess(
  dbi: DB,
  treeId: string,
  userId: string,
  requiredRole: 'viewer' | 'editor' | 'owner' = 'viewer',
): Promise<void> {
  const rows = await dbi
    .select({ ownerId: tree.ownerId })
    .from(tree)
    .where(and(eq(tree.id, treeId), treeAccessPredicate(userId)))
    .limit(1);
  if (rows.length === 0) throw new AccessDeniedError(treeId);

  if (requiredRole === 'viewer') return;
  if (rows[0]!.ownerId === userId) return;

  const member = await dbi
    .select({ role: treeMember.role })
    .from(treeMember)
    .where(and(eq(treeMember.treeId, treeId), eq(treeMember.userId, userId)))
    .limit(1);
  const role = member[0]?.role;
  if (requiredRole === 'owner' && role !== 'owner') {
    throw new AccessDeniedError(treeId);
  }
  if (requiredRole === 'editor' && role !== 'owner' && role !== 'editor') {
    throw new AccessDeniedError(treeId);
  }
}

export class AccessDeniedError extends Error {
  constructor(public readonly treeId: string) {
    super(`access denied to tree ${treeId}`);
    this.name = 'AccessDeniedError';
  }
}
