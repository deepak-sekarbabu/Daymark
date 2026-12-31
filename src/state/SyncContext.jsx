import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from './AppContext';
import { DEFAULT_SETTINGS } from '../lib/constants';
import { authRedirectError, isCloudConfigured, supabase } from '../lib/supabase';
import { fetchRowsSince, fetchWorkspaceSnapshot, pushChanges } from '../lib/cloudSync';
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
} from '../lib/sync';
import { loadStoredData, loadSyncMeta, saveSyncMeta } from '../lib/storage';
import { validateBackup } from '../lib/schema';

const SyncContext = createContext(null);

const SYNC_DEBOUNCE_MS = 1500;
const SYNC_INTERVAL_MS = 60_000;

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

export function SyncProvider({ children }) {
  const { data, replaceData } = useApp();
  const [session, setSession] = useState(null);
  const [status, setStatus] = useState(isCloudConfigured ? 'loading' : 'unconfigured');
  const [error, setError] = useState(authRedirectError);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [pendingChoice, setPendingChoice] = useState(null);

  const dataRef = useRef(data);
  const sessionRef = useRef(null);
  const pendingRef = useRef(null);
  const replaceRef = useRef(replaceData);
  const runningRef = useRef(false);
  const againRef = useRef(false);
  const runRef = useRef(null);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);
  useEffect(() => {
    replaceRef.current = replaceData;
  }, [replaceData]);

  const updatePending = useCallback((next) => {
    pendingRef.current = next;
    setPendingChoice(next);
  }, []);

  // Auth session: restore on load and follow sign-in / sign-out / token refresh.
  useEffect(() => {
    if (!isCloudConfigured || !supabase) return undefined;
    let cancelled = false;

    supabase.auth.getSession().then(({ data: result }) => {
      if (cancelled) return;
      const next = result.session ?? null;
      sessionRef.current = next;
      setSession(next);
      if (next) setError('');
      else setStatus('signed-out');
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      const next = nextSession ?? null;
      sessionRef.current = next;
      setSession(next);
      if (next) {
        setError('');
      } else {
        updatePending(null);
        setStatus('signed-out');
      }
    });

    return () => {
      cancelled = true;
      subscription.subscription.unsubscribe();
    };
  }, [updatePending]);

  const runSync = useCallback(
    async (override) => {
      if (!isCloudConfigured || !supabase) return;
      const active = sessionRef.current;
      if (!active?.user) {
        setStatus('signed-out');
        return;
      }
      if (pendingRef.current) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setStatus('offline');
        return;
      }
      if (runningRef.current) {
        againRef.current = true;
        return;
      }

      runningRef.current = true;
      setStatus('syncing');
      setError('');

      try {
        const userId = active.user.id;
        let meta = loadSyncMeta();
        if (!meta || meta.userId !== userId) meta = null;

        if (!meta) {
          // First sync for this account on this device.
          const snapshot = await fetchWorkspaceSnapshot(supabase);
          if (cloudHasData(snapshot.data)) {
            if (!isSeedOnly(override ?? dataRef.current)) {
              updatePending({
                userId,
                cloud: snapshot.data,
                tombstonedIds: snapshot.tombstonedIds,
                maxUpdatedAt: snapshot.maxUpdatedAt,
              });
              setStatus('needs-choice');
              return;
            }
            // This device only has sample data: adopt the account copy.
            const adopted = normalize(snapshot.data);
            const syncedAt = new Date().toISOString();
            saveSyncMeta({
              userId,
              lastPulledAt: snapshot.maxUpdatedAt ?? SYNC_EPOCH,
              syncedAt,
              base: snapshot.data,
            });
            setLastSyncedAt(syncedAt);
            dataRef.current = adopted;
            replaceRef.current(adopted);
            setStatus('synced');
            return;
          }
          // Empty account: start from an empty base so everything on this device uploads.
          meta = { userId, lastPulledAt: SYNC_EPOCH, syncedAt: null, base: emptyBase() };
        }

        // Every tab saves to localStorage on each change, so the stored copy is the freshest one
        // across tabs. Using it prevents a stale tab from "deleting" a record another tab added.
        let current = override ?? dataRef.current;
        if (!override) {
          const stored = loadStoredData();
          if (stored.status === 'ok') {
            current = stored.data;
            if (stableStringify(stored.data) !== stableStringify(dataRef.current)) {
              dataRef.current = stored.data;
              replaceRef.current(stored.data);
            }
          }
        }
        const diff = diffWorkspace(meta.base, current);
        if (!diffIsEmpty(diff)) {
          await pushChanges(supabase, userId, diff, new Date().toISOString());
        }

        const rows = await fetchRowsSince(supabase, meta.lastPulledAt);
        const latest = override ?? dataRef.current;
        const { data: merged, base } = mergePulledRows(latest, meta.base, rows);
        const clean = normalize(merged);

        const syncedAt = new Date().toISOString();
        saveSyncMeta({
          userId,
          lastPulledAt: maxUpdatedAt(rows) ?? meta.lastPulledAt,
          syncedAt,
          base,
        });
        setLastSyncedAt(syncedAt);
        if (stableStringify(clean) !== stableStringify(latest)) {
          dataRef.current = clean;
          replaceRef.current(clean);
        }
        setStatus('synced');
      } catch (err) {
        const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
        setError(err?.message || 'Sync failed.');
        setStatus(offline ? 'offline' : 'error');
      } finally {
        runningRef.current = false;
        if (againRef.current) {
          againRef.current = false;
          window.setTimeout(() => runRef.current?.(), 250);
        }
      }
    },
    [updatePending],
  );
  runRef.current = runSync;

  // Sync on sign-in, when the network returns, when the tab becomes visible, and every minute.
  const userId = session?.user?.id ?? null;
  useEffect(() => {
    if (!isCloudConfigured || !userId) return undefined;
    const meta = loadSyncMeta();
    if (meta?.userId === userId) setLastSyncedAt(meta.syncedAt ?? null);

    runRef.current?.();

    const handleOnline = () => runRef.current?.();
    const handleOffline = () => {
      if (!pendingRef.current) setStatus('offline');
    };
    const handleVisible = () => {
      if (document.visibilityState === 'visible') runRef.current?.();
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisible);
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine !== false) runRef.current?.();
    }, SYNC_INTERVAL_MS);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisible);
      window.clearInterval(timer);
    };
  }, [userId]);

  // Push local edits shortly after they happen (only when there is something to push).
  useEffect(() => {
    if (!isCloudConfigured || !userId || pendingChoice) return undefined;
    const meta = loadSyncMeta();
    if (!meta || meta.userId !== userId) return undefined;
    if (diffIsEmpty(diffWorkspace(meta.base, data))) return undefined;
    const timer = window.setTimeout(() => runRef.current?.(), SYNC_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [data, userId, pendingChoice]);

  const resolveFirstSync = useCallback(
    async (mode) => {
      const pending = pendingRef.current;
      const active = sessionRef.current;
      if (!pending || !active?.user || !supabase) return;
      if (mode !== 'cloud' && mode !== 'merge') return;
      updatePending(null);

      const userId = active.user.id;
      const nextData =
        mode === 'cloud'
          ? pending.cloud
          : mergeCloudAndLocal(dataRef.current, pending.cloud, pending.tombstonedIds);

      let clean;
      try {
        clean = normalize(nextData);
      } catch (err) {
        setError(err?.message || 'Cloud data failed validation.');
        setStatus('error');
        return;
      }

      const syncedAt = new Date().toISOString();
      saveSyncMeta({
        userId,
        lastPulledAt: pending.maxUpdatedAt ?? SYNC_EPOCH,
        syncedAt,
        base: pending.cloud,
      });
      setLastSyncedAt(syncedAt);
      setError('');
      dataRef.current = clean;
      replaceRef.current(clean);

      if (mode === 'cloud') {
        setStatus('synced');
        return;
      }
      await runRef.current?.(clean);
    },
    [updatePending],
  );

  const sendMagicLink = useCallback(async (email) => {
    if (!supabase) return { ok: false, error: 'Cloud sync is not configured for this build.' };
    const clean = String(email ?? '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      return { ok: false, error: 'Enter a valid email address.' };
    }
    const redirectTo = `${window.location.origin}${import.meta.env.BASE_URL}`;
    setError('');
    const { error: authError } = await supabase.auth.signInWithOtp({
      email: clean,
      options: { emailRedirectTo: redirectTo, shouldCreateUser: true },
    });
    if (authError) {
      return { ok: false, error: authError.message || 'Could not send the sign-in link.' };
    }
    return { ok: true, email: clean };
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    updatePending(null);
    setError('');
    setStatus('signed-out');
  }, [updatePending]);

  const syncNow = useCallback(() => {
    runRef.current?.();
  }, []);

  const value = useMemo(
    () => ({
      configured: isCloudConfigured,
      email: session?.user?.email ?? null,
      status,
      error,
      lastSyncedAt,
      pendingChoice,
      sendMagicLink,
      signOut,
      syncNow,
      resolveFirstSync,
    }),
    [
      session,
      status,
      error,
      lastSyncedAt,
      pendingChoice,
      sendMagicLink,
      signOut,
      syncNow,
      resolveFirstSync,
    ],
  );

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

export function useSync() {
  const context = useContext(SyncContext);
  if (!context) throw new Error('useSync must be used inside SyncProvider');
  return context;
}
