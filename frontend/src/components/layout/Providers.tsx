'use client';

import { useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import { useAppStore } from '@/store/store';
import { BRAND } from '@/lib/design-tokens';
import api from '@/lib/api';

const queryClient = new QueryClient({
  defaultOptions: {
    // Free hosting: do not re-read the database just because a tab was clicked again.
    // offlineFirst: still ask when offline, so the service worker can answer from its saved copy
    queries: { retry: 1, staleTime: 120_000, refetchOnWindowFocus: false, networkMode: 'offlineFirst' },
    mutations: { networkMode: 'always' }, // offline saves go to the queue in lib/api
  },
});

// Anything saved or deleted makes cached lists stale, so screens never show old figures.
api.interceptors.response.use((response) => {
  if (response.config.method !== 'get') queryClient.invalidateQueries({ refetchType: 'none' });
  return response;
});

function AuthHydrator() {
  useEffect(() => {
    useAppStore.getState().hydrateAuth();

    const onStorage = (e: StorageEvent) => {
      if (e.key === 'starnet_token' || e.key === 'starnet_user' || e.key === 'starnet_permissions') {
        useAppStore.getState().hydrateAuth();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  return null;
}

function ThemeApplier() {
  const { theme } = useAppStore();

  useEffect(() => {
    const root = document.documentElement;
    const applyTheme = (isDark: boolean) => {
      root.classList.toggle('dark', isDark);
      root.style.colorScheme = isDark ? 'dark' : 'light';
      document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', isDark ? '#0B1220' : '#FFFCF5'));
    };

    if (theme === 'dark') {
      applyTheme(true);
    } else if (theme === 'light') {
      applyTheme(false);
    } else {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const handler = (e: MediaQueryListEvent) => applyTheme(e.matches);
      applyTheme(mq.matches);
      mq.addEventListener('change', handler);
      return () => mq.removeEventListener('change', handler);
    }
  }, [theme]);

  return null;
}

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthHydrator />
      <ThemeApplier />
      {children}
      <Toaster
        position="top-center"
        toastOptions={{
          duration: 4000,
          style: {
            borderRadius: '14px',
            padding: '12px 16px',
            maxWidth: '92vw',
            boxShadow: '0 16px 40px -16px rgba(15,23,42,0.35)',
            fontWeight: '600',
            fontSize: '14px',
          },
          success: { style: { background: '#059669', color: '#fff' } },
          error: { style: { background: BRAND.red, color: '#fff' } },
        }}
      />
    </QueryClientProvider>
  );
}
