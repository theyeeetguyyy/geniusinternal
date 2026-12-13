# Roadmap

Status: ✅ done · 🟡 in progress · ⬜ not started. Keep this in step with `docs/STATE.md`.

## Phase 0 · Foundation
- ✅ Repo, Next.js 16, Tailwind 4, shadcn/ui, TanStack Query
- ✅ Supabase project (Mumbai), auth locked (no signups), schema 0100–1600, RLS tests, unit tests (vitest)
- ✅ Roles + permissions in DB, owner bootstrap, employee codes, audit log, notifications, numbering
- ✅ Auth: login by email or employee ID, first-run setup, session proxy
- ✅ App shell: sidebar, topbar, Ctrl K search, G-shortcuts, mobile bottom tabs, realtime notifications, dark mode
- ✅ Docs system, CI, Vercel deploy pipeline (GitHub → Vercel)

## Phase 1 · Sell (the daily loop)
- ✅ Leads: list, cards, kanban (drag), filters, quick add with duplicate check, lead page with timeline, bulk give-to / stage / won-lost / hot-cold / delete, stage Undo
- ✅ Supervisors vs callers (`takes_calls`), Allot work page (share out evenly, move leads, give tasks)
- ✅ Edit / delete everywhere: follow-ups, timeline entries (audited), projects, payments, expenses, quotes, templates
- ✅ Calling: tap-to-call, post-call sheet, WhatsApp templates, call queue
- ✅ Follow-ups page (overdue / today / tomorrow / later, snooze, add / edit / delete, Undo)
- ✅ Daily report (auto stats + notes) and manager review
- ✅ Home: caller view + owner view with plain-language summary and alerts
- ✅ Team: add employees, reset password, switch off, targets; Roles editor
- ✅ Reports: team performance table, calls chart, insights
- 🟡 Signed-in QA pass: laptop done on production (session 2); phone pass with a real caller still to do

## Phase 2 · Quote (the main tool)
- ✅ Quote engine port (calc, charts, drawings, 3D)
- ✅ New proposal: 3 designs, 11 core + 5 optional pages (Structure with zoom callouts, Our work, Thank you added from the reference quotes), per-page design mixing
- ✅ Editor: one page, Customer / System / Price first and optional sections after; preview follows; products from inventory; overflow and missing-price warnings; autosave; full screen
- ✅ PDF export (headless Chromium on Vercel), print view
- ✅ Customer link: phone-first page with live 3D, structure walk-through, UPI QR, Accept / Call me back; open tracking, WhatsApp share
- ✅ Versions, statuses, convert to project
- ✅ Templates: Quotes → Templates, edited in the quote editor, price list by size, new quote from template or by copying an old quote
- ✅ Price from the template price list (replaces selling prices on items)

## Phase 3 · Stock and money
- ✅ Inventory: items with automatic codes, cost + GST, specs, price history, stock ledger, low stock
- ✅ Purchases (stock in) and Sales (material out per project or customer), editable with the ledger kept right; suppliers; stock corrections and transfers
- ✅ Projects board with PM Surya Ghar / DISCOM stages, project page
- ✅ Payments (verify / un-verify, edit, delete), expenses (approve / reject / back to pending, edit, delete), CSV export
- ⬜ Receivables ageing, project margin report, CA export
- ✅ Settings: company, bank, targets, WhatsApp templates, lists

## Phase 4 · Smarter
- ⬜ AI side panel (Gemini) with business knowledge + safe data tools
- ⬜ Weekly owner digest (email / in-app)
- ⬜ Lead import (CSV / Excel), website lead API
- ✅ Service: plants, free-visit schedule, AMC and complaint visits, due list, old tracker data imported (session 6)
- ⬜ Service: warranty registry (serials), owner alert for late visits on Home
- ⬜ Attendance with location, web push reminders
- ⬜ Audit log viewer ("who changed what" for the owner), data export, backup automation
