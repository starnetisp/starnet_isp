'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '@/lib/api';
import { useAppStore } from '@/store/store';
import { formatCurrency, localDate } from '@/lib/utils';
import Breadcrumb from '@/components/ui/Breadcrumb';
import ExportButtons from '@/components/ui/ExportButtons';

type Tab = 'cashbook' | 'closing';

export default function DailyAccountsPage() {
  const { language } = useAppStore();
  const [tab, setTab] = useState<Tab>('cashbook');
  const [dailyDate, setDailyDate] = useState(localDate());
  const [closingDate, setClosingDate] = useState(localDate());

  const fmt = (n?: number | null) => formatCurrency(n ?? 0, language);

  const { data: dailyData, isLoading: loadingDaily } = useQuery<any>({
    queryKey: ['daily-accounts-cashbook', dailyDate],
    queryFn: async () => (await api.get(`/reports/daily-summary?date=${dailyDate}`)).data,
    enabled: tab === 'cashbook',
  });

  const { data: closingData, isLoading: loadingClosing } = useQuery<any>({
    queryKey: ['daily-accounts-closing', closingDate],
    queryFn: async () => (await api.get(`/reports/daily-closing?date=${closingDate}`)).data,
    enabled: tab === 'closing',
  });

  const TABS: { key: Tab; label: string; icon: string }[] = [
    { key: 'cashbook', label: 'Cash Book',    icon: 'fa-book' },
    { key: 'closing',  label: 'Daily Closing', icon: 'fa-cash-register' },
  ];

  return (
    <div className="space-y-4 fade-in">
      <Breadcrumb items={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Daily Accounts' }]} />
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex-1">
          <h1 className="text-xl font-black text-gray-900 dark:text-white">Daily Accounts</h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Daily cash collection & closing reports</p>
        </div>
      </div>

      <div className="tab-bar">
        {TABS.map(({ key, label, icon }) => (
          <button key={key} onClick={() => setTab(key)}
            className={`tab-btn ${tab === key ? 'tab-btn-active' : 'tab-btn-inactive'}`}>
            <i className={`fa-solid ${icon}`} />
            {label}
          </button>
        ))}
      </div>

      {/* Cash Book Tab */}
      {tab === 'cashbook' && (
        <div className="space-y-4">
          <div className="glass-card p-4 flex flex-wrap items-center gap-3">
            <label className="text-sm font-bold text-gray-600 dark:text-gray-300 whitespace-nowrap">Date:</label>
            <input type="date" className="form-input max-w-[200px]" value={dailyDate}
              onChange={e => setDailyDate(e.target.value)} />
            <div className="ml-auto">
              <ExportButtons
                name={`cash-book-${dailyDate}`}
                title={`Cash Book ${dailyDate}`}
                headers={['Invoice Ref', 'Method', 'Received By', 'Amount']}
                rows={(dailyData?.payments ?? []).map((p: any) => [`#${p.invoice_id}`, p.payment_method, p.received_by ?? '', p.amount])}
              />
            </div>
          </div>
          {loadingDaily ? (
            <div className="flex items-center justify-center h-32"><i className="fa-solid fa-spinner fa-spin text-brandRed text-2xl" /></div>
          ) : dailyData ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {[
                  { label: 'Total Collected', val: fmt(dailyData.total_collected), color: 'text-emerald-600', icon: 'fa-sack-dollar' },
                  { label: 'Payments', val: String(dailyData.payment_count), color: 'text-blue-600', icon: 'fa-receipt' },
                  { label: 'Invoices Issued', val: String(dailyData.invoices_issued), color: 'text-purple-600', icon: 'fa-file-invoice' },
                  { label: 'Issued Amount', val: fmt(dailyData.invoices_issued_amount), color: 'text-gray-700 dark:text-gray-200', icon: 'fa-money-bill' },
                ].map(item => (
                  <div key={item.label} className="glass-card p-4">
                    <div className="flex items-center gap-2 mb-1">
                      <i className={`fa-solid ${item.icon} text-sm text-gray-400`} />
                      <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">{item.label}</p>
                    </div>
                    <p className={`text-xl font-black ${item.color}`}>{item.val}</p>
                  </div>
                ))}
              </div>
              <div className="glass-card overflow-hidden">
                <div className="card-header">
                  <h3 className="card-title"><i className="fa-solid fa-coins text-brandRed" /> Collections by Method</h3>
                </div>
                <div className="p-5 space-y-3">
                  {Object.entries(dailyData.collections_by_method ?? {}).map(([method, total]: any) => (
                    <div key={method} className="flex justify-between items-center py-1 border-b border-gray-50 dark:border-gray-700/50">
                      <span className={`${method === 'bkash' ? '' : 'capitalize '}font-bold text-gray-600 dark:text-gray-300 text-sm`}>{method === 'bkash' ? 'bKash' : method}</span>
                      <span className="font-black text-emerald-600">{fmt(total)}</span>
                    </div>
                  ))}
                  {Object.keys(dailyData.collections_by_method ?? {}).length === 0 && (
                    <div className="empty-state">
                      <i className="empty-icon fa-solid fa-coins" />
                      <p className="empty-text">No collections on this date</p>
                    </div>
                  )}
                </div>
              </div>
              {dailyData.payments?.length > 0 && (
                <div className="glass-card overflow-hidden">
                  <div className="card-header">
                    <h3 className="card-title"><i className="fa-solid fa-receipt text-brandRed" /> Payment Details</h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="data-table">
                      <thead><tr className="border-b border-gray-100 dark:border-gray-700">
                        <th className="px-4 py-2 text-left text-xs font-bold text-gray-500 uppercase">Invoice</th>
                        <th className="px-4 py-2 text-right text-xs font-bold text-gray-500 uppercase">Amount</th>
                        <th className="px-4 py-2 text-center text-xs font-bold text-gray-500 uppercase">Method</th>
                        <th className="px-4 py-2 text-left text-xs font-bold text-gray-500 uppercase">Received By</th>
                      </tr></thead>
                      <tbody className="divide-y divide-gray-50 dark:divide-gray-700/50">
                        {dailyData.payments.map((p: any) => (
                          <tr key={p.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30">
                            <td className="px-4 py-2 text-xs font-mono text-gray-500">#{p.invoice_id}</td>
                            <td className="px-4 py-2 text-right font-black text-emerald-600">{fmt(p.amount)}</td>
                            <td className="px-4 py-2 text-center text-xs font-semibold text-gray-600 dark:text-gray-300">{p.payment_method === 'bkash' ? 'bKash' : p.payment_method.charAt(0).toUpperCase() + p.payment_method.slice(1)}</td>
                            <td className="px-4 py-2 text-xs text-gray-500">{p.received_by ?? '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          ) : null}
        </div>
      )}

      {/* Daily Closing Tab */}
      {tab === 'closing' && (
        <div className="space-y-4">
          <div className="glass-card p-4 flex flex-wrap items-center gap-3">
            <label className="text-sm font-bold text-gray-600 dark:text-gray-300 whitespace-nowrap">Date:</label>
            <input type="date" className="form-input max-w-[200px]" value={closingDate}
              onChange={e => setClosingDate(e.target.value)} />
            <div className="ml-auto">
              <ExportButtons
                name={`daily-closing-${closingDate}`}
                title={`Daily Closing ${closingDate}`}
                headers={['Particular', 'Value']}
                rows={closingData ? [
                  ['Opening Balance', closingData.opening_balance],
                  ['Cash In', closingData.cash_in],
                  ['Cash Out', closingData.cash_out],
                  ['Closing Balance', closingData.closing_balance],
                  ['Payments Collected (count)', closingData.payment_count],
                  ['Expenses Recorded (count)', closingData.expense_count],
                  ['Net Change', closingData.net_change],
                ] : []}
              />
            </div>
          </div>
          {loadingClosing ? (
            <div className="flex items-center justify-center h-32"><i className="fa-solid fa-spinner fa-spin text-brandRed text-2xl" /></div>
          ) : closingData ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {[
                  { label: 'Opening Balance', val: fmt(closingData.opening_balance), color: 'text-gray-600 dark:text-gray-300' },
                  { label: 'Cash In', val: fmt(closingData.cash_in), color: 'text-emerald-600' },
                  { label: 'Cash Out', val: fmt(closingData.cash_out), color: 'text-red-600' },
                  { label: 'Closing Balance', val: fmt(closingData.closing_balance), color: 'text-blue-600' },
                ].map(item => (
                  <div key={item.label} className="glass-card p-4">
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-1">{item.label}</p>
                    <p className={`text-xl font-black ${item.color}`}>{item.val}</p>
                  </div>
                ))}
              </div>
              <div className="glass-card overflow-hidden">
                <div className="card-header">
                  <h3 className="card-title"><i className="fa-solid fa-book text-brandRed" /> Daily Summary</h3>
                </div>
                <div className="p-5">
                  {[
                    { label: 'Payments Collected', val: String(closingData.payment_count), color: 'text-emerald-600 dark:text-emerald-400' },
                    { label: 'Expenses Recorded', val: String(closingData.expense_count), color: 'text-red-600 dark:text-red-400' },
                    { label: 'Net Change', val: fmt(closingData.net_change), color: closingData.net_change >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400' },
                  ].map(row => (
                    <div key={row.label} className="metric-row">
                      <span className="metric-label">{row.label}</span>
                      <span className={`font-black text-base ${row.color}`}>{row.val}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
