import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { useApp } from './AppContext';
import { authRedirectError, isCloudConfigured, supabase } from '../lib/supabase';
import { fetchRowsSince, fetchWorkspaceSnapshot, pushChanges } from '../lib/cloudSync';
import { createSyncCoordinator } from '../lib/syncCoordinator';
import { loadStoredData } from '../lib/storage';
import { loadSyncMeta, saveSyncMeta } from '../lib/syncMetadata';
import { stableStringify } from '../lib/sync';

const SyncContext = createContext(null);

const SYNC_DEBOUNCE_MS = 1500;
const SYNC_INTERVAL_MS = 60_000;

export function SyncProvider({ children }) {
  const { data, replaceData } = useApp();
  const [session, setSession] = useState(null);
  const dataRef = useRef(data);
  const replaceRef = useRef(replaceData);
  const coordinatorRef = useRef(null);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);
  useEffect(() => {
    replaceRef.current = replaceData;
  }, [replaceData]);

  if (!coordinatorRef.current) {
    coordinatorRef.current = createSyncCoordinator({
      configured: isCloudConfigured,
      initialError: authRedirectError,
      cloud: {
        fetchWorkspaceSnapshot: () => fetchWorkspaceSnapshot(supabase),
        fetchRowsSince: (since) => fetchRowsSince(supabase, since),
        pushChanges: (userId, diff, now) => pushChanges(supabase, userId, diff, now),
      },
      metadata: { load: loadSyncMeta, save: saveSyncMeta },
      workspace: {
        refresh: () => {
          const stored = loadStoredData();
          if (stored.status !== 'ok') return dataRef.current;
          if (stableStringify(stored.data) !== stableStringify(dataRef.current)) {
            dataRef.current = stored.data;
            replaceRef.current(stored.data);
          }
          return stored.data;
        },
        getCurrent: () => dataRef.current,
        replace: (next) => {
          dataRef.current = next;
          replaceRef.current(next);
        },
      },
    });
  }

  const coordinator = coordinatorRef.current;
  const syncState = useSyncExternalStore(
    coordinator.subscribe,
    coordinator.getSnapshot,
    coordinator.getSnapshot,
  );

  useEffect(() => {
    if (!isCloudConfigured || !supabase) return undefined;
    let cancelled = false;

    const acceptSession = (next) => {
      setSession(next);
      coordinator.setSession(next);
    };

    supabase.auth.getSession().then(({ data: result }) => {
      if (cancelled) return;
      acceptSession(result.session ?? null);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      acceptSession(nextSession ?? null);
    });

    return () => {
      cancelled = true;
      subscription.subscription.unsubscribe();
    };
  }, [coordinator]);

  const userId = session?.user?.id ?? null;
  useEffect(() => {
    if (!isCloudConfigured || !userId) return undefined;

    void coordinator.runSync();

    const handleOnline = () => void coordinator.runSync();
    const handleOffline = () => coordinator.setOffline();
    const handleVisible = () => {
      if (document.visibilityState === 'visible') void coordinator.runSync();
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisible);
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine !== false) {
        void coordinator.runSync();
      }
    }, SYNC_INTERVAL_MS);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisible);
      window.clearInterval(timer);
    };
  }, [coordinator, userId]);

  useEffect(() => {
    if (!isCloudConfigured || !userId || syncState.pendingChoice) return undefined;
    if (!coordinator.hasLocalChanges(data)) return undefined;
    const timer = window.setTimeout(() => void coordinator.runSync(), SYNC_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [coordinator, data, userId, syncState.pendingChoice]);

  const sendMagicLink = useCallback(async (email) => {
    if (!supabase) return { ok: false, error: 'Cloud sync is not configured for this build.' };
    const clean = String(email ?? '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      return { ok: false, error: 'Enter a valid email address.' };
    }
    const redirectTo = `${window.location.origin}${import.meta.env.BASE_URL}`;
    coordinator.clearError();
    const { error: authError } = await supabase.auth.signInWithOtp({
      email: clean,
      options: { emailRedirectTo: redirectTo, shouldCreateUser: true },
    });
    if (authError) {
      return { ok: false, error: authError.message || 'Could not send the sign-in link.' };
    }
    return { ok: true, email: clean };
  }, [coordinator]);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
    coordinator.setSession(null);
    coordinator.clearError();
  }, [coordinator]);

  const syncNow = useCallback(() => {
    void coordinator.runSync();
  }, [coordinator]);

  const resolveFirstSync = useCallback(
    (mode) => coordinator.resolveFirstSync(mode),
    [coordinator],
  );

  const value = useMemo(
    () => ({
      configured: isCloudConfigured,
      email: session?.user?.email ?? null,
      status: syncState.status,
      error: syncState.error,
      lastSyncedAt: syncState.lastSyncedAt,
      pendingChoice: syncState.pendingChoice,
      sendMagicLink,
      signOut,
      syncNow,
      resolveFirstSync,
    }),
    [session, syncState, sendMagicLink, signOut, syncNow, resolveFirstSync],
  );

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

export function useSync() {
  const context = useContext(SyncContext);
  if (!context) throw new Error('useSync must be used inside SyncProvider');
  return context;
}
