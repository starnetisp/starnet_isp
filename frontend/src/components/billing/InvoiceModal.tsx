'use client';

import { useState, useEffect } from 'react';
import Modal from '@/components/ui/Modal';
import api from '@/lib/api';
import { useAppStore } from '@/store/store';
import en from '@/i18n/en';
import bn from '@/i18n/bn';
import { isOfflineQueued } from '@/lib/api';
import { swalSuccess, swalError } from '@/lib/swal';
import type { Customer } from '@/types';
import { getCurrentMonthYear } from '@/lib/utils';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  preselectedCustomer?: Customer | null;
}

export default function InvoiceModal({ isOpen, onClose, onSuccess, preselectedCustomer }: Props) {
  const { language } = useAppStore();
  const t = language === 'bn' ? bn : en;

  const [customers, setCustomers] = useState<Customer[]>([]);
  const makeDefault = () => ({
    customer_id: preselectedCustomer?.id.toString() || '',
    amount: preselectedCustomer?.monthly_fee.toString() || '',
    discount: '0',
    month_year: getCurrentMonthYear(),
    issue_date: new Date().toISOString().slice(0, 10),
    due_date: '',
    notes: '',
  });
  const [form, setForm] = useState(makeDefault);
  const [initialForm, setInitialForm] = useState(makeDefault);
  const [loading, setLoading] = useState(false);

  const isDirty = isOpen && JSON.stringify(form) !== JSON.stringify(initialForm);

  useEffect(() => {
    if (!isOpen) return;
    api.get('/customers?status=active&limit=100').then((r) => setCustomers(r.data.items));
    // Reset dirty tracking on open
    const d = makeDefault();
    setForm(d);
    setInitialForm(d);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  useEffect(() => {
    if (preselectedCustomer) {
      setForm((f) => ({
        ...f,
        customer_id: preselectedCustomer.id.toString(),
        amount: preselectedCustomer.monthly_fee.toString(),
      }));
      setInitialForm((f) => ({
        ...f,
        customer_id: preselectedCustomer.id.toString(),
        amount: preselectedCustomer.monthly_fee.toString(),
      }));
    }
  }, [preselectedCustomer, isOpen]);

  // Auto-set due date to 10th of the selected month
  useEffect(() => {
    if (form.month_year) {
      setForm((f) => ({ ...f, due_date: `${form.month_year}-10` }));
    }
  }, [form.month_year]);

  // Auto-fill amount when customer changes
  const handleCustomerChange = (id: string) => {
    const c = customers.find((x) => x.id === parseInt(id));
    setForm((f) => ({ ...f, customer_id: id, amount: c ? c.monthly_fee.toString() : f.amount }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/invoices', {
        customer_id: parseInt(form.customer_id),
        amount: parseFloat(form.amount),
        discount: parseFloat(form.discount) || 0,
        month_year: form.month_year,
        issue_date: form.issue_date,
        due_date: form.due_date,
        notes: form.notes || null,
      });
      swalSuccess('Invoice created!');
      onSuccess();
      onClose();
    } catch (err: any) {
      if (isOfflineQueued(err)) {
        swalSuccess('অফলাইনে সেভ হয়েছে', 'নেটওয়ার্ক এলে স্বয়ংক্রিয়ভাবে sync হবে');
        onSuccess();
        onClose();
      } else {
        swalError('Error creating invoice', err.response?.data?.detail || 'Please try again');
      }
    } finally {
      setLoading(false);
    }
  };

  const amountVal = parseFloat(form.amount) || 0;
  const discountVal = parseFloat(form.discount) || 0;
  const discountError = discountVal > amountVal && amountVal > 0;
  const finalAmount = amountVal - discountVal;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t.billing.generate} size="md" isDirty={isDirty}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="form-label">{t.billing.customer} *</label>
          <select className="form-input" required value={form.customer_id}
            onChange={(e) => handleCustomerChange(e.target.value)}>
            <option value="">— Select Customer —</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>{c.customer_id} — {c.name}</option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="form-label">{t.billing.monthYear} *</label>
            <input className="form-input" type="month" required value={form.month_year}
              onChange={(e) => setForm({ ...form, month_year: e.target.value })} />
          </div>
          <div>
            <label className="form-label">{t.billing.dueDate} *</label>
            <input className="form-input" type="date" required value={form.due_date}
              onChange={(e) => setForm({ ...form, due_date: e.target.value })} />
          </div>
          <div>
            <label className="form-label">{t.billing.amount} (৳) *</label>
            <input className="form-input" type="number" min="0" required value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })} />
          </div>
          <div>
            <label className="form-label">{t.billing.discount} (৳)</label>
            <input
              className={`form-input ${discountError ? 'border-red-400 focus:ring-red-400' : ''}`}
              type="number" min="0"
              max={parseFloat(form.amount) || 0}
              value={form.discount}
              onChange={(e) => setForm({ ...form, discount: e.target.value })}
            />
            {discountError && (
              <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                <i className="fa-solid fa-triangle-exclamation text-[10px]" />
                Discount cannot exceed invoice amount ({form.amount})
              </p>
            )}
          </div>
        </div>

        <div className={`p-3 rounded-xl text-sm font-bold flex justify-between ${finalAmount < 0 ? 'bg-red-50 dark:bg-red-900/20' : 'bg-gray-50 dark:bg-gray-900'}`}>
          <span className="text-gray-500">{t.billing.finalAmount}</span>
          <span className={`text-base ${finalAmount < 0 ? 'text-red-600' : 'text-emerald-600'}`}>৳{finalAmount.toLocaleString('en-IN')}</span>
        </div>

        <div>
          <label className="form-label">{t.billing.notes}</label>
          <textarea className="form-input resize-none" rows={2} value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </div>

        <div className="flex gap-3 pt-1">
          <button type="button" onClick={onClose} className="flex-1 btn-secondary">{t.common.cancel}</button>
          <button type="submit" disabled={loading || discountError} className="flex-1 btn-primary">
            {loading ? t.common.loading : t.billing.generate}
          </button>
        </div>
      </form>
    </Modal>
  );
}
