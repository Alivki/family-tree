import { z } from 'zod';

export const createTreeSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  gedcomVersion: z.enum(['5.5', '5.5.1', '7.0']).optional(),
});
export type CreateTreeInput = z.infer<typeof createTreeSchema>;

export const treeIdParamSchema = z.object({
  id: z.string().min(1),
});

export const personIdParamSchema = z.object({
  id: z.string().min(1),
});

export const createPersonSchema = z.object({
  gedcomId: z.string().optional(),
  givenName: z.string().max(200).optional(),
  surname: z.string().max(200).optional(),
  sex: z.enum(['M', 'F', 'U', 'X']).optional(),
  birthDate: z.string().max(100).optional(),
  deathDate: z.string().max(100).optional(),
  birthPlace: z.string().max(500).optional(),
  deathPlace: z.string().max(500).optional(),
  bioMd: z.string().max(100_000).optional(),
  notesMd: z.string().max(100_000).optional(),
  canvasX: z.number().optional(),
  canvasY: z.number().optional(),
});
export type CreatePersonInput = z.infer<typeof createPersonSchema>;

export const patchPersonSchema = z.object({
  expectedVersion: z.number().int().nonnegative(),
  changes: z
    .record(
      z.string(),
      z.union([z.string(), z.number(), z.boolean(), z.null()]),
    )
    .refine((v) => Object.keys(v).length > 0, 'changes must not be empty'),
});
export type PatchPersonInput = z.infer<typeof patchPersonSchema>;

export const sinceVersionQuerySchema = z.object({
  since: z.coerce.number().int().nonnegative().default(0),
});

export const gedcomFormatQuerySchema = z.object({
  format: z.enum(['v7-text', 'v7-json', 'v5.5.1-text']).default('v7-text'),
});

export const mediaUploadUrlSchema = z.object({
  filename: z.string().min(1).max(256),
  mime: z.string().min(1).max(128),
  sizeBytes: z.number().int().positive().max(50 * 1024 * 1024),
});

const personSeedSchema = z.object({
  givenName: z.string().max(200).optional(),
  surname: z.string().max(200).optional(),
  sex: z.enum(['M', 'F', 'U', 'X']).optional(),
  birthDate: z.string().max(100).optional(),
  deathDate: z.string().max(100).optional(),
});
export type PersonSeedInput = z.infer<typeof personSeedSchema>;

export const quickAddSchema = z.object({
  kind: z.enum(['partner', 'child', 'brother', 'sister', 'parents', 'ex']),
  relativeId: z.string().min(1),
  person: personSeedSchema.optional(),
  father: personSeedSchema.optional(),
  mother: personSeedSchema.optional(),
});
export type QuickAddRequest = z.infer<typeof quickAddSchema>;

export const linkPeopleSchema = z.object({
  sourceId: z.string().min(1),
  targetId: z.string().min(1),
  kind: z.enum(['partner', 'ex', 'parent', 'child', 'sibling']),
});
export type LinkPeopleRequest = z.infer<typeof linkPeopleSchema>;

export const patchTreeSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(2000).nullable().optional(),
  gedcomVersion: z.enum(['5.5', '5.5.1', '7.0']).optional(),
});
export type PatchTreeInput = z.infer<typeof patchTreeSchema>;

export const activityQuerySchema = z.object({
  treeIds: z.string().optional(),
  search: z.string().max(200).optional(),
  sortBy: z
    .enum(['at', 'treeName', 'actorName', 'entityKind', 'targetName'])
    .default('at'),
  sortDir: z.enum(['asc', 'desc']).default('desc'),
  type: z.enum(['all', 'create', 'edit']).default('all'),
  limit: z.coerce.number().int().positive().max(500).default(100),
});
export type ActivityQuery = z.infer<typeof activityQuerySchema>;

export const confirmMediaSchema = z.object({
  objectKey: z.string().min(1),
  mime: z.string().min(1),
  sizeBytes: z.number().int().positive(),
  sha256: z.string().min(1).optional(),
  width: z.number().int().nonnegative().optional(),
  height: z.number().int().nonnegative().optional(),
});
