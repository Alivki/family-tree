import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { zValidator } from '@hono/zod-validator';
import { ulid } from 'ulid';
import {
  AccessDeniedError,
  addTreeMember,
  createPerson,
  createTreeForUser,
  deletePerson,
  deleteTreeForUser,
  getCanonicalTree,
  getFamiliesSince,
  getPeopleSince,
  getPerson,
  getTreeForUser,
  insertMedia,
  linkPeople,
  listChildOfFamily,
  listFamilies,
  listMedia,
  listPeople,
  listTreeActivity,
  listTreeMembers,
  listTreesForUser,
  listUserActivity,
  patchPerson,
  patchTree,
  quickAdd,
  replaceTreeFromGedcom,
} from '@repo/db/queries';
import { parseGedcom, serializeGedcom, type GedcomDocument } from '@repo/gedcom';
import { AuthRequiredError, auth, requireSession } from './auth';
import { cdnUrlFor, headObject, presignPutUrl } from './media';
import {
  activityQuerySchema,
  confirmMediaSchema,
  createPersonSchema,
  createTreeSchema,
  gedcomFormatQuerySchema,
  linkPeopleSchema,
  mediaUploadUrlSchema,
  patchPersonSchema,
  patchTreeSchema,
  personIdParamSchema,
  quickAddSchema,
  sinceVersionQuerySchema,
  treeIdParamSchema,
} from './schemas';

