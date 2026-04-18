import { useMemo, useState } from 'react';
import { Check, ChevronsUpDown, Search } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface PersonLike {
  id: string;
  givenName: string | null;
  surname: string | null;
  birthDate?: string | null;
  deathDate?: string | null;
}

interface Props {
  people: PersonLike[];
  value: string | undefined;
  onChange: (id: string) => void;
  label?: string;
}

function fullName(p: PersonLike) {
  return [p.givenName, p.surname].filter(Boolean).join(' ') || 'Uten navn';
}

function dates(p: PersonLike) {
  if (!p.birthDate && !p.deathDate) return '';
  return `${p.birthDate ?? ''}${p.deathDate ? ` – ${p.deathDate}` : ''}`;
}

export function FocalPicker({ people, value, onChange, label = 'Utgangsperson' }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const selected = people.find((p) => p.id === value) ?? people[0];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return people.slice(0, 80);
    return people
      .filter((p) => {
        const name = fullName(p).toLowerCase();
        return name.includes(q) || (p.birthDate ?? '').includes(q);
      })
      .slice(0, 80);
  }, [people, query]);

  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="text-muted-foreground">{label}:</span>
      <DropdownMenu open={open} onOpenChange={setOpen}>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" className="h-7 gap-1 font-normal">
            <span className="max-w-[180px] truncate">
              {selected ? fullName(selected) : 'Velg...'}
            </span>
            <ChevronsUpDown className="size-3" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64 p-0">
          <div
            className="relative border-b"
            onKeyDown={(e) => e.stopPropagation()}
          >
            <Search className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Søk..."
              className="h-8 w-full bg-transparent pl-7 pr-2 text-sm outline-none"
            />
          </div>
          <div className="max-h-64 overflow-auto p-1">
            {filtered.length === 0 && (
              <div className="px-2 py-4 text-center text-xs text-muted-foreground">
                Ingen treff.
              </div>
            )}
            {filtered.map((p) => {
              const active = p.id === selected?.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onChange(p.id);
                    setOpen(false);
                    setQuery('');
                  }}
                  className={cn(
                    'flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm hover:bg-accent',
                    active && 'bg-accent',
                  )}
                >
                  <Check className={cn('size-3.5 shrink-0', active ? 'opacity-100' : 'opacity-0')} />
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate">{fullName(p)}</span>
                    {dates(p) && (
                      <span className="truncate font-mono text-[10px] text-muted-foreground">
                        {dates(p)}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
