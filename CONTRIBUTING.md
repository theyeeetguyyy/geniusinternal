# Working on Genius OS

## Branches and pull requests
- `main` is production. Vercel deploys every push to `main`.
- Work on a branch: `feat/<area>-<short>`, `fix/<area>-<short>`, `db/<short>`, `docs/<short>`.
- Open a pull request into `main`. CI runs typecheck, lint, unit tests and a production build. Vercel posts a preview URL. Check the preview on a phone-sized screen.
- Merge with squash. Database migrations in the PR are applied with `npm run db:push` right before merging (one database, see `docs/RUNBOOK.md`).

## Commits
Conventional Commits: `feat(leads): bulk assign`, `fix(quotes): GST split rounding`, `db: add attendance index`, `docs: update state`, `chore: bump deps`.

## Versions
- `package.json` version follows semver. Tag releases on `main`: `git tag v0.2.0 && git push --tags`.
- `CHANGELOG.md` gets a line per merged change under "Unreleased", moved under the version on release.

## Issues
Track bugs and ideas as GitHub issues (templates in `.github/ISSUE_TEMPLATE`). Label: `bug`, `feature`, `area:<leads|quotes|inventory|…>`, `priority:high`.

## Checklist before merging
- [ ] `npm run typecheck && npm run lint && npm test && npm run build`
- [ ] DB changes: dry run → `db:push` → `db:test` → `db:types`
- [ ] Works on mobile width, has loading / empty / error states
- [ ] `docs/STATE.md` and `CHANGELOG.md` updated
