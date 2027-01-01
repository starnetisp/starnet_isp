'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import api from '@/lib/api';
import { useAppStore } from '@/store/store';
import en from '@/i18n/en';
import bn from '@/i18n/bn';
import type { ApiListResponse, Customer } from '@/types';

const PAGES = [
  { href: '/dashboard', icon: 'fa-house', key: 'dashboard', words: 'home হোম ড্যাশবোর্ড' },
  { href: '/dashboard/customers', icon: 'fa-users', key: 'customers', words: 'client গ্রাহক' },
  { href: '/dashboard/packages', icon: 'fa-wifi', key: 'packages', words: 'internet plan প্যাকেজ' },
  { href: '/dashboard/billing', icon: 'fa-file-invoice-dollar', key: 'invoices', words: 'bill বিল ইনভয়েস' },
  { href: '/dashboard/dues', icon: 'fa-money-bill-wave', key: 'dues', words: 'payment due টাকা বকেয়া পেমেন্ট' },
  { href: '/dashboard/advance-payments', icon: 'fa-wallet', key: 'advancePayments', words: 'advance অগ্রিম' },
  { href: '/dashboard/operations/collections', icon: 'fa-list-check', key: 'collections', words: 'collector কালেকশন আদায়' },
  { href: '/dashboard/finance', icon: 'fa-calculator', key: 'finance', words: 'income expense আয় ব্যয় খরচ' },
  { href: '/dashboard/daily-accounts', icon: 'fa-book', key: 'dailyAccounts', words: 'today আজ হিসাব' },
  { href: '/dashboard/monthly-accounts', icon: 'fa-calendar-check', key: 'monthlyAccounts', words: 'month মাস হিসাব' },
  { href: '/dashboard/reports', icon: 'fa-chart-line', key: 'reports', words: 'report রিপোর্ট' },
  { href: '/dashboard/admin/sms-logs', icon: 'fa-comment-sms', key: 'sms', words: 'message মেসেজ' },
  { href: '/dashboard/help', icon: 'fa-circle-question', key: 'help', words: 'help guide সাহায্য কিভাবে' },
];

/** Header search: jump to any page, or find a customer by name, phone, ID or area. */
export default function GlobalSearch() {
  const router = useRouter();
  const { language, hasPermission } = useAppStore();
  const t = language === 'bn' ? bn : en;
  const bnLang = language === 'bn';
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!open) setText('');
  }, [open]);

  useEffect(() => {
    const id = setTimeout(() => setQuery(text.trim()), 250);
    return () => clearTimeout(id);
  }, [text]);

  const { data, isFetching } = useQuery<ApiListResponse<Customer>>({
    queryKey: ['global-search', query],
    queryFn: async () => (await api.get(`/customers?search=${encodeURIComponent(query)}&limit=6`)).data,
    enabled: open && query.length >= 2 && hasPermission('customers', 'view'),
  });

  const label = (key: string) =>
    key === 'help' ? (bnLang ? 'সাহায্য' : 'Help') : (t.nav as Record<string, string>)[key] ?? key;

  const q = text.trim().toLowerCase();
  const pages = PAGES.filter((p) => !q || `${label(p.key)} ${p.words}`.toLowerCase().includes(q));
  const customers = query.length >= 2 ? data?.items ?? [] : [];

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  const first = customers[0]
    ? `/dashboard/customers?q=${encodeURIComponent(customers[0].customer_id)}`
    : pages[0]?.href;

  const row = 'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left hover:bg-brandRed/[0.07] focus:bg-brandRed/[0.07]';

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={bnLang ? 'খুঁজুন' : 'Search'}
        className="flex items-center gap-2 h-10 w-10 lg:w-72 justify-center lg:justify-start lg:px-3 rounded-xl bg-gray-100 dark:bg-white/[0.07] text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-white/10"
      >
        <i className="fa-solid fa-magnifying-glass text-sm" />
        <span className="hidden lg:inline flex-1 text-left text-xs font-semibold truncate">
          {bnLang ? 'গ্রাহক বা পেজ খুঁজুন…' : 'Search customers or pages…'}
        </span>
        <kbd className="hidden lg:inline text-[10px] font-bold border border-gray-300 dark:border-white/15 rounded px-1.5">Ctrl K</kbd>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={bnLang ? 'খুঁজুন' : 'Search'}
          className="fixed inset-0 z-[60] flex items-start justify-center p-3 sm:pt-[10vh] bg-slate-950/60 backdrop-blur-sm no-print"
          onClick={(e) => e.target === e.currentTarget && setOpen(false)}
        >
          <div className="w-full max-w-xl glass-card !shadow-xl overflow-hidden fade-in">
            <form
              onSubmit={(e) => { e.preventDefault(); if (first) go(first); }}
              className="flex items-center gap-3 px-4 border-b border-gray-200 dark:border-white/10"
            >
              <i className={`fa-solid ${isFetching ? 'fa-spinner fa-spin' : 'fa-magnifying-glass'} text-gray-400`} />
              <input
                autoFocus
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={bnLang ? 'নাম, ফোন, আইডি, এলাকা বা পেজ লিখুন' : 'Name, phone, ID, area or page'}
                className="flex-1 min-w-0 py-4 bg-transparent text-base font-semibold text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none"
              />
              <button type="button" onClick={() => setOpen(false)} className="text-xs font-bold text-gray-500 min-h-[2.25rem] px-3 rounded-lg border border-gray-200 dark:border-white/10">
                {bnLang ? 'বন্ধ' : 'Close'}
              </button>
            </form>

            <div className="max-h-[60vh] overflow-y-auto p-2">
              {customers.length > 0 && (
                <>
                  <p className="kpi-group-label px-2 mt-1">{t.nav.customers}</p>
                  {customers.map((c) => (
                    <button key={c.id} type="button" className={row}
                      onClick={() => go(`/dashboard/customers?q=${encodeURIComponent(c.customer_id)}`)}>
                      <span className="w-9 h-9 shrink-0 rounded-full bg-gradient-to-br from-brandRed to-red-700 text-white flex items-center justify-center text-sm font-black">
                        {c.name.charAt(0).toUpperCase()}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-bold text-gray-900 dark:text-white truncate">{c.name}</span>
                        <span className="block text-xs text-gray-500 dark:text-gray-400 truncate">
                          {c.customer_id} · {c.phone}{c.area ? ` · ${c.area}` : ''}
                        </span>
                      </span>
                    </button>
                  ))}
                </>
              )}
              {pages.length > 0 && (
                <>
                  <p className="kpi-group-label px-2 mt-2">{bnLang ? 'পেজ' : 'Pages'}</p>
                  {pages.map((p) => (
                    <button key={p.href} type="button" className={row} onClick={() => go(p.href)}>
                      <i className={`fa-solid ${p.icon} w-9 text-center text-brandRed`} />
                      <span className="text-sm font-bold text-gray-800 dark:text-gray-100">{label(p.key)}</span>
                    </button>
                  ))}
                </>
              )}
              {!pages.length && !customers.length && !isFetching && (
                <p className="empty-text text-center py-8">{t.common.noData}</p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
