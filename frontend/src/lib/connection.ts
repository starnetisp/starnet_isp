/**
 * The real state of the connection, shared by the whole app.
 * navigator.onLine only says a network is attached, so a tiny request to the server confirms it.
 */
import { API_BASE_URL } from './api';

/** online: the server answers. offline: no network. unreachable: network is there, server is not answering. */
export type Connection = 'online' | 'offline' | 'unreachable';

const WHEN_FINE = 60_000; // one tiny request a minute, only while the app is on screen
const WHEN_DOWN = 10_000;
const TIMEOUT = 10_000;

let state: Connection = 'online';
let timer: ReturnType<typeof setTimeout> | undefined;
let running: Promise<void> | null = null;
const listeners = new Set<() => void>();

function set(next: Connection) {
  if (next === state) return;
  state = next;
  listeners.forEach((listener) => listener());
}

async function ping(): Promise<boolean> {
  const abort = new AbortController();
  const limit = setTimeout(() => abort.abort(), TIMEOUT);
  try {
    // the service worker is told never to answer this one from its cache
    const res = await fetch(`${API_BASE_URL.replace(/\/$/, '')}/health`, { cache: 'no-store', signal: abort.signal });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(limit);
  }
}

function schedule() {
  clearTimeout(timer);
  if (!listeners.size) return;
  timer = setTimeout(() => {
    if (document.visibilityState === 'visible') checkConnection();
    else schedule();
  }, state === 'online' ? WHEN_FINE : WHEN_DOWN);
}

export function checkConnection(): Promise<void> {
  if (!navigator.onLine) {
    set('offline');
    schedule();
    return Promise.resolve();
  }
  running ??= ping()
    .then((ok) => set(ok ? 'online' : navigator.onLine ? 'unreachable' : 'offline'))
    .finally(() => { running = null; schedule(); });
  return running;
}

const onVisible = () => { if (document.visibilityState === 'visible') checkConnection(); };
const onChange = () => { checkConnection(); };

export function subscribeConnection(listener: () => void): () => void {
  if (!listeners.size) {
    window.addEventListener('online', onChange);
    window.addEventListener('offline', onChange);
    document.addEventListener('visibilitychange', onVisible);
  }
  listeners.add(listener);
  checkConnection();
  return () => {
    listeners.delete(listener);
    if (listeners.size) return;
    clearTimeout(timer);
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
    document.removeEventListener('visibilitychange', onVisible);
  };
}

export const connectionState = (): Connection => state;
