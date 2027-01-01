'use client';

import { usePathname } from 'next/navigation';
import { useAppStore } from '@/store/store';
import { useOfflineSync } from '@/hooks/useOfflineSync';
import en from '@/i18n/en';
import bn from '@/i18n/bn';
import GlobalSearch from '@/components/layout/GlobalSearch';
import QuickAdd from '@/components/layout/QuickAdd';
import ThemeToggle from '@/components/layout/ThemeToggle';
import DisplayMenu from '@/components/layout/DisplayMenu';
import { pageHint } from '@/lib/pageHints';

const PAGE_TITLES: Record<string, string> = {
  '/dashboard/help': 'help',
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
  const { language, setLanguage } = useAppStore();
  const t = language === 'bn' ? bn : en;
  const { isOnline, pending, syncing, sync } = useOfflineSync();

  const titleKey = Object.entries(PAGE_TITLES)
    .sort((a, b) => b[0].length - a[0].length)
    .find(([path]) => pathname.startsWith(path))?.[1] || 'dashboard';

  const getTitle = () =>
    titleKey === 'help'
      ? language === 'bn' ? 'সাহায্য' : 'Help'
      : (t.nav as Record<string, string>)[titleKey] ?? t.nav.dashboard;

  return (
    <header className="sticky top-0 z-30 px-3 md:px-6 py-3 flex items-center gap-2 sm:gap-3 no-print bg-white/75 dark:bg-brandNavy/75 backdrop-blur-xl border-b border-gray-200/70 dark:border-white/[0.07]">
      <div className="flex-1 min-w-0">
        <h2 className="text-base sm:text-lg font-black text-gray-900 dark:text-white truncate tracking-tight leading-tight">
          {getTitle()}
        </h2>
        <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
          {pageHint(pathname, language)}
        </p>
      </div>

      <GlobalSearch />
      <QuickAdd />

      {/* Controls */}
      <div className="flex items-center gap-1.5 sm:gap-2">

        {/* Network + Sync indicator */}
        {!isOnline ? (
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 text-xs font-bold">
            <i className="fa-solid fa-plug-circle-xmark text-xs" />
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
            className="hidden xl:flex items-center gap-1 px-2 py-1.5 rounded-xl text-xs text-emerald-600 dark:text-emerald-400 font-semibold"
          >
            <i className="fa-solid fa-circle text-[8px]" />
            <span>Online</span>
          </div>
        )}

        {/* Language Toggle */}
        <button
          onClick={() => setLanguage(language === 'en' ? 'bn' : 'en')}
          className="h-10 px-2.5 sm:px-3 rounded-xl text-xs font-black bg-gray-100 dark:bg-white/[0.07] text-gray-700 dark:text-gray-200 hover:bg-brandRed hover:text-white transition-all"
          title="Toggle Language"
        >
          {language === 'en' ? 'বাং' : 'EN'}
        </button>

        <ThemeToggle />
        <DisplayMenu />
      </div>
    </header>
  );
}
