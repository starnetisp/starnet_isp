'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAppStore } from '@/store/store';

/** One "New" button with every everyday task, shown on all pages. */
export default function QuickAdd() {
  const pathname = usePathname();
  const { language, hasPermission } = useAppStore();
  const bnLang = language === 'bn';
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

  const actions = [
    { show: hasPermission('customers', 'create'), href: '/dashboard/customers?new=1', icon: 'fa-user-plus', color: 'from-blue-500 to-indigo-600',
      title: bnLang ? 'নতুন গ্রাহক' : 'New customer', hint: bnLang ? 'সংযোগ নেওয়া ব্যক্তির তথ্য যোগ করুন' : 'Add a new connection' },
    { show: hasPermission('payments', 'create'), href: '/dashboard/dues', icon: 'fa-money-bill-wave', color: 'from-emerald-500 to-emerald-700',
      title: bnLang ? 'পেমেন্ট নিন' : 'Take payment', hint: bnLang ? 'বকেয়া তালিকা থেকে টাকা জমা করুন' : 'Collect from the due list' },
    { show: hasPermission('billing', 'create'), href: '/dashboard/billing', icon: 'fa-file-invoice', color: 'from-amber-400 to-orange-600',
      title: bnLang ? 'বিল তৈরি' : 'Create bill', hint: bnLang ? 'একজনের বা পুরো মাসের বিল' : 'For one customer or the whole month' },
    { show: hasPermission('finance', 'create'), href: '/dashboard/finance?new=income', icon: 'fa-arrow-trend-up', color: 'from-teal-500 to-cyan-700',
      title: bnLang ? 'আয় লিখুন' : 'Add income', hint: bnLang ? 'বিলের বাইরের আয়' : 'Money received outside bills' },
    { show: hasPermission('finance', 'create'), href: '/dashboard/finance?new=expense', icon: 'fa-arrow-trend-down', color: 'from-brandRed to-red-700',
      title: bnLang ? 'খরচ লিখুন' : 'Add expense', hint: bnLang ? 'অফিস বা লাইনের খরচ' : 'Office or line costs' },
  ].filter((a) => a.show);

  if (!actions.length) return null;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="btn-primary !h-10 !py-0 !px-3 flex items-center gap-2"
      >
        <i className={`fa-solid fa-plus transition-transform ${open ? 'rotate-45' : ''}`} />
        <span className="hidden sm:inline">{bnLang ? 'নতুন' : 'New'}</span>
      </button>

      {open && (
        <>
          <div aria-hidden="true" className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div role="menu" className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-16 sm:top-12 sm:w-80 z-50 glass-card !shadow-xl p-2 fade-in">
            {actions.map((a) => (
              <Link key={a.href} href={a.href} role="menuitem" onClick={() => setOpen(false)}
                className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-gray-100 dark:hover:bg-white/[0.06]">
                <span className={`w-10 h-10 shrink-0 rounded-xl bg-gradient-to-br text-white flex items-center justify-center shadow-md ${a.color}`}>
                  <i className={`fa-solid ${a.icon}`} />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold text-gray-900 dark:text-white">{a.title}</span>
                  <span className="block text-xs text-gray-500 dark:text-gray-400">{a.hint}</span>
                </span>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
