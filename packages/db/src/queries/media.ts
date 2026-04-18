import { eq } from 'drizzle-orm';
import { ulid } from 'ulid';
import { db } from '../client';
import { media, type Media } from '../schema/tree';
import { assertTreeAccess } from './access';

export async function listMedia(treeId: string, userId: string): Promise<Media[]> {
  await assertTreeAccess(db, treeId, userId, 'viewer');
  return db.select().from(media).where(eq(media.treeId, treeId));
}

export async function insertMedia(
  treeId: string,
  userId: string,
  input: Omit<Media, 'id' | 'createdAt' | 'treeId'>,
): Promise<Media> {
  await assertTreeAccess(db, treeId, userId, 'editor');
  const id = ulid();
  const [row] = await db
    .insert(media)
    .values({ ...input, id, treeId })
    .returning();
  return row!;
}
