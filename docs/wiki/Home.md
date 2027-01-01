# Daymark Wiki

Daymark is a local-first 2027 planning PWA (goals, planner, habits, money) with optional Supabase cloud sync.

- **Live app:** https://deepak-sekarbabu.github.io/Daymark/
- **Repository:** https://github.com/deepak-sekarbabu/Daymark
- **Architecture diagram:** https://deepak-sekarbabu.github.io/Daymark/architecture.html

## Pages

- [Getting Started](Getting-Started) — run locally, build, test
- [Cloud Sync](Cloud-Sync) — Supabase setup, auth URL config, troubleshooting
- [Architecture](Architecture) — how the app is structured
- [Data and Backup](Data-and-Backup) — storage, export/import, privacy

## Quick facts

| Item | Value |
|---|---|
| Stack | React 19 + Vite 8 + Tailwind CSS v4 |
| Storage | Browser `localStorage` (`daymark:data:v1`) |
| Optional sync | Supabase Auth (email OTP) + Postgres (`daymark_records`, RLS) |
| Deploy | GitHub Pages via Actions (`.github/workflows/deploy.yml`) |
| Tests | `npm test` (Vitest) |
