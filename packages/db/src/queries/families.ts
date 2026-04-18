import { and, eq, or, sql } from 'drizzle-orm';
import { ulid } from 'ulid';
import { db } from '../client';
import {
  childOfFamily,
  family,
  person,
  tree,
  type Family,
  type Person,
} from '../schema/tree';
import { assertTreeAccess } from './access';

export async function listFamilies(treeId: string, userId: string) {
  await assertTreeAccess(db, treeId, userId, 'viewer');
  return db.select().from(family).where(eq(family.treeId, treeId));
}

export async function listChildOfFamily(treeId: string, userId: string) {
  await assertTreeAccess(db, treeId, userId, 'viewer');
  return db.select().from(childOfFamily).where(eq(childOfFamily.treeId, treeId));
}

export type QuickAddKind =
  | 'partner'
  | 'child'
  | 'brother'
  | 'sister'
  | 'parents'
  | 'ex';

export interface PersonSeed {
  givenName?: string;
  surname?: string;
  sex?: 'M' | 'F' | 'U' | 'X';
  birthDate?: string;
  deathDate?: string;
}

export interface QuickAddInput {
  kind: QuickAddKind;
  relativeId: string;
  person?: PersonSeed;
  father?: PersonSeed;
  mother?: PersonSeed;
}

export interface QuickAddResult {
  created: {
    people: Person[];
    families: Family[];
  };
}

/**
 * Relationship-aware create. Runs in a transaction so the graph stays
 * consistent even when a quick-add needs to invent several rows.
 *
 *   partner          -> 1 person + 1 family  (relative + new)
 *   child            -> 1 person; reuse/create family where relative is spouse
 *   brother/sister   -> 1 person; reuse/create family where relative is child
 *   parents          -> 2 persons + 1 family; relative becomes child
 *   ex               -> 1 person + 1 family (marked with _DIV in raw for now)
 */
