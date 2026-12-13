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


### D15 · Inventory is purchases and sales, not purchase orders (2026-11-27)
The owner fills the godown from supplier bills and sends material out per project or customer; nothing is sold item by item and orders to suppliers were never used. → Two documents in one table (`stock_docs` kind `purchase` / `sale`, lines in `stock_doc_lines`). `save_stock_doc()` posts the difference between the document and what the ledger already holds for it (product × godown × project), `delete_stock_doc()` posts the reversal, so documents stay fully editable while `stock_movements` stays append-only (D10). Purchase rates are readable only with Purchases or See cost prices; sale lines carry no prices. Items lose selling price / MRP in the UI; the cost price (before GST) is what the owner sets or what a purchase updates when "use these rates as the cost price" is on. Codes are numbered automatically. Purchase orders were dropped (empty tables, guarded in the migration).

### D16 · Proposal: 8 bold pages by default (2026-11-27)
The owner found the 11-page proposal too long, not bold enough and unbalanced. → Every inner page opens with a coloured title band (navy / white / blue by design); default pages are Cover, Why Genius Solar, Your system (with components), Structure, Price, Savings, Process and warranty, Order and contact; Our work, Site, Drawings, Bill of materials, Compare and Thank you are optional. Layouts grow a chosen block to fill the page instead of leaving gaps. Text that does not apply is not printed (no ₹0 when the price is missing, low structures get a drawing and no "elevated" claims, brand names come from the chosen panel and inverter through tokens).

### D17 · Templates are edited like quotes and carry a price list (2026-11-27)
Making quotes was slow and templates could only be saved from a quote. → A template opens in the same editor as a quote (sample customer, no number) at `/quotes/templates/<id>`; its price list (kW → price with GST) fills the price of new quotes for their size, interpolating between sizes. New quotes start from a template or from a copy of an old quote. Templates keep the customer type (home / society / business) but no customer details. The quote and template editors are full-screen routes without the app top bar.

### D18 · Click the proposal to edit it (2026-11-28)
The owner wants to click anywhere on the quote preview and land on the field that changes it. → Proposal blocks carry `data-edit="<where>:<field path>"` (`<where>` = a form card `customer` / `system` / `price`, an optional section id, or `settings`); form fields carry `data-field`, list rows `data-row`, row columns `data-col`. `src/components/quotes/editor/pick.ts` maps a click to the target (falling back to a per-page default) and finds the field. The attributes are inert in the customer link and the PDF. A new block on a page needs a `data-edit`; a new form field gets `data-field` from the shared field components.

### D19 · Only the newest purchase sets an item's cost price (2026-11-28)
Purchases stay editable (D15), so an old bill can be saved again long after newer ones. → `save_stock_doc` changes `product_costs.cost_price` only when the bill is the newest purchase of that item (by bill date, then entry time); `last_purchase_price` is recomputed from the remaining bills after every save and delete; deleting the newest bill moves a cost price that came from it back to the previous bill's rate. A changed bill date posts a reversal on the old date and the stock again on the new date, so ledger dates match the bills. Stock value stays "quantity × cost price" (not an average of all bills).

### D20 · Service tracker moves into Genius OS (2026-12-13)
The old service tracker (static site on GitHub Pages + Firebase, `theyeeetguyyy/genius-solar-cms`) kept 75 plants and their 10 free visits each. → Two tables, `service_sites` (plant) and `service_visits` (visit), not leads or projects: most plants were installed before Genius OS, and a family can have two plants on one number while leads are one per phone. The database builds the free-visit schedule (every N months from the install date, N visits) and moves only pending visits when the date or plan changes. Extra visits (AMC, complaint, other) sit in the same table without a number. A completed project can be added to service from its page (details filled in). The backup was imported once with `scripts/import-service-backup.mjs` (idempotent through `legacy_id`; names title-cased, brand spellings merged, dates and notes kept as they were).

### D21 · EMI options follow the finance company's flat-rate calculator (2026-12-13)
The owner's calculator (Bajaj Finserv sheet, `misc data/`) works with flat interest: EMI = (loan + loan × rate × years) ÷ months, processing fee 0.75% and stamp duty 0.25% + 18% GST on the loan. → `finance` in a quote is `{ enabled, downPct (10), plans [{years, rate}] (2 yr 8.76, 3 yr 8.86, 5 yr 9.19), feePct, stampPct, documents, note }`; the loan is project cost (price with GST) minus the down payment. EMI is off for new quotes and switched on per quote in the Price card. Quotes saved with the old block (20% down, reducing 9.5%, 3/5/7 years) keep only their on/off choice and take the new numbers. Cash terms stay 20% booking, 70% before material dispatch, 10% after commissioning.

