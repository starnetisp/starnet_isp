'use client';

import { useEffect, useRef, useState } from 'react';
import { useOfflineSync } from '@/hooks/useOfflineSync';
import { useConnection } from '@/hooks/useNetworkStatus';
import { useAppStore } from '@/store/store';
import { swalConfirm } from '@/lib/swal';

export default function OfflineBanner() {
  const { isOnline, pending, syncing, lastSyncAt, sync, discardQueue } = useOfflineSync();

  const connection = useConnection();
  const bn = useAppStore((s) => s.language) === 'bn';
  // shown for a few seconds, and only after the connection really was lost
  const [restored, setRestored] = useState(false);
  const wasDown = useRef(false);
  useEffect(() => {
    if (connection !== 'online') { wasDown.current = true; setRestored(false); return; }
    if (!wasDown.current) return;
    wasDown.current = false;
    setRestored(true);
    const hide = setTimeout(() => setRestored(false), 4000);
    return () => clearTimeout(hide);
  }, [connection]);

  if (isOnline && pending === 0) {
    return restored ? (
      <div role="status" className="flex items-center gap-2 px-4 py-2 text-xs font-bold no-print bg-emerald-50 dark:bg-emerald-900/20 border-b border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400">
        <i className="fa-solid fa-wifi" />{bn ? 'ইন্টারনেট সংযোগ ফিরে এসেছে' : 'Back online'}
      </div>
    ) : null;
  }

  const fmtTime = (d: Date) =>
    d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const handleDiscard = async () => {
    const result = await swalConfirm({
      title: bn ? 'অপেক্ষমাণ পরিবর্তন মুছে ফেলবেন?' : 'Discard waiting changes?',
      text: bn ? `${pending}টি পরিবর্তন বাতিল হয়ে যাবে, সার্ভারে জমা হবে না।` : `${pending} change(s) will be dropped and never saved.`,
      confirmText: bn ? 'হ্যাঁ, মুছুন' : 'Yes, discard',
      cancelText: bn ? 'বাতিল' : 'Cancel',
      icon: 'warning',
    });
    if (result.isConfirmed) await discardQueue();
  };

  return (
    <div
      className={`flex items-center gap-3 px-4 py-2.5 text-xs font-semibold transition-all duration-300 no-print ${
        isOnline
          ? 'bg-amber-50 dark:bg-amber-900/20 border-b border-amber-200 dark:border-amber-700 text-amber-800 dark:text-amber-300'
          : 'bg-red-50 dark:bg-red-900/20 border-b border-red-200 dark:border-red-800 text-red-700 dark:text-red-400'
      }`}
    >
      {/* Status icon */}
      <span className="shrink-0">
        {isOnline ? (
          <i className="fa-solid fa-wifi text-amber-500 dark:text-amber-400" />
        ) : (
          <i className="fa-solid fa-plug-circle-xmark text-red-500 dark:text-red-400" />
        )}
      </span>

      {/* Message */}
      <span className="flex-1 min-w-0">
        {!isOnline ? (
          <>
            <span className="font-bold">
              {connection === 'unreachable'
                ? (bn ? 'সার্ভারে পৌঁছানো যাচ্ছে না' : 'Server not reachable')
                : (bn ? 'ইন্টারনেট নেই — অফলাইন' : 'No internet — offline')}
            </span>
            <span className="ml-1.5 opacity-80">{bn ? 'আগে খোলা তথ্য দেখানো হচ্ছে' : 'Showing saved information'}</span>
            {pending > 0 && (
              <span className="ml-1.5 opacity-80">
                — {bn ? `${pending}টি পরিবর্তন সংরক্ষিত, নেট এলে জমা হবে` : `${pending} change(s) saved, will be sent when online`}
              </span>
            )}
          </>
        ) : pending > 0 ? (
          <>
            <span className="font-bold">{bn ? `${pending}টি পরিবর্তন` : `${pending} change(s)`}</span>
            <span className="ml-1.5 opacity-80">{bn ? 'অপেক্ষায় আছে' : 'waiting'}</span>
            {lastSyncAt && (
              <span className="ml-2 opacity-60">· {bn ? 'সর্বশেষ চেষ্টা' : 'last sync'} {fmtTime(lastSyncAt)}</span>
            )}
          </>
        ) : null}
      </span>

      {/* Sync button — only when online + pending */}
      {isOnline && pending > 0 && (
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={sync}
            disabled={syncing}
            className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-100 dark:bg-amber-900/40 hover:bg-amber-200 dark:hover:bg-amber-800/50 text-amber-800 dark:text-amber-300 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <i className={`fa-solid fa-rotate text-xs ${syncing ? 'fa-spin' : ''}`} />
            {syncing ? (bn ? 'জমা হচ্ছে…' : 'Syncing…') : (bn ? 'এখনই জমা দিন' : 'Sync now')}
          </button>
          <button
            onClick={handleDiscard}
            disabled={syncing}
            title={bn ? 'অপেক্ষমাণ পরিবর্তন মুছুন' : 'Discard waiting changes'}
            className="flex items-center justify-center w-7 h-7 rounded-xl bg-amber-100 dark:bg-amber-900/40 hover:bg-red-100 dark:hover:bg-red-900/40 text-amber-700 dark:text-amber-400 hover:text-red-600 dark:hover:text-red-400 transition-colors disabled:opacity-50"
          >
            <i className="fa-solid fa-trash-can text-xs" />
          </button>
        </div>
      )}
    </div>
  );
}
