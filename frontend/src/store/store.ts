'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User } from '@/types';
import { clearSession, readSession, writeSession } from '@/lib/session';

interface AppStore {
  // Auth
  user: User | null;
  token: string | null;
  permissions: string[];
  authReady: boolean;
  setAuth: (user: User, token: string, permissions?: string[], keep?: boolean) => void;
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
      setAuth: (user, token, permissions = [], keep = false) => {
        if (typeof window !== 'undefined') {
          writeSession({ starnet_token: token, starnet_user: JSON.stringify(user), starnet_permissions: JSON.stringify(permissions) }, keep);
        }
        set({ user, token, permissions, authReady: true });
      },
      hydrateAuth: () => {
        if (typeof window === 'undefined') return false;
        const token = readSession('starnet_token');
        if (!token) {
          set({ user: null, token: null, permissions: [], authReady: true });
          return false;
        }
        try {
          const userStr = readSession('starnet_user');
          const permsStr = readSession('starnet_permissions');
          const user = userStr ? (JSON.parse(userStr) as User) : null;
          const permissions = permsStr ? (JSON.parse(permsStr) as string[]) : [];
          set({ user, token, permissions, authReady: true });
          return true;
        } catch {
          if (typeof window !== 'undefined') clearSession();
          set({ user: null, token: null, permissions: [], authReady: true });
          return false;
        }
      },
      logout: () => {
        if (typeof window !== 'undefined') {
          // Fire-and-forget server-side token revocation (H1)
          const currentToken = readSession('starnet_token');
          if (currentToken) {
            fetch('/api/v1/auth/logout', {
              method: 'POST',
              headers: { Authorization: `Bearer ${currentToken}` },
            }).catch(() => {});
          }
          clearSession();
          // customer data cached for offline use must not outlive the session
          if ('caches' in window) caches.delete('starnet-api').catch(() => {});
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
