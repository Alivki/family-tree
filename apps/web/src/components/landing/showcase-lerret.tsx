import {
  Background,
  Handle,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { cn } from '@/lib/utils';

type SimplePersonData = { name: string; dates?: string; focal?: boolean };
type SimplePersonNode = Node<SimplePersonData, 'simplePerson'>;

function SimplePersonCardNode({ data }: NodeProps<SimplePersonNode>) {
  return (
    <div
      className={cn(
        'flex min-w-[120px] flex-col gap-0.5 rounded-md border bg-background px-3 py-2 shadow-sm transition-shadow',
        data.focal
          ? 'border-primary/60 bg-primary/5 ring-2 ring-primary/30'
          : 'border-border',
      )}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!h-1.5 !w-1.5 !border-0 !bg-muted-foreground/40"
      />
      <div className="font-serif text-sm tracking-tight text-foreground">
        {data.name}
      </div>
      {data.dates && (
        <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground">
          {data.dates}
        </div>
      )}
      <Handle
        type="source"
        position={Position.Bottom}
        className="!h-1.5 !w-1.5 !border-0 !bg-muted-foreground/40"
      />
    </div>
  );
}

const nodeTypes = { simplePerson: SimplePersonCardNode };

const lerretNodes: SimplePersonNode[] = [
  { id: 'sa1', type: 'simplePerson', position: { x: 0, y: 0 }, data: { name: 'Ragnar', dates: '1918—1998' } },
  { id: 'sa2', type: 'simplePerson', position: { x: 180, y: 0 }, data: { name: 'Ebba', dates: '1921—2003' } },
  { id: 'sa3', type: 'simplePerson', position: { x: 380, y: 0 }, data: { name: 'Bjørn', dates: '1924—2008' } },
  { id: 'sa4', type: 'simplePerson', position: { x: 560, y: 0 }, data: { name: 'Solveig', dates: '1927—2011' } },
  { id: 'sp1', type: 'simplePerson', position: { x: 90, y: 140 }, data: { name: 'Henrik', dates: '1948—' } },
  { id: 'sp2', type: 'simplePerson', position: { x: 470, y: 140 }, data: { name: 'Marit', dates: '1951—' } },
  { id: 'sm', type: 'simplePerson', position: { x: 280, y: 280 }, data: { name: 'Anne', dates: '1979—', focal: true } },
];

const lerretEdges: Edge[] = [
  { id: 'se1', source: 'sa1', target: 'sp1', type: 'smoothstep', style: { stroke: 'hsl(var(--accent-deep) / 0.4)', strokeWidth: 1 } },
  { id: 'se2', source: 'sa2', target: 'sp1', type: 'smoothstep', style: { stroke: 'hsl(var(--accent-deep) / 0.4)', strokeWidth: 1 } },
  { id: 'se3', source: 'sa3', target: 'sp2', type: 'smoothstep', style: { stroke: 'hsl(var(--accent-deep) / 0.4)', strokeWidth: 1 } },
  { id: 'se4', source: 'sa4', target: 'sp2', type: 'smoothstep', style: { stroke: 'hsl(var(--accent-deep) / 0.4)', strokeWidth: 1 } },
  { id: 'se5', source: 'sp1', target: 'sm', type: 'smoothstep', style: { stroke: 'hsl(var(--accent-deep) / 0.4)', strokeWidth: 1 } },
  { id: 'se6', source: 'sp2', target: 'sm', type: 'smoothstep', style: { stroke: 'hsl(var(--accent-deep) / 0.4)', strokeWidth: 1 } },
];

function ShowcaseLerretInner() {
  const [nodes, , onNodesChange] = useNodesState<SimplePersonNode>(lerretNodes);
  const [edges, , onEdgesChange] = useEdgesState<Edge>(lerretEdges);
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
      style={{ background: 'hsl(var(--paper))' }}
    >
      <Background color="hsl(var(--paper-grid))" gap={18} size={1} />
    </ReactFlow>
  );
}

export default function ShowcaseLerret() {
  return (
    <ReactFlowProvider>
      <ShowcaseLerretInner />
    </ReactFlowProvider>
  );
}
