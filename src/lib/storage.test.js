import { afterEach, describe, expect, it } from 'vitest';
import { STORAGE_KEYS } from './constants';
import { createEmptyData } from './seed';
import {
  getInitialTheme,
  loadStoredData,
  readPreference,
  removePreference,
  saveStoredData,
  writePreference,
} from './storage';
import { loadSyncMeta, saveSyncMeta } from './syncMetadata';

function installWindow({ initial = {}, failSetItem = null } = {}) {
  const map = new Map(Object.entries(initial));
  const localStorage = {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => {
      if (failSetItem) throw failSetItem;
      map.set(key, String(value));
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
  globalThis.window = { localStorage };
  return { map, localStorage };
}

afterEach(() => {
  delete globalThis.window;
});

describe('persisted data', () => {
  it('reports empty storage on first launch', () => {
    installWindow();
    expect(loadStoredData()).toEqual({ status: 'empty' });
  });

  it('saves and reloads a valid workspace', () => {
    installWindow();
    const data = createEmptyData({ name: 'Asha', currency: 'USD' });
    data.goals.push({
      id: 'g1',
      title: 'Learn to swim',
      category: 'personal',
      targetDate: '2027-06-01',
      notes: '',
      milestones: [{ id: 'm1', text: 'Book lessons', done: false }],
      createdAt: '2027-01-01T00:00:00.000Z',
    });

    expect(saveStoredData(data)).toEqual({ ok: true });
    const loaded = loadStoredData();
    expect(loaded.status).toBe('ok');
    expect(loaded.data).toEqual(data);
  });

  it('flags corrupted JSON and schema-invalid stored data as invalid', () => {
    installWindow({ initial: { [STORAGE_KEYS.data]: '{not json' } });
    const broken = loadStoredData();
    expect(broken.status).toBe('invalid');
    expect(broken.errors.length).toBeGreaterThan(0);

    installWindow({
      initial: { [STORAGE_KEYS.data]: JSON.stringify({ version: 1, goals: [], tasks: [] }) },
    });
    const incomplete = loadStoredData();
    expect(incomplete.status).toBe('invalid');
    expect(incomplete.errors).toContain('"habits" must be a list.');
    expect(incomplete.errors).toContain('"transactions" must be a list.');
  });

  it('explains a full or blocked storage instead of throwing', () => {
    const full = Object.assign(new Error('full'), { name: 'QuotaExceededError' });
    installWindow({ failSetItem: full });
    const fullResult = saveStoredData(createEmptyData());
    expect(fullResult.ok).toBe(false);
    expect(fullResult.error).toMatch(/storage is full/i);

    installWindow({ failSetItem: new Error('denied') });
    const blocked = saveStoredData(createEmptyData());
    expect(blocked.ok).toBe(false);
    expect(blocked.error).toMatch(/blocking local storage/i);

    expect(loadStoredData()).toEqual({ status: 'empty' });
  });
});

describe('preferences', () => {
  it('reads, writes and removes string preferences', () => {
    installWindow();
    expect(readPreference('missing')).toBeNull();
    expect(writePreference('daymark:theme', 'dark')).toBe(true);
    expect(readPreference('daymark:theme')).toBe('dark');
    removePreference('daymark:theme');
    expect(readPreference('daymark:theme')).toBeNull();
  });

  it('survives a localStorage that throws', () => {
    globalThis.window = {
      localStorage: {
        getItem: () => {
          throw new Error('blocked');
        },
        setItem: () => {
          throw new Error('blocked');
        },
        removeItem: () => {
          throw new Error('blocked');
        },
      },
    };
    expect(readPreference('x')).toBeNull();
    expect(writePreference('x', '1')).toBe(false);
    expect(() => removePreference('x')).not.toThrow();
  });

  it('restores a saved theme, otherwise follows the system preference', () => {
    installWindow({ initial: { [STORAGE_KEYS.theme]: 'dark' } });
    expect(getInitialTheme()).toBe('dark');

    installWindow({ initial: { [STORAGE_KEYS.theme]: 'light' } });
    expect(getInitialTheme()).toBe('light');

    installWindow();
    globalThis.window.matchMedia = () => ({ matches: true });
    expect(getInitialTheme()).toBe('dark');
    globalThis.window.matchMedia = () => ({ matches: false });
    expect(getInitialTheme()).toBe('light');

    installWindow({ initial: { [STORAGE_KEYS.theme]: 'sepia' } });
    expect(getInitialTheme()).toBe('light');
  });
});

describe('sync metadata', () => {
  const meta = {
    userId: 'user-1',
    lastPulledAt: '2027-01-01T10:00:00.000Z',
    syncedAt: '2027-01-01T10:05:00.000Z',
    base: {
      settings: { name: 'Asha', currency: 'INR' },
      goals: [],
      tasks: [],
      habits: [],
      transactions: [],
    },
  };

  it('saves and reloads the account checkpoint', () => {
    const { map } = installWindow();

    expect(loadSyncMeta()).toBeNull();
    expect(saveSyncMeta(meta)).toBe(true);
    expect(JSON.parse(map.get(STORAGE_KEYS.sync))).toEqual(meta);
    expect(loadSyncMeta()).toEqual(meta);
  });

  it('treats corrupt or incomplete checkpoints as missing', () => {
    installWindow({ initial: { [STORAGE_KEYS.sync]: '{not json' } });
    expect(loadSyncMeta()).toBeNull();

    installWindow({
      initial: { [STORAGE_KEYS.sync]: JSON.stringify({ userId: 'user-1' }) },
    });
    expect(loadSyncMeta()).toBeNull();
  });

  it('normalizes missing checkpoint timestamps', () => {
    installWindow({
      initial: {
        [STORAGE_KEYS.sync]: JSON.stringify({
          userId: 'user-1',
          base: meta.base,
        }),
      },
    });

    expect(loadSyncMeta()).toEqual({
      ...meta,
      lastPulledAt: '1970-01-01T00:00:00.000Z',
      syncedAt: null,
    });
  });

  it('reports checkpoint write failure', () => {
    installWindow({ failSetItem: new Error('blocked') });
    expect(saveSyncMeta(meta)).toBe(false);
  });
});
