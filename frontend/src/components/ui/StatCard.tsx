'use client';

import Link from 'next/link';
import { PREMIUM_SURFACES, PREMIUM_DEPTH } from '@/lib/design-tokens';

interface StatCardProps {
  title: string;
  value: string | number;
  icon: string;
  color?: 'red' | 'emerald' | 'blue' | 'amber' | 'purple';
  subtitle?: string;
  trend?: { value: number; label: string };
  href?: string;
}

const colorMap = {
  red:     { bg: 'bg-red-50 dark:bg-red-900/20',     icon: 'bg-brandRed text-white',  text: 'text-brandRed' },
  emerald: { bg: 'bg-emerald-50 dark:bg-emerald-900/20', icon: 'bg-emerald-500 text-white', text: 'text-emerald-600' },
  blue:    { bg: 'bg-blue-50 dark:bg-blue-900/20',   icon: 'bg-blue-500 text-white',  text: 'text-blue-600' },
  amber:   { bg: 'bg-amber-50 dark:bg-amber-900/20', icon: 'bg-amber-500 text-white', text: 'text-amber-600' },
  purple:  { bg: 'bg-purple-50 dark:bg-purple-900/20', icon: 'bg-purple-500 text-white', text: 'text-purple-600' },
};

export default function StatCard({ title, value, icon, color = 'red', subtitle, trend, href }: StatCardProps) {
  const c = colorMap[color];
  const inner = (
    <div className={`${PREMIUM_SURFACES.cardPrimary} ${PREMIUM_DEPTH.medium} p-3 sm:p-4 fade-in flex items-start gap-3 overflow-hidden ${c.bg} ${href ? 'hover:opacity-90 active:scale-[0.98] transition-all cursor-pointer' : ''}`}>
      <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 ${c.icon}`}>
        <i className={`fa-solid ${icon} text-base sm:text-lg`} />
      </div>
      <div className="flex-1 min-w-0 overflow-hidden">
        <p className="text-[10px] sm:text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider leading-tight line-clamp-2">{title}</p>
        <p title={String(value)} className={`text-lg sm:text-xl font-black mt-0.5 truncate tabular-nums ${c.text}`}>{value}</p>
        {subtitle && <p className="text-[10px] sm:text-xs text-gray-500 dark:text-gray-400 mt-0.5 truncate">{subtitle}</p>}
        {trend && (
          <p className={`text-[10px] sm:text-xs font-semibold mt-1 ${trend.value >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
            <i className={`fa-solid ${trend.value >= 0 ? 'fa-arrow-up' : 'fa-arrow-down'} mr-1`} />
            {Math.abs(trend.value)}% {trend.label}
          </p>
        )}
      </div>
    </div>
  );
  return href ? <Link href={href} className="block">{inner}</Link> : inner;
}
