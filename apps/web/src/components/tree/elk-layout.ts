/**
 * ELK-based canvas layout (Eclipse Layout Kernel via elkjs).
 *
 * Why ELK: gives us strict generation rows, partner adjacency, and proper
 * edge-crossing minimization — the things d3-force can't promise.
 *
 * Graph shape: each person is one ELK node. Each family with ≥1 parent gets
 * a 1×1 hidden "bond" node that sits in its own ELK layer between the parents'
 * layer and the children's layer. ELK's layered algorithm doesn't allow
 * within-layer edges, so we double the layer count: people on even layers,
 * bonds on odd layers. Edges then always cross exactly one layer boundary
 * (parent → bond → child).
 *
 * Per-node `layerChoiceConstraint` + `layered.layering.strategy=INTERACTIVE`
 * is what guarantees "row per generation" — each person is pinned to a layer
 * computed from its generation index. Within a row, ELK runs NETWORK_SIMPLEX
 * + LAYER_SWEEP to choose horizontal positions that minimize crossings and
 * keep partners adjacent (via the parent→bond edge bundle).
 */
import ELK, {
  type ElkExtendedEdge,
  type ElkNode,
  type LayoutOptions,
} from 'elkjs/lib/elk.bundled.js';
import {
  computeGenerations,
  type LayoutChildLink,
  type LayoutFamily,
  type LayoutPerson,
  type LayoutPosition,
} from './layout';

export type ChildRelationship = 'birth' | 'adopted' | 'foster' | 'step' | 'unknown';

export interface ElkLayoutOpts {
  /** Vertical spacing between adjacent ELK layers (so gen-to-gen visible
   *  spacing is roughly 2× this, since bonds sit in an intermediate layer). */
  rowGap?: number;
  /** Horizontal spacing between siblings in the same layer. */
  colGap?: number;
  nodeSize?: (id: string) => { width: number; height: number };
  focalId?: string;
  relationshipOf?: (familyId: string, personId: string) => ChildRelationship | undefined;
  isDivorced?: (familyId: string) => boolean;
  /** When provided, the whole layout is translated so the focal stays put.
   *  Other keys are ignored — ELK is fully deterministic from constraints. */
  initialPositions?: Map<string, { x: number; y: number }>;
}

const DEFAULTS = {
  rowGap: 100,
  colGap: 60,
  nodeWidth: 180,
  nodeHeight: 44,
};

const elk = new ELK();

