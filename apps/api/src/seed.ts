/**
 * Dev seed: creates an admin user via Better Auth and a demo tree.
 * Idempotent — re-running re-uses the existing user and creates a new tree.
 *
 * Run: bun --filter @repo/api seed
 */
import { db, eq } from '@repo/db';
import {
  user as userTable,
  tree as treeTable,
} from '@repo/db/schema';
import { createPerson, createTreeForUser, quickAdd } from '@repo/db/queries';
import { auth } from './auth';

const ADMIN_EMAIL = 'admin@example.com';
const ADMIN_PASSWORD = 'Admin!234Passord';
const ADMIN_NAME = 'Admin Nordheim';

async function ensureAdmin(): Promise<string> {
  const existing = await db
    .select()
    .from(userTable)
    .where(eq(userTable.email, ADMIN_EMAIL))
    .limit(1);
  if (existing[0]) {
    console.log(`reusing existing admin user ${existing[0].id}`);
    return existing[0].id;
  }
  const res = await auth.api.signUpEmail({
    body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD, name: ADMIN_NAME },
  });
  const uid = res.user.id;
  console.log(`created admin user ${uid}`);
  return uid;
}

async function seedTree(userId: string) {
  const tree = await createTreeForUser(userId, {
    name: 'Nordheim-slekten',
    description: 'Demodata for utvikling',
    gedcomVersion: '7.0',
  });
  console.log(`created tree ${tree.id}`);

  const ego = await createPerson(tree.id, userId, {
    givenName: 'Ola',
    surname: 'Nordheim',
    sex: 'M',
    birthDate: '1985-06-14',
    birthPlace: 'Bergen',
    canvasX: 0,
    canvasY: 0,
  });

  // Partner + two kids
  const partner = await quickAdd(tree.id, userId, {
    kind: 'partner',
    relativeId: ego.id,
    person: { givenName: 'Kari', surname: 'Nordheim', sex: 'F', birthDate: '1987-02-03' },
  });
  void partner;

  await quickAdd(tree.id, userId, {
    kind: 'child',
    relativeId: ego.id,
    person: { givenName: 'Åse', surname: 'Nordheim', sex: 'F', birthDate: '2015-08-21' },
  });
  await quickAdd(tree.id, userId, {
    kind: 'child',
    relativeId: ego.id,
    person: { givenName: 'Einar', surname: 'Nordheim', sex: 'M', birthDate: '2018-11-04' },
  });

  // Ego's parents + a sibling
  await quickAdd(tree.id, userId, {
    kind: 'parents',
    relativeId: ego.id,
    father: { givenName: 'Lars', surname: 'Nordheim', birthDate: '1955-03-10' },
    mother: { givenName: 'Ingrid', surname: 'Berg', birthDate: '1958-07-22' },
  });
  await quickAdd(tree.id, userId, {
    kind: 'sister',
    relativeId: ego.id,
    person: { givenName: 'Marit', surname: 'Nordheim', birthDate: '1982-04-17' },
  });

  return tree;
}

async function main() {
  const userId = await ensureAdmin();

  // If this user already owns trees, skip re-seeding to avoid duplicates.
  const owned = await db
    .select({ id: treeTable.id })
    .from(treeTable)
    .where(eq(treeTable.ownerId, userId));
  if (owned.length > 0) {
    console.log(`user already owns ${owned.length} tree(s); skipping tree seed`);
  } else {
    await seedTree(userId);
  }

  console.log('\n=== SEED COMPLETE ===');
  console.log(`email:    ${ADMIN_EMAIL}`);
  console.log(`password: ${ADMIN_PASSWORD}`);
  console.log('=====================\n');
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
