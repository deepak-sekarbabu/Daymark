import { describe, expect, it } from 'vitest';
import {
  SYNC_EPOCH,
  applyRowsToBase,
  diffIsEmpty,
  diffWorkspace,
  emptyBase,
  isSeedOnly,
  maxUpdatedAt,
  mergeCloudAndLocal,
  mergePulledRows,
  stableStringify,
} from './sync';
import { workspaceFromRows } from './cloudSync';

const T0 = '2026-12-31T10:00:00.000Z';
const T1 = '2026-12-31T12:30:00.000Z';

function workspace(overrides = {}) {
  return {
    settings: { name: 'Asha', currency: 'INR' },
    goals: [],
    tasks: [],
    habits: [],
    transactions: [],
    ...overrides,
  };
}

function row(collection, id, data, extra = {}) {
  return { collection, id, data, updated_at: T1, deleted_at: null, ...extra };
}

const taskA = { id: 'task-1', title: 'Morning run', done: false };
const taskB = { id: 'task-2', title: 'Read 20 pages', done: false };

describe('stableStringify', () => {
  it('ignores object key order at every depth', () => {
    const a = { b: 1, a: { y: [1, { q: 2, p: 3 }], x: 'hi' } };
    const b = { a: { x: 'hi', y: [1, { p: 3, q: 2 }] }, b: 1 };
    expect(stableStringify(a)).toBe(stableStringify(b));
  });

  it('still notices real differences', () => {
    expect(stableStringify({ a: 1 })).not.toBe(stableStringify({ a: 2 }));
    expect(stableStringify({ a: [1, 2] })).not.toBe(stableStringify({ a: [2, 1] }));
  });
});

describe('diffWorkspace', () => {
  it('treats everything as new when base is null', () => {
    const current = workspace({ tasks: [taskA], goals: [{ id: 'goal-1' }] });
    const diff = diffWorkspace(null, current);
    expect(diff.upserts.tasks).toEqual([taskA]);
    expect(diff.upserts.goals).toEqual([{ id: 'goal-1' }]);
    expect(diff.upserts.habits).toEqual([]);
    expect(diff.deletes.tasks).toEqual([]);
    expect(diff.settings).toEqual(current.settings);
    expect(diffIsEmpty(diff)).toBe(false);
  });

  it('reports nothing when the workspace matches the base (ignoring key order)', () => {
    const base = workspace({ tasks: [{ done: false, title: 'Morning run', id: 'task-1' }] });
    const current = workspace({ tasks: [taskA] });
    expect(diffIsEmpty(diffWorkspace(base, current))).toBe(true);
  });

  it('classifies new, changed and deleted records', () => {
    const base = workspace({ tasks: [taskA, taskB] });
    const current = workspace({
      tasks: [{ ...taskA, done: true }, { id: 'task-3', title: 'New', done: false }],
    });
    const diff = diffWorkspace(base, current);
    expect(diff.upserts.tasks.map((item) => item.id)).toEqual(['task-1', 'task-3']);
    expect(diff.deletes.tasks).toEqual(['task-2']);
    expect(diff.settings).toBeNull();
  });

  it('pushes settings only when they changed', () => {
    const base = workspace();
    const changed = workspace({ settings: { name: 'Asha', currency: 'USD' } });
    expect(diffWorkspace(base, changed).settings).toEqual({ name: 'Asha', currency: 'USD' });
    expect(diffWorkspace(base, workspace()).settings).toBeNull();
  });

  it('always pushes settings when the base has none yet', () => {
    const diff = diffWorkspace(emptyBase(), workspace());
    expect(diff.settings).toEqual({ name: 'Asha', currency: 'INR' });
  });
});

describe('applyRowsToBase', () => {
  it('applies live rows, removes tombstones and ignores unknown collections', () => {
    const base = workspace({ tasks: [taskA] });
    const next = applyRowsToBase(base, [
      row('tasks', 'task-1', { ...taskA, done: true }),
      row('tasks', 'task-2', taskB),
      row('tasks', 'task-3', null, { deleted_at: T1 }),
      row('stray', 'x', { id: 'x' }),
      row('settings', 'settings', { name: 'Dev', currency: 'EUR' }),
    ]);
    expect(next.tasks).toEqual([{ ...taskA, done: true }, taskB]);
    expect(next.settings).toEqual({ name: 'Dev', currency: 'EUR' });
  });

  it('does not mutate the base it was given', () => {
    const base = workspace({ tasks: [taskA] });
    applyRowsToBase(base, [row('tasks', 'task-1', null, { deleted_at: T1 })]);
    expect(base.tasks).toEqual([taskA]);
  });
});

