'use client';

import { useState, useEffect } from 'react';
import Modal from '@/components/ui/Modal';
import api from '@/lib/api';
import type { Customer, Package } from '@/types';
import en from '@/i18n/en';
import bn from '@/i18n/bn';
import { useAppStore } from '@/store/store';
import { isOfflineQueued } from '@/lib/api';
import { swalSuccess, swalError } from '@/lib/swal';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  customer?: Customer | null;
  packages: Package[];
  onSuccess: () => void;
}

const emptyForm = {
  name: '', phone: '', email: '', address: '', area: '',
  package_id: '', connection_type: 'Fiber', monthly_fee: '',
  default_discount: '0',
  status: 'active', joined_date: '', notes: '',
};

export default function CustomerModal({ isOpen, onClose, customer, packages, onSuccess }: Props) {
  const { language } = useAppStore();
  const t = language === 'bn' ? bn : en;
  const [form, setForm] = useState(emptyForm);
  const [initialForm, setInitialForm] = useState(emptyForm);
  const [loading, setLoading] = useState(false);

  const isDirty = isOpen && JSON.stringify(form) !== JSON.stringify(initialForm);

  useEffect(() => {
    if (customer) {
      const f = {
        name: customer.name,
        phone: customer.phone,
        email: customer.email || '',
        address: customer.address,
        area: customer.area || '',
        package_id: customer.package_id?.toString() || '',
        connection_type: customer.connection_type,
        monthly_fee: customer.monthly_fee.toString(),
        default_discount: (customer.default_discount || 0).toString(),
        status: customer.status,
        joined_date: customer.joined_date || '',
        notes: customer.notes || '',
      };
      setForm(f);
      setInitialForm(f);
    } else {
      setForm(emptyForm);
      setInitialForm(emptyForm);
    }
  }, [customer, isOpen]);

  const handlePackageChange = (pkgId: string) => {
    const pkg = packages.find((p) => p.id === parseInt(pkgId));
    setForm((f) => ({
      ...f,
      package_id: pkgId,
      monthly_fee: pkg ? pkg.monthly_fee.toString() : f.monthly_fee,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = {
        ...form,
        package_id: form.package_id ? parseInt(form.package_id) : null,
        monthly_fee: parseFloat(form.monthly_fee) || 0,
        default_discount: parseFloat(form.default_discount) || 0,
        joined_date: form.joined_date || null,
        email: form.email || null,
        area: form.area || null,
        notes: form.notes || null,
      };

      if (customer) {
        await api.put(`/customers/${customer.id}`, payload);
        swalSuccess('Customer updated!');
      } else {
        await api.post('/customers', payload);
        swalSuccess('Customer created!');
      }
      onSuccess();
      onClose();
    } catch (err: any) {
      if (isOfflineQueued(err)) {
        swalSuccess('অফলাইনে সেভ হয়েছে', 'নেটওয়ার্ক এলে স্বয়ংক্রিয়ভাবে sync হবে');
        onSuccess();
        onClose();
      } else {
        swalError('Error saving customer', err.response?.data?.detail || 'Please try again');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={customer ? t.customers.edit : t.customers.add}
      size="xl"
      isDirty={isDirty}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="form-label">{t.customers.name} *</label>
            <input className="form-input" required value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label className="form-label">{t.customers.phone} *</label>
            <input className="form-input" required value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div>
            <label className="form-label">{t.customers.email}</label>
            <input className="form-input" type="email" value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div>
            <label className="form-label">{t.customers.area}</label>
            <input className="form-input" value={form.area}
              onChange={(e) => setForm({ ...form, area: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <label className="form-label">{t.customers.address} *</label>
            <textarea className="form-input resize-none" rows={2} required value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </div>
          <div>
            <label className="form-label">{t.customers.package}</label>
            <select className="form-input" value={form.package_id}
              onChange={(e) => handlePackageChange(e.target.value)}>
              <option value="">— Select Package —</option>
              {packages.map((p) => (
                <option key={p.id} value={p.id}>{p.name} ({p.speed})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="form-label">{t.customers.monthlyFee} *</label>
            <input className="form-input" type="number" min="0" required value={form.monthly_fee}
              onChange={(e) => setForm({ ...form, monthly_fee: e.target.value })} />
          </div>
          <div>
            <label className="form-label">Default Discount (৳)</label>
            <input className="form-input" type="number" min="0" value={form.default_discount}
              onChange={(e) => setForm({ ...form, default_discount: e.target.value })} />
          </div>
          {customer && (customer.credit_balance ?? 0) > 0 && (
            <div>
              <label className="form-label">Credit Balance (৳)</label>
              <div className="form-input bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 font-black cursor-default select-none">
                ৳{(customer.credit_balance ?? 0).toLocaleString('en-IN')}
              </div>
              <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-0.5 font-semibold">
                Credit will auto-apply on next invoice
              </p>
            </div>
          )}
          <div>
            <label className="form-label">{t.customers.connectionType}</label>
            <select className="form-input" value={form.connection_type}
              onChange={(e) => setForm({ ...form, connection_type: e.target.value })}>
              <option value="Fiber">Fiber</option>
              <option value="Cable">Cable</option>
              <option value="Wireless">Wireless</option>
            </select>
          </div>
          <div>
            <label className="form-label">{t.customers.status}</label>
            <select className="form-input" value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="active">{t.customers.active}</option>
              <option value="inactive">{t.customers.inactive}</option>
              <option value="suspended">{t.customers.suspended}</option>
            </select>
          </div>
          <div>
            <label className="form-label">{t.customers.joinedDate}</label>
            <input className="form-input" type="date" value={form.joined_date}
              onChange={(e) => setForm({ ...form, joined_date: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <label className="form-label">{t.customers.notes}</label>
            <textarea className="form-input resize-none" rows={2} value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
        </div>

        <div className="flex gap-3 pt-2">
          <button type="button" onClick={onClose}
            className="flex-1 btn-secondary">{t.common.cancel}</button>
          <button type="submit" disabled={loading}
            className="flex-1 btn-primary">
            {loading ? t.common.loading : t.common.save}
          </button>
        </div>
      </form>
    </Modal>
  );
}
