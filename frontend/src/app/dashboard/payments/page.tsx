'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { swalConfirm, swalSuccess, swalError } from '@/lib/swal';
import api from '@/lib/api';
import { useAppStore } from '@/store/store';
import en from '@/i18n/en';
import bn from '@/i18n/bn';
import { formatCurrency, formatDate, downloadCSV, downloadXLSX, downloadPDF } from '@/lib/utils';
import Breadcrumb from '@/components/ui/Breadcrumb';
import { PaymentMethodBadge } from '@/components/ui/Badge';
import type { Payment, ApiListResponse } from '@/types';

const PAGE_SIZE = 25;

export default function PaymentsPage() {
  const { language, hasPermission } = useAppStore();
  const t = language === 'bn' ? bn : en;
  const qc = useQueryClient();
  const [methodFilter, setMethodFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [sortField, setSortField] = useState('payment_date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const { data, isLoading } = useQuery<ApiListResponse<Payment>>({
    queryKey: ['payments', methodFilter, search, page, sortField, sortDir],
    queryFn: async () => {
      const p = new URLSearchParams();
      if (methodFilter) p.set('payment_method', methodFilter);
      if (search) p.set('search', search);
      p.set('limit', String(PAGE_SIZE));
      p.set('skip', String((page - 1) * PAGE_SIZE));
      p.set('sort_by', sortField);
      p.set('sort_dir', sortDir);
      return (await api.get(`/payments?${p}`)).data;
    },
  });

  const canReverse = hasPermission('payments', 'delete');
  const totalPages = Math.ceil((data?.total ?? 0) / PAGE_SIZE);

  const handleFilterChange = (cb: () => void) => { cb(); setPage(1); };

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDir('desc');
    }
    setPage(1);
  };

  const SortIcon = ({ field }: { field: string }) => {
    if (sortField !== field) return <i className="fa-solid fa-sort text-gray-300 ml-1 text-[9px]" />;
    return sortDir === 'asc'
      ? <i className="fa-solid fa-sort-up text-brandRed ml-1 text-[9px]" />
      : <i className="fa-solid fa-sort-down text-brandRed ml-1 text-[9px]" />;
  };

  const handleReverse = async (payment: Payment) => {
    const r = await swalConfirm({
      title: 'Reverse Payment?',
      text: `${payment.invoice_number} • ৳${payment.amount}`,
      confirmText: 'Reverse',
    });
    if (!r.isConfirmed) return;
    try {
      await api.delete(`/payments/${payment.id}`);
      qc.invalidateQueries({ queryKey: ['payments'] });
      qc.invalidateQueries({ queryKey: ['invoices'] });
      qc.invalidateQueries({ queryKey: ['dashboard-stats'] });
      swalSuccess('Payment reversed');
    } catch (err: any) {
      swalError('Failed', err.response?.data?.detail || 'Error');
    }
  };

  const total = (data?.items ?? []).reduce((s, p) => s + p.amount, 0);

  const exportHeaders = ['Invoice #', 'Customer', 'Amount', 'Method', 'Transaction Ref', 'Date', 'Recorded By', 'Notes'];
  const getExportRows = () => (data?.items ?? []).map((p) => [
    p.invoice_number ?? '', p.customer_name ?? '', p.amount,
    p.payment_method, p.transaction_id ?? '', p.payment_date ?? '', p.received_by ?? '', p.notes ?? '',
  ]);

  const handleExportCSV = () => {
    const rows = getExportRows().map(r => r.map(String));
    downloadCSV(`payments-${new Date().toISOString().slice(0, 10)}.csv`, [exportHeaders, ...rows]);
  };

  const handleExportXLSX = () => {
    downloadXLSX(`payments-${new Date().toISOString().slice(0, 10)}`, exportHeaders, getExportRows(), 'Payments');
  };

  const handleExportPDF = () => {
    downloadPDF(`payments-${new Date().toISOString().slice(0, 10)}`, exportHeaders, getExportRows(), 'Payments');
  };

  return (
    <div className="space-y-5 fade-in">
      <Breadcrumb items={[{ label: 'Dashboard', href: '/dashboard' }, { label: t.payments.title }]} />
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-gray-900 dark:text-white">{t.payments.title}</h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            <i className="fa-solid fa-circle-dot text-[8px] mr-1 text-emerald-500" />
            {data?.total ?? 0} records &nbsp;·&nbsp;
            <span className="font-bold text-emerald-600">{formatCurrency(total, language)}</span> on page
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={handleExportCSV}
            className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors whitespace-nowrap"
            title="Export CSV">
            <i className="fa-solid fa-file-csv" /> CSV
          </button>
          <button onClick={handleExportXLSX}
            className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors whitespace-nowrap"
            title="Export Excel">
            <i className="fa-solid fa-file-excel" /> Excel
          </button>
          <button onClick={handleExportPDF}
            className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/50 transition-colors whitespace-nowrap"
            title="Export Excel">
            <i className="fa-solid fa-file-pdf" /> PDF
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="glass-card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 min-w-0">
          <i className="fa-solid fa-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
          <input
            className="form-input icon-input"
            placeholder="Search customer, invoice, transaction..."
            value={search} onChange={(e) => handleFilterChange(() => setSearch(e.target.value))}
          />
        </div>
        <div className="relative sm:w-48">
          <i className="fa-solid fa-filter absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
          <select
            className="form-input icon-input appearance-none cursor-pointer"
            value={methodFilter} onChange={(e) => handleFilterChange(() => setMethodFilter(e.target.value))}>
            <option value="">{t.common.all} Methods</option>
            <option value="cash">{t.payments.cash}</option>
            <option value="bkash">{t.payments.bkash}</option>
            <option value="nagad">{t.payments.nagad}</option>
            <option value="bank">{t.payments.bank}</option>
          </select>
          <i className="fa-solid fa-chevron-down absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
        </div>
      </div>

      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th className="cursor-pointer select-none" onClick={() => handleSort('invoice_number')}>
                  Invoice<SortIcon field="invoice_number" />
                </th>
                <th>Customer</th>
                <th className="cursor-pointer select-none" onClick={() => handleSort('amount')}>
                  {t.payments.amount}<SortIcon field="amount" />
                </th>
                <th className="cursor-pointer select-none" onClick={() => handleSort('payment_method')}>
                  {t.payments.method}<SortIcon field="payment_method" />
                </th>
                <th>{t.payments.transactionId}</th>
                <th>{t.payments.receivedBy}</th>
                <th className="cursor-pointer select-none" onClick={() => handleSort('payment_date')}>
                  {t.payments.date}<SortIcon field="payment_date" />
                </th>
                {canReverse && <th>{t.common.actions}</th>}
              </tr>
            </thead>
            <tbody>
              {isLoading && (
                <tr><td colSpan={canReverse ? 9 : 8} className="text-center py-10">
                  <i className="fa-solid fa-spinner fa-spin text-brandRed text-xl" />
                </td></tr>
              )}
              {!isLoading && (data?.items ?? []).length === 0 && (
                <tr><td colSpan={canReverse ? 9 : 8} className="text-center py-10 text-gray-400">{t.common.noData}</td></tr>
              )}
              {(data?.items ?? []).map((p, i) => (
                <tr key={p.id}>
                  <td className="text-xs text-gray-400 font-bold">{(page - 1) * PAGE_SIZE + i + 1}</td>
                  <td className="font-mono text-xs font-black text-brandRed">{p.invoice_number}</td>
                  <td>
                    <div className="font-bold text-sm">{p.customer_name}</div>
                    <div className="text-xs text-gray-400">{p.customer_ref}</div>
                  </td>
                  <td className="font-black text-emerald-600">{formatCurrency(p.amount, language)}</td>
                  <td><PaymentMethodBadge method={p.payment_method} /></td>
                  <td className="text-xs text-gray-500">{p.transaction_id || '—'}</td>
                  <td className="text-xs text-gray-500">{p.received_by || '—'}</td>
                  <td className="text-xs text-gray-500">{formatDate(p.payment_date, language)}</td>
                  {canReverse && (
                    <td>
                      <button onClick={() => handleReverse(p)} className="btn-icon-red" title="Reverse payment">
                        <i className="fa-solid fa-undo text-xs" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 dark:border-gray-700">
            <span className="text-xs text-gray-500">Page {page} of {totalPages} · {data?.total ?? 0} total</span>
            <div className="flex items-center gap-1">
              <button onClick={() => setPage(1)} disabled={page === 1} className="px-2 py-1 rounded text-xs font-semibold text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40">«</button>
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="px-2 py-1 rounded text-xs font-semibold text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40">‹</button>
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                const start = Math.max(1, Math.min(page - 2, totalPages - 4));
                const pg = start + i;
                return <button key={pg} onClick={() => setPage(pg)} className={`px-2.5 py-1 rounded text-xs font-bold transition-colors ${pg === page ? 'bg-brandRed text-white' : 'text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700'}`}>{pg}</button>;
              })}
              <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="px-2 py-1 rounded text-xs font-semibold text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40">›</button>
              <button onClick={() => setPage(totalPages)} disabled={page === totalPages} className="px-2 py-1 rounded text-xs font-semibold text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40">»</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
