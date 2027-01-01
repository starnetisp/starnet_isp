'use client';

import { useState, useEffect, useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { useAppStore } from '@/store/store';
import { formatDate, downloadCSV, downloadXLSX, downloadPDF } from '@/lib/utils';
import { swalSuccess, swalError } from '@/lib/swal';
import type { SMSLog, SMSTemplate, Customer } from '@/types';
import Breadcrumb from '@/components/ui/Breadcrumb';

const STATUS_COLORS: Record<string, string> = {
  sent:    'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
  failed:  'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
  pending: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
};

const TYPE_LABELS: Record<string, string> = {
  bill_notice:     'Bill Notice',
  due_reminder:    'Due Reminder',
  payment_confirm: 'Payment Confirm',
  manual:          'Manual',
  bulk:            'Bulk',
};

const SMS_TYPES = ['bill_notice', 'due_reminder', 'payment_confirm', 'manual', 'bulk'];
const PAGE_SIZE = 50;

// ── Compose SMS Modal ─────────────────────────────────────────────────────────

interface ComposeModalProps {
  templates: SMSTemplate[];
  onClose: () => void;
  onSent: () => void;
}

function ComposeModal({ templates, onClose, onSent }: ComposeModalProps) {
  const { language } = useAppStore();
  const [search, setSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [templateId, setTemplateId] = useState<number | ''>('');
  const [smsType, setSmsType] = useState('manual');
  const [lang, setLang] = useState(language);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const { data: searchResults, isFetching } = useQuery<{ items: Customer[] }>({
    queryKey: ['customer-search-sms', search],
    queryFn: async () => (await api.get(`/customers?search=${encodeURIComponent(search)}&limit=10`)).data,
    enabled: search.length >= 2 && !selectedCustomer,
  });

  // Pre-fill message from selected template
  useEffect(() => {
    if (!templateId) { setMessage(''); return; }
    const tmpl = templates.find((t) => t.id === templateId);
    if (tmpl) {
      const raw = lang === 'bn' && tmpl.message_bn ? tmpl.message_bn : tmpl.message_en;
      setMessage(raw);
      setSmsType(tmpl.sms_type);
    }
  }, [templateId, lang, templates]);

  const handleSend = async () => {
    if (!selectedCustomer || !message.trim()) return;
    setSending(true);
    try {
      await api.post('/notifications/sms/send', {
        customer_id: selectedCustomer.id,
        message: message.trim(),
        sms_type: smsType,
        template_id: templateId || null,
        language: lang,
      });
      swalSuccess('SMS sent', `Message sent to ${selectedCustomer.name}`);
      onSent();
      onClose();
    } catch (err: any) {
      swalError('SMS Error', err.response?.data?.detail || 'Failed to send SMS');
    } finally {
      setSending(false);
    }
  };

  const activeTemplates = templates.filter((t) => t.is_active);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4" onClick={onClose}>
      <div className="w-full max-w-lg bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-gray-100 dark:border-gray-700 overflow-hidden" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-gray-700">
          <h2 className="font-black text-gray-900 dark:text-white flex items-center gap-2">
            <i className="fa-solid fa-comment-sms text-brandRed" />
            Compose SMS
          </h2>
          <button onClick={onClose} className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 hover:text-gray-600 transition-colors">
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Customer selector */}
          <div>
            <label className="form-label">Customer</label>
            {selectedCustomer ? (
              <div className="flex items-center justify-between p-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-700">
                <div>
                  <p className="font-bold text-sm text-gray-800 dark:text-gray-200">{selectedCustomer.name}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 font-mono">{selectedCustomer.phone}</p>
                </div>
                <button onClick={() => { setSelectedCustomer(null); setSearch(''); }} className="text-xs text-red-500 hover:text-red-700 font-bold">
                  <i className="fa-solid fa-xmark mr-1" />Change
                </button>
              </div>
            ) : (
              <div className="relative">
                <input
                  className="form-input pl-9"
                  placeholder="Search by name or phone…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  autoFocus
                />
                <i className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
                {isFetching && <i className="fa-solid fa-spinner fa-spin absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />}
                {search.length >= 2 && !isFetching && (searchResults?.items ?? []).length > 0 && (
                  <div className="absolute top-full left-0 right-0 mt-1 bg-white dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-gray-600 shadow-lg z-10 max-h-48 overflow-y-auto">
                    {(searchResults?.items ?? []).map((c) => (
                      <button key={c.id} className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-gray-50 dark:hover:bg-gray-700 text-left transition-colors"
                        onClick={() => { setSelectedCustomer(c); setSearch(''); }}>
                        <div className="w-7 h-7 rounded-full bg-brandRed/10 flex items-center justify-center shrink-0">
                          <i className="fa-solid fa-user text-brandRed text-[10px]" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">{c.name}</p>
                          <p className="text-xs text-gray-400 font-mono">{c.phone}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
                {search.length >= 2 && !isFetching && (searchResults?.items ?? []).length === 0 && (
                  <div className="absolute top-full left-0 right-0 mt-1 bg-white dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-gray-600 shadow-lg z-10 p-3 text-center text-sm text-gray-400">
                    No customers found
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Template + Language row */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="form-label">Template</label>
              <select className="form-input" value={templateId} onChange={(e) => setTemplateId(e.target.value ? Number(e.target.value) : '')}>
                <option value="">Custom message</option>
                {activeTemplates.map((t) => (
                  <option key={t.id} value={t.id}>{t.name} ({TYPE_LABELS[t.sms_type] ?? t.sms_type})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="form-label">Language</label>
              <div className="flex gap-1">
                {(['en', 'bn'] as const).map((l) => (
                  <button key={l} type="button"
                    onClick={() => setLang(l)}
                    className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition-colors border ${
                      lang === l ? 'bg-brandRed text-white border-brandRed' : 'bg-gray-50 dark:bg-slate-900/60 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-600 hover:border-brandRed'
                    }`}>
                    {l === 'en' ? 'English' : 'বাংলা'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* SMS Type (shown when no template selected) */}
          {!templateId && (
            <div>
              <label className="form-label">SMS Type</label>
              <select className="form-input" value={smsType} onChange={(e) => setSmsType(e.target.value)}>
                {SMS_TYPES.map((t) => (
                  <option key={t} value={t}>{TYPE_LABELS[t] ?? t}</option>
                ))}
              </select>
            </div>
          )}

          {/* Message */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="form-label mb-0">Message</label>
              <span className={`text-[10px] font-bold ${message.length > 160 ? 'text-amber-500' : 'text-gray-400'}`}>
                {message.length} chars {message.length > 160 ? `(${Math.ceil(message.length / 153)} SMS)` : '(1 SMS)'}
              </span>
            </div>
            <textarea
              className="form-input resize-none text-sm"
              rows={4}
              placeholder="Type your message here or select a template above…"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
            {templateId && (
              <p className="text-[10px] text-gray-400 mt-1">
                <i className="fa-solid fa-circle-info mr-1" />
                Variables like {'{name}'}, {'{invoice_number}'} will be substituted when sending
              </p>
            )}
          </div>

          {/* Actions */}
          <div className="flex gap-2 pt-1">
            <button onClick={onClose} className="btn-secondary flex-1">Cancel</button>
            <button
              onClick={handleSend}
              disabled={!selectedCustomer || !message.trim() || sending}
              className="btn-primary flex-1 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {sending
                ? <><i className="fa-solid fa-spinner fa-spin mr-1.5" />Sending…</>
                : <><i className="fa-solid fa-paper-plane mr-1.5" />Send SMS</>}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}


// ── Main Page ─────────────────────────────────────────────────────────────────

export default function SMSLogsPage() {
  const { language } = useAppStore();
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [page, setPage] = useState(1);
  const [composeOpen, setComposeOpen] = useState(false);

  const skip = (page - 1) * PAGE_SIZE;

  const { data, isLoading } = useQuery<{ total: number; items: SMSLog[] }>({
    queryKey: ['sms-logs', statusFilter, typeFilter, page],
    queryFn: async () => {
      const p = new URLSearchParams();
      if (statusFilter) p.set('status', statusFilter);
      if (typeFilter) p.set('sms_type', typeFilter);
      p.set('skip', String(skip));
      p.set('limit', String(PAGE_SIZE));
      return (await api.get(`/notifications/sms/logs?${p}`)).data;
    },
  });

  const { data: templates } = useQuery<SMSTemplate[]>({
    queryKey: ['sms-templates'],
    queryFn: async () => (await api.get('/notifications/sms/templates')).data,
  });

  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE));

  // Reset to page 1 when filters change
  const handleFilterChange = useCallback((fn: () => void) => {
    fn();
    setPage(1);
  }, []);

  return (
    <div className="space-y-5 fade-in">
      <Breadcrumb items={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Admin' }, { label: 'SMS Logs' }]} />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-gray-900 dark:text-white">SMS Logs</h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            <i className="fa-solid fa-circle-dot text-[8px] mr-1 text-blue-500" />
            {data?.total ?? 0} messages logged
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            onClick={() => setComposeOpen(true)}
            className="btn-primary flex items-center gap-2"
          >
            <i className="fa-solid fa-comment-sms" />
            Compose SMS
          </button>
          <button onClick={() => {
            const headers = ['Recipient', 'Type', 'Message', 'Status', 'Sent By', 'Date'];
            const rows = (data?.items ?? []).map(l => [l.recipient, TYPE_LABELS[l.sms_type] ?? l.sms_type, l.message, l.status, l.sent_by_name ?? '', l.created_at ? new Date(l.created_at).toLocaleString() : '']);
            downloadCSV(`sms-logs-${new Date().toISOString().slice(0, 10)}.csv`, [headers, ...rows]);
          }} className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors">
            <i className="fa-solid fa-file-csv" /> CSV
          </button>
          <button onClick={() => {
            const headers = ['Recipient', 'Type', 'Message', 'Status', 'Sent By', 'Date'];
            const rows = (data?.items ?? []).map(l => [l.recipient, TYPE_LABELS[l.sms_type] ?? l.sms_type, l.message, l.status, l.sent_by_name ?? '', l.created_at ? new Date(l.created_at).toLocaleString() : '']);
            downloadXLSX(`sms-logs-${new Date().toISOString().slice(0, 10)}`, headers, rows, 'SMS Logs');
          }} className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors">
            <i className="fa-solid fa-file-excel" /> Excel
          </button>
          <button onClick={() => {
            const headers = ['Recipient', 'Type', 'Message', 'Status', 'Sent By', 'Date'];
            const rows = (data?.items ?? []).map(l => [l.recipient, TYPE_LABELS[l.sms_type] ?? l.sms_type, l.message, l.status, l.sent_by_name ?? '', l.created_at ? new Date(l.created_at).toLocaleString() : '']);
            downloadPDF(`sms-logs-${new Date().toISOString().slice(0, 10)}`, headers, rows, 'SMS Logs');
          }} className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/50 transition-colors">
            <i className="fa-solid fa-file-pdf" /> PDF
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="glass-card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative sm:w-36">
          <i className="fa-solid fa-filter absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
          <select className="form-input icon-input appearance-none cursor-pointer"
            value={statusFilter} onChange={(e) => handleFilterChange(() => setStatusFilter(e.target.value))}>
            <option value="">All Status</option>
            <option value="sent">Sent</option>
            <option value="failed">Failed</option>
            <option value="pending">Pending</option>
          </select>
          <i className="fa-solid fa-chevron-down absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
        </div>
        <div className="relative sm:w-48">
          <i className="fa-solid fa-tag absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
          <select className="form-input icon-input appearance-none cursor-pointer"
            value={typeFilter} onChange={(e) => handleFilterChange(() => setTypeFilter(e.target.value))}>
            <option value="">All Types</option>
            {SMS_TYPES.map((t) => (
              <option key={t} value={t}>{TYPE_LABELS[t]}</option>
            ))}
          </select>
          <i className="fa-solid fa-chevron-down absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
        </div>
      </div>

      {/* Table */}
      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Recipient</th>
                <th>Type</th>
                <th>Message</th>
                <th>Status</th>
                <th>Sent By</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && (
                <tr><td colSpan={6} className="text-center py-10">
                  <i className="fa-solid fa-spinner fa-spin text-brandRed text-xl" />
                </td></tr>
              )}
              {!isLoading && (data?.items ?? []).length === 0 && (
                <tr><td colSpan={6} className="text-center py-10 text-gray-400">No SMS logs found</td></tr>
              )}
              {(data?.items ?? []).map((log) => (
                <tr key={log.id}>
                  <td className="font-mono text-xs font-bold">{log.recipient}</td>
                  <td>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300">
                      {TYPE_LABELS[log.sms_type] ?? log.sms_type}
                    </span>
                  </td>
                  <td className="max-w-xs">
                    <p className="text-xs text-gray-600 dark:text-gray-300 truncate">{log.message}</p>
                    {log.error_message && (
                      <p className="text-[10px] text-red-500 mt-0.5 truncate">{log.error_message}</p>
                    )}
                  </td>
                  <td>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${STATUS_COLORS[log.status] ?? ''}`}>
                      {log.status}
                    </span>
                  </td>
                  <td className="text-xs text-gray-500">{log.sent_by_name ?? '—'}</td>
                  <td className="text-xs text-gray-500">{formatDate(log.created_at, language)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-5 py-3 border-t border-gray-100 dark:border-gray-700">
            <p className="text-xs text-gray-500">
              Showing {skip + 1}–{Math.min(skip + PAGE_SIZE, data?.total ?? 0)} of {data?.total ?? 0}
            </p>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <i className="fa-solid fa-chevron-left text-xs" />
              </button>
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                const pg = totalPages <= 5 ? i + 1 : Math.max(1, Math.min(page - 2, totalPages - 4)) + i;
                return (
                  <button key={pg} onClick={() => setPage(pg)}
                    className={`w-8 h-8 rounded-lg text-xs font-bold transition-colors ${
                      pg === page ? 'bg-brandRed text-white' : 'text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700'
                    }`}>
                    {pg}
                  </button>
                );
              })}
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <i className="fa-solid fa-chevron-right text-xs" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Compose Modal */}
      {composeOpen && (
        <ComposeModal
          templates={templates ?? []}
          onClose={() => setComposeOpen(false)}
          onSent={() => qc.invalidateQueries({ queryKey: ['sms-logs'] })}
        />
      )}
    </div>
  );
}
