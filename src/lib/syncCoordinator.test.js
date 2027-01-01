import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEmptyData } from './seed';
import { createSyncCoordinator } from './syncCoordinator';
import { emptyBase } from './sync';

const USER = { user: { id: 'user-1' } };
const TASK = {
  id: 'task-1',
  title: 'Plan the week',
  date: '2027-01-15',
  time: '',
  priority: 'medium',
  done: false,
  createdAt: '2027-01-01T00:00:00.000Z',
};
const CLOUD_TASK = { ...TASK, id: 'task-cloud', title: 'Cloud task' };

function workspace(tasks = []) {
  return { ...createEmptyData(), tasks };
}

function setup({
  local = workspace(),
  meta = null,
  cloudData = workspace(),
  fetchSnapshot = async () => ({
    data: cloudData,
    tombstonedIds: new Set(),
    maxUpdatedAt: null,
  }),
  rows = [],
  fetchRows = async () => rows,
  save = () => true,
  pushChanges = async () => {},
} = {}) {
  let current = local;
  let storedMeta = meta;
  const calls = { pushes: [], fetchRows: 0, replacements: [] };
  const coordinator = createSyncCoordinator({
    configured: true,
    cloud: {
      fetchWorkspaceSnapshot: fetchSnapshot,
      fetchRowsSince: async (...args) => {
        calls.fetchRows += 1;
        return fetchRows(...args);
      },
      pushChanges: async (...args) => {
        calls.pushes.push(args);
        return pushChanges(...args);
      },
    },
    metadata: {
      load: () => storedMeta,
      save: (next) => {
        if (!save(next)) return false;
        storedMeta = next;
        return true;
      },
    },
    workspace: {
      refresh: () => current,
      getCurrent: () => current,
      replace: (next) => {
        current = next;
        calls.replacements.push(next);
      },
    },
  });
  coordinator.setSession(USER);

  return {
    coordinator,
    calls,
    get current() {
      return current;
    },
    setCurrent(next) {
      current = next;
    },
    get meta() {
      return storedMeta;
    },
  };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('sync coordinator', () => {
  it('uploads the local workspace when the account is empty', async () => {
    const state = setup({ local: workspace([TASK]) });

    await state.coordinator.runSync();

    expect(state.calls.pushes).toHaveLength(1);
    expect(state.calls.pushes[0][1].upserts.tasks).toEqual([TASK]);
    expect(state.meta.userId).toBe('user-1');
    expect(state.coordinator.getSnapshot().status).toBe('synced');
  });

  it('adopts cloud data when local data is only starter data', async () => {
    const seedTask = { ...TASK, id: 'seed-task-1' };
    const state = setup({
      local: workspace([seedTask]),
      cloudData: workspace([CLOUD_TASK]),
    });

    await state.coordinator.runSync();

    expect(state.current.tasks).toEqual([CLOUD_TASK]);
    expect(state.calls.pushes).toHaveLength(0);
    expect(state.calls.replacements).toHaveLength(1);
    expect(state.coordinator.getSnapshot().status).toBe('synced');
  });

  it('asks before combining real local and cloud data, then pushes device-only records', async () => {
    const state = setup({
      local: workspace([TASK]),
      cloudData: workspace([CLOUD_TASK]),
    });

    await state.coordinator.runSync();
    expect(state.coordinator.getSnapshot().status).toBe('needs-choice');
    expect(state.calls.pushes).toHaveLength(0);

    await state.coordinator.resolveFirstSync('merge');

    expect(state.current.tasks).toEqual([CLOUD_TASK, TASK]);
    expect(state.calls.pushes).toHaveLength(1);
    expect(state.calls.pushes[0][1].upserts.tasks).toEqual([TASK]);
    expect(state.coordinator.getSnapshot().status).toBe('synced');
  });

  it('serializes overlapping sync requests and runs once more afterward', async () => {
    vi.useFakeTimers();
    let releaseFirstPush;
    let activePushes = 0;
    let maxActivePushes = 0;
    let pushCount = 0;
    const state = setup({
      local: workspace([TASK]),
      meta: {
        userId: 'user-1',
        lastPulledAt: '2027-01-01T00:00:00.000Z',
        syncedAt: null,
        base: emptyBase(),
      },
      pushChanges: async () => {
        pushCount += 1;
        activePushes += 1;
        maxActivePushes = Math.max(maxActivePushes, activePushes);
        if (pushCount === 1) await new Promise((resolve) => { releaseFirstPush = resolve; });
        activePushes -= 1;
      },
    });

    const firstRun = state.coordinator.runSync();
    await vi.waitFor(() => expect(releaseFirstPush).toBeTypeOf('function'));
    await state.coordinator.runSync();
    expect(maxActivePushes).toBe(1);
    releaseFirstPush();
    await firstRun;
    await vi.advanceTimersByTimeAsync(250);

    expect(maxActivePushes).toBe(1);
    expect(pushCount).toBe(2);
  });

  it('reports cloud failure without changing the local workspace', async () => {
    const local = workspace([TASK]);
    const state = setup({
      local,
      meta: {
        userId: 'user-1',
        lastPulledAt: '2027-01-01T00:00:00.000Z',
        syncedAt: null,
        base: emptyBase(),
      },
      pushChanges: async () => {
        throw new Error('Cloud unavailable');
      },
    });

    await state.coordinator.runSync();

    expect(state.current).toBe(local);
    expect(state.coordinator.getSnapshot()).toMatchObject({
      error: 'Cloud unavailable',
      status: 'error',
    });
  });

  it('keeps local edits made while a cloud pull is in flight', async () => {
    const editedTask = { ...TASK, title: 'Edited during sync' };
    let finishPull;
    const state = setup({
      local: workspace([TASK]),
      meta: {
        userId: 'user-1',
        lastPulledAt: '2027-01-01T00:00:00.000Z',
        syncedAt: null,
        base: workspace([TASK]),
      },
      fetchRows: () => new Promise((resolve) => { finishPull = resolve; }),
    });
    const run = state.coordinator.runSync();
    expect(finishPull).toBeTypeOf('function');

    state.setCurrent(workspace([editedTask]));
    finishPull([
      {
        collection: 'tasks',
        id: TASK.id,
        data: { ...TASK, title: 'Edited on another device' },
        updated_at: '2027-01-02T00:00:00.000Z',
        deleted_at: null,
      },
    ]);
    await run;

    expect(state.current.tasks).toEqual([editedTask]);
    expect(state.coordinator.getSnapshot().status).toBe('synced');
  });

  it('reports checkpoint failure without replacing local data', async () => {
    const local = workspace([TASK]);
    const state = setup({
      local,
      meta: {
        userId: 'user-1',
        lastPulledAt: '2027-01-01T00:00:00.000Z',
        syncedAt: null,
        base: emptyBase(),
      },
      save: () => false,
    });

    await state.coordinator.runSync();

    expect(state.current).toBe(local);
    expect(state.coordinator.getSnapshot()).toMatchObject({
      error: 'Could not save sync progress in this browser.',
      status: 'error',
    });
  });

  it('discards an in-flight snapshot when the signed-in account changes', async () => {
    const local = workspace([TASK]);
    let finishSnapshot;
    const state = setup({
      local,
      fetchSnapshot: () => new Promise((resolve) => { finishSnapshot = resolve; }),
    });
    const run = state.coordinator.runSync();
    expect(finishSnapshot).toBeTypeOf('function');

    state.coordinator.setSession({ user: { id: 'user-2' } });
    finishSnapshot({
      data: workspace([CLOUD_TASK]),
      tombstonedIds: new Set(),
      maxUpdatedAt: null,
    });
    await run;

    expect(state.current).toBe(local);
    expect(state.coordinator.getSnapshot()).toMatchObject({
      pendingChoice: null,
      status: 'loading',
    });
  });
});
