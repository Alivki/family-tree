/**
 * Client-side save-and-sync protocol. See .claude/architecture-plan.md §4.
 *
 * Every mutation sends { expectedVersion, changes }. On 409, the caller gets
 * a `ConflictError` that carries the server's current entity and the fields
 * that clashed — use that to drive a conflict UI.
 */
import { api, apiBaseUrl } from './api';

export class ConflictError<T> extends Error {
  constructor(
    public readonly current: T,
    public readonly conflicts: string[],
  ) {
    super(`version conflict on fields: ${conflicts.join(', ')}`);
    this.name = 'ConflictError';
  }
}

export async function patchPerson(
  personId: string,
  args: { expectedVersion: number; changes: Record<string, string | number | boolean | null> },
) {
  const res = await api.api.people[':id'].$patch({
    param: { id: personId },
    json: args,
  });
  if (res.status === 409) {
    const body = (await res.json()) as {
      current: unknown;
      conflicts: string[];
    };
    throw new ConflictError(body.current, body.conflicts);
  }
  if (!res.ok) throw new Error(`PATCH /people/${personId} failed: ${res.status}`);
  return res.json();
}

/**
 * Streaming GEDCOM upload. Plain text body keeps the payload small and avoids
 * parsing multipart on the server; the API accepts raw text on
 * POST /api/trees/:id/gedcom/import.
 */
export async function uploadGedcom(treeId: string, text: string) {
  const res = await fetch(`${apiBaseUrl}/api/trees/${treeId}/gedcom/import`, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    credentials: 'include',
    body: text,
  });
  if (!res.ok) throw new Error(`GEDCOM import failed: ${res.status}`);
  return (await res.json()) as { ok: boolean; version: string };
}

export function gedcomExportUrl(treeId: string, format: 'v7-text' | 'v7-json' | 'v5.5.1-text') {
  return `${apiBaseUrl}/api/trees/${treeId}/gedcom/export?format=${format}`;
}
