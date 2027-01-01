'use client';

import { useAppStore } from '@/store/store';

/** One-tap day/night switch. "Follow the phone" stays available in the display menu. */
export default function ThemeToggle({ className = '' }: { className?: string }) {
  const { setTheme, language } = useAppStore();
  const label = language === 'bn' ? 'দিন / রাত মোড' : 'Day / night mode';
  const toggle = () => setTheme(document.documentElement.classList.contains('dark') ? 'light' : 'dark');

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className={`w-10 h-10 shrink-0 rounded-xl flex items-center justify-center bg-gray-100 dark:bg-white/[0.07] text-gray-600 dark:text-amber-300 ${className}`}
    >
      <i className="fa-solid fa-moon dark:!hidden" />
      <i className="fa-solid fa-sun !hidden dark:!inline-block" />
    </button>
  );
}
