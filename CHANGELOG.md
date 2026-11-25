# Changelog

All notable changes. Format: [Keep a Changelog](https://keepachangelog.com), versions follow semver.

## [Unreleased]

### Added (session 2)
- Supervisors vs callers (`profiles.takes_calls`): Allot work page (callers' load, unassigned pool, share out evenly, move leads, give tasks); role-aware navigation, home and reports.
- Edit and delete across the app with confirm dialogs and Undo: follow-ups, timeline entries, leads (bulk actions), projects, payments, expenses, quotes (row menu, bulk delete), quote templates (save from a quote, manage in Settings).
- Inventory sub-pages: products CRUD, stock, transfers, ledger undo entries, suppliers, purchase orders with goods receipt, setup lists.
- Quote editor as a 7-step flow; preview follows the step.
- Proposal pages from the reference quotes: Structure (photo with zoom-in callouts, spec table, trust badges), Our work (photos, award, certificate, empanelment), Thank you (CO₂ impact, next steps, contact, office-location and WhatsApp QR codes).
- Phone-first customer page with live 3D model and the structure walk-through.
- Shared `DataTable`, `confirm()`, `ModuleTabs`; denser tables; new SVG app icon.
- First unit tests (vitest): page order merge, templates.
- db: `takes_calls`, `distribute_leads()`, `least_busy_caller()`; `receive_purchase` as security definer; timeline edits/deletes audited; payment edits keep the timeline in step; un-verify / back-to-pending clear the approver; `set_default_template()`.

### Fixed (session 2)
- Edge-to-edge margins that no longer matched the page padding (sideways scroll on the quote editor and boards).
- Row menus no longer open empty when a row has no actions.

### Added
- Project foundation: Next.js 16, Tailwind 4, shadcn/ui, TanStack Query, Supabase.
- Database schema with RLS: roles and permissions, profiles, settings, audit log, notifications, numbering, CRM (leads, activities, follow-ups, daily reports, attendance), inventory (products, costs, price history, stock ledger, suppliers, purchase orders, serials), quotes (templates, versions, share views), projects, payments, expenses, documents, reporting functions; lead phone duplicate check; default lead stage.
- Seed data from the business: roles, pipeline, call outcomes, lead sources, product catalogue, company and bank details, targets, WhatsApp templates, subsidy rules.
- Auth: sign in with email or employee ID, first-run owner setup, session refresh proxy.
- App shell: sidebar, topbar, Ctrl K search, keyboard shortcuts, mobile bottom tabs, realtime notifications, light/dark theme.
- CRM: leads list/cards/kanban, quick add with duplicate check, lead page, tap-to-call with call sheet, WhatsApp templates, call queue, follow-ups.
- Team admin and roles editor; home dashboards; reports with insights; daily reports with review.
- Quotes: three proposal designs (Bold, Clean, Royal) mixable per page, live editor, 3D model, PDF (serverless Chromium), customer link with open tracking.
- Inventory, projects, accounts, settings modules.
- Docs: vision, architecture, data model, decisions, roadmap, runbook, state, quote design.

### Removed
- Old local quote studio (`quotation maker software`, .bat launcher). Archived as a zip outside the repo.
