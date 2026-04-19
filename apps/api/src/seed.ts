/**
 * Dev seed: wipes the admin user (cascading all their trees and data) and
 * recreates a 22-person demo tree covering the verification structures from
 * `.claude/elk-layout-plan.md`: remarriage, step-parents, exes, multi-partner
 * families, half-siblings, and an unrelated branch.
 *
 * Run: bun --filter @repo/api seed
 */
import { ulid } from 'ulid';
import { db, eq } from '@repo/db';
import {
  childOfFamily,
  family,
  person,
  tree,
  user as userTable,
  type ChildRelationship,
} from '@repo/db/schema';
import { createTreeForUser } from '@repo/db/queries';
import { auth } from './auth';

const ADMIN_EMAIL = 'admin@example.com';
const ADMIN_PASSWORD = 'admin123';
const ADMIN_NAME = 'Admin';

async function wipeAdmin(): Promise<void> {
  const existing = await db
    .select()
    .from(userTable)
    .where(eq(userTable.email, ADMIN_EMAIL))
    .limit(1);
  if (!existing[0]) {
    console.log(`no existing admin to wipe`);
    return;
  }
  // ON DELETE CASCADE on session/account/tree/tree_member/etc. handles
  // the rest — deleting the user removes every tree they own and all
  // people/families/events transitively.
  await db.delete(userTable).where(eq(userTable.id, existing[0].id));
  console.log(`wiped admin user ${existing[0].id} (and all their data)`);
}

async function createAdmin(): Promise<string> {
  const res = await auth.api.signUpEmail({
    body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD, name: ADMIN_NAME },
  });
  console.log(`created admin user ${res.user.id}`);
  return res.user.id;
}

interface SeedPersonInput {
  givenName: string;
  surname: string;
  sex: 'M' | 'F' | 'U' | 'X';
  birthDate?: string;
  deathDate?: string;
}