describe('mergePulledRows', () => {
  it('applies server records when the local copy has no unsynced edits', () => {
    const base = workspace({ tasks: [taskA] });
    const current = workspace({ tasks: [taskA] });
    const rows = [row('tasks', 'task-1', { ...taskA, title: 'From phone' })];

    const { data, base: nextBase } = mergePulledRows(current, base, rows);
    expect(data.tasks).toEqual([{ ...taskA, title: 'From phone' }]);
    expect(nextBase.tasks).toEqual([{ ...taskA, title: 'From phone' }]);
  });

  it('keeps a pending local edit and still records the server value in the base', () => {
    const base = workspace({ tasks: [taskA] });
    const localEdit = { ...taskA, done: true };
    const current = workspace({ tasks: [localEdit] });
    const serverEdit = { ...taskA, title: 'From phone' };

    const { data, base: nextBase } = mergePulledRows(current, base, [row('tasks', 'task-1', serverEdit)]);
    expect(data.tasks).toEqual([localEdit]);
    expect(nextBase.tasks).toEqual([serverEdit]);
  });

  it('removes records deleted on another device, even with pending local edits', () => {
    const base = workspace({ tasks: [taskA] });
    const current = workspace({ tasks: [{ ...taskA, done: true }] });

    const { data, base: nextBase } = mergePulledRows(current, base, [
      row('tasks', 'task-1', null, { deleted_at: T1 }),
    ]);
    expect(data.tasks).toEqual([]);
    expect(nextBase.tasks).toEqual([]);
  });

  it('adds records created on another device', () => {
    const base = workspace();
    const current = workspace();
    const { data } = mergePulledRows(current, base, [row('goals', 'goal-9', { id: 'goal-9' })]);
    expect(data.goals).toEqual([{ id: 'goal-9' }]);
  });

  it('applies server settings unless local settings are pending', () => {
    const cloudSettings = { name: 'Dev', currency: 'USD' };
    const base = workspace();
    const settled = mergePulledRows(workspace(), base, [
      row('settings', 'settings', cloudSettings),
    ]);
    expect(settled.data.settings).toEqual(cloudSettings);
    expect(settled.base.settings).toEqual(cloudSettings);

    const localChanged = workspace({ settings: { name: 'Asha', currency: 'EUR' } });
    const pending = mergePulledRows(localChanged, base, [
      row('settings', 'settings', cloudSettings),
    ]);
    expect(pending.data.settings).toEqual({ name: 'Asha', currency: 'EUR' });
    expect(pending.base.settings).toEqual(cloudSettings);
  });
});

describe('mergeCloudAndLocal', () => {
  it('lets the cloud win on matching ids and adds device-only records', () => {
    const local = workspace({
      settings: { name: 'Local', currency: 'EUR' },
      tasks: [{ ...taskA, title: 'Local title' }, taskB],
    });
    const cloud = workspace({
      settings: { name: 'Cloud', currency: 'USD' },
      tasks: [{ ...taskA, title: 'Cloud title' }],
    });
    const merged = mergeCloudAndLocal(local, cloud);
    expect(merged.settings).toEqual({ name: 'Cloud', currency: 'USD' });
    expect(merged.tasks).toEqual([{ ...taskA, title: 'Cloud title' }, taskB]);
  });

  it('does not resurrect records that were deleted in the cloud', () => {
    const local = workspace({ tasks: [taskA] });
    const cloud = workspace();
    const merged = mergeCloudAndLocal(local, cloud, new Set(['tasks:task-1']));
    expect(merged.tasks).toEqual([]);
  });
});

describe('isSeedOnly', () => {
  it('is true for empty or all-sample workspaces', () => {
    expect(isSeedOnly(workspace())).toBe(true);
    expect(isSeedOnly(workspace({ tasks: [{ id: 'seed-task-1' }] }))).toBe(true);
  });

  it('is false as soon as one real record exists', () => {
    expect(isSeedOnly(workspace({ tasks: [{ id: 'seed-task-1' }, taskA] }))).toBe(false);
  });
});

describe('maxUpdatedAt', () => {
  it('returns the latest timestamp or null', () => {
    expect(maxUpdatedAt([])).toBeNull();
    expect(
      maxUpdatedAt([
        { updated_at: T0 },
        { updated_at: T1 },
        { updated_at: '2026-12-31T11:00:00.000Z' },
        { updated_at: null },
      ]),
    ).toBe(T1);
  });

  it('uses the epoch as the starting point', () => {
    expect(SYNC_EPOCH).toBe('1970-01-01T00:00:00.000Z');
  });
});

describe('workspaceFromRows', () => {
  it('builds a workspace, a tombstone set and the latest timestamp', () => {
    const rows = [
      row('tasks', 'task-1', taskA, { updated_at: T0 }),
      row('tasks', 'task-2', null, { deleted_at: T1 }),
      row('goals', 'goal-1', { id: 'goal-1', title: 'Ship it' }),
      row('settings', 'settings', { name: 'Dev', currency: 'USD' }),
      row('unknown', 'x', { id: 'x' }),
    ];
    const snapshot = workspaceFromRows(rows);
    expect(snapshot.data.tasks).toEqual([taskA]);
    expect(snapshot.data.goals).toEqual([{ id: 'goal-1', title: 'Ship it' }]);
    expect(snapshot.data.settings).toEqual({ name: 'Dev', currency: 'USD' });
    expect(snapshot.tombstonedIds.has('tasks:task-2')).toBe(true);
    expect(snapshot.tombstonedIds.size).toBe(1);
    expect(snapshot.maxUpdatedAt).toBe(T1);
  });

  it('falls back to default settings when no settings row exists', () => {
    const snapshot = workspaceFromRows([]);
    expect(snapshot.data.settings).toEqual({ name: '', currency: 'INR' });
    expect(snapshot.maxUpdatedAt).toBeNull();
  });
});
