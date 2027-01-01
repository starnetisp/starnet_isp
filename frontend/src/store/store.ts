'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User } from '@/types';

interface AppStore {
  // Auth
  user: User | null;
  token: string | null;
  permissions: string[];
  authReady: boolean;
  setAuth: (user: User, token: string, permissions?: string[]) => void;
  hydrateAuth: () => boolean;
  logout: () => void;
  hasPermission: (resource: string, action: string) => boolean;

  // Theme
  theme: 'light' | 'dark' | 'system';
  setTheme: (theme: 'light' | 'dark' | 'system') => void;

  // Language
  language: 'en' | 'bn';
  setLanguage: (lang: 'en' | 'bn') => void;

  // Sidebar
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;

  // Auto-print toggle
  autoPrint: boolean;
  setAutoPrint: (v: boolean) => void;
}

export const useAppStore = create<AppStore>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      permissions: [],
      authReady: false,
      setAuth: (user, token, permissions = []) => {
        if (typeof window !== 'undefined') {
          sessionStorage.setItem('starnet_token', token);
          sessionStorage.setItem('starnet_user', JSON.stringify(user));
          sessionStorage.setItem('starnet_permissions', JSON.stringify(permissions));
          // Session cookie read by middleware for server-side route protection
          document.cookie = 'starnet_session=1; path=/; SameSite=Lax';
        }
        set({ user, token, permissions, authReady: true });
      },
      hydrateAuth: () => {
        if (typeof window === 'undefined') return false;
        const token = sessionStorage.getItem('starnet_token');
        if (!token) {
          set({ user: null, token: null, permissions: [], authReady: true });
          return false;
        }
        try {
          const userStr = sessionStorage.getItem('starnet_user');
          const permsStr = sessionStorage.getItem('starnet_permissions');
          const user = userStr ? (JSON.parse(userStr) as User) : null;
          const permissions = permsStr ? (JSON.parse(permsStr) as string[]) : [];
          set({ user, token, permissions, authReady: true });
          return true;
        } catch {
          if (typeof window !== 'undefined') {
            sessionStorage.removeItem('starnet_token');
            sessionStorage.removeItem('starnet_user');
            sessionStorage.removeItem('starnet_permissions');
          }
          set({ user: null, token: null, permissions: [], authReady: true });
          return false;
        }
      },
      logout: () => {
        if (typeof window !== 'undefined') {
          // Fire-and-forget server-side token revocation (H1)
          const currentToken = sessionStorage.getItem('starnet_token');
          if (currentToken) {
            fetch('/api/v1/auth/logout', {
              method: 'POST',
              headers: { Authorization: `Bearer ${currentToken}` },
            }).catch(() => {});
          }
          sessionStorage.removeItem('starnet_token');
          sessionStorage.removeItem('starnet_user');
          sessionStorage.removeItem('starnet_permissions');
          // customer data cached for offline use must not outlive the session
          if ('caches' in window) caches.delete('starnet-api').catch(() => {});
          document.cookie = 'starnet_session=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax';
        }
        set({ user: null, token: null, permissions: [], authReady: true });
      },
      hasPermission: (resource, action) => {
        const { user, permissions } = get();
        if (!user) return false;
        if (user.role === 'super_admin') return true;
        if (permissions.includes('*')) return true;
        return permissions.includes(`${resource}:${action}`);
      },

      theme: 'system',
      setTheme: (theme) => set({ theme }),

      language: 'en',
      setLanguage: (language) => set({ language }),

      sidebarOpen: false,
      setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
      toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),

      autoPrint: false,
      setAutoPrint: (autoPrint) => set({ autoPrint }),
    }),
    {
      name: 'starnet-store',
      partialize: (s) => ({
        theme: s.theme,
        language: s.language,
        autoPrint: s.autoPrint,
      }),
      onRehydrateStorage: () => () => {
        useAppStore.getState().hydrateAuth();
      },
    },
  ),
);

// Restore auth synchronously on first client import (before React effects run)
if (typeof window !== 'undefined') {
  useAppStore.getState().hydrateAuth();
}
