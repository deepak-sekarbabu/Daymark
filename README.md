# Daymark — 2027 Goals, Planner, Habits & Money

**Make 2027 leave a mark.** Daymark is a bright, offline-ready PWA for planning a year: goals with milestones, a daily and weekly planner, habit check-ins with streaks and a heatmap, and an income/expense tracker with charts. Everything is stored in your browser — there is no account, server, or upload.

Built with Vite, React 19, Tailwind CSS v4, Framer Motion, Recharts, Lucide icons, and `vite-plugin-pwa`. The production build is a static site that deploys directly to GitHub Pages.

## Features

- **Today dashboard** — greeting, today's tasks, habit check-ins, next goal, and a money snapshot at a glance.
- **Goals** — create, edit, and delete goals with category, target date, notes, and milestones. Progress bars animate as milestones are completed; filters cover active/complete and category.
- **Planner** — day view and week view, quick-add tasks, priorities (high/medium/low), optional time, completion toggle, edit/delete, and a one-week day switcher. Add tasks straight from Today too.
- **Habits** — daily check-ins (with one-tap check-in for today), current and best streaks, weekly strip, monthly completion stats, and a month heatmap for one habit or all habits. Check-ins trigger a small confetti burst.
- **Money** — income and expense transactions with categories, notes, dates, month navigation, income/expense filters, monthly totals, savings rate, a category doughnut chart, and a six-month cash-flow chart.
- **Settings** — optional display name, selectable currency (default INR ₹; also USD, EUR, GBP, AED, SGD, AUD, CAD, JPY — formatting only, no conversion), light/dark appearance, starter-data controls, and backup tools.
- **Backup & restore** — export a timestamped `.json` backup; import validates the file first, shows what is inside versus what is on the device, and lets you **merge** or **replace**. Invalid files explain what is wrong and never touch your data.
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

## Your data and backups

- Workspace data lives in this browser's `localStorage` (key `daymark:data:v1`); the theme and sidebar preference are small local preferences too. Nothing is sent anywhere.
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
| `npm test` | Run the Vitest test suite (69 tests across 5 files). |
| `npm run test:watch` | Run tests in watch mode while developing. |
| `npm run icons` | Regenerate `public/favicon.svg` and PNG PWA icons using `sharp`. |

## Project structure

```
.github/workflows/deploy.yml   GitHub Pages CI (test → build → deploy)
public/                        PWA icons, favicon, robots.txt
scripts/generate-icons.mjs     Icon generator (sharp)
src/
  App.jsx                      Lazy-loaded pages, animated page transitions, error boundary
  main.jsx                     React root + service-worker registration
  index.css                    Tailwind v4 theme, paper/highlighter design system, a11y styles
  components/                  Layout shell, Modal, TaskRow, ProgressBar, ToastHost, Confetti, etc.
  pages/                       Today, Goals, Planner, Habits, Expenses (Money), Settings
  state/AppContext.jsx         Single source of truth: CRUD, theme, backup, sample data, toasts
  lib/                         Dates, currency/format, schema validation, backup/merge, analytics,
                               seed data, localStorage wrapper, constants, and *.test.js files
index.html                     Theme boot script, meta tags, PWA links
vite.config.js                 React, Tailwind, VitePWA (manifest + Workbox), Vitest config
```

Key libraries: `react` 19, `vite` 8, `tailwindcss` 4, `framer-motion`, `recharts`, `lucide-react`, `vite-plugin-pwa` 2 (Workbox 7), `@fontsource-variable/bricolage-grotesque` (self-hosted font, no external requests), and `vitest` for tests. Icons are generated locally; the UI loads no CDN assets.

## Notes and limits

- **Local-first, single-device:** there is no account, sync, or multi-device merge. Use Export/Import to move data. If the app is open in several tabs, the last tab to save wins — keep one tab open while editing.
- **Currency is display-only:** changing the currency relabels amounts (₹, $, €, etc.) without converting them, and only the active currency's formatting is used.
- **Dates are local:** "today" comes from the device clock and refreshes at midnight or when the tab regains focus. Backup timestamps are ISO-8601 UTC.
- **Starter data:** sample records use `seed-*` IDs and are meant for exploring. Clear them in **Settings → Your data** before entering real numbers.
- **Browser storage:** private/incognito windows and browsers with storage blocked may not persist data; the app shows an error instead of silently failing. Export backups regularly.
- **PWA install:** install prompts and service-worker behaviour vary by browser (Chromium and Safari iOS support installation; Firefox desktop does not show an install prompt). HTTPS is required on a real domain.
