# Runbook

## Deploy
- Push or merge to `main` → Vercel builds and deploys production. Pull requests get preview URLs.
- Manual: `npx vercel deploy --prod` from the repo root.
- Vercel env vars (Production + Preview): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `PDF_SIGNING_SECRET`, `GEMINI_API_KEY`. Never put `SUPABASE_DB_URL` or `SUPABASE_ACCESS_TOKEN` in Vercel.
- After the production URL changes, update Supabase Auth → URL configuration (site URL + redirect list), or run the `PATCH /v1/projects/{ref}/config/auth` call in `scripts/`.

## Database migrations
1. Create `supabase/migrations/<yyyymmddhhmmss>_<name>.sql`, wrapped in `begin;` … `commit;`.
2. <a id="dry-run"></a>**Dry run** (nothing is kept): copy the file, replace `commit;` with `rollback;`, run `node scripts/sql.mjs -f <copy>`.
3. `npm run db:push` → applies pending files and records them in `supabase_migrations.schema_migrations`.
4. `npm run db:test` → RLS and business rules (rolled back).
5. `npm run db:types` → commit the updated types.

If a push fails halfway (it should not, thanks to begin/commit), inspect with `node scripts/sql.mjs "select version from supabase_migrations.schema_migrations"` and fix forward with a new migration.

## People
- **Add an employee:** Team → Add employee (needs `team.manage`). Give them their employee ID and temporary password; they change it from the user menu.
- **Forgot password:** Team → person → Reset password.
- **Someone leaves:** Team → person → Switch off. Access ends immediately; their leads stay and can be reassigned in bulk.
- **Owner access** can only be given or removed by an owner. The last owner cannot be removed.

## Backups (Supabase free tier has none)
Weekly, from a laptop with the repo:
```bash
npx supabase db dump --db-url "$SUPABASE_DB_URL" -f backups/schema.sql
npx supabase db dump --db-url "$SUPABASE_DB_URL" --data-only -f backups/data-$(date +%F).sql
```
Keep `backups/` out of git (it holds client data). Store a copy on Google Drive.

## Keys and secrets
- Rotate the Supabase secret key: Dashboard → API Keys → create new secret key → update Vercel env + `.env.local` → redeploy → delete the old key.
- Rotate the DB password: Dashboard → Database → Reset password → update `.env.local`.
- Revoke the CLI access token when not needed: supabase.com → Account → Access Tokens.

## Free tier watch list
- Supabase: database size (Dashboard → Reports), storage size (1 GB), project pausing after 7 idle days.
- Vercel: function invocations and duration (PDFs are the heaviest).
