'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '@/lib/api';
import { useAppStore } from '@/store/store';
import en from '@/i18n/en';
import bn from '@/i18n/bn';
import StatCard from '@/components/ui/StatCard';
import RevenueChart from '@/components/dashboard/RevenueChart';
import { formatCurrency, formatDate, getPaymentMethodColor, getActionColor, timeAgo } from '@/lib/utils';
import type { DashboardStats, Payment, ActivityLog } from '@/types';
import Link from 'next/link';

interface CollectorEntry {
  collector_id: number;
  collector_name: string;
  assigned: number;
  collected: number;
  total_amount: number;
  success_rate: number;
}

interface CollectorPerformanceData {
  collectors: CollectorEntry[];
}

type DateRange = 'today' | 'week' | 'month' | 'lastMonth' | 'custom';

function getDateRangeDates(range: DateRange, customFrom: string, customTo: string): { from_date?: string; to_date?: string } {
  const now = new Date();
  // local calendar date — toISOString() is UTC and gives yesterday before 6 am in Bangladesh
  const fmt = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  if (range === 'today') return { from_date: fmt(now), to_date: fmt(now) };
  if (range === 'week') {
    const start = new Date(now); start.setDate(now.getDate() - now.getDay());
    return { from_date: fmt(start), to_date: fmt(now) };
  }
  if (range === 'month') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    return { from_date: fmt(start), to_date: fmt(now) };
  }
  if (range === 'lastMonth') {
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const end = new Date(now.getFullYear(), now.getMonth(), 0);
    return { from_date: fmt(start), to_date: fmt(end) };
  }
  if (range === 'custom') return { from_date: customFrom || undefined, to_date: customTo || undefined };
  return {};
}

