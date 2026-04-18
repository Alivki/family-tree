import { hc } from 'hono/client';
import type { AppType } from '@repo/api';

const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3001';

// `credentials: 'include'` is required so the Better Auth session cookie
// rides along on every fetch. Trusted origins on the server handle CORS.
export const api = hc<AppType>(baseUrl, {
  fetch: (input: string | URL | Request, init?: RequestInit) =>
    fetch(input, { ...init, credentials: 'include' }),
});

export const apiBaseUrl = baseUrl;
