import { STORAGE_KEYS } from './constants';
import { SYNC_EPOCH } from './sync';

/** Checkpoint for one account: { userId, lastPulledAt, syncedAt, base }. */
export function loadSyncMeta() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.sync);
    if (raw === null) return null;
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
