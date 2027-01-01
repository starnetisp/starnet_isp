import { useState, useEffect, useCallback, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { getQueuedMutations, dequeue, getQueueCount, clearQueue } from '@/lib/offlineQueue';
import { useNetworkStatus } from './useNetworkStatus';
import { API_BASE_URL } from '@/lib/api';
import { readSession } from '@/lib/session';

let globalSyncLock = false;

// Cross-tab sync lock using localStorage so multiple open tabs don't replay the queue simultaneously.
const SYNC_LOCK_KEY = 'starnet-sync-lock';
const SYNC_LOCK_TTL = 30_000; // 30 s — stale lock auto-expires if a tab crashes

function acquireSyncLock(): boolean {
  try {
    const held = localStorage.getItem(SYNC_LOCK_KEY);
    if (held && Date.now() - parseInt(held, 10) < SYNC_LOCK_TTL) return false;
    localStorage.setItem(SYNC_LOCK_KEY, Date.now().toString());
    return true;
  } catch { return true; } // storage unavailable — allow sync (single-tab fallback)
}

function releaseSyncLock(): void {
  try { localStorage.removeItem(SYNC_LOCK_KEY); } catch { /* noop */ }
}

// Poll the health endpoint until the backend wakes up (handles Render free-tier cold-start).
// Returns true once the backend responds with a non-502/503 status, false if timeout expires.
async function waitForBackend(timeoutMs = 55_000): Promise<boolean> {
  const base = API_BASE_URL.replace(/\/api\/v1\/?$/, '');
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${base}/health`, { signal: AbortSignal.timeout(5_000) });
      if (res.ok || (res.status !== 502 && res.status !== 503)) return true;
    } catch { /* timeout or network error — keep trying */ }
    const remaining = deadline - Date.now();
    if (remaining > 5_000) await new Promise(r => setTimeout(r, 5_000));
    else break;
  }
  return false;
}

export interface SyncState {
  isOnline: boolean;
  pending: number;
  syncing: boolean;
  lastSyncAt: Date | null;
}

export function useOfflineSync() {
  const qc = useQueryClient();
  const isOnline = useNetworkStatus();
  const [pending, setPending] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncAt, setLastSyncAt] = useState<Date | null>(null);
  const isSyncing = useRef(false);

  const refreshCount = useCallback(async () => {
    try { setPending(await getQueueCount()); } catch { /* noop */ }
  }, []);

  const sync = useCallback(async (silent = false) => {
    if (globalSyncLock || isSyncing.current || !navigator.onLine) return;
    if (!acquireSyncLock()) return; // Another browser tab is already syncing
    globalSyncLock = true;
    isSyncing.current = true;
    setSyncing(true);

    const toastId = silent ? undefined : toast.loading('Sync করা হচ্ছে…');

    try {
      const allItems = await getQueuedMutations();
      // Auto-remove mutations older than 7 days — they will never succeed
      const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
      for (const m of allItems) {
        if (m.timestamp < sevenDaysAgo) await dequeue(m.id);
      }
      const queue = allItems.filter((m) => m.timestamp >= sevenDaysAgo);
      if (queue.length === 0) {
        if (!silent) toast.success('Everything is up to date', { id: toastId });
        setLastSyncAt(new Date());
        return;
      }

      // Pre-warm: wait for backend to be ready before replaying mutations.
      // Render free tier sleeps after 15 min — first request gets 503, wakes in ~30s.
      if (!silent) toast.loading('Server চালু হচ্ছে, অপেক্ষা করুন…', { id: toastId });
      const backendReady = await waitForBackend();
      if (!backendReady) {
        if (!silent) toast.error('Server সাড়া দিচ্ছে না — পরে চেষ্টা করুন', { id: toastId });
        return;
      }
      if (!silent) toast.loading('Sync করা হচ্ছে…', { id: toastId });

      let ok = 0;
      let fail = 0;

      for (const m of queue) {
        // the token saved with the change may have expired since: use the one signed in now
        const token = readSession('starnet_token') || m.token;
        try {
          const res = await fetch(m.url, {
            method: m.method,
            headers: {
              'Content-Type': 'application/json',
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: m.body != null ? JSON.stringify(m.body) : undefined,
          });
          if (res.ok) {
            await dequeue(m.id);
            ok++;
          } else if (res.status === 401 || res.status === 403 || res.status === 429) {
            // signed out or rate limited: never throw away money recorded offline
            fail++;
          } else if (res.status < 500) {
            // 4xx — bad data, no point retrying, remove from queue
            await dequeue(m.id);
            fail++;
          } else {
            // 5xx — server error, keep in queue for retry
            fail++;
          }
        } catch {
          fail++;
        }
      }

      // Refresh all cached data
      await qc.invalidateQueries();
      await refreshCount();
      setLastSyncAt(new Date());

      if (!silent) {
        if (fail === 0) {
          toast.success(`${ok} change${ok !== 1 ? 's' : ''} synced successfully`, { id: toastId });
        } else {
          toast.error(`${ok} synced, ${fail} failed — will retry later`, { id: toastId });
        }
      } else if (ok > 0) {
        toast.success(`${ok} offline change${ok !== 1 ? 's' : ''} synced`);
      }
    } catch {
      if (!silent) toast.error('Sync failed — please try again', { id: toastId });
    } finally {
      globalSyncLock = false;
      isSyncing.current = false;
      setSyncing(false);
      releaseSyncLock();
    }
  }, [qc, refreshCount]);

  // Auto-sync when coming back online
  const prevOnline = useRef(isOnline);
  useEffect(() => {
    if (isOnline && !prevOnline.current) {
      sync(true);
    }
    prevOnline.current = isOnline;
  }, [isOnline, sync]);

  // Auto-retry sync 35s after new items appear in queue while online.
  // Handles Render cold-start: mutation gets 503 → queued → Render wakes in ~30s → retry succeeds.
  const pendingForAutoSync = useRef(0);
  useEffect(() => {
    if (pending > pendingForAutoSync.current && isOnline) {
      pendingForAutoSync.current = pending;
      const t = setTimeout(() => sync(true), 35_000);
      return () => clearTimeout(t);
    }
    pendingForAutoSync.current = pending;
  }, [pending, isOnline, sync]);

  // Refresh pending count every 8 seconds
  useEffect(() => {
    refreshCount();
    const t = setInterval(refreshCount, 8_000);
    return () => clearInterval(t);
  }, [refreshCount]);

  // Badge API — show pending count on installed app icon
  useEffect(() => {
    const nav = navigator as Navigator & {
      setAppBadge?(n: number): Promise<void>;
      clearAppBadge?(): Promise<void>;
    };
    if (pending > 0) {
      nav.setAppBadge?.(pending).catch(() => {});
    } else {
      nav.clearAppBadge?.().catch(() => {});
    }
  }, [pending]);

  const discardQueue = useCallback(async () => {
    await clearQueue();
    await refreshCount();
  }, [refreshCount]);

  return {
    isOnline,
    pending,
    syncing,
    lastSyncAt,
    sync: () => sync(false),
    refreshCount,
    discardQueue,
  };
}
