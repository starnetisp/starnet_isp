'use client';

import { useState, useEffect } from 'react';
import { isOfflineQueued } from '@/lib/api';
import Modal from '@/components/ui/Modal';
import { openMessage } from '@/components/messaging/MessageDialog';
import api from '@/lib/api';
import { useAppStore } from '@/store/store';
import en from '@/i18n/en';
import bn from '@/i18n/bn';
import toast from 'react-hot-toast';
import type { Invoice } from '@/types';
import { formatCurrency, localDate } from '@/lib/utils';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  invoice: Invoice | null;
  onSuccess: () => void;
}

export default function PaymentModal({ isOpen, onClose, invoice, onSuccess }: Props) {
  const { language, user } = useAppStore();
  const t = language === 'bn' ? bn : en;

  const [form, setForm] = useState({
    amount: '',
    payment_date: localDate(),
    payment_method: 'cash',
    transaction_id: '',
    received_by: user?.name || '',
    notes: '',
  });
  const [initialForm, setInitialForm] = useState<typeof form | null>(null);
  const [loading, setLoading] = useState(false);

  const isDirty = isOpen && initialForm !== null && JSON.stringify(form) !== JSON.stringify(initialForm);

  useEffect(() => {
    if (isOpen && invoice) {
      const remaining = invoice.final_amount - (invoice.paid_amount ?? 0);
      const next = {
        amount: remaining.toFixed(2),
        payment_date: localDate(),
        payment_method: 'cash',
        transaction_id: '',
        received_by: user?.name || '',
        notes: '',
      };
      setForm(next);
      setInitialForm(next);
    }
  }, [isOpen, invoice, user]);

  const remaining = invoice ? invoice.final_amount - (invoice.paid_amount ?? 0) : 0;
  const isPaidPartially = invoice ? (invoice.paid_amount ?? 0) > 0 : false;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invoice) return;
    if (parseFloat(form.amount) > remaining + 0.01) {
      toast.error(`Amount cannot exceed remaining balance ৳${remaining.toFixed(2)}`);
      return;
    }
    setLoading(true);
    try {
      await api.post(`/invoices/${invoice.id}/pay`, {
        amount: parseFloat(form.amount),
        payment_date: form.payment_date,
        payment_method: form.payment_method,
        transaction_id: form.transaction_id || null,
        received_by: form.received_by || null,
        notes: form.notes || null,
      });
      toast.success('Payment recorded!');
      const amount = parseFloat(form.amount);
      const paidTotal = (invoice.paid_amount ?? 0) + amount;
      // offer the customer a thank-you message straight away
      openMessage({ ...invoice, paid_amount: paidTotal, status: paidTotal >= invoice.final_amount - 0.01 ? 'paid' : invoice.status }, 'payment_confirm', amount);
      onSuccess();
      onClose();
    } catch (err: unknown) {
      if (isOfflineQueued(err)) {
        toast.success('Payment queued — will sync when back online');
        onClose();
        return;
      }
      const detail = (err as { response?: { data?: { detail?: string } } }).response?.data?.detail;
      toast.error(detail || 'Error recording payment');
    } finally {
      setLoading(false);
    }
  };

  if (!invoice) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t.billing.recordPayment} size="md" isDirty={isDirty}>
      {/* Invoice summary */}
      <div className="mb-4 p-3 bg-gray-50 dark:bg-gray-900 rounded-xl space-y-1 text-sm">
        <div className="flex justify-between">
          <span className="text-gray-500 font-semibold">Invoice</span>
          <span className="font-black text-brandRed">{invoice.invoice_number}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-500 font-semibold">Customer</span>
          <span className="font-bold">{invoice.customer?.name}</span>
        </div>
        {isPaidPartially ? (
          <>
            <div className="flex justify-between">
              <span className="text-gray-500 font-semibold">Total Due</span>
              <span className="font-bold text-gray-600 dark:text-gray-300">{formatCurrency(invoice.final_amount, language)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500 font-semibold">Already Paid</span>
              <span className="font-black text-blue-600">{formatCurrency(invoice.paid_amount ?? 0, language)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500 font-semibold">Remaining Due</span>
              <span className="font-black text-amber-600 text-base">{formatCurrency(remaining, language)}</span>
            </div>
          </>
        ) : (
          <div className="flex justify-between">
            <span className="text-gray-500 font-semibold">Due Amount</span>
            <span className="font-black text-emerald-600 text-base">
              {formatCurrency(invoice.final_amount, language)}
            </span>
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="form-label">{t.payments.amount} (৳) *</label>
            <input className="form-input" type="number" min="0" required value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })} />
          </div>
          <div>
            <label className="form-label">{t.payments.date} *</label>
            <input className="form-input" type="date" required value={form.payment_date}
              onChange={(e) => setForm({ ...form, payment_date: e.target.value })} />
          </div>
        </div>

        <div>
          <label className="form-label">{t.payments.method}</label>
          <div className="grid grid-cols-4 gap-2">
            {['cash', 'bkash', 'nagad', 'bank'].map((m) => (
              <button key={m} type="button"
                onClick={() => setForm({ ...form, payment_method: m })}
                className={`py-2 rounded-xl text-xs font-black border-2 transition-all ${
                  form.payment_method === m
                    ? 'border-brandRed bg-brandRed text-white'
                    : 'border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-300 hover:border-brandRed'
                }`}>
                {m === 'cash' ? 'Cash' : m === 'bkash' ? 'bKash' : m === 'nagad' ? 'Nagad' : 'Bank'}
              </button>
            ))}
          </div>
        </div>

        {form.payment_method !== 'cash' && (
          <div>
            <label className="form-label">{t.payments.transactionId}</label>
            <input className="form-input" placeholder="TXN-XXXXXXXX" value={form.transaction_id}
              onChange={(e) => setForm({ ...form, transaction_id: e.target.value })} />
          </div>
        )}

        <div>
          <label className="form-label">{t.payments.receivedBy}</label>
          <input className="form-input" value={form.received_by}
            onChange={(e) => setForm({ ...form, received_by: e.target.value })} />
        </div>

        <div className="flex gap-3 pt-1">
          <button type="button" onClick={onClose} className="flex-1 btn-secondary">{t.common.cancel}</button>
          <button type="submit" disabled={loading} className="flex-1 btn-primary">
            <i className="fa-solid fa-check mr-1.5" />
            {loading ? t.common.loading : t.common.confirm}
          </button>
        </div>
      </form>
    </Modal>
  );
}
