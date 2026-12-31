# Daymark

**Make 2027 leave a mark.** Daymark is a local-first Progressive Web App for planning a year: goals with milestones, a daily/weekly planner, habit tracking, and expense logging. Data is saved in the browser first (offline-capable); optional Supabase cloud sync keeps a workspace in sync across devices.

- **Live app:** https://deepak-sekarbabu.github.io/Daymark/
- **Architecture diagram:** [Daymark runtime architecture](docs/architecture.html) (standalone HTML; also deployed at `/architecture.html` on the live site)

## Table of contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Getting started](#getting-started)
- [Configuration](#configuration)
- [Cloud sync (optional)](#cloud-sync-optional)
- [Deployment (GitHub Pages)](#deployment-github-pages)
- [Data, backups, and privacy](#data-backups-and-privacy)
- [Scripts](#scripts)
- [Project structure](#project-structure)
- [Testing](#testing)
- [Limitations](#limitations)
- [Contributing](#contributing)
- [License](#license)

## Features

- **Today dashboard** — greeting, today's tasks, habit check-ins, next goal, and a money snapshot.
- **Goals** — goals with category, target date, notes, milestones, progress, and filters (active/complete/category).
- **Planner** — day and week views, quick-add tasks, priorities, optional time, completion toggle, edit/delete, and a one-week day switcher.
- **Habits** — daily check-ins, current/best streaks, weekly strip, monthly stats, and a month heatmap (one habit or all habits).
- **Money** — income/expense transactions with categories, notes, dates, month navigation, totals, savings rate, category chart, and six-month cash-flow chart.
- **Settings** — display name, currency (INR default; USD/EUR/GBP/AED/SGD/AUD/CAD/JPY display formatting), light/dark theme, starter data, backup/restore, and cloud sync.
- **Backup & restore** — export a timestamped JSON backup; import validates before applying and supports **merge** or **replace**.
- **Cloud sync (optional)** — email magic-link sign-in via Supabase; local-first with background sync and last-writer-wins per record.
- **PWA** — installable, offline after first load, auto-updates on reload, and respects `prefers-reduced-motion`.
- **Responsive** — mobile bottom navigation and collapsible sidebar on larger screens.

First launch loads a small, clearly labelled sample workspace. Clear or reload it from **Settings → Your data**.

## Tech stack

| Area | Choice |
|---|---|
| UI | React 19, Vite 8 |
| Styling | Tailwind CSS v4, custom CSS tokens |
| Motion/charts/icons | Framer Motion, Recharts, Lucide React |
| PWA | `vite-plugin-pwa` (Workbox) |
| Data | Browser `localStorage` (`daymark:data:v1`) |
| Optional sync | Supabase (`@supabase/supabase-js`, Auth + Postgres + RLS) |
| Tests | Vitest |
| Hosting | GitHub Pages (static build via GitHub Actions) |

## Architecture

The app is a static SPA: React UI → `AppContext` reducer → `localStorage`. When configured, `SyncContext` signs in with Supabase Auth (email OTP) and diffs/pushes/pulls rows in `public.daymark_records` (RLS-scoped).

- Diagram (source): [docs/architecture.html](docs/architecture.html)
- Live copy: https://deepak-sekarbabu.github.io/Daymark/architecture.html

Key runtime pieces:

- `AppContext` is the local source of truth and persists the validated workspace to `localStorage`.
- `SyncContext` owns auth session state, first-sync choice, and background sync (diff, merge, push, pull).
- `supabase/migrations/20261231000000_daymark_sync.sql` defines the cloud table, `updated_at` trigger, RLS policy, and grants.

## Getting started

### Prerequisites

- Node.js 20.19+ (Node 22 LTS recommended)
- npm

### Install and run

```bash
npm install
npm run dev        # http://localhost:5173
```

```bash
npm test           # Vitest (single run)
npm run build      # production build into dist/
npm run preview    # serve dist/ at http://localhost:4173
```

On PowerShell, run commands one per line (or use `;`, not `&&`).

The service worker/install prompt is only active in a production build (`npm run build` + `npm run preview`).

## Configuration

Copy `.env.example` to `.env.local` for local cloud-sync builds:

```env
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<your-publishable-key>
```

Notes:
- Vite exposes only `VITE_*` variables to client code.
- The Supabase publishable key is designed for client use; Row Level Security protects data.
- Never put a `service_role` or secret key in frontend code or any `VITE_*` variable.
- Without these vars the app still runs; Cloud sync shows as not configured.

## Cloud sync (optional)

Daymark works fully without an account. Cloud sync is opt-in from **Settings → Cloud sync**.

### 1. Create the Supabase schema

In Supabase Dashboard → **SQL Editor → New query**, run [`supabase/migrations/20261231000000_daymark_sync.sql`](supabase/migrations/20261231000000_daymark_sync.sql).

This creates `public.daymark_records`, an `updated_at` trigger, RLS (`auth.uid() = user_id`) for authenticated users, and revokes anon access.

### 2. Configure Auth URLs

In Supabase Dashboard → **Authentication → URL Configuration**:

- **Site URL:** `https://<owner>.github.io/<repo>/` (this repo: `https://deepak-sekarbabu.github.io/Daymark/`)
- **Redirect URLs:** add `https://<owner>.github.io/<repo>/**`, `http://localhost:5173/**`, and `http://localhost:4173/**`

Without this, magic-link emails redirect to the default localhost URL and sign-in fails.

### 3. Configure keys

From **Project Settings → API** copy the Project URL and Publishable key:

- local: `.env.local` (gitignored)
- GitHub Pages build: repository variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (**Settings → Secrets and variables → Actions → Variables**)

The deploy workflow passes those variables to `npm run build`. If they are missing, the build still succeeds and cloud sync is shown as not configured.

**Key rotation:** see [docs/key-rotation.md](docs/key-rotation.md).

### Sync behavior

- Sign-in uses an email one-time link (no password). The same flow creates the account if needed.
- First sync on an empty account uploads local data.
- New device on an existing account: if local data is only starter data, cloud copy is adopted; if local data is real, user chooses **Use cloud copy** or **Merge into cloud**.
- Local edits sync after a short debounce (~1.5s); remote changes are pulled on visibility, reconnect, interval (60s), and manual **Sync now**.
- Offline edits are kept locally and synced when online.
- Deletions sync as tombstones (`deleted_at`) so other devices remove them.
- Sign-out clears the Supabase session but keeps local data on the device.

## Deployment (GitHub Pages)

The workflow at [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) runs tests, builds, and deploys `dist/` to GitHub Pages.

1. Push this repo to GitHub (default branch `main`).
2. In **Settings → Pages → Build and deployment**, set **Source** to **GitHub Actions**.
3. Push to `main` (or run the workflow manually) to deploy.

Base path handling:
- `<owner>.github.io` repo → `/`
- project repo → `/<repo>/` (auto-detected)
- custom domain / override → set repository variable `VITE_BASE_PATH` to `/`

Manual subpath build test:

```powershell
$env:VITE_BASE_PATH='/Daymark/'; npm run build
```

## Data, backups, and privacy

- Workspace data is stored in browser `localStorage` key `daymark:data:v1`; theme/sidebar are small local preferences.
- With cloud sync enabled, a copy is stored in your Supabase project (`daymark_records`) scoped by your user id.
- No analytics/ads are built in.
- Export backups before clearing browser data or moving devices. Exports are named `daymark-backup-YYYYMMDD-HHMM.json`.
- Import accepts Daymark JSON backups up to 5 MB, validates structure/IDs/dates/amounts, shows a preview, and then merges or replaces. Invalid files do not mutate data.
- Backups contain your workspace — keep them private.

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start Vite dev server (HMR, no service worker). |
| `npm run build` | Production build to `dist/` with service worker/precache. |
| `npm run preview` | Serve `dist/` locally. |
| `npm test` | Run Vitest once. |
| `npm run test:watch` | Run Vitest in watch mode. |
| `npm run icons` | Regenerate favicon/PWA icons (`scripts/generate-icons.mjs`, uses `sharp`). |

## Project structure

```text
.github/workflows/deploy.yml   GitHub Pages CI/CD (test + build + deploy)
docs/                          Architecture diagram and operational docs
public/                        Static assets (icons, favicon, robots)
scripts/                       Icon generation
src/
  components/                  UI building blocks (layout, modal, sync panel, etc.)
  lib/                         Dates, format, schema, backup, storage, sync, Supabase I/O
  pages/                       Today, Goals, Planner, Habits, Expenses, Settings
  state/                       AppContext (local state) and SyncContext (auth/sync)
  App.jsx                      Route/shell composition
  main.jsx                     Bootstrap + providers + SW registration
  index.css                    Theme/design tokens and base styles
supabase/migrations/           SQL migration for cloud sync table + RLS
```

## Testing

```bash
npm test
```

The test suite covers core utilities (dates/format/schema/backup/storage/analytics) and sync merge/diff logic (`src/lib/sync.test.js`).

## Limitations

- **Local-first storage:** without cloud sync, data is per-browser/per-origin. Clearing site data or changing origin loses local data unless backed up.
- **Sync conflict model:** last-writer-wins per record; simultaneous edits to the same record on two offline devices resolve to the later upload. Sync is not realtime.
- **Currency:** display-only formatting (no FX conversion).
- **Clock:** "today" uses the device clock; backup timestamps are UTC ISO-8601.
- **Storage constraints:** private/incognito or blocked storage may prevent persistence.
- **Browser support:** install prompt behavior varies (Chromium/Safari install flows supported; Firefox desktop does not show an install prompt).

## Contributing

1. Fork/branch from `main`.
2. Keep changes small and run `npm test` and `npm run build`.
3. For sync changes, verify both local-only mode (no env vars) and configured mode.
4. Open a PR with a clear description and screenshots for UI changes.

## License

No `LICENSE` file is currently included in this repository. Add one before external redistribution if you intend to grant reuse rights.
