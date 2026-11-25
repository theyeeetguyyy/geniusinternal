# Architecture

```
 Phone / laptop browser (PWA)
   │  React 19 client components, TanStack Query cache
   │  supabase-js (publishable key + user session cookie)
   ▼
 Supabase ── Postgres 17 ── RLS on every table, has_perm() per row
   │          ├─ triggers: phone normalising, timeline, follow-up dates, audit log, numbering
   │          └─ RPCs: log_call, convert_quote_to_project, receive_purchase, team_performance …
   ├─ Auth (email + password, signups off, admins create people)
   ├─ Storage (media: public images · files: private documents, PDFs, renders)
   └─ Realtime (notifications)

 Vercel (Next.js 16)
   ├─ proxy.ts: refresh session cookie, send signed-out people to /login
   ├─ Server Actions: sign in (email or employee ID), first-run setup, employee admin (secret key)
   ├─ Route Handlers: quote PDF (headless Chromium), public quote link view tracking
   └─ Static app shell: every page is prerendered; data loads in the browser
```

## Why this shape
- **Rules in the database.** Permissions are enforced by Postgres RLS, so a bug in the UI cannot leak data, and the browser can query Supabase directly (fast, no API layer to maintain).
- **Static shell + client data.** Pages prerender at build time and navigate instantly; TanStack Query caches lists between pages. With Next 16 Cache Components on, server components never read cookies outside `<Suspense>`.
- **Secret key only on the server**, and only after an explicit permission check.
- **Atomic business steps as SQL functions** (one round trip, one transaction).

## Auth
- Supabase Auth, email + password. Public signups are disabled in the project config; employees are created by people with `team.manage` through a Server Action using the secret key.
- The first account ever created becomes **Owner** (trigger `handle_new_user`), via `/setup`, which refuses once any account exists.
- Sign in with email or employee ID (`GS-002`): the server looks up the email for the ID.
- Deactivating a person (`profiles.active = false`) cuts access immediately: every policy checks `is_active()`.
- `proxy.ts` verifies the session JWT locally (`getClaims`, asymmetric keys) on every navigation.

## Permissions model
- `permissions` (catalogue, seeded), `roles` (editable), `role_permissions` (ticks).
- `has_perm('quotes.view_all')` = the caller's role has that key, or the role is the owner role.
- Default visibility is **own records** (assigned or created). `*.view_all` widens it.
- Guards in triggers stop privilege escalation: only team admins change roles/active/targets; only owners grant the owner role; the last owner cannot be removed; only lead assigners reassign.
- Client UI hides what the role cannot do (`useAccess().can('x')`), but the database is the real gate.

## Data flow examples
- **Log a call:** client → `rpc('log_call')` → inserts activity, updates lead counters, completes due call follow-ups, creates the next follow-up, optionally moves the stage → triggers write the timeline and notifications.
- **Send a quote:** status `sent` → trigger timestamps it, writes the timeline, moves an open lead to "Quotation sent".
- **Customer opens quote link:** `/q/<token>` (server, secret key) → `record_quote_view` → owner notified (max every 30 min) → realtime toast.

## Quote engine and PDF
- `src/lib/quote/`: `defaults.ts` (template data), `calc.ts` (all figures: generation, GST split, subsidy, savings, payback, IRR, EMI), `charts.ts` / `drawings.ts` (SVG), `scene3d.ts` (Three.js model rendered to images in the browser), page components (A4, mm units).
- The same React document renders in the editor preview, at `/q/<token>` and at `/print/quotes/<id>`.
- PDF: `/api/quotes/<id>/pdf` checks the session and permission, signs a 5-minute token, opens `/print/quotes/<id>?token=…` in headless Chromium (`@sparticuz/chromium` on Vercel, local Chrome in dev) and returns `page.pdf()`.

## Folders
```
src/app/(auth)        login, setup, server actions
src/app/(app)         the signed-in app (layout = AppShell)
src/app/print, src/app/q   print view and customer link (no app chrome)
src/app/api           route handlers
src/components/ui     shadcn components (generated, edit with care)
src/components/shell  sidebar, topbar, command menu, notifications
src/components/<area> feature components (leads, quotes, inventory …)
src/lib/supabase      clients + generated database types
src/lib/queries       TanStack Query hooks per area
src/lib/quote         quote engine
supabase/migrations   SQL, applied in order, each in a transaction
supabase/tests        rolled-back SQL tests (RLS + rules)
scripts               sql.mjs (run SQL), helpers
docs                  these documents
```

## Free-tier limits to watch
- **Supabase free:** 500 MB database, 1 GB storage, 5 GB egress, no automatic backups, project pauses after 7 days without traffic (daily use prevents it). Mitigation: weekly backup (see RUNBOOK), images compressed before upload, PDFs generated on demand rather than stored.
- **Vercel Hobby:** Vercel's terms limit Hobby to personal, non-commercial use. A company tool should move to **Pro** when the team relies on it. The PDF route sets `maxDuration = 60`; check current function limits at vercel.com/docs/limits if PDFs get slow.
