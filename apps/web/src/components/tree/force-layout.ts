/**
 * D3-force-based canvas layout.
 *
 * Nodes: one per person + one hidden "bond" node per family with ≥1 parent.
 * Links: partner ↔ bond (strong, divorced=weaker), bond → child (medium, step=weaker).
 * Forces:
 *   - forceY keyed to generation (strong) — parents above focal, children below,
 *     so each generation forms a horizontal band.
 *   - forceX (weak, pulls toward focal X) — keeps the tree from drifting sideways.
 *   - forceLink — pulls partners toward the bond and bond toward children.
 *   - forceManyBody (charge, distance-capped) — gentle horizontal spreading
 *     within a generation without blowing far-apart clusters apart.
 *   - forceCollide — prevents node overlap.
 */
import {
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
} from 'd3-force';
import {
  buildAdjacency,
  computeGenerations,
  type LayoutChildLink,
  type LayoutFamily,
  type LayoutPerson,
  type LayoutPosition,
} from './layout';

export type ChildRelationship = 'birth' | 'adopted' | 'foster' | 'step' | 'unknown';

export interface ForceLayoutOpts {
  ringGap?: number;
  partnerStrength?: number;
  childStrength?: number;
  stepFactor?: number;
  divorcedFactor?: number;
  radialStrength?: number;
  chargeStrength?: number;
  nodeRadius?: (id: string) => number;
  iterations?: number;
  focalId?: string;
  relationshipOf?: (familyId: string, personId: string) => ChildRelationship | undefined;
  isDivorced?: (familyId: string) => boolean;
  /** Per-person previous positions. When provided, used to seed the simulation
   *  for stable re-layouts; otherwise generation-based radial seeding is used. */
  initialPositions?: Map<string, { x: number; y: number }>;
}

const DEFAULTS = {
  ringGap: 220,
  partnerStrength: 1.2,
  childStrength: 0.9,
  stepFactor: 0.4,
  divorcedFactor: 0.4,
  radialStrength: 0.45,
  chargeStrength: -180,
  defaultRadius: 60,
  iterations: 500,
};

interface SimNode {
  id: string;
  kind: 'person' | 'bond';
  gen: number;
  radius: number;
  x?: number;
  y?: number;
  fx?: number | null;
  fy?: number | null;
}

interface SimLinkInput {
  source: string;
  target: string;
  kind: 'partner' | 'child';
  strength: number;
  distance: number;
}

