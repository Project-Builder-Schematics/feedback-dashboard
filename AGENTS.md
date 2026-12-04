# Instructions for agents

- The web app lives in `apps/web/src/`: `PublicApp.jsx` (no sign-in) and `AdminApp.jsx` (GitHub sign-in through Supabase Auth) share `IssueBoard.jsx` and `github.js`. `index.html` and `admin/index.html` are separate Vite entries because GitHub Pages has no rewrites.
- Issues are read from the GitHub REST API in the browser. Do not add a backend, a router library or a state library.
- Supabase is used for Auth only. Keep `supabase/config.toml` and `supabase/auth-production.json` redirect lists in sync with the admin page URL.
- Run `npm test` before finishing. Write the failing test first.