export async function quickAdd(
  treeId: string,
  userId: string,
  input: QuickAddInput,
): Promise<QuickAddResult> {
  return db.transaction(async (tx) => {
    await assertTreeAccess(tx as unknown as typeof db, treeId, userId, 'editor');

    const rel = await tx
      .select()
      .from(person)
      .where(and(eq(person.id, input.relativeId), eq(person.treeId, treeId)))
      .limit(1);
    const relative = rel[0];
    if (!relative) throw new Error(`relative person ${input.relativeId} not found in tree`);

    const createdPeople: Person[] = [];
    const createdFamilies: Family[] = [];

    const insertPerson = async (seed: PersonSeed, fallbackSurname?: string): Promise<Person> => {
      const id = ulid();
      const [row] = await tx
        .insert(person)
        .values({
          id,
          treeId,
          gedcomId: `@I${id.slice(-8)}@`,
          givenName: seed.givenName ?? null,
          surname: seed.surname ?? fallbackSurname ?? null,
          sex: seed.sex ?? null,
          birthDate: seed.birthDate ?? null,
          deathDate: seed.deathDate ?? null,
          updatedBy: userId,
        })
        .returning();
      createdPeople.push(row!);
      return row!;
    };

    const insertFamily = async (fields: {
      husband?: string | null;
      wife?: string | null;
      raw?: Record<string, unknown>;
    }): Promise<Family> => {
      const id = ulid();
      const [row] = await tx
        .insert(family)
        .values({
          id,
          treeId,
          gedcomId: `@F${id.slice(-8)}@`,
          husbandPersonId: fields.husband ?? null,
          wifePersonId: fields.wife ?? null,
          raw: fields.raw ?? {},
          updatedBy: userId,
        })
        .returning();
      createdFamilies.push(row!);
      return row!;
    };

    const linkChild = async (familyId: string, personId: string) => {
      await tx
        .insert(childOfFamily)
        .values({ treeId, familyId, personId, relationship: 'birth' })
        .onConflictDoNothing();
    };

    const spouseSlot = (p: Person, sex?: 'M' | 'F' | 'U' | 'X'): 'husband' | 'wife' => {
      const s = sex ?? p.sex;
      return s === 'F' ? 'wife' : 'husband';
    };

    const oppositeSex = (s: string | null | undefined): 'M' | 'F' | 'U' => {
      if (s === 'M') return 'F';
      if (s === 'F') return 'M';
      return 'U';
    };

    const findSpouseFamily = async (personId: string): Promise<Family | undefined> => {
      const rows = await tx
        .select()
        .from(family)
        .where(
          and(
            eq(family.treeId, treeId),
            or(eq(family.husbandPersonId, personId), eq(family.wifePersonId, personId)),
          ),
        )
        .limit(1);
      return rows[0];
    };

    const findParentFamily = async (personId: string): Promise<Family | undefined> => {
      const rows = await tx
        .select({ fam: family })
        .from(childOfFamily)
        .innerJoin(family, eq(childOfFamily.familyId, family.id))
        .where(
          and(eq(childOfFamily.treeId, treeId), eq(childOfFamily.personId, personId)),
        )
        .limit(1);
      return rows[0]?.fam;
    };

    switch (input.kind) {
      case 'partner':
      case 'ex': {
        const seed = input.person ?? {};
        const sex = seed.sex ?? oppositeSex(relative.sex);
        const partner = await insertPerson({ ...seed, sex }, relative.surname ?? undefined);
        const slotPartner = spouseSlot(partner, sex);
        const fam = await insertFamily({
          [slotPartner]: partner.id,
          [slotPartner === 'husband' ? 'wife' : 'husband']: relative.id,
          raw: input.kind === 'ex' ? { _DIV: true } : {},
        });
        // suppress unused-var warn
        void fam;
        break;
      }
      case 'child': {
        const seed = input.person ?? {};
        const fam = (await findSpouseFamily(relative.id))
          ?? (await insertFamily({
            [spouseSlot(relative)]: relative.id,
          }));
        const child = await insertPerson(seed, relative.surname ?? undefined);
        await linkChild(fam.id, child.id);
        break;
      }
      case 'brother':
      case 'sister': {
        const sex = input.person?.sex ?? (input.kind === 'brother' ? 'M' : 'F');
        const seed = { ...(input.person ?? {}), sex };
        const parentFam = (await findParentFamily(relative.id))
          ?? (await (async () => {
            const f = await insertFamily({});
            await linkChild(f.id, relative.id);
            return f;
          })());
        const sibling = await insertPerson(seed, relative.surname ?? undefined);
        await linkChild(parentFam.id, sibling.id);
        break;
      }
      case 'parents': {
        const existing = await findParentFamily(relative.id);
        if (existing) {
          // Don't silently overwrite; caller must delete or edit existing family.
          throw new Error('relative already has a parent family');
        }
        const father = await insertPerson(
          { ...(input.father ?? {}), sex: 'M' },
          relative.surname ?? undefined,
        );
        const mother = await insertPerson(
          { ...(input.mother ?? {}), sex: 'F' },
        );
        const fam = await insertFamily({ husband: father.id, wife: mother.id });
        await linkChild(fam.id, relative.id);
        break;
      }
      default: {
        const exhaustive: never = input.kind;
        throw new Error(`unhandled kind: ${String(exhaustive)}`);
      }
    }

    await tx
      .update(tree)
      .set({ version: sql`${tree.version} + 1`, updatedAt: new Date() })
      .where(eq(tree.id, treeId));

    return { created: { people: createdPeople, families: createdFamilies } };
  });
}

export type LinkKind = 'partner' | 'ex' | 'parent' | 'child' | 'sibling';

export interface LinkPeopleInput {
  sourceId: string;
  targetId: string;
  kind: LinkKind;
}

/**
 * Connect two existing people. Mirrors quickAdd's invariants but never
 * creates new persons — only families and child-of links needed to express
 * the requested relationship.
 *
 *   partner / ex     -> create family with both as spouses
 *   parent           -> source is parent of target; reuse/create target's
 *                        parent family and slot source in
 *   child            -> target is parent of source; inverse of parent
 *   sibling          -> attach both to a shared parent family (invent one
 *                        if neither has one)
 */
