'use client';

import { Suspense, useEffect } from 'react';
import { useMobileCardTables } from '@/hooks/useMobileCardTables';
import { useOfflinePages } from '@/hooks/useOfflinePages';
import { useBanglaText } from '@/hooks/useBanglaText';
import { useRouter } from 'next/navigation';
import { useAppStore } from '@/store/store';
import Sidebar from '@/components/layout/Sidebar';
import Header from '@/components/layout/Header';
import BottomNav from '@/components/layout/BottomNav';
import Credits from '@/components/ui/Credits';
import OfflineBanner from '@/components/ui/OfflineBanner';
import PWAInstallPrompt from '@/components/ui/PWAInstallPrompt';
import AppUpdateBanner from '@/components/ui/AppUpdateBanner';
import MessageDialog from '@/components/messaging/MessageDialog';
import { LogoImage } from '@/components/ui/StarNetLogo';
import { readSession } from '@/lib/session';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { authReady, hydrateAuth, setSidebarOpen, token, language } = useAppStore();

  useEffect(() => {
    hydrateAuth();
    const stored = readSession('starnet_token');
    if (!stored) router.replace('/login');
  }, [hydrateAuth, router]);

  useEffect(() => {
    if (authReady && !token) router.replace('/login');
  }, [authReady, token, router]);

  useMobileCardTables(authReady && !!token);
  useOfflinePages(authReady && !!token);
  useBanglaText(language === 'bn' && authReady && !!token);

  if (!authReady) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen app-canvas gap-4">
        <LogoImage width={200} height={84} priority />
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
      <MessageDialog />
      <PWAInstallPrompt />
      <AppUpdateBanner />
    </div>
  );
}
