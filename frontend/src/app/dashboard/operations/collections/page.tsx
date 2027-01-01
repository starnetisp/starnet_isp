'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { swalConfirm, swalSuccess, swalError } from '@/lib/swal';
import api from '@/lib/api';
import { useAppStore } from '@/store/store';
import { formatCurrency, formatDate, getCurrentMonthYear, downloadCSV, downloadXLSX, downloadPDF } from '@/lib/utils';
import Breadcrumb from '@/components/ui/Breadcrumb';
import type { CollectionAssignment } from '@/types';

type Tab = 'assignments' | 'summary';

const STATUS_COLORS: Record<string, string> = {
  pending:   'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
  visited:   'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
  collected: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
  failed:    'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
};

function UpdateStatusModal({
  assignment,
  onClose,
  onSuccess,
}: {
  assignment: CollectionAssignment;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [status, setStatus] = useState(assignment.status);
  const [amount, setAmount] = useState(assignment.collected_amount?.toString() ?? '');
  const [date, setDate] = useState(assignment.collection_date ?? new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState(assignment.notes ?? '');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put(`/collections/${assignment.id}`, {
        status,
        collected_amount: status === 'collected' ? Number(amount) : undefined,
        collection_date: status === 'collected' ? date : undefined,
        notes: notes || undefined,
      });
      swalSuccess('Assignment updated');
      onSuccess();
      onClose();
    } catch (err: any) {
      swalError(err.response?.data?.detail || 'Update failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-md glass-card p-6 rounded-2xl shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-lg font-black text-gray-900 dark:text-white">Update Assignment</h2>
            <p className="text-xs text-gray-500 mt-0.5">{assignment.customer_name} · {assignment.invoice_number}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
            <i className="fa-solid fa-xmark text-lg" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1">Status</label>
            <select className="form-input w-full" value={status} onChange={(e) => setStatus(e.target.value as CollectionAssignment['status'])}>
              <option value="pending">Pending</option>
              <option value="visited">Visited (not collected)</option>
              <option value="collected">Collected</option>
              <option value="failed">Failed</option>
            </select>
          </div>
          {status === 'collected' && (
            <>
              <div>
                <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1">Amount Collected *</label>
                <input type="number" step="0.01" className="form-input w-full" value={amount} onChange={(e) => setAmount(e.target.value)} required />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1">Collection Date</label>
                <input type="date" className="form-input w-full" value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
            </>
          )}
          <div>
            <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1">Notes</label>
            <textarea className="form-input w-full resize-none" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? <i className="fa-solid fa-spinner fa-spin mr-2" /> : <i className="fa-solid fa-check mr-2" />}
              Update
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

const COL_PAGE_SIZE = 25;

export default function CollectionsPage() {
  const { language, hasPermission } = useAppStore();
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>('assignments');
  const [statusFilter, setStatusFilter] = useState('');
  const [summaryDate, setSummaryDate] = useState(new Date().toISOString().slice(0, 10));
  const [updating, setUpdating] = useState<CollectionAssignment | null>(null);
  const [page, setPage] = useState(1);

  const handleFilterChange = (cb: () => void) => { cb(); setPage(1); };

  const { data, isLoading } = useQuery<{ total: number; items: CollectionAssignment[] }>({
    queryKey: ['collection-assignments', statusFilter, page],
    queryFn: async () => {
      const p = new URLSearchParams();
      if (statusFilter) p.set('status', statusFilter);
      p.set('limit', String(COL_PAGE_SIZE));
      p.set('skip', String((page - 1) * COL_PAGE_SIZE));
      return (await api.get(`/collections?${p}`)).data;
    },
    enabled: tab === 'assignments',
  });

  const { data: summary, isLoading: loadingSummary } = useQuery<{
    date: string;
    total: number;
    collected: number;
    pending: number;
    visited: number;
    failed: number;
    total_collected_amount: number;
  }>({
    queryKey: ['collection-summary', summaryDate],
    queryFn: async () => (await api.get(`/collections/summary/daily?summary_date=${summaryDate}`)).data,
    enabled: tab === 'summary',
  });

  return (
    <div className="space-y-5 fade-in">
      <Breadcrumb items={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Operations', href: '/dashboard/operations' }, { label: 'Collections' }]} />
      <div>
        <h1 className="text-xl font-black text-gray-900 dark:text-white">Collection Assignments</h1>
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Bill collection task management</p>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="tab-bar flex-1">
          {(['assignments', 'summary'] as Tab[]).map((t) => (
            <button key={t} onClick={() => setTab(t)}
              className={`tab-btn ${tab === t ? 'tab-btn-active' : 'tab-btn-inactive'}`}>
              <i className={`fa-solid ${t === 'assignments' ? 'fa-list-check' : 'fa-chart-bar'}`} />
              {t === 'assignments' ? 'Assignments' : 'Daily Summary'}
            </button>
          ))}
        </div>
        {tab === 'assignments' && (
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={() => {
              const headers = ['Invoice', 'Customer', 'Phone', 'Area', 'Amount', 'Collector', 'Status', 'Collected Amount', 'Assigned Date'];
              const rows = (data?.items ?? []).map(a => [a.invoice_number ?? '', a.customer_name ?? '', a.customer_phone ?? '', a.customer_area ?? '', String(a.invoice_amount ?? 0), a.collector_name ?? '', a.status, String(a.collected_amount ?? ''), a.assigned_date ?? '']);
              downloadCSV(`collections-${new Date().toISOString().slice(0, 10)}.csv`, [headers, ...rows]);
            }} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors">
              <i className="fa-solid fa-file-csv" /> CSV
            </button>
            <button onClick={() => {
              const headers = ['Invoice', 'Customer', 'Phone', 'Area', 'Amount', 'Collector', 'Status', 'Collected Amount', 'Assigned Date'];
              const rows = (data?.items ?? []).map(a => [a.invoice_number, a.customer_name, a.customer_phone ?? '', a.customer_area ?? '', a.invoice_amount ?? 0, a.collector_name ?? '', a.status, a.collected_amount ?? '', a.assigned_date ?? '']);
              downloadXLSX(`collections-${new Date().toISOString().slice(0, 10)}`, headers, rows, 'Collections');
            }} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors">
              <i className="fa-solid fa-file-excel" /> Excel
            </button>
            <button onClick={() => {
              const headers = ['Invoice', 'Customer', 'Phone', 'Area', 'Amount', 'Collector', 'Status', 'Collected Amount', 'Assigned Date'];
              const rows = (data?.items ?? []).map(a => [a.invoice_number, a.customer_name, a.customer_phone ?? '', a.customer_area ?? '', a.invoice_amount ?? 0, a.collector_name ?? '', a.status, a.collected_amount ?? '', a.assigned_date ?? '']);
              downloadPDF(`collections-${new Date().toISOString().slice(0, 10)}`, headers, rows, 'Collections');
            }} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/50 transition-colors">
              <i className="fa-solid fa-file-pdf" /> PDF
            </button>
          </div>
        )}
      </div>

      {tab === 'assignments' && (
        <>
          <div className="glass-card p-4 flex flex-col sm:flex-row gap-3">
            <div className="relative sm:w-40">
              <i className="fa-solid fa-filter absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
              <select className="form-input icon-input appearance-none cursor-pointer"
                value={statusFilter} onChange={(e) => handleFilterChange(() => setStatusFilter(e.target.value))}>
                <option value="">All Status</option>
                <option value="pending">Pending</option>
                <option value="visited">Visited</option>
                <option value="collected">Collected</option>
                <option value="failed">Failed</option>
              </select>
              <i className="fa-solid fa-chevron-down absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
            </div>
          </div>

          <div className="glass-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Invoice</th>
                    <th>Customer</th>
                    <th>Area</th>
                    <th>Amount</th>
                    <th>Collector</th>
                    <th>Assigned Date</th>
                    <th>Status</th>
                    <th>Collected</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoading && (
                    <tr><td colSpan={9} className="text-center py-10">
                      <i className="fa-solid fa-spinner fa-spin text-brandRed text-xl" />
                    </td></tr>
                  )}
                  {!isLoading && (data?.items ?? []).length === 0 && (
                    <tr><td colSpan={9}>
                      <div className="empty-state py-10">
                        <i className="empty-icon fa-solid fa-people-carry-box" />
                        <p className="empty-text">No assignments found</p>
                        <p className="text-xs text-gray-400 mt-1">Try adjusting your filters</p>
                      </div>
                    </td></tr>
                  )}
                  {(data?.items ?? []).map((a) => (
                    <tr key={a.id}>
                      <td className="font-mono text-xs font-bold text-brandRed">{a.invoice_number}</td>
                      <td>
                        <div className="font-bold text-sm">{a.customer_name}</div>
                        <div className="text-xs text-gray-400">{a.customer_phone}</div>
                      </td>
                      <td className="text-xs text-gray-500">{a.customer_area ?? '—'}</td>
                      <td className="font-bold text-emerald-600">{formatCurrency(a.invoice_amount ?? 0, language)}</td>
                      <td className="text-sm">{a.collector_name ?? '—'}</td>
                      <td className="text-xs text-gray-500">{formatDate(a.assigned_date, language)}</td>
                      <td>
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${STATUS_COLORS[a.status] ?? ''}`}>
                          {a.status}
                        </span>
                      </td>
                      <td className="font-semibold text-sm">
                        {a.collected_amount ? formatCurrency(a.collected_amount, language) : '—'}
                      </td>
                      <td>
                        {a.status !== 'collected' && (
                          <button onClick={() => setUpdating(a)} className="btn-icon-blue" title="Update">
                            <i className="fa-solid fa-pen text-xs" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {(() => {
              const totalPages = Math.ceil((data?.total ?? 0) / COL_PAGE_SIZE);
              return totalPages > 1 ? (
                <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 dark:border-gray-700">
                  <span className="text-xs text-gray-500">Page {page} of {totalPages} · {data?.total ?? 0} total</span>
                  <div className="flex items-center gap-1">
                    <button onClick={() => setPage(1)} disabled={page === 1} className="px-2 py-1 rounded text-xs font-semibold text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40">«</button>
                    <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="px-2 py-1 rounded text-xs font-semibold text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40">‹</button>
                    <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="px-2 py-1 rounded text-xs font-semibold text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40">›</button>
                    <button onClick={() => setPage(totalPages)} disabled={page === totalPages} className="px-2 py-1 rounded text-xs font-semibold text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40">»</button>
                  </div>
                </div>
              ) : null;
            })()}
          </div>
        </>
      )}

      {tab === 'summary' && (
        <div className="space-y-4">
          <div className="glass-card p-4 flex items-center gap-3">
            <label className="text-sm font-bold text-gray-600 dark:text-gray-300 whitespace-nowrap">Date:</label>
            <input type="date" className="form-input"
              value={summaryDate} onChange={(e) => setSummaryDate(e.target.value)} />
          </div>

          {loadingSummary ? (
            <div className="flex items-center justify-center h-32">
              <i className="fa-solid fa-spinner fa-spin text-brandRed text-2xl" />
            </div>
          ) : summary ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              {[
                { label: 'Total', value: summary.total, icon: 'fa-list', color: 'text-gray-600' },
                { label: 'Collected', value: summary.collected, icon: 'fa-circle-check', color: 'text-emerald-600' },
                { label: 'Pending', value: summary.pending, icon: 'fa-clock', color: 'text-amber-600' },
                { label: 'Visited', value: summary.visited, icon: 'fa-location-dot', color: 'text-blue-600' },
                { label: 'Failed', value: summary.failed, icon: 'fa-circle-xmark', color: 'text-red-600' },
                { label: 'Amount', value: formatCurrency(summary.total_collected_amount, language), icon: 'fa-money-bill', color: 'text-emerald-600', large: true },
              ].map((card) => (
                <div key={card.label} className="glass-card p-4 text-center">
                  <i className={`fa-solid ${card.icon} ${card.color} text-xl mb-2`} />
                  <div className={`font-black text-lg ${card.color}`}>{card.value}</div>
                  <div className="text-xs text-gray-500 font-semibold">{card.label}</div>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      )}

      {updating && (
        <UpdateStatusModal
          assignment={updating}
          onClose={() => setUpdating(null)}
          onSuccess={() => qc.invalidateQueries({ queryKey: ['collection-assignments'] })}
        />
      )}
    </div>
  );
}
