'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAppStore } from '@/store/store';
import Sidebar from '@/components/layout/Sidebar';
import Header from '@/components/layout/Header';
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

  if (!authReady) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-brandGray dark:bg-darkBg gap-4">
        <LogoImage width={180} height={90} priority />
        <i className="fa-solid fa-spinner fa-spin text-brandRed text-2xl" />
      </div>
    );
  }

  if (!token) {
    return null;
  }

  return (
    <div className="flex h-screen overflow-hidden bg-brandGray dark:bg-darkBg">
      {/* Desktop sidebar */}
      <Sidebar />

      {/* Mobile drawer sidebar */}
      <Sidebar mobile onClose={() => setSidebarOpen(false)} />

      {/* Main content */}
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        <Header />
        <OfflineBanner />
        <main className="flex-1 overflow-y-auto p-4 md:p-6">
          {children}
        </main>
      </div>
      <PWAInstallPrompt />
      <AppUpdateBanner />
    </div>
  );
}
