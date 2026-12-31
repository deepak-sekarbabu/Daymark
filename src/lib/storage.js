import { STORAGE_KEYS } from './constants';
import { BACKUP_VERSION, validateBackup } from './schema';

export function loadStoredData() {
  if (typeof window === 'undefined') return { status: 'empty' };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.data);
    if (raw === null) return { status: 'empty' };
    const result = validateBackup(JSON.parse(raw));
    if (!result.ok) return { status: 'invalid', errors: result.errors };
    return { status: 'ok', data: result.data };
  } catch {
    return { status: 'invalid', errors: ['Saved data could not be read from this browser.'] };
  }
}

export function saveStoredData(data) {
  if (typeof window === 'undefined') return { ok: false, error: 'Browser storage is unavailable.' };
  try {
    window.localStorage.setItem(
      STORAGE_KEYS.data,
      JSON.stringify({ version: BACKUP_VERSION, ...data }),
    );
    return { ok: true };
  } catch (error) {
    const full = error?.name === 'QuotaExceededError' || error?.code === 22;
    return {
      ok: false,
      error: full
        ? 'Browser storage is full. Export a backup and remove some old items.'
        : 'This browser is blocking local storage. Changes will be lost when you close the tab.',
    };
  }
}

export function readPreference(key) {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writePreference(key, value) {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function removePreference(key) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // A blocked storage API should never stop the UI from responding.
  }
}

const SYNC_EPOCH = '1970-01-01T00:00:00.000Z';

/** Last synced snapshot for one account: { userId, lastPulledAt, syncedAt, base }. */
export function loadSyncMeta() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.sync);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || typeof parsed.userId !== 'string') return null;
    if (!parsed.base || typeof parsed.base !== 'object') return null;
    return {
      userId: parsed.userId,
      lastPulledAt: typeof parsed.lastPulledAt === 'string' ? parsed.lastPulledAt : SYNC_EPOCH,
      syncedAt: typeof parsed.syncedAt === 'string' ? parsed.syncedAt : null,
      base: parsed.base,
    };
  } catch {
    return null;
  }
}

export function saveSyncMeta(meta) {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(STORAGE_KEYS.sync, JSON.stringify(meta));
    return true;
  } catch {
    return false;
  }
}

export function getInitialTheme() {
  const stored = readPreference(STORAGE_KEYS.theme);
  if (stored === 'light' || stored === 'dark') return stored;
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}
