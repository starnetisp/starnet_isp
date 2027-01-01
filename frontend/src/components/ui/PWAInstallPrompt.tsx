'use client';

import { useState, useEffect } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'starnet_pwa_dismissed';
const SNOOZE_KEY  = 'starnet_pwa_snoozed_until';
const SNOOZE_DAYS = 3;

function isIOSSafari(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) && /WebKit/.test(ua) && !/CriOS|FxiOS|OPiOS|EdgiOS/.test(ua);
}

function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as { standalone?: boolean }).standalone === true
  );
}

export default function PWAInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible]   = useState(false);
  const [isIOS, setIsIOS]       = useState(false);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (isStandalone()) return;
    if (localStorage.getItem(DISMISS_KEY) === '1') return;
    const snoozedUntil = localStorage.getItem(SNOOZE_KEY);
    if (snoozedUntil && Date.now() < parseInt(snoozedUntil)) return;

    const ios = isIOSSafari();
    setIsIOS(ios);

    if (ios) {
      const t = setTimeout(() => setVisible(true), 3500);
      return () => clearTimeout(t);
    }

    // Check if the event was captured early (before React mounted) by the inline <head> script
    type WinWithPrompt = typeof window & { __pwaPrompt?: BeforeInstallPromptEvent };
    const early = (window as WinWithPrompt).__pwaPrompt;
    if (early) {
      delete (window as WinWithPrompt).__pwaPrompt;
      setDeferredPrompt(early);
      setVisible(true);
      return;
    }

    // Fallback: listen for future events (rare — usually fires before mount)
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setVisible(true);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (!visible) return null;
  if (!isIOS && !deferredPrompt) return null;

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    setInstalling(true);
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    setInstalling(false);
    if (outcome === 'accepted') {
      setVisible(false);
      setDeferredPrompt(null);
    }
  };

  const handleDismiss = () => {
    setVisible(false);
    localStorage.setItem(DISMISS_KEY, '1');
  };

  const handleSnooze = () => {
    setVisible(false);
    localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_DAYS * 24 * 60 * 60 * 1000));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Install StarNet app"
      className="fixed bottom-20 md:!bottom-5 left-3 right-3 sm:left-auto sm:right-5 sm:bottom-5 sm:w-[340px] z-[9999] animate-slide-up"
    >
      <div className="relative overflow-hidden rounded-2xl border border-gray-200/70 dark:border-white/10 bg-white dark:bg-slate-900 shadow-2xl shadow-black/15 dark:shadow-black/60">

        {/* Gradient accent bar */}
        <div className="h-[3px] bg-gradient-to-r from-brandRed via-red-500 to-orange-500" />

        <div className="p-5">
          {/* Header row */}
          <div className="flex items-start gap-3.5 mb-4">
            <div className="w-[52px] h-[52px] rounded-2xl bg-gradient-to-br from-brandRed to-red-700 flex items-center justify-center shadow-lg shadow-brandRed/30 shrink-0">
              <i className="fa-solid fa-wifi text-white text-xl" />
            </div>
            <div className="flex-1 min-w-0 pt-0.5">
              <p className="text-[15px] font-black text-gray-900 dark:text-white leading-snug">StarNet Business OS</p>
              <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5 leading-snug">
                {isIOS ? 'হোম স্ক্রিনে অ্যাড করুন' : 'অ্যাপ হিসেবে ইনস্টল করুন'}
              </p>
            </div>
            <button
              onClick={handleDismiss}
              aria-label="Close"
              className="w-7 h-7 rounded-full bg-gray-100 dark:bg-slate-800 flex items-center justify-center text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-200 dark:hover:bg-slate-700 transition-colors shrink-0 -mt-0.5 -mr-0.5"
            >
              <i className="fa-solid fa-xmark text-[11px]" />
            </button>
          </div>

          {/* Feature pills */}
          <div className="flex gap-1.5 mb-4 flex-wrap">
            {[
              { icon: 'fa-bolt',        label: 'দ্রুত লোড' },
              { icon: 'fa-plug-circle-xmark',  label: 'অফলাইন' },
              { icon: 'fa-expand',      label: 'ফুলস্ক্রিন' },
            ].map(({ icon, label }) => (
              <span
                key={label}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-brandRed/[0.08] dark:bg-brandRed/[0.15] text-brandRed text-[11px] font-semibold"
              >
                <i className={`fa-solid ${icon} text-[9px]`} />
                {label}
              </span>
            ))}
          </div>

          {/* iOS step-by-step OR install button */}
          {isIOS ? (
            <div className="bg-gray-50 dark:bg-slate-800/70 rounded-xl p-3.5 mb-4">
              <p className="text-[11px] font-bold text-gray-600 dark:text-gray-400 uppercase tracking-wide mb-2.5">
                ইনস্টল করুন ৩ ধাপে
              </p>
              <div className="space-y-2.5">
                {[
                  { icon: 'fa-arrow-up-from-bracket', text: 'Safari-এ Share বাটন ট্যাপ করুন' },
                  { icon: 'fa-square-plus',           text: '"Add to Home Screen" বেছে নিন' },
                  { icon: 'fa-check',                 text: '"Add" ট্যাপ করলেই হলো ✓' },
                ].map(({ icon, text }, idx) => (
                  <div key={idx} className="flex items-center gap-2.5">
                    <div className="w-[22px] h-[22px] rounded-full bg-brandRed/15 flex items-center justify-center shrink-0">
                      <i className={`fa-solid ${icon} text-brandRed text-[9px]`} />
                    </div>
                    <p className="text-xs text-gray-600 dark:text-gray-400">{text}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <button
              onClick={handleInstall}
              disabled={installing}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-brandRed to-red-600 hover:from-red-600 hover:to-red-700 active:scale-[0.98] text-white text-sm font-black transition-all shadow-md shadow-brandRed/25 disabled:opacity-60 mb-3 flex items-center justify-center gap-2"
            >
              {installing
                ? <><i className="fa-solid fa-circle-notch fa-spin" /> ইনস্টল হচ্ছে...</>
                : <><i className="fa-solid fa-download" /> এখনই ইনস্টল করুন</>
              }
            </button>
          )}

          {/* Snooze / permanent dismiss */}
          <div className="flex gap-1 -mb-1">
            <button
              onClick={handleSnooze}
              className="flex-1 py-2 rounded-xl text-[11px] font-semibold text-gray-400 dark:text-gray-500 hover:bg-gray-100 dark:hover:bg-slate-800 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
            >
              পরে মনে করিয়ে দিন
            </button>
            <button
              onClick={handleDismiss}
              className="flex-1 py-2 rounded-xl text-[11px] font-semibold text-gray-400 dark:text-gray-500 hover:bg-gray-100 dark:hover:bg-slate-800 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
            >
              আর দেখাবেন না
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
