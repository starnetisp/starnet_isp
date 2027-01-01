'use client';

import Link from 'next/link';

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
  red:     { icon: 'from-brandRed to-red-700',       text: 'text-brandRed dark:text-red-400',         glow: 'bg-brandRed' },
  emerald: { icon: 'from-emerald-500 to-emerald-700', text: 'text-emerald-600 dark:text-emerald-400', glow: 'bg-emerald-500' },
  blue:    { icon: 'from-blue-500 to-indigo-600',    text: 'text-blue-600 dark:text-blue-400',        glow: 'bg-blue-500' },
  amber:   { icon: 'from-amber-400 to-orange-600',   text: 'text-amber-600 dark:text-amber-400',      glow: 'bg-amber-500' },
  purple:  { icon: 'from-purple-500 to-violet-700',  text: 'text-purple-600 dark:text-purple-400',    glow: 'bg-purple-500' },
};

export default function StatCard({ title, value, icon, color = 'red', subtitle, trend, href }: StatCardProps) {
  const c = colorMap[color];
  const inner = (
    <div className={`stat-box premium-card relative h-full p-3 sm:p-4 fade-in overflow-hidden ${href ? 'hover:-translate-y-0.5 active:scale-[0.98] transition-all cursor-pointer' : ''}`}>
      <span aria-hidden="true" className={`absolute -right-8 -top-8 w-24 h-24 rounded-full opacity-[0.09] dark:opacity-[0.14] ${c.glow}`} />
      <div className="stat-body flex items-start gap-3">
      <div className={`w-9 h-9 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0 text-white bg-gradient-to-br shadow-md ${c.icon}`}>
        <i className={`fa-solid ${icon} text-base sm:text-lg`} />
      </div>
      <div className="flex-1 min-w-0 overflow-hidden">
        <p className="text-[10px] sm:text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider leading-tight line-clamp-2">{title}</p>
        <p title={String(value)} className={`text-lg sm:text-2xl font-black mt-0.5 break-words tabular-nums tracking-tight ${c.text}`}>{value}</p>
        {subtitle && <p className="text-[10px] sm:text-xs text-gray-500 dark:text-gray-400 mt-0.5 break-words">{subtitle}</p>}
        {trend && (
          <p className={`text-[10px] sm:text-xs font-semibold mt-1 ${trend.value >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
            <i className={`fa-solid ${trend.value >= 0 ? 'fa-arrow-up' : 'fa-arrow-down'} mr-1`} />
            {Math.abs(trend.value)}% {trend.label}
          </p>
        )}
      </div>
      </div>
    </div>
  );
  return href ? <Link href={href} className="block">{inner}</Link> : inner;
}
