# Changelog

All notable changes. Format: [Keep a Changelog](https://keepachangelog.com), versions follow semver.

## [Unreleased]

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
