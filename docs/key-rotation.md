# Rotating the Supabase publishable key

Daymark's cloud sync uses the Supabase **publishable key** (`sb_publishable_...`). It ships inside
the built JavaScript on purpose — access is controlled by the signed-in user's token and the
row-level security policy, not by hiding this key. Never rotate or put a secret key
(`sb_secret_...` / `service_role`) in the frontend or in a `VITE_*` variable.

The key is baked into the build at compile time, in two places:

| Place | Used by |
| --- | --- |
| `.env.local` (gitignored) | `npm run dev`, local `npm run build` |
| Repository variable `VITE_SUPABASE_PUBLISHABLE_KEY` | the GitHub Pages workflow (`.github/workflows/deploy.yml`) |

Nothing in the source code mentions the key, so no code changes are needed.

## Steps

Order matters: publish the new key everywhere **before** revoking the old one, so already-installed
PWAs and open tabs don't break mid-rotation.

### 1. Create the new key in Supabase

1. Open the project at https://supabase.com/dashboard → **Project Settings → API Keys**.
2. Under **Publishable key**, create a new key (or use the rotate option if shown). Copy the new
   `sb_publishable_...` value.
3. Keep the old key active for now (do not revoke it yet).

### 2. Update the local environment

Edit `.env.local` in the project root (never commit this file):

```env
VITE_SUPABASE_URL=https://awwxfdslzwlacqwunemo.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_<new-key>
```

Restart `npm run dev` if it is running — Vite reads env files at startup.

### 3. Update the GitHub Actions variable

Either with the GitHub CLI:

```powershell
gh variable set VITE_SUPABASE_PUBLISHABLE_KEY --body "sb_publishable_<new-key>" --repo deepak-sekarbabu/Daymark
```

…or in the browser: **GitHub repository → Settings → Secrets and variables → Actions → Variables →
`VITE_SUPABASE_PUBLISHABLE_KEY` → Edit**.

Check it:

```powershell
gh variable list --repo deepak-sekarbabu/Daymark
```

### 4. Rebuild and redeploy

Any push to `main` triggers `.github/workflows/deploy.yml`. With no code change, use an empty
commit or run the workflow manually:

```powershell
git commit --allow-empty -m "Redeploy with rotated Supabase publishable key"
git push origin main
```

or

```powershell
gh workflow run deploy.yml --repo deepak-sekarbabu/Daymark
gh run list --repo deepak-sekarbabu/Daymark --limit 1
```

Wait until the **Deploy to GitHub Pages** run is green.

### 5. Verify the live build

1. Open https://deepak-sekarbabu.github.io/Daymark/ (hard-refresh once; the service worker
   auto-updates and reloads open pages on the next visit).
2. Confirm the new key is in the served bundle — replace `<new-key-prefix>` with the first few
   characters after `sb_publishable_`:

   ```powershell
   $base = 'https://deepak-sekarbabu.github.io/Daymark/'
   $html = (Invoke-WebRequest -UseBasicParsing -Uri ($base + '?v=' + (Get-Random))).Content
   $main = ([regex]::Match($html, 'assets/index-[^"]+\.js')).Value
   $js = (Invoke-WebRequest -UseBasicParsing -Uri ($base + $main)).Content
   $text = if ($js -is [byte[]]) { [Text.Encoding]::UTF8.GetString($js) } else { $js }
   Write-Output "new key present: $($text.Contains('sb_publishable_<new-key-prefix>'))"
   ```

3. Sign in under **Settings → Cloud sync → Send sign-in link**, open the emailed link, and confirm
   the card shows **Synced**. Make one small edit and confirm it uploads.
4. Optionally sanity-check local dev with `npm run dev` and the same sign-in.

### 6. Revoke the old key

Only after the live site works with the new key:

1. Supabase Dashboard → **Project Settings → API Keys**.
2. Revoke / delete the old publishable key.

If you revoke first, the deployed app keeps working only until its bundle is replaced, and any
cached PWA or open tab still using the old key fails to authenticate (the Cloud sync card shows
the auth error; local data is untouched).

### 7. Rollback

If sign-in breaks after revoking, create/re-activate a key in Supabase, put it in `.env.local` and
the repository variable, and repeat steps 4–5. Revoked publishable keys cannot be restored, so
keep the old key active until the new deploy is verified.

## Notes

- Rotating the **publishable key** does not sign users out; existing sessions keep working.
- Rotating the Supabase **JWT secret** (Project Settings → API → JWT Settings) is a different,
  breaking operation: it invalidates all active sessions and any legacy `anon` key.
- Local `.env.local` and the repository variable are the only copies. If a key leaks, it is not a
  data breach by itself — RLS only exposes rows to the signed-in owner — but rotate it anyway.
- If the Pages workflow has no `VITE_SUPABASE_PUBLISHABLE_KEY` variable, the build still succeeds
  and the app shows Cloud sync as not configured until the variable is set and redeployed.
