# Getting Started

## Prerequisites

- Node.js 20.19+ (Node 22 LTS recommended)
- npm

## Run locally

```bash
npm install
npm run dev
```

Dev server: http://localhost:5173

## Build / preview

```bash
npm run build
npm run preview
```

Preview server: http://localhost:4173

> The PWA service worker/install prompt is only active in a production build (`npm run build` + `npm run preview`).

## Test

```bash
npm test
```

## Environment (optional cloud sync)

Copy `.env.example` to `.env.local`:

```env
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<your-publishable-key>
```

Without these values the app runs normally and Cloud sync shows as not configured.

## Useful scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Vite dev server |
| `npm run build` | Production build to `dist/` |
| `npm run preview` | Serve `dist/` |
| `npm test` | Run Vitest once |
| `npm run test:watch` | Vitest watch mode |
| `npm run icons` | Regenerate PWA icons |
