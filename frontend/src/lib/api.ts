import { checkConnection, connectionState } from './connection';
import axios from 'axios';
import { enqueueOffline } from './offlineQueue';
import { useAppStore } from '@/store/store';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1';
export const API_BASE_URL = API_URL;

export class OfflineQueuedError extends Error {
  readonly queuedOffline = true;

  constructor() {
    super('Request queued for offline sync');
    this.name = 'OfflineQueuedError';
  }
}

export function isOfflineQueued(err: unknown): boolean {
  return err instanceof OfflineQueuedError || (err as { queuedOffline?: boolean })?.queuedOffline === true;
}

export const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: false,
  // 45s timeout — accommodates Render cold-start (~30s) on slow mobile connections
  timeout: 45000,
});

function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('starnet_token') || useAppStore.getState().token;
}

function requestHadAuth(config: { headers?: unknown }): boolean {
  const h = config.headers as Record<string, unknown> & { get?: (key: string) => unknown };
  if (!h) return false;
  if (typeof h.get === 'function') return !!h.get('Authorization');
  return !!(h.Authorization ?? h.authorization);
}

function attachAuthHeader(config: { headers?: Record<string, unknown> }, token: string) {
  const h = config.headers ?? {};
  if (typeof (h as { set?: (k: string, v: string) => void }).set === 'function') {
    (h as { set: (k: string, v: string) => void }).set('Authorization', `Bearer ${token}`);
  } else {
    config.headers = { ...h, Authorization: `Bearer ${token}` };
  }
}

api.interceptors.request.use((config) => {
  (config as any)._sentCutOff ??= typeof navigator !== 'undefined' && (!navigator.onLine || connectionState() !== 'online');
  const token = getStoredToken();
  if (token) attachAuthHeader(config, token);
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config as (typeof error.config & { _authRetry?: boolean; _retryCount?: number }) | undefined;

    // validation errors arrive as a list; screens expect one readable sentence
    const detail = error.response?.data?.detail;
    if (Array.isArray(detail)) {
      error.response.data.detail = detail.map((d: any) => `${d.loc?.[d.loc.length - 1] ?? ''}: ${d.msg}`).join(', ');
    }

    if (error.response?.status === 401 && typeof window !== 'undefined' && config) {
      const url = config.url || '';
      const isAuthEndpoint = url.includes('/auth/login') || url.includes('/auth/logout');
      const token = getStoredToken();
      const hadAuth = requestHadAuth(config);

      // Retry once when token exists but the Authorization header was missing
      if (!isAuthEndpoint && token && !hadAuth && !config._authRetry) {
        config._authRetry = true;
        attachAuthHeader(config, token);
        return api.request(config);
      }

      // Only force logout when a token was sent and explicitly rejected by the server
      if (!isAuthEndpoint && token && (hadAuth || config._authRetry)) {
        useAppStore.getState().logout();
        if (!window.location.pathname.startsWith('/login')) {
          window.location.href = '/login';
        }
      }

      return Promise.reject(error);
    }

    // Retry GET requests on network error / timeout (up to 2 retries, exponential backoff)
    if (config) {
      const method = (config.method || '').toUpperCase();
      const isGet = method === 'GET' || !method;
      const isNetworkOrTimeout = !error.response || error.code === 'ECONNABORTED' || error.code === 'ERR_NETWORK';
      const retryCount = config._retryCount ?? 0;
      if (isGet && isNetworkOrTimeout && retryCount < 2) {
        config._retryCount = retryCount + 1;
        const delay = 1000 * Math.pow(2, retryCount); // 1s, 2s
        await new Promise((res) => setTimeout(res, delay));
        return api.request(config);
      }
    }

    // Queue mutations when offline or network unreachable
    if (typeof window !== 'undefined' && config) {
      const isOffline = !navigator.onLine;
      const isNetworkError = !error.response;
      // no answer to a request sent while connected: it may have reached the server, so never replay it
      if (isNetworkError) checkConnection();
      const isServiceUnavailable = error.response?.status === 502 || error.response?.status === 503;
      const method = (config.method || '').toUpperCase();
      const isMutation = ['POST', 'PUT', 'DELETE', 'PATCH'].includes(method);

      if (((isNetworkError && (isOffline || (config as any)._sentCutOff)) || isServiceUnavailable) && isMutation) {
        const token = getStoredToken() || '';
        const baseURL = (config.baseURL || API_URL).replace(/\/$/, '');
        const path = config.url || '';
        const fullURL = path.startsWith('http') ? path : `${baseURL}${path.startsWith('/') ? path : '/' + path}`;

        await enqueueOffline({
          url: fullURL,
          method: method as QueuedMutationMethod,
          body: config.data ? JSON.parse(config.data) : undefined,
          token,
          label: `${method} ${config.url}`,
        }).catch(() => { /* ignore queue errors */ });

        return Promise.reject(new OfflineQueuedError());
      }
    }

    return Promise.reject(error);
  },
);

type QueuedMutationMethod = 'POST' | 'PUT' | 'DELETE' | 'PATCH';

export default api;
