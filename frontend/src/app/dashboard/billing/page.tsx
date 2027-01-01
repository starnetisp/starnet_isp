'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { swalConfirm, swalSuccess, swalError } from '@/lib/swal';
import api from '@/lib/api';
import { useAppStore } from '@/store/store';
import en from '@/i18n/en';
import bn from '@/i18n/bn';
import { formatCurrency, formatDate, getCurrentMonthYear, downloadCSV, downloadXLSX, downloadPDF } from '@/lib/utils';
import { sendSMSForInvoice } from '@/lib/sms';
import Breadcrumb from '@/components/ui/Breadcrumb';
import { StatusBadge } from '@/components/ui/Badge';
import InvoiceModal from '@/components/billing/InvoiceModal';
import PaymentModal from '@/components/payments/PaymentModal';
import type { Invoice, ApiListResponse } from '@/types';

export default function BillingPage() {
  const { language } = useAppStore();
  const t = language === 'bn' ? bn : en;
  const qc = useQueryClient();

  const [statusFilter, setStatusFilter] = useState('');
  const [monthFilter, setMonthFilter] = useState(getCurrentMonthYear());
  const [search, setSearch] = useState('');
  const [areaFilter, setAreaFilter] = useState('');
  const [sortField, setSortField] = useState('created_at');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkMonth, setBulkMonth] = useState(getCurrentMonthYear());
  const [bulkLoading, setBulkLoading] = useState(false);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 25;

  const { data, isLoading } = useQuery<ApiListResponse<Invoice>>({
    queryKey: ['invoices', statusFilter, monthFilter, search, areaFilter, page, sortField, sortDir],
    queryFn: async () => {
      const p = new URLSearchParams();
      if (statusFilter) p.set('status', statusFilter);
      if (monthFilter) p.set('month_year', monthFilter);
      if (search) p.set('search', search);
      if (areaFilter) p.set('area', areaFilter);
      p.set('limit', String(PAGE_SIZE));
      p.set('skip', String((page - 1) * PAGE_SIZE));
      p.set('sort_by', sortField);
      p.set('sort_dir', sortDir);
      return (await api.get(`/invoices?${p}`)).data;
    },
  });

  const { data: areasData } = useQuery<ApiListResponse<Invoice>>({
    queryKey: ['billing-areas'],
    queryFn: async () => (await api.get('/invoices?limit=500&sort_by=created_at')).data,
    staleTime: 5 * 60 * 1000,
  });
  const billingAreas = Array.from(new Set((areasData?.items ?? []).map((i: Invoice) => i.customer?.area ?? '').filter(Boolean))).sort();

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

  const handleDelete = async (inv: Invoice) => {
    const r = await swalConfirm({
      title: 'Delete Invoice?',
      text: inv.invoice_number,
      confirmText: 'Delete',
    });
    if (!r.isConfirmed) return;
    try {
      await api.delete(`/invoices/${inv.id}`);
      qc.invalidateQueries({ queryKey: ['invoices'] });
      swalSuccess('Deleted');
    } catch (err: any) {
      swalError(err.response?.data?.detail || 'Error');
    }
  };

  const openPay = (inv: Invoice) => { setSelectedInvoice(inv); setPayModalOpen(true); };
  const totalPages = Math.ceil((data?.total ?? 0) / PAGE_SIZE);
  const handleFilterChange = (cb: () => void) => { cb(); setPage(1); };

  const exportHeaders = ['Invoice #', 'Customer', 'Customer ID', 'Month', 'Amount', 'Discount', 'Late Fee', 'Final Amount', 'Paid Amount', 'Status', 'Issue Date', 'Due Date'];
  const getExportRows = () => (data?.items ?? []).map((inv) => [
    inv.invoice_number, inv.customer?.name ?? '', inv.customer?.customer_id ?? '',
    inv.month_year, inv.amount, inv.discount ?? 0, inv.late_fee ?? 0,
    inv.final_amount, inv.paid_amount ?? 0, inv.status, inv.issue_date ?? '', inv.due_date ?? '',
  ]);

  const handleExportCSV = () => {
    const rows = getExportRows().map(r => r.map(String));
    downloadCSV(`invoices-${monthFilter || new Date().toISOString().slice(0, 7)}.csv`, [exportHeaders, ...rows]);
  };

  const handleExportXLSX = () => {
    downloadXLSX(`invoices-${monthFilter || new Date().toISOString().slice(0, 7)}`, exportHeaders, getExportRows(), 'Invoices');
  };

  const handleExportPDF = () => {
    downloadPDF(`invoices-${monthFilter || new Date().toISOString().slice(0, 7)}`, exportHeaders, getExportRows(), 'Invoices');
  };

  const handleBulkGenerate = async () => {
    setBulkLoading(true);
    try {
      const res = await api.post('/invoices/bulk-generate', { month_year: bulkMonth });
      qc.invalidateQueries({ queryKey: ['invoices'] });
      swalSuccess(`Generated ${res.data.created} invoices`, `${res.data.skipped} already existed`);
      setBulkModalOpen(false);
    } catch (err: any) {
      swalError(err.response?.data?.detail || 'Bulk generate failed');
    } finally {
      setBulkLoading(false);
    }
  };

  const handleSendSMS = async (inv: Invoice) => {
    const ok = await sendSMSForInvoice(inv, language);
    if (ok) swalSuccess('SMS queued', 'Message sent to ' + (inv.customer?.name ?? 'customer'));
    else swalError('SMS Error', 'Failed to send SMS — check SMS settings');
  };

  return (
    <div className="space-y-5 fade-in">
      <Breadcrumb items={[{ label: 'Dashboard', href: '/dashboard' }, { label: t.billing.title }]} />
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-gray-900 dark:text-white">{t.billing.title}</h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            <i className="fa-solid fa-circle-dot text-[8px] mr-1 text-blue-500" />
            {data?.total ?? 0} invoices
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={handleExportCSV}
            className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors whitespace-nowrap"
            title="Export current view as CSV"
            aria-label="Export invoices as CSV">
            <i className="fa-solid fa-file-csv" /> CSV
          </button>
          <button onClick={handleExportXLSX}
            className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors whitespace-nowrap"
            title="Export current view as Excel spreadsheet"
            aria-label="Export invoices as Excel">
            <i className="fa-solid fa-file-excel" /> Excel
          </button>
          <button onClick={handleExportPDF}
            className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/50 transition-colors whitespace-nowrap"
            title="Export current view as PDF"
            aria-label="Export invoices as PDF">
            <i className="fa-solid fa-file-pdf" /> PDF
          </button>
          <button onClick={() => setBulkModalOpen(true)} className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-gradient-to-r from-blue-600 to-blue-700 text-white hover:from-blue-700 hover:to-blue-800 shadow-md transition-all active:scale-95 whitespace-nowrap shrink-0">
            <i className="fa-solid fa-layer-group" />{t.billing.bulkGenerate}
          </button>
          <button onClick={() => setInvoiceModalOpen(true)} className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-gradient-to-r from-brandRed to-red-700 text-white hover:from-red-700 hover:to-red-800 shadow-md shadow-red-200/40 dark:shadow-red-900/30 transition-all active:scale-95 whitespace-nowrap shrink-0">
            <i className="fa-solid fa-plus" />{t.billing.generate}
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="glass-card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 min-w-0">
          <i className="fa-solid fa-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
          <input
            className="form-input icon-input"
            placeholder="Search invoice or customer..."
            value={search} onChange={(e) => handleFilterChange(() => setSearch(e.target.value))}
          />
        </div>
        <div className="relative sm:w-36">
          <i className="fa-solid fa-calendar absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
          <input
            className="form-input icon-input"
            type="month" value={monthFilter} onChange={(e) => handleFilterChange(() => setMonthFilter(e.target.value))}
          />
        </div>
        <div className="relative sm:w-36">
          <i className="fa-solid fa-filter absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
          <select
            className="form-input icon-input appearance-none cursor-pointer"
            value={statusFilter} onChange={(e) => handleFilterChange(() => setStatusFilter(e.target.value))}>
            <option value="">{t.common.all}</option>
            <option value="unpaid">{t.billing.unpaid}</option>
            <option value="paid">{t.billing.paid}</option>
            <option value="overdue">{t.billing.overdue}</option>
            <option value="partial">{t.billing.partial}</option>
          </select>
          <i className="fa-solid fa-chevron-down absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
        </div>
        <div className="relative sm:w-36">
          <i className="fa-solid fa-map-location-dot absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
          <select
            className="form-input icon-input appearance-none cursor-pointer"
            value={areaFilter} onChange={(e) => handleFilterChange(() => setAreaFilter(e.target.value))}>
            <option value="">All Areas</option>
            {billingAreas.map((a: string) => <option key={a} value={a}>{a}</option>)}
          </select>
          <i className="fa-solid fa-chevron-down absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
        </div>
      </div>

      {/* Table */}
      <div className="glass-card overflow-hidden">
        <div className="table-responsive">
          <table className="data-table min-w-[640px]">
            <thead>
              <tr>
                <th className="cursor-pointer select-none" onClick={() => handleSort('invoice_number')}>
                  {t.billing.invoiceNo}<SortIcon field="invoice_number" />
                </th>
                <th>{t.billing.customer}</th>
                <th className="cursor-pointer select-none" onClick={() => handleSort('month_year')}>
                  {t.billing.monthYear}<SortIcon field="month_year" />
                </th>
                <th className="cursor-pointer select-none" onClick={() => handleSort('final_amount')}>
                  {t.billing.finalAmount}<SortIcon field="final_amount" />
                </th>
                <th className="text-amber-600">{t.billing.lateFee}</th>
                <th className="cursor-pointer select-none" onClick={() => handleSort('due_date')}>
                  {t.billing.dueDate}<SortIcon field="due_date" />
                </th>
                <th className="cursor-pointer select-none" onClick={() => handleSort('status')}>
                  {t.billing.status}<SortIcon field="status" />
                </th>
                <th>{t.common.actions}</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && (
                <tr><td colSpan={8} className="text-center py-10">
                  <i className="fa-solid fa-spinner fa-spin text-brandRed text-xl" />
                </td></tr>
              )}
              {!isLoading && (data?.items ?? []).length === 0 && (
                <tr><td colSpan={8} className="text-center py-10 text-gray-400">{t.common.noData}</td></tr>
              )}
              {(data?.items ?? []).map((inv) => (
                <tr key={inv.id}>
                  <td className="font-mono text-xs font-black text-brandRed">{inv.invoice_number}</td>
                  <td>
                    <div className="font-bold">{inv.customer?.name}</div>
                    <div className="text-xs text-gray-400">{inv.customer?.customer_id}</div>
                  </td>
                  <td className="text-sm font-semibold">{inv.month_year}</td>
                  <td className="font-black text-emerald-600">
                    {formatCurrency(inv.final_amount, language)}
                  </td>
                  <td className={`text-xs font-semibold ${(inv.late_fee ?? 0) > 0 ? 'text-amber-600 font-bold' : 'text-gray-400'}`}>
                    {(inv.late_fee ?? 0) > 0 ? formatCurrency(inv.late_fee, language) : '—'}
                  </td>
                  <td className={`text-xs font-semibold ${inv.status === 'overdue' ? 'text-red-500' : 'text-gray-500'}`}>
                    {formatDate(inv.due_date, language)}
                  </td>
                  <td><StatusBadge status={inv.status} /></td>
                  <td>
                    <div className="flex items-center gap-1.5">
                      <Link href={`/dashboard/billing/${inv.id}`}
                        className="btn-icon-gray"
                        title={t.billing.print}
                        aria-label={`Print invoice ${inv.invoice_number}`}>
                        <i className="fa-solid fa-print text-xs" />
                      </Link>
                      {inv.status !== 'paid' && (
                        <button onClick={() => openPay(inv)}
                          className="btn-icon-emerald"
                          title={t.billing.recordPayment}
                          aria-label={`Record payment for invoice ${inv.invoice_number}`}>
                          <i className="fa-solid fa-money-bill text-xs" />
                        </button>
                      )}
                      {inv.status !== 'paid' && (
                        <button onClick={() => handleSendSMS(inv)}
                          className="btn-icon-blue"
                          title="Send SMS reminder"
                          aria-label={`Send SMS reminder for invoice ${inv.invoice_number}`}>
                          <i className="fa-solid fa-comment-sms text-xs" />
                        </button>
                      )}
                      {inv.status !== 'paid' && (
                        <button onClick={() => handleDelete(inv)}
                          className="btn-icon-red"
                          aria-label={`Delete invoice ${inv.invoice_number}`}>
                          <i className="fa-solid fa-trash text-xs" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {/* Pagination */}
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

      <InvoiceModal isOpen={invoiceModalOpen} onClose={() => setInvoiceModalOpen(false)}
        onSuccess={() => qc.invalidateQueries({ queryKey: ['invoices'] })} />

      <PaymentModal isOpen={payModalOpen} onClose={() => setPayModalOpen(false)}
        invoice={selectedInvoice}
        onSuccess={() => {
          qc.invalidateQueries({ queryKey: ['invoices'] });
          qc.invalidateQueries({ queryKey: ['payments-recent'] });
          qc.invalidateQueries({ queryKey: ['dashboard-stats'] });
        }} />

      {bulkModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-gray-800 w-full max-w-sm p-6 space-y-4 rounded-2xl shadow-2xl">
            <h2 className="text-lg font-black text-gray-900 dark:text-white flex items-center gap-2">
              <i className="fa-solid fa-layer-group text-blue-600" />
              {t.billing.bulkGenerate}
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Generates invoices for all active customers who don&apos;t already have one for the selected month.
            </p>
            <div>
              <label className="form-label">{t.billing.monthYear}</label>
              <input type="month" className="form-input" value={bulkMonth}
                onChange={e => setBulkMonth(e.target.value)} />
            </div>
            <div className="flex gap-3 pt-1">
              <button type="button" onClick={() => setBulkModalOpen(false)} className="flex-1 btn-secondary">
                {t.common.cancel}
              </button>
              <button type="button" onClick={handleBulkGenerate} disabled={bulkLoading} className="flex-1 btn-primary">
                {bulkLoading
                  ? <><i className="fa-solid fa-spinner fa-spin mr-1" />Generating...</>
                  : <><i className="fa-solid fa-layer-group mr-1" />Generate</>
                }
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
