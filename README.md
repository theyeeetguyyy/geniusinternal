# Genius OS

Internal workspace of **Genius Solar Services**, Indore: leads and calling, follow-ups, daily reports, quotations (proposal PDFs), inventory, projects, accounts and team performance. One app, on phones and laptops.

**Stack:** Next.js 16 (App Router, React 19, Turbopack) · TypeScript · Tailwind CSS 4 · shadcn/ui · TanStack Query · Supabase (Postgres + RLS, Auth, Storage, Realtime) · Vercel · headless Chromium for PDFs.

## Run it

```bash
npm install
cp .env.example .env.local   # fill the values (see below)
npm run dev                  # http://localhost:3000
```

First visit on an empty database: open `/setup` to create the owner account. The owner then adds employees in **Team**.

## Environment variables

| Name | Where it comes from | Used by |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API | browser + server |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase → API Keys → publishable | browser + server |
| `SUPABASE_SECRET_KEY` | Supabase → API Keys → secret | server only (employee accounts, PDFs, public quote links) |
| `PDF_SIGNING_SECRET` | any long random string | signs short-lived PDF render links |
| `GEMINI_API_KEY` | aistudio.google.com | AI assistant (optional) |
| `SUPABASE_DB_URL`, `SUPABASE_PROJECT_REF`, `SUPABASE_ACCESS_TOKEN` | Supabase dashboard | CLI scripts only, never in Vercel |

## Scripts

| Command | Does |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm run typecheck` · `lint` · `test` | checks |
| `npm run db:push` | apply new migrations in `supabase/migrations` to the database |
| `npm run db:test` | RLS + business rule tests (one transaction, rolled back) |
| `npm run db:types` | regenerate `src/lib/supabase/database.types.ts` |

## Docs

- `docs/STATE.md`: current status and next steps (start here)
- `docs/VISION.md`: what the product does and for whom
- `docs/ARCHITECTURE.md`: how it is built
- `docs/DATA_MODEL.md`: tables, permissions, roles
- `docs/QUOTE_DESIGN.md`: the proposal document design system
- `docs/ROADMAP.md`: phases and progress
- `docs/DECISIONS.md`: architecture decision log
- `docs/RUNBOOK.md`: deploys, migrations, backups, keys, people
- `CONTRIBUTING.md`: branches, commits, pull requests
