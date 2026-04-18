import { useMemo, useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
  type SortingState,
} from '@tanstack/react-table';
import { peopleQuery } from '@/queries/trees';

export const Route = createFileRoute('/trees/$treeId/list')({
  component: ListView,
});

type Row = {
  id: string;
  givenName: string | null;
  surname: string | null;
  sex: string | null;
  birthDate: string | null;
  deathDate: string | null;
  birthPlace: string | null;
};

const col = createColumnHelper<Row>();
const columns = [
  col.accessor('surname', { header: 'Etternavn' }),
  col.accessor('givenName', { header: 'Fornavn' }),
  col.accessor('sex', { header: 'Kjønn' }),
  col.accessor('birthDate', { header: 'Født' }),
  col.accessor('deathDate', { header: 'Død' }),
  col.accessor('birthPlace', { header: 'Fødested' }),
];

function ListView() {
  const { treeId } = Route.useParams();
  const people = useQuery(peopleQuery(treeId));
  const [sorting, setSorting] = useState<SortingState>([{ id: 'surname', desc: false }]);
  const [filter, setFilter] = useState('');

  const rows = useMemo<Row[]>(() => (people.data ?? []) as Row[], [people.data]);

  const table = useReactTable({
    data: rows,
    columns,
    state: { sorting, globalFilter: filter },
    onSortingChange: setSorting,
    onGlobalFilterChange: setFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  });

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-3 p-6">
      <input
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        placeholder="Søk..."
        className="w-full max-w-sm rounded-md border bg-background px-3 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
      <div className="overflow-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((h) => (
                  <th
                    key={h.id}
                    className="cursor-pointer select-none px-3 py-2 font-medium"
                    onClick={h.column.getToggleSortingHandler()}
                  >
                    {flexRender(h.column.columnDef.header, h.getContext())}
                    {h.column.getIsSorted() === 'asc' ? ' ↑' : h.column.getIsSorted() === 'desc' ? ' ↓' : ''}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((r) => (
              <tr key={r.id} className="border-t hover:bg-muted/30">
                {r.getVisibleCells().map((c) => (
                  <td key={c.id} className="px-3 py-2">
                    {flexRender(c.column.columnDef.cell, c.getContext()) ?? '—'}
                  </td>
                ))}
              </tr>
            ))}
            {table.getRowModel().rows.length === 0 && (
              <tr>
                <td colSpan={columns.length} className="px-3 py-10 text-center text-muted-foreground">
                  Ingen personer.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
