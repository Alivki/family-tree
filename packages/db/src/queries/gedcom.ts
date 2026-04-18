/**
 * GEDCOM-specific DB ops: read the canonical JSONB for a tree, and run a
 * full import (parse → upgrade → write canonical → project rows).
 *
 * Projection writes use the same schema that PATCH endpoints write to, so the
 * invariant "projection matches canonical" holds for both mutation paths.
 */
import { eq, sql } from 'drizzle-orm';
import { ulid } from 'ulid';
import { db } from '../client';
import {
  childOfFamily,
  event,
  family,
  person,
  source,
  tree,
  type ChildRelationship,
} from '../schema/tree';
import { assertTreeAccess } from './access';
import { projectCanonical, type GedcomDocument } from '@repo/gedcom';

export async function getCanonicalTree(treeId: string, userId: string) {
  await assertTreeAccess(db, treeId, userId, 'viewer');
  const rows = await db
    .select({ canonical: tree.canonical, version: tree.version })
    .from(tree)
    .where(eq(tree.id, treeId))
    .limit(1);
  return rows[0] ?? null;
}

export async function replaceTreeFromGedcom(
  treeId: string,
  userId: string,
  doc: GedcomDocument,
) {
  await assertTreeAccess(db, treeId, userId, 'editor');
  const proj = projectCanonical(doc);

  await db.transaction(async (tx) => {
    // Wipe projection for a clean rebuild. Canonical is source of truth.
    await tx.delete(event).where(eq(event.treeId, treeId));
    await tx.delete(childOfFamily).where(eq(childOfFamily.treeId, treeId));
    await tx.delete(family).where(eq(family.treeId, treeId));
    await tx.delete(person).where(eq(person.treeId, treeId));
    await tx.delete(source).where(eq(source.treeId, treeId));

    const personIdByXref = new Map<string, string>();
    for (const p of proj.people) {
      const id = ulid();
      personIdByXref.set(p.xref, id);
      await tx.insert(person).values({
        id,
        treeId,
        gedcomId: p.xref,
        givenName: p.givenName ?? null,
        surname: p.surname ?? null,
        sex: p.sex ?? null,
        birthDate: p.birth?.dateRaw ?? null,
        birthDateStart: p.birth?.dateStart ?? null,
        birthDateEnd: p.birth?.dateEnd ?? null,
        birthPlace: p.birth?.place ?? null,
        deathDate: p.death?.dateRaw ?? null,
        deathDateStart: p.death?.dateStart ?? null,
        deathDateEnd: p.death?.dateEnd ?? null,
        deathPlace: p.death?.place ?? null,
        notesMd: p.notes ?? null,
        raw: p.raw,
        updatedBy: userId,
      });
    }

    const familyIdByXref = new Map<string, string>();
    for (const f of proj.families) {
      const id = ulid();
      familyIdByXref.set(f.xref, id);
      await tx.insert(family).values({
        id,
        treeId,
        gedcomId: f.xref,
        husbandPersonId: f.husbandXref
          ? (personIdByXref.get(f.husbandXref) ?? null)
          : null,
        wifePersonId: f.wifeXref
          ? (personIdByXref.get(f.wifeXref) ?? null)
          : null,
        marriageDate: f.marriage?.dateRaw ?? null,
        marriagePlace: f.marriage?.place ?? null,
        raw: f.raw,
        updatedBy: userId,
      });
      for (const child of f.childXrefs) {
        const personId = personIdByXref.get(child.xref);
        if (!personId) continue;
        await tx.insert(childOfFamily).values({
          treeId,
          familyId: id,
          personId,
          relationship: (child.relationship ?? 'birth') as ChildRelationship,
        });
      }
    }

    for (const s of proj.sources) {
      await tx.insert(source).values({
        id: ulid(),
        treeId,
        gedcomId: s.xref,
        title: s.title ?? null,
        author: s.author ?? null,
        publication: s.publication ?? null,
        raw: s.raw,
      });
    }

    for (const e of proj.events) {
      await tx.insert(event).values({
        id: ulid(),
        treeId,
        personId:
          e.ownerKind === 'person' ? (personIdByXref.get(e.ownerXref) ?? null) : null,
        familyId:
          e.ownerKind === 'family' ? (familyIdByXref.get(e.ownerXref) ?? null) : null,
        type: e.type,
        dateRaw: e.dateRaw ?? null,
        dateStart: e.dateStart ?? null,
        dateEnd: e.dateEnd ?? null,
        place: e.place ?? null,
        raw: { type: e.type },
      });
    }

    await tx
      .update(tree)
      .set({
        canonical: doc as unknown as Record<string, unknown>,
        gedcomVersion: doc.version,
        version: sql`${tree.version} + 1`,
        updatedAt: new Date(),
      })
      .where(eq(tree.id, treeId));
  });
}
