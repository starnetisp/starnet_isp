'use client';

import { Suspense, useEffect } from 'react';
import { useMobileCardTables } from '@/hooks/useMobileCardTables';
import { useRouter } from 'next/navigation';
import { useAppStore } from '@/store/store';
import Sidebar from '@/components/layout/Sidebar';
import Header from '@/components/layout/Header';
import BottomNav from '@/components/layout/BottomNav';
import Credits from '@/components/ui/Credits';
import OfflineBanner from '@/components/ui/OfflineBanner';
import PWAInstallPrompt from '@/components/ui/PWAInstallPrompt';
import AppUpdateBanner from '@/components/ui/AppUpdateBanner';
import { LogoImage } from '@/components/ui/StarNetLogo';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { authReady, hydrateAuth, setSidebarOpen, token } = useAppStore();

  useEffect(() => {
    hydrateAuth();
    const stored = sessionStorage.getItem('starnet_token');
    if (!stored) router.replace('/login');
  }, [hydrateAuth, router]);

  useEffect(() => {
    if (authReady && !token) router.replace('/login');
  }, [authReady, token, router]);

  useMobileCardTables(authReady && !!token);

  if (!authReady) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen app-canvas gap-4">
        <div className="bg-white rounded-2xl px-5 py-3 shadow-lg"><LogoImage width={180} height={90} priority /></div>
        <i className="fa-solid fa-spinner fa-spin text-brandRed text-2xl" />
      </div>
    );
  }

  if (!token) {
    return null;
  }

  return (
    <div className="flex h-screen h-[100dvh] overflow-hidden app-canvas">
      {/* Desktop sidebar */}
      <Sidebar />

      {/* Mobile drawer sidebar */}
      <Sidebar mobile onClose={() => setSidebarOpen(false)} />

      {/* Main content */}
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        <Header />
        <OfflineBanner />
        <main className="flex-1 overflow-y-auto p-4 md:p-6">
          <div className="mx-auto w-full max-w-[1500px]">
            <Suspense fallback={null}>{children}</Suspense>
            <Credits className="mt-8 pt-5 border-t border-gray-200/70 dark:border-white/[0.07] no-print" />
          </div>
        </main>
        <BottomNav />
      </div>
      <PWAInstallPrompt />
      <AppUpdateBanner />
    </div>
  );
}
