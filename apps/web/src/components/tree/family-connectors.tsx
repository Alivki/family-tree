import { useStore, type InternalNode, type Node } from '@xyflow/react';

export interface ConnectorFamily {
  id: string;
  husbandPersonId: string | null;
  wifePersonId: string | null;
}

export type ChildRelationship = 'birth' | 'adopted' | 'foster' | 'step' | 'unknown';

interface Props {
  families: ConnectorFamily[];
  kidsByFamily: Map<string, string[]>;
  posOf: (id: string) => { x: number; y: number };
  nodeW: number;
  nodeH: number;
  relationshipByChild?: Map<string, ChildRelationship>;
  divorcedFamilyIds?: Set<string>;
}

type Side = 'top' | 'bottom' | 'left' | 'right';

const STEP_DASH = '6 4';

export function FamilyConnectors({
  families,
  kidsByFamily,
  posOf,
  nodeW,
  nodeH,
  relationshipByChild,
  divorcedFamilyIds,
}: Props) {
  const tx = useStore((s) => s.transform[0]);
  const ty = useStore((s) => s.transform[1]);
  const zoom = useStore((s) => s.transform[2]);
  const nodeLookup = useStore((s) => s.nodeLookup) as Map<string, InternalNode<Node>>;

  const resolve = (id: string, handleId: Side, type: 'source' | 'target'): { x: number; y: number } | null => {
    const n = nodeLookup.get(id);
    if (!n) return null;
    const hb = n.internals?.handleBounds?.[type];
    const h = hb?.find((hh) => hh.id === handleId);
    const abs = n.internals?.positionAbsolute ?? n.position ?? posOf(id);
    if (h) return { x: abs.x + h.x + h.width / 2, y: abs.y + h.y + h.height / 2 };
    // Fallback using measured bounding box.
    const w = n.measured?.width ?? nodeW;
    const ht = n.measured?.height ?? nodeH;
    switch (handleId) {
      case 'left':
        return { x: abs.x, y: abs.y + ht / 2 };
      case 'right':
        return { x: abs.x + w, y: abs.y + ht / 2 };
      case 'top':
        return { x: abs.x + w / 2, y: abs.y };
      case 'bottom':
        return { x: abs.x + w / 2, y: abs.y + ht };
    }
  };

  const seenPair = new Set<string>();

  return (
    <svg
      className="pointer-events-none absolute inset-0 text-foreground"
      style={{ width: '100%', height: '100%', overflow: 'visible', zIndex: 0 }}
    >
      <g
        transform={`translate(${tx} ${ty}) scale(${zoom})`}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.25}
        strokeOpacity={0.45}
        strokeLinecap="square"
      >
        {families.map((f) => {
          const hasPartners = !!f.husbandPersonId && !!f.wifePersonId;
          const kids = kidsByFamily.get(f.id) ?? [];
          if (!hasPartners && kids.length === 0) return null;

          const solidPaths: string[] = [];
          const dashedPaths: string[] = [];
          const isDivorced = divorcedFamilyIds?.has(f.id) ?? false;

          // Pick the handle pair that best fits the relative orientation of
          // the two partners — horizontal partners use right↔left handles,
          // vertically-stacked partners use bottom↔top. This keeps the bond
          // line short and avoids it cutting diagonally across the canvas.
          const partnerEndpoints: { a: { x: number; y: number }; b: { x: number; y: number } } | null = (() => {
            if (!hasPartners) return null;
            const ca = posOf(f.husbandPersonId!);
            const cb = posOf(f.wifePersonId!);
            const dx = cb.x - ca.x;
            const dy = cb.y - ca.y;
            const horizontal = Math.abs(dx) >= Math.abs(dy);
            let aHandle: Side, bHandle: Side;
            if (horizontal) {
              aHandle = dx >= 0 ? 'right' : 'left';
              bHandle = dx >= 0 ? 'left' : 'right';
            } else {
              aHandle = dy >= 0 ? 'bottom' : 'top';
              bHandle = dy >= 0 ? 'top' : 'bottom';
            }
            const a = resolve(f.husbandPersonId!, aHandle, 'source');
            const b = resolve(f.wifePersonId!, bHandle, 'target');
            if (!a || !b) return null;
            return { a, b };
          })();

          const bondPath: { d: string; dashed: boolean } | null = partnerEndpoints
            ? {
                d: `M${partnerEndpoints.a.x},${partnerEndpoints.a.y} L${partnerEndpoints.b.x},${partnerEndpoints.b.y}`,
                dashed: isDivorced,
              }
            : null;

          let stemX: number | null = null;
          let stemTopY: number | null = null;

          if (partnerEndpoints) {
            stemX = (partnerEndpoints.a.x + partnerEndpoints.b.x) / 2;
            stemTopY = (partnerEndpoints.a.y + partnerEndpoints.b.y) / 2;
          } else if (f.husbandPersonId || f.wifePersonId) {
            const loneId = (f.husbandPersonId ?? f.wifePersonId)!;
            const bot = resolve(loneId, 'bottom', 'source');
            if (bot) {
              stemX = bot.x;
              stemTopY = bot.y;
            }
          }

          // Suppress duplicate marriage bonds when the same pair appears in
          // multiple families (rare — usually data error — but cheap to dedupe).
          const pairKey = hasPartners
            ? [f.husbandPersonId!, f.wifePersonId!].sort().join('|')
            : null;
          let renderBond = false;
          if (bondPath && pairKey) {
            if (!seenPair.has(pairKey)) {
              seenPair.add(pairKey);
              renderBond = true;
            }
          }

          if (kids.length > 0 && stemX !== null && stemTopY !== null) {
            const kidInfos = kids
              .map((id) => ({
                id,
                pos: resolve(id, 'top', 'target'),
                rel: relationshipByChild?.get(`${f.id}|${id}`) ?? 'birth',
              }))
              .filter(
                (k): k is { id: string; pos: { x: number; y: number }; rel: ChildRelationship } =>
                  k.pos !== null,
              );
            if (kidInfos.length > 0) {
              const kidXs = kidInfos.map((k) => k.pos.x);
              const minKidY = Math.min(...kidInfos.map((k) => k.pos.y));
              const busY = Math.max(stemTopY + 20, minKidY - 30);

              solidPaths.push(`M${stemX},${stemTopY} L${stemX},${busY}`);

              if (kidInfos.length === 1) {
                const k = kidInfos[0]!;
                const target = relIsSolid(k.rel) ? solidPaths : dashedPaths;
                if (Math.abs(k.pos.x - stemX) > 0.5) {
                  // Bus segment runs from stem to single child — solid (no
                  // ambiguity about which child it serves).
                  solidPaths.push(`M${stemX},${busY} L${k.pos.x},${busY}`);
                }
                target.push(`M${k.pos.x},${busY} L${k.pos.x},${k.pos.y}`);
              } else {
                const busMinX = Math.min(stemX, ...kidXs);
                const busMaxX = Math.max(stemX, ...kidXs);
                if (busMaxX - busMinX > 0.5) {
                  solidPaths.push(`M${busMinX},${busY} L${busMaxX},${busY}`);
                }
                for (const k of kidInfos) {
                  const target = relIsSolid(k.rel) ? solidPaths : dashedPaths;
                  target.push(`M${k.pos.x},${busY} L${k.pos.x},${k.pos.y}`);
                }
              }
            }
          }

          if (!renderBond && solidPaths.length === 0 && dashedPaths.length === 0) return null;

          return (
            <g key={f.id}>
              {renderBond && bondPath && (
                <path
                  d={bondPath.d}
                  strokeDasharray={bondPath.dashed ? STEP_DASH : undefined}
                />
              )}
              {solidPaths.length > 0 && <path d={solidPaths.join(' ')} />}
              {dashedPaths.length > 0 && (
                <path d={dashedPaths.join(' ')} strokeDasharray={STEP_DASH} />
              )}
            </g>
          );
        })}
      </g>
    </svg>
  );
}

function relIsSolid(rel: ChildRelationship): boolean {
  return rel === 'birth' || rel === 'unknown';
}