async function seedTree(userId: string) {
  const t = await createTreeForUser(userId, {
    name: 'Nordheim & Hagen',
    description: 'Demodata: gjengifte, stebarn, eks, halvsøsken og en frittstående gren.',
    gedcomVersion: '7.0',
  });
  console.log(`created tree ${t.id}`);

  const insertPerson = async (seed: SeedPersonInput) => {
    const id = ulid();
    const [row] = await db
      .insert(person)
      .values({
        id,
        treeId: t.id,
        gedcomId: `@I${id.slice(-8)}@`,
        givenName: seed.givenName,
        surname: seed.surname,
        sex: seed.sex,
        birthDate: seed.birthDate ?? null,
        deathDate: seed.deathDate ?? null,
        updatedBy: userId,
      })
      .returning();
    return row!;
  };

  const insertFamily = async (fields: {
    husband?: string | null;
    wife?: string | null;
    divorced?: boolean;
  }) => {
    const id = ulid();
    const [row] = await db
      .insert(family)
      .values({
        id,
        treeId: t.id,
        gedcomId: `@F${id.slice(-8)}@`,
        husbandPersonId: fields.husband ?? null,
        wifePersonId: fields.wife ?? null,
        raw: fields.divorced ? { _DIV: true } : {},
        updatedBy: userId,
      })
      .returning();
    return row!;
  };

  const linkChild = async (
    familyId: string,
    personId: string,
    relationship: ChildRelationship = 'birth',
  ) => {
    await db
      .insert(childOfFamily)
      .values({ treeId: t.id, familyId, personId, relationship })
      .onConflictDoNothing();
  };

  // ---- Branch A: Nordheim ----
  // Grandparents (Ola's parents): Lars + Ingrid.
  const lars = await insertPerson({ givenName: 'Lars', surname: 'Nordheim', sex: 'M', birthDate: '1955-03-10' });
  const ingrid = await insertPerson({ givenName: 'Ingrid', surname: 'Berg', sex: 'F', birthDate: '1958-07-22' });
  const famLarsIngrid = await insertFamily({ husband: lars.id, wife: ingrid.id });

  // Lars also had an earlier (divorced) marriage — half-brother Erik.
  const anna = await insertPerson({ givenName: 'Anna', surname: 'Vik', sex: 'F', birthDate: '1957-11-02' });
  const famLarsAnna = await insertFamily({ husband: lars.id, wife: anna.id, divorced: true });
  const erik = await insertPerson({ givenName: 'Erik', surname: 'Nordheim', sex: 'M', birthDate: '1978-05-19' });
  await linkChild(famLarsAnna.id, erik.id, 'birth');

  // Ola + sister Marit (children of Lars + Ingrid).
  const ola = await insertPerson({ givenName: 'Ola', surname: 'Nordheim', sex: 'M', birthDate: '1985-06-14' });
  const marit = await insertPerson({ givenName: 'Marit', surname: 'Nordheim', sex: 'F', birthDate: '1982-04-17' });
  await linkChild(famLarsIngrid.id, ola.id, 'birth');
  await linkChild(famLarsIngrid.id, marit.id, 'birth');

  // Ola married Kari first (divorced), two kids.
  const kari = await insertPerson({ givenName: 'Kari', surname: 'Berg', sex: 'F', birthDate: '1987-02-03' });
  const famOlaKari = await insertFamily({ husband: ola.id, wife: kari.id, divorced: true });
  const ase = await insertPerson({ givenName: 'Åse', surname: 'Nordheim', sex: 'F', birthDate: '2010-08-21' });
  const einar = await insertPerson({ givenName: 'Einar', surname: 'Nordheim', sex: 'M', birthDate: '2012-11-04' });
  await linkChild(famOlaKari.id, ase.id, 'birth');
  await linkChild(famOlaKari.id, einar.id, 'birth');

  // Ola then married Sofia. They had Mathilde together. Sofia is step-mother
  // to Åse and Einar (modeled by adding them to the Ola+Sofia family with
  // relationship='step').
  const sofia = await insertPerson({ givenName: 'Sofia', surname: 'Lind', sex: 'F', birthDate: '1989-09-30' });
  const famOlaSofia = await insertFamily({ husband: ola.id, wife: sofia.id });
  const mathilde = await insertPerson({ givenName: 'Mathilde', surname: 'Nordheim', sex: 'F', birthDate: '2018-03-12' });
  await linkChild(famOlaSofia.id, mathilde.id, 'birth');
  await linkChild(famOlaSofia.id, ase.id, 'step');
  await linkChild(famOlaSofia.id, einar.id, 'step');

  // Sofia's parents — small attached cluster on the maternal side.
  const magnus = await insertPerson({ givenName: 'Magnus', surname: 'Lind', sex: 'M', birthDate: '1962-01-08' });
  const astrid = await insertPerson({ givenName: 'Astrid', surname: 'Lind', sex: 'F', birthDate: '1964-12-19' });
  const famMagnusAstrid = await insertFamily({ husband: magnus.id, wife: astrid.id });
  await linkChild(famMagnusAstrid.id, sofia.id, 'birth');

  // Marit + her husband Per Solli, two kids.
  const per = await insertPerson({ givenName: 'Per', surname: 'Solli', sex: 'M', birthDate: '1980-10-25' });
  const famMaritPer = await insertFamily({ husband: per.id, wife: marit.id });
  const henrik = await insertPerson({ givenName: 'Henrik', surname: 'Solli', sex: 'M', birthDate: '2008-06-01' });
  const ida = await insertPerson({ givenName: 'Ida', surname: 'Solli', sex: 'F', birthDate: '2010-09-15' });
  await linkChild(famMaritPer.id, henrik.id, 'birth');
  await linkChild(famMaritPer.id, ida.id, 'birth');

  // ---- Branch B: Hagen (unrelated) ----
  const bjorn = await insertPerson({ givenName: 'Bjørn', surname: 'Hagen', sex: 'M', birthDate: '1960-04-04' });
  const liv = await insertPerson({ givenName: 'Liv', surname: 'Strand', sex: 'F', birthDate: '1962-07-29' });
  const famBjornLiv = await insertFamily({ husband: bjorn.id, wife: liv.id });
  const aksel = await insertPerson({ givenName: 'Aksel', surname: 'Hagen', sex: 'M', birthDate: '1990-02-14' });
  const emma = await insertPerson({ givenName: 'Emma', surname: 'Hagen', sex: 'F', birthDate: '1992-11-23' });
  await linkChild(famBjornLiv.id, aksel.id, 'birth');
  await linkChild(famBjornLiv.id, emma.id, 'birth');

  // Aksel + Hanne, with adopted child Noah.
  const hanne = await insertPerson({ givenName: 'Hanne', surname: 'Berg', sex: 'F', birthDate: '1991-05-08' });
  const famAkselHanne = await insertFamily({ husband: aksel.id, wife: hanne.id });
  const noah = await insertPerson({ givenName: 'Noah', surname: 'Hagen', sex: 'M', birthDate: '2020-07-30' });
  await linkChild(famAkselHanne.id, noah.id, 'adopted');

  const personCount = await db
    .select({ id: person.id })
    .from(person)
    .where(eq(person.treeId, t.id));
  console.log(`seeded ${personCount.length} people in tree ${t.id}`);
  return t;
}

