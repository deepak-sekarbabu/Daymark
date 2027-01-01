import { DEFAULT_SETTINGS } from './constants';
import {
  SYNC_COLLECTIONS,
  SYNC_EPOCH,
  diffIsEmpty,
  diffWorkspace,
  emptyBase,
  isSeedOnly,
  maxUpdatedAt,
  mergeCloudAndLocal,
  mergePulledRows,
  stableStringify,
} from './sync';
import { validateBackup } from './schema';

function cloudHasData(data) {
  const settings = data.settings ?? DEFAULT_SETTINGS;
  return (
    SYNC_COLLECTIONS.some((collection) => (data[collection] ?? []).length > 0) ||
    Boolean(settings.name) ||
    settings.currency !== DEFAULT_SETTINGS.currency
  );
}

function normalize(data) {
  const checked = validateBackup(data);
  if (!checked.ok) throw new Error(`Cloud data failed validation: ${checked.errors[0]}`);
  return checked.data;
}

export function createSyncCoordinator({ cloud, metadata, workspace, configured, initialError = '' }) {
  let snapshot = {
    status: configured ? 'loading' : 'unconfigured',
    error: initialError,
    lastSyncedAt: null,
    pendingChoice: null,
  };
  let activeSession = null;
  let running = false;
  let runAgain = false;
  const listeners = new Set();

  const getSnapshot = () => snapshot;
  const subscribe = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  const update = (patch) => {
    snapshot = { ...snapshot, ...patch };
    listeners.forEach((listener) => listener());
  };

  async function saveMetadata(value) {
    if ((await metadata.save(value)) !== true) {
      throw new Error('Could not save sync progress in this browser.');
    }
  }

  function setSession(session) {
    const previousUserId = activeSession?.user?.id ?? null;
    activeSession = session;
    const userId = session?.user?.id ?? null;

    if (!userId) {
      update({ status: 'signed-out', pendingChoice: null });
      return;
    }

    if (previousUserId !== userId) {
      const meta = metadata.load();
      update({
        status: 'loading',
        error: '',
        pendingChoice: null,
        lastSyncedAt: meta?.userId === userId ? meta.syncedAt ?? null : null,
      });
    } else {
      update({ error: '' });
    }
  }

  function setOffline() {
    if (!snapshot.pendingChoice) update({ status: 'offline' });
  }

  function clearError() {
    update({ error: '' });
  }

  function hasLocalChanges(data) {
    const userId = activeSession?.user?.id;
    if (!userId || snapshot.pendingChoice) return false;
    const meta = metadata.load();
    return Boolean(meta?.userId === userId && !diffIsEmpty(diffWorkspace(meta.base, data)));
  }

  function isCurrentUser(userId) {
    return activeSession?.user?.id === userId;
  }

  async function runSync(override) {
    if (!configured) return;
    const active = activeSession;
    if (!active?.user) {
      update({ status: 'signed-out' });
      return;
    }
    if (snapshot.pendingChoice) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setOffline();
      return;
    }
    if (running) {
      runAgain = true;
      return;
    }

    running = true;
    update({ status: 'syncing', error: '' });

    try {
      const userId = active.user.id;
      let meta = metadata.load();
      if (!meta || meta.userId !== userId) meta = null;

      if (!meta) {
        const cloudSnapshot = await cloud.fetchWorkspaceSnapshot();
        if (!isCurrentUser(userId)) return;
        if (cloudHasData(cloudSnapshot.data)) {
          const current = override ?? workspace.refresh();
          if (!isSeedOnly(current)) {
            update({
              pendingChoice: {
                userId,
                cloud: cloudSnapshot.data,
                tombstonedIds: cloudSnapshot.tombstonedIds,
                maxUpdatedAt: cloudSnapshot.maxUpdatedAt,
              },
              status: 'needs-choice',
            });
            return;
          }

          const adopted = normalize(cloudSnapshot.data);
          const syncedAt = new Date().toISOString();
          await saveMetadata({
            userId,
            lastPulledAt: cloudSnapshot.maxUpdatedAt ?? SYNC_EPOCH,
            syncedAt,
            base: cloudSnapshot.data,
          });
          if (!isCurrentUser(userId)) return;
          workspace.replace(adopted);
          update({ lastSyncedAt: syncedAt, status: 'synced' });
          return;
        }

        meta = { userId, lastPulledAt: SYNC_EPOCH, syncedAt: null, base: emptyBase() };
      }

      const current = override ?? workspace.refresh();
      const diff = diffWorkspace(meta.base, current);
      if (!diffIsEmpty(diff)) {
        await cloud.pushChanges(userId, diff, new Date().toISOString());
        if (!isCurrentUser(userId)) return;
      }

      const rows = await cloud.fetchRowsSince(meta.lastPulledAt);
      if (!isCurrentUser(userId)) return;
      const latest = workspace.getCurrent();
      const { data: merged, base } = mergePulledRows(latest, meta.base, rows);
      const clean = normalize(merged);
      const syncedAt = new Date().toISOString();
      await saveMetadata({
        userId,
        lastPulledAt: maxUpdatedAt(rows) ?? meta.lastPulledAt,
        syncedAt,
        base,
      });
      if (!isCurrentUser(userId)) return;

      if (stableStringify(clean) !== stableStringify(latest)) workspace.replace(clean);
      update({ lastSyncedAt: syncedAt, status: 'synced' });
    } catch (err) {
      const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
      update({
        error: err?.message || 'Sync failed.',
        status: offline ? 'offline' : 'error',
      });
    } finally {
      running = false;
      if (runAgain) {
        runAgain = false;
        setTimeout(() => {
          void runSync();
        }, 250);
      }
    }
  }

  async function resolveFirstSync(mode) {
    const pending = snapshot.pendingChoice;
    const active = activeSession;
    if (!pending || !active?.user || pending.userId !== active.user.id) return;
    if (mode !== 'cloud' && mode !== 'merge') return;
    const userId = active.user.id;

    try {
      const nextData =
        mode === 'cloud'
          ? pending.cloud
          : mergeCloudAndLocal(workspace.getCurrent(), pending.cloud, pending.tombstonedIds);
      const clean = normalize(nextData);
      const syncedAt = new Date().toISOString();
      await saveMetadata({
        userId,
        lastPulledAt: pending.maxUpdatedAt ?? SYNC_EPOCH,
        syncedAt,
        base: pending.cloud,
      });
      if (!isCurrentUser(userId)) return;
      workspace.replace(clean);
      update({ pendingChoice: null, lastSyncedAt: syncedAt, error: '' });

      if (mode === 'cloud') {
        update({ status: 'synced' });
        return;
      }
      await runSync(clean);
    } catch (err) {
      update({
        error: err?.message || 'Cloud data failed validation.',
        status: 'error',
      });
    }
  }

  return {
    getSnapshot,
    subscribe,
    setSession,
    setOffline,
    clearError,
    hasLocalChanges,
    runSync,
    resolveFirstSync,
  };
}
