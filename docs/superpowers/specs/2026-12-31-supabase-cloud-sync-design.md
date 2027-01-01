# Daymark Cloud Sync — Design

Date: 2026-12-31
Status: draft for approval

## Intent

Let a person sign in with their email and keep their Daymark workspace (goals, tasks, habits,
transactions, name + currency) in sync across browsers and devices through Supabase — while the
app stays fully usable offline and keeps saving to localStorage first.

The existing local data stays the working copy and source of truth for the UI. The cloud is a
backup/sync target that is reconciled in the background.

## Why the pasted Next.js steps don't apply

Daymark is a Vite + React static SPA on GitHub Pages. There is no server, no `next/headers`,
no cookies/middleware. So:

- Use `@supabase/supabase-js` only. **No** `@supabase/ssr`, no server/middleware helpers.
- Env vars are `VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY` in `.env.local` (gitignored)
  and as GitHub Actions repository variables for the Pages build.
- The pasted Supabase project (`awwxfdslzwlacqwunemo`) is live, email auth is enabled
  (`external.email: true`, `mailer_autoconfirm: false`), and it has **no tables yet**.

## Goals

- Sign in / sign up with email (magic link), sign out.
- First device: signing in uploads the workspace to an empty account automatically.
- New device: signing in downloads the cloud copy (automatic if the device only has sample data).
- Ongoing: local edits push shortly after they happen; changes from other devices arrive on next
  focus/online/interval sync.
- Deletions propagate (tombstones), and records deleted on another device don't come back.
- No silent data loss: if a device has real local data and the account already has data, ask how
  to combine them.
- App still works with no network, and still works if cloud env vars are absent.

## Non-goals / anti-goals

- No realtime subscriptions, no CRDT, no field-level merge of a single record. Per-record
  last-writer-wins (one record = one goal/task/habit/transaction) is the granularity.
- No per-user normalized tables (no SQL queries over amounts/dates). Do not build an analytics
  backend.
- No sharing, teams, or social features.
- Never block saving or rendering on the network. Never wipe local data on a failed sync.
- Never ship the `service_role` / secret key to the client.

## Constraints

- Publishable key is public by design; security rests on Supabase Auth JWTs + RLS
  (`auth.uid() = user_id`).
- Magic-link sign-in needs allowlisted redirect URLs in the Supabase dashboard:
  Site URL `https://deepak-sekarbabu.github.io/Daymark/`, redirect URLs
  `https://deepak-sekarbabu.github.io/Daymark/**` and `http://localhost:5173/**`.
  These (and running the SQL migration) are one-time manual dashboard steps.
- Workspace records already have stable string ids (`prefix-uuid`, or `seed-*` for sample data).
  Ids are globally unique per user in practice; primary key is `(user_id, collection, id)` so
  sample `seed-*` ids can never collide across users.

## Approaches considered

1. **One JSONB blob per user** (`workspaces.data jsonb`).
   Smallest possible: push whole workspace, last-write-wins. Rejected: two devices editing
   different records at the same time lose one device's whole workspace; deletions and merges
   are all-or-nothing.
2. **Per-record rows in one generic table with JSONB payload** (picked).
   One table `daymark_records(user_id, collection, id, data jsonb, updated_at, deleted_at)`.
   Each record is opaque JSON validated by the existing client schema. Lets us diff against a
   base snapshot for both upserts and deletions, sync per record, and merge concurrent edits by
   union with last-writer-wins per id. Minimal SQL (one table, one policy, one trigger) and no
   field mapping between the app model and SQL columns.
3. **Normalized SQL tables per entity** (goals, tasks, habits, transactions, settings).
   Best for server-side querying/analytics, but needs column mapping, several policies and
   triggers, and buys nothing for an app that loads everything into local state anyway.
   Rejected as over-engineering.

## Database (SQL migration, run once in Supabase SQL editor)

File: `supabase/migrations/20261231000000_daymark_sync.sql`

```sql
create table if not exists public.daymark_records (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  collection text not null check (collection in ('goals', 'tasks', 'habits', 'transactions', 'settings')),
  id text not null,
  data jsonb,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, collection, id)
);

create index if not exists daymark_records_user_updated_idx
  on public.daymark_records (user_id, updated_at);

create or replace function public.daymark_touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists daymark_records_touch_updated_at on public.daymark_records;
create trigger daymark_records_touch_updated_at
  before insert or update on public.daymark_records
  for each row execute function public.daymark_touch_updated_at();

alter table public.daymark_records enable row level security;

create policy "Users manage their own Daymark records"
  on public.daymark_records
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.daymark_records from anon;
grant select, insert, update, delete on public.daymark_records to authenticated;
```

- `updated_at` is always set by the server (`now()`), so client clock skew cannot hide rows.
- Tombstones are rows with `deleted_at` set and `data = null`; `updated_at` refreshes on the
  tombstone write so other devices pull it. Tombstones are kept (tiny; no cleanup job).