export async function elkLayout(
  people: LayoutPerson[],
  families: LayoutFamily[],
  children: LayoutChildLink[],
  opts: ElkLayoutOpts = {},
): Promise<LayoutPosition[]> {
  if (people.length === 0) return [];

  const rowGap = opts.rowGap ?? DEFAULTS.rowGap;
  const colGap = opts.colGap ?? DEFAULTS.colGap;
  const sizeOf =
    opts.nodeSize ?? (() => ({ width: DEFAULTS.nodeWidth, height: DEFAULTS.nodeHeight }));

  const gen = computeGenerations(people, families, children, opts.focalId);
  const personIds = new Set(people.map((p) => p.id));

  // Shift generations so the smallest = 0; ELK layer indices are non-negative.
  let minGen = Infinity;
  for (const g of gen.values()) if (g < minGen) minGen = g;
  if (!Number.isFinite(minGen)) minGen = 0;
  // People on even layers, bonds on odd layers between them.
  const personLayer = (g: number) => (g - minGen) * 2;

  // Order families chronologically-ish per person (insertion order ≈ creation
   // order ≈ marriage date for most data). For people with 2+ marriages we
   // assign side ports so ELK lays them out as
   //   prevPartner — bondA — person — bondB — nextPartner
   // instead of clumping bonds on one side.
  const familiesPerPerson = new Map<string, string[]>();
  for (const f of families) {
    for (const pid of [f.husbandPersonId, f.wifePersonId]) {
      if (!pid || !personIds.has(pid)) continue;
      const list = familiesPerPerson.get(pid);
      if (list) list.push(f.id);
      else familiesPerPerson.set(pid, [f.id]);
    }
  }

  const portIdFor = (personId: string, familyId: string) => `port:${personId}:${familyId}`;

  const elkNodes: ElkNode[] = people.map((p) => {
    const g = gen.get(p.id) ?? 0;
    const { width, height } = sizeOf(p.id);
    const fams = familiesPerPerson.get(p.id) ?? [];
    const node: ElkNode = {
      id: p.id,
      width,
      height,
      layoutOptions: {
        'elk.layered.layering.layerChoiceConstraint': String(personLayer(g)),
      },
    };
    if (fams.length >= 2) {
      node.layoutOptions = {
        ...node.layoutOptions,
        'elk.portConstraints': 'FIXED_SIDE',
      };
      // First half → WEST, second half → EAST. With exactly 2 marriages we get
      // one on each side; with 3 we get 1 WEST + 2 EAST (still fans out
      // sensibly); with 4+ they pair up symmetrically.
      const half = Math.ceil(fams.length / 2);
      node.ports = fams.map((famId, i) => ({
        id: portIdFor(p.id, famId),
        layoutOptions: {
          'elk.port.side': i < half ? 'WEST' : 'EAST',
        },
      }));
    }
    return node;
  });

  const bondFor = new Map<string, string>();
  for (const f of families) {
    const parents = [f.husbandPersonId, f.wifePersonId].filter(
      (x): x is string => !!x && personIds.has(x),
    );
    if (parents.length === 0) continue;
    const bondId = `bond:${f.id}`;
    bondFor.set(f.id, bondId);
    // Bond sits one ELK layer above the youngest parent's row, i.e. directly
    // between that parent and the children. If the *other* parent is older
    // (different generation), their spouse edge spans multiple ELK layers and
    // ELK auto-creates virtual nodes on the intermediate rows — that's how
    // cross-generation marriages get drawn cleanly.
    const maxParentGen = parents.reduce(
      (acc, pid) => Math.max(acc, gen.get(pid) ?? 0),
      -Infinity,
    );
    const bondLayer = personLayer(maxParentGen) + 1;
    elkNodes.push({
      id: bondId,
      width: 1,
      height: 1,
      layoutOptions: {
        'elk.layered.layering.layerChoiceConstraint': String(bondLayer),
      },
    });
  }

  const elkEdges: ElkExtendedEdge[] = [];
  for (const f of families) {
    const bondId = bondFor.get(f.id);
    if (!bondId) continue;
    const parents = [f.husbandPersonId, f.wifePersonId].filter(
      (x): x is string => !!x && personIds.has(x),
    );
    for (const pid of parents) {
      const fams = familiesPerPerson.get(pid) ?? [];
      const source = fams.length >= 2 ? portIdFor(pid, f.id) : pid;
      elkEdges.push({
        id: `e:p:${f.id}:${pid}`,
        sources: [source],
        targets: [bondId],
        // High priority pulls partners tight to the bond, which in turn keeps
        // them adjacent to each other — without this, child-edge pulls drag
        // each partner toward their own children's column and partners drift apart.
        layoutOptions: { 'elk.layered.priority.shortness': '10' },
      });
    }
  }
  for (const c of children) {
    const bondId = bondFor.get(c.familyId);
    if (!bondId) continue;
    if (!personIds.has(c.personId)) continue;
    elkEdges.push({
      id: `e:c:${c.familyId}:${c.personId}`,
      sources: [bondId],
      targets: [c.personId],
      layoutOptions: { 'elk.layered.priority.shortness': '1' },
    });
  }

  const layoutOptions: LayoutOptions = {
    'elk.algorithm': 'layered',
    'elk.direction': 'DOWN',
    'elk.layered.layering.strategy': 'INTERACTIVE',
    // NETWORK_SIMPLEX keeps partner-bond-partner triplets compact when given
    // the per-edge `priority.shortness` hints below. BRANDES_KOEPF averages
    // four passes and ends up spreading partners apart on wider trees.
    'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX',
    'elk.layered.crossingMinimization.strategy': 'LAYER_SWEEP',
    'elk.layered.thoroughness': '20',
    'elk.layered.spacing.nodeNodeBetweenLayers': String(rowGap),
    'elk.spacing.nodeNode': String(colGap),
    'elk.spacing.edgeNode': '20',
    'elk.separateConnectedComponents': 'true',
    'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES',
  };

  const result = await elk.layout({
    id: 'root',
    layoutOptions,
    children: elkNodes,
    edges: elkEdges,
  });

  // Translate the whole layout so the focal stays at its previous position
  // — keeps re-layouts visually stable. With no focal seed, center the bbox
  // at the origin so the result isn't shoved into the +x/+y quadrant.
  let dx = 0;
  let dy = 0;
  const focalSeed = opts.focalId ? opts.initialPositions?.get(opts.focalId) : undefined;
  if (focalSeed && result.children) {
    const focalLaid = result.children.find((n) => n.id === opts.focalId);
    if (focalLaid && focalLaid.x != null && focalLaid.y != null) {
      dx = focalSeed.x - focalLaid.x;
      dy = focalSeed.y - focalLaid.y;
    }
  } else if (result.children && result.children.length > 0) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const n of result.children) {
      if (n.id.startsWith('bond:')) continue;
      if (n.x == null || n.y == null) continue;
      const w = n.width ?? 0;
      const h = n.height ?? 0;
      if (n.x < minX) minX = n.x;
      if (n.x + w > maxX) maxX = n.x + w;
      if (n.y < minY) minY = n.y;
      if (n.y + h > maxY) maxY = n.y + h;
    }
    if (Number.isFinite(minX)) {
      dx = -(minX + maxX) / 2;
      dy = -(minY + maxY) / 2;
    }
  }

  const positions: LayoutPosition[] = [];
  for (const n of result.children ?? []) {
    if (n.id.startsWith('bond:')) continue;
    if (n.x == null || n.y == null) continue;
    positions.push({ id: n.id, x: n.x + dx, y: n.y + dy });
  }
  return positions;
}
