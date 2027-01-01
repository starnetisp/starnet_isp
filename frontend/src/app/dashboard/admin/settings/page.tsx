'use client';

import { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Swal from 'sweetalert2';
import { swalConfirm, swalSuccess, swalError, swalTheme } from '@/lib/swal';
import api from '@/lib/api';
import { useAppStore } from '@/store/store';
import en from '@/i18n/en';
import bn from '@/i18n/bn';
import { formatDate } from '@/lib/utils';
import Breadcrumb from '@/components/ui/Breadcrumb';
import type { SMSTemplate } from '@/types';

interface ISPSettings {
  company_name: string;
  company_tagline: string;
  company_address: string;
  company_phone: string;
  company_email: string;
  company_website: string;
  company_logo?: string;
  tax_id: string;
  trade_license: string;
  invoice_prefix: string;
  invoice_due_days: number;
  late_fee_pct: number;
  currency: string;
  currency_symbol: string;
  timezone: string;
  date_format: string;
  fiscal_year_start: string;
  sms_enabled: boolean;
  sms_api_key: string;
  sms_sender_id: string;
  sms_provider: string;
  sms_api_url: string;
}

// API returns null for unset fields; inputs need the defaults instead
const withoutNulls = (data: object) =>
  Object.fromEntries(Object.entries(data).filter(([, v]) => v !== null));

const empty = (): ISPSettings => ({
  company_name: 'StarNet',
  company_tagline: 'a higher speed internet',
  company_address: '',
  company_phone: '',
  company_email: '',
  company_website: '',
  company_logo: '',
  tax_id: '',
  trade_license: '',
  invoice_prefix: 'INV',
  invoice_due_days: 7,
  late_fee_pct: 0,
  currency: 'BDT',
  currency_symbol: '৳',
  timezone: 'Asia/Dhaka',
  date_format: 'DD/MM/YYYY',
  fiscal_year_start: '01-01',
  sms_enabled: false,
  sms_api_key: '',
  sms_sender_id: '',
  sms_provider: '',
  sms_api_url: '',
});

type Tab = 'company' | 'billing' | 'system' | 'notifications' | 'backup';

interface RestoreStats {
  packages_restored: number; customers_restored: number; partners_restored: number;
  fund_accounts_restored: number; incomes_restored: number; expenses_restored: number;
  skipped: number; errors: string[];
}
interface RestoreResult {
  success: boolean; total_restored: number; stats: RestoreStats;
  source_backup: { exported_at: string; exported_by: string }; note: string;
}
interface BackupPreview {
  meta: { app: string; version: string; exported_at: string; exported_by: string };
  customers: unknown[]; packages: unknown[]; invoices: unknown[]; payments: unknown[];
  partners: unknown[]; incomes: unknown[]; expenses: unknown[];
  fund_accounts: unknown[]; roles: unknown[]; permissions: unknown[]; activity_logs: unknown[];
}

function SectionHeader({ icon, title }: { icon: string; title: string }) {
  return (
    <div className="flex items-center gap-2 mb-4 pb-2 border-b border-gray-100 dark:border-gray-700">
      <span className="w-7 h-7 rounded-lg bg-brandRed/10 flex items-center justify-center">
        <i className={`fa-solid ${icon} text-brandRed text-xs`} />
      </span>
      <h3 className="text-sm font-black text-gray-800 dark:text-gray-200">{title}</h3>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="form-label">{label}</label>
      {children}
    </div>
  );
}

export default function SettingsPage() {
  const { language, user } = useAppStore();
  const t = language === 'bn' ? bn : en;
  const qc = useQueryClient();
  const [form, setForm] = useState<ISPSettings>(empty());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>('company');
  const [showSmsKey, setShowSmsKey] = useState(false);

  // SMS Templates state
  const [templateForm, setTemplateForm] = useState<{ id?: number; name: string; sms_type: string; message_en: string; message_bn: string; is_active: boolean } | null>(null);
  const [savingTemplate, setSavingTemplate] = useState(false);

  const { data: templates, refetch: refetchTemplates } = useQuery<SMSTemplate[]>({
    queryKey: ['sms-templates'],
    queryFn: async () => (await api.get('/notifications/sms/templates')).data,
    enabled: activeTab === 'notifications',
  });

  const SMS_TYPE_OPTIONS = [
    { value: 'bill_notice',     label: 'Bill Notice' },
    { value: 'due_reminder',    label: 'Due Reminder' },
    { value: 'payment_confirm', label: 'Payment Confirmation' },
    { value: 'manual',          label: 'Manual' },
    { value: 'bulk',            label: 'Bulk' },
  ];

  const TEMPLATE_VARIABLES = '{name}  {invoice_number}  {amount}  {paid_amount}  {due_date}  {company_name}';

  const handleSaveTemplate = async () => {
    if (!templateForm || !templateForm.name.trim() || !templateForm.message_en.trim()) return;
    setSavingTemplate(true);
    try {
      if (templateForm.id) {
        await api.put(`/notifications/sms/templates/${templateForm.id}`, templateForm);
      } else {
        await api.post('/notifications/sms/templates', templateForm);
      }
      swalSuccess(templateForm.id ? 'Template updated' : 'Template created');
      setTemplateForm(null);
      refetchTemplates();
    } catch (err: any) {
      swalError(err.response?.data?.detail || 'Failed to save template');
    } finally {
      setSavingTemplate(false);
    }
  };

  const handleDeleteTemplate = async (id: number) => {
    const result = await swalConfirm({ title: 'Delete template?', text: 'This cannot be undone.', icon: 'warning' });
    if (!result.isConfirmed) return;
    try {
      await api.delete(`/notifications/sms/templates/${id}`);
      swalSuccess('Template deleted');
      refetchTemplates();
    } catch (err: any) {
      swalError(err.response?.data?.detail || 'Failed to delete template');
    }
  };

  // Logo upload state
  const logoInputRef = useRef<HTMLInputElement>(null);
  const [logoError, setLogoError] = useState<string | null>(null);

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setLogoError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    const allowed = ['image/jpeg', 'image/png', 'image/svg+xml', 'image/webp'];
    if (!allowed.includes(file.type)) {
      setLogoError('Only JPG, PNG, SVG or WebP images are supported.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setLogoError('Image must be smaller than 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (evt) => {
      const base64 = evt.target?.result as string;
      set('company_logo', base64);
    };
    reader.readAsDataURL(file);
  };

  // Backup state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<BackupPreview | null>(null);
  const [restoreResult, setRestoreResult] = useState<RestoreResult | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const isSuperAdmin = user?.role === 'super_admin';

  const { data: backupLogs, isLoading: loadingBackupLogs } = useQuery({
    queryKey: ['backup-logs'],
    queryFn: async () => (await api.get('/backup/logs?limit=50')).data,
    enabled: activeTab === 'backup',
  });

  const backupMutation = useMutation({
    mutationFn: async () => {
      const res = await api.get('/backup/export', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `starnet-backup-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.json`;
      a.click();
      window.URL.revokeObjectURL(url);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['backup-logs'] }); swalSuccess('Backup Complete', 'Database exported successfully.'); },
    onError: (e: any) => swalError(e.response?.data?.detail || 'Backup failed'),
  });

  const restoreMutation = useMutation({
    mutationFn: async (payload: BackupPreview) => (await api.post('/backup/restore', payload)).data as RestoreResult,
    onSuccess: (data) => { setPreview(null); setRestoreResult(data); qc.invalidateQueries({ queryKey: ['backup-logs'] }); },
    onError: (e: any) => swalError('Restore Failed', e.response?.data?.detail || 'An error occurred.'),
  });

  const handleBackup = async () => {
    const result = await swalConfirm({ title: 'Create Backup?', text: 'This will export all data as a JSON file.', icon: 'question', confirmText: 'Export Backup' });
    if (result.isConfirmed) backupMutation.mutate();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError(null); setPreview(null); setRestoreResult(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.endsWith('.json')) { setFileError('Please select a valid .json backup file.'); return; }
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const parsed = JSON.parse(evt.target?.result as string) as BackupPreview;
        if (parsed?.meta?.app !== 'StarNet Business OS') { setFileError('Invalid backup file — not a StarNet Business OS backup.'); return; }
        setPreview(parsed);
      } catch { setFileError('Failed to parse JSON. Please select a valid backup file.'); }
    };
    reader.readAsText(file);
  };

  const handleRestore = async () => {
    if (!preview) return;
    const result = await Swal.fire({
      ...swalTheme(),
      title: 'Confirm Restore',
      html: `<p class="text-sm mb-3">This will import missing records from the backup file.</p>
             <p class="text-xs text-amber-600 font-semibold mb-3">Existing records will <strong>NOT</strong> be overwritten.</p>
             <p class="text-sm font-bold mb-2">Type <code class="bg-gray-100 dark:bg-gray-700 px-1 rounded">RESTORE</code> to confirm:</p>
             <input id="restore-confirm-input" class="swal2-input" placeholder="Type RESTORE" style="text-transform:uppercase" />`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#E31837',
      cancelButtonColor: '#6B7280',
      confirmButtonText: 'Restore',
      cancelButtonText: 'Cancel',
      preConfirm: () => {
        const val = (document.getElementById('restore-confirm-input') as HTMLInputElement)?.value?.trim().toUpperCase();
        if (val !== 'RESTORE') {
          Swal.showValidationMessage('You must type RESTORE to confirm');
          return false;
        }
        return true;
      },
    });
    if (result.isConfirmed) restoreMutation.mutate(preview);
  };

  const clearRestore = () => {
    setPreview(null); setRestoreResult(null); setFileError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  useEffect(() => {
    api.get('/settings')
      .then(({ data }) => setForm({ ...empty(), ...withoutNulls(data) }))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const set = (field: keyof ISPSettings, value: string | number | boolean) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const handleSave = async () => {
    setSaving(true);
    try {
      const { data } = await api.put('/settings', form);
      setForm({ ...empty(), ...withoutNulls(data) });
      swalSuccess(t.settings.saved);
    } catch (err: any) {
      swalError(err.response?.data?.detail || 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const TABS: { key: Tab; icon: string; label: string }[] = [
    { key: 'company',       icon: 'fa-building',      label: t.settings.companyInfo },
    { key: 'billing',       icon: 'fa-file-invoice',  label: t.settings.billingConfig },
    { key: 'system',        icon: 'fa-gear',          label: t.settings.system },
    { key: 'notifications', icon: 'fa-bell',          label: t.settings.notifications },
    { key: 'backup',        icon: 'fa-database',      label: 'Backup & Recovery' },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <i className="fa-solid fa-spinner fa-spin text-brandRed text-3xl" />
      </div>
    );
  }

  return (
    <div className="space-y-5 fade-in">
      <Breadcrumb items={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Admin' }, { label: 'Settings' }]} />
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-black text-brandDark dark:text-white">{t.settings.title}</h2>
          <p className="text-xs text-gray-500 mt-0.5">Configure your ISP system preferences</p>
        </div>
        <button onClick={handleSave} disabled={saving} className="btn-primary">
          {saving
            ? <><i className="fa-solid fa-spinner fa-spin mr-1.5" />Saving...</>
            : <><i className="fa-solid fa-floppy-disk mr-1.5" />{t.common.save}</>}
        </button>
      </div>

      {/* Tabs */}
      <div className="tab-bar">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`tab-btn ${activeTab === tab.key ? 'tab-btn-active' : 'tab-btn-inactive'}`}
          >
            <i className={`fa-solid ${tab.icon}`} />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Company Info */}
      {activeTab === 'company' && (
        <div className="glass-card p-6">
          <SectionHeader icon="fa-building" title={t.settings.companyInfo} />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label={t.settings.companyName}>
              <input className="form-input" value={form.company_name}
                onChange={(e) => set('company_name', e.target.value)} />
            </Field>
            <Field label={t.settings.companyTagline}>
              <input className="form-input" value={form.company_tagline}
                onChange={(e) => set('company_tagline', e.target.value)} />
            </Field>
            <Field label={t.settings.companyPhone}>
              <input className="form-input" value={form.company_phone}
                onChange={(e) => set('company_phone', e.target.value)} />
            </Field>
            <Field label={t.settings.companyEmail}>
              <input className="form-input" type="email" value={form.company_email}
                onChange={(e) => set('company_email', e.target.value)} />
            </Field>
            <Field label={t.settings.companyWebsite}>
              <input className="form-input" value={form.company_website}
                onChange={(e) => set('company_website', e.target.value)} />
            </Field>
            <Field label={t.settings.taxId}>
              <input className="form-input" value={form.tax_id}
                onChange={(e) => set('tax_id', e.target.value)} />
            </Field>
            <Field label={t.settings.tradeLicense}>
              <input className="form-input" value={form.trade_license}
                onChange={(e) => set('trade_license', e.target.value)} />
            </Field>
            <div className="md:col-span-2">
              <Field label={t.settings.companyAddress}>
                <textarea className="form-input resize-none" rows={3} value={form.company_address}
                  onChange={(e) => set('company_address', e.target.value)} />
              </Field>
            </div>
            <div className="md:col-span-2">
              <label className="form-label">Company Logo</label>
              <div className="flex items-start gap-4">
                {form.company_logo ? (
                  <div className="relative w-20 h-20 rounded-xl border-2 border-gray-200 dark:border-gray-600 overflow-hidden bg-white dark:bg-gray-800 shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={form.company_logo} alt="Company logo preview" className="w-full h-full object-contain p-1" />
                    <button
                      type="button"
                      onClick={() => { set('company_logo', ''); if (logoInputRef.current) logoInputRef.current.value = ''; }}
                      aria-label="Remove logo"
                      className="absolute top-0.5 right-0.5 w-5 h-5 rounded bg-red-500 text-white flex items-center justify-center text-[10px] hover:bg-red-600"
                    >
                      <i className="fa-solid fa-xmark" />
                    </button>
                  </div>
                ) : (
                  <div className="w-20 h-20 rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-600 flex flex-col items-center justify-center text-gray-400 shrink-0">
                    <i className="fa-solid fa-image text-2xl mb-1" />
                    <span className="text-[9px]">No logo</span>
                  </div>
                )}
                <div className="flex-1">
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/svg+xml,image/webp"
                    onChange={handleLogoChange}
                    aria-label="Upload company logo"
                    className="block w-full text-xs text-gray-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-brandRed file:text-white hover:file:bg-red-700 cursor-pointer"
                  />
                  <p className="text-[10px] text-gray-400 mt-1.5">JPG, PNG, SVG or WebP · Max 2 MB</p>
                  {logoError && (
                    <p className="text-[10px] text-red-500 mt-1 flex items-center gap-1">
                      <i className="fa-solid fa-circle-exclamation" /> {logoError}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Billing Config */}
      {activeTab === 'billing' && (
        <div className="glass-card p-6">
          <SectionHeader icon="fa-file-invoice" title={t.settings.billingConfig} />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label={t.settings.invoicePrefix}>
              <div className="flex items-center gap-2">
                <input className="form-input max-w-[120px] font-mono uppercase" value={form.invoice_prefix}
                  onChange={(e) => set('invoice_prefix', e.target.value.toUpperCase())} maxLength={10} />
                <span className="text-xs text-gray-400 font-mono">
                  → {form.invoice_prefix || 'INV'}-{new Date().getFullYear()}-0001
                </span>
              </div>
            </Field>
            <Field label={t.settings.invoiceDueDays}>
              <input className="form-input" type="number" min={1} max={90}
                value={form.invoice_due_days}
                onChange={(e) => set('invoice_due_days', parseInt(e.target.value) || 7)} />
            </Field>
            <Field label={t.settings.lateFee}>
              <div className="relative">
                <input className="form-input pr-8" type="number" min={0} max={100} step={0.5}
                  value={form.late_fee_pct}
                  onChange={(e) => set('late_fee_pct', parseFloat(e.target.value) || 0)} />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">%</span>
              </div>
            </Field>
            <Field label={t.settings.currency}>
              <input className="form-input" value={form.currency}
                onChange={(e) => set('currency', e.target.value.toUpperCase())} maxLength={10} />
            </Field>
            <Field label={t.settings.currencySymbol}>
              <input className="form-input" value={form.currency_symbol}
                onChange={(e) => set('currency_symbol', e.target.value)} maxLength={5} />
            </Field>
          </div>
        </div>
      )}

      {/* System */}
      {activeTab === 'system' && (
        <div className="glass-card p-6">
          <SectionHeader icon="fa-gear" title={t.settings.system} />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label={t.settings.timezone}>
              <select className="form-input" value={form.timezone}
                onChange={(e) => set('timezone', e.target.value)}>
                <option value="Asia/Dhaka">Asia/Dhaka (UTC+6)</option>
                <option value="Asia/Kolkata">Asia/Kolkata (UTC+5:30)</option>
                <option value="UTC">UTC</option>
                <option value="Asia/Dubai">Asia/Dubai (UTC+4)</option>
                <option value="Asia/Singapore">Asia/Singapore (UTC+8)</option>
                <option value="Europe/London">Europe/London (UTC+0)</option>
                <option value="America/New_York">America/New_York (UTC-5)</option>
              </select>
            </Field>
            <Field label={t.settings.dateFormat}>
              <select className="form-input" value={form.date_format}
                onChange={(e) => set('date_format', e.target.value)}>
                <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                <option value="DD-MM-YYYY">DD-MM-YYYY</option>
              </select>
            </Field>
            <Field label={t.settings.fiscalYearStart}>
              <input className="form-input font-mono" placeholder="01-01"
                value={form.fiscal_year_start}
                onChange={(e) => set('fiscal_year_start', e.target.value)}
                maxLength={5} />
            </Field>
          </div>
        </div>
      )}

      {/* Notifications */}
      {activeTab === 'notifications' && (
        <div className="glass-card p-6">
          <SectionHeader icon="fa-bell" title={t.settings.notifications} />
          <div className="space-y-4">
            <label className="flex items-center gap-3 cursor-pointer">
              <div className="relative">
                <input type="checkbox" className="sr-only peer" checked={form.sms_enabled}
                  onChange={(e) => set('sms_enabled', e.target.checked)} />
                <div className="w-10 h-6 bg-gray-200 dark:bg-gray-700 rounded-full peer
                  peer-checked:bg-brandRed transition-colors" />
                <div className="absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full
                  shadow transition-transform peer-checked:translate-x-4" />
              </div>
              <span className="text-sm font-semibold text-gray-700 dark:text-gray-200">
                {t.settings.smsEnabled}
              </span>
            </label>

            {form.sms_enabled && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 pl-2 border-l-2 border-brandRed/20">
                <Field label={t.settings.smsProvider}>
                  <input className="form-input" placeholder="e.g. muthofun, greenweb"
                    value={form.sms_provider}
                    onChange={(e) => set('sms_provider', e.target.value)} />
                </Field>
                <Field label={t.settings.smsSenderId}>
                  <input className="form-input" value={form.sms_sender_id}
                    onChange={(e) => set('sms_sender_id', e.target.value)} />
                </Field>
                <Field label={t.settings.smsApiKey}>
                  <div className="relative">
                    <input className="form-input font-mono text-xs pr-10"
                      type={showSmsKey ? 'text' : 'password'}
                      value={form.sms_api_key}
                      onChange={(e) => set('sms_api_key', e.target.value)}
                      autoComplete="new-password"
                    />
                    <button type="button" onClick={() => setShowSmsKey(v => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                      aria-label={showSmsKey ? 'Hide API key' : 'Show API key'}>
                      <i className={`fa-solid ${showSmsKey ? 'fa-eye-slash' : 'fa-eye'} text-xs`} />
                    </button>
                  </div>
                </Field>
                <Field label={t.settings.smsApiUrl}>
                  <input className="form-input font-mono text-xs"
                    placeholder="https://api.provider.com/sms/send"
                    value={form.sms_api_url}
                    onChange={(e) => set('sms_api_url', e.target.value)} />
                </Field>
              </div>
            )}

            {/* ── SMS Templates ────────────────────────────────────────── */}
            <div className="mt-6 pt-5 border-t border-gray-100 dark:border-gray-700">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-blue-500/10 flex items-center justify-center">
                    <i className="fa-solid fa-file-lines text-blue-500 text-xs" />
                  </span>
                  <div>
                    <h3 className="text-sm font-black text-gray-800 dark:text-gray-200">SMS Templates</h3>
                    <p className="text-[10px] text-gray-400">Customize messages for each notification type. Use variables: <code className="bg-gray-100 dark:bg-gray-700 px-1 rounded text-[10px]">{TEMPLATE_VARIABLES}</code></p>
                  </div>
                </div>
                {!templateForm && (
                  <button
                    onClick={() => setTemplateForm({ name: '', sms_type: 'bill_notice', message_en: '', message_bn: '', is_active: true })}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors"
                  >
                    <i className="fa-solid fa-plus" />
                    Add Template
                  </button>
                )}
              </div>

              {/* Template editor form */}
              {templateForm && (
                <div className="mb-4 p-4 rounded-xl bg-blue-50 dark:bg-blue-900/10 border border-blue-200 dark:border-blue-800 space-y-3">
                  <h4 className="text-xs font-black text-blue-700 dark:text-blue-400">
                    {templateForm.id ? 'Edit Template' : 'New Template'}
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="form-label">Template Name</label>
                      <input className="form-input" placeholder="e.g. Bill Notice"
                        value={templateForm.name}
                        onChange={(e) => setTemplateForm((f) => f ? { ...f, name: e.target.value } : f)} />
                    </div>
                    <div>
                      <label className="form-label">SMS Type</label>
                      <select className="form-input" value={templateForm.sms_type}
                        onChange={(e) => setTemplateForm((f) => f ? { ...f, sms_type: e.target.value } : f)}>
                        {SMS_TYPE_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>{o.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="form-label">English Message <span className="text-red-500">*</span></label>
                    <textarea className="form-input resize-none text-sm" rows={3}
                      placeholder="Dear {name}, your invoice {invoice_number}…"
                      value={templateForm.message_en}
                      onChange={(e) => setTemplateForm((f) => f ? { ...f, message_en: e.target.value } : f)} />
                    <p className="text-[10px] text-gray-400 mt-0.5">{templateForm.message_en.length} chars</p>
                  </div>
                  <div>
                    <label className="form-label">বাংলা Message <span className="text-gray-400 font-normal">(optional)</span></label>
                    <textarea className="form-input resize-none text-sm" rows={3}
                      placeholder="প্রিয় {name}, আপনার ইনভয়েস {invoice_number}…"
                      value={templateForm.message_bn}
                      onChange={(e) => setTemplateForm((f) => f ? { ...f, message_bn: e.target.value } : f)} />
                    <p className="text-[10px] text-gray-400 mt-0.5">{templateForm.message_bn.length} chars</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <div className="relative">
                        <input type="checkbox" className="sr-only peer" checked={templateForm.is_active}
                          onChange={(e) => setTemplateForm((f) => f ? { ...f, is_active: e.target.checked } : f)} />
                        <div className="w-8 h-5 bg-gray-200 dark:bg-gray-700 rounded-full peer peer-checked:bg-brandRed transition-colors" />
                        <div className="absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform peer-checked:translate-x-3" />
                      </div>
                      <span className="text-xs font-semibold text-gray-600 dark:text-gray-300">Active</span>
                    </label>
                    <div className="flex gap-2 ml-auto">
                      <button onClick={() => setTemplateForm(null)} className="btn-secondary text-xs px-3 py-2">Cancel</button>
                      <button
                        onClick={handleSaveTemplate}
                        disabled={savingTemplate || !templateForm.name.trim() || !templateForm.message_en.trim()}
                        className="btn-primary text-xs px-3 py-2 disabled:opacity-50">
                        {savingTemplate ? <><i className="fa-solid fa-spinner fa-spin mr-1" />Saving…</> : <><i className="fa-solid fa-floppy-disk mr-1" />Save</>}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Template list */}
              {(templates ?? []).length === 0 && !templateForm ? (
                <div className="text-center py-8 text-gray-400 border border-dashed border-gray-200 dark:border-gray-700 rounded-xl">
                  <i className="fa-solid fa-file-lines text-2xl mb-2 block" />
                  <p className="text-sm font-semibold">No templates yet</p>
                  <p className="text-xs mt-1">Default templates are seeded on first server startup</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {(templates ?? []).map((tmpl) => (
                    <div key={tmpl.id} className="flex items-start gap-3 p-3 rounded-xl border border-gray-100 dark:border-gray-700 bg-white dark:bg-slate-800/50 hover:border-gray-200 dark:hover:border-gray-600 transition-colors">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-sm font-bold text-gray-800 dark:text-gray-200">{tmpl.name}</span>
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300">
                            {SMS_TYPE_OPTIONS.find((o) => o.value === tmpl.sms_type)?.label ?? tmpl.sms_type}
                          </span>
                          {!tmpl.is_active && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-400">
                              Inactive
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{tmpl.message_en}</p>
                        {tmpl.message_bn && (
                          <p className="text-xs text-gray-400 dark:text-gray-500 truncate mt-0.5">{tmpl.message_bn}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => setTemplateForm({ id: tmpl.id, name: tmpl.name, sms_type: tmpl.sms_type, message_en: tmpl.message_en, message_bn: tmpl.message_bn ?? '', is_active: tmpl.is_active })}
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/30 transition-colors"
                          aria-label="Edit template"
                        >
                          <i className="fa-solid fa-pen text-xs" />
                        </button>
                        <button
                          onClick={() => handleDeleteTemplate(tmpl.id)}
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                          aria-label="Delete template"
                        >
                          <i className="fa-solid fa-trash text-xs" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Backup & Recovery */}
      {activeTab === 'backup' && (
        <div className="space-y-4">
          <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700 flex items-start gap-2.5">
            <i className="fa-solid fa-circle-info text-blue-500 mt-0.5 shrink-0" />
            <div className="text-xs text-blue-700 dark:text-blue-300">
              <strong>How it works:</strong> Export Backup saves all your data as a JSON file. You can use it to restore missing records on another device or after a reset — existing data is never overwritten during restore.
            </div>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex-1">
              <p className="text-xs text-gray-500 dark:text-gray-400">Export your data for safekeeping and disaster recovery</p>
            </div>
            <button onClick={handleBackup} disabled={backupMutation.isPending} className="btn-primary flex items-center gap-2 shrink-0">
              {backupMutation.isPending ? <><i className="fa-solid fa-spinner fa-spin" /> Exporting...</> : <><i className="fa-solid fa-download" /> Export Backup</>}
            </button>
          </div>

          {isSuperAdmin && (
            <div className="glass-card p-5 border border-blue-200 dark:border-blue-800/50">
              <div className="flex items-center gap-2 mb-4">
                <i className="fa-solid fa-upload text-blue-500" />
                <h3 className="card-title">Restore from Backup</h3>
                <span className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full bg-brandRed/10 text-brandRed">Super Admin Only</span>
              </div>
              {!preview && !restoreResult && (
                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-2">Select a StarNet backup JSON file:</label>
                  <input ref={fileInputRef} type="file" accept=".json,application/json" onChange={handleFileChange}
                    className="block w-full text-sm text-gray-600 dark:text-gray-300 file:mr-3 file:py-1.5 file:px-3 file:rounded file:border-0 file:text-xs file:font-bold file:bg-brandRed file:text-white hover:file:bg-red-700 cursor-pointer" />
                  {fileError && <p className="mt-2 text-xs text-red-600 flex items-center gap-1"><i className="fa-solid fa-circle-exclamation" /> {fileError}</p>}
                </div>
              )}
              {preview && !restoreResult && (
                <div className="space-y-4">
                  <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <i className="fa-solid fa-circle-check text-emerald-500" />
                      <span className="text-sm font-bold text-gray-700 dark:text-gray-200">Backup validated — {preview.meta.exported_by} · {preview.meta.exported_at?.slice(0, 10)}</span>
                    </div>
                    <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                      {[
                        { label: 'Customers', count: preview.customers?.length ?? 0 },
                        { label: 'Packages', count: preview.packages?.length ?? 0 },
                        { label: 'Partners', count: preview.partners?.length ?? 0 },
                        { label: 'Fund Accts', count: preview.fund_accounts?.length ?? 0 },
                        { label: 'Incomes', count: preview.incomes?.length ?? 0 },
                        { label: 'Expenses', count: preview.expenses?.length ?? 0 },
                      ].map(item => (
                        <div key={item.label} className="text-center bg-white dark:bg-gray-800 rounded p-2">
                          <div className="font-black text-sm text-emerald-600">{item.count}</div>
                          <div className="text-[10px] text-gray-500">{item.label}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={handleRestore} disabled={restoreMutation.isPending} className="btn-primary flex items-center gap-2">
                      {restoreMutation.isPending ? <><i className="fa-solid fa-spinner fa-spin" /> Restoring...</> : <><i className="fa-solid fa-rotate-left" /> Restore Now</>}
                    </button>
                    <button onClick={clearRestore} className="btn-secondary">Cancel</button>
                  </div>
                </div>
              )}
              {restoreResult && (
                <div className="space-y-4">
                  <div className={`rounded-lg p-4 border ${restoreResult.success ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-700' : 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-700'}`}>
                    <div className="flex items-center gap-2 mb-2">
                      <i className={`fa-solid ${restoreResult.success ? 'fa-circle-check text-emerald-500' : 'fa-circle-xmark text-red-500'}`} />
                      <span className="card-title">{restoreResult.success ? 'Restore Complete' : 'Restore Failed'}</span>
                      <span className="ml-auto font-black text-emerald-600">{restoreResult.total_restored} records restored</span>
                    </div>
                    <p className="text-[10px] text-gray-400">{restoreResult.note}</p>
                  </div>
                  <button onClick={clearRestore} className="btn-secondary flex items-center gap-2"><i className="fa-solid fa-plus" /> Restore Another File</button>
                </div>
              )}
            </div>
          )}

          <div className="glass-card overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 dark:border-gray-700">
              <h3 className="card-title">Backup & Restore History</h3>
            </div>
            {loadingBackupLogs ? (
              <div className="flex items-center justify-center h-32"><i className="fa-solid fa-spinner fa-spin text-brandRed text-2xl" /></div>
            ) : (backupLogs?.items ?? []).length === 0 ? (
              <div className="text-center py-12 text-gray-400">
                <i className="fa-solid fa-clock-rotate-left text-3xl mb-3 block" />
                <p className="font-semibold text-sm">No backups yet</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="data-table">
                  <thead><tr><th>#</th><th>Action</th><th>Description</th><th>By</th><th>Date & Time</th></tr></thead>
                  <tbody>
                    {(backupLogs?.items ?? []).map((log: any, i: number) => (
                      <tr key={log.id}>
                        <td className="text-xs text-gray-400">{i + 1}</td>
                        <td>
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold ${log.action === 'RESTORE' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' : 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400'}`}>
                            <i className={`fa-solid ${log.action === 'RESTORE' ? 'fa-rotate-left' : 'fa-download'} text-[10px]`} />
                            {log.action}
                          </span>
                        </td>
                        <td className="text-sm">{log.description}</td>
                        <td className="text-sm font-semibold">{log.user_name || '—'}</td>
                        <td className="text-xs text-gray-500">{formatDate(log.created_at, language)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Save button (bottom) — only for non-backup tabs */}
      {activeTab !== 'backup' && <div className="flex justify-end">
        <button onClick={handleSave} disabled={saving} className="btn-primary">
          {saving
            ? <><i className="fa-solid fa-spinner fa-spin mr-1.5" />Saving...</>
            : <><i className="fa-solid fa-floppy-disk mr-1.5" />{t.common.save} Changes</>}
        </button>
      </div>}
    </div>
  );
}
