import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import {
  Background,
  ControlButton,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Connection,
  type Node,
  type NodeChange,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  CircleUser,
  Image as ImageIcon,
  LayoutGrid,
  Plus,
  UserRound,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  PersonChipNode,
  PersonPhotoNode,
  PersonPortraitNode,
  type PersonChipType,
  type PersonPhotoType,
  type PersonPortraitType,
} from '@/components/tree/person-nodes';
import { FamilyConnectors } from '@/components/tree/family-connectors';
import {
  PersonDetailSheet,
  type PersonRow,
} from '@/components/tree/person-detail-sheet';
import { QuickAddMenu } from '@/components/tree/quick-add-menu';
import { NewPersonDialog } from '@/components/tree/new-person-dialog';
import {
  ConnectRelationDialog,
  type ConnectionSpec,
} from '@/components/tree/connect-relation-dialog';
import { pedigreeLayout } from '@/components/tree/layout';
import { childrenQuery, familiesQuery, peopleQuery } from '@/queries/trees';
import { patchPerson } from '@/lib/sync';
import { cn } from '@/lib/utils';

export const Route = createFileRoute('/trees/$treeId/canvas')({
  validateSearch: z.object({ focal: z.string().optional() }),
  component: CanvasView,
});

const nodeTypes = {
  personChip: PersonChipNode,
  personPhoto: PersonPhotoNode,
  personPortrait: PersonPortraitNode,
};
type NodeStyle = 'chip' | 'photo' | 'portrait';

const NODE_TYPE_FOR: Record<NodeStyle, 'personChip' | 'personPhoto' | 'personPortrait'> = {
  chip: 'personChip',
  photo: 'personPhoto',
  portrait: 'personPortrait',
};

// Approximate box dimensions for aligning junction nodes with person centers.
const NODE_SIZE: Record<NodeStyle, { w: number; h: number }> = {
  chip: { w: 180, h: 44 },
  photo: { w: 160, h: 216 },
  portrait: { w: 96, h: 116 },
};

const LAYOUT_GAPS: Record<NodeStyle, { rowGap: number; colGap: number; partnerGap: number }> = {
  chip: { rowGap: 160, colGap: 210, partnerGap: 30 },
  photo: { rowGap: 280, colGap: 200, partnerGap: 20 },
  portrait: { rowGap: 170, colGap: 130, partnerGap: 20 },
};

function fullName(p: { givenName: string | null; surname: string | null }) {
  return [p.givenName, p.surname].filter(Boolean).join(' ') || 'Uten navn';
}

function CanvasView() {
  return (
    <ReactFlowProvider>
      <CanvasInner />
    </ReactFlowProvider>
  );
}

