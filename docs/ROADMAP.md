# Roadmap

Status: ✅ done · 🟡 in progress · ⬜ not started. Keep this in step with `docs/STATE.md`.

## Phase 0 · Foundation
- ✅ Repo, Next.js 16, Tailwind 4, shadcn/ui, TanStack Query
- ✅ Supabase project (Mumbai), auth locked (no signups), schema 0100–1100, RLS tests
- ✅ Roles + permissions in DB, owner bootstrap, employee codes, audit log, notifications, numbering
- ✅ Auth: login by email or employee ID, first-run setup, session proxy
- ✅ App shell: sidebar, topbar, Ctrl K search, G-shortcuts, mobile bottom tabs, realtime notifications, dark mode
- ✅ Docs system, CI, Vercel deploy pipeline (GitHub → Vercel)

## Phase 1 · Sell (the daily loop)
- ✅ Leads: list, cards, kanban (drag), filters, quick add with duplicate check, lead page with timeline, bulk assign
- ✅ Calling: tap-to-call, post-call sheet, WhatsApp templates, call queue
- ✅ Follow-ups page (overdue / today / tomorrow / later, snooze)
- ✅ Daily report (auto stats + notes) and manager review
- ✅ Home: caller view + owner view with plain-language summary and alerts
- ✅ Team: add employees, reset password, switch off, targets; Roles editor
- ✅ Reports: team performance table, calls chart, insights
- ⬜ Signed-in QA pass on phone + laptop (needs the owner account)

## Phase 2 · Quote (the main tool)
- ✅ Quote engine port (calc, charts, drawings, 3D)
- ✅ New proposal: 3 designs, 9 core + 4 optional pages, per-page design mixing
- ✅ Editor: quick create from lead, sections, live A4 preview, products from inventory, overflow warnings, autosave
- ✅ PDF export (headless Chromium on Vercel), print view
- ✅ Customer link with open tracking, WhatsApp share
- ✅ Versions, statuses, convert to project
- ⬜ Template editor UI (templates exist in DB; edit via SQL for now)
- ⬜ Price suggestion from inventory selling prices

## Phase 3 · Stock and money
- ✅ Inventory: products, specs, prices + history, stock ledger, low stock
- ⬜ Purchasing UI: suppliers, purchase orders, goods receipt (DB + RPC ready)
- ✅ Projects board with PM Surya Ghar / DISCOM stages, project page
- ✅ Payments (verify), expenses (approve)
- ⬜ Receivables ageing, project margin report, CA export
- ✅ Settings: company, bank, targets, WhatsApp templates, lists

## Phase 4 · Smarter
- ⬜ AI side panel (Gemini) with business knowledge + safe data tools
- ⬜ Weekly owner digest (email / in-app)
- ⬜ Lead import (CSV / Excel), website lead API
- ⬜ Service: AMC visits, complaints, warranty registry (serials)
- ⬜ Attendance with location, web push reminders
- ⬜ Audit log viewer, data export, backup automation
