import { useMemo } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { childrenQuery, familiesQuery, peopleQuery } from '@/queries/trees';
import { ZoomableSvg } from '@/components/tree/zoomable-svg';

export const Route = createFileRoute('/trees/$treeId/fan')({
  validateSearch: z.object({ focal: z.string().optional() }),
  component: FanView,
});

type Person = { id: string; givenName: string | null; surname: string | null; birthDate: string | null; deathDate: string | null };
type Family = { id: string; husbandPersonId: string | null; wifePersonId: string | null };

const RING_WIDTH = 60;
const MAX_GENERATIONS = 5;

function fullName(p: Person) {
  return [p.givenName, p.surname].filter(Boolean).join(' ') || '—';
}

function polarToCartesian(r: number, angleRad: number) {
  return { x: Math.cos(angleRad) * r, y: Math.sin(angleRad) * r };
}

function arcPath(r0: number, r1: number, a0: number, a1: number) {
  const p0 = polarToCartesian(r0, a0);
  const p1 = polarToCartesian(r1, a0);
  const p2 = polarToCartesian(r1, a1);
  const p3 = polarToCartesian(r0, a1);
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return [
    `M${p0.x},${p0.y}`,
    `L${p1.x},${p1.y}`,
    `A${r1},${r1} 0 ${large} 1 ${p2.x},${p2.y}`,
    `L${p3.x},${p3.y}`,
    `A${r0},${r0} 0 ${large} 0 ${p0.x},${p0.y}`,
    'Z',
  ].join(' ');
}

interface Slice {
  person: Person;
  gen: number;
  a0: number;
  a1: number;
}

function FanView() {
  const { treeId } = Route.useParams();
  const { focal } = Route.useSearch();
  const people = useQuery(peopleQuery(treeId));
  const families = useQuery(familiesQuery(treeId));
  const childLinks = useQuery(childrenQuery(treeId));
  const focalId = focal ?? people.data?.[0]?.id;

  const slices = useMemo<Slice[] | null>(() => {
    if (!people.data || !families.data || !childLinks.data) return null;
    if (people.data.length === 0) return null;
    const first = focalId;
    if (!first) return null;

    const peopleMap = new Map<string, Person>(people.data.map((p) => [p.id, p]));
    const famById = new Map(families.data.map((f) => [f.id, f]));
    const familiesByChild = new Map<string, Family>();
    for (const link of childLinks.data) {
      const fam = famById.get(link.familyId);
      if (fam) familiesByChild.set(link.personId, fam);
    }

    const out: Slice[] = [];
    // Gen 0 is focal, occupying full upper half (−π ..  0)
    const base = peopleMap.get(first);
    if (!base) return null;

    const visit = (personId: string, gen: number, a0: number, a1: number) => {
      const p = peopleMap.get(personId);
      if (!p) return;
      out.push({ person: p, gen, a0, a1 });
      if (gen >= MAX_GENERATIONS - 1) return;
      const fam = familiesByChild.get(personId);
      if (!fam) return;
      const mid = (a0 + a1) / 2;
      if (fam.husbandPersonId) visit(fam.husbandPersonId, gen + 1, a0, mid);
      if (fam.wifePersonId) visit(fam.wifePersonId, gen + 1, mid, a1);
    };

    visit(first, 0, -Math.PI, 0);
    return out;
  }, [people.data, families.data, childLinks.data, focalId]);

  if (!slices) {
    return (
      <div className="flex min-w-0 flex-1 items-center justify-center text-sm text-muted-foreground">
        Ingen personer å vise.
      </div>
    );
  }

  const outer = MAX_GENERATIONS * RING_WIDTH + 10;

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <ZoomableSvg viewBox={{ minX: -outer, minY: -outer - 20, width: outer * 2, height: outer + 40 }}>
        {slices.map((s) => {
          const r0 = s.gen === 0 ? 0 : s.gen * RING_WIDTH;
          const r1 = (s.gen + 1) * RING_WIDTH;
          const mid = (s.a0 + s.a1) / 2;
          const tr = (r0 + r1) / 2;
          const tp = polarToCartesian(tr, mid);
          const rotateDeg = (mid * 180) / Math.PI + 90;
          return (
            <g key={s.person.id}>
              <path
                d={arcPath(r0, r1, s.a0, s.a1)}
                className="fill-card stroke-border"
                strokeWidth={1}
              />
              <text
                x={tp.x}
                y={tp.y}
                textAnchor="middle"
                dominantBaseline="middle"
                transform={`rotate(${rotateDeg} ${tp.x} ${tp.y})`}
                className="pointer-events-none fill-foreground font-serif text-[9px]"
              >
                {fullName(s.person)}
              </text>
            </g>
          );
        })}
      </ZoomableSvg>
    </div>
  );
}
