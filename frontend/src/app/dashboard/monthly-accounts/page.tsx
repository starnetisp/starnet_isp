'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '@/lib/api';
import { useAppStore } from '@/store/store';
import { formatCurrency, localDate } from '@/lib/utils';
import Breadcrumb from '@/components/ui/Breadcrumb';
import StatCard from '@/components/ui/StatCard';
import ExportButtons from '@/components/ui/ExportButtons';

export default function MonthlyAccountsPage() {
  const { language } = useAppStore();
  const [monthlyMY, setMonthlyMY] = useState(localDate().slice(0, 7));

  const fmt = (n?: number | null) => formatCurrency(n ?? 0, language);

  const { data: monthlyData, isLoading } = useQuery<any>({
    queryKey: ['monthly-accounts', monthlyMY],
    queryFn: async () => (await api.get(`/reports/monthly-statement?month_year=${monthlyMY}`)).data,
  });

  return (
    <div className="space-y-4 fade-in">
      <Breadcrumb items={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Monthly Accounts' }]} />
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex-1">
          <h1 className="text-xl font-black text-gray-900 dark:text-white">Monthly Accounts</h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Monthly billing, collection & P&L statement</p>
        </div>
      </div>

      <div className="glass-card p-4 flex flex-wrap items-center gap-3">
        <label className="text-sm font-bold text-gray-600 dark:text-gray-300 whitespace-nowrap">Month:</label>
        <input type="month" className="form-input max-w-[200px]" value={monthlyMY}
          onChange={e => setMonthlyMY(e.target.value)} />
        <div className="ml-auto">
          <ExportButtons
            name={`monthly-statement-${monthlyMY}`}
            title={`Monthly Statement ${monthlyMY}`}
            headers={['Particular', 'Value']}
            rows={monthlyData ? [
              ['Invoices Issued (count)', monthlyData.invoices_issued],
              ['Paid Invoices (count)', monthlyData.paid_count],
              ['Partial Invoices (count)', monthlyData.partial_count],
              ['Unpaid + Overdue (count)', monthlyData.unpaid_count + monthlyData.overdue_count],
              ['Cancelled (count)', monthlyData.cancelled_count],
              ['Total Invoiced', monthlyData.invoices_amount],
              ['Payments Received', monthlyData.payments_received],
              ['Outstanding Dues', monthlyData.dues],
              ['Total Expenses', monthlyData.total_expenses],
              ['Net Cash Flow', monthlyData.net_cash_flow],
            ] : []}
          />
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center h-32"><i className="fa-solid fa-spinner fa-spin text-brandRed text-2xl" /></div>
      ) : monthlyData ? (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            <StatCard title="Invoices" value={String(monthlyData.invoices_issued)} icon="fa-file-invoice" color="blue" />
            <StatCard title="Paid" value={String(monthlyData.paid_count)} icon="fa-circle-check" color="emerald" />
            <StatCard title="Partial" value={String(monthlyData.partial_count)} icon="fa-circle-half-stroke" color="amber" />
            <StatCard title="Unpaid" value={String(monthlyData.unpaid_count + monthlyData.overdue_count)} icon="fa-circle-xmark" color="red" />
            <StatCard title="Collected" value={fmt(monthlyData.payments_received)} icon="fa-sack-dollar" color="emerald" />
            <StatCard title="Dues" value={fmt(monthlyData.dues)} icon="fa-triangle-exclamation" color="red" />
          </div>

          <div className="glass-card overflow-hidden">
            <div className="card-header">
              <h3 className="card-title"><i className="fa-solid fa-chart-pie text-brandRed" /> Monthly P&L Statement — {monthlyData.month_year}</h3>
            </div>
            <div className="p-5">
              {[
                { label: 'Total Invoiced', val: fmt(monthlyData.invoices_amount), color: 'text-blue-600 dark:text-blue-400' },
                { label: 'Payments Received', val: fmt(monthlyData.payments_received), color: 'text-emerald-600 dark:text-emerald-400' },
                { label: 'Outstanding Dues', val: fmt(monthlyData.dues), color: 'text-amber-600 dark:text-amber-400' },
                { label: 'Total Expenses', val: fmt(monthlyData.total_expenses), color: 'text-red-600 dark:text-red-400' },
                { label: 'Net Cash Flow', val: fmt(monthlyData.net_cash_flow), color: monthlyData.net_cash_flow >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400' },
              ].map(row => (
                <div key={row.label} className="metric-row">
                  <span className="metric-label">{row.label}</span>
                  <span className={`font-black text-base ${row.color}`}>{row.val}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <StatCard title="Cancelled" value={String(monthlyData.cancelled_count)} icon="fa-ban" color="blue" />
            <StatCard title="Overdue" value={String(monthlyData.overdue_count)} icon="fa-clock-rotate-left" color="red" />
            <StatCard
              title="Collection Rate"
              value={monthlyData.payments_received > 0 && monthlyData.invoices_amount > 0
                ? `${((monthlyData.payments_received / monthlyData.invoices_amount) * 100).toFixed(1)}%` : '0%'}
              icon="fa-chart-line"
              color="purple"
            />
            <StatCard title="Partial Payments" value={String(monthlyData.partial_count)} icon="fa-circle-half-stroke" color="amber" />
          </div>
        </>
      ) : null}
    </div>
  );
}
