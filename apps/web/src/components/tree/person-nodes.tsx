import { memo } from 'react';
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';

export interface PersonData extends Record<string, unknown> {
  name: string;
  birth?: string;
  death?: string;
  photo?: string;
}

function initials(name: string) {
  return name
    .split(' ')
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

function dates({ birth, death }: PersonData) {
  if (!birth && !death) return null;
  return `${birth ?? '?'} – ${death ?? ''}`.trim();
}

export type PersonChipType = Node<PersonData, 'personChip'>;
export type PersonPhotoType = Node<PersonData, 'personPhoto'>;
export type PersonPortraitType = Node<PersonData, 'personPortrait'>;

export const PersonChipNode = memo(function PersonChipNode({
  data,
  selected,
}: NodeProps<PersonChipType>) {
  return (
    <div
      className={cn(
        'flex items-center gap-2.5 rounded-full border bg-card px-3 py-1.5 pl-1.5 shadow-sm transition-all hover:border-primary/40 hover:shadow-md',
        selected
          ? 'border-primary ring-2 ring-primary/30'
          : 'border-border',
      )}
    >
      <Handle id="top" type="target" position={Position.Top} className="!bg-primary/60" />
      <Handle id="left" type="target" position={Position.Left} className="!bg-primary/60" />
      <Handle id="left-src" type="source" position={Position.Left} className="!bg-transparent !border-0" />
      <Handle id="right" type="source" position={Position.Right} className="!bg-primary/60" />
      <Handle id="right-tgt" type="target" position={Position.Right} className="!bg-transparent !border-0" />
      <Avatar className="size-7">
        {data.photo && <AvatarImage src={data.photo} alt={data.name} />}
        <AvatarFallback className="text-[10px]">{initials(data.name)}</AvatarFallback>
      </Avatar>
      <div className="flex min-w-0 flex-col leading-tight">
        <span className="truncate font-serif text-sm tracking-tight">
          {data.name}
        </span>
        {dates(data) && (
          <span className="truncate font-mono text-[10px] text-muted-foreground">
            {dates(data)}
          </span>
        )}
      </div>
      <Handle id="bottom" type="source" position={Position.Bottom} className="!bg-primary/60" />
    </div>
  );
});

function firstToken(name: string) {
  const token = name.split(' ').filter(Boolean)[0];
  return token ?? name;
}

export type FamilyJunctionType = Node<Record<string, unknown>, 'familyJunction'>;

export const FamilyJunctionNode = memo(function FamilyJunctionNode() {
  return (
    <div
      className="pointer-events-none relative"
      style={{ width: 1, height: 1 }}
    >
      <Handle id="left" type="target" position={Position.Left} className="!size-1 !border-0 !bg-transparent" />
      <Handle id="right" type="target" position={Position.Right} className="!size-1 !border-0 !bg-transparent" />
      <Handle id="top" type="target" position={Position.Top} className="!size-1 !border-0 !bg-transparent" />
      <Handle id="bottom" type="source" position={Position.Bottom} className="!size-1 !border-0 !bg-transparent" />
    </div>
  );
});

export const PersonPortraitNode = memo(function PersonPortraitNode({
  data,
  selected,
}: NodeProps<PersonPortraitType>) {
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="relative">
        <Handle id="top" type="target" position={Position.Top} className="!bg-primary/60" />
        <Handle id="left" type="target" position={Position.Left} className="!bg-primary/60" />
        <Handle id="left-src" type="source" position={Position.Left} className="!bg-transparent !border-0" />
        <Handle id="right" type="source" position={Position.Right} className="!bg-primary/60" />
        <Handle id="right-tgt" type="target" position={Position.Right} className="!bg-transparent !border-0" />
        <Handle id="bottom" type="source" position={Position.Bottom} className="!bg-primary/60" />
        <Avatar
          className={cn(
            'size-14 ring-2 transition-all hover:ring-primary/40',
            selected ? 'ring-primary' : 'ring-transparent',
          )}
        >
          {data.photo && <AvatarImage src={data.photo} alt={data.name} />}
          <AvatarFallback className="bg-muted font-serif text-base">
            {initials(data.name)}
          </AvatarFallback>
        </Avatar>
      </div>
      <span className="max-w-24 truncate text-center font-serif text-xs leading-tight tracking-tight">
        {firstToken(data.name)}
      </span>
    </div>
  );
});

export const PersonPhotoNode = memo(function PersonPhotoNode({
  data,
  selected,
}: NodeProps<PersonPhotoType>) {
  return (
    <div
      className={cn(
        'w-40 overflow-hidden rounded-xl border bg-card shadow-sm transition-all hover:border-primary/40 hover:shadow-md',
        selected
          ? 'border-primary ring-2 ring-primary/30'
          : 'border-border',
      )}
    >
      <Handle id="top" type="target" position={Position.Top} className="!bg-primary/60" />
      <Handle id="left" type="target" position={Position.Left} className="!bg-primary/60" />
      <Handle id="left-src" type="source" position={Position.Left} className="!bg-transparent !border-0" />
      <Handle id="right" type="source" position={Position.Right} className="!bg-primary/60" />
      <Handle id="right-tgt" type="target" position={Position.Right} className="!bg-transparent !border-0" />
      <div className="aspect-square w-full bg-muted">
        {data.photo ? (
          <img
            src={data.photo}
            alt={data.name}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center font-serif text-2xl text-muted-foreground">
            {initials(data.name)}
          </div>
        )}
      </div>
      <div className="px-3 py-2.5">
        <div className="truncate font-serif text-[15px] leading-tight tracking-tight">
          {data.name}
        </div>
        {dates(data) && (
          <div className="mt-0.5 truncate font-mono text-[10px] text-muted-foreground">
            {dates(data)}
          </div>
        )}
      </div>
      <Handle id="bottom" type="source" position={Position.Bottom} className="!bg-primary/60" />
    </div>
  );
});
