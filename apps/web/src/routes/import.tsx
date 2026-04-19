import { useState } from 'react';
import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { meQuery } from '@/queries/me';
import { treesQuery, useCreateTree } from '@/queries/trees';
import { uploadGedcom } from '@/lib/sync';

const NEW_TREE = '__new__';

export const Route = createFileRoute('/import')({
  beforeLoad: async ({ context: { queryClient } }) => {
    const me = await queryClient.fetchQuery(meQuery);
    if (!me) throw redirect({ to: '/login', search: { redirect: '/import' } });
  },
  component: ImportPage,
});

function ImportPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const trees = useQuery(treesQuery);
  const createTree = useCreateTree();
  const [targetTreeId, setTargetTreeId] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const upload = useMutation({
    mutationFn: async (file: File) => {
      setError(null);
      const text = await file.text();
      let treeId = targetTreeId;
      if (!treeId) {
        const created = await createTree.mutateAsync({
          name: file.name.replace(/\.(ged|gedcom)$/i, '') || 'Importert tre',
        });
        treeId = created.id;
      }
      await uploadGedcom(treeId, text);
      qc.invalidateQueries({ queryKey: ['tree', treeId] });
      return treeId;
    },
    onSuccess: (treeId) => {
      navigate({ to: '/trees/$treeId/canvas', params: { treeId } });
    },
    onError: (err) => setError(err instanceof Error ? err.message : 'Ukjent feil'),
  });

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-8 py-10">
      <header>
        <h1 className="font-serif text-3xl tracking-tight">Importer GEDCOM</h1>
        <p className="text-sm text-muted-foreground">
          Last opp en .ged-fil. Versjon 5.5, 5.5.1 og 7.0 støttes.
        </p>
      </header>

      <div className="flex flex-col gap-1.5 text-sm">
        <Label htmlFor="import-target-tree" className="text-muted-foreground">
          Mål-tre
        </Label>
        <Select
          value={targetTreeId === '' ? NEW_TREE : targetTreeId}
          onValueChange={(v) => setTargetTreeId(v === NEW_TREE ? '' : v)}
        >
          <SelectTrigger id="import-target-tree">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NEW_TREE}>— Opprett nytt tre —</SelectItem>
            {trees.data?.map((t) => (
              <SelectItem key={t.id} value={t.id}>
                {t.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <label className="flex h-48 cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border bg-card text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground">
        <Upload className="size-6" />
        <span className="text-sm">
          {upload.isPending ? 'Laster opp...' : 'Klikk eller dra inn en GEDCOM-fil'}
        </span>
        <input
          type="file"
          accept=".ged,.gedcom"
          className="hidden"
          disabled={upload.isPending}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) upload.mutate(file);
          }}
        />
      </label>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="flex gap-2">
        <Button variant="outline" onClick={() => navigate({ to: '/trees' })}>
          Avbryt
        </Button>
      </div>
    </div>
  );
}
