/**
 * Better Auth configuration. Uses the shared Postgres via the Drizzle
 * adapter, so user/session/account/verification live next to tree data
 * and we can rely on real foreign keys.
 */
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import type { Context } from 'hono';
import { db } from '@repo/db';
import {
  account,
  session,
  user,
  verification,
} from '@repo/db/schema';

const baseURL = process.env.BETTER_AUTH_URL ?? 'http://localhost:3001';
const secret = process.env.BETTER_AUTH_SECRET ?? 'dev-only-secret-change-me';
const trustedOrigins = (process.env.TRUSTED_ORIGINS ?? 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema: { user, session, account, verification },
  }),
  baseURL,
  secret,
  trustedOrigins,
  emailAndPassword: { enabled: true, autoSignIn: true },
  socialProviders: process.env.GOOGLE_CLIENT_ID
    ? {
        google: {
          clientId: process.env.GOOGLE_CLIENT_ID,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? '',
        },
      }
    : undefined,
});

export type AuthSession = NonNullable<
  Awaited<ReturnType<typeof auth.api.getSession>>
>;

/**
 * Resolve the session for the current request or throw 401.
 * Every route handler that reads/writes data must call this first.
 */
export async function requireSession(c: Context): Promise<{
  userId: string;
  session: AuthSession;
}> {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) {
    const err = new AuthRequiredError();
    throw err;
  }
  return { userId: session.user.id, session };
}

export class AuthRequiredError extends Error {
  constructor() {
    super('authentication required');
    this.name = 'AuthRequiredError';
  }
}
