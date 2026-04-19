import { useMemo, useState } from 'react';
import { Check, ChevronsUpDown } from 'lucide-react';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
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
    if (!q) return people;
    return people.filter((p) => {
      const name = fullName(p).toLowerCase();
      return name.includes(q) || (p.birthDate ?? '').includes(q);
    });
  }, [people, query]);

  // If exactly one person matches, pressing Enter on the input selects them.
  function onInputKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' && filtered.length === 1) {
      e.preventDefault();
      const only = filtered[0]!;
      onChange(only.id);
      setOpen(false);
      setQuery('');
    }
  }

  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="text-muted-foreground">{label}:</span>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            role="combobox"
            aria-expanded={open}
            className="h-7 gap-1 font-normal"
          >
            <span className="max-w-[180px] truncate">
              {selected ? fullName(selected) : 'Velg...'}
            </span>
            <ChevronsUpDown className="size-3 opacity-60" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-72 p-0">
          <Command shouldFilter={false}>
            <CommandInput
              placeholder="Søk navn eller årstall..."
              value={query}
              onValueChange={setQuery}
              onKeyDown={onInputKeyDown}
            />
            <CommandList>
              <CommandEmpty>Ingen treff.</CommandEmpty>
              <CommandGroup>
                {filtered.slice(0, 200).map((p) => {
                  const active = p.id === selected?.id;
                  return (
                    <CommandItem
                      key={p.id}
                      value={`${fullName(p)} ${p.birthDate ?? ''} ${p.id}`}
                      onSelect={() => {
                        onChange(p.id);
                        setOpen(false);
                        setQuery('');
                      }}
                    >
                      <Check
                        className={cn('size-3.5 shrink-0', active ? 'opacity-100' : 'opacity-0')}
                      />
                      <div className="flex min-w-0 flex-col">
                        <span className="truncate">{fullName(p)}</span>
                        {dates(p) && (
                          <span className="truncate font-mono text-[10px] text-muted-foreground">
                            {dates(p)}
                          </span>
                        )}
                      </div>
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}