/**
 * "Normal" reference tree — three generations, one marriage per person,
 * no divorces, no step/adopted children, no disconnected branches.
 * Useful for sanity-checking layout against the simplest case.
 */
async function seedNormalTree(userId: string) {
  const t = await createTreeForUser(userId, {
    name: 'Familien Dahl',
    description: 'En vanlig familie — tre generasjoner, ingen gjengifte eller stebarn.',
    gedcomVersion: '7.0',
  });
  console.log(`created tree ${t.id}`);

  const insertPerson = async (seed: SeedPersonInput) => {
    const id = ulid();
    const [row] = await db
      .insert(person)
      .values({
        id,
        treeId: t.id,
        gedcomId: `@I${id.slice(-8)}@`,
        givenName: seed.givenName,
        surname: seed.surname,
        sex: seed.sex,
        birthDate: seed.birthDate ?? null,
        deathDate: seed.deathDate ?? null,
        updatedBy: userId,
      })
      .returning();
    return row!;
  };

  const insertFamily = async (fields: { husband?: string | null; wife?: string | null }) => {
    const id = ulid();
    const [row] = await db
      .insert(family)
      .values({
        id,
        treeId: t.id,
        gedcomId: `@F${id.slice(-8)}@`,
        husbandPersonId: fields.husband ?? null,
        wifePersonId: fields.wife ?? null,
        raw: {},
        updatedBy: userId,
      })
      .returning();
    return row!;
  };

  const linkChild = async (familyId: string, personId: string) => {
    await db
      .insert(childOfFamily)
      .values({ treeId: t.id, familyId, personId, relationship: 'birth' })
      .onConflictDoNothing();
  };

  // Generation 0 — great-grandparents (four couples, parents of the four grandparents).
  const edvard = await insertPerson({ givenName: 'Edvard', surname: 'Dahl', sex: 'M', birthDate: '1920-01-14' });
  const solveig = await insertPerson({ givenName: 'Solveig', surname: 'Vold', sex: 'F', birthDate: '1922-06-03' });
  const famEdvardSolveig = await insertFamily({ husband: edvard.id, wife: solveig.id });

  const olav = await insertPerson({ givenName: 'Olav', surname: 'Holm', sex: 'M', birthDate: '1921-09-27' });
  const bergljot = await insertPerson({ givenName: 'Bergljot', surname: 'Lie', sex: 'F', birthDate: '1924-03-15' });
  const famOlavBergljot = await insertFamily({ husband: olav.id, wife: bergljot.id });

  const sigurd = await insertPerson({ givenName: 'Sigurd', surname: 'Os', sex: 'M', birthDate: '1919-11-02' });
  const gudrun = await insertPerson({ givenName: 'Gudrun', surname: 'Mo', sex: 'F', birthDate: '1923-04-18' });
  const famSigurdGudrun = await insertFamily({ husband: sigurd.id, wife: gudrun.id });

  const trygve = await insertPerson({ givenName: 'Trygve', surname: 'Stein', sex: 'M', birthDate: '1922-08-09' });
  const margit = await insertPerson({ givenName: 'Margit', surname: 'Aas', sex: 'F', birthDate: '1925-12-22' });
  const famTrygveMargit = await insertFamily({ husband: trygve.id, wife: margit.id });

  // Generation 1 — grandparents (each one a child of a gen-0 couple).
  const harald = await insertPerson({ givenName: 'Harald', surname: 'Dahl', sex: 'M', birthDate: '1948-02-11' });
  const greta = await insertPerson({ givenName: 'Greta', surname: 'Holm', sex: 'F', birthDate: '1950-08-30' });
  await linkChild(famEdvardSolveig.id, harald.id);
  await linkChild(famOlavBergljot.id, greta.id);
  const famHaraldGreta = await insertFamily({ husband: harald.id, wife: greta.id });

  const knut = await insertPerson({ givenName: 'Knut', surname: 'Os', sex: 'M', birthDate: '1947-05-20' });
  const ruth = await insertPerson({ givenName: 'Ruth', surname: 'Stein', sex: 'F', birthDate: '1949-11-12' });
  await linkChild(famSigurdGudrun.id, knut.id);
  await linkChild(famTrygveMargit.id, ruth.id);
  const famKnutRuth = await insertFamily({ husband: knut.id, wife: ruth.id });

  // Generation 2 — Tor + his siblings Eivind and Anne (children of Harald+Greta);
  // Linn + her brother Sindre (children of Knut+Ruth). Each marries one spouse.
  const tor = await insertPerson({ givenName: 'Tor', surname: 'Dahl', sex: 'M', birthDate: '1975-03-05' });
  const eivind = await insertPerson({ givenName: 'Eivind', surname: 'Dahl', sex: 'M', birthDate: '1977-10-12' });
  const anne = await insertPerson({ givenName: 'Anne', surname: 'Dahl', sex: 'F', birthDate: '1980-06-24' });
  await linkChild(famHaraldGreta.id, tor.id);
  await linkChild(famHaraldGreta.id, eivind.id);
  await linkChild(famHaraldGreta.id, anne.id);

  const linn = await insertPerson({ givenName: 'Linn', surname: 'Os', sex: 'F', birthDate: '1977-09-18' });
  const sindre = await insertPerson({ givenName: 'Sindre', surname: 'Os', sex: 'M', birthDate: '1980-02-07' });
  await linkChild(famKnutRuth.id, linn.id);
  await linkChild(famKnutRuth.id, sindre.id);

  const hilde = await insertPerson({ givenName: 'Hilde', surname: 'Næss', sex: 'F', birthDate: '1979-04-30' });
  const frode = await insertPerson({ givenName: 'Frode', surname: 'Vik', sex: 'M', birthDate: '1978-11-19' });
  const maren = await insertPerson({ givenName: 'Maren', surname: 'Sande', sex: 'F', birthDate: '1982-07-08' });

  const famTorLinn = await insertFamily({ husband: tor.id, wife: linn.id });
  const famEivindHilde = await insertFamily({ husband: eivind.id, wife: hilde.id });
  const famAnneFrode = await insertFamily({ husband: frode.id, wife: anne.id });
  const famSindreMaren = await insertFamily({ husband: sindre.id, wife: maren.id });

  // Generation 3 — cousins.
  const mia = await insertPerson({ givenName: 'Mia', surname: 'Dahl', sex: 'F', birthDate: '2005-04-22' });
  const jonas = await insertPerson({ givenName: 'Jonas', surname: 'Dahl', sex: 'M', birthDate: '2008-07-09' });
  const sara = await insertPerson({ givenName: 'Sara', surname: 'Dahl', sex: 'F', birthDate: '2012-01-15' });
  await linkChild(famTorLinn.id, mia.id);
  await linkChild(famTorLinn.id, jonas.id);
  await linkChild(famTorLinn.id, sara.id);

  const lars = await insertPerson({ givenName: 'Lars', surname: 'Dahl', sex: 'M', birthDate: '2007-09-11' });
  const ole = await insertPerson({ givenName: 'Ole', surname: 'Dahl', sex: 'M', birthDate: '2010-12-03' });
  await linkChild(famEivindHilde.id, lars.id);
  await linkChild(famEivindHilde.id, ole.id);

  const tuva = await insertPerson({ givenName: 'Tuva', surname: 'Vik', sex: 'F', birthDate: '2009-05-17' });
  const iverChild = await insertPerson({ givenName: 'Iver', surname: 'Vik', sex: 'M', birthDate: '2013-02-28' });
  await linkChild(famAnneFrode.id, tuva.id);
  await linkChild(famAnneFrode.id, iverChild.id);

  const selma = await insertPerson({ givenName: 'Selma', surname: 'Os', sex: 'F', birthDate: '2011-08-20' });
  await linkChild(famSindreMaren.id, selma.id);

  // Generation 4 — Mia marries Daniel and they have Olivia.
  const daniel = await insertPerson({ givenName: 'Daniel', surname: 'Berg', sex: 'M', birthDate: '2004-10-06' });
  const famMiaDaniel = await insertFamily({ husband: daniel.id, wife: mia.id });
  const olivia = await insertPerson({ givenName: 'Olivia', surname: 'Dahl', sex: 'F', birthDate: '2027-03-12' });
  await linkChild(famMiaDaniel.id, olivia.id);

  const personCount = await db
    .select({ id: person.id })
    .from(person)
    .where(eq(person.treeId, t.id));
  console.log(`seeded ${personCount.length} people in tree ${t.id}`);
  return t;
}

async function main() {
  await wipeAdmin();
  const userId = await createAdmin();
  await seedTree(userId);
  await seedNormalTree(userId);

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
