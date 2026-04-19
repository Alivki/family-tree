import { useMemo } from 'react';
import {
  Background,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  type Edge,
  type Node,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { PersonChipNode, type PersonData } from '@/components/tree/person-nodes';

type HeroPersonNode = Node<PersonData, 'personChip'>;

const nodeTypes = { personChip: PersonChipNode };

const EDGE_COLOR = 'hsl(var(--accent-deep) / 0.55)';

function edge(id: string, source: string, target: string): Edge {
  return {
    id,
    source,
    target,
    sourceHandle: 'bottom',
    targetHandle: 'top',
    type: 'smoothstep',
    style: { stroke: EDGE_COLOR, strokeWidth: 1.75 },
  };
}

const layout: Record<string, { x: number; y: number }> = {
  a1: { x: 0, y: 0 },
  a2: { x: 200, y: 0 },
  a3: { x: 420, y: 0 },
  a4: { x: 620, y: 0 },
  p1: { x: 100, y: 170 },
  p2: { x: 520, y: 170 },
  me: { x: 310, y: 340 },
};

const family = [
  { id: 'a1', name: 'Magnus Hauge', birth: '1898', death: '1971' },
  { id: 'a2', name: 'Sigrid Lie', birth: '1902', death: '1984' },
  { id: 'a3', name: 'Olav Røed', birth: '1895', death: '1969' },
  { id: 'a4', name: 'Ingrid Berg', birth: '1900', death: '1979' },
  { id: 'p1', name: 'Erik Hauge', birth: '1932', death: '2010' },
  { id: 'p2', name: 'Astrid Røed', birth: '1936', death: '2018' },
  { id: 'me', name: 'Du', birth: '1968' },
];

const initialEdges: Edge[] = [
  edge('he1', 'a1', 'p1'),
  edge('he2', 'a2', 'p1'),
  edge('he3', 'a3', 'p2'),
  edge('he4', 'a4', 'p2'),
  edge('he5', 'p1', 'me'),
  edge('he6', 'p2', 'me'),
];

function HeroFlowInner() {
  const initialNodes: HeroPersonNode[] = useMemo(
    () =>
      family.map((p) => ({
        id: p.id,
        type: 'personChip',
        position: layout[p.id]!,
        data: { name: p.name, birth: p.birth, death: p.death },
      })),
    [],
  );
  const [nodes, , onNodesChange] = useNodesState<HeroPersonNode>(initialNodes);
  const [edges, , onEdgesChange] = useEdgesState<Edge>(initialEdges);
  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      onNodesChange={onNodesChange}
      onEdgesChange={onEdgesChange}
      nodeTypes={nodeTypes}
      fitView
      fitViewOptions={{ padding: 0.18 }}
      proOptions={{ hideAttribution: true }}
      panOnDrag={false}
      zoomOnScroll={false}
      zoomOnPinch={false}
      zoomOnDoubleClick={false}
      nodesConnectable={false}
      elementsSelectable={false}
      style={{ background: 'hsl(var(--sidebar))' }}
    >
      <Background color="hsl(var(--border))" gap={18} size={1} />
    </ReactFlow>
  );
}

export default function HeroFlow() {
  return (
    <ReactFlowProvider>
      <HeroFlowInner />
    </ReactFlowProvider>
  );
}
