# Architecture

Daymark is a static, local-first React SPA deployed to GitHub Pages.

## Runtime overview

- **React SPA (Vite)** renders pages (Today, Goals, Planner, Habits, Money, Settings).
- **AppContext** is the local source of truth: CRUD reducer over the workspace, persisted to browser `localStorage`.
- **SyncContext** (optional) handles Supabase Auth session and background sync (diff/push/pull/merge) against `public.daymark_records`.
- **GitHub Pages** serves the built PWA.

Diagram:
- Repo source: [`docs/architecture.html`](https://github.com/deepak-sekarbabu/Daymark/blob/main/docs/architecture.html)
- Live: https://deepak-sekarbabu.github.io/Daymark/architecture.html

## Main modules

| Area | Files |
|---|---|
| App bootstrap | `src/main.jsx`, `src/App.jsx` |
| Local state/persistence | `src/state/AppContext.jsx`, `src/lib/storage.js`, `src/lib/schema.js` |
| Cloud sync | `src/state/SyncContext.jsx`, `src/lib/sync.js`, `src/lib/cloudSync.js`, `src/lib/supabase.js` |
| UI | `src/pages/*`, `src/components/*` |
| Supabase schema | `supabase/migrations/20261231000000_daymark_sync.sql` |
| Deploy | `.github/workflows/deploy.yml` |

## Data flow

1. User interacts with React UI.
2. `AppContext` reducer updates workspace state.
3. Workspace is validated/saved to `localStorage` (`daymark:data:v1`).
4. If cloud sync is configured and signed in, `SyncContext`:
   - reads freshest local workspace
   - computes diff vs last synced base snapshot
   - upserts changes / tombstones to Supabase
   - pulls remote changes and merges safely
   - replaces local state when merged data differs