export async function linkPeople(
  treeId: string,
  userId: string,
  input: LinkPeopleInput,
) {
  if (input.sourceId === input.targetId) {
    throw new Error('cannot link a person to themselves');
  }
  return db.transaction(async (tx) => {
    await assertTreeAccess(tx as unknown as typeof db, treeId, userId, 'editor');

    const rows = await tx
      .select()
      .from(person)
      .where(and(eq(person.treeId, treeId), or(eq(person.id, input.sourceId), eq(person.id, input.targetId))));
    const source = rows.find((r) => r.id === input.sourceId);
    const target = rows.find((r) => r.id === input.targetId);
    if (!source || !target) throw new Error('one or both persons not found in tree');

    const createdFamilies: Family[] = [];

    const slotFor = (p: Person, other: Person): 'husband' | 'wife' => {
      if (p.sex === 'F') return 'wife';
      if (p.sex === 'M') return 'husband';
      if (other.sex === 'F') return 'husband';
      if (other.sex === 'M') return 'wife';
      return 'husband';
    };

    const insertFamily = async (fields: {
      husband?: string | null;
      wife?: string | null;
      raw?: Record<string, unknown>;
    }): Promise<Family> => {
      const id = ulid();
      const [row] = await tx
        .insert(family)
        .values({
          id,
          treeId,
          gedcomId: `@F${id.slice(-8)}@`,
          husbandPersonId: fields.husband ?? null,
          wifePersonId: fields.wife ?? null,
          raw: fields.raw ?? {},
          updatedBy: userId,
        })
        .returning();
      createdFamilies.push(row!);
      return row!;
    };

    const linkChild = async (familyId: string, personId: string) => {
      await tx
        .insert(childOfFamily)
        .values({ treeId, familyId, personId, relationship: 'birth' })
        .onConflictDoNothing();
    };

    const findSpouseFamilyWith = async (a: string, b: string) => {
      const found = await tx
        .select()
        .from(family)
        .where(
          and(
            eq(family.treeId, treeId),
            or(
              and(eq(family.husbandPersonId, a), eq(family.wifePersonId, b)),
              and(eq(family.husbandPersonId, b), eq(family.wifePersonId, a)),
            ),
          ),
        )
        .limit(1);
      return found[0];
    };

    const findParentFamily = async (personId: string): Promise<Family | undefined> => {
      const rows = await tx
        .select({ fam: family })
        .from(childOfFamily)
        .innerJoin(family, eq(childOfFamily.familyId, family.id))
        .where(and(eq(childOfFamily.treeId, treeId), eq(childOfFamily.personId, personId)))
        .limit(1);
      return rows[0]?.fam;
    };

    const attachAsSpouse = async (fam: Family, p: Person) => {
      const hasHusband = !!fam.husbandPersonId;
      const hasWife = !!fam.wifePersonId;
      if (hasHusband && hasWife) {
        throw new Error('parent family already has two spouses');
      }
      const slot = hasHusband ? 'wife' : hasWife ? 'husband' : (p.sex === 'F' ? 'wife' : 'husband');
      await tx
        .update(family)
        .set(slot === 'wife' ? { wifePersonId: p.id } : { husbandPersonId: p.id })
        .where(eq(family.id, fam.id));
    };

    switch (input.kind) {
      case 'partner':
      case 'ex': {
        const existing = await findSpouseFamilyWith(source.id, target.id);
        if (!existing) {
          const slot = slotFor(source, target);
          await insertFamily({
            [slot]: source.id,
            [slot === 'husband' ? 'wife' : 'husband']: target.id,
            raw: input.kind === 'ex' ? { _DIV: true } : {},
          });
        }
        break;
      }
      case 'parent':
      case 'child': {
        const parentP = input.kind === 'parent' ? source : target;
        const childP = input.kind === 'parent' ? target : source;
        const existing = await findParentFamily(childP.id);
        if (existing) {
          if (existing.husbandPersonId === parentP.id || existing.wifePersonId === parentP.id) break;
          await attachAsSpouse(existing, parentP);
        } else {
          const slot = parentP.sex === 'F' ? 'wife' : 'husband';
          const fam = await insertFamily({ [slot]: parentP.id });
          await linkChild(fam.id, childP.id);
        }
        break;
      }
      case 'sibling': {
        const fam =
          (await findParentFamily(source.id)) ??
          (await findParentFamily(target.id)) ??
          (await insertFamily({}));
        await linkChild(fam.id, source.id);
        await linkChild(fam.id, target.id);
        break;
      }
      default: {
        const exhaustive: never = input.kind;
        throw new Error(`unhandled link kind: ${String(exhaustive)}`);
      }
    }

    await tx
      .update(tree)
      .set({ version: sql`${tree.version} + 1`, updatedAt: new Date() })
      .where(eq(tree.id, treeId));

    return { created: { families: createdFamilies } };
  });
}

export async function patchTree(
  treeId: string,
  userId: string,
  changes: { name?: string; description?: string | null; gedcomVersion?: '5.5' | '5.5.1' | '7.0' },
) {
  await assertTreeAccess(db, treeId, userId, 'editor');
  const [row] = await db
    .update(tree)
    .set({
      ...(changes.name !== undefined ? { name: changes.name } : {}),
      ...(changes.description !== undefined ? { description: changes.description } : {}),
      ...(changes.gedcomVersion !== undefined ? { gedcomVersion: changes.gedcomVersion } : {}),
      updatedAt: new Date(),
    })
    .where(eq(tree.id, treeId))
    .returning();
  return row!;
}
