'use client';

import { useState, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { swalSuccess, swalError } from '@/lib/swal';
import api from '@/lib/api';
import { useAppStore } from '@/store/store';
import en from '@/i18n/en';
import bn from '@/i18n/bn';
import { formatCurrency, formatDate, downloadCSV, downloadXLSX, downloadPDF, localDate } from '@/lib/utils';
import { openMessage } from '@/components/messaging/MessageDialog';
import Breadcrumb from '@/components/ui/Breadcrumb';
import { StatusBadge } from '@/components/ui/Badge';
import PaymentModal from '@/components/payments/PaymentModal';
import type { Invoice, ApiListResponse } from '@/types';

const PAGE_SIZE = 25;

export default function DuesPage() {
  const { language } = useAppStore();
  const t = language === 'bn' ? bn : en;
  const qc = useQueryClient();

  const [statusFilter, setStatusFilter] = useState('');
  const [areaFilter, setAreaFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [sortField, setSortField] = useState('due_date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [bulkLoading, setBulkLoading] = useState(false);
  const [bulkPayModalOpen, setBulkPayModalOpen] = useState(false);
  const [bulkPayMethod, setBulkPayMethod] = useState('cash');
  const [bulkPayDate, setBulkPayDate] = useState(() => localDate());
  const [bulkPayReceivedBy, setBulkPayReceivedBy] = useState('');
  const [bulkPayLoading, setBulkPayLoading] = useState(false);

  const today = new Date();

  const { data, isLoading } = useQuery<ApiListResponse<Invoice>>({
    queryKey: ['dues', statusFilter, areaFilter, search, page, sortField, sortDir],
    queryFn: async () => {
      const p = new URLSearchParams();
      p.set('status_in', statusFilter || 'overdue,unpaid,partial');
      if (areaFilter) p.set('area', areaFilter);
      if (search) p.set('search', search);
      p.set('limit', String(PAGE_SIZE));
      p.set('skip', String((page - 1) * PAGE_SIZE));
      p.set('sort_by', sortField);
      p.set('sort_dir', sortDir);
      return (await api.get(`/invoices?${p}`)).data;
    },
  });

  const { data: areasData } = useQuery<ApiListResponse<Invoice>>({
    queryKey: ['dues-areas'],
    queryFn: async () => (await api.get('/invoices?status_in=overdue,unpaid,partial&limit=500')).data,
    staleTime: 5 * 60 * 1000,
  });

  const areas = useMemo(() =>
    Array.from(new Set((areasData?.items ?? []).map(i => i.customer?.area ?? '').filter(Boolean))).sort()
  , [areasData]);

  const totalPages = Math.ceil((data?.total ?? 0) / PAGE_SIZE);

  const getDaysOverdue = (dueDate: string) => {
    const due = new Date(dueDate);
    return Math.floor((today.getTime() - due.getTime()) / 86400000);
  };

  const totalDue = useMemo(() =>
    (data?.items ?? []).reduce((s, i) => s + (i.final_amount - (i.paid_amount ?? 0)), 0)
  , [data]);

  const openPay = (inv: Invoice) => { setSelectedInvoice(inv); setPayModalOpen(true); };

  const handleFilterChange = (cb: () => void) => { cb(); setPage(1); setSelectedIds(new Set()); };

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDir('asc');
    }
    setPage(1);
  };

  const SortIcon = ({ field }: { field: string }) => {
    if (sortField !== field) return <i className="fa-solid fa-sort text-gray-300 ml-1 text-[9px]" />;
    return sortDir === 'asc'
      ? <i className="fa-solid fa-sort-up text-brandRed ml-1 text-[9px]" />
      : <i className="fa-solid fa-sort-down text-brandRed ml-1 text-[9px]" />;
  };

  const exportHeaders = ['Invoice #', 'Customer', 'Customer ID', 'Phone', 'Area', 'Final Amount', 'Paid Amount', 'Remaining', 'Status', 'Due Date', 'Days Overdue'];
  const getExportRows = () => (data?.items ?? []).map((inv) => {
    const remaining = inv.final_amount - (inv.paid_amount ?? 0);
    const days = getDaysOverdue(inv.due_date);
    return [
      inv.invoice_number, inv.customer?.name ?? '', inv.customer?.customer_id ?? '',
      inv.customer?.phone ?? '', inv.customer?.area ?? '',
      inv.final_amount, inv.paid_amount ?? 0, remaining,
      inv.status, inv.due_date ?? '', days > 0 ? days : 0,
    ];
  });

  const handleExportCSV = () => {
    const rows = getExportRows().map(r => r.map(String));
    downloadCSV(`dues-${localDate()}.csv`, [exportHeaders, ...rows]);
  };

  const handleExportXLSX = () => {
    downloadXLSX(`dues-${localDate()}`, exportHeaders, getExportRows(), 'Dues');
  };

  const handleExportPDF = () => {
    downloadPDF(`dues-${localDate()}`, exportHeaders, getExportRows(), 'Dues');
  };

  const handleBulkMarkPaid = async () => {
    if (selectedIds.size === 0) return;
    setBulkPayLoading(true);
    const targets = (data?.items ?? []).filter((i) => selectedIds.has(i.id));
    let ok = 0;
    const errors: string[] = [];
    for (const inv of targets) {
      try {
        const remaining = inv.final_amount - (inv.paid_amount ?? 0);
        await api.post(`/invoices/${inv.id}/pay`, {
          amount: remaining,
          payment_date: bulkPayDate,
          payment_method: bulkPayMethod,
          received_by: bulkPayReceivedBy || undefined,
        });
        ok++;
      } catch (err: any) {
        errors.push(inv.invoice_number);
      }
    }
    setBulkPayLoading(false);
    setBulkPayModalOpen(false);
    qc.invalidateQueries({ queryKey: ['dues'] });
    qc.invalidateQueries({ queryKey: ['dashboard-stats'] });
    setSelectedIds(new Set());
    if (errors.length === 0) {
      swalSuccess(`${ok} invoices marked as paid`);
    } else {
      swalSuccess(`${ok} paid`, `${errors.length} failed: ${errors.slice(0, 3).join(', ')}`);
    }
  };

  const handleSendSMS = (inv: Invoice) =>
    openMessage(inv, inv.status === 'paid' ? 'payment_confirm' : inv.status === 'overdue' ? 'due_reminder' : 'bill_notice');

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    const pageItems = data?.items ?? [];
    if (selectedIds.size === pageItems.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(pageItems.map((i) => i.id)));
    }
  };

  const handleBulkSMS = async () => {
    if (selectedIds.size === 0) return;
    setBulkLoading(true);
    const customerIds = (data?.items ?? [])
      .filter((i) => selectedIds.has(i.id))
      .map((i) => i.customer_id);
    try {
      const res = await api.post('/notifications/sms/bulk', {
        sms_type: 'due_reminder',
        customer_ids: customerIds,
        language,
      });
      swalSuccess(`SMS sent to ${res.data.sent}/${res.data.total} customers`);
    } catch {
      swalError('SMS Error', 'Bulk SMS failed — check SMS settings');
    } finally {
      setBulkLoading(false);
      setSelectedIds(new Set());
    }
  };

  const pageItems = data?.items ?? [];

  return (
    <div className="space-y-5 fade-in">
      <Breadcrumb items={[{ label: 'Dashboard', href: '/dashboard' }, { label: t.nav.dues }]} />
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-gray-900 dark:text-white flex items-center gap-2">
            <i className="fa-solid fa-triangle-exclamation text-amber-500" />
            {t.nav.dues}
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            {language === 'bn' ? `${data?.total ?? 0}টি বিল · পাতা ${page}/${totalPages || 1}` : `${data?.total ?? 0} invoices · Page ${page} of ${totalPages || 1}`} ·{' '}
            <span className="font-black text-red-600">{formatCurrency(totalDue, language)}</span> {language === 'bn' ? 'এই পাতায়' : 'on page'}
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
      <div className="glass-card p-4 flex flex-col sm:flex-row sm:flex-wrap gap-3">
        <div className="relative flex-1 min-w-0 sm:min-w-[14rem]">
          <i className="fa-solid fa-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
          <input
            className="form-input icon-input"
            placeholder="Search invoice, customer..."
            value={search} onChange={e => handleFilterChange(() => setSearch(e.target.value))}
          />
        </div>
        <div className="relative sm:w-40">
          <i className="fa-solid fa-map-location-dot absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
          <select
            className="form-input icon-input appearance-none cursor-pointer"
            value={areaFilter} onChange={e => handleFilterChange(() => setAreaFilter(e.target.value))}>
            <option value="">All Areas</option>
            {areas.map(a => <option key={a} value={a}>{a}</option>)}
          </select>
          <i className="fa-solid fa-chevron-down absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
        </div>
        <div className="relative sm:w-40">
          <i className="fa-solid fa-filter absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
          <select
            className="form-input icon-input appearance-none cursor-pointer"
            value={statusFilter} onChange={e => handleFilterChange(() => setStatusFilter(e.target.value))}>
            <option value="">{t.common.all}</option>
            <option value="overdue">{t.billing.overdue}</option>
            <option value="unpaid">{t.billing.unpaid}</option>
            <option value="partial">{t.billing.partial}</option>
          </select>
          <i className="fa-solid fa-chevron-down absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
        </div>
      </div>

      {/* Bulk tip — shown when nothing selected */}
      {selectedIds.size === 0 && (
        <p className="text-[10px] text-gray-400 dark:text-gray-500 flex items-center gap-1.5">
          <i className="fa-solid fa-lightbulb text-amber-400" />
          Tip: Check the boxes to select invoices, then use Bulk Mark as Paid or Bulk SMS.
        </p>
      )}

      {/* Bulk Actions Bar */}
      {selectedIds.size > 0 && (
        <div className="glass-card p-3 flex items-center gap-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700">
          <span className="text-xs font-bold text-blue-700 dark:text-blue-300">
            {selectedIds.size} selected
          </span>
          <button onClick={() => setBulkPayModalOpen(true)}
            aria-label={`Bulk mark ${selectedIds.size} invoices as paid`}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition-colors">
            <i className="fa-solid fa-money-bill-check" /> Mark as Paid ({selectedIds.size})
          </button>
          <button onClick={handleBulkSMS} disabled={bulkLoading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 transition-colors disabled:opacity-50">
            {bulkLoading
              ? <><i className="fa-solid fa-spinner fa-spin" /> Sending...</>
              : <><i className="fa-solid fa-comment-sms" /> Send SMS ({selectedIds.size})</>
            }
          </button>
          <button onClick={() => setSelectedIds(new Set())}
            className="text-xs font-semibold text-gray-500 hover:text-gray-700 dark:text-gray-400 ml-auto">
            Clear selection
          </button>
        </div>
      )}

      {/* Table */}
      <div className="glass-card overflow-hidden">
        <div className="table-responsive">
          <table className="data-table min-w-[700px]">
            <thead>
              <tr>
                <th className="w-8">
                  <input type="checkbox" className="rounded"
                    checked={pageItems.length > 0 && selectedIds.size === pageItems.length}
                    onChange={toggleSelectAll}
                    title="Select all on page"
                    aria-label="Select all invoices on this page"
                  />
                </th>
                <th className="cursor-pointer select-none" onClick={() => handleSort('invoice_number')}>
                  {t.billing.invoiceNo}<SortIcon field="invoice_number" />
                </th>
                <th>{t.billing.customer}</th>
                <th>Area</th>
                <th className="cursor-pointer select-none" onClick={() => handleSort('final_amount')}>
                  {t.billing.finalAmount}<SortIcon field="final_amount" />
                </th>
                <th>Remaining</th>
                <th className="cursor-pointer select-none" onClick={() => handleSort('due_date')}>
                  {t.billing.dueDate}<SortIcon field="due_date" />
                </th>
                <th>Days</th>
                <th className="cursor-pointer select-none" onClick={() => handleSort('status')}>
                  {t.billing.status}<SortIcon field="status" />
                </th>
                <th>{t.common.actions}</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && (
                <tr><td colSpan={10} className="text-center py-10">
                  <i className="fa-solid fa-spinner fa-spin text-brandRed text-xl" />
                </td></tr>
              )}
              {!isLoading && pageItems.length === 0 && (
                <tr><td colSpan={10} className="text-center py-10 text-gray-400">
                  <i className="fa-solid fa-circle-check text-emerald-400 text-2xl mb-2 block" />
                  No dues found
                </td></tr>
              )}
              {pageItems.map(inv => {
                const daysOverdue = getDaysOverdue(inv.due_date);
                const remaining = inv.final_amount - (inv.paid_amount ?? 0);
                return (
                  <tr key={inv.id} className={selectedIds.has(inv.id) ? 'bg-blue-50 dark:bg-blue-900/10' : ''}>
                    <td>
                      <input type="checkbox" className="rounded"
                        checked={selectedIds.has(inv.id)}
                        onChange={() => toggleSelect(inv.id)}
                      />
                    </td>
                    <td className="font-mono text-xs font-black text-brandRed">{inv.invoice_number}</td>
                    <td>
                      <div className="font-bold">{inv.customer?.name}</div>
                      <div className="text-xs text-gray-400">{inv.customer?.customer_id}</div>
                    </td>
                    <td className="text-xs text-gray-500">{inv.customer?.area ?? '—'}</td>
                    <td className="font-bold text-gray-700 dark:text-gray-300">
                      {formatCurrency(inv.final_amount, language)}
                    </td>
                    <td className="font-black text-red-600">
                      {formatCurrency(remaining, language)}
                    </td>
                    <td className={`text-xs font-semibold ${inv.status === 'overdue' ? 'text-red-500' : 'text-gray-500'}`}>
                      {formatDate(inv.due_date, language)}
                    </td>
                    <td>
                      {daysOverdue > 0 ? (
                        <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-black ${
                          daysOverdue > 90 ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                          : daysOverdue > 60 ? 'bg-orange-100 text-orange-700'
                          : daysOverdue > 30 ? 'bg-amber-100 text-amber-700'
                          : 'bg-yellow-50 text-yellow-700'
                        }`}>{daysOverdue}d</span>
                      ) : (
                        <span className="text-xs text-gray-400">—</span>
                      )}
                    </td>
                    <td><StatusBadge status={inv.status} /></td>
                    <td>
                      <div className="flex items-center gap-1.5">
                        <button onClick={() => openPay(inv)} className="btn-icon-emerald" title={t.billing.recordPayment}>
                          <i className="fa-solid fa-money-bill text-xs" />
                        </button>
                        <button onClick={() => handleSendSMS(inv)} className="btn-icon-blue" title="Send message (WhatsApp, SMS, e-mail)">
                          <i className="fa-solid fa-comment-sms text-xs" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 dark:border-gray-700">
            <span className="text-xs text-gray-500">{language === 'bn' ? `পাতা ${page}/${totalPages} · মোট ${data?.total ?? 0}` : `Page ${page} of ${totalPages} · ${data?.total ?? 0} total`}</span>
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

      <PaymentModal isOpen={payModalOpen} onClose={() => setPayModalOpen(false)}
        invoice={selectedInvoice}
        onSuccess={() => {
          qc.invalidateQueries({ queryKey: ['dues'] });
          qc.invalidateQueries({ queryKey: ['dashboard-stats'] });
        }} />

      {/* Bulk Mark Paid Modal */}
      {bulkPayModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-black text-gray-900 dark:text-white flex items-center gap-2">
                <i className="fa-solid fa-money-bill-check text-emerald-500" />
                Bulk Mark as Paid
              </h2>
              <button onClick={() => setBulkPayModalOpen(false)} aria-label="Close bulk payment dialog" className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
                <i className="fa-solid fa-xmark text-lg" />
              </button>
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Recording full payment for <span className="font-bold text-gray-800 dark:text-gray-200">{selectedIds.size}</span> invoices.
              Each invoice will be paid its remaining balance.
            </p>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1">Payment Date</label>
                <input type="date" className="form-input" value={bulkPayDate}
                  onChange={e => setBulkPayDate(e.target.value)} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1">Payment Method</label>
                <select className="form-input" value={bulkPayMethod} onChange={e => setBulkPayMethod(e.target.value)}>
                  <option value="cash">Cash</option>
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="mobile_banking">Mobile Banking</option>
                  <option value="cheque">Cheque</option>
                  <option value="online">Online</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1">Received By (optional)</label>
                <input type="text" className="form-input" value={bulkPayReceivedBy}
                  onChange={e => setBulkPayReceivedBy(e.target.value)}
                  placeholder="Staff name..." />
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <button onClick={() => setBulkPayModalOpen(false)}
                className="flex-1 px-4 py-2.5 rounded-xl text-sm font-semibold text-gray-600 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors">
                Cancel
              </button>
              <button onClick={handleBulkMarkPaid} disabled={bulkPayLoading}
                className="flex-1 px-4 py-2.5 rounded-xl text-sm font-bold bg-emerald-600 text-white hover:bg-emerald-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
                {bulkPayLoading
                  ? <><i className="fa-solid fa-spinner fa-spin" /> Processing...</>
                  : <><i className="fa-solid fa-check" /> Confirm Payment</>
                }
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
