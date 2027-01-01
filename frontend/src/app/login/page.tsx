'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import { useAppStore } from '@/store/store';
import en from '@/i18n/en';
import bn from '@/i18n/bn';
import { LogoImage } from '@/components/ui/StarNetLogo';
import Credits from '@/components/ui/Credits';

export default function LoginPage() {
  const router = useRouter();
  const { setAuth, language, setLanguage, theme, setTheme } = useAppStore();
  const t = language === 'bn' ? bn : en;

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [keep, setKeep] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // installed app on a phone: staying signed in is what makes offline use possible
    setKeep(window.matchMedia('(display-mode: standalone)').matches);
  }, []);

  useEffect(() => {
    useAppStore.getState().hydrateAuth();
    const token = useAppStore.getState().token;
    if (!token) return;

    // Already signed in: open the app even with no internet. A rejected token signs out on the first request.
    router.replace('/dashboard');
  }, [router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    setLoading(true);
    setError('');

    try {
      const { data } = await api.post('/auth/login', { username, password });
      setAuth(data.user, data.access_token, data.permissions ?? [], keep);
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

  const bnLang = language === 'bn';
  const features = [
    { icon: 'fa-users', title: bnLang ? 'গ্রাহক ব্যবস্থাপনা' : 'Customer management', text: bnLang ? 'প্যাকেজ, সংযোগ ও বকেয়া এক জায়গায়' : 'Packages, connections and dues in one place' },
    { icon: 'fa-file-invoice-dollar', title: bnLang ? 'স্বয়ংক্রিয় বিলিং' : 'Billing & collections', text: bnLang ? 'ইনভয়েস, রসিদ ও পিডিএফ এক ক্লিকে' : 'Invoices, receipts and PDF in one click' },
    { icon: 'fa-chart-line', title: bnLang ? 'হিসাব ও রিপোর্ট' : 'Accounts & reports', text: bnLang ? 'দৈনিক-মাসিক আয়-ব্যয় ও লাভ' : 'Daily and monthly income, expense and profit' },
  ];
  const field = 'w-full pl-11 py-3.5 rounded-2xl bg-white dark:bg-gray-900/70 border border-gray-200 dark:border-gray-700 shadow-sm text-sm text-gray-800 dark:text-gray-100 font-medium placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-4 focus:ring-brandRed/15 focus:border-brandRed transition';

  return (
    <div className="min-h-screen app-canvas lg:grid lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel — desktop only */}
      <aside className="hidden lg:flex relative overflow-hidden flex-col justify-between p-12 xl:p-16 bg-brandNavy text-white">
        <div aria-hidden="true" className="absolute -top-32 -right-24 w-[28rem] h-[28rem] rounded-full bg-brandRed/35 blur-3xl" />
        <div aria-hidden="true" className="absolute -bottom-40 -left-24 w-[30rem] h-[30rem] rounded-full bg-blue-600/25 blur-3xl" />

        <div className="relative w-fit">
          <LogoImage width={170} height={70} priority />
        </div>

        <div className="relative max-w-lg">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-bold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            Business OS 2.0
          </span>
          <h1 className="mt-5 text-4xl xl:text-5xl font-black leading-tight tracking-tight">
            {bnLang ? 'আপনার ইন্টারনেট ব্যবসা, সম্পূর্ণ নিয়ন্ত্রণে' : 'Run your internet business with complete control'}
          </h1>
          <ul className="mt-10 space-y-4">
            {features.map((f) => (
              <li key={f.icon} className="flex items-center gap-4 p-4 rounded-2xl bg-white/[0.06] border border-white/10">
                <span className="w-11 h-11 shrink-0 rounded-xl bg-gradient-to-br from-brandRed to-red-700 flex items-center justify-center shadow-brand">
                  <i className={`fa-solid ${f.icon}`} />
                </span>
                <span>
                  <span className="block font-bold">{f.title}</span>
                  <span className="block text-sm text-slate-300">{f.text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-slate-400">StarNet — a higher speed internet</p>
      </aside>

      {/* Form column */}
      <main className="min-h-screen flex flex-col px-5 py-4">
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setLanguage(language === 'en' ? 'bn' : 'en')}
            className="btn-secondary !px-3.5 !py-2 !text-xs"
          >
            {language === 'en' ? 'বাংলা' : 'English'}
          </button>
          <button
            type="button"
            onClick={cycleTheme}
            title={theme === 'dark' ? 'Dark' : theme === 'light' ? 'Light' : 'System'}
            aria-label="Change theme"
            className="btn-secondary !px-3 !py-2"
          >
            <i className={`fa-solid ${themeIcon} text-sm`} />
          </button>
        </div>

        <div className="flex-1 flex items-center justify-center py-8">
          <div className="w-full max-w-[400px] fade-in">
            <div className="lg:hidden mx-auto mb-6 w-fit">
              <LogoImage width={190} height={80} priority />
            </div>

            <div className="glass-card !rounded-3xl !shadow-xl p-6 sm:p-8">
              <h2 className="text-2xl font-black tracking-tight text-gray-900 dark:text-white">
                {bnLang ? 'স্বাগতম 👋' : 'Welcome back 👋'}
              </h2>
              <p className="mt-1 mb-6 text-sm text-gray-500 dark:text-gray-400">
                {bnLang ? 'আপনার অ্যাকাউন্টে সাইন ইন করুন' : 'Sign in to your account'}
              </p>

              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label htmlFor="username" className="form-label">
                    {bnLang ? 'ব্যবহারকারীর নাম' : 'Username'}
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-gray-400">
                      <i className="fa-solid fa-user text-sm" />
                    </span>
                    <input
                      id="username"
                      type="text"
                      placeholder={bnLang ? 'ইউজারনেম লিখুন' : 'Enter username'}
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      required
                      autoComplete="username"
                      autoCapitalize="none"
                      className={`${field} pr-4`}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="password" className="form-label">
                    {bnLang ? 'পাসওয়ার্ড' : 'Password'}
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-gray-400">
                      <i className="fa-solid fa-lock text-sm" />
                    </span>
                    <input
                      id="password"
                      type={showPw ? 'text' : 'password'}
                      placeholder="••••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      autoComplete="current-password"
                      className={`${field} pr-12`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPw(!showPw)}
                      aria-label={showPw ? 'Hide password' : 'Show password'}
                      className="absolute inset-y-0 right-0 flex items-center px-4 rounded-r-2xl text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                    >
                      <i className={`fa-solid text-sm ${showPw ? 'fa-eye-slash' : 'fa-eye'}`} />
                    </button>
                  </div>
                </div>

                <label className="flex items-start gap-2.5 text-xs font-semibold text-gray-600 dark:text-gray-300 cursor-pointer">
                  <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} className="mt-0.5 w-4 h-4 accent-brandRed" />
                  <span>{bnLang ? 'এই ডিভাইসে লগইন রাখুন (ইন্টারনেট ছাড়াও খোলা যাবে)' : 'Keep me signed in on this device (opens without internet too)'}</span>
                </label>

                {error && (
                  <div role="alert" className="flex items-start gap-2.5 p-3.5 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-2xl text-red-600 dark:text-red-400 text-xs font-semibold">
                    <i className="fa-solid fa-circle-exclamation shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                <button type="submit" disabled={loading} className="btn-primary w-full !py-3.5 !rounded-2xl !font-black">
                  <span className="flex items-center justify-center gap-2">
                    <i className={`fa-solid ${loading ? 'fa-spinner fa-spin' : 'fa-right-to-bracket'}`} />
                    {loading ? t.common.loading : bnLang ? 'নিরাপদ লগইন' : 'Secure Login'}
                  </span>
                </button>
              </form>
            </div>
          </div>
        </div>

        <Credits className="pb-2" />
      </main>
    </div>
  );
}
