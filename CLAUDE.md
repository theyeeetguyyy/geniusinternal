@AGENTS.md

# Genius OS: instructions for AI coding sessions

Internal ERP/CRM for **Genius Solar Services** (rooftop solar EPC, Indore, MP). Next.js 16 on Vercel + Supabase (Postgres, Auth, Storage, Realtime). Owner: the proprietor. Users: owner/CEO, managers, sales callers (on phones), operations, accounts.

## Start of every session (in this order)
1. Read `docs/STATE.md`: what is done, what is in progress, known issues, next steps.
2. Skim `docs/ROADMAP.md` for the phase you are in, and `docs/DECISIONS.md` before changing architecture.
3. Business context (prices, subsidy, company facts) lives in `../mainsite/src/content/site.ts` and `../mainsite/src/lib/solar.ts`. That is a **separate repo** (the public website); read it, never edit it from here. Reference quotations from competitors and the old Genius quote are in `../quot doc/`. The old local quote studio was removed (zip in `../_archive/`).

## End of every session
- Update `docs/STATE.md` (done / next / issues) and tick `docs/ROADMAP.md`.
- Add a line to `CHANGELOG.md`. New architectural choices go in `docs/DECISIONS.md`.
- Commit with Conventional Commits (`feat(leads): …`, `fix(quotes): …`, `docs: …`, `db: …`).

## Commands
| What | Command |
|---|---|
| Dev server | `npm run dev` (http://localhost:3000) |
| Typecheck / lint / unit tests | `npm run typecheck` · `npm run lint` · `npm test` |
| Production build | `npm run build` |
| Apply migrations to the database | `npm run db:push` |
| Regenerate DB types | `npm run db:types` |
| RLS / business-rule tests (rolled back, safe on prod) | `npm run db:test` |
| Run SQL | `node scripts/sql.mjs "select 1"` or `node scripts/sql.mjs -f file.sql` |
| Deploy | push to `main` (Vercel builds it). Manual: `npx vercel deploy --prod` |

## There is ONE database: production
No local or staging DB (owner's decision). So:
- Every migration file is wrapped in `begin; … commit;` (the CLI does not do it). A failing migration must leave nothing behind.
- Before `db:push`, dry-run new migrations in a rolled-back transaction (see `docs/RUNBOOK.md#dry-run`).
- After schema changes: `npm run db:test`, then `npm run db:types`.
- Never `drop`/`truncate` user data without the owner saying so in this session.
- Never edit an applied migration. Add a new one.

## Architecture rules
- **Security lives in Postgres.** Every table has RLS. Permissions are keys like `leads.view_all`, checked with `public.has_perm('key')` in policies; roles are editable in the app (Team → Roles). Owner role = everything.
- Browser talks to Supabase directly (RLS protects data). Server code (Server Actions / Route Handlers) only for: secret-key work (creating employees, password resets, public quote links, PDFs) and AI.
- `src/lib/supabase/admin.ts` (secret key) bypasses RLS: check the caller's permission first, every time.
- Multi-step writes that must be atomic are Postgres functions (`log_call`, `convert_quote_to_project`, `receive_purchase`, …).
- Money: `numeric(14,2)` in DB, rupees in UI via `src/lib/format.ts` (`inr`, `inrShort`). Dates are IST (`Asia/Kolkata`): use helpers in `format.ts` and `public.ist_date()` in SQL.
- Phones are stored as `+91XXXXXXXXXX` (DB trigger normalises). One lead per phone number.
- Data fetching in the client uses TanStack Query hooks in `src/lib/queries/*`. Invalidate the right keys after mutations.
- UI: shadcn/ui (Radix) + Tailwind 4 tokens in `src/app/globals.css`. Navy + sun gold brand; gold is the single accent per view. Mobile-first for anything callers use.
- Copy: short, plain English a non-technical owner understands. No jargon in reports. No em dashes in customer-facing quote text.

## Quotes
The quote engine (`src/lib/quote/*`) is pure TypeScript: `compute(data)` gives every number; React page components render A4 pages; the same render is used for the editor preview, the customer link `/q/<token>` and the PDF (`/print/quotes/<id>` printed by headless Chromium in `/api/quotes/<id>/pdf`). Design rules: `docs/QUOTE_DESIGN.md`.

## Definition of done
Typecheck + lint + build pass, RLS tests pass (if DB touched), it works on a phone-sized screen, empty/loading/error states exist, docs updated.
