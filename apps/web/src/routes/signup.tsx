import { useState } from 'react';
import { createFileRoute, Link, redirect, useNavigate } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { Lock, Mail, User } from 'lucide-react';
import { z } from 'zod';
import { useAppForm } from '@/components/form';
import { signUp } from '@/lib/auth';
import { meQuery } from '@/queries/me';

const signupSchema = z.object({
  name: z.string().min(1, 'Skriv inn navn').max(120),
  email: z.string().min(1, 'Skriv inn e-post').email('Ugyldig e-post'),
  password: z
    .string()
    .min(8, 'Passordet må være minst 8 tegn')
    .max(200),
});

export const Route = createFileRoute('/signup')({
  beforeLoad: async ({ context: { queryClient } }) => {
    const me = await queryClient.fetchQuery(meQuery);
    if (me) throw redirect({ to: '/' });
  },
  component: SignupPage,
});

function SignupPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const form = useAppForm({
    defaultValues: { name: '', email: '', password: '' },
    validators: { onSubmit: signupSchema },
    onSubmit: async ({ value }) => {
      setError(null);
      const result = await signUp.email({
        name: value.name,
        email: value.email,
        password: value.password,
      });
      if (result.error) {
        setError(result.error.message ?? 'Kunne ikke opprette konto');
        return;
      }
      await qc.invalidateQueries({ queryKey: meQuery.queryKey });
      await qc.invalidateQueries({ queryKey: ['trees'] });
      navigate({ to: '/' });
    },
  });

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-sm flex-col justify-center gap-6 px-6 py-10">
      <header>
        <h1 className="font-serif text-3xl tracking-tight">Opprett konto</h1>
        <p className="text-sm text-muted-foreground">
          Kom i gang med ditt første slektstre.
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
        <form.AppField name="name">
          {(field) => (
            <field.TextField
              label="Navn"
              autoComplete="name"
              placeholder="Ola Nordmann"
              startAdornment={<User />}
            />
          )}
        </form.AppField>

        <form.AppField name="email">
          {(field) => (
            <field.TextField
              label="E-post"
              type="email"
              autoComplete="email"
              placeholder="navn@eksempel.no"
              startAdornment={<Mail />}
            />
          )}
        </form.AppField>

        <form.AppField name="password">
          {(field) => (
            <field.PasswordField
              label="Passord"
              autoComplete="new-password"
              placeholder="Minst 8 tegn"
              startAdornment={<Lock />}
            />
          )}
        </form.AppField>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <form.AppForm>
          <form.SubmitButton pendingLabel="Oppretter...">
            Opprett konto
          </form.SubmitButton>
        </form.AppForm>
      </form>

      <p className="text-sm text-muted-foreground">
        Har du konto?{' '}
        <Link to="/login" className="text-primary hover:underline">
          Logg inn
        </Link>
      </p>
    </div>
  );
}
