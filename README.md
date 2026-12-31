# Daymark — 2027 Goals, Planner, Habits & Money

**Make 2027 leave a mark.** Daymark is a bright, offline-ready PWA for planning a year: goals with milestones, a daily and weekly planner, habit check-ins with streaks and a heatmap, and an income/expense tracker with charts. Everything is saved in your browser first, so it works offline; an optional Supabase account adds cloud sync across devices.

Built with Vite, React 19, Tailwind CSS v4, Framer Motion, Recharts, Lucide icons, and `vite-plugin-pwa`. The production build is a static site that deploys directly to GitHub Pages.

## Features

- **Today dashboard** — greeting, today's tasks, habit check-ins, next goal, and a money snapshot at a glance.
- **Goals** — create, edit, and delete goals with category, target date, notes, and milestones. Progress bars animate as milestones are completed; filters cover active/complete and category.
- **Planner** — day view and week view, quick-add tasks, priorities (high/medium/low), optional time, completion toggle, edit/delete, and a one-week day switcher. Add tasks straight from Today too.
- **Habits** — daily check-ins (with one-tap check-in for today), current and best streaks, weekly strip, monthly completion stats, and a month heatmap for one habit or all habits. Check-ins trigger a small confetti burst.
- **Money** — income and expense transactions with categories, notes, dates, month navigation, income/expense filters, monthly totals, savings rate, a category doughnut chart, and a six-month cash-flow chart.
- **Settings** — optional display name, selectable currency (default INR ₹; also USD, EUR, GBP, AED, SGD, AUD, CAD, JPY — formatting only, no conversion), light/dark appearance, starter-data controls, and backup tools.
- **Backup & restore** — export a timestamped `.json` backup; import validates the file first, shows what is inside versus what is on the device, and lets you **merge** or **replace**. Invalid files explain what is wrong and never touch your data.
- **Cloud sync (optional)** — sign in with an email link (Supabase) to keep the workspace synced across browsers and devices. Local-first: the app works offline and saves locally first; sync runs in the background. See [Cloud sync](#cloud-sync-optional-supabase).
- **PWA** — installable, works offline after the first load, updates automatically on reload, and respects `prefers-reduced-motion`.
- **Responsive** — mobile bottom navigation, a collapsible sidebar from the tablet breakpoint up, and a mobile top bar for quick theme/settings access.

First launch loads a small, clearly labelled sample workspace so the app isn't empty. Dismiss it, clear it in **Settings → Your data**, or load it again at any time.

## Run locally

Requirements: **Node.js 20.19+** (Node 22 LTS recommended) and npm.

```bash
npm install
npm run dev        # start Vite at http://localhost:5173
npm test           # run the Vitest suite once
npm run build      # production build into dist/
npm run preview    # serve dist/ at http://localhost:4173
npm run icons      # regenerate PWA icons + favicon from scripts/generate-icons.mjs
```

On PowerShell, run commands one per line or separate them with `;` (not `&&`).

The service worker and PWA install prompt only exist in a production build (`npm run build` + `npm run preview`); `npm run dev` runs without a service worker.

For cloud sync locally, copy `.env.example` to `.env.local` and fill in your Supabase project URL and publishable key (see [Cloud sync](#cloud-sync-optional-supabase)). Without `.env.local` the app still runs, with cloud sync shown as not configured.

## Deploy to GitHub Pages

The repository includes `.github/workflows/deploy.yml`, which tests, builds, and publishes `dist/` using GitHub Pages' official Actions. It computes the correct Vite base path for you:

- `<owner>.github.io` repository → base `/`
- any other repository name → base `/<repo>/`
- repository variable `VITE_BASE_PATH` → overrides both (use `/` for a custom domain)

Steps:

1. Create an empty repository on GitHub (for example `daymark` or `tracker`). Do not initialize it with a README.
2. From this folder, push the project to the `main` branch:

   ```bash
   git init -b main
   git add .
   git commit -m "Build Daymark"
   git remote add origin https://github.com/<owner>/<repo>.git
   git push -u origin main
   ```

3. In the repository, open **Settings → Pages → Build and deployment** and set **Source** to **GitHub Actions**.
4. The push triggers the **Deploy to GitHub Pages** workflow. When it finishes, the site is at `https://<owner>.github.io/<repo>/` (or `https://<owner>.github.io/` for a user site). Later pushes to `main` redeploy automatically; you can also run the workflow manually from the **Actions** tab.

### Base path and custom domains

- Nothing else is needed for a normal project repository; the workflow derives the base path from the repository name.
- To deploy to a **custom domain**, set the repository variable `VITE_BASE_PATH` to `/` (**Settings → Secrets and variables → Actions → Variables**) and configure the domain under **Settings → Pages**.
- To test a subpath build locally, set the env var before building:

  ```powershell
  $env:VITE_BASE_PATH='/tracker/'; npm run build
  ```

  ```bash
  VITE_BASE_PATH=/tracker/ npm run build
  ```

  Use the exact case of the repository name in the path. No project config change is needed — the value is read at build time only.
- If Pages shows a 404 or a blank page after deploying, confirm **Settings → Pages → Source** is **GitHub Actions** and that the workflow's build job passed. A repository rename changes the base path, so redeploy after renaming.

### Install as an app

After the first successful load over HTTPS (GitHub Pages provides HTTPS), install Daymark from the browser:

- **Chrome / Edge on desktop or Android:** install icon in the address bar, or menu → *Install Daymark* / *Add to Home screen*.
- **Safari on iPhone / iPad:** Share → *Add to Home Screen*.

The installed app opens standalone and works offline. When a new version is deployed, it activates in the background and open pages reload once automatically.

## Cloud sync (optional, Supabase)

Daymark works fully without an account. Signing in under **Settings → Cloud sync** keeps a copy of your workspace in a Supabase project and syncs changes between devices.

### One-time Supabase setup

1. **Create the table** — in the Supabase Dashboard open **SQL Editor → New query**, paste the contents of `supabase/migrations/20261231000000_daymark_sync.sql`, and click **Run**. That creates `public.daymark_records`, a trigger that stamps `updated_at` with server time, and row-level security so signed-in users can only read and write their own rows.
2. **Allow the app URLs** — open **Authentication → URL Configuration**:
   - **Site URL:** `https://<owner>.github.io/<repo>/` (for this repo: `https://deepak-sekarbabu.github.io/Daymark/`)
   - **Redirect URLs:** add `https://<owner>.github.io/<repo>/**`, `http://localhost:5173/**`, and `http://localhost:4173/**` (the last one is for `npm run preview`).

   Without these, clicking the emailed sign-in link lands on the wrong page instead of returning to Daymark.
3. **Configure the keys** — **Project Settings → API** has the Project URL and the Publishable key. Put them in:
   - `.env.local` for local builds (copy `.env.example`; `.env.local` is gitignored), and
   - the repository variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` for the Pages build (**Settings → Secrets and variables → Actions → Variables**). The workflow passes them to `npm run build`. If they are missing, the build still succeeds and the Cloud sync card says it is not configured.

The publishable key is meant to ship in client code — security comes from the signed-in user's token plus the row-level security policy. Never put the `service_role` key or a secret key in the frontend or in any `VITE_*` variable.

**Rotating the key:** when you replace the publishable key in Supabase, update `.env.local` and the repository variable (`gh variable set VITE_SUPABASE_PUBLISHABLE_KEY --body "<new key>"`), then push or run the workflow. No code changes are needed. Full step-by-step checklist: [`docs/key-rotation.md`](docs/key-rotation.md).

### How sync behaves

- Sign in with an email one-time link (no password). The link signs you in, and creates the account if it is new.
- **First device on an empty account:** what's on the device uploads automatically.
- **New device on an account that already has data:** if the device only has sample data it loads the cloud copy automatically. If it has real local data, Cloud sync asks you to **Use cloud copy** (replace this device) or **Merge into cloud** (cloud wins on matching IDs; records that exist only on the device are added; records deleted in the cloud stay deleted).
- After that, each change uploads shortly after it happens (about 1.5 s). Changes from other devices arrive when you return to the tab, when the network comes back, every minute while the tab is visible, or when you press **Sync now**.
- Everything still saves to this browser first. With no connection the app works as before and syncs when you're back online. If the cloud is unreachable or not set up yet, the Cloud sync card shows the error and your local data is untouched.
- Deletions sync too: the row stays as a small tombstone so other devices learn about it.
- Signing out stops syncing and leaves local data on the device. Signing back in to the same account resumes; a different account starts the first-sync flow again.
- Sync state lives in `localStorage` under `daymark:sync:v1` (`base` snapshot, `lastPulledAt`, `syncedAt`, account id).

## Your data and backups

- Workspace data lives in this browser's `localStorage` (key `daymark:data:v1`); the theme and sidebar preference are small local preferences too. When you are signed in to Cloud sync, a copy is also stored in your Supabase project; nothing else is sent anywhere.
- Because storage is per browser and per site address, clearing site data, switching browsers/devices, or deploying under a different URL means starting from an empty workspace unless you have a backup.
- Use **Settings → Export backup** before clearing browser data or moving devices. The download is named `daymark-backup-YYYYMMDD-HHMM.json`.
- **Import backup** accepts Daymark backups up to 5 MB. It validates the whole file (structure, IDs, categories, dates, amounts, milestones, check-ins) and shows a preview with counts for both the device and the backup. Errors are listed with a total count; nothing changes if any problem is found.
- **Merge** keeps local records, adds new IDs from the backup, updates matching IDs with the backup's version, and keeps your local name/currency. **Replace everything** asks for confirmation and then swaps the whole workspace, including profile and currency, for the backup.
- Backup shape:

  ```json
  {
    "app": "daymark",
    "format": "daymark-backup",
    "version": 1,
    "exportedAt": "2027-01-15T09:30:00.000Z",
    "data": {
      "settings": { "name": "Asha", "currency": "INR" },
      "goals": [],
      "tasks": [],
      "habits": [],
      "transactions": []
    }
  }
  ```

  Forgiving imports: a raw workspace object (`goals`, `tasks`, `habits`, `transactions`, with optional `settings` and `version: 1`) is accepted without the wrapper and flagged as an un-timestamped backup; missing optional fields receive safe defaults, text is trimmed, and check-ins are de-duplicated and sorted.

Keep backup files private — they contain everything in your workspace.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server with HMR (no PWA service worker). |
| `npm run build` | Production build into `dist/` with the service worker and precache manifest. |
| `npm run preview` | Serve the built `dist/` locally. |
| `npm test` | Run the Vitest test suite (91 tests across 6 files). |
| `npm run test:watch` | Run tests in watch mode while developing. |
| `npm run icons` | Regenerate `public/favicon.svg` and PNG PWA icons using `sharp`. |

## Project structure

```
.github/workflows/deploy.yml   GitHub Pages CI (test → build → deploy)
.env.example                   Placeholder env vars for local cloud sync config
supabase/migrations/           SQL migration for the cloud sync table + RLS
docs/superpowers/specs/        Design notes (cloud sync)
public/                        PWA icons, favicon, robots.txt
scripts/generate-icons.mjs     Icon generator (sharp)
src/
  App.jsx                      Lazy-loaded pages, animated page transitions, error boundary
  main.jsx                     React root, service-worker registration, state providers
  index.css                    Tailwind v4 theme, paper/highlighter design system, a11y styles
  components/                  Layout shell, Modal, TaskRow, ProgressBar, CloudSyncPanel, etc.
  pages/                       Today, Goals, Planner, Habits, Expenses (Money), Settings
  state/AppContext.jsx         Local source of truth: CRUD, theme, backup, sample data, toasts
  state/SyncContext.jsx        Auth session, sync scheduling, first-sync choice, sync status
  lib/                         Dates, currency/format, schema validation, backup/merge, analytics,
                               seed data, localStorage wrapper, constants, sync diff/merge logic,
                               Supabase client + cloud queries, and *.test.js files
index.html                     Theme boot script, meta tags, PWA links
vite.config.js                 React, Tailwind, VitePWA (manifest + Workbox), Vitest config
```

Key libraries: `react` 19, `vite` 8, `tailwindcss` 4, `framer-motion`, `recharts`, `lucide-react`, `vite-plugin-pwa` 2 (Workbox 7), `@supabase/supabase-js` 2 (optional cloud sync), `@fontsource-variable/bricolage-grotesque` (self-hosted font), and `vitest` for tests. Icons are generated locally; the UI loads no CDN assets.

## Notes and limits

- **Local-first, optional sync:** without signing in, data lives only in this browser — use Export/Import to move it. With Cloud sync on, records merge one record at a time (a goal, task, habit or transaction) with last-writer-wins: if two devices edit the same record offline, the later upload wins, and check-ins edited on two devices at once resolve at habit level. Sync is not realtime — other devices see changes on their next sync trigger. Deletions are remembered as tombstones and are not purged (negligible size for personal use). Syncing requires a network connection to your Supabase project (TLS); local use never does.
- **Multiple tabs:** each tab saves to the same browser storage, and sync reloads the freshest stored copy before pushing, so tabs converge — but avoid editing the same record in two tabs at once.
- **Currency is display-only:** changing the currency relabels amounts (₹, $, €, etc.) without converting them, and only the active currency's formatting is used.
- **Dates are local:** "today" comes from the device clock and refreshes at midnight or when the tab regains focus. Backup timestamps are ISO-8601 UTC.
- **Starter data:** sample records use `seed-*` IDs and are meant for exploring. Clear them in **Settings → Your data** before entering real numbers.
- **Browser storage:** private/incognito windows and browsers with storage blocked may not persist data; the app shows an error instead of silently failing. Export backups regularly.
- **PWA install:** install prompts and service-worker behaviour vary by browser (Chromium and Safari iOS support installation; Firefox desktop does not show an install prompt). HTTPS is required on a real domain.
