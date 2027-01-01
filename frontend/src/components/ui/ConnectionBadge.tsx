'use client';

import { useConnection } from '@/hooks/useNetworkStatus';
import { useAppStore } from '@/store/store';

const LOOK = {
  online: { dot: 'bg-emerald-500', text: 'text-emerald-600 dark:text-emerald-400', bn: 'অনলাইন', en: 'Online' },
  offline: { dot: 'bg-red-500', text: 'text-red-600 dark:text-red-400', bn: 'অফলাইন', en: 'Offline' },
  unreachable: { dot: 'bg-amber-500', text: 'text-amber-600 dark:text-amber-400', bn: 'সার্ভার বন্ধ', en: 'No server' },
};

/** Always on screen: a coloured dot on phones, dot and word on wider screens. */
export default function ConnectionBadge({ pending = 0 }: { pending?: number }) {
  const connection = useConnection();
  const language = useAppStore((s) => s.language);
  const look = LOOK[connection];
  const label = look[language === 'bn' ? 'bn' : 'en'];

  return (
    <div role="status" aria-label={label} title={label} data-connection={connection}
      className={`flex items-center gap-1.5 px-1 sm:px-2 text-xs font-bold ${look.text}`}>
      <span className={`h-2.5 w-2.5 rounded-full ${look.dot} ${connection === 'online' ? '' : 'animate-pulse'}`} />
      <span className={connection === 'online' ? 'hidden lg:inline' : 'hidden sm:inline'}>{label}</span>
      {pending > 0 && <span className="rounded-full bg-red-500 px-1.5 text-[10px] text-white">{pending}</span>}
    </div>
  );
}
