# Decision log

Short records of choices that shape the system. Newest at the bottom. Format: context → decision → consequences.

### D1 · One Next.js app on Vercel, Supabase for data (2026-11-25)
Owner asked for Vercel + Supabase free tier, no local server or .bat launcher. → Single Next.js 16 app (UI + server actions + route handlers) deployed on Vercel; Supabase Postgres/Auth/Storage/Realtime. → Zero servers to run. Hobby plan terms are non-commercial: plan to move to Pro when live.

### D2 · Production-only database (2026-11-25)
Owner does not want separate local/staging environments. → Migrations go straight to the one project. Every migration is wrapped in `begin/commit` (the Supabase CLI applies statements without a transaction; a failed file once left half a schema). New migrations are dry-run in a rolled-back transaction first, and `supabase/tests/*.sql` run in rolled-back transactions. → Safe enough pre-launch; add a staging project (2nd free project) if the team grows.

### D3 · Authorization in Postgres RLS with editable roles (2026-11-25)
Owner wants role-based access customisable from the site. → `permissions` catalogue + editable `roles` + `role_permissions`; `has_perm()` used inside RLS policies; owner role implicit all; guard triggers prevent escalation. → UI can query the database directly and stay fast; one source of truth for access.

### D4 · Static app shell, data in the client (2026-11-25)
Next 16 Cache Components make cookie reads in server components require Suspense and opt routes out of the static shell. → Signed-in pages are client components fed by TanStack Query + supabase-js; server code only for secret-key work. → Instant navigations, simple mental model; SEO irrelevant (internal tool).

### D5 · Employees sign in with email or employee ID, no public signup (2026-11-25)
Callers may not use email much. → Admin creates accounts (email can be a work or personal address); login accepts `GS-xxx`. First account = owner via `/setup`.

### D6 · Calls from employees' own phones (2026-11-25)
Owner choice. → `tel:` links + a post-call sheet that logs outcome, notes and the next follow-up via `log_call`. Call duration is estimated from leaving and returning to the app (editable). Cloud telephony (Exotel etc.) can be added later through a webhook into `activities`.

### D7 · Quote redesign: navy + sun gold, 8–10 pages (2026-11-25)
Old studio design felt heavy (20 pages, cream/gold) and the old blue quote looked amateur; references (Indore Sunlight, SolarSquare) are bold, image-led and short. → New React A4 document: deep navy with sun gold accents, real project photos + code-generated visuals (3D model of the client's plant, roof layout, charts), 8 core pages + optional pages. Theme tokens allow other palettes later.

### D8 · PDF by headless Chromium on Vercel (2026-11-25)
Pixel-perfect output equal to the on-screen preview is required. → `/api/quotes/<id>/pdf` launches `@sparticuz/chromium` + `puppeteer-core`, prints the `/print` route with a short-lived HMAC token. Browser "Print → Save as PDF" stays as a fallback.

### D9 · Cost prices in a separate table (2026-11-25)
RLS cannot hide single columns. → `product_costs` (cost, last purchase price) is readable only with `inventory.view_costs`; selling prices stay on `products` for everyone who makes quotes.

### D10 · Append-only stock ledger (2026-11-25)
→ `stock_movements` has no update/delete for app users; corrections are new adjustment rows; stock = sum of the ledger (`stock_levels`, `product_stock` views). → Full history, no silent edits.

### D11 · Supervisors do not take calls (2026-11-25)
The owner and managers allot and review work; they do not call. → `profiles.takes_calls` (default off for supervisor roles). Call queue, call targets and "first call" notes apply only to callers; new leads go to the least busy caller; supervisors get the Allot work page. → Reports stop showing the owner as a failing caller.

### D12 · Customer link is a phone page, not the A4 document (2026-11-25)
Almost every customer opens the link on a phone. → `/q/<token>` is a scrolling page built for 390 px wide screens with a live, touch-rotatable 3D model; the A4 document stays for PDF and print. Numbers come from the same `compute()`.

### D13 · Edits are safe by default (2026-11-25)
"Everything editable" must not mean "easy to break". → Destructive actions use `confirm()`; frequent ones (stage moves, done, snooze, approve) show an Undo toast instead of asking; RLS no-ops are detected (`.select()` after update/delete) and reported; edits and deletes of money and timeline rows land in `audit_log`.

### D14 · Proposal visuals from our own photos, positioned in code (2026-11-25)
The reference quotes win trust with real structure close-ups. → `src/lib/quote/structure.ts` lists zoom points for known photos; the Structure page and the customer page draw numbered points and magnified circles from the same photo, worded from the quote's structure details. Photos without points show without circles; low structures show the side-view drawing instead of a tall-structure photo.

