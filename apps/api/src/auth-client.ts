/**
 * Re-exports for the frontend to share Better Auth types without importing
 * server code. Keep this file tiny — it's imported by @repo/web.
 */
export type AuthConfig = {
  baseURL: string;
};
