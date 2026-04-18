/**
 * Family-tree schema. See .claude/architecture-plan.md §2.
 *
 *   tree.canonical  = source of truth (GEDCOM 7 data-model JSONB).
 *   person/family/event/... = projection rebuildable from canonical.
 *   entity_change_log = per-field patch log; used by PATCH merge rules
 *                        to decide auto-merge vs 409 on optimistic-concurrency.
 */
import {
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { user } from './auth';

/** Preferred export version for a tree. */
export const gedcomVersionValues = ['5.5', '5.5.1', '7.0'] as const;
export type GedcomVersion = (typeof gedcomVersionValues)[number];

export const tree = pgTable('tree', {
  id: text('id').primaryKey(),
  ownerId: text('owner_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  description: text('description'),
  gedcomVersion: text('gedcom_version').notNull().default('7.0').$type<GedcomVersion>(),
  canonical: jsonb('canonical').notNull().default(sql`'{}'::jsonb`),
  version: integer('version').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const treeRole = ['viewer', 'editor', 'owner'] as const;
export type TreeRole = (typeof treeRole)[number];

export const treeMember = pgTable(
  'tree_member',
  {
    treeId: text('tree_id')
      .notNull()
      .references(() => tree.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    role: text('role').notNull().$type<TreeRole>(),
    invitedAt: timestamp('invited_at', { withTimezone: true }).notNull().defaultNow(),
    acceptedAt: timestamp('accepted_at', { withTimezone: true }),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.treeId, t.userId] }),
    userIdx: index('tree_member_user_idx').on(t.userId),
  }),
);

export const person = pgTable(
  'person',
  {
    id: text('id').primaryKey(),
    treeId: text('tree_id')
      .notNull()
      .references(() => tree.id, { onDelete: 'cascade' }),
    gedcomId: text('gedcom_id').notNull(),
    givenName: text('given_name'),
    surname: text('surname'),
    sex: text('sex'),
    birthDate: text('birth_date'),
    birthDateStart: text('birth_date_start'),
    birthDateEnd: text('birth_date_end'),
    birthPlace: text('birth_place'),
    deathDate: text('death_date'),
    deathDateStart: text('death_date_start'),
    deathDateEnd: text('death_date_end'),
    deathPlace: text('death_place'),
    bioMd: text('bio_md'),
    notesMd: text('notes_md'),
    primaryMediaId: text('primary_media_id'),
    canvasX: real('canvas_x'),
    canvasY: real('canvas_y'),
    raw: jsonb('raw').notNull().default(sql`'{}'::jsonb`),
    version: integer('version').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    updatedBy: text('updated_by').references(() => user.id, { onDelete: 'set null' }),
  },
  (t) => ({
    treeGedcom: uniqueIndex('person_tree_gedcom_idx').on(t.treeId, t.gedcomId),
    nameIdx: index('person_tree_name_idx').on(t.treeId, t.surname, t.givenName),
  }),
);

export const family = pgTable(
  'family',
  {
    id: text('id').primaryKey(),
    treeId: text('tree_id')
      .notNull()
      .references(() => tree.id, { onDelete: 'cascade' }),
    gedcomId: text('gedcom_id').notNull(),
    husbandPersonId: text('husband_person_id').references(() => person.id, {
      onDelete: 'set null',
    }),
    wifePersonId: text('wife_person_id').references(() => person.id, {
      onDelete: 'set null',
    }),
    marriageDate: text('marriage_date'),
    marriagePlace: text('marriage_place'),
    raw: jsonb('raw').notNull().default(sql`'{}'::jsonb`),
    version: integer('version').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    updatedBy: text('updated_by').references(() => user.id, { onDelete: 'set null' }),
  },
  (t) => ({
    treeGedcom: uniqueIndex('family_tree_gedcom_idx').on(t.treeId, t.gedcomId),
  }),
);

export const childRelationship = [
  'birth',
  'adopted',
  'foster',
  'step',
  'unknown',
] as const;
export type ChildRelationship = (typeof childRelationship)[number];

export const childOfFamily = pgTable(
  'child_of_family',
  {
    treeId: text('tree_id')
      .notNull()
      .references(() => tree.id, { onDelete: 'cascade' }),
    familyId: text('family_id')
      .notNull()
      .references(() => family.id, { onDelete: 'cascade' }),
    personId: text('person_id')
      .notNull()
      .references(() => person.id, { onDelete: 'cascade' }),
    relationship: text('relationship').notNull().$type<ChildRelationship>().default('birth'),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.familyId, t.personId] }),
    personIdx: index('child_of_family_person_idx').on(t.personId),
  }),
);

