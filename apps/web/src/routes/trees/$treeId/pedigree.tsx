import { useMemo } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { hierarchy, tree as d3tree, type HierarchyPointNode } from 'd3-hierarchy';
import { z } from 'zod';
import { childrenQuery, familiesQuery, peopleQuery } from '@/queries/trees';
import { ZoomableSvg } from '@/components/tree/zoomable-svg';

export const Route = createFileRoute('/trees/$treeId/pedigree')({
  validateSearch: z.object({ focal: z.string().optional() }),
  component: PedigreeView,
});

type Person = { id: string; givenName: string | null; surname: string | null; birthDate: string | null; deathDate: string | null };
type Family = { id: string; husbandPersonId: string | null; wifePersonId: string | null };

interface AncestorNode {
  person: Person;
  parents: AncestorNode[];
}

function fullName(p: Person) {
  return [p.givenName, p.surname].filter(Boolean).join(' ') || '—';
}

function buildAncestors(
  personId: string,
  people: Map<string, Person>,
  familiesByChild: Map<string, Family>,
  depth: number,
  seen: Set<string>,
): AncestorNode | null {
  if (seen.has(personId) || depth > 8) return null;
  const person = people.get(personId);
  if (!person) return null;
  seen.add(personId);
  const parentFamily = familiesByChild.get(personId);
  const parents: AncestorNode[] = [];
  if (parentFamily) {
    for (const pid of [parentFamily.husbandPersonId, parentFamily.wifePersonId]) {
      if (!pid) continue;
      const sub = buildAncestors(pid, people, familiesByChild, depth + 1, seen);
      if (sub) parents.push(sub);
    }
  }
  return { person, parents };
}

function PedigreeView() {
  const { treeId } = Route.useParams();
  const { focal } = Route.useSearch();
  const people = useQuery(peopleQuery(treeId));
  const families = useQuery(familiesQuery(treeId));
  const childLinks = useQuery(childrenQuery(treeId));
  const focalId = focal ?? people.data?.[0]?.id;

  const layout = useMemo(() => {
    if (!people.data || !families.data || !childLinks.data) return null;
    const first = focalId;
    if (!first) return null;

    const peopleMap = new Map<string, Person>(people.data.map((p) => [p.id, p]));
    const famById = new Map(families.data.map((f) => [f.id, f]));
    const familiesByChild = new Map<string, Family>();
    for (const link of childLinks.data) {
      const fam = famById.get(link.familyId);
      if (fam) familiesByChild.set(link.personId, fam);
    }

    const rootData = buildAncestors(first, peopleMap, familiesByChild, 0, new Set()) ?? {
      person: peopleMap.get(first)!,
      parents: [],
    };

    const root = hierarchy<AncestorNode>(rootData, (d) => d.parents);
    const layouter = d3tree<AncestorNode>().nodeSize([160, 100]);
    layouter(root);

    const points = root.descendants() as HierarchyPointNode<AncestorNode>[];
    const xs = points.map((n) => n.x);
    const ys = points.map((n) => n.y);
    return {
      nodes: points,
      links: root.links() as { source: HierarchyPointNode<AncestorNode>; target: HierarchyPointNode<AncestorNode> }[],
      bounds: {
        minX: Math.min(...xs) - 90,
        maxX: Math.max(...xs) + 90,
        minY: Math.min(...ys) - 40,
        maxY: Math.max(...ys) + 60,
      },
    };
  }, [people.data, families.data, childLinks.data, focalId]);

  if (!layout) {
    return (
      <div className="flex min-w-0 flex-1 items-center justify-center text-sm text-muted-foreground">
        Ingen personer å vise.
      </div>
    );
  }

  const { nodes, links, bounds } = layout;
  const width = bounds.maxX - bounds.minX;
  const height = bounds.maxY - bounds.minY;

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <ZoomableSvg viewBox={{ minX: bounds.minX, minY: bounds.minY, width, height }}>
        {links.map((l, i) => (
          <path
            key={i}
            d={`M${l.source.x},${l.source.y} C${l.source.x},${(l.source.y + l.target.y) / 2} ${l.target.x},${(l.source.y + l.target.y) / 2} ${l.target.x},${l.target.y}`}
            fill="none"
            stroke="currentColor"
            strokeOpacity={0.25}
            strokeWidth={1.25}
          />
        ))}
        {nodes.map((n) => (
          <g key={n.data.person.id} transform={`translate(${n.x},${n.y})`}>
            <rect x={-70} y={-20} width={140} height={40} rx={8} className="fill-card stroke-border" />
            <text textAnchor="middle" dy={-3} className="fill-foreground font-serif text-[12px]">
              {fullName(n.data.person)}
            </text>
            <text textAnchor="middle" dy={12} className="fill-muted-foreground font-mono text-[9px]">
              {n.data.person.birthDate ?? ''}{n.data.person.deathDate ? ` – ${n.data.person.deathDate}` : ''}
            </text>
          </g>
        ))}
      </ZoomableSvg>
    </div>
  );
}
