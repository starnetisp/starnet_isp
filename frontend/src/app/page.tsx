'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAppStore } from '@/store/store';
import { LogoImage } from '@/components/ui/StarNetLogo';

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    useAppStore.getState().hydrateAuth();
    const token = localStorage.getItem('starnet_token');
    if (token) {
      router.push('/dashboard');
    } else {
      router.push('/login');
    }
  }, [router]);

  return (
    <div className="flex items-center justify-center min-h-screen app-canvas">
      <div className="text-center">
        <div className="mx-auto mb-6 w-fit bg-white rounded-2xl px-5 py-3 shadow-lg">
          <LogoImage width={200} height={90} priority />
        </div>
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-brandRed mx-auto mb-3" />
        <p className="text-gray-600 dark:text-gray-400 text-sm">Loading StarNet OS...</p>
      </div>
    </div>
  );
}
