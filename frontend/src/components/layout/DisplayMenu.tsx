'use client';

import { useEffect, useState } from 'react';
import { useAppStore } from '@/store/store';

const SIZE_KEY = 'starnet_large_text';

/** Theme and text size, in words, for people who do not read icons. */
export default function DisplayMenu() {
  const { theme, setTheme, language } = useAppStore();
  const bnLang = language === 'bn';
  const [open, setOpen] = useState(false);
  const [large, setLarge] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(SIZE_KEY) === '1';
    setLarge(saved);
    document.documentElement.classList.toggle('large-text', saved);
  }, []);

  const pickSize = (value: boolean) => {
    setLarge(value);
    localStorage.setItem(SIZE_KEY, value ? '1' : '0');
    document.documentElement.classList.toggle('large-text', value);
  };

  const themes = [
    { id: 'light', icon: 'fa-sun', label: bnLang ? 'আলো' : 'Light' },
    { id: 'dark', icon: 'fa-moon', label: bnLang ? 'অন্ধকার' : 'Dark' },
    { id: 'system', icon: 'fa-circle-half-stroke', label: bnLang ? 'অটো' : 'Auto' },
  ] as const;

  const option = (active: boolean) =>
    `flex-1 flex flex-col items-center gap-1 py-2.5 rounded-xl text-xs font-bold ${
      active ? 'bg-brandRed text-white shadow-brand' : 'bg-gray-100 dark:bg-white/[0.07] text-gray-700 dark:text-gray-200'
    }`;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={bnLang ? 'দেখার সেটিং' : 'Display settings'}
        title={bnLang ? 'দেখার সেটিং' : 'Display settings'}
        className="w-10 h-10 rounded-xl flex items-center justify-center bg-gray-100 dark:bg-white/[0.07] text-gray-600 dark:text-gray-300 font-black"
      >
        {bnLang ? 'অ' : 'Aa'}
      </button>
      {open && (
        <>
          <div aria-hidden="true" className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-12 w-64 z-50 glass-card !shadow-xl p-3 space-y-3 fade-in">
            <div>
              <p className="form-label">{bnLang ? 'রং' : 'Theme'}</p>
              <div className="flex gap-1.5">
                {themes.map((th) => (
                  <button key={th.id} type="button" aria-pressed={theme === th.id} className={option(theme === th.id)} onClick={() => setTheme(th.id)}>
                    <i className={`fa-solid ${th.icon}`} />
                    {th.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="form-label">{bnLang ? 'লেখার আকার' : 'Text size'}</p>
              <div className="flex gap-1.5">
                <button type="button" aria-pressed={!large} className={option(!large)} onClick={() => pickSize(false)}>
                  <span className="text-sm">A</span>{bnLang ? 'সাধারণ' : 'Normal'}
                </button>
                <button type="button" aria-pressed={large} className={option(large)} onClick={() => pickSize(true)}>
                  <span className="text-lg leading-none">A</span>{bnLang ? 'বড়' : 'Large'}
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
