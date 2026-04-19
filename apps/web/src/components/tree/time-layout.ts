/**
 * Time-scale canvas layout: Y is birth year (hard-pinned), X is solved by a
 * d3-force simulation that pulls partners together, clusters siblings under
 * their parents, and prevents overlap.
 *
 * Why this shape: a barycenter sweep alone can't cope when unrelated families
 * happen to share a year-row — they end up stacked at the same X. Using
 * d3-force with `fy` pinned per node keeps the whole thing 1-D in X while
 * letting collision + spring forces sort horizontal positions globally.
 *
 * Year propagation handles missing birth dates: parent year + 28, then child
 * year − 28, then partner year, iterated to a fixed point so chains resolve.
 */
import {
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
} from 'd3-force';
import {
  buildAdjacency,
  type LayoutChildLink,
  type LayoutFamily,
  type LayoutPosition,
} from './layout';

export interface TimePerson {
  id: string;
  birthDate?: string | null;
}

export interface TimeLayoutOpts {
  /** Pixels per year on the Y axis. */
  yearGap?: number;
  /** Horizontal half-width reserved per node (radius for collision + spacing). */
  nodeRadius?: number;
  /** Years to add per generation when estimating missing birth years. */
  generationGap?: number;
  /** Sim iterations. More = tighter packing, slower. */
  iterations?: number;
  partnerStrength?: number;
  childStrength?: number;
  focalId?: string;
  initialPositions?: Map<string, { x: number; y: number }>;
}

const DEFAULTS = {
  yearGap: 18,
  nodeRadius: 110,
  generationGap: 28,
  iterations: 400,
  partnerStrength: 1.4,
  childStrength: 0.5,
};

interface SimNode {
  id: string;
  kind: 'person' | 'bond';
  x?: number;
  y?: number;
  fy?: number | null;
  fx?: number | null;
  radius: number;
}

interface SimLinkInput {
  source: string;
  target: string;
  strength: number;
  distance: number;
}

export function timeLayout(
  people: TimePerson[],
  families: LayoutFamily[],
  children: LayoutChildLink[],
  opts: TimeLayoutOpts = {},
): LayoutPosition[] {
  if (people.length === 0) return [];

  const yearGap = opts.yearGap ?? DEFAULTS.yearGap;
  const nodeRadius = opts.nodeRadius ?? DEFAULTS.nodeRadius;
  const genGap = opts.generationGap ?? DEFAULTS.generationGap;
  const iterations = opts.iterations ?? DEFAULTS.iterations;
  const partnerStrength = opts.partnerStrength ?? DEFAULTS.partnerStrength;
  const childStrength = opts.childStrength ?? DEFAULTS.childStrength;

  const { childrenOfPerson, parentsOfPerson, partners } = buildAdjacency(families, children);
  const personIds = new Set(people.map((p) => p.id));

  // 1. Resolve birth years (with descent/partner fallbacks).
  const year = computeYears(people, parentsOfPerson, childrenOfPerson, partners, genGap);
  const minYear = Math.min(...year.values());
  const yOf = (id: string) => (year.get(id)! - minYear) * yearGap;

  // 2. Build sim nodes — persons with Y pinned, bonds with Y between parents
  // and children (or just at parent Y if no children).
  const focalSeed = opts.focalId ? opts.initialPositions?.get(opts.focalId) : undefined;
  const cx = focalSeed?.x ?? 0;
  const seedX = (id: string): number => {
    const seed = opts.initialPositions?.get(id);
    if (seed) return seed.x;
    // Small deterministic jitter so the sim has a starting gradient.
    const jitter = ((hash(id) % 1000) / 1000 - 0.5) * nodeRadius * 4;
    return cx + jitter;
  };

  const nodes: SimNode[] = [];
  for (const p of people) {
    nodes.push({
      id: p.id,
      kind: 'person',
      x: seedX(p.id),
      fy: yOf(p.id),
      radius: nodeRadius,
    });
  }

  const bondFor = new Map<string, string>();
  for (const f of families) {
    const parents = [f.husbandPersonId, f.wifePersonId].filter(
      (x): x is string => !!x && personIds.has(x),
    );
    if (parents.length === 0) continue;
    const bondId = `bond:${f.id}`;
    bondFor.set(f.id, bondId);
    const kids = (children.filter((c) => c.familyId === f.id && personIds.has(c.personId))).map(
      (c) => c.personId,
    );
    const parentYearMax = Math.max(...parents.map((p) => year.get(p) ?? 0));
    const childYearMin = kids.length
      ? Math.min(...kids.map((k) => year.get(k) ?? parentYearMax + genGap))
      : parentYearMax + 1;
    const bondYear = (parentYearMax + childYearMin) / 2;
    nodes.push({
      id: bondId,
      kind: 'bond',
      x: cx + (((hash(bondId) % 1000) / 1000 - 0.5) * nodeRadius * 4),
      fy: (bondYear - minYear) * yearGap,
      radius: 4,
    });
  }

  // 3. Links: partner→bond (strong, short), bond→child (weaker, longer).
  const links: SimLinkInput[] = [];
  for (const f of families) {
    const bondId = bondFor.get(f.id);
    if (!bondId) continue;
    const parents = [f.husbandPersonId, f.wifePersonId].filter(
      (x): x is string => !!x && personIds.has(x),
    );
    for (const pid of parents) {
      links.push({ source: pid, target: bondId, strength: partnerStrength, distance: nodeRadius });
    }
  }
  for (const c of children) {
    const bondId = bondFor.get(c.familyId);
    if (!bondId) continue;
    if (!personIds.has(c.personId)) continue;
    links.push({
      source: bondId,
      target: c.personId,
      strength: childStrength,
      distance: nodeRadius * 1.5,
    });
  }
  const simLinks = links.map((l) => ({ ...l }));

  // 4. Run the sim. forceX gently pulls everything toward the focal X so the
  // tree doesn't drift; collide prevents overlap; charge spreads things out.
  const sim = forceSimulation<SimNode>(nodes)
    .force(
      'link',
      forceLink<SimNode, SimLinkInput>(simLinks)
        .id((d) => d.id)
        .distance((d) => d.distance)
        .strength((d) => d.strength),
    )
    .force('charge', forceManyBody<SimNode>().strength(-60).distanceMax(nodeRadius * 6))
    .force(
      'collide',
      forceCollide<SimNode>()
        .radius((d) => d.radius)
        .strength(1)
        .iterations(2),
    )
    .force('x', forceX<SimNode>(cx).strength(0.02))
    .alpha(1)
    .alphaDecay(0.02)
    .stop();

  for (let i = 0; i < iterations; i++) sim.tick();

  // 5. Collect person positions.
  const positions: LayoutPosition[] = [];
  for (const n of nodes) {
    if (n.kind !== 'person') continue;
    positions.push({ id: n.id, x: n.x ?? 0, y: n.fy ?? 0 });
  }

  // Translate so focal stays put across re-layouts.
  if (focalSeed) {
    const focalNow = positions.find((p) => p.id === opts.focalId);
    if (focalNow) {
      const dx = focalSeed.x - focalNow.x;
      const dy = focalSeed.y - focalNow.y;
      for (const p of positions) {
        p.x += dx;
        p.y += dy;
      }
    }
  }

  return positions;
}

