'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import api from '@/lib/api';
import { useAppStore } from '@/store/store';
import en from '@/i18n/en';
import bn from '@/i18n/bn';
import { LogoImage } from '@/components/ui/StarNetLogo';
import { APP_VERSION } from '@/lib/brand';

type NavItem = {
  href: string;
  icon: string;
  key: string;
  /** Additional prefixes that should also mark this item active */
  activeFor?: string[];
};

type NavGroup = {
  sectionKey: string;
  icon: string;
  items: NavItem[];
};

// Dashboard — standalone, exact match
const STANDALONE_TOP: NavItem = {
  href: '/dashboard',
  icon: 'fa-gauge-high',
  key: 'dashboard',
};

// Grouped sections
const NAV_GROUPS: NavGroup[] = [
  {
    sectionKey: 'groupCustomers',
    icon: 'fa-users',
    items: [
      { href: '/dashboard/customers', icon: 'fa-users',     key: 'customers' },
      { href: '/dashboard/packages',  icon: 'fa-wifi',      key: 'packages'  },
    ],
  },
  {
    sectionKey: 'groupBilling',
    icon: 'fa-file-invoice',
    items: [
      { href: '/dashboard/billing',                icon: 'fa-file-invoice-dollar', key: 'invoices'        },
      { href: '/dashboard/dues',                   icon: 'fa-triangle-exclamation',key: 'dues'            },
      { href: '/dashboard/advance-payments',       icon: 'fa-wallet',              key: 'advancePayments' },
      {
        href: '/dashboard/operations/collections',
        icon: 'fa-list-check',
        key: 'collections',
        activeFor: ['/dashboard/operations'],
      },
    ],
  },
  {
    sectionKey: 'groupAccounts',
    icon: 'fa-calculator',
    items: [
      { href: '/dashboard/finance',          icon: 'fa-calculator',     key: 'finance'         },
      { href: '/dashboard/daily-accounts',   icon: 'fa-book',           key: 'dailyAccounts'   },
      { href: '/dashboard/monthly-accounts', icon: 'fa-calendar-check', key: 'monthlyAccounts' },
    ],
  },
];

// Standalone items between groups and administration
const STANDALONE_MID: NavItem[] = [
  { href: '/dashboard/reports',         icon: 'fa-chart-line',  key: 'reports' },
  { href: '/dashboard/admin/sms-logs',  icon: 'fa-comment-sms', key: 'sms'    },
  { href: '/dashboard/help',            icon: 'fa-circle-question', key: 'help' },
];

// Administration section (admin-only)
const ADMIN_ITEMS: NavItem[] = [
  {
    href: '/dashboard/admin/users',
    icon: 'fa-user-gear',
    key: 'usersRoles',
    activeFor: ['/dashboard/admin/users', '/dashboard/admin/roles'],
  },
  {
    href: '/dashboard/admin/activity-logs',
    icon: 'fa-shield-halved',
    key: 'securityAudit',
    activeFor: [
      '/dashboard/admin/activity-logs',
      '/dashboard/admin/login-history',
      '/dashboard/admin/permissions',
    ],
  },
  { href: '/dashboard/admin/settings', icon: 'fa-sliders', key: 'navSettings' },
];

interface SidebarProps {
  mobile?: boolean;
  onClose?: () => void;
}

