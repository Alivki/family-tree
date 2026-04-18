/**
 * Public surface of @repo/db. Everything goes through this module.
 *
 * Access-control rule: route handlers must NOT import `db` directly — they
 * must call the helpers in `@repo/db/queries`, which all take `userId` and
 * join `tree_member` to enforce membership. See CLAUDE.md.
 */
export { db, type DB } from './client';
export * as schema from './schema';
export * from './schema';
export {
  and,
  asc,
  desc,
  eq,
  gt,
  gte,
  inArray,
  lt,
  lte,
  ne,
  or,
  sql,
} from 'drizzle-orm';
