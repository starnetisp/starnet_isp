'use client';

import { useParams, useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import api from '@/lib/api';
import { useAppStore } from '@/store/store';
import en from '@/i18n/en';
import bn from '@/i18n/bn';
import InvoicePrint from '@/components/billing/InvoicePrint';
import PaymentModal from '@/components/payments/PaymentModal';
import { StatusBadge } from '@/components/ui/Badge';
import { formatDate, formatCurrency } from '@/lib/utils';
import type { Invoice } from '@/types';

export default function InvoiceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { language, autoPrint, setAutoPrint } = useAppStore();
  const t = language === 'bn' ? bn : en;
  const qc = useQueryClient();
  const [payOpen, setPayOpen] = useState(false);
  const [printMode, setPrintMode] = useState<'a4' | 'pos'>('a4');
  const [tabDiscount, setTabDiscount] = useState(false);
  const [editDiscount, setEditDiscount] = useState(false);
  const [newDiscount, setNewDiscount] = useState('');
  const [discountReason, setDiscountReason] = useState('');
  const [savingDiscount, setSavingDiscount] = useState(false);

  const { data: invoice, isLoading } = useQuery<Invoice>({
    queryKey: ['invoice', id],
    queryFn: async () => (await api.get(`/invoices/${id}`)).data,
    enabled: !!id,
  });

  const { data: settings } = useQuery<{ company_name?: string; company_address?: string; company_phone?: string }>({
    queryKey: ['isp-settings'],
    queryFn: async () => (await api.get('/settings')).data,
    staleTime: 300_000,
  });

  const { data: discountHistory, isLoading: loadingHistory } = useQuery<any>({
    queryKey: ['discount-history', id],
    queryFn: async () => (await api.get(`/invoices/${id}/discount-history`)).data,
    enabled: !!id && tabDiscount,
  });

  const handleSaveDiscount = async () => {
    if (!invoice) return;
    const val = parseFloat(newDiscount);
    if (isNaN(val) || val < 0) return;
    setSavingDiscount(true);
    try {
      await api.put(`/invoices/${invoice.id}`, { discount: val, reason: discountReason || undefined });
      qc.invalidateQueries({ queryKey: ['invoice', id] });
      qc.invalidateQueries({ queryKey: ['invoices'] });
      qc.invalidateQueries({ queryKey: ['discount-history', id] });
      setEditDiscount(false);
      setNewDiscount('');
      setDiscountReason('');
    } finally {
      setSavingDiscount(false);
    }
  };

  const handlePrint = () => window.print();

  const handleDownloadPdf = async () => {
    if (!invoice) return;
    try {
      const html2pdf = (await import('html2pdf.js' as any)).default;
      const el = document.getElementById('invoice-print');
      if (!el) return;
      el.classList.remove('print-only');
      el.classList.add('block');
      const posHeight = Math.max(120, Math.ceil(el.scrollHeight * 0.264583) + 10);
      await html2pdf().set({
        margin: printMode === 'pos' ? [2, 2, 2, 2] : 10,
        filename: `${invoice.invoice_number}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: {
          unit: 'mm',
          format: printMode === 'pos' ? [80, posHeight] : 'a4',
          orientation: 'portrait',
        },
        pagebreak: { mode: ['avoid-all', 'css', 'legacy'] },
      }).from(el).save();
      el.classList.add('print-only');
      el.classList.remove('block');
    } catch {
      window.print();
    }
  };

  if (isLoading) return (
    <div className="flex items-center justify-center h-64">
      <i className="fa-solid fa-spinner fa-spin text-brandRed text-3xl" />
    </div>
  );

  if (!invoice) return (
    <div className="text-center py-20 text-gray-400">Invoice not found.</div>
  );

  return (
    <>
      {/* Screen view */}
      <div className="space-y-5 fade-in no-print">
        {/* Actions bar */}
        <div className="flex flex-wrap items-center gap-3">
          <button onClick={() => router.back()} className="btn-secondary">
            <i className="fa-solid fa-arrow-left mr-1.5" /> Back
          </button>
          <div className="flex items-center gap-2 ml-auto flex-wrap">
            {/* Print mode toggle */}
            <div className="flex rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden text-xs font-bold">
              {(['a4', 'pos'] as const).map((m) => (
                <button key={m} onClick={() => setPrintMode(m)}
                  className={`px-3 py-2 transition-colors ${printMode === m ? 'bg-brandRed text-white' : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300'}`}>
                  {m.toUpperCase()}
                </button>
              ))}
            </div>
            {/* Auto-print toggle */}
            <label className="flex items-center gap-1.5 text-xs font-semibold text-gray-600 dark:text-gray-300 cursor-pointer">
              <input type="checkbox" checked={autoPrint} onChange={(e) => setAutoPrint(e.target.checked)}
                className="rounded accent-brandRed" />
              Auto-Print
            </label>
            <button onClick={handlePrint} className="btn-secondary text-sm">
              <i className="fa-solid fa-print mr-1.5" />{t.billing.print}
            </button>
            <button onClick={handleDownloadPdf} className="btn-primary text-sm">
              <i className="fa-solid fa-file-pdf mr-1.5" />{t.billing.downloadPdf}
            </button>
            {invoice.status !== 'paid' && (
              <button onClick={() => setPayOpen(true)} className="btn-primary text-sm">
                <i className="fa-solid fa-money-bill mr-1.5" />{t.billing.recordPayment}
              </button>
            )}
            {invoice.status !== 'paid' && (
              <button
                onClick={() => { setEditDiscount(true); setNewDiscount(String(invoice.discount)); setDiscountReason(''); }}
                className="btn-secondary text-sm"
              >
                <i className="fa-solid fa-tag mr-1.5" />Edit Discount
              </button>
            )}
          </div>
        </div>

        {/* Tab toggle */}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTabDiscount(false)}
            className={`px-4 py-2 rounded-lg font-bold text-sm transition-colors ${
              !tabDiscount
                ? 'bg-brandRed text-white'
                : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300'
            }`}
          >
            Invoice Details
          </button>
          <button
            type="button"
            onClick={() => setTabDiscount(true)}
            className={`px-4 py-2 rounded-lg font-bold text-sm transition-colors ${
              tabDiscount
                ? 'bg-brandRed text-white'
                : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300'
            }`}
          >
            Discount History
          </button>
        </div>

        {/* Edit Discount inline panel */}
        {editDiscount && (
          <div className="glass-card p-5 max-w-md border border-amber-200 dark:border-amber-700">
            <h4 className="font-black text-gray-900 dark:text-white mb-3">Edit Discount</h4>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-gray-500 mb-1">New Discount Amount (৳)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={newDiscount}
                  onChange={(e) => setNewDiscount(e.target.value)}
                  className="input-field w-full"
                  placeholder="0.00"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-500 mb-1">Reason (optional)</label>
                <input
                  type="text"
                  value={discountReason}
                  onChange={(e) => setDiscountReason(e.target.value)}
                  className="input-field w-full"
                  placeholder="e.g. Loyalty discount, special offer..."
                />
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  onClick={handleSaveDiscount}
                  disabled={savingDiscount || newDiscount === ''}
                  className="btn-primary text-sm disabled:opacity-50"
                >
                  {savingDiscount ? <i className="fa-solid fa-spinner fa-spin mr-1.5" /> : <i className="fa-solid fa-check mr-1.5" />}
                  Save
                </button>
                <button onClick={() => setEditDiscount(false)} className="btn-secondary text-sm">
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Invoice preview card */}
        {!tabDiscount && (
        <div className="glass-card p-6 max-w-2xl">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h2 className="text-xl font-black text-brandRed">{invoice.invoice_number}</h2>
              <p className="text-xs text-gray-500 mt-0.5">{invoice.month_year}</p>
            </div>
            <StatusBadge status={invoice.status} />
          </div>

          <div className="grid grid-cols-2 gap-4 text-sm mb-4">
            <div>
              <p className="font-bold text-gray-500 text-xs uppercase mb-1">Customer</p>
              <p className="font-black">{invoice.customer?.name}</p>
              <p className="text-gray-500 text-xs">{invoice.customer?.customer_id}</p>
              <p className="text-gray-500 text-xs">{invoice.customer?.phone}</p>
            </div>
            <div>
              <p className="font-bold text-gray-500 text-xs uppercase mb-1">Dates</p>
              <p className="text-xs"><span className="font-bold">Issued:</span> {formatDate(invoice.issue_date, language)}</p>
              <p className="text-xs"><span className="font-bold">Due:</span> {formatDate(invoice.due_date, language)}</p>
              {invoice.paid_date && (
                <p className="text-xs text-emerald-600"><span className="font-bold">Paid:</span> {formatDate(invoice.paid_date, language)}</p>
              )}
            </div>
          </div>

          <div className="border-t border-gray-100 dark:border-gray-700 pt-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">Amount</span>
              <span>{formatCurrency(invoice.amount, language)}</span>
            </div>
            {invoice.discount > 0 && (
              <div className="flex justify-between text-emerald-600">
                <span>Discount</span>
                <span>-{formatCurrency(invoice.discount, language)}</span>
              </div>
            )}
            <div className="flex justify-between font-black text-base pt-1 border-t border-gray-200 dark:border-gray-700">
              <span>Total</span>
              <span className="text-emerald-600">{formatCurrency(invoice.final_amount, language)}</span>
            </div>
          </div>

          {invoice.payment && (
            <div className="mt-4 p-3 bg-emerald-50 dark:bg-emerald-900/20 rounded-xl text-xs space-y-1">
              <p className="font-black text-emerald-700 dark:text-emerald-400">✓ Payment Recorded</p>
              <p><span className="font-bold">Method:</span> {invoice.payment.payment_method}</p>
              {invoice.payment.transaction_id && <p><span className="font-bold">TXN:</span> {invoice.payment.transaction_id}</p>}
              {invoice.payment.received_by && <p><span className="font-bold">By:</span> {invoice.payment.received_by}</p>}
            </div>
          )}
        </div>
        )}

        {/* Discount History Tab */}
        {tabDiscount && (
          <div className="glass-card p-6">
            <h3 className="text-lg font-black text-gray-900 dark:text-white mb-4">Discount History</h3>
            {loadingHistory ? (
              <div className="flex items-center justify-center py-10">
                <i className="fa-solid fa-spinner fa-spin text-brandRed text-xl" />
              </div>
            ) : (discountHistory?.items || []).length === 0 ? (
              <p className="text-center text-gray-500 py-6">No discount history yet</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-200 dark:border-gray-700">
                      <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 uppercase">Date/Time</th>
                      <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 uppercase">Changed By</th>
                      <th className="px-4 py-3 text-right text-xs font-bold text-gray-500 uppercase">Old Discount</th>
                      <th className="px-4 py-3 text-right text-xs font-bold text-gray-500 uppercase">New Discount</th>
                      <th className="px-4 py-3 text-right text-xs font-bold text-gray-500 uppercase">Difference</th>
                      <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 uppercase">Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(discountHistory?.items || []).map((history: any) => {
                      const diff = history.new_discount - history.old_discount;
                      return (
                        <tr key={history.id} className="border-b border-gray-100 dark:border-gray-800">
                          <td className="px-4 py-3 text-xs text-gray-600 dark:text-gray-400">
                            {new Date(history.changed_at).toLocaleString(language === 'bn' ? 'bn-BD' : 'en-US')}
                          </td>
                          <td className="px-4 py-3 font-semibold text-gray-800 dark:text-gray-200">
                            {history.changed_by_name || '—'}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-gray-600 dark:text-gray-400">
                            {formatCurrency(history.old_discount, language)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-gray-800 dark:text-gray-200 font-bold">
                            {formatCurrency(history.new_discount, language)}
                          </td>
                          <td className={`px-4 py-3 text-right font-bold ${diff > 0 ? 'text-emerald-600' : 'text-amber-600'}`}>
                            {diff > 0 ? '+' : ''}{formatCurrency(diff, language)}
                          </td>
                          <td className="px-4 py-3 text-xs text-gray-500">
                            {history.reason || '—'}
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
      </div>

      {/* Hidden print element */}
      <InvoicePrint invoice={invoice} mode={printMode} settings={settings} />

      <PaymentModal isOpen={payOpen} onClose={() => setPayOpen(false)} invoice={invoice}
        onSuccess={() => {
          qc.invalidateQueries({ queryKey: ['invoice', id] });
          qc.invalidateQueries({ queryKey: ['invoices'] });
          qc.invalidateQueries({ queryKey: ['dashboard-stats'] });
          if (autoPrint) setTimeout(handlePrint, 400);
        }} />
    </>
  );
}