export default function Sidebar({ mobile, onClose }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { sidebarOpen, setSidebarOpen, logout, user, language, hasPermission } = useAppStore();
  const t = language === 'bn' ? bn : en;
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    if (mobile) setSidebarOpen(false);
  }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try { await api.post('/auth/logout'); } catch { /* ignore network errors */ }
    logout();
    router.push('/login');
  };

  const isItemActive = (item: NavItem): boolean => {
    if (item.href === '/dashboard') return pathname === '/dashboard';
    if (item.activeFor) {
      return item.activeFor.some(p => pathname.startsWith(p)) || pathname.startsWith(item.href);
    }
    return pathname.startsWith(item.href);
  };

  const isGroupActive = (group: NavGroup): boolean =>
    group.items.some(item => isItemActive(item));

  const navKey = (key: string) =>
    key === 'help'
      ? language === 'bn' ? 'সাহায্য (কিভাবে করবেন)' : 'Help & guide'
      : (t.nav as Record<string, string>)[key] ?? key;

  const navLinkClass = (active: boolean, small = false) =>
    `flex items-center gap-3 px-2 ${small ? 'py-1.5' : 'py-1.5'} rounded-xl font-semibold ${small ? 'text-[13px]' : 'text-sm'} transition-all duration-200 ${
      active
        ? 'bg-gradient-to-r from-brandRed to-red-600 text-white shadow-brand'
        : 'text-slate-300 hover:bg-white/[0.07] hover:text-white'
    }`;

  const sectionHeader = (labelKey: string, icon: string, active: boolean) => (
    <p className={`px-3 mt-4 mb-1 text-[10px] font-bold uppercase tracking-widest flex items-center gap-2 ${
      active ? 'text-red-400' : 'text-slate-500'
    }`}>
      <i className={`fa-solid ${icon}`} />
      {navKey(labelKey)}
    </p>
  );

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="flex items-center gap-2 p-3 border-b border-white/10">
        <div className="flex-1 min-w-0 flex justify-center rounded-2xl bg-white py-2 shadow-lg">
          <LogoImage width={124} height={52} priority />
        </div>
        {mobile && (
          <button
            onClick={onClose}
            aria-label="Close menu"
            className="ml-1 w-10 h-10 rounded-xl text-slate-300 hover:bg-white/10 hover:text-white shrink-0"
          >
            <i className="fa-solid fa-xmark text-lg" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">

        {/* Dashboard — standalone */}
        <Link
          href={STANDALONE_TOP.href}
          className={navLinkClass(isItemActive(STANDALONE_TOP))}
        >
          <span className="w-8 h-8 shrink-0 rounded-lg bg-white/[0.07] flex items-center justify-center"><i className={`fa-solid ${STANDALONE_TOP.icon} text-[13px]`} /></span>
          <span>{navKey(STANDALONE_TOP.key)}</span>
        </Link>

        {/* Grouped sections */}
        {NAV_GROUPS.map((group) => (
          <div key={group.sectionKey}>
            {sectionHeader(group.sectionKey, group.icon, isGroupActive(group))}
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={navLinkClass(isItemActive(item), true)}
                >
                  <span className="w-8 h-8 shrink-0 rounded-lg bg-white/[0.07] flex items-center justify-center"><i className={`fa-solid ${item.icon} text-[13px]`} /></span>
                  <span>{navKey(item.key)}</span>
                </Link>
              ))}
            </div>
          </div>
        ))}

        {/* Reports + SMS — standalone */}
        <div className="pt-2 space-y-0.5">
          {STANDALONE_MID.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={navLinkClass(isItemActive(item))}
            >
              <span className="w-8 h-8 shrink-0 rounded-lg bg-white/[0.07] flex items-center justify-center"><i className={`fa-solid ${item.icon} text-[13px]`} /></span>
              <span>{navKey(item.key)}</span>
            </Link>
          ))}
        </div>

        {/* Administration — admin/super_admin or permission-gated */}
        {(user?.role === 'admin' || user?.role === 'super_admin' || hasPermission('users', 'view') || hasPermission('settings', 'view')) && (
          <div>
            <p className="px-3 mt-4 mb-1 text-[10px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
              <i className="fa-solid fa-shield-halved" />
              {navKey('administration')}
            </p>
            <div className="space-y-0.5">
              {ADMIN_ITEMS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={navLinkClass(isItemActive(item), true)}
                >
                  <span className="w-8 h-8 shrink-0 rounded-lg bg-white/[0.07] flex items-center justify-center"><i className={`fa-solid ${item.icon} text-[13px]`} /></span>
                  <span>{navKey(item.key)}</span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </nav>

      {/* Footer */}
      <div className="border-t border-white/10 p-3 space-y-2">
        {user && (
          <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-white/[0.06] border border-white/10">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-brandRed to-red-700 flex items-center justify-center text-white text-xs font-black shrink-0">
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-white truncate">{user.name}</p>
              <p className="text-[10px] text-slate-400 capitalize">{user.role.replace(/_/g, ' ')}</p>
            </div>
          </div>
        )}
        <button
          onClick={handleLogout}
          disabled={isLoggingOut}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold text-red-400 hover:bg-red-500/10 hover:text-red-300 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isLoggingOut ? (
            <>
              <i className="fa-solid fa-spinner fa-spin" />
              {t.common.loading}
            </>
          ) : (
            <>
              <i className="fa-solid fa-right-from-bracket" />
              {t.nav.logout}
            </>
          )}
        </button>
        <p className="text-center text-[10px] text-slate-500">StarNet Business OS v{APP_VERSION}</p>
      </div>
    </div>
  );

  if (mobile) {
    return (
      <>
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-sm"
            onClick={onClose}
          />
        )}
        <aside
          className={`dark fixed top-0 left-0 z-50 h-full w-72 max-w-[85vw] bg-brandNavy shadow-2xl transform transition-transform duration-300 ease-in-out ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {sidebarContent}
        </aside>
      </>
    );
  }

  return (
    <aside className="dark hidden md:flex flex-col w-64 shrink-0 bg-brandNavy border-r border-white/5 h-screen sticky top-0 overflow-hidden">
      {sidebarContent}
    </aside>
  );
}
