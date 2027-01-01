'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAppStore } from '@/store/store';
import { readSession } from '@/lib/session';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user, authReady, hydrateAuth, hasPermission } = useAppStore();

  useEffect(() => {
    hydrateAuth();
    const token = readSession('starnet_token');
    if (!token) {
      router.replace('/login');
      return;
    }
  }, [hydrateAuth, router]);

  useEffect(() => {
    if (!authReady) return;
    if (user) {
      const allowed =
        user.role === 'super_admin' ||
        user.role === 'admin' ||
        hasPermission('users', 'view') ||
        hasPermission('settings', 'view');
      if (!allowed) {
        router.replace('/dashboard');
      }
    }
  }, [user, authReady, hasPermission, router]);

  return <>{children}</>;
}
