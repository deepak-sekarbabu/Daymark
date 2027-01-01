# Data and Backup

## Where data lives

- **Local (default):** browser `localStorage`
  - workspace: `daymark:data:v1`
  - theme: `daymark:theme`
  - sidebar: `daymark:sidebar-collapsed`
  - starter notice: `daymark:starter-dismissed`
  - sync metadata: `daymark:sync:v1` (base snapshot, last pull/sync timestamps, user id)
- **Cloud (optional):** Supabase Postgres table `public.daymark_records` when signed in.

Local data is per browser/profile/origin. Clearing site data or changing origin removes local data unless backed up or synced.

## Export / import

In **Settings → Backup & restore**:

- **Export** downloads a timestamped JSON backup (`daymark-backup-YYYYMMDD-HHMM.json`).
- **Import** validates the file before applying:
  - invalid file → no data changes
  - valid file → preview + choose **Merge** or **Replace everything**

Validation checks structure, IDs, categories, dates, amounts, milestones, and check-ins.

## Backup format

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

The importer also accepts a raw v1 workspace object (without the wrapper).

## Privacy

- No analytics or ads in the app.
- Cloud sync is opt-in; it uses your Supabase project.
- Backup files contain personal workspace data — store them securely.
