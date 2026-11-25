# Current state

_Last updated: 2026-11-25 (session 1)._

## Live
- Supabase project `nijzmovxzczynuhxkxlu` (ap-south-1). Migrations 0100–0900 applied. Signups disabled, anonymous off, min password 8.
- No users yet: open `/setup` on the deployed app to create the owner account.

## Done this session
- Architecture decided (see `DECISIONS.md` D1–D10), docs system created.
- Full schema with RLS for CRM, inventory, quotes, projects, payments, expenses, reports. Seeded: 33 permissions, 5 roles, pipeline, outcomes, sources, lost reasons, project stages, 14 products from the real BOM, company/bank/targets/CRM/subsidy settings, 3 quote templates.
- `supabase/tests/rls_smoke.sql`: 8 passing groups (owner bootstrap, isolation between callers, log_call, quote numbering + pipeline move, project conversion, stock ledger, reporting scope, anon blocked).
- App foundation: auth, shell, search, shortcuts, notifications.

## In progress
- Phase 1 screens, then the quote engine and redesign (Phase 2).

## Known issues / notes
- Vercel Hobby terms are non-commercial; move to Pro when the team relies on it.
- Secret key and DB password were shared in chat during setup: rotate both after launch (RUNBOOK → Keys).
- Old quote tool (`../quotation maker software`) is legacy; delete once the new quote maker is live (owner approved).

## Next steps
1. Leads, call sheet, follow-ups, call queue.
2. Team admin + roles editor, Home dashboards, Reports.
3. Quote engine + new design + editor + PDF.
4. Inventory, projects, accounts, settings.
