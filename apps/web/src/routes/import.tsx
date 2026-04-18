import { useState } from 'react';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { treesQuery, useCreateTree } from '@/queries/trees';
import { uploadGedcom } from '@/lib/sync';

export const Route = createFileRoute('/import')({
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

      <label className="flex flex-col gap-1 text-sm">
        <span className="text-muted-foreground">Mål-tre</span>
        <select
          value={targetTreeId}
          onChange={(e) => setTargetTreeId(e.target.value)}
          className="rounded-md border bg-background px-3 py-2 text-sm"
        >
          <option value="">— Opprett nytt tre —</option>
          {trees.data?.map((t) => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
        </select>
      </label>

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
