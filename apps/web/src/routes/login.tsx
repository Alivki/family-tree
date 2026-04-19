import { useState } from 'react';
import { createFileRoute, Link, redirect, useNavigate, useSearch } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { Lock, Mail } from 'lucide-react';
import { z } from 'zod';
import { useAppForm } from '@/components/form';
import { signIn } from '@/lib/auth';
import { meQuery } from '@/queries/me';

const searchSchema = z.object({
  redirect: z.string().optional(),
});

const loginSchema = z.object({
  email: z.string().min(1, 'Skriv inn e-post').email('Ugyldig e-post'),
  password: z.string().min(1, 'Skriv inn passord'),
});

export const Route = createFileRoute('/login')({
  validateSearch: searchSchema,
  beforeLoad: async ({ context: { queryClient }, search }) => {
    const me = await queryClient.fetchQuery(meQuery);
    if (me) throw redirect({ to: search.redirect ?? '/' });
  },
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const search = useSearch({ from: '/login' });
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const form = useAppForm({
    defaultValues: { email: '', password: '' },
    validators: { onSubmit: loginSchema },
    onSubmit: async ({ value }) => {
      setError(null);
      const result = await signIn.email({
        email: value.email,
        password: value.password,
      });
      if (result.error) {
        setError(result.error.message ?? 'Kunne ikke logge inn');
        return;
      }
      await qc.invalidateQueries({ queryKey: meQuery.queryKey });
      await qc.invalidateQueries({ queryKey: ['trees'] });
      navigate({ to: search.redirect ?? '/' });
    },
  });

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-sm flex-col justify-center gap-6 px-6 py-10">
      <header>
        <h1 className="font-serif text-3xl tracking-tight">Logg inn</h1>
        <p className="text-sm text-muted-foreground">
          Fortsett til Family Tree.
        </p>
      </header>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          form.handleSubmit();
        }}
        className="flex flex-col gap-4"
        noValidate
      >
        <form.AppField name="email">
          {(field) => (
            <field.TextField
              label="E-post"
              type="email"
              placeholder="navn@eksempel.no"
              autoComplete="email"
              startAdornment={<Mail />}
            />
          )}
        </form.AppField>

        <form.AppField name="password">
          {(field) => (
            <field.PasswordField
              label="Passord"
              autoComplete="current-password"
              startAdornment={<Lock />}
            />
          )}
        </form.AppField>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <form.AppForm>
          <form.SubmitButton pendingLabel="Logger inn...">
            Logg inn
          </form.SubmitButton>
        </form.AppForm>
      </form>

      <p className="text-sm text-muted-foreground">
        Ny her?{' '}
        <Link to="/signup" className="text-primary hover:underline">
          Opprett konto
        </Link>
      </p>
    </div>
  );
}
