# Current state

_Last updated: 2026-11-25 (end of session 1)._

## Live
- App: **https://geniusinternal.vercel.app** (Vercel project `geniusinternal`, auto-deploys from GitHub `main`).
- Supabase project `nijzmovxzczynuhxkxlu` (Mumbai). Migrations 0100–1100 applied. Signups off, anonymous off, min password 8. Auth site URL = production URL.
- **No users yet.** The owner must open `/setup` once to create the Owner account (first account = Owner, `GS-001`).
- Quote numbering continues the old series: next quote = `GSS/26/1016`.

## Built and verified
- Schema + RLS for everything (see DATA_MODEL.md); `npm run db:test` passes 8 groups on prod (rolled back).
- Auth (email or employee ID), setup, session proxy, app shell, Ctrl K search, shortcuts, notifications (realtime), dark mode.
- CRM: leads (list/cards/kanban, filters, bulk assign, duplicate check), lead page (timeline, stages, won/lost, details, follow-ups), tap-to-call + call sheet (`log_call`), WhatsApp templates, call queue, follow-ups page.
- Team admin (server actions, permission-checked), roles editor; home dashboards (caller + owner, plain-language summary, alerts, pipeline); reports (team table, chart, insights); daily reports with review.
- Quotes: new proposal in 3 designs (bold/clean/royal, per page mixable), 9 core + 4 optional pages, live editor with autosave and inventory pickers, auto subsidy, 3D model rendered in browser and stored, share link with open tracking, PDF. **PDF verified on Vercel** (serverless Chromium, fonts embedded, ~14 s cold).
- Inventory (catalogue, stock ledger, costs by permission, price history), projects (stage board + detail), accounts (payments verify, expenses approve), settings (company, bank, targets, WhatsApp, lists).

## Not yet verified in a signed-in browser
The automated click-through of signed-in screens could not run because no account exists (a temporary test owner was correctly blocked). After the owner signs up, run the checklist in "Next steps".

## Known issues / notes
- Vercel Hobby is non-commercial by Vercel's terms: move to Pro when the team depends on it.
- Secret key and DB password were shared in chat during setup: rotate both (RUNBOOK → Keys).
- Product selling prices are empty (seeded from the BOM): fill them in Inventory.
- Inverter catalogue has only Havells 15 kW: add the sizes you sell (3.3, 5, 6, 8, 10 kW…).
- Purchase orders / suppliers UI not built yet (DB ready). AI assistant not built yet.
- The old quote tool is archived at `../_archive/quotation-maker-software-backup-2026-11-25.zip` (has the GSS/26/1015 client files). Delete when no longer needed.

## Next steps
1. Owner: `/setup` → Settings (check company, bank UPI ID) → Inventory prices → Team → add the 2 callers.
2. Signed-in QA pass on a phone and a laptop: add lead → call sheet → follow-up → queue → quote (3D, share, PDF) → project → payment → reports → daily report.
3. Phase 4: purchase orders UI, lead CSV import, website lead API, AI side panel (Gemini), weekly owner digest, service/AMC, attendance.