export function forceLayout(
  people: LayoutPerson[],
  families: LayoutFamily[],
  children: LayoutChildLink[],
  opts: ForceLayoutOpts = {},
): LayoutPosition[] {
  if (people.length === 0) return [];

  const ringGap = opts.ringGap ?? DEFAULTS.ringGap;
  const partnerStrength = opts.partnerStrength ?? DEFAULTS.partnerStrength;
  const childStrength = opts.childStrength ?? DEFAULTS.childStrength;
  const stepFactor = opts.stepFactor ?? DEFAULTS.stepFactor;
  const divorcedFactor = opts.divorcedFactor ?? DEFAULTS.divorcedFactor;
  const radialStrength = opts.radialStrength ?? DEFAULTS.radialStrength;
  const chargeStrength = opts.chargeStrength ?? DEFAULTS.chargeStrength;
  const iterations = opts.iterations ?? DEFAULTS.iterations;
  const radiusOf = opts.nodeRadius ?? (() => DEFAULTS.defaultRadius);

  const gen = computeGenerations(people, families, children, opts.focalId);
  const { partners: _partners } = buildAdjacency(families, children);
  void _partners;

  const personIds = new Set(people.map((p) => p.id));

  // Bond nodes only for families with at least one parent we render.
  const bondFor = new Map<string, string>();
  for (const f of families) {
    const parents = [f.husbandPersonId, f.wifePersonId].filter(
      (x): x is string => !!x && personIds.has(x),
    );
    if (parents.length >= 1) {
      bondFor.set(f.id, `bond:${f.id}`);
    }
  }

  const nodes: SimNode[] = [];
  const focalSeed = opts.focalId ? opts.initialPositions?.get(opts.focalId) : undefined;
  const cx = focalSeed?.x ?? 0;
  const cy = focalSeed?.y ?? 0;
  const seed = (g: number, id: string): { x: number; y: number } => {
    const seedPos = opts.initialPositions?.get(id);
    if (seedPos) return seedPos;
    const jitter = ((hash(id) % 1000) / 1000 - 0.5) * ringGap * 2;
    return { x: cx + jitter, y: cy + g * ringGap };
  };

  for (const p of people) {
    const g = gen.get(p.id) ?? 0;
    const s = seed(g, p.id);
    nodes.push({ id: p.id, kind: 'person', gen: g, radius: radiusOf(p.id), x: s.x, y: s.y });
  }

  const personGenOf = (id: string) => gen.get(id) ?? 0;

  for (const f of families) {
    const bondId = bondFor.get(f.id);
    if (!bondId) continue;
    const parents = [f.husbandPersonId, f.wifePersonId].filter(
      (x): x is string => !!x && personIds.has(x),
    );
    const g = parents.length
      ? Math.round(parents.reduce((acc, p) => acc + personGenOf(p), 0) / parents.length)
      : 0;
    // Seed bond between its parents' seeds.
    const seeds = parents.map((p) => seed(personGenOf(p), p));
    const sx = seeds.length ? seeds.reduce((a, s) => a + s.x, 0) / seeds.length : 0;
    const sy = seeds.length ? seeds.reduce((a, s) => a + s.y, 0) / seeds.length : 0;
    nodes.push({ id: bondId, kind: 'bond', gen: g, radius: 6, x: sx, y: sy });
  }

  const linkInputs: SimLinkInput[] = [];

  for (const f of families) {
    const bondId = bondFor.get(f.id);
    if (!bondId) continue;
    const parents = [f.husbandPersonId, f.wifePersonId].filter(
      (x): x is string => !!x && personIds.has(x),
    );
    const divorced = opts.isDivorced?.(f.id) ?? false;
    const strength = partnerStrength * (divorced ? divorcedFactor : 1);
    for (const pid of parents) {
      linkInputs.push({
        source: pid,
        target: bondId,
        kind: 'partner',
        strength,
        distance: 36,
      });
    }
  }

  for (const c of children) {
    const bondId = bondFor.get(c.familyId);
    if (!bondId) continue;
    if (!personIds.has(c.personId)) continue;
    const rel = opts.relationshipOf?.(c.familyId, c.personId) ?? 'birth';
    const isBirth = rel === 'birth' || rel === 'unknown';
    const strength = childStrength * (isBirth ? 1 : stepFactor);
    linkInputs.push({
      source: bondId,
      target: c.personId,
      kind: 'child',
      strength,
      distance: ringGap,
    });
  }

  // d3-force mutates link.source/target into node refs; clone inputs to keep
  // our typed view stable.
  const links = linkInputs.map((l) => ({ ...l }));

  const sim = forceSimulation<SimNode>(nodes)
    .force(
      'link',
      forceLink<SimNode, SimLinkInput>(links)
        .id((d) => d.id)
        .distance((d) => d.distance)
        .strength((d) => d.strength),
    )
    .force(
      'charge',
      forceManyBody<SimNode>().strength(chargeStrength).distanceMax(ringGap * 2),
    )
    .force(
      'collide',
      forceCollide<SimNode>().radius((d) => d.radius + 8).strength(1),
    )
    .force(
      'y',
      forceY<SimNode>((d) => cy + d.gen * ringGap).strength(radialStrength),
    )
    .force('x', forceX<SimNode>(cx).strength(0.05))
    .alpha(1)
    .alphaDecay(0.018)
    .stop();

  for (let i = 0; i < iterations; i++) sim.tick();

  const positions: LayoutPosition[] = [];
  for (const n of nodes) {
    if (n.kind !== 'person') continue;
    positions.push({ id: n.id, x: n.x ?? 0, y: n.y ?? 0 });
  }
  return positions;
}

function hash(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}