export default function DashboardPage() {
  const { language, user, hasPermission } = useAppStore();
  const t = language === 'bn' ? bn : en;

  const [dateRange, setDateRange] = useState<DateRange>('today');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');

  const { from_date, to_date } = getDateRangeDates(dateRange, customFrom, customTo);

  const { data: stats, isLoading: statsLoading } = useQuery<DashboardStats>({
    queryKey: ['dashboard-stats', dateRange, customFrom, customTo],
    queryFn: async () => {
      const p = new URLSearchParams();
      if (from_date) p.set('from_date', from_date);
      if (to_date) p.set('to_date', to_date);
      return (await api.get(`/dashboard/stats?${p}`)).data;
    },
    refetchInterval: 300_000, // only while the page is on screen
  });

  const { data: payments } = useQuery<{ total: number; items: Payment[] }>({
    queryKey: ['payments-recent'],
    queryFn: async () => (await api.get('/payments?limit=5')).data,
  });

  const { data: logs } = useQuery<ActivityLog[]>({
    queryKey: ['activity-logs'],
    queryFn: async () => (await api.get('/dashboard/activity-logs?limit=10')).data,
    // the server refuses it without this permission: don't ask, and don't retry
    enabled: user?.role === 'admin' || user?.role === 'super_admin' || hasPermission('activity_logs', 'view'),
  });

  const canViewFinance =
    user?.role === 'admin' || user?.role === 'super_admin' || hasPermission('finance', 'view');

  const canViewReports =
    user?.role === 'admin' || user?.role === 'super_admin' || hasPermission('reports', 'view');

  const { data: collectorData } = useQuery<CollectorPerformanceData>({
    queryKey: ['collector-performance-dashboard'],
    queryFn: async () => (await api.get('/reports/collector-performance')).data,
    enabled: canViewReports,
    staleTime: 300_000,
  });

  const fmt = (n?: number) => formatCurrency(n ?? 0, language);
  const rangeTitle = (language === 'bn'
    ? { today: 'আজকের আদায়', week: 'এই সপ্তাহের আদায়', month: 'এই মাসের আদায়', lastMonth: 'গত মাসের আদায়', custom: 'বাছাই করা সময়ের আদায়' }
    : { today: "Today's Collection", week: "This Week's Collection", month: "This Month's Collection", lastMonth: "Last Month's Collection", custom: 'Collection in Range' })[dateRange];
  const netPositive = (stats?.net_profit ?? 0) >= 0;

  const collectorBarColor = (rate: number) =>
    rate >= 70 ? 'bg-emerald-500' : rate >= 40 ? 'bg-amber-500' : 'bg-red-500';
  const collectorTextColor = (rate: number) =>
    rate >= 70 ? 'text-emerald-600 dark:text-emerald-400' : rate >= 40 ? 'text-amber-600 dark:text-amber-400' : 'text-red-600 dark:text-red-400';

  return (
    <div className="space-y-6 fade-in">
      {/* Welcome hero */}
      <section className="relative overflow-hidden rounded-3xl bg-brandNavy text-white p-5 sm:p-7 shadow-xl">
        <div aria-hidden="true" className="absolute -top-24 -right-16 w-72 h-72 rounded-full bg-brandRed/40 blur-3xl" />
        <div aria-hidden="true" className="absolute -bottom-28 left-1/4 w-72 h-72 rounded-full bg-blue-600/25 blur-3xl" />
        <div className="relative flex flex-col xl:flex-row xl:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              {t.dashboard.welcome}, {user?.name?.split(' ')[0]} 👋
            </h1>
            <p className="text-sm text-slate-300 mt-1">
              {new Date().toLocaleDateString(language === 'bn' ? 'bn-BD' : 'en-GB', {
                weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
              })}
            </p>
          </div>
          <div className="dark flex items-center gap-1.5 flex-wrap">
            {(['today', 'week', 'month', 'lastMonth', 'custom'] as DateRange[]).map((r) => (
              <button key={r} onClick={() => setDateRange(r)} aria-pressed={dateRange === r}
                className={`tab-btn ${dateRange === r ? 'tab-btn-active' : 'bg-white/10 text-slate-200 hover:bg-white/20'}`}>
                {(language === 'bn'
                  ? { today: 'আজ', week: 'এই সপ্তাহ', month: 'এই মাস', lastMonth: 'গত মাস', custom: 'তারিখ বাছুন' }
                  : { today: 'Today', week: 'This Week', month: 'This Month', lastMonth: 'Last Month', custom: 'Custom' })[r]}
              </button>
            ))}
            {dateRange === 'custom' && (
              <>
                <input type="date" aria-label="From date" className="form-input !py-1.5 text-xs !w-36" value={customFrom} onChange={e => setCustomFrom(e.target.value)} />
                <span className="text-xs text-slate-400">to</span>
                <input type="date" aria-label="To date" className="form-input !py-1.5 text-xs !w-36" value={customTo} onChange={e => setCustomTo(e.target.value)} />
              </>
            )}
          </div>
        </div>
      </section>

      {/* Quick Actions */}
      <div>
        <h3 className="kpi-group-label">
          <i className="fa-solid fa-bolt text-brandRed" />
          {language === 'bn' ? 'দ্রুত অ্যাকশন' : 'Quick Actions'}
        </h3>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: language === 'bn' ? 'গ্রাহক যোগ করুন' : 'Add Customer', icon: 'fa-user-plus', href: '/dashboard/customers', color: 'from-blue-500 to-indigo-600' },
            { label: language === 'bn' ? 'ইনভয়েস তৈরি' : 'Generate Invoice', icon: 'fa-file-invoice', href: '/dashboard/billing', color: 'from-amber-400 to-orange-600' },
            { label: language === 'bn' ? 'পেমেন্ট নিন' : 'Take Payment', icon: 'fa-money-bill-wave', href: '/dashboard/dues', color: 'from-emerald-500 to-emerald-700' },
            { label: language === 'bn' ? 'আজকের হিসাব' : "Today's Accounts", icon: 'fa-book', href: '/dashboard/daily-accounts', color: 'from-brandRed to-red-700' },
          ].map((action) => (
            <Link key={action.href} href={action.href}
              className="premium-card group flex flex-col min-[480px]:flex-row items-center text-center min-[480px]:text-left gap-2 min-[480px]:gap-3 p-3 sm:p-4 hover:-translate-y-0.5 active:scale-[0.98] transition-all">
              <span className={`w-11 h-11 shrink-0 rounded-xl flex items-center justify-center text-white bg-gradient-to-br shadow-md ${action.color}`}>
                <i className={`fa-solid ${action.icon} text-lg`} />
              </span>
              <span className="flex-1 min-w-0 text-sm font-bold leading-tight text-gray-800 dark:text-gray-100">{action.label}</span>
              <i className="fa-solid fa-chevron-right hidden sm:block text-xs text-gray-300 dark:text-gray-600 group-hover:text-brandRed" />
            </Link>
          ))}
        </div>
      </div>

      {/* KPI Groups */}
      {statsLoading ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, g) => (
            <div key={g}>
              <div className="skeleton h-4 w-32 mb-3" />
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="glass-card p-5 animate-pulse h-24" />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Customers Group */}
          <p className="kpi-group-label">
            <i className="fa-solid fa-users" />
            {language === 'bn' ? 'গ্রাহক' : 'Customers'}
          </p>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4 [&>*:nth-child(3)]:col-span-2 md:[&>*:nth-child(3)]:col-span-1">
            <StatCard
              title={t.dashboard.totalCustomers}
              value={stats?.total_customers ?? 0}
              icon="fa-users"
              color="blue"
              subtitle={`${stats?.active_customers ?? 0} ${language === 'bn' ? 'সক্রিয়' : 'active'}`}
              href="/dashboard/customers"
            />
            <StatCard
              title={t.dashboard.overdueCustomers}
              value={stats?.overdue_customers ?? 0}
              icon="fa-triangle-exclamation"
              color="red"
              href="/dashboard/dues"
            />
            <StatCard
              title={t.dashboard.suspendedCustomers}
              value={stats?.suspended_customers ?? 0}
              icon="fa-ban"
              color="red"
              href="/dashboard/customers"
            />
          </div>

          {/* Billing Group */}
          <p className="kpi-group-label">
            <i className="fa-solid fa-file-invoice" />
            {language === 'bn' ? 'বিলিং' : 'Billing'}
          </p>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4 [&>*:nth-child(3)]:col-span-2 md:[&>*:nth-child(3)]:col-span-1">
            <StatCard
              title={rangeTitle}
              value={fmt(stats?.monthly_revenue)}
              icon="fa-money-bill-trend-up"
              color="emerald"
              subtitle={`${stats?.paid_this_month ?? 0} ${language === 'bn' ? 'পেমেন্ট' : 'payments'}`}
              href="/dashboard/billing"
            />
            {canViewFinance && <StatCard
              title={dateRange === 'today' ? (language === 'bn' ? 'এ পর্যন্ত মোট আদায়' : 'Total Collected') : t.dashboard.todayCollection}
              value={fmt(dateRange === 'today' ? stats?.total_revenue : stats?.today_collection)}
              icon="fa-hand-holding-dollar"
              color="blue"
              href="/dashboard/operations/collections"
            />}
            <StatCard
              title={t.dashboard.pendingAmount}
              value={fmt(stats?.pending_amount)}
              icon="fa-clock-rotate-left"
              color="amber"
              subtitle={`${stats?.unpaid_invoices ?? 0} ${language === 'bn' ? 'অপরিশোধিত' : 'unpaid'}`}
              href="/dashboard/dues"
            />
          </div>

          {/* Finance Group */}
          {canViewFinance && <>
          <p className="kpi-group-label">
            <i className="fa-solid fa-calculator" />
            {language === 'bn' ? 'অ্যাকাউন্টস' : 'Finance'}
          </p>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4 [&>*:nth-child(3)]:col-span-2 md:[&>*:nth-child(3)]:col-span-1">
            <StatCard
              title={t.dashboard.totalIncome}
              value={fmt(stats?.total_income)}
              icon="fa-arrow-trend-up"
              color="emerald"
              href="/dashboard/finance"
            />
            <StatCard
              title={t.dashboard.totalExpense}
              value={fmt(stats?.total_expense)}
              icon="fa-arrow-trend-down"
              color="amber"
              href="/dashboard/finance"
            />
            <StatCard
              title={t.dashboard.netProfit}
              value={fmt(stats?.net_profit)}
              icon="fa-chart-pie"
              color={netPositive ? 'emerald' : 'red'}
              href="/dashboard/finance"
            />
          </div>
          </>}
        </div>
      )}

      {/* Chart + Collector Widget */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {canViewFinance && <div className="lg:col-span-2">
          <RevenueChart title={t.dashboard.revenueChart} />
        </div>}

        {/* Collector Performance */}
        {canViewReports && (
          <div className="glass-card overflow-hidden">
            <div className="card-header">
              <h3 className="card-title">
                <i className="fa-solid fa-list-check text-brandRed" />
                {t.dashboard.collectorPerformance}
              </h3>
              <Link
                href="/dashboard/reports"
                className="inline-block py-2 px-2 -my-2 text-[11px] font-bold text-brandRed hover:underline shrink-0"
              >
                {language === 'bn' ? 'সব দেখুন' : 'View all'}
              </Link>
            </div>
            <div className="p-4">
              {!collectorData || collectorData.collectors.length === 0 ? (
                <div className="empty-state py-6">
                  <i className="empty-icon fa-solid fa-list-check" />
                  <p className="empty-text">{t.common.noData}</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {collectorData.collectors.slice(0, 5).map((c) => (
                    <div key={c.collector_id} className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-gray-700 dark:text-gray-200 truncate">
                          {c.collector_name}
                        </span>
                        <span className={`text-xs font-black shrink-0 ${collectorTextColor(c.success_rate)}`}>
                          {c.success_rate.toFixed(0)}%
                        </span>
                      </div>
                      <div className="progress-track">
                        <div
                          className={`progress-fill ${collectorBarColor(c.success_rate)}`}
                          style={{ width: `${Math.min(c.success_rate, 100)}%` }}
                        />
                      </div>
                      <p className="text-[10px] text-gray-400 dark:text-gray-500">
                        {c.collected}/{c.assigned} {language === 'bn' ? 'কালেকশন' : 'collected'} · {fmt(c.total_amount)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Recent Payments + Activity Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Payments — 2/3 */}
        <div className="lg:col-span-2 glass-card overflow-hidden">
          <div className="card-header">
            <h3 className="card-title">
              <i className="fa-solid fa-receipt text-brandRed" />
              {t.payments.title}
            </h3>
            <Link href="/dashboard/billing" className="inline-block py-2 px-2 -my-2 text-[11px] font-bold text-brandRed hover:underline shrink-0">
              {language === 'bn' ? 'সব দেখুন' : 'View all'}
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{language === 'bn' ? 'গ্রাহক' : 'Customer'}</th>
                  <th>{language === 'bn' ? 'ইনভয়েস' : 'Invoice'}</th>
                  <th>{language === 'bn' ? 'পরিমাণ' : 'Amount'}</th>
                  <th>{language === 'bn' ? 'পদ্ধতি' : 'Method'}</th>
                  <th>{language === 'bn' ? 'তারিখ' : 'Date'}</th>
                </tr>
              </thead>
              <tbody>
                {(payments?.items ?? []).length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-center text-gray-400 py-6">{t.common.noData}</td>
                  </tr>
                )}
                {(payments?.items ?? []).map((p) => (
                  <tr key={p.id}>
                    <td className="font-semibold">{p.customer_name}</td>
                    <td className="text-xs text-gray-500">{p.invoice_number}</td>
                    <td className="font-bold text-emerald-600">{fmt(p.amount)}</td>
                    <td>
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-bold ${getPaymentMethodColor(p.payment_method)}`}>
                        {p.payment_method}
                      </span>
                    </td>
                    <td className="text-xs text-gray-500">{formatDate(p.payment_date, language)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Activity Feed — 1/3 */}
        <div className="glass-card overflow-hidden">
          <div className="card-header">
            <h3 className="card-title">
              <i className="fa-solid fa-clock-rotate-left text-brandRed" />
              {t.dashboard.recentActivity}
            </h3>
          </div>
          <div className="divide-y divide-gray-50 dark:divide-gray-700/30 overflow-y-auto max-h-72">
            {(logs ?? []).length === 0 && (
              <div className="empty-state py-6">
                <i className="empty-icon fa-solid fa-clock-rotate-left" />
                <p className="empty-text">{t.common.noData}</p>
              </div>
            )}
            {(logs ?? []).map((log) => (
              <div key={log.id} className="flex items-start gap-3 px-4 py-2.5">
                <span className={`text-[10px] font-black mt-0.5 shrink-0 uppercase ${getActionColor(log.action)}`}>
                  {log.action}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-gray-600 dark:text-gray-300 leading-snug line-clamp-2">
                    {log.description}
                  </p>
                  {log.created_at && (
                    <p className="text-[10px] text-gray-400 dark:text-gray-500 mt-0.5">
                      {timeAgo(log.created_at)}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
