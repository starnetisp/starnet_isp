'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { swalConfirm, swalSuccess, swalError } from '@/lib/swal';
import api from '@/lib/api';
import Modal from '@/components/ui/Modal';
import { useAppStore } from '@/store/store';
import en from '@/i18n/en';
import bn from '@/i18n/bn';
import { formatCurrency, downloadCSV, downloadXLSX, downloadPDF, localDate } from '@/lib/utils';
import type { Package } from '@/types';
import Breadcrumb from '@/components/ui/Breadcrumb';

const emptyForm = { name: '', speed: '', monthly_fee: '', description: '', is_active: true };

export default function PackagesPage() {
  const { language } = useAppStore();
  const t = language === 'bn' ? bn : en;
  const qc = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Package | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(false);

  const { data: packages, isLoading } = useQuery<Package[]>({
    queryKey: ['packages'],
    queryFn: async () => (await api.get('/packages')).data,
  });

  const openAdd = () => { setEditing(null); setForm(emptyForm); setModalOpen(true); };
  const openEdit = (p: Package) => {
    setEditing(p);
    setForm({ name: p.name, speed: p.speed, monthly_fee: p.monthly_fee.toString(), description: p.description || '', is_active: p.is_active });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = { ...form, monthly_fee: parseFloat(form.monthly_fee) || 0, description: form.description || null };
      if (editing) {
        await api.put(`/packages/${editing.id}`, payload);
        swalSuccess('Package updated!');
      } else {
        await api.post('/packages', payload);
        swalSuccess('Package created!');
      }
      qc.invalidateQueries({ queryKey: ['packages'] });
      setModalOpen(false);
    } catch (err: any) {
      swalError(err.response?.data?.detail || 'Error');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (p: Package) => {
    const r = await swalConfirm({
      title: 'Deactivate Package?',
      text: p.name,
      confirmText: 'Deactivate',
    });
    if (!r.isConfirmed) return;
    await api.delete(`/packages/${p.id}`);
    qc.invalidateQueries({ queryKey: ['packages'] });
    swalSuccess('Package deactivated');
  };

  const speeds = ['5 Mbps', '10 Mbps', '20 Mbps', '30 Mbps', '50 Mbps', '100 Mbps', '200 Mbps'];

  return (
    <div className="space-y-5 fade-in">
      <Breadcrumb items={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Packages' }]} />
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-gray-900 dark:text-white">Packages</h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            <i className="fa-solid fa-circle-dot text-[8px] mr-1 text-brandRed" />
            {packages?.length ?? 0} packages
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => {
            const headers = ['Name', 'Speed', 'Monthly Fee', 'Description', 'Active'];
            const rows = (packages ?? []).map(p => [p.name, p.speed, String(p.monthly_fee), p.description || '', p.is_active ? 'Yes' : 'No']);
            downloadCSV(`packages-${localDate()}.csv`, [headers, ...rows]);
          }} className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors whitespace-nowrap"
            title="Export CSV">
            <i className="fa-solid fa-file-csv" /> CSV
          </button>
          <button onClick={() => {
            const headers = ['Name', 'Speed', 'Monthly Fee', 'Description', 'Active'];
            const rows = (packages ?? []).map(p => [p.name, p.speed, p.monthly_fee, p.description || '', p.is_active ? 'Yes' : 'No']);
            downloadXLSX(`packages-${localDate()}`, headers, rows, 'Packages');
          }} className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors whitespace-nowrap"
            title="Export Excel">
            <i className="fa-solid fa-file-excel" /> Excel
          </button>
          <button onClick={() => {
            const headers = ['Name', 'Speed', 'Monthly Fee', 'Description', 'Active'];
            const rows = (packages ?? []).map(p => [p.name, p.speed, p.monthly_fee, p.description || '', p.is_active ? 'Yes' : 'No']);
            downloadPDF(`packages-${localDate()}`, headers, rows, 'Packages');
          }} className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/50 transition-colors whitespace-nowrap"
            title="Export Excel">
            <i className="fa-solid fa-file-pdf" /> PDF
          </button>
          <button onClick={openAdd} className="btn-primary flex items-center gap-2">
            <i className="fa-solid fa-plus" />{t.packages.add}
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-10">
          <i className="fa-solid fa-spinner fa-spin text-brandRed text-2xl" />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {packages?.length === 0 && (
            <div className="glass-card empty-state col-span-full">
              <i className="fa-solid fa-wifi empty-icon" />
              <p className="empty-text">
                {language === 'bn' ? 'এখনো কোনো প্যাকেজ নেই। প্রথমে একটি প্যাকেজ বানান, তারপর গ্রাহক যোগ করুন।' : 'No packages yet. Create a package first, then add customers.'}
              </p>
              <button type="button" onClick={openAdd} className="btn-primary mt-2 flex items-center gap-2">
                <i className="fa-solid fa-plus" />{t.packages.add}
              </button>
            </div>
          )}
          {(packages ?? []).map((pkg) => (
            <div key={pkg.id} className="glass-card p-5 fade-in">
              <div className="flex items-start justify-between mb-3">
                <div className="w-10 h-10 rounded-xl bg-brandRed/10 flex items-center justify-center">
                  <i className="fa-solid fa-wifi text-brandRed" />
                </div>
                <div className="flex gap-1.5">
                  <button onClick={() => openEdit(pkg)} className="btn-icon-blue">
                    <i className="fa-solid fa-pen text-xs" />
                  </button>
                  <button onClick={() => handleDelete(pkg)} className="btn-icon-red">
                    <i className="fa-solid fa-trash text-xs" />
                  </button>
                </div>
              </div>
              <h3 className="font-black text-gray-800 dark:text-white">{pkg.name}</h3>
              <p className="text-2xl font-black text-brandRed mt-1">{pkg.speed}</p>
              <p className="text-lg font-black text-emerald-600 mt-1">
                {formatCurrency(pkg.monthly_fee, language)}<span className="text-xs font-normal text-gray-400">{language === 'bn' ? '/মাস' : '/mo'}</span>
              </p>
              {pkg.description && <p className="text-xs text-gray-500 mt-2">{pkg.description}</p>}
            </div>
          ))}
        </div>
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)}
        title={editing ? t.packages.edit : t.packages.add} size="md">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="form-label">{t.packages.name} *</label>
            <input className="form-input" required value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="form-label">{t.packages.speed} *</label>
              <select className="form-input" required value={form.speed}
                onChange={(e) => setForm({ ...form, speed: e.target.value })}>
                <option value="">Select speed</option>
                {speeds.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="form-label">{t.packages.monthlyFee} *</label>
              <input className="form-input" type="number" min="0" required value={form.monthly_fee}
                onChange={(e) => setForm({ ...form, monthly_fee: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="form-label">{t.packages.description}</label>
            <textarea className="form-input resize-none" rows={2} value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={() => setModalOpen(false)} className="flex-1 btn-secondary">{t.common.cancel}</button>
            <button type="submit" disabled={loading} className="flex-1 btn-primary">
              {loading ? t.common.loading : t.common.save}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
