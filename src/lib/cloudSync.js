import { DEFAULT_SETTINGS } from './constants';
import { SYNC_COLLECTIONS, maxUpdatedAt } from './sync';

const TABLE = 'daymark_records';
const COLUMNS = 'collection, id, data, updated_at, deleted_at';

function failure(error, fallback) {
  const message = error?.message || fallback;
  if (/could not find the table|does not exist|schema cache/i.test(message)) {
    return new Error(
      'Cloud sync is not set up in Supabase yet: run supabase/migrations/20261231000000_daymark_sync.sql in the SQL editor.',
    );
  }
  return new Error(message);
}

/** Turns raw server rows into a workspace plus the ids that were deleted on another device. */
export function workspaceFromRows(rows) {
  const data = {
    settings: { ...DEFAULT_SETTINGS },
    goals: [],
    tasks: [],
    habits: [],
    transactions: [],
  };
  const tombstonedIds = new Set();

  for (const row of rows ?? []) {
    if (row.collection === 'settings') {
      if (row.id === 'settings' && !row.deleted_at && row.data) {
        data.settings = { ...DEFAULT_SETTINGS, ...row.data };
      }
      continue;
    }
    if (!SYNC_COLLECTIONS.includes(row.collection)) continue;
    if (row.deleted_at) {
      tombstonedIds.add(`${row.collection}:${row.id}`);
    } else if (row.data && typeof row.data === 'object') {
      data[row.collection].push(row.data);
    }
  }

  return { data, tombstonedIds, maxUpdatedAt: maxUpdatedAt(rows) };
}

export async function fetchAllRows(client) {
  const { data, error } = await client.from(TABLE).select(COLUMNS);
  if (error) throw failure(error, 'Could not read your cloud data.');
  return data ?? [];
}

export async function fetchRowsSince(client, sinceIso) {
  const { data, error } = await client
    .from(TABLE)
    .select(COLUMNS)
    .gt('updated_at', sinceIso)
    .order('updated_at', { ascending: true });
  if (error) throw failure(error, 'Could not read cloud changes.');
  return data ?? [];
}

export async function fetchWorkspaceSnapshot(client) {
  return workspaceFromRows(await fetchAllRows(client));
}

export async function pushChanges(client, userId, diff, nowIso) {
  const rows = [];
  for (const collection of SYNC_COLLECTIONS) {
    for (const item of diff.upserts[collection]) {
      rows.push({
        user_id: userId,
        collection,
        id: item.id,
        data: item,
        updated_at: nowIso,
        deleted_at: null,
      });
    }
    for (const id of diff.deletes[collection]) {
      rows.push({
        user_id: userId,
        collection,
        id,
        data: null,
        updated_at: nowIso,
        deleted_at: nowIso,
      });
    }
  }
  if (diff.settings) {
    rows.push({
      user_id: userId,
      collection: 'settings',
      id: 'settings',
      data: diff.settings,
      updated_at: nowIso,
      deleted_at: null,
    });
  }
  if (rows.length === 0) return;

  // updated_at is overwritten by the database trigger with server time.
  const { error } = await client
    .from(TABLE)
    .upsert(rows, { onConflict: 'user_id,collection,id' });
  if (error) throw failure(error, 'Could not save to the cloud.');
}
