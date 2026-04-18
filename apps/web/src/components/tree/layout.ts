/**
 * Auto-layout for the canvas. Groups people into generations by walking
 * parent→child edges (BFS from roots), then places each generation on a
 * horizontal row with siblings clustered near their parents' midpoint.
 *
 * Not as pretty as Sugiyama (dagre), but zero-deps on top of what we already
 * ship. Good enough as a "Formater" reset and the hand-drag persists afterwards.
 */

export interface LayoutPerson {
  id: string;
}

export interface LayoutFamily {
  id: string;
  husbandPersonId: string | null;
  wifePersonId: string | null;
}

export interface LayoutChildLink {
  familyId: string;
  personId: string;
}

export interface LayoutPosition {
  id: string;
  x: number;
  y: number;
}

export interface LayoutOptions {
  rowGap?: number;
  colGap?: number;
  partnerGap?: number;
}

const DEFAULTS = { rowGap: 170, colGap: 200, partnerGap: 30 };

export function autoLayout(
  people: LayoutPerson[],
  families: LayoutFamily[],
  children: LayoutChildLink[],
  opts: LayoutOptions = {},
): LayoutPosition[] {
  const ROW_GAP = opts.rowGap ?? DEFAULTS.rowGap;
  const COL_GAP = opts.colGap ?? DEFAULTS.colGap;
  const PARTNER_GAP = opts.partnerGap ?? DEFAULTS.partnerGap;
  if (people.length === 0) return [];

  const childrenOfPerson = new Map<string, string[]>();
  const parentsOfPerson = new Map<string, string[]>();
  const famById = new Map(families.map((f) => [f.id, f]));

  for (const link of children) {
    const fam = famById.get(link.familyId);
    if (!fam) continue;
    const parents = [fam.husbandPersonId, fam.wifePersonId].filter(
      (x): x is string => !!x,
    );
    parentsOfPerson.set(link.personId, parents);
    for (const pid of parents) {
      const list = childrenOfPerson.get(pid) ?? [];
      list.push(link.personId);
      childrenOfPerson.set(pid, list);
    }
  }

  const partners = new Map<string, Set<string>>();
  for (const f of families) {
    if (f.husbandPersonId && f.wifePersonId) {
      addPair(partners, f.husbandPersonId, f.wifePersonId);
      addPair(partners, f.wifePersonId, f.husbandPersonId);
    }
  }

  const gen = new Map<string, number>();
  const roots = people.filter((p) => !parentsOfPerson.has(p.id));
  const queue: { id: string; g: number }[] = roots.map((r) => ({ id: r.id, g: 0 }));
  const seen = new Set<string>();
  while (queue.length) {
    const { id, g } = queue.shift()!;
    if (seen.has(id)) {
      gen.set(id, Math.max(gen.get(id) ?? g, g));
      continue;
    }
    seen.add(id);
    gen.set(id, g);
    for (const pid of partners.get(id) ?? []) {
      if (!seen.has(pid)) queue.push({ id: pid, g });
    }
    for (const cid of childrenOfPerson.get(id) ?? []) {
      queue.push({ id: cid, g: g + 1 });
    }
  }
  for (const p of people) {
    if (!gen.has(p.id)) gen.set(p.id, 0);
  }

  const byGen = new Map<number, string[]>();
  for (const [id, g] of gen.entries()) {
    const list = byGen.get(g) ?? [];
    list.push(id);
    byGen.set(g, list);
  }

  const order = new Map<string, number>();
  const sortedGens = [...byGen.keys()].sort((a, b) => a - b);
  for (const g of sortedGens) {
    const ids = byGen.get(g)!;
    ids.sort((a, b) => {
      const pa = parentsOfPerson.get(a) ?? [];
      const pb = parentsOfPerson.get(b) ?? [];
      const ma = pa.reduce((acc, p) => acc + (order.get(p) ?? 0), 0) / (pa.length || 1);
      const mb = pb.reduce((acc, p) => acc + (order.get(p) ?? 0), 0) / (pb.length || 1);
      return ma - mb;
    });
    const clustered = clusterPartners(ids, partners);
    clustered.forEach((id, i) => order.set(id, i));
    byGen.set(g, clustered);
  }

  const positions: LayoutPosition[] = [];
  for (const g of sortedGens) {
    const ids = byGen.get(g)!;
    const width = ids.length;
    ids.forEach((id, i) => {
      const partnersOfI = partners.get(id) ?? new Set();
      const hasAdjacentPartner = i > 0 && partnersOfI.has(ids[i - 1]!);
      const xOffset = hasAdjacentPartner ? -PARTNER_GAP : 0;
      positions.push({
        id,
        x: (i - (width - 1) / 2) * COL_GAP + xOffset,
        y: g * ROW_GAP,
      });
    });
  }
  return positions;
}

