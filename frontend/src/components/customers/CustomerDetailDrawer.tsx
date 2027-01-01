'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { swalConfirm, swalSuccess, swalError } from '@/lib/swal';
import { useAppStore } from '@/store/store';
import { downloadDocument } from '@/lib/exports';
import { formatCurrency, formatDate, localDate } from '@/lib/utils';
import { StatusBadge } from '@/components/ui/Badge';
import Modal from '@/components/ui/Modal';
import PaymentModal from '@/components/payments/PaymentModal';
import type { Customer, CustomerDetail, InvoiceSummary, Invoice } from '@/types';

interface Props {
  customerId: number | null;
  customer: Customer | null;
  onClose: () => void;
  onEdit: (c: Customer) => void;
  onSuccess: () => void;
}

export default function CustomerDetailDrawer({
  customerId,
  customer: prefilled,
  onClose,
  onEdit,
  onSuccess,
}: Props) {
  const { language, hasPermission } = useAppStore();
  const qc = useQueryClient();
  const [visible, setVisible] = useState(false);
  const [payInvoice, setPayInvoice] = useState<Invoice | null>(null);
  const [advanceOpen, setAdvanceOpen] = useState(false);
  const [advanceForm, setAdvanceForm] = useState({ amount: '', payment_date: localDate(), notes: '' });
  const [advanceLoading, setAdvanceLoading] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (customerId != null) {
      const id = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(id);
    }
  }, [customerId]);

  const doClose = useCallback(() => {
    setVisible(false);
    setTimeout(onClose, 300);
  }, [onClose]);

  useEffect(() => {
    if (customerId == null) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') doClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [customerId, doClose]);

  useEffect(() => {
    if (visible) closeRef.current?.focus();
  }, [visible]);

  useEffect(() => {
    if (customerId != null) {
      document.body.style.overflow = 'hidden';
      return () => { document.body.style.overflow = ''; };
    }
  }, [customerId]);

  const { data, isLoading, isError } = useQuery<CustomerDetail>({
    queryKey: ['customer-detail', customerId],
    queryFn: () => api.get(`/customers/${customerId}/details`).then((r) => r.data),
    enabled: customerId != null,
    staleTime: 30_000,
  });

  if (customerId == null) return null;

  const c = data?.customer ?? prefilled;

  const canUpdate = hasPermission('customers', 'update');
  const canDelete = hasPermission('customers', 'delete');
  const canPay = hasPermission('payments', 'create');

  const handleAdvanceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!c || !advanceForm.amount) return;
    setAdvanceLoading(true);
    try {
      await api.post(`/customers/${c.id}/advance-payment`, {
        amount: parseFloat(advanceForm.amount),
        payment_date: advanceForm.payment_date,
        notes: advanceForm.notes || null,
      });
      swalSuccess('Advance payment recorded!');
      setAdvanceOpen(false);
      setAdvanceForm({ amount: '', payment_date: localDate(), notes: '' });
      qc.invalidateQueries({ queryKey: ['customer-detail', customerId] });
    } catch (err: any) {
      swalError('Failed', err.response?.data?.detail || 'Error');
    } finally {
      setAdvanceLoading(false);
    }
  };

  const handleStatement = async () => {
    if (!c) return;
    try {
      const { data: st } = await api.get(`/customers/${c.id}/statement`);
      const money = (n: number) => formatCurrency(n, 'en');
      await downloadDocument({
        filename: `statement-${st.customer.customer_id}`,
        title: 'Customer Statement',
        party: {
          label: 'Customer',
          lines: [st.customer.name, `ID: ${st.customer.customer_id}  •  Phone: ${st.customer.phone}`, [st.customer.address, st.customer.area].filter(Boolean).join(', ')],
        },
        summary: [['Total billed', money(st.total_invoiced)], ['Total paid', money(st.total_paid)], ['Balance due', money(st.total_due)]],
        sections: [
          {
            heading: 'Bills',
            headers: ['Invoice', 'Month', 'Issue Date', 'Due Date', 'Status', 'Amount', 'Paid'],
            rows: st.invoices.map((i: any) => [i.invoice_number, i.month_year, formatDate(i.issue_date), formatDate(i.due_date), i.status, i.final_amount, i.paid_amount]),
          },
          {
            heading: 'Payments',
            headers: ['Date', 'Method', 'Transaction ID', 'Received By', 'Amount'],
            rows: st.payments.map((p: any) => [formatDate(p.payment_date), p.payment_method, p.transaction_id ?? '', p.received_by ?? '', p.amount]),
          },
        ],
      });
    } catch {
      swalError('Failed', 'Could not create the statement.');
    }
  };

  const firstUnpaid = data?.recent_invoices.find(
    (inv) => inv.status === 'unpaid' || inv.status === 'overdue',
  );

  const openPay = (inv: InvoiceSummary) => {
    const invoice: Invoice = {
      id: inv.id,
      invoice_number: inv.invoice_number,
      customer_id: inv.customer_id,
      customer: c
        ? { id: c.id, customer_id: c.customer_id, name: c.name, phone: c.phone, address: c.address }
        : undefined,
      amount: inv.amount,
      discount: inv.discount,
      late_fee: inv.late_fee ?? 0,
      final_amount: inv.final_amount,
      paid_amount: inv.paid_amount ?? 0,
      issue_date: inv.issue_date,
      due_date: inv.due_date,
      paid_date: inv.paid_date,
      month_year: inv.month_year,
      status: inv.status as Invoice['status'],
      notes: inv.notes,
      created_at: inv.created_at,
    };
    setPayInvoice(invoice);
  };

  const handleStatusChange = async (status: string) => {
    if (!c) return;
    const label = status === 'suspended' ? 'Suspend' : 'Activate';
    const r = await swalConfirm({ title: `${label} Customer?`, text: c.name, confirmText: label });
    if (!r.isConfirmed) return;
    try {
      await api.put(`/customers/${c.id}`, { status });
      qc.invalidateQueries({ queryKey: ['customer-detail', customerId] });
      qc.invalidateQueries({ queryKey: ['customers'] });
      swalSuccess(`${label}d!`);
      onSuccess();
    } catch (err: any) {
      swalError(err.response?.data?.detail || 'Failed');
    }
  };

  const handleDelete = async () => {
    if (!c) return;
    const r = await swalConfirm({
      title: 'Delete Customer?',
      text: `"${c.name}" will be permanently deleted.`,
      confirmText: 'Yes, delete',
    });
    if (!r.isConfirmed) return;
    try {
      await api.delete(`/customers/${c.id}`);
      qc.invalidateQueries({ queryKey: ['customers'] });
      swalSuccess('Deleted!');
      doClose();
      onSuccess();
    } catch (err: any) {
      swalError('Cannot Delete', err.response?.data?.detail || 'Failed');
    }
  };

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={c?.name ? `Details — ${c.name}` : 'Customer details'}
        className="fixed inset-0 z-50 no-print"
      >
        {/* Backdrop */}
        <div
          aria-hidden="true"
          className={`absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-300 ${
            visible ? 'opacity-100' : 'opacity-0'
          }`}
          onClick={doClose}
        />

        {/* Bottom-sheet (mobile) / Centered modal (sm+) */}
        <div className="absolute inset-x-0 bottom-0 sm:inset-0 sm:flex sm:items-center sm:justify-center sm:p-4">
          <div
            className={[
              'relative w-full sm:max-w-2xl',
              'bg-white dark:bg-slate-800',
              'rounded-t-3xl sm:rounded-2xl shadow-2xl',
              'overflow-hidden flex flex-col',
              'max-h-[92vh] sm:max-h-[88vh]',
              'will-change-transform',
              'transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]',
              visible
                ? 'translate-y-0 sm:scale-100 sm:opacity-100'
                : 'translate-y-full sm:translate-y-0 sm:scale-95 sm:opacity-0',
            ].join(' ')}
          >
            {/* Drag handle — mobile only */}
            <div aria-hidden="true" className="sm:hidden flex justify-center pt-3 pb-1 shrink-0">
              <div className="w-10 h-1 rounded-full bg-gray-300 dark:bg-gray-600" />
            </div>

            {/* ── Header ───────────────────────────────── */}
            <div className="px-4 sm:px-6 pt-2 sm:pt-5 pb-4 border-b border-gray-100 dark:border-gray-700 shrink-0">
              <div className="flex items-start gap-3">
                {/* Avatar */}
                <div
                  aria-hidden="true"
                  className="w-12 h-12 sm:w-14 sm:h-14 shrink-0 rounded-2xl bg-gradient-to-br from-brandRed to-red-700 flex items-center justify-center text-white text-lg sm:text-xl font-black shadow-md shadow-red-200/40 dark:shadow-red-900/30"
                >
                  {c?.name?.charAt(0).toUpperCase() ?? '?'}
                </div>

                {/* Name + badges */}
                <div className="flex-1 min-w-0">
                  <h2 className="text-base sm:text-lg font-black text-gray-900 dark:text-white truncate leading-tight">
                    {c?.name ?? '—'}
                  </h2>
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    <span className="font-mono text-xs font-bold text-brandRed">
                      {c?.customer_id ?? ''}
                    </span>
                    {c?.status && <StatusBadge status={c.status} />}
                  </div>
                </div>

                {/* Close */}
                <button
                  ref={closeRef}
                  onClick={doClose}
                  aria-label="Close"
                  className="w-8 h-8 shrink-0 flex items-center justify-center rounded-xl text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors mt-0.5"
                >
                  <i className="fa-solid fa-xmark" aria-hidden="true" />
                </button>
              </div>

              {/* Quick Actions */}
              <div
                className="flex flex-wrap gap-2 mt-3"
                role="group"
                aria-label="Quick actions"
              >
                {canUpdate && (
                  <button
                    onClick={() => {
                      doClose();
                      setTimeout(() => c && onEdit(c), 310);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/30 transition-colors"
                  >
                    <i className="fa-solid fa-pen text-[10px]" aria-hidden="true" /> Edit
                  </button>
                )}
                <button
                  onClick={handleStatement}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-brandRed text-white hover:bg-red-700 transition-colors"
                >
                  <i className="fa-solid fa-file-pdf text-[10px]" aria-hidden="true" /> {language === 'bn' ? 'স্টেটমেন্ট' : 'Statement'}
                </button>
                {canPay && firstUnpaid && (
                  <button
                    onClick={() => openPay(firstUnpaid)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/30 transition-colors"
                  >
                    <i className="fa-solid fa-money-bill text-[10px]" aria-hidden="true" /> Collect Payment
                  </button>
                )}
                {canPay && (
                  <button
                    onClick={() => setAdvanceOpen(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/30 transition-colors"
                  >
                    <i className="fa-solid fa-arrow-up text-[10px]" aria-hidden="true" /> Advance
                  </button>
                )}
                {canUpdate && c?.status !== 'suspended' && (
                  <button
                    onClick={() => handleStatusChange('suspended')}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-900/30 transition-colors"
                  >
                    <i className="fa-solid fa-ban text-[10px]" aria-hidden="true" /> Suspend
                  </button>
                )}
                {canUpdate && c?.status === 'suspended' && (
                  <button
                    onClick={() => handleStatusChange('active')}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/30 transition-colors"
                  >
                    <i className="fa-solid fa-circle-check text-[10px]" aria-hidden="true" /> Activate
                  </button>
                )}
                {canDelete && (
                  <button
                    onClick={handleDelete}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-red-50 dark:bg-red-900/20 text-red-500 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/30 transition-colors"
                  >
                    <i className="fa-solid fa-trash text-[10px]" aria-hidden="true" /> Delete
                  </button>
                )}
              </div>
            </div>

            {/* ── Scrollable Body ──────────────────────── */}
            <div className="flex-1 overflow-y-auto overscroll-contain">
              {isLoading && (
                <div className="flex items-center justify-center py-16">
                  <i
                    className="fa-solid fa-spinner fa-spin text-brandRed text-2xl"
                    aria-label="Loading customer details"
                  />
                </div>
              )}

              {isError && (
                <div className="flex flex-col items-center justify-center py-16 gap-2 text-gray-400">
                  <i className="fa-solid fa-circle-exclamation text-3xl text-red-400" aria-hidden="true" />
                  <p className="text-sm font-semibold">Failed to load details</p>
                </div>
              )}

              {!isLoading && !isError && data && (
                <div className="px-4 sm:px-6 py-4 space-y-4 pb-8">

                  {/* Financial summary cards */}
                  <div className="grid grid-cols-2 gap-3">
                    <div
                      className={`rounded-2xl p-4 ${
                        data.current_due > 0
                          ? 'bg-red-50 dark:bg-red-900/10'
                          : 'bg-gray-50 dark:bg-gray-700/30'
                      }`}
                    >
                      <p
                        className={`text-[10px] font-black uppercase tracking-wide ${
                          data.current_due > 0
                            ? 'text-red-500 dark:text-red-400'
                            : 'text-gray-400 dark:text-gray-500'
                        }`}
                      >
                        Current Due
                      </p>
                      <p
                        className={`text-xl font-black mt-1 tabular-nums ${
                          data.current_due > 0
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-gray-400 dark:text-gray-500'
                        }`}
                      >
                        {formatCurrency(data.current_due, language)}
                      </p>
                    </div>
                    <div className="bg-emerald-50 dark:bg-emerald-900/10 rounded-2xl p-4">
                      <p className="text-[10px] font-black uppercase tracking-wide text-emerald-600 dark:text-emerald-400">
                        Total Paid
                      </p>
                      <p className="text-xl font-black mt-1 tabular-nums text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(data.total_paid, language)}
                      </p>
                    </div>
                    {c?.credit_balance && c.credit_balance > 0 && (
                      <div className="col-span-2 bg-emerald-50 dark:bg-emerald-900/10 rounded-2xl p-4">
                        <p className="text-[10px] font-black uppercase tracking-wide text-emerald-600 dark:text-emerald-400">
                          Credit Balance
                        </p>
                        <p className="text-xl font-black mt-1 tabular-nums text-emerald-600 dark:text-emerald-400">
                          {formatCurrency(c.credit_balance, language)}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Contact */}
                  <Section icon="fa-address-card" title="Contact">
                    <InfoRow icon="fa-phone" label="Phone" value={c?.phone} />
                    {c?.email && <InfoRow icon="fa-envelope" label="Email" value={c.email} />}
                    <InfoRow icon="fa-location-dot" label="Address" value={c?.address} />
                    {c?.area && <InfoRow icon="fa-map-pin" label="Zone" value={c.area} />}
                  </Section>

                  {/* Subscription */}
                  <Section icon="fa-wifi" title="Subscription">
                    <InfoRow icon="fa-box" label="Package" value={c?.package?.name ?? '—'} />
                    <InfoRow icon="fa-gauge" label="Speed" value={c?.package?.speed ?? '—'} />
                    <InfoRow icon="fa-coins" label="Monthly Fee" value={formatCurrency(c?.monthly_fee ?? 0, language)} />
                    <InfoRow icon="fa-plug" label="Connection" value={c?.connection_type ?? '—'} />
                    <InfoRow icon="fa-calendar-plus" label="Member Since" value={formatDate(c?.joined_date, language)} />
                  </Section>

                  {/* Last Payment */}
                  {data.recent_payments.length > 0 && (
                    <Section icon="fa-receipt" title="Last Payment">
                      <InfoRow
                        icon="fa-money-bill"
                        label="Amount"
                        value={formatCurrency(data.recent_payments[0].amount, language)}
                      />
                      <InfoRow
                        icon="fa-calendar"
                        label="Date"
                        value={formatDate(data.recent_payments[0].payment_date, language)}
                      />
                      <InfoRow
                        icon="fa-credit-card"
                        label="Method"
                        value={data.recent_payments[0].payment_method}
                      />
                      {data.recent_payments[0].transaction_id && (
                        <InfoRow
                          icon="fa-hashtag"
                          label="Txn ID"
                          value={data.recent_payments[0].transaction_id}
                        />
                      )}
                      {data.recent_payments[0].received_by && (
                        <InfoRow
                          icon="fa-user"
                          label="Received By"
                          value={data.recent_payments[0].received_by}
                        />
                      )}
                    </Section>
                  )}

                  {/* Recent Invoices */}
                  {data.recent_invoices.length > 0 && (
                    <div className="glass-card p-4">
                      <div className="flex items-center gap-2 mb-3">
                        <div className="w-6 h-6 rounded-lg bg-brandRed/10 dark:bg-red-900/20 flex items-center justify-center shrink-0">
                          <i className="fa-solid fa-file-invoice text-brandRed text-xs" aria-hidden="true" />
                        </div>
                        <h3 className="text-xs font-black text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                          Recent Invoices
                        </h3>
                      </div>
                      <div className="space-y-0.5">
                        {data.recent_invoices.map((inv) => (
                          <div
                            key={inv.id}
                            className="flex items-center justify-between py-2 border-b border-gray-100 dark:border-gray-700/50 last:border-0 gap-2"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-mono font-bold text-gray-700 dark:text-gray-200 truncate">
                                {inv.invoice_number}
                              </p>
                              <p className="text-[10px] text-gray-400">{inv.month_year}</p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-sm font-black text-gray-800 dark:text-gray-100 tabular-nums">
                                {formatCurrency(inv.final_amount, language)}
                              </span>
                              <StatusBadge status={inv.status} />
                              {canPay &&
                                (inv.status === 'unpaid' || inv.status === 'overdue') && (
                                  <button
                                    onClick={() => openPay(inv)}
                                    aria-label={`Pay ${inv.invoice_number}`}
                                    className="w-6 h-6 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/30 flex items-center justify-center transition-colors"
                                  >
                                    <i className="fa-solid fa-money-bill text-[9px]" aria-hidden="true" />
                                  </button>
                                )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Activity */}
                  <Section icon="fa-clock" title="Activity">
                    <InfoRow
                      icon="fa-calendar-plus"
                      label="Created"
                      value={formatDate(c?.created_at, language)}
                    />
                    {data.updated_at && (
                      <InfoRow
                        icon="fa-pen"
                        label="Updated"
                        value={formatDate(data.updated_at, language)}
                      />
                    )}
                    {c?.notes && (
                      <InfoRow icon="fa-comment" label="Notes" value={c.notes} />
                    )}
                  </Section>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <PaymentModal
        isOpen={payInvoice != null}
        onClose={() => setPayInvoice(null)}
        invoice={payInvoice}
        onSuccess={() => {
          qc.invalidateQueries({ queryKey: ['customer-detail', customerId] });
          qc.invalidateQueries({ queryKey: ['invoices'] });
          qc.invalidateQueries({ queryKey: ['payments-recent'] });
          qc.invalidateQueries({ queryKey: ['dashboard-stats'] });
          onSuccess();
        }}
      />

      <Modal isOpen={advanceOpen} onClose={() => setAdvanceOpen(false)} title="Record Advance Payment" size="sm">
        <form onSubmit={handleAdvanceSubmit} className="space-y-4">
          <div>
            <label className="form-label">Amount (৳) *</label>
            <input className="form-input" type="number" min="0" required value={advanceForm.amount}
              onChange={(e) => setAdvanceForm({ ...advanceForm, amount: e.target.value })} />
          </div>
          <div>
            <label className="form-label">Date *</label>
            <input className="form-input" type="date" required value={advanceForm.payment_date}
              onChange={(e) => setAdvanceForm({ ...advanceForm, payment_date: e.target.value })} />
          </div>
          <div>
            <label className="form-label">Notes</label>
            <textarea className="form-input resize-none" rows={2} value={advanceForm.notes}
              onChange={(e) => setAdvanceForm({ ...advanceForm, notes: e.target.value })} />
          </div>
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={() => setAdvanceOpen(false)} className="flex-1 btn-secondary">Cancel</button>
            <button type="submit" disabled={advanceLoading} className="flex-1 btn-primary">
              {advanceLoading ? 'Saving...' : 'Record'}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}

// ── Sub-components ────────────────────────────────────────────

function Section({
  icon,
  title,
  children,
}: {
  icon: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="glass-card p-4">
      <div className="flex items-center gap-2 mb-3">
        <div className="w-6 h-6 rounded-lg bg-brandRed/10 dark:bg-red-900/20 flex items-center justify-center shrink-0">
          <i className={`fa-solid ${icon} text-brandRed text-xs`} aria-hidden="true" />
        </div>
        <h3 className="text-xs font-black text-gray-500 dark:text-gray-400 uppercase tracking-wider">
          {title}
        </h3>
      </div>
      <div className="space-y-2.5">{children}</div>
    </div>
  );
}

function InfoRow({
  icon,
  label,
  value,
}: {
  icon: string;
  label: string;
  value?: string | null;
}) {
  return (
    <div className="flex items-start gap-2.5">
      <i
        className={`fa-solid ${icon} text-gray-400 dark:text-gray-500 text-[11px] mt-0.5 w-3.5 text-center shrink-0`}
        aria-hidden="true"
      />
      <span className="text-[11px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wide min-w-[72px] sm:min-w-[88px] shrink-0">
        {label}
      </span>
      <span className="text-xs font-semibold text-gray-700 dark:text-gray-200 break-words min-w-0">
        {value ?? '—'}
      </span>
    </div>
  );
}
