# Family Tree

A private, collaborative family-tree app — build out ancestry, attach photos and notes, and explore the results as pedigree, descendants, fan, and free-form canvas views.

## Stack

- **Runtime / tooling:** Bun, Turborepo, TypeScript
- **Web:** Vite, React 19, TanStack Router (file-based), TanStack Query, @xyflow/react, Radix UI, Tailwind
- **API:** Hono on Bun, end-to-end typed via `hc<AppType>`
- **Data:** Postgres 16, Drizzle ORM (postgres-js driver)
- **Auth / media (planned):** Better Auth, S3/R2 + CloudFront signed uploads
- **Import/export (planned):** GEDCOM 5.5, 5.5.1, and 7.0

See `.claude/architecture-plan.md` for the canonical v1 plan.

## Layout

```
apps/
  web/    Vite + React frontend (Norwegian-language routes)
  api/    Hono API, Zod-validated routes, exports AppType
packages/
  db/     Drizzle schema, migrations, query helpers
  tsconfig/  Shared TS configs
```

## Getting started

Prereqs: Bun ≥ 1.2, Docker (for local Postgres).

```bash
bun install
bun run db:up         # start Postgres on :5432
bun run db:migrate    # apply migrations
bun run dev           # api on :3001, web on Vite default
```

Copy `.env.example` to `.env` (or create one) with:

```
DATABASE_URL=postgres://postgres:postgres@localhost:5432/family_tree
PORT=3001
VITE_API_URL=http://localhost:3001
```

## Commands

Run from the repo root:

| Command | What it does |
| --- | --- |
| `bun run dev` | Run all apps in parallel |
| `bun run build` | Build all workspaces |
| `bun run typecheck` | Typecheck everything |
| `bun run lint` | Lint everything |
| `bun run db:up` / `db:down` | Start/stop local Postgres |
| `bun run db:generate` | Generate Drizzle migration SQL from schema |
| `bun run db:migrate` | Apply pending migrations |
| `bun run db:studio` | Open Drizzle Studio |

Single-workspace commands use Bun's filter, e.g. `bun --filter @repo/web typecheck`.

## Type flow

Frontend calls are fully typed by importing the Hono app type:

```ts
// apps/api/src/app.ts
export type AppType = typeof app

// apps/web/src/lib/api.ts
const api = hc<AppType>(baseUrl)

// apps/web/src/queries/*.ts
api.entries.$get()
```

Adding a route in `apps/api` updates the matching call on the web side automatically.

## Conventions

- User-facing route filenames are Norwegian (`aktivitet.tsx`, `innstillinger.tsx`).
- Zod schemas live in `apps/api/src/schemas.ts` and are imported on the web side from `@repo/api/schemas`.
- Once the real schema lands, all DB access goes through helpers in `packages/db/src/queries/*.ts` that take a `userId` and join through `tree_member` (no Postgres RLS).
