'use client';

import { useState, useEffect, useCallback } from 'react';

export const dynamic = 'force-static';

const QUICK_LINKS = [
  { href: '/dashboard',            icon: 'fa-gauge-high',        label: 'ড্যাশবোর্ড' },
  { href: '/dashboard/customers',  icon: 'fa-users',             label: 'কাস্টমার' },
  { href: '/dashboard/billing',    icon: 'fa-file-invoice',      label: 'বিলিং' },
  { href: '/dashboard/payments',   icon: 'fa-money-bill-wave',   label: 'পেমেন্ট' },
];

const RETRY_AFTER = 30;

export default function OfflinePage() {
  const [retryIn,  setRetryIn]  = useState(RETRY_AFTER);
  const [retrying, setRetrying] = useState(false);
  const [online,   setOnline]   = useState(false);

  const handleRetry = useCallback(() => {
    setRetrying(true);
    window.location.reload();
  }, []);

  // Detect network return
  useEffect(() => {
    const onOnline = () => { setOnline(true); handleRetry(); };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [handleRetry]);

  // Auto-retry countdown
  useEffect(() => {
    if (retrying || online) return;
    if (retryIn <= 0) { handleRetry(); return; }
    const t = setInterval(() => setRetryIn(n => n - 1), 1000);
    return () => clearInterval(t);
  }, [retryIn, retrying, online, handleRetry]);

  const progressPct = Math.round(((RETRY_AFTER - retryIn) / RETRY_AFTER) * 100);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 dark:bg-slate-950 px-5 py-10">
      <div className="w-full max-w-sm">

        {/* Icon */}
        <div className="flex justify-center mb-7">
          <div className="relative">
            <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-brandRed/10 to-red-200/30 dark:from-brandRed/20 dark:to-red-900/20 flex items-center justify-center ring-1 ring-brandRed/15 dark:ring-brandRed/20">
              <i className="fa-solid fa-plug-circle-xmark text-4xl text-brandRed" />
            </div>
            {/* Pulsing ring */}
            <span className="absolute inset-0 rounded-3xl animate-ping opacity-10 bg-brandRed pointer-events-none" />
          </div>
        </div>

        {/* Heading */}
        <div className="text-center mb-8">
          <h1 className="text-2xl font-black text-gray-900 dark:text-white mb-2">
            অফলাইন
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed">
            ইন্টারনেট সংযোগ পাওয়া যাচ্ছে না।<br />
            নেটওয়ার্ক ফিরে এলে স্বয়ংক্রিয়ভাবে রিফ্রেশ হবে।
          </p>
        </div>

        {/* Retry button + countdown */}
        <div className="mb-7">
          <button
            onClick={handleRetry}
            disabled={retrying}
            className="w-full flex items-center justify-center gap-2.5 py-3.5 rounded-2xl bg-brandRed hover:bg-red-700 active:bg-red-800 text-white font-bold text-sm transition-all shadow-lg shadow-brandRed/25 disabled:opacity-70"
          >
            {retrying ? (
              <><i className="fa-solid fa-circle-notch fa-spin" /> সংযোগ করা হচ্ছে…</>
            ) : (
              <><i className="fa-solid fa-rotate" /> এখনই চেষ্টা করুন</>
            )}
          </button>

          {/* Progress bar countdown */}
          {!retrying && (
            <div className="mt-3">
              <div className="flex justify-between items-center mb-1.5">
                <span className="text-[11px] text-gray-400 dark:text-gray-500">স্বয়ংক্রিয় retry</span>
                <span className="text-[11px] text-gray-400 dark:text-gray-500 tabular-nums">{retryIn}s</span>
              </div>
              <div className="h-1 w-full rounded-full bg-gray-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-brandRed/50 transition-all duration-1000 ease-linear"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Quick links — cached pages */}
        <div className="mb-6">
          <p className="text-[11px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-3 text-center">
            ক্যাশড পেজে যান
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            {QUICK_LINKS.map(({ href, icon, label }) => (
              <a
                key={href}
                href={href}
                className="flex items-center gap-2.5 px-3.5 py-3 rounded-xl bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 hover:border-brandRed/30 hover:bg-red-50/50 dark:hover:bg-brandRed/5 transition-colors group"
              >
                <i className={`fa-solid ${icon} text-gray-400 dark:text-gray-500 group-hover:text-brandRed text-sm transition-colors`} />
                <span className="text-xs font-semibold text-gray-600 dark:text-gray-400 group-hover:text-brandRed transition-colors">{label}</span>
              </a>
            ))}
          </div>
        </div>

        {/* Footer note */}
        <p className="text-center text-[11px] text-gray-400 dark:text-gray-600">
          <i className="fa-solid fa-circle-info mr-1" />
          আগে দেখা পেজগুলো অফলাইনেও চালু থাকে
        </p>

      </div>
    </div>
  );
}
