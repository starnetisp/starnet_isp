'use client';

import { useEffect } from 'react';

const PAGES = ['', '/customers', '/billing', '/dues', '/payments', '/packages', '/finance', '/daily-accounts', '/help']
  .map((p) => `/dashboard${p}`)
  .concat('/login', '/', '/?utm_source=pwa'); // the last is where apps installed earlier still start
const KEY = 'starnet_pages_saved_v2';

/** Saves the everyday screens once a day so they open with no internet. Page files only: no database calls. */
export function useOfflinePages(ready: boolean) {
  useEffect(() => {
    if (!ready || !navigator.onLine || !('serviceWorker' in navigator) || !('caches' in window)) return;
    const today = new Date().toDateString();
    if (localStorage.getItem(KEY) === today) return;
    const timer = setTimeout(() => {
      // on the very first visit the service worker takes a moment, so ask when the time comes
      navigator.serviceWorker.ready
        .then(() => caches.open('starnet-pages'))
        // one by one: a single failed page must not lose all the others
        .then((cache) => Promise.allSettled(PAGES.map((page) => cache.add(page))))
        .then((results) => {
          if (results.every((r) => r.status === 'fulfilled')) localStorage.setItem(KEY, today);
        })
        .catch(() => undefined);
    }, 8_000);
    return () => clearTimeout(timer);
  }, [ready]);
}
