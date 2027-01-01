'use client';

import { useOfflineSync } from '@/hooks/useOfflineSync';
import { swalConfirm } from '@/lib/swal';

export default function OfflineBanner() {
  const { isOnline, pending, syncing, lastSyncAt, sync, discardQueue } = useOfflineSync();

  // fully online + nothing pending → hide
  if (isOnline && pending === 0) return null;

  const fmtTime = (d: Date) =>
    d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const handleDiscard = async () => {
    const result = await swalConfirm({
      title: 'Queue মুছে ফেলবেন?',
      text: `${pending}টি pending পরিবর্তন বাতিল হয়ে যাবে এবং server-এ save হবে না।`,
      confirmText: 'হ্যাঁ, মুছুন',
      cancelText: 'বাতিল',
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
            <span className="font-bold">অফলাইন</span>
            {pending > 0 && (
              <span className="ml-1.5 opacity-80">
                — {pending}টি পরিবর্তন সংরক্ষিত, নেট এলে sync হবে
              </span>
            )}
          </>
        ) : pending > 0 ? (
          <>
            <span className="font-bold">{pending}টি পরিবর্তন</span>
            <span className="ml-1.5 opacity-80">অপেক্ষায় আছে</span>
            {lastSyncAt && (
              <span className="ml-2 opacity-60">· সর্বশেষ sync {fmtTime(lastSyncAt)}</span>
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
            {syncing ? 'Syncing…' : 'Sync করুন'}
          </button>
          <button
            onClick={handleDiscard}
            disabled={syncing}
            title="Queue মুছে ফেলুন"
            className="flex items-center justify-center w-7 h-7 rounded-xl bg-amber-100 dark:bg-amber-900/40 hover:bg-red-100 dark:hover:bg-red-900/40 text-amber-700 dark:text-amber-400 hover:text-red-600 dark:hover:text-red-400 transition-colors disabled:opacity-50"
          >
            <i className="fa-solid fa-trash-can text-xs" />
          </button>
        </div>
      )}
    </div>
  );
}
