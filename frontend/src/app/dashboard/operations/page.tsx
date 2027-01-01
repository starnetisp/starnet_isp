'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { swalConfirm, swalSuccess, swalError } from '@/lib/swal';
import api from '@/lib/api';
import { formatCurrency, formatDate, localDate } from '@/lib/utils';
import { useAppStore } from '@/store/store';
import Breadcrumb from '@/components/ui/Breadcrumb';

interface Customer {
  id: number;
  customer_id: string;
  name: string;
  phone?: string;
  area?: string;
  status: string;
  package?: { name: string; monthly_fee: number };
}

interface Invoice {
  id: number;
  invoice_number: string;
  customer_id: number;
  customer?: Customer;
  amount: number;
  discount: number;
  final_amount: number;
  paid_amount?: number;
  due_date: string;
  status: string;
  month_year?: string;
}

type Tab = 'due' | 'suspended';

function AssignModal({
  invoice,
  onClose,
  onSuccess,
}: {
  invoice: Invoice;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [collectorId, setCollectorId] = useState('');
  const [assignedDate] = useState(localDate());
  const [saving, setSaving] = useState(false);

  const { data: collectors } = useQuery<{ items: { id: number; name: string; role: string; is_active: boolean }[] }>({
    queryKey: ['collectors'],
    queryFn: async () => (await api.get('/iam/users?limit=100')).data,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectorId) return;
    setSaving(true);
    const c = collectors?.items?.find((u) => u.id === Number(collectorId));
    try {
      await api.post('/collections', {
        collector_id: Number(collectorId),
        collector_name: c?.name,
        invoice_id: invoice.id,
        assigned_date: assignedDate,
      });
      swalSuccess('Assigned!', `Invoice assigned to ${c?.name}`);
      onSuccess();
      onClose();
    } catch (err: any) {
      swalError(err.response?.data?.detail || 'Assignment failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-sm glass-card p-6 rounded-2xl shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-black text-gray-900 dark:text-white">Assign to Collector</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
            <i className="fa-solid fa-xmark text-lg" />
          </button>
        </div>
        <p className="text-xs text-gray-500 mb-4">{invoice.invoice_number} · {invoice.customer?.name}</p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1">Select Collector *</label>
            <select className="form-input w-full" value={collectorId} onChange={(e) => setCollectorId(e.target.value)} required>
              <option value="">Choose collector...</option>
              {(collectors?.items ?? []).filter((u) => u.is_active !== false).map((u) => (
                <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saving || !collectorId} className="btn-primary">
              {saving ? <i className="fa-solid fa-spinner fa-spin mr-2" /> : <i className="fa-solid fa-user-check mr-2" />}
              Assign
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function OperationsPage() {
  const { language } = useAppStore();
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>('due');
  const [search, setSearch] = useState('');
  const [assigningInvoice, setAssigningInvoice] = useState<Invoice | null>(null);

  // Due invoices — unpaid + overdue
  const { data: unpaid, isLoading: loadingUnpaid } = useQuery<{ total: number; items: Invoice[] }>({
    queryKey: ['due-invoices'],
    queryFn: async () => (await api.get('/invoices?status_in=unpaid,partial&limit=200')).data,
    enabled: tab === 'due',
  });
  const { data: overdue } = useQuery<{ total: number; items: Invoice[] }>({
    queryKey: ['overdue-invoices'],
    queryFn: async () => (await api.get('/invoices?status=overdue&limit=200')).data,
    enabled: tab === 'due',
  });

  // Suspended customers
  const { data: suspended, isLoading: loadingSuspended } = useQuery<{ total: number; items: Customer[] }>({
    queryKey: ['suspended-customers'],
    queryFn: async () => (await api.get('/customers?status=suspended&limit=200')).data,
    enabled: tab === 'suspended',
  });

  const reconnectMutation = useMutation({
    mutationFn: async (id: number) => api.put(`/customers/${id}`, { status: 'active' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['suspended-customers'] });
      qc.invalidateQueries({ queryKey: ['customers'] });
      swalSuccess('Reconnected!', 'Customer status set to Active.');
    },
    onError: (e: any) => swalError(e.response?.data?.detail || 'Failed to reconnect'),
  });

  const handleReconnect = async (c: Customer) => {
    const res = await swalConfirm({
      title: 'Reconnect Customer?',
      html: `<p>Set <strong>${c.name}</strong> (${c.customer_id}) status to <strong>Active</strong>?</p>`,
      icon: 'question',
      confirmText: 'Yes, Reconnect',
      confirmButtonColor: '#10B981',
    });
    if (res.isConfirmed) reconnectMutation.mutate(c.id);
  };

  // Merge and filter due invoices
  const allDue = [
    ...(overdue?.items ?? []).map((i) => ({ ...i, _type: 'overdue' })),
    ...(unpaid?.items ?? []).map((i) => ({ ...i, _type: 'unpaid' })),
  ].filter((inv, idx, arr) => arr.findIndex((x) => x.id === inv.id) === idx); // dedupe

  const filteredDue = allDue.filter((inv) =>
    !search ||
    inv.invoice_number.toLowerCase().includes(search.toLowerCase()) ||
    inv.customer?.name?.toLowerCase().includes(search.toLowerCase()) ||
    inv.customer?.phone?.toLowerCase().includes(search.toLowerCase()) ||
    inv.customer?.customer_id?.toLowerCase().includes(search.toLowerCase())
  );

  const filteredSuspended = (suspended?.items ?? []).filter((c) =>
    !search ||
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.phone?.toLowerCase().includes(search.toLowerCase()) ||
    c.customer_id.toLowerCase().includes(search.toLowerCase()) ||
    c.area?.toLowerCase().includes(search.toLowerCase())
  );

  const isOverdueDate = (dueDate: string) => new Date(dueDate) < new Date();

  return (
    <div className="space-y-4 fade-in">
      <Breadcrumb items={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Operations' }]} />
      {/* Header */}
      <div>
        <h1 className="text-xl font-black text-gray-900 dark:text-white">ISP Operations</h1>
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Due payments and suspended customer management</p>
      </div>

      {/* Tabs */}
      <div className="tab-bar">
        {([
          { key: 'due', label: 'Due List', icon: 'fa-file-invoice-dollar',
            count: (overdue?.total ?? 0) + (unpaid?.total ?? 0) },
          { key: 'suspended', label: 'Suspended', icon: 'fa-ban',
            count: suspended?.total ?? 0 },
        ] as { key: Tab; label: string; icon: string; count: number }[]).map((t) => (
          <button
            key={t.key}
            onClick={() => { setTab(t.key); setSearch(''); }}
            className={`tab-btn ${tab === t.key ? 'tab-btn-active' : 'tab-btn-inactive'}`}
          >
            <i className={`fa-solid ${t.icon}`} />
            {t.label}
            {t.count > 0 && (
              <span className={`text-[10px] font-black px-1.5 py-0.5 rounded-full ${
                tab === t.key ? 'bg-white/20' : 'bg-gray-200 dark:bg-gray-600 text-gray-600 dark:text-gray-300'
              }`}>{t.count}</span>
            )}
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="relative w-full sm:w-72">
        <i className="fa-solid fa-search absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search..."
          className="icon-input w-full pr-4 py-2 rounded-xl border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-brandRed/30"
        />
      </div>

      {/* Due List Tab */}
      {tab === 'due' && (
        <div className="glass-card overflow-hidden">
          <div className="card-header">
            <h3 className="card-title">
              Unpaid & Overdue Invoices
            </h3>
            <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
              {language === 'bn' ? `${filteredDue.length}টি বিল` : `${filteredDue.length} invoice${filteredDue.length !== 1 ? 's' : ''}`}
            </span>
          </div>

          {loadingUnpaid ? (
            <div className="flex items-center justify-center h-32">
              <i className="fa-solid fa-spinner fa-spin text-brandRed text-2xl" />
            </div>
          ) : filteredDue.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <i className="fa-solid fa-circle-check text-4xl mb-3 block text-emerald-400" />
              <p className="font-semibold text-emerald-600">All invoices are paid!</p>
              <p className="text-sm mt-1">No unpaid or overdue invoices found.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 dark:border-gray-700">
                    <th className="px-4 py-2.5 text-left text-xs font-bold text-gray-500 uppercase">Invoice</th>
                    <th className="px-4 py-2.5 text-left text-xs font-bold text-gray-500 uppercase">Customer</th>
                    <th className="px-4 py-2.5 text-left text-xs font-bold text-gray-500 uppercase">Period</th>
                    <th className="px-4 py-2.5 text-right text-xs font-bold text-gray-500 uppercase">Amount</th>
                    <th className="px-4 py-2.5 text-center text-xs font-bold text-gray-500 uppercase">Due Date</th>
                    <th className="px-4 py-2.5 text-center text-xs font-bold text-gray-500 uppercase">Status</th>
                    <th className="px-4 py-2.5 text-center text-xs font-bold text-gray-500 uppercase">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 dark:divide-gray-700/50">
                  {filteredDue.map((inv) => {
                    const isOD = inv._type === 'overdue' || isOverdueDate(inv.due_date);
                    return (
                      <tr key={inv.id} className={`hover:bg-gray-50 dark:hover:bg-gray-700/30 ${isOD ? 'bg-red-50/30 dark:bg-red-900/10' : ''}`}>
                        <td className="px-4 py-2.5">
                          <span className="font-mono text-xs font-bold text-gray-600 dark:text-gray-300">{inv.invoice_number}</span>
                        </td>
                        <td className="px-4 py-2.5">
                          <p className="font-semibold text-gray-800 dark:text-gray-200">{inv.customer?.name ?? '—'}</p>
                          <p className="text-xs text-gray-400">{inv.customer?.phone ?? ''}</p>
                        </td>
                        <td className="px-4 py-2.5 text-xs text-gray-500">{inv.month_year ?? '—'}</td>
                        <td className="px-4 py-2.5 text-right font-black text-gray-800 dark:text-gray-200">
                          {formatCurrency(inv.final_amount - (inv.paid_amount ?? 0), language)}
                        </td>
                        <td className="px-4 py-2.5 text-center text-xs text-gray-500">
                          {formatDate(inv.due_date, language)}
                        </td>
                        <td className="px-4 py-2.5 text-center">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                            isOD
                              ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                              : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                          }`}>
                            <i className={`fa-solid ${isOD ? 'fa-exclamation-triangle' : 'fa-clock'} text-[8px]`} />
                            {isOD ? 'Overdue' : 'Unpaid'}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-center">
                          <button
                            onClick={() => setAssigningInvoice(inv)}
                            className="inline-flex items-center gap-1 px-3 py-2.5 rounded-lg text-xs font-bold bg-blue-100 text-blue-700 hover:bg-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:hover:bg-blue-900/50 transition-colors"
                            title="Assign to collector"
                          >
                            <i className="fa-solid fa-user-check text-[10px]" />
                            {language === 'bn' ? 'দায়িত্ব দিন' : 'Assign'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Suspended Tab */}
      {tab === 'suspended' && (
        <div className="glass-card overflow-hidden">
          <div className="card-header">
            <h3 className="card-title">Suspended Customers</h3>
            <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
              {filteredSuspended.length} customer{filteredSuspended.length !== 1 ? 's' : ''}
            </span>
          </div>

          {loadingSuspended ? (
            <div className="flex items-center justify-center h-32">
              <i className="fa-solid fa-spinner fa-spin text-brandRed text-2xl" />
            </div>
          ) : filteredSuspended.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <i className="fa-solid fa-circle-check text-4xl mb-3 block text-emerald-400" />
              <p className="font-semibold text-emerald-600">No suspended customers</p>
              <p className="text-sm mt-1">All customers are active or inactive.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 dark:border-gray-700">
                    <th className="px-4 py-2.5 text-left text-xs font-bold text-gray-500 uppercase">Customer ID</th>
                    <th className="px-4 py-2.5 text-left text-xs font-bold text-gray-500 uppercase">Name</th>
                    <th className="px-4 py-2.5 text-left text-xs font-bold text-gray-500 uppercase">Phone</th>
                    <th className="px-4 py-2.5 text-left text-xs font-bold text-gray-500 uppercase">Area</th>
                    <th className="px-4 py-2.5 text-left text-xs font-bold text-gray-500 uppercase">Package</th>
                    <th className="px-4 py-2.5 text-right text-xs font-bold text-gray-500 uppercase">Monthly Fee</th>
                    <th className="px-4 py-2.5 text-center text-xs font-bold text-gray-500 uppercase">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 dark:divide-gray-700/50">
                  {filteredSuspended.map((c) => (
                    <tr key={c.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30">
                      <td className="px-4 py-2.5">
                        <span className="font-mono text-xs font-bold text-gray-500">{c.customer_id}</span>
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-gray-800 dark:text-gray-200">{c.name}</td>
                      <td className="px-4 py-2.5 text-gray-500">{c.phone ?? '—'}</td>
                      <td className="px-4 py-2.5 text-gray-500">{c.area ?? '—'}</td>
                      <td className="px-4 py-2.5 text-gray-500">{c.package?.name ?? '—'}</td>
                      <td className="px-4 py-2.5 text-right font-bold text-gray-700 dark:text-gray-300">
                        {c.package ? formatCurrency(c.package.monthly_fee, language) : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        <button
                          onClick={() => handleReconnect(c)}
                          disabled={reconnectMutation.isPending}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-100 text-emerald-700 hover:bg-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:hover:bg-emerald-900/50 transition-colors disabled:opacity-50"
                        >
                          <i className="fa-solid fa-plug text-[10px]" />
                          Reconnect
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {assigningInvoice && (
        <AssignModal
          invoice={assigningInvoice}
          onClose={() => setAssigningInvoice(null)}
          onSuccess={() => { setAssigningInvoice(null); }}
        />
      )}
    </div>
  );
}