function addPair(m: Map<string, Set<string>>, a: string, b: string) {
  const s = m.get(a) ?? new Set<string>();
  s.add(b);
  m.set(a, s);
}

/**
 * Ancestor-pedigree layout: places `rootId` at the bottom center with each
 * generation of ancestors above, doubling in count. Non-ancestors (descendants
 * of root and unrelated people) are placed in rows below the focal so nothing
 * is lost.
 */
export function pedigreeLayout(
  rootId: string,
  people: LayoutPerson[],
  families: LayoutFamily[],
  children: LayoutChildLink[],
  opts: LayoutOptions = {},
): LayoutPosition[] {
  if (people.length === 0) return [];
  const ROW_GAP = opts.rowGap ?? DEFAULTS.rowGap;
  const COL_GAP = opts.colGap ?? DEFAULTS.colGap;

  const famById = new Map(families.map((f) => [f.id, f]));
  const parentFamilyOf = new Map<string, string>();
  const childrenOfPerson = new Map<string, string[]>();
  for (const link of children) {
    parentFamilyOf.set(link.personId, link.familyId);
    const fam = famById.get(link.familyId);
    if (!fam) continue;
    for (const pid of [fam.husbandPersonId, fam.wifePersonId]) {
      if (!pid) continue;
      const list = childrenOfPerson.get(pid) ?? [];
      list.push(link.personId);
      childrenOfPerson.set(pid, list);
    }
  }

  // Walk ancestors: each person gets (gen, slot) where slot is 0..2^gen-1.
  const ancestor = new Map<string, { gen: number; slot: number }>();
  ancestor.set(rootId, { gen: 0, slot: 0 });
  const queue: { id: string; gen: number; slot: number }[] = [{ id: rootId, gen: 0, slot: 0 }];
  let maxGen = 0;
  while (queue.length) {
    const { id, gen, slot } = queue.shift()!;
    if (gen > 8) continue; // sanity cap
    const famId = parentFamilyOf.get(id);
    if (!famId) continue;
    const fam = famById.get(famId);
    if (!fam) continue;
    const nextGen = gen + 1;
    const baseSlot = slot * 2;
    // husband/father takes left, wife/mother takes right.
    if (fam.husbandPersonId && !ancestor.has(fam.husbandPersonId)) {
      ancestor.set(fam.husbandPersonId, { gen: nextGen, slot: baseSlot });
      queue.push({ id: fam.husbandPersonId, gen: nextGen, slot: baseSlot });
      maxGen = Math.max(maxGen, nextGen);
    }
    if (fam.wifePersonId && !ancestor.has(fam.wifePersonId)) {
      ancestor.set(fam.wifePersonId, { gen: nextGen, slot: baseSlot + 1 });
      queue.push({ id: fam.wifePersonId, gen: nextGen, slot: baseSlot + 1 });
      maxGen = Math.max(maxGen, nextGen);
    }
  }

  const positions: LayoutPosition[] = [];
  // Ancestors only (skip focal — placed on row 0 below along with siblings/spouses).
  for (const [id, { gen, slot }] of ancestor.entries()) {
    if (gen === 0) continue;
    const slotsInGen = 2 ** gen;
    const slotWidth = COL_GAP * 2 ** (maxGen - gen);
    const x = (slot + 0.5 - slotsInGen / 2) * slotWidth;
    const y = -gen * ROW_GAP;
    positions.push({ id, x, y });
  }

  // Row 0: focal's siblings (left), focal, focal's spouses (right).
  const siblings: string[] = [];
  const focalParentFamId = parentFamilyOf.get(rootId);
  if (focalParentFamId) {
    const fam = famById.get(focalParentFamId);
    if (fam) {
      for (const pid of [fam.husbandPersonId, fam.wifePersonId]) {
        if (!pid) continue;
        for (const cid of childrenOfPerson.get(pid) ?? []) {
          if (cid !== rootId && !siblings.includes(cid)) siblings.push(cid);
        }
      }
    }
  }
  const spouses: string[] = [];
  for (const f of families) {
    if (f.husbandPersonId === rootId && f.wifePersonId && !spouses.includes(f.wifePersonId)) {
      spouses.push(f.wifePersonId);
    }
    if (f.wifePersonId === rootId && f.husbandPersonId && !spouses.includes(f.husbandPersonId)) {
      spouses.push(f.husbandPersonId);
    }
  }

  const placedOnFocalRow = new Set<string>([rootId]);
  positions.push({ id: rootId, x: 0, y: 0 });
  siblings.forEach((id, i) => {
    positions.push({ id, x: -(siblings.length - i) * COL_GAP, y: 0 });
    placedOnFocalRow.add(id);
  });
  spouses.forEach((id, i) => {
    positions.push({ id, x: (i + 1) * COL_GAP, y: 0 });
    placedOnFocalRow.add(id);
  });

  // Descendants of root: place in rows below using BFS.
  const descGen = new Map<string, number>();
  const dq: { id: string; g: number }[] = [];
  for (const kid of childrenOfPerson.get(rootId) ?? []) dq.push({ id: kid, g: 1 });
  while (dq.length) {
    const { id, g } = dq.shift()!;
    if (descGen.has(id) || ancestor.has(id) || placedOnFocalRow.has(id)) continue;
    descGen.set(id, g);
    for (const kid of childrenOfPerson.get(id) ?? []) dq.push({ id: kid, g: g + 1 });
  }

  const descByGen = new Map<number, string[]>();
  for (const [id, g] of descGen.entries()) {
    const list = descByGen.get(g) ?? [];
    list.push(id);
    descByGen.set(g, list);
  }
  for (const [g, ids] of descByGen.entries()) {
    ids.forEach((id, i) => {
      const x = (i - (ids.length - 1) / 2) * COL_GAP;
      positions.push({ id, x, y: g * ROW_GAP });
    });
  }

  // Anyone still not placed goes into a grid below descendants.
  const placed = new Set(positions.map((p) => p.id));
  const leftover = people.filter((p) => !placed.has(p.id));
  const leftoverStartY = ((descByGen.size === 0 ? 0 : Math.max(...descByGen.keys())) + 2) * ROW_GAP;
  leftover.forEach((p, i) => {
    positions.push({
      id: p.id,
      x: (i % 6 - 2.5) * COL_GAP,
      y: leftoverStartY + Math.floor(i / 6) * ROW_GAP,
    });
  });

  return positions;
}

function clusterPartners(ids: string[], partners: Map<string, Set<string>>): string[] {
  const out: string[] = [];
  const placed = new Set<string>();
  for (const id of ids) {
    if (placed.has(id)) continue;
    out.push(id);
    placed.add(id);
    for (const pid of partners.get(id) ?? []) {
      if (!placed.has(pid) && ids.includes(pid)) {
        out.push(pid);
        placed.add(pid);
      }
    }
  }
  return out;
}
