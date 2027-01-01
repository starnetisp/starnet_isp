/**
 * Where the signed-in session lives. "Keep me signed in on this phone" stores it in localStorage so the
 * installed app can be reopened with no internet; otherwise it ends when the window is closed.
 */
const KEYS = ['starnet_token', 'starnet_user', 'starnet_permissions'] as const;
type Key = (typeof KEYS)[number];
const KEEP_DAYS = 30;

export function readSession(key: Key): string | null {
  if (typeof window === 'undefined') return null;
  return sessionStorage.getItem(key) ?? localStorage.getItem(key);
}

export function writeSession(values: Record<Key, string>, keep: boolean): void {
  clearSession();
  const store = keep ? localStorage : sessionStorage;
  KEYS.forEach((k) => store.setItem(k, values[k]));
  // read by middleware for route protection
  document.cookie = `starnet_session=1; path=/; SameSite=Lax${keep ? `; Max-Age=${KEEP_DAYS * 86400}` : ''}`;
}

export function clearSession(): void {
  KEYS.forEach((k) => {
    sessionStorage.removeItem(k);
    localStorage.removeItem(k);
  });
  document.cookie = 'starnet_session=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax';
}
