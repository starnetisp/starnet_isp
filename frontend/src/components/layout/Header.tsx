'use client';

import { usePathname } from 'next/navigation';
import { useAppStore } from '@/store/store';
import { useOfflineSync } from '@/hooks/useOfflineSync';
import en from '@/i18n/en';
import bn from '@/i18n/bn';
import { LogoImage } from '@/components/ui/StarNetLogo';
import { PREMIUM_SURFACES, PREMIUM_DEPTH } from '@/lib/design-tokens';

const PAGE_TITLES: Record<string, string> = {
  '/dashboard':                        'dashboard',
  '/dashboard/customers':              'customers',
  '/dashboard/billing':                'billing',
  '/dashboard/payments':               'payments',
  '/dashboard/packages':               'packages',
  '/dashboard/reports':                'reports',
  '/dashboard/finance':                'finance',
  '/dashboard/operations':             'operations',
  '/dashboard/operations/collections': 'collections',
  '/dashboard/dues': 'dues',
  '/dashboard/advance-payments': 'advancePayments',
  '/dashboard/daily-accounts': 'dailyAccounts',
  '/dashboard/monthly-accounts': 'monthlyAccounts',
  '/dashboard/admin/sms-logs': 'sms',
  '/dashboard/admin/settings':         'iamSettings',
  '/dashboard/admin/users':            'iamUsers',
  '/dashboard/admin/roles':            'iamRoles',
  '/dashboard/admin/permissions':      'iamPermissions',
  '/dashboard/admin/activity-logs':    'iamActivityLogs',
  '/dashboard/admin/login-history':    'iamLoginHistory',
};

export default function Header() {
  const pathname = usePathname();
  const { toggleSidebar, theme, setTheme, language, setLanguage } = useAppStore();
  const t = language === 'bn' ? bn : en;
  const { isOnline, pending, syncing, sync } = useOfflineSync();

  const titleKey = Object.entries(PAGE_TITLES)
    .reverse()
    .find(([path]) => pathname.startsWith(path))?.[1] || 'dashboard';

  const getTitle = () => (t.nav as Record<string, string>)[titleKey] ?? t.nav.dashboard;

  const cycleTheme = () => {
    const order: Array<'light' | 'dark' | 'system'> = ['light', 'dark', 'system'];
    setTheme(order[(order.indexOf(theme) + 1) % order.length]);
  };

  const themeIcon = theme === 'dark' ? 'fa-moon' : theme === 'light' ? 'fa-sun' : 'fa-circle-half-stroke';

  return (
    <header className={`sticky top-0 z-30 ${PREMIUM_SURFACES.headerLight} px-4 py-3 flex items-center gap-3 no-print ${PREMIUM_DEPTH.medium}`}>
      {/* Hamburger */}
      <button
        onClick={toggleSidebar}
        className="md:hidden flex items-center justify-center w-9 h-9 rounded-xl text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
        aria-label="Toggle menu"
      >
        <i className="fa-solid fa-bars text-lg" />
      </button>

      {/* Mobile logo */}
      <div className="md:hidden shrink-0">
        <LogoImage width={76} height={34} />
      </div>

      {/* Page title */}
      <h2 className="flex-1 text-lg font-black text-brandDark dark:text-white truncate tracking-tight">
        {getTitle()}
      </h2>

      {/* Controls */}
      <div className="flex items-center gap-2">

        {/* Network + Sync indicator */}
        {!isOnline ? (
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 text-xs font-bold">
            <i className="fa-solid fa-wifi-slash text-xs" />
            <span className="hidden sm:inline">Offline</span>
            {pending > 0 && (
              <span className="bg-red-500 text-white text-[10px] rounded-full w-4 h-4 flex items-center justify-center font-black">
                {pending > 9 ? '9+' : pending}
              </span>
            )}
          </div>
        ) : pending > 0 ? (
          <button
            onClick={sync}
            disabled={syncing}
            title={`${pending} pending change${pending !== 1 ? 's' : ''} — click to sync`}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-100 dark:bg-amber-900/30 hover:bg-amber-200 dark:hover:bg-amber-800/40 text-amber-700 dark:text-amber-400 text-xs font-bold transition-colors disabled:opacity-60"
          >
            <i className={`fa-solid fa-rotate text-xs ${syncing ? 'fa-spin' : ''}`} />
            <span className="hidden sm:inline">{syncing ? 'Syncing…' : 'Sync'}</span>
            <span className="bg-amber-500 text-white text-[10px] rounded-full w-4 h-4 flex items-center justify-center font-black">
              {pending > 9 ? '9+' : pending}
            </span>
          </button>
        ) : (
          <div
            title="Online — all synced"
            className="hidden sm:flex items-center gap-1 px-2 py-1.5 rounded-xl text-xs text-emerald-600 dark:text-emerald-400 font-semibold"
          >
            <i className="fa-solid fa-circle text-[8px]" />
            <span>Online</span>
          </div>
        )}

        {/* Language Toggle */}
        <button
          onClick={() => setLanguage(language === 'en' ? 'bn' : 'en')}
          className="px-3 py-1.5 rounded-xl text-xs font-black bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 hover:bg-brandRed hover:text-white transition-all"
          title="Toggle Language"
        >
          {language === 'en' ? 'বাং' : 'EN'}
        </button>

        {/* Theme Toggle */}
        <button
          onClick={cycleTheme}
          className="w-9 h-9 rounded-xl flex items-center justify-center bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-brandRed hover:text-white transition-all"
          title={`Theme: ${theme}`}
        >
          <i className={`fa-solid ${themeIcon} text-sm`} />
        </button>
      </div>
    </header>
  );
}