function computeYears(
  people: TimePerson[],
  parentsOfPerson: Map<string, string[]>,
  childrenOfPerson: Map<string, string[]>,
  partners: Map<string, Set<string>>,
  genGap: number,
): Map<string, number> {
  const year = new Map<string, number>();
  for (const p of people) {
    const y = parseYear(p.birthDate);
    if (y != null) year.set(p.id, y);
  }
  let changed = true;
  let guard = 0;
  while (changed && guard++ < 16) {
    changed = false;
    for (const p of people) {
      if (year.has(p.id)) continue;
      const py = (parentsOfPerson.get(p.id) ?? [])
        .map((id) => year.get(id))
        .filter((v): v is number => v != null);
      if (py.length > 0) {
        year.set(p.id, Math.round(avg(py) + genGap));
        changed = true;
        continue;
      }
      const cy = (childrenOfPerson.get(p.id) ?? [])
        .map((id) => year.get(id))
        .filter((v): v is number => v != null);
      if (cy.length > 0) {
        year.set(p.id, Math.round(avg(cy) - genGap));
        changed = true;
        continue;
      }
      const sy = [...(partners.get(p.id) ?? [])]
        .map((id) => year.get(id))
        .filter((v): v is number => v != null);
      if (sy.length > 0) {
        year.set(p.id, Math.round(avg(sy)));
        changed = true;
      }
    }
  }
  if (year.size < people.length) {
    const sorted = [...year.values()].sort((a, b) => a - b);
    const fallback = sorted[Math.floor(sorted.length / 2)] ?? 2000;
    for (const p of people) if (!year.has(p.id)) year.set(p.id, fallback);
  }
  return year;
}

function parseYear(d: string | null | undefined): number | null {
  if (!d) return null;
  const m = d.match(/^(\d{4})/);
  if (!m) return null;
  const y = parseInt(m[1]!, 10);
  return Number.isFinite(y) ? y : null;
}

function avg(xs: number[]): number {
  if (xs.length === 0) return 0;
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

function hash(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}
