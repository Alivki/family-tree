import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/innstillinger')({
  component: SettingsPage,
});

function SettingsPage() {
  return (
    <div className="flex w-full flex-col gap-6 px-8 py-10">
      <header>
        <h1 className="font-serif text-3xl tracking-tight">Innstillinger</h1>
        <p className="text-sm text-muted-foreground">Preferanser for arbeidsrommet.</p>
      </header>
      <section className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">
        Ingenting her ennå.
      </section>
    </div>
  );
}