export const event = pgTable(
  'event',
  {
    id: text('id').primaryKey(),
    treeId: text('tree_id')
      .notNull()
      .references(() => tree.id, { onDelete: 'cascade' }),
    personId: text('person_id').references(() => person.id, {
      onDelete: 'cascade',
    }),
    familyId: text('family_id').references(() => family.id, {
      onDelete: 'cascade',
    }),
    type: text('type').notNull(),
    dateRaw: text('date_raw'),
    dateStart: text('date_start'),
    dateEnd: text('date_end'),
    place: text('place'),
    raw: jsonb('raw').notNull().default(sql`'{}'::jsonb`),
  },
  (t) => ({
    personIdx: index('event_tree_person_idx').on(t.treeId, t.personId),
    dateIdx: index('event_tree_date_idx').on(t.treeId, t.dateStart),
  }),
);

export const source = pgTable('source', {
  id: text('id').primaryKey(),
  treeId: text('tree_id')
    .notNull()
    .references(() => tree.id, { onDelete: 'cascade' }),
  gedcomId: text('gedcom_id').notNull(),
  title: text('title'),
  author: text('author'),
  publication: text('publication'),
  raw: jsonb('raw').notNull().default(sql`'{}'::jsonb`),
});

export const citation = pgTable('citation', {
  id: text('id').primaryKey(),
  treeId: text('tree_id')
    .notNull()
    .references(() => tree.id, { onDelete: 'cascade' }),
  sourceId: text('source_id')
    .notNull()
    .references(() => source.id, { onDelete: 'cascade' }),
  entityKind: text('entity_kind').notNull(),
  entityId: text('entity_id').notNull(),
  page: text('page'),
  quality: integer('quality'),
});

export const media = pgTable('media', {
  id: text('id').primaryKey(),
  treeId: text('tree_id')
    .notNull()
    .references(() => tree.id, { onDelete: 'cascade' }),
  objectKey: text('object_key'),
  cdnUrl: text('cdn_url').notNull(),
  mime: text('mime'),
  sizeBytes: integer('size_bytes'),
  width: integer('width'),
  height: integer('height'),
  sha256: text('sha256'),
  raw: jsonb('raw').notNull().default(sql`'{}'::jsonb`),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const entityChangeLog = pgTable(
  'entity_change_log',
  {
    id: text('id').primaryKey(),
    treeId: text('tree_id')
      .notNull()
      .references(() => tree.id, { onDelete: 'cascade' }),
    entityKind: text('entity_kind').notNull(),
    entityId: text('entity_id').notNull(),
    fromVersion: integer('from_version').notNull(),
    toVersion: integer('to_version').notNull(),
    changedFields: text('changed_fields').array().notNull(),
    patch: jsonb('patch').notNull(),
    authorId: text('author_id').references(() => user.id, { onDelete: 'set null' }),
    at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    entityIdx: index('entity_change_log_entity_idx').on(
      t.entityKind,
      t.entityId,
      t.toVersion,
    ),
  }),
);

export type Tree = typeof tree.$inferSelect;
export type NewTree = typeof tree.$inferInsert;
export type Person = typeof person.$inferSelect;
export type NewPerson = typeof person.$inferInsert;
export type Family = typeof family.$inferSelect;
export type Event = typeof event.$inferSelect;
export type Media = typeof media.$inferSelect;