- Settings are collection `settings`, id `settings`, data `{name, currency}`.
- The publishable key cannot read `public` tables without a signed-in user (RLS), and we verified
  no tables exist yet.

## Client modules

- `src/lib/supabase.js` — reads `import.meta.env.VITE_SUPABASE_URL` /
  `VITE_SUPABASE_PUBLISHABLE_KEY`; exports `isCloudConfigured` and a singleton browser client
  (or `null`). `detectSessionInUrl` handles the magic-link redirect.
- `src/lib/sync.js` — pure, unit-tested logic (no React, no Supabase):
  - `stableStringify(value)` — order-insensitive JSON for change detection (Postgres `jsonb`
    does not preserve key order).
  - `COLLECTIONS = ['goals', 'tasks', 'habits', 'transactions']`.
  - `emptyBase()` → `{settings: null, goals: [], tasks: [], habits: [], transactions: []}`.
  - `diffWorkspace(base, current)` → `{upserts: {goals,tasks,habits,transactions}, deletes:
    {goals,tasks,habits,transactions}, settings: {name,currency} | null}`. A record is an upsert
    when new or `stableStringify` differs from base; a delete when it was in base and is gone
    from current. `base === null` means everything is new.
  - `mergePulledRows(current, base, rows)` → `{data, base}`. Rows are
    `{collection, id, data, updated_at, deleted_at}`.
    - tombstone → remove id from the collection (in both outputs);
    - live record → replace/insert unless the local record has unsynced edits (present in base
      with a different value than current), in which case keep local — it will be pushed next;
    - settings row → apply unless local settings differ from base settings;
    - returned `base` = base with tombstone removals and live row values applied (server state
      only, never pending local edits).
  - `applyRowsToBase(base, rows)`, `mergeCloudAndLocal(local, cloud, tombstonedIds)` (cloud wins
    on matching ids; adds device-only records whose id is not tombstoned; uses cloud settings),
    `isSeedOnly(data)` (every record id starts with `seed-`), `maxUpdatedAt(rows)`.
- `src/lib/cloudSync.js` — Supabase I/O wrappers, throw `Error(message)` on failure:
  - `fetchAllRows(client)` — all rows for the signed-in user.
  - `fetchRowsSince(client, sinceIso)` — rows with `updated_at > since`.
  - `pushChanges(client, userId, diff, nowIso)` — upserts live rows with `user_id`, `collection`,
    `id`, `data`, `deleted_at: null`; upserts tombstones with `data: null`, `deleted_at: nowIso`
    and the settings record when changed. `onConflict: 'user_id,collection,id'`.
- `src/lib/syncMetadata.js` — `loadSyncMeta()` / `saveSyncMeta(meta)` for `daymark:sync:v1` =
  `{userId, lastPulledAt, syncedAt, base}`. Missing or corrupt JSON → `null`; failed writes are
  surfaced to the sync coordinator.
- `src/state/SyncContext.jsx` — `SyncProvider` (mounted inside `AppProvider` in `main.jsx`) using
  `useApp()` for `data` + `replaceData`. Owns session, status, error, first-sync choice, and the
  scheduling. Exposes `useSync()`.

## Sync algorithm

`lastPulledAt` starts at `1970-01-01T00:00:00.000Z`; all timestamps compared as ISO strings from
server `updated_at` values (the max seen). All triggers funnel into one serialized `runSync()`
(if one is running, mark `again` and rerun once at the end).

1. Not configured / no session → status `signed-out`.
2. **First sync for this account on this device** (no meta, or `meta.userId` differs):
   - Fetch all rows (`fetchAllRows`), build `cloud` workspace + tombstoned id set + max updated_at.
   - `cloudHasData` = any live collection record, or a settings row exists.
   - If `!cloudHasData`: meta = `{userId, lastPulledAt: epoch, base: emptyBase()}` and fall through
     to step 3 (pushes everything local).
   - If `cloudHasData && isSeedOnly(local)`: adopt cloud (replace local with `cloud`), meta =
     `{base: cloud, lastPulledAt: maxUpdatedAt}`, done.
   - If `cloudHasData && !isSeedOnly(local)`: set `pendingChoice = {userId, snapshot}` where the
     snapshot holds `cloud`, `tombstonedIds`, `maxUpdatedAt`. Status `needs-choice`, no network
     writes until the user picks in Settings:
     - **Use cloud copy** → replace local with `cloud`; meta base = `cloud`, lastPulledAt =
       `maxUpdatedAt`; clear pending; done.
     - **Merge this device into cloud** → `merged = mergeCloudAndLocal(local, cloud,
       tombstonedIds)`; replace local with merged; meta = `{base: cloud, lastPulledAt:
       maxUpdatedAt}`; clear pending; then run sync with `merged` as the current workspace so
       only the device-only records get pushed.
     - Choice survives reload because it's recomputed from the account + local data.
