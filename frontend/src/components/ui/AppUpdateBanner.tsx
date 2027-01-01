'use client';

import { useState, useEffect, useRef } from 'react';

export default function AppUpdateBanner() {
  const [show, setShow]         = useState(false);
  const [reloading, setReloading] = useState(false);
  const triggered = useRef(false);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;

    // Only show the banner when there was already a previous SW controller
    // (i.e., this is an update, not the very first SW install).
    const hadController = !!navigator.serviceWorker.controller;

    const onControllerChange = () => {
      if (triggered.current || !hadController) return;
      triggered.current = true;
      setShow(true);
    };

    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    return () => navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
  }, []);

  if (!show) return null;

  const handleReload = () => {
    setReloading(true);
    window.location.reload();
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-0 inset-x-0 z-[10000] flex items-center justify-between gap-3 px-4 py-2.5 bg-brandRed text-white text-sm font-semibold shadow-lg animate-slide-down no-print"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <i className="fa-solid fa-rocket text-white/90 shrink-0 text-xs" />
        <span className="text-sm font-bold">নতুন ভার্সন পাওয়া গেছে!</span>
        <span className="hidden sm:inline text-xs text-white/75 font-normal">সর্বশেষ আপডেট পেতে রিফ্রেশ করুন।</span>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={handleReload}
          disabled={reloading}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/20 hover:bg-white/30 active:bg-white/40 transition-colors text-white text-xs font-bold disabled:opacity-70"
        >
          {reloading ? (
            <><i className="fa-solid fa-circle-notch fa-spin text-[10px]" /> লোড হচ্ছে…</>
          ) : (
            <><i className="fa-solid fa-rotate text-[10px]" /> আপডেট করুন</>
          )}
        </button>
        <button
          onClick={() => setShow(false)}
          aria-label="পরে আপডেট করব"
          className="w-7 h-7 flex items-center justify-center rounded-full bg-white/15 hover:bg-white/25 transition-colors"
        >
          <i className="fa-solid fa-xmark text-xs" />
        </button>
      </div>
    </div>
  );
}