function CanvasInner() {
  const { treeId } = Route.useParams();
  const { focal } = Route.useSearch();
  const qc = useQueryClient();
  const rf = useReactFlow();
  const people = useQuery(peopleQuery(treeId));
  const families = useQuery(familiesQuery(treeId));
  const children = useQuery(childrenQuery(treeId));

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [newPersonOpen, setNewPersonOpen] = useState(false);
  const [nodeStyle, setNodeStyle] = useState<NodeStyle>('chip');
  const [positionOverride, setPositionOverride] = useState<Map<string, { x: number; y: number }> | null>(null);
  const [pendingConnection, setPendingConnection] = useState<ConnectionSpec | null>(null);

  const versionsRef = useRef(new Map<string, number>());
  const pendingRef = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const personNodes = useMemo<Node[]>(() => {
    if (!people.data) return [];
    const size = NODE_SIZE[nodeStyle];
    const fallback = LAYOUT_GAPS[nodeStyle];
    return people.data.map((p, i): PersonChipType | PersonPhotoType | PersonPortraitType => {
      versionsRef.current.set(p.id, p.version);
      const override = positionOverride?.get(p.id);
      return {
        id: p.id,
        type: NODE_TYPE_FOR[nodeStyle],
        position: override ?? {
          x: p.canvasX ?? (i % 6) * (size.w + fallback.colGap - size.w),
          y: p.canvasY ?? Math.floor(i / 6) * fallback.rowGap,
        },
        data: {
          name: fullName(p),
          birth: p.birthDate ?? undefined,
          death: p.deathDate ?? undefined,
        },
        selected: p.id === selectedId,
      } as PersonChipType | PersonPhotoType | PersonPortraitType;
    });
  }, [people.data, positionOverride, selectedId, nodeStyle]);

  const connectorData = useMemo(() => {
    const nodeW = NODE_SIZE[nodeStyle].w;
    const nodeH = NODE_SIZE[nodeStyle].h;
    const posMap = new Map(
      (people.data ?? []).map((p) => [p.id, { x: p.canvasX ?? 0, y: p.canvasY ?? 0 }]),
    );
    const posOf = (id: string) => positionOverride?.get(id) ?? posMap.get(id) ?? { x: 0, y: 0 };
    const kidsByFamily = new Map<string, string[]>();
    for (const c of children.data ?? []) {
      const list = kidsByFamily.get(c.familyId) ?? [];
      list.push(c.personId);
      kidsByFamily.set(c.familyId, list);
    }
    return { posOf, kidsByFamily, nodeW, nodeH };
  }, [people.data, children.data, positionOverride, nodeStyle]);

  const nodes = personNodes;

  const saveCanvasPosition = useCallback(
    (id: string, x: number, y: number) => {
      const prev = pendingRef.current.get(id);
      if (prev) clearTimeout(prev);
      const handle = setTimeout(async () => {
        pendingRef.current.delete(id);
        const expectedVersion = versionsRef.current.get(id) ?? 0;
        try {
          const res = await patchPerson(id, {
            expectedVersion,
            changes: { canvasX: x, canvasY: y },
          });
          versionsRef.current.set(id, res.person.version);
        } catch {
          qc.invalidateQueries({ queryKey: ['tree', treeId, 'people'] });
        }
      }, 500);
      pendingRef.current.set(id, handle);
    },
    [qc, treeId],
  );

  const onNodesChange = useCallback(
    (changes: NodeChange[]) => {
      for (const ch of changes) {
        if (ch.type === 'position' && ch.position && ch.id) {
          if (ch.dragging) {
            setPositionOverride((prev) => {
              const next = new Map(prev ?? []);
              next.set(ch.id, ch.position!);
              return next;
            });
          } else {
            saveCanvasPosition(ch.id, ch.position.x, ch.position.y);
          }
        }
      }
    },
    [saveCanvasPosition],
  );

  const openPerson = useCallback((id: string) => {
    setSelectedId(id);
    setSheetOpen(true);
  }, []);

  const selected = useMemo<PersonRow | null>(() => {
    if (!selectedId || !people.data) return null;
    return (people.data.find((p) => p.id === selectedId) ?? null) as PersonRow | null;
  }, [selectedId, people.data]);

  const runLayout = useCallback(
    (style: NodeStyle, fit = true) => {
      if (!people.data || !families.data || !children.data) return;
      const focalId = focal ?? selectedId ?? people.data[0]?.id;
      if (!focalId) return;
      const positions = pedigreeLayout(
        focalId,
        people.data.map((p) => ({ id: p.id })),
        families.data.map((f) => ({
          id: f.id,
          husbandPersonId: f.husbandPersonId,
          wifePersonId: f.wifePersonId,
        })),
        children.data.map((c) => ({ familyId: c.familyId, personId: c.personId })),
        LAYOUT_GAPS[style],
      );
      const map = new Map(positions.map((p) => [p.id, { x: p.x, y: p.y }]));
      setPositionOverride(map);
      for (const p of positions) {
        saveCanvasPosition(p.id, p.x, p.y);
      }
      if (fit) setTimeout(() => rf.fitView({ padding: 0.2, duration: 400 }), 30);
    },
    [people.data, families.data, children.data, saveCanvasPosition, rf, selectedId, focal],
  );

  const format = useCallback(() => runLayout(nodeStyle), [runLayout, nodeStyle]);

  // Re-layout when switching node style so nodes don't overlap under a new footprint.
  const prevStyleRef = useRef<NodeStyle>(nodeStyle);
  useEffect(() => {
    if (prevStyleRef.current !== nodeStyle) {
      prevStyleRef.current = nodeStyle;
      runLayout(nodeStyle);
    }
  }, [nodeStyle, runLayout]);

  const onConnect = useCallback(
    (c: Connection) => {
      if (!c.source || !c.target) return;
      if (c.source === c.target) return;
      const src = people.data?.find((p) => p.id === c.source);
      const tgt = people.data?.find((p) => p.id === c.target);
      if (!src || !tgt) return;
      setPendingConnection({
        sourceId: src.id,
        targetId: tgt.id,
        sourceName: fullName(src),
        targetName: fullName(tgt),
      });
    },
    [people.data],
  );

  return (
    <div className="relative flex-1">
      <div className="absolute left-4 top-4 z-10 flex items-center gap-1 rounded-lg border bg-card/95 p-0.5 shadow-sm backdrop-blur">
        <StyleToggle active={nodeStyle === 'chip'} onClick={() => setNodeStyle('chip')} icon={CircleUser} label="Chip" />
        <StyleToggle active={nodeStyle === 'portrait'} onClick={() => setNodeStyle('portrait')} icon={UserRound} label="Portrett" />
        <StyleToggle active={nodeStyle === 'photo'} onClick={() => setNodeStyle('photo')} icon={ImageIcon} label="Foto" />
      </div>
      <div className="absolute right-4 top-4 z-10 flex items-center gap-2">
        {selected && (
          <QuickAddMenu
            variant="toolbar"
            treeId={treeId}
            personId={selected.id}
            surname={selected.surname}
          />
        )}
        <Button size="sm" onClick={() => setNewPersonOpen(true)}>
          <Plus className="size-4" />
          Ny person
        </Button>
      </div>

      <ReactFlow
        nodes={nodes}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onNodeClick={(_, node) => setSelectedId(node.id)}
        onNodeDoubleClick={(_, node) => openPerson(node.id)}
        onPaneClick={() => setSelectedId(null)}
        onConnect={onConnect}
        multiSelectionKeyCode="Shift"
        selectionKeyCode="Shift"
        fitView
        proOptions={{ hideAttribution: true }}
      >
        <Background />
        <FamilyConnectors
          families={families.data ?? []}
          kidsByFamily={connectorData.kidsByFamily}
          posOf={connectorData.posOf}
          nodeW={connectorData.nodeW}
          nodeH={connectorData.nodeH}
        />
        <MiniMap
          pannable
          zoomable
          nodeColor={(n) =>
            n.id === selectedId ? 'hsl(var(--primary))' : 'hsl(var(--muted-foreground))'
          }
          nodeStrokeColor="transparent"
          nodeBorderRadius={6}
          maskColor="hsl(var(--muted) / 0.75)"
          maskStrokeColor="hsl(var(--border))"
          maskStrokeWidth={1}
          style={{
            background: 'hsl(var(--background))',
            border: '1px solid hsl(var(--border))',
            borderRadius: '0.5rem',
          }}
        />
        <Controls>
          <ControlButton onClick={format} title="Formater">
            <LayoutGrid />
          </ControlButton>
        </Controls>
      </ReactFlow>

      <PersonDetailSheet
        treeId={treeId}
        person={selected}
        open={sheetOpen && selected !== null}
        onOpenChange={(v) => {
          setSheetOpen(v);
        }}
        onSelectPerson={(id) => setSelectedId(id)}
      />

      <NewPersonDialog
        open={newPersonOpen}
        onOpenChange={setNewPersonOpen}
        treeId={treeId}
        onCreated={(id) => {
          qc.invalidateQueries({ queryKey: ['tree', treeId, 'people'] });
          setSelectedId(id);
        }}
      />

      <ConnectRelationDialog
        treeId={treeId}
        connection={pendingConnection}
        onClose={() => setPendingConnection(null)}
      />

    </div>
  );
}

function StyleToggle({
  active,
  onClick,
  icon: Icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: typeof CircleUser;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
        active ? 'bg-primary/15 text-primary' : 'text-muted-foreground hover:bg-accent/60',
      )}
      aria-pressed={active}
    >
      <Icon className="size-3.5" />
      {label}
    </button>
  );
}