3. **Steady-state sync**:
   - `current` = latest data (`dataRef.current`, or an explicit override from step 2).
   - `diff = diffWorkspace(meta.base, current)`; if non-empty → `pushChanges`.
   - `rows = fetchRowsSince(meta.lastPulledAt)` (the push's own rows come back in this pull,
     which is fine and confirms server values).
   - `currentNow = dataRef.current` at this moment (keeps edits made while the network was in
     flight); `{data: merged, base: newBase} = mergePulledRows(currentNow, meta.base, rows)`.
   - Validate `merged` with the existing `validateBackup`; if invalid, throw (status `error`,
     nothing applied).
   - If normalized merged differs from `currentNow` → `replaceData(normalized)`.
   - Save meta: `base = newBase`, `lastPulledAt = maxUpdatedAt(rows) ?? meta.lastPulledAt`,
     `syncedAt = now`. Status `synced`.
   - Errors (network, RLS, validation) → status `error` with a readable message; local data
     untouched.

### Triggers

- After sign-in, on `online`, on `visibilitychange` → visible, every 60 s while visible and
  signed in, and 1.5 s (debounced) after `data` changes **when the diff against base is
  non-empty** (prevents echo loops from sync-applied data).
- Manual "Sync now" in Settings.
- Offline (`navigator.onLine === false`) → status `offline`, skip until `online`.

### Auth flow

- Settings → Cloud sync: email field → `supabase.auth.signInWithOtp({ email, options: {
  emailRedirectTo: window.location.origin + import.meta.env.BASE_URL, shouldCreateUser: true } })`.
  Success shows "Check your email — we sent a sign-in link to …". Errors are shown inline
  (rate limit, invalid email, network).
- `supabase.auth.getSession()` on load + `onAuthStateChange` keeps `session` current; the magic
  link's URL tokens are consumed by `detectSessionInUrl` (default) on return.
- Sign out calls `supabase.auth.signOut()`; local data and sync meta stay on the device so the
  same account signing back in resumes; a different account triggers step 2.

## UI changes

- `Settings.jsx`: new "Cloud sync" `SettingsSection` (icon `Cloud`, sky colour) placed first in
  the left column:
  - not configured → plain note (no form) that this build has no Supabase config;
  - signed out → email form + button, "sent" confirmation;
  - signed in → email, status line (`Syncing…`, `Synced · <time>`, `Offline`, error message),
    Sync now, Sign out;
  - `needs-choice` → inline card (coral border) with "Your Daymark account already has data" +
    **Use cloud copy** (replace this device) and **Merge this device into cloud** buttons and
    one-line explanations.
- Copy fixes where the app currently promises "no server / no cloud": "Your data" section
  description and the "Install & offline" private-by-design pill should say cloud sync is
  optional and local-first.
- `Constants`: `STORAGE_KEYS.sync = 'daymark:sync:v1'`.

## Config and deploy

- `.env.example` (committed, empty placeholders); `.env.local` (gitignored, user's real values).
- `.github/workflows/deploy.yml` Build step passes
  `VITE_SUPABASE_URL: ${{ vars.VITE_SUPABASE_URL }}` and
  `VITE_SUPABASE_PUBLISHABLE_KEY: ${{ vars.VITE_SUPABASE_PUBLISHABLE_KEY }}`; both repository
  variables set with `gh variable set`. If unset, the build still succeeds and cloud is shown as
  not configured.
- README: cloud sync setup (env vars, SQL migration, auth URL config), how sync behaves, limits.

## Tests

- `src/lib/sync.test.js`: `stableStringify` key-order independence; `diffWorkspace`
  (new/changed/deleted/settings/base-null); `mergePulledRows` (tombstone removes, live upsert,
  pending local edit preserved, settings conflict, base reflects server only);
  `mergeCloudAndLocal`; `isSeedOnly`; `maxUpdatedAt`.
- Existing 69 tests keep passing. Browser check of the Settings states on the built app with the
  env vars set; cloud writes verified against the live project once the migration has been run.

## Manual steps the user must do (outside the repo)

1. Supabase → SQL Editor → paste and run `supabase/migrations/20261231000000_daymark_sync.sql`.
2. Supabase → Authentication → URL Configuration: Site URL
   `https://deepak-sekarbabu.github.io/Daymark/`; redirect URLs
   `https://deepak-sekarbabu.github.io/Daymark/**`, `http://localhost:5173/**`.
3. (I can do this via `gh` once you confirm) repository variables for the Pages build.

## Limits / risks to state in README

- Last-writer-wins per record: two devices editing the same record offline keeps the later
  push. Habit check-ins edited on two devices at once merge at record level (one habit's
  checkin list is one record).
- Device clock is irrelevant to ordering; server time wins.
- Tombstones are never purged (negligible size for personal use).
- Magic-link rate limits and email deliverability are Supabase defaults.
- Workspace size: one row per record; full pull only on first sync, otherwise incremental.

## Left to the builder

- Exact layout/spacing inside the Cloud sync card (follow existing `SettingsSection` patterns).
- Whether to surface sync status outside Settings (e.g. a small header icon) — not required.
- Error wording.
