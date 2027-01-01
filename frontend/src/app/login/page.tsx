'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import { useAppStore } from '@/store/store';
import en from '@/i18n/en';
import bn from '@/i18n/bn';
import { LogoImage } from '@/components/ui/StarNetLogo';

export default function LoginPage() {
  const router = useRouter();
  const { setAuth, language, setLanguage, theme, setTheme } = useAppStore();
  const t = language === 'bn' ? bn : en;

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    useAppStore.getState().hydrateAuth();
    const token = useAppStore.getState().token;
    if (!token) return;

    api.get('/dashboard/stats')
      .then(() => router.replace('/dashboard'))
      .catch(() => useAppStore.getState().logout());
  }, [router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    setLoading(true);
    setError('');

    try {
      const { data } = await api.post('/auth/login', { username, password });
      setAuth(data.user, data.access_token, data.permissions ?? []);
      router.replace('/dashboard');
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Invalid credentials');
      setLoading(false);
    }
  };

  const cycleTheme = () => {
    const order = ['light', 'dark', 'system'] as const;
    setTheme(order[(order.indexOf(theme) + 1) % 3]);
  };

  const themeIcon = theme === 'dark' ? 'fa-moon' : theme === 'light' ? 'fa-sun' : 'fa-adjust';

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-white to-slate-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-900 p-4">

      {/* Top-right controls */}
      <div className="fixed top-4 right-4 flex items-center gap-2 z-10">
        <button
          onClick={() => setLanguage(language === 'en' ? 'bn' : 'en')}
          className="px-3 py-1.5 rounded-xl text-xs font-black bg-white/90 dark:bg-slate-800/90 shadow-md text-gray-700 dark:text-gray-200 hover:bg-brandRed hover:text-white transition-all border border-gray-200 dark:border-gray-700 active:scale-95 backdrop-blur-sm"
        >
          {language === 'en' ? 'বাং' : 'EN'}
        </button>
        <button
          onClick={cycleTheme}
          title={theme === 'dark' ? 'Dark' : theme === 'light' ? 'Light' : 'System'}
          className="w-9 h-9 rounded-xl flex items-center justify-center bg-white/90 dark:bg-slate-800/90 shadow-md text-gray-600 dark:text-gray-300 hover:bg-brandRed hover:text-white transition-all border border-gray-200 dark:border-gray-700 active:scale-95 backdrop-blur-sm"
        >
          <i className={`fa-solid ${themeIcon} text-sm`} />
        </button>
      </div>

      {/* Card */}
      <div className="w-full max-w-[360px] fade-in">
        <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl shadow-gray-200/60 dark:shadow-black/60 border border-gray-100 dark:border-gray-700 overflow-hidden">

          {/* Premium Dark Navy Header with Logo */}
          <div className="bg-gradient-to-br from-slate-800 via-slate-800 to-slate-900 dark:from-slate-900 dark:to-slate-950 px-8 pt-8 pb-7 flex justify-center relative overflow-hidden">
            {/* Subtle background pattern effect */}
            <div className="absolute inset-0 opacity-10">
              <div className="absolute top-0 right-0 w-40 h-40 bg-brandRed rounded-full blur-3xl"></div>
              <div className="absolute bottom-0 left-0 w-40 h-40 bg-blue-500 rounded-full blur-3xl"></div>
            </div>
            {/* Logo container with premium styling */}
            <div className="relative z-10">
              <LogoImage width={220} height={110} priority className="max-w-full" containerBg="premium-dark" />
            </div>
          </div>

          {/* Form */}
          <div className="px-7 pt-7 pb-6">
            <p className="text-center text-sm font-bold text-gray-800 dark:text-gray-100 mb-7">
              {language === 'bn' ? 'আপনার অ্যাকাউন্টে সাইন ইন করুন' : 'Sign in to your account'}
            </p>

            <form onSubmit={handleLogin} className="space-y-4">
              {/* Username */}
              <div>
                <label className="block text-[11px] font-bold text-gray-500 dark:text-gray-400 mb-1.5 uppercase tracking-widest">
                  {language === 'bn' ? 'ব্যবহারকারীর নাম' : 'Username'}
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-gray-400">
                    <i className="fa-solid fa-user text-sm" />
                  </span>
                  <input
                    type="text"
                    placeholder="Enter username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                    autoComplete="username"
                    className="w-full pl-11 pr-4 py-3 rounded-xl bg-gray-50 dark:bg-slate-900/60 border border-gray-200 dark:border-gray-600 text-sm text-gray-800 dark:text-gray-100 font-medium focus:outline-none focus:ring-2 focus:ring-brandRed focus:border-transparent placeholder-gray-400 dark:placeholder-gray-500 transition"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <label className="block text-[11px] font-bold text-gray-500 dark:text-gray-400 mb-1.5 uppercase tracking-widest">
                  {language === 'bn' ? 'পাসওয়ার্ড' : 'Password'}
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-gray-400">
                    <i className="fa-solid fa-lock text-sm" />
                  </span>
                  <input
                    type={showPw ? 'text' : 'password'}
                    placeholder="••••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                    className="w-full pl-11 pr-12 py-3 rounded-xl bg-gray-50 dark:bg-slate-900/60 border border-gray-200 dark:border-gray-600 text-sm text-gray-800 dark:text-gray-100 font-medium focus:outline-none focus:ring-2 focus:ring-brandRed focus:border-transparent placeholder-gray-400 dark:placeholder-gray-500 transition"
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setShowPw(!showPw)}
                    className="absolute inset-y-0 right-0 flex items-center pr-4 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors"
                  >
                    <i className={`fa-solid text-sm ${showPw ? 'fa-eye-slash' : 'fa-eye'}`} />
                  </button>
                </div>
              </div>

              {/* Error */}
              {error && (
                <div className="flex items-start gap-2.5 p-3.5 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl text-red-600 dark:text-red-400 text-xs font-semibold">
                  <i className="fa-solid fa-circle-exclamation shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {/* Submit */}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-brandRed to-red-700 hover:from-red-700 hover:to-red-800 active:from-red-800 active:to-red-900 text-white text-sm font-black transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed shadow-lg shadow-red-200/50 dark:shadow-red-900/40 mt-2 active:scale-[0.98]"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <i className="fa-solid fa-spinner fa-spin" />
                    {t.common.loading}
                  </span>
                ) : (
                  <span className="flex items-center justify-center gap-2">
                    <i className="fa-solid fa-right-to-bracket" />
                    {language === 'bn' ? 'নিরাপদ লগইন' : 'Secure Login'}
                  </span>
                )}
              </button>
            </form>
          </div>

          {/* Footer */}
          <div className="border-t border-gray-100 dark:border-gray-700">
            <a
              href="https://mumainsumon.netlify.app"
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-col items-center gap-0.5 px-7 py-4 hover:bg-gray-50 dark:hover:bg-slate-700/40 transition-colors group"
            >
              <p className="text-[10px] text-gray-400 dark:text-gray-500">
                {t.brand.developer}{' '}
                <span className="font-bold text-brandRed group-hover:underline">
                  {t.brand.developerName}
                </span>
              </p>
              <p className="text-[10px] font-bold text-brandRed group-hover:underline">
                {t.brand.poweredBy}
              </p>
              <p className="text-[9px] text-gray-400 dark:text-gray-600 mt-0.5">
                {t.brand.copyright}
              </p>
            </a>
          </div>
        </div>

        {/* Version */}
        <p className="text-center text-[10px] text-gray-400 dark:text-gray-600 mt-3">
          StarNet Business OS v1.0.0
        </p>
      </div>
    </div>
  );
}