const trustedOrigins = (process.env.TRUSTED_ORIGINS ?? 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

export const app = new Hono()
  .use('*', logger())
  .use(
    '*',
    cors({
      origin: (origin) => (origin && trustedOrigins.includes(origin) ? origin : ''),
      credentials: true,
    }),
  )
  .onError((err, c) => {
    if (err instanceof AuthRequiredError) return c.json({ error: err.message }, 401);
    if (err instanceof AccessDeniedError) return c.json({ error: err.message }, 403);
    console.error(err);
    return c.json({ error: 'internal error' }, 500);
  })
  .on(['GET', 'POST'], '/api/auth/*', (c) => auth.handler(c.req.raw))
  .get('/health', (c) => c.json({ ok: true }))
  .get('/api/me', async (c) => {
    const { session } = await requireSession(c);
    return c.json({ user: session.user });
  })
  .get('/api/trees', async (c) => {
    const { userId } = await requireSession(c);
    const rows = await listTreesForUser(userId);
    return c.json(rows);
  })
  .get(
    '/api/activity',
    zValidator('query', activityQuerySchema),
    async (c) => {
      const { userId } = await requireSession(c);
      const q = c.req.valid('query');
      const rows = await listUserActivity(userId, {
        treeIds: q.treeIds ? q.treeIds.split(',').filter(Boolean) : undefined,
        search: q.search,
        sortBy: q.sortBy,
        sortDir: q.sortDir,
        type: q.type,
        limit: q.limit,
      });
      return c.json(rows);
    },
  )
  .get(
    '/api/trees/:id/activity',
    zValidator('param', treeIdParamSchema),
    zValidator('query', activityQuerySchema),
    async (c) => {
      const { userId } = await requireSession(c);
      const { id } = c.req.valid('param');
      const q = c.req.valid('query');
      const rows = await listTreeActivity(id, userId, {
        search: q.search,
        sortBy: q.sortBy,
        sortDir: q.sortDir,
        type: q.type,
        limit: q.limit,
      });
      return c.json(rows);
    },
  )
  .post('/api/trees', zValidator('json', createTreeSchema), async (c) => {
    const { userId } = await requireSession(c);
    const input = c.req.valid('json');
    const tree = await createTreeForUser(userId, input);
    return c.json(tree, 201);
  })
  .get('/api/trees/:id', zValidator('param', treeIdParamSchema), async (c) => {
    const { userId } = await requireSession(c);
    const { id } = c.req.valid('param');
    const tree = await getTreeForUser(id, userId);
    if (!tree) return c.json({ error: 'not found' }, 404);
    const members = await listTreeMembers(id, userId);
    return c.json({ tree, members });
  })
  .patch(
    '/api/trees/:id',
    zValidator('param', treeIdParamSchema),
    zValidator('json', patchTreeSchema),
    async (c) => {
      const { userId } = await requireSession(c);
      const { id } = c.req.valid('param');
      const changes = c.req.valid('json');
      const row = await patchTree(id, userId, changes);
      return c.json(row);
    },
  )
  .delete('/api/trees/:id', zValidator('param', treeIdParamSchema), async (c) => {
    const { userId } = await requireSession(c);
    const { id } = c.req.valid('param');
    await deleteTreeForUser(id, userId);
    return c.json({ ok: true });
  })
  .get(
    '/api/trees/:id/people',
    zValidator('param', treeIdParamSchema),
    zValidator('query', sinceVersionQuerySchema),
    async (c) => {
      const { userId } = await requireSession(c);
      const { id } = c.req.valid('param');
      const { since } = c.req.valid('query');
      const rows = since > 0
        ? await getPeopleSince(id, userId, since)
        : await listPeople(id, userId);
      return c.json(rows);
    },
  )
  .get(
    '/api/trees/:id/families',
    zValidator('param', treeIdParamSchema),
    zValidator('query', sinceVersionQuerySchema),
    async (c) => {
      const { userId } = await requireSession(c);
      const { id } = c.req.valid('param');
      const { since } = c.req.valid('query');
      const rows = since > 0
        ? await getFamiliesSince(id, userId, since)
        : await listFamilies(id, userId);
      return c.json(rows);
    },
  )
  .post(
    '/api/trees/:id/people',
    zValidator('param', treeIdParamSchema),
    zValidator('json', createPersonSchema),
    async (c) => {
      const { userId } = await requireSession(c);
      const { id } = c.req.valid('param');
      const input = c.req.valid('json');
      const row = await createPerson(id, userId, input);
      return c.json(row, 201);
    },
  )
  .get(
    '/api/trees/:id/children',
    zValidator('param', treeIdParamSchema),
    async (c) => {
      const { userId } = await requireSession(c);
      const { id } = c.req.valid('param');
      const rows = await listChildOfFamily(id, userId);
      return c.json(rows);
    },
  )
  .post(
    '/api/trees/:id/quick-add',
    zValidator('param', treeIdParamSchema),
    zValidator('json', quickAddSchema),
    async (c) => {
      const { userId } = await requireSession(c);
      const { id } = c.req.valid('param');
      const input = c.req.valid('json');
      try {
        const result = await quickAdd(id, userId, input);
        return c.json(result, 201);
      } catch (err) {
        if (err instanceof Error && err.message.includes('already has a parent family')) {
          return c.json({ error: err.message }, 409);
        }
        throw err;
      }
    },
  )
  .post(
    '/api/trees/:id/link',
    zValidator('param', treeIdParamSchema),
    zValidator('json', linkPeopleSchema),
    async (c) => {
      const { userId } = await requireSession(c);
      const { id } = c.req.valid('param');
      const input = c.req.valid('json');
      try {
        const result = await linkPeople(id, userId, input);
        return c.json(result, 201);
      } catch (err) {
        if (err instanceof Error) return c.json({ error: err.message }, 400);
        throw err;
      }
    },
  )
  .patch(
    '/api/people/:id',
    zValidator('param', personIdParamSchema),
    zValidator('json', patchPersonSchema),
    async (c) => {
      const { userId } = await requireSession(c);
      const { id } = c.req.valid('param');
      const { expectedVersion, changes } = c.req.valid('json');
      const result = await patchPerson(id, userId, { expectedVersion, changes });
      if (!result.ok) {
        return c.json(
          { error: 'version conflict', current: result.current, conflicts: result.conflicts },
          409,
        );
      }
      return c.json({
        person: result.person,
        autoMerged: result.autoMerged,
      });
    },
  )
  .delete(
    '/api/people/:id',
    zValidator('param', personIdParamSchema),
    async (c) => {
      const { userId } = await requireSession(c);
      const { id } = c.req.valid('param');
      await deletePerson(id, userId);
      return c.json({ ok: true });
    },
  )
  .post(
    '/api/trees/:id/gedcom/import',
    zValidator('param', treeIdParamSchema),
    async (c) => {
      const { userId } = await requireSession(c);
      const { id } = c.req.valid('param');
      const text = await c.req.text();
      if (!text) return c.json({ error: 'empty body' }, 400);
      const doc = parseGedcom(text);
      await replaceTreeFromGedcom(id, userId, doc);
      return c.json({ ok: true, version: doc.version });
    },
  )
  .get(
    '/api/trees/:id/gedcom/export',
    zValidator('param', treeIdParamSchema),
    zValidator('query', gedcomFormatQuerySchema),
    async (c) => {
      const { userId } = await requireSession(c);
      const { id } = c.req.valid('param');
      const { format } = c.req.valid('query');
      const row = await getCanonicalTree(id, userId);
      if (!row) return c.json({ error: 'not found' }, 404);
      const doc = row.canonical as unknown as GedcomDocument;
      const body = serializeGedcom(doc, format);
      const mime = format === 'v7-json' ? 'application/json' : 'text/plain';
      const ext = format === 'v7-json' ? 'json' : 'ged';
      c.header('Content-Type', `${mime}; charset=utf-8`);
      c.header('Content-Disposition', `attachment; filename="tree-${id}.${ext}"`);
      return c.body(body);
    },
  )
  .get(
    '/api/trees/:id/media',
    zValidator('param', treeIdParamSchema),
    async (c) => {
      const { userId } = await requireSession(c);
      const { id } = c.req.valid('param');
      const rows = await listMedia(id, userId);
      return c.json(rows);
    },
  )
  .post(
    '/api/trees/:id/media/upload-url',
    zValidator('param', treeIdParamSchema),
    zValidator('json', mediaUploadUrlSchema),
    async (c) => {
      const { userId } = await requireSession(c);
      const { id } = c.req.valid('param');
      const { filename, mime, sizeBytes } = c.req.valid('json');
      // Validate the user actually has editor access before signing.
      const tree = await getTreeForUser(id, userId);
      if (!tree) return c.json({ error: 'not found' }, 404);
      const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
      const objectKey = `${id}/${ulid()}/${safeName}`;
      const uploadUrl = await presignPutUrl({ key: objectKey, mime, sizeBytes });
      return c.json({
        uploadUrl,
        objectKey,
        cdnUrl: cdnUrlFor(objectKey),
      });
    },
  )
  .post(
    '/api/trees/:id/media',
    zValidator('param', treeIdParamSchema),
    zValidator('json', confirmMediaSchema),
    async (c) => {
      const { userId } = await requireSession(c);
      const { id } = c.req.valid('param');
      const input = c.req.valid('json');
      const head = await headObject(input.objectKey);
      if (!head.exists) {
        return c.json({ error: 'object not found in bucket' }, 400);
      }
      const row = await insertMedia(id, userId, {
        objectKey: input.objectKey,
        cdnUrl: cdnUrlFor(input.objectKey),
        mime: input.mime,
        sizeBytes: input.sizeBytes,
        width: input.width ?? null,
        height: input.height ?? null,
        sha256: input.sha256 ?? null,
        raw: {},
      });
      return c.json(row, 201);
    },
  )
  .post(
    '/api/trees/:id/members',
    zValidator('param', treeIdParamSchema),
    async (c) => {
      const { userId } = await requireSession(c);
      const { id } = c.req.valid('param');
      const body = (await c.req.json()) as {
        userId: string;
        role: 'viewer' | 'editor' | 'owner';
      };
      await addTreeMember(id, userId, body);
      return c.json({ ok: true });
    },
  );

export type AppType = typeof app;
