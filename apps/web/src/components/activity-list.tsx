import { Link } from '@tanstack/react-router';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';

export interface ActivityEntry {
  id: string;
  treeId: string;
  treeName: string | null;
  entityKind: string;
  targetName: string | null;
  changedFields: string[];
  at: string | Date;
  actorName: string | null;
  actorEmail: string | null;
}

function actorLabel(a: ActivityEntry, selfUserEmail?: string) {
  if (a.actorEmail && selfUserEmail && a.actorEmail === selfUserEmail) return 'Du';
  return a.actorName ?? 'Noen';
}

function actorInitials(a: ActivityEntry) {
  const name = a.actorName ?? a.actorEmail ?? '?';
  return name
    .split(/[\s@]/)
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase() || '?';
}

function verbFor(a: ActivityEntry) {
  if (a.changedFields.includes('__created__')) {
    if (a.entityKind === 'tree') return 'opprettet';
    if (a.entityKind === 'person') return 'la til';
  }
  return 'redigerte';
}

function targetLabel(a: ActivityEntry) {
  if (a.entityKind === 'tree') return `${a.treeName ?? 'et tre'}-treet`;
  return a.targetName ?? 'noe';
}

function timeAgo(at: string | Date) {
  const d = typeof at === 'string' ? new Date(at) : at;
  const diff = Date.now() - d.getTime();
  const sec = Math.floor(diff / 1000);
  if (sec < 60) return 'nå';
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}t`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day}d`;
  const week = Math.floor(day / 7);
  if (week < 5) return `${week}u`;
  const month = Math.floor(day / 30);
  if (month < 12) return `${month}mnd`;
  return `${Math.floor(day / 365)}å`;
}

export function ActivityList({
  entries,
  selfEmail,
  compact = false,
}: {
  entries: ActivityEntry[];
  selfEmail?: string;
  compact?: boolean;
}) {
  if (entries.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Ingen aktivitet ennå.
      </p>
    );
  }
  return (
    <ul className={compact ? 'divide-y' : 'divide-y rounded-lg border bg-card'}>
      {entries.map((a) => (
        <li key={a.id} className="flex items-start gap-3 px-3 py-2.5 text-sm">
          <Avatar className="size-7 shrink-0">
            <AvatarFallback className="bg-primary/15 text-[10px] text-primary">
              {actorInitials(a)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1 leading-tight">
            <div className="truncate">
              <span className="font-medium">{actorLabel(a, selfEmail)}</span>
              <span className="text-muted-foreground"> {verbFor(a)} </span>
              <Link
                to="/trees/$treeId/canvas"
                params={{ treeId: a.treeId }}
                className="hover:underline"
              >
                {targetLabel(a)}
              </Link>
            </div>
            {!compact && a.treeName && a.entityKind !== 'tree' && (
              <div className="truncate text-xs text-muted-foreground">
                i {a.treeName}
              </div>
            )}
          </div>
          <span className="shrink-0 pt-0.5 font-mono text-[10px] text-muted-foreground">
            {timeAgo(a.at)}
          </span>
        </li>
      ))}
    </ul>
  );
}
