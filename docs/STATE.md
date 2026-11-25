# Current state

_Last updated: 2026-11-25 (end of session 2)._

## Live
- App: **https://geniusinternal.vercel.app** (Vercel project `geniusinternal`, auto-deploys from GitHub `main`).
- Supabase project `nijzmovxzczynuhxkxlu` (Mumbai). Migrations 0100–1600 applied. Signups off, anonymous off, min password 8.
- Owner account exists (`GS-001`, does not take calls). No other staff yet. The temporary QA account used for testing (`GS-002`) and its test quote were removed at the end of session 2.
- Data: 14 products, 3 quote templates, 1 project made by the owner while trying the app (`GSP/26/001`). No leads, quotes, payments or expenses yet.
- Quote numbers: the next quote gets `GSS/26/1018` (1016 and 1017 were used by test quotes; numbers never roll back).

## Built and verified
- Checks: `npm run typecheck`, `npm run lint`, `npm run build`, `npm test` (5 unit tests), `npm run db:test` (9 groups, rolled back on prod) all pass.
- **Signed-in pass on production (session 2, as a Manager):** home, leads, follow-ups (add, edit, done + undo, delete), quotes list (row menu, PDF download), quote editor (steps, new pages, save as template), accounts, allot work, inventory, projects all load with no console errors. Server PDF prints all pages, including the new Structure and Thank-you pages and their QR codes.
- **Customer link `/q/<token>`** is phone-first (scrolling page) with a live 3D model of the plant, the structure walk-through, price, savings, payment (UPI QR) and Accept / Call me back buttons. Checked at 390 × 844.

## What changed in session 2
- **Supervisors vs callers** (`profiles.takes_calls`): the owner and managers do not take calls. They get an **Allot work** page (callers' load, unassigned pool, share out evenly, move leads, give tasks); callers get the call queue. Home, reports and insights no longer judge supervisors on calls.
- **Everything editable**, with confirm dialogs and Undo where it matters:
  - Follow-ups: add / edit / delete (type, priority, who, linked customer, notes), done and snooze with Undo, "Not done yet".
  - Timeline: authors edit or delete what they typed; edits and deletes go to the audit log.
  - Leads: stage moves with Undo; bulk give-to, stage, won / lost with reason, hot / cold, delete; row menu.
  - Quotes list: open, duplicate, customer link, PDF, open lead, delete (+ bulk delete). Editor asks before deleting or starting a project.
  - Quote templates: "Save as template" in the editor; Settings → Quote templates (rename, default, on/off, order, delete).
  - Projects: new project by hand, edit, status, delete (owner); stage moves ask first and can be undone.
  - Accounts: payments and expenses in searchable tables with CSV; edit, verify / un-verify, approve / reject / back to pending, delete. Payment edits keep the project timeline in step.
  - Inventory: products CRUD, stock levels, transfers, ledger with undo entry, suppliers, purchase orders (draft → receive → partial / received), setup lists.
- **Quote editor** is a 7-step flow (Customer, System, Price, Payment, Design, Wording, Photos); the preview jumps to the page each step changes.
- **Proposal pages from the reference quotes** (`../quot doc`): Structure page (our photo with zoom-in circles on the frame joint, bracing, column, pedestal; spec table; trust badges), Our work page (optional: project photos, award, Adani certificate, empanelment), Thank-you closing page (CO₂ impact, next steps, contact, QR codes for office location and WhatsApp). New quotes have 11 pages on.
- Shared building blocks: `DataTable` (search, sort, pages, CSV, row menu, bulk bar), `confirm()`, `ModuleTabs`, denser tables and page headers.
- New SVG app icon (no white box), PWA icons regenerated.

## Known issues / notes
- Vercel Hobby is non-commercial by Vercel's terms: move to Pro when the team depends on it.
- Secret key and DB password were shared in chat during setup: rotate both (RUNBOOK → Keys).
- Product selling prices are empty: fill them in Inventory → Products. Add the inverter sizes you sell.
- Local `next dev` on this Windows machine can fail with `0xc0000142` (child process cannot start). Use `npm run build && npx next start -p 3001` to preview locally.
- The old quote tool is archived at `../_archive/quotation-maker-software-backup-2026-11-25.zip`. Delete when no longer needed.

## Next steps
1. Owner: Settings (check company, bank UPI ID) → Inventory prices → Team → add the callers (Takes calls on) → give them leads on Allot work.
2. Make the first real quote; open the customer link on a phone; download the PDF.
3. Phase 4: lead CSV import and website lead API, audit log viewer for the owner ("who changed what"), AI side panel (Gemini), weekly owner digest, service / AMC, attendance.
