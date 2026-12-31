import { DEFAULT_SETTINGS } from './constants';

export const SYNC_COLLECTIONS = ['goals', 'tasks', 'habits', 'transactions'];
export const SYNC_EPOCH = '1970-01-01T00:00:00.000Z';

/**
 * JSON with object keys sorted at every depth. Postgres jsonb does not keep key order,
 * so change detection needs order-insensitive comparison.
 */
export function stableStringify(value) {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (value && typeof value === 'object') {
    const keys = Object.keys(value)
      .filter((key) => value[key] !== undefined)
      .sort();
    return `{${keys.map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

export function emptyBase() {
  return { settings: null, goals: [], tasks: [], habits: [], transactions: [] };
}

/** What changed locally since the last synced snapshot. base === null treats everything as new. */
export function diffWorkspace(base, current) {
  const safeBase = base && typeof base === 'object' ? base : emptyBase();
  const upserts = {};
  const deletes = {};

  for (const collection of SYNC_COLLECTIONS) {
    const baseItems = new Map((safeBase[collection] ?? []).map((item) => [item.id, item]));
    const seen = new Set();
    upserts[collection] = [];
    deletes[collection] = [];

    for (const item of current[collection] ?? []) {
      seen.add(item.id);
      const previous = baseItems.get(item.id);
      if (previous === undefined || stableStringify(previous) !== stableStringify(item)) {
        upserts[collection].push(item);
      }
    }
    for (const id of baseItems.keys()) {
      if (!seen.has(id)) deletes[collection].push(id);
    }
  }

  const settingsChanged =
    safeBase.settings === null ||
    safeBase.settings === undefined ||
    stableStringify(safeBase.settings) !== stableStringify(current.settings);

  return {
    upserts,
    deletes,
    settings: settingsChanged ? { ...current.settings } : null,
  };
}

export function diffIsEmpty(diff) {
  return (
    diff.settings === null &&
    SYNC_COLLECTIONS.every(
      (collection) => diff.upserts[collection].length === 0 && diff.deletes[collection].length === 0,
    )
  );
}

/** Server state after applying pulled rows to a base snapshot. Never includes pending local edits. */
export function applyRowsToBase(base, rows) {
  const next = {
    settings: base?.settings ?? null,
    goals: [...(base?.goals ?? [])],
    tasks: [...(base?.tasks ?? [])],
    habits: [...(base?.habits ?? [])],
    transactions: [...(base?.transactions ?? [])],
  };

  for (const row of rows ?? []) {
    if (row.collection === 'settings') {
      if (row.id === 'settings' && !row.deleted_at && row.data) next.settings = row.data;
      continue;
    }
    if (!SYNC_COLLECTIONS.includes(row.collection)) continue;
    const list = next[row.collection];
    const index = list.findIndex((item) => item.id === row.id);
    if (row.deleted_at) {
      if (index >= 0) list.splice(index, 1);
    } else if (row.data && typeof row.data === 'object') {
      if (index >= 0) list[index] = row.data;
      else list.push(row.data);
    }
  }

  return next;
}

/**
 * Merges server rows into the current local workspace without overwriting unsynced local edits.
 * Returns the merged workspace and the new base (server state only).
 */
export function mergePulledRows(current, base, rows) {
  const nextBase = applyRowsToBase(base, rows);
  const merged = {
    settings: current.settings,
    goals: [...current.goals],
    tasks: [...current.tasks],
    habits: [...current.habits],
    transactions: [...current.transactions],
  };

  const baseSettings = base?.settings ?? null;
  const settingsPending =
    baseSettings === null || stableStringify(current.settings) !== stableStringify(baseSettings);

  for (const row of rows ?? []) {
    if (row.collection === 'settings') {
      if (row.id === 'settings' && !row.deleted_at && row.data && !settingsPending) {
        merged.settings = row.data;
      }
      continue;
    }
    if (!SYNC_COLLECTIONS.includes(row.collection)) continue;
    const list = merged[row.collection];

    if (row.deleted_at) {
      const index = list.findIndex((item) => item.id === row.id);
      if (index >= 0) list.splice(index, 1);
      continue;
    }
    if (!row.data || typeof row.data !== 'object') continue;

    const local = list.find((item) => item.id === row.id);
    const baseRecord = (base?.[row.collection] ?? []).find((item) => item.id === row.id);
    const localPending =
      Boolean(local) &&
      Boolean(baseRecord) &&
      stableStringify(local) !== stableStringify(baseRecord);
    if (localPending) continue;

    if (local) list[list.indexOf(local)] = row.data;
    else list.push(row.data);
  }

  return { data: merged, base: nextBase };
}

/** Cloud wins on matching ids; adds device-only records that were not deleted in the cloud. */
export function mergeCloudAndLocal(local, cloud, tombstonedIds = new Set()) {
  const merged = {
    settings: { ...DEFAULT_SETTINGS, ...(cloud.settings ?? {}) },
    goals: [],
    tasks: [],
    habits: [],
    transactions: [],
  };

  for (const collection of SYNC_COLLECTIONS) {
    const cloudItems = cloud[collection] ?? [];
    const cloudIds = new Set(cloudItems.map((item) => item.id));
    merged[collection] = [
      ...cloudItems,
      ...(local[collection] ?? []).filter(
        (item) => !cloudIds.has(item.id) && !tombstonedIds.has(`${collection}:${item.id}`),
      ),
    ];
  }

  return merged;
}

/** True when every record is sample data (or there are none). */
export function isSeedOnly(data) {
  return SYNC_COLLECTIONS.every((collection) =>
    (data[collection] ?? []).every((item) => String(item.id).startsWith('seed-')),
  );
}

/** Latest server timestamp among rows, as an ISO string, or null when there are no rows. */
export function maxUpdatedAt(rows) {
  let best = null;
  let bestTime = -Infinity;
  for (const row of rows ?? []) {
    if (typeof row.updated_at !== 'string') continue;
    const time = Date.parse(row.updated_at);
    if (Number.isNaN(time)) continue;
    if (time > bestTime || (time === bestTime && row.updated_at > best)) {
      best = row.updated_at;
      bestTime = time;
    }
  }
  return best;
}
