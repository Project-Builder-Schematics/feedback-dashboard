# Project Builder feedback

Public intake and dashboard for Project Builder feedback. Reports are GitHub Issues; this repository holds the issue forms and a static dashboard over the issues.

## Where to report

- Open an issue in this repository and pick a form: Bug, Improvement or Proposal. Each form sets the matching issue type.
- Or ask an agent that has the pbuilder skill to file the report for you with your own GitHub credentials. It shows the draft and asks before sending.

Issues are public. Do not include secrets or private code.

## Dashboard

- Public: <https://project-builder-schematics.github.io/project-builder-feedback/> shows the dashboard for this repository ("Public") and `project-builder-sdk` ("SDK"). No sign-in.
- Admin: <https://project-builder-schematics.github.io/project-builder-feedback/admin/> adds `project-builder-cli` ("CLI") and `project-builder-engine` ("Engine"), which are private. Read-only.

Both pages read the GitHub REST API from the browser. Unauthenticated requests share GitHub's rate limit per IP. Each panel fails on its own and shows its message while the others keep rendering.

The page has four parts:

1. Summary cards with the open and closed count of Bugs, Improvements and Proposals, for a repository selector that includes "All".
2. Totals by type and repository, drawn as CSS bars.
3. A Recharts line chart of issues opened and closed per week over the last 12 weeks, filterable by type.
4. A downloads panel, then the issue list below it, filterable by type and by open or closed state.

### Downloads

| Figure | Source |
| --- | --- |
| CLI through Homebrew | Sum of `download_count` over every asset of every release of `Project-Builder-Schematics/homebrew-tap` (GitHub releases API, paginated), plus the latest five releases. |
| SDK on npm | `api.npmjs.org/downloads/point/last-month/@pbuilder/sdk` for the total and `.../range/last-month/@pbuilder/sdk` for the daily bars. |

These are download counts. They include upgrades and CI runs and are not unique users; counting users would need telemetry in the CLI. The admin page sends its GitHub token with the Homebrew request to raise the rate limit; the public page sends none.

### Admin access

- Sign in with GitHub through Supabase Auth. The sign-in requests the `repo` scope, which GitHub requires to read private issues.
- The organization must allow the OAuth app, and the account needs read access to the private repositories. GitHub decides access; a 404 on a tab means the account lacks it.
- Supabase returns the GitHub token only on the first sign-in, so the page keeps it in `localStorage`. Sign out removes it and ends the Supabase session. A 401 from GitHub removes it as well.
- Supabase is used for Auth only. `supabase/config.toml` and `supabase/auth-production.json` hold the redirect allow list (the `/admin/` page); `.github/workflows/deploy-supabase.yml` applies the migrations and the Auth configuration.

## Local development

```sh
npm install
cp apps/web/.env.example apps/web/.env   # only needed for /admin/
npm --workspace apps/web run dev          # http://localhost:5173/ and /admin/
npm test
```

Environment variables, all read at build time: `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (admin sign-in; the public page works without them) and `VITE_BASE_PATH` (`/project-builder-feedback/` on GitHub Pages).

`npm test` runs the repository structure and configuration checks (`tests/`) and the web tests (Vitest and Testing Library, `apps/web/src/App.test.jsx`).

The site deploys to GitHub Pages from `main` through `.github/workflows/deploy-pages.yml`.
