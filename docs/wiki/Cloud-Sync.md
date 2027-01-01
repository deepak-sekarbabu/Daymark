# Cloud Sync

Cloud sync is optional. Daymark works fully offline with local browser storage; signing in adds Supabase-backed sync across devices.

## How it works

- Local-first: changes save to `localStorage` first.
- Sync engine: `SyncContext` diffs local workspace against a per-user base snapshot, pushes upserts/tombstones, then pulls remote rows newer than `lastPulledAt`.
- Conflict model: last-writer-wins per record. Deletions propagate as tombstones (`deleted_at`).
- First sync:
  - empty cloud account → upload local data
  - cloud has data and local is only starter data → adopt cloud
  - cloud has data and local has real data → user chooses **Use cloud copy** or **Merge into cloud**

## 1. Run the SQL migration

In Supabase Dashboard → **SQL Editor → New query**, run:

`supabase/migrations/20261231000000_daymark_sync.sql`

This creates:
- `public.daymark_records` (workspace rows per user/collection/id)
- `updated_at` trigger (`daymark_touch_updated_at`)
- RLS policy: authenticated users can manage only their own rows (`auth.uid() = user_id`)
- grants for `authenticated`; anon revoked

## 2. Configure Auth URL settings

In Supabase Dashboard → **Authentication → URL Configuration**:

- **Site URL:** `https://deepak-sekarbabu.github.io/Daymark/`
- **Redirect URLs:**
  - `https://deepak-sekarbabu.github.io/Daymark/**`
  - `http://localhost:5173/**`
  - `http://localhost:4173/**`

This is required. If missing/mismatched, magic-link emails fall back to the default Site URL (often `http://localhost:3000`) and sign-in fails.

## 3. Configure keys

From Supabase **Project Settings → API** use the Project URL and Publishable key.

- Local: `.env.local`
  ```env
  VITE_SUPABASE_URL=https://<project-ref>.supabase.co
  VITE_SUPABASE_PUBLISHABLE_KEY=<publishable-key>
  ```
- GitHub Actions (Pages build): repo variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.

The publishable key is safe in client builds; RLS protects data. Never expose `service_role` / secret keys in `VITE_*` or frontend code.

See also: [Key rotation](https://github.com/deepak-sekarbabu/Daymark/blob/main/docs/key-rotation.md).

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| Magic link opens `http://localhost:3000/...` | Supabase Site URL/Redirect URLs not configured. Set URLs from step 2, request a new link. |
| `error=access_denied&error_code=otp_expired` | Link expired (default ~1 hour), already used, or consumed by email scanner. Request a fresh link and click once. |
| "Email rate limit exceeded" | Supabase OTP rate limit hit. Wait and retry, or raise limits in Authentication → Rate Limits. |
| "Cloud sync is not set up in Supabase yet..." | Migration not run. Run the SQL migration. |
| Signed in but sync errors | Check browser console/network, confirm `daymark_records` exists and RLS policies are applied. |

## Security notes

- Only publishable key is used in frontend.
- Data access is enforced by RLS (`auth.uid() = user_id`).
- Treat browser-local data as device-local; sign-out clears session, not local workspace.
