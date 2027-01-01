'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAppStore } from '@/store/store';
import en from '@/i18n/en';
import bn from '@/i18n/bn';

/** Phone-only shortcut bar for the everyday tasks; the full menu stays in the drawer. */
export default function BottomNav() {
  const pathname = usePathname();
  const { language, toggleSidebar } = useAppStore();
  const t = language === 'bn' ? bn : en;
  const bnLang = language === 'bn';

  const items = [
    { href: '/dashboard', icon: 'fa-house', label: bnLang ? 'হোম' : 'Home' },
    { href: '/dashboard/customers', icon: 'fa-users', label: t.nav.customers },
    { href: '/dashboard/dues', icon: 'fa-money-bill-wave', label: bnLang ? 'পেমেন্ট' : 'Payment' },
    { href: '/dashboard/billing', icon: 'fa-file-invoice-dollar', label: bnLang ? 'বিল' : 'Bills' },
  ];

  const base = 'flex-1 min-w-0 flex flex-col items-center gap-0.5 py-2 rounded-xl text-[10px] font-bold';

  return (
    <nav
      aria-label="Quick navigation"
      className="md:hidden no-print shrink-0 flex gap-1 px-2 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] bg-white/95 dark:bg-brandNavy/95 backdrop-blur-xl border-t border-gray-200 dark:border-white/10"
    >
      {items.map((item) => {
        const active = item.href === '/dashboard' ? pathname === item.href : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={`${base} ${active ? 'text-brandRed bg-brandRed/10' : 'text-gray-500 dark:text-gray-400'}`}
          >
            <i className={`fa-solid ${item.icon} text-lg`} />
            <span className="truncate max-w-full px-1">{item.label}</span>
          </Link>
        );
      })}
      <button type="button" onClick={toggleSidebar} className={`${base} text-gray-500 dark:text-gray-400`}>
        <i className="fa-solid fa-bars text-lg" />
        <span>{bnLang ? 'মেনু' : 'Menu'}</span>
      </button>
    </nav>
  );
}
