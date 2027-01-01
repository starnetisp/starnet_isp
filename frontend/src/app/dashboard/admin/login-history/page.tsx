'use client';

import { useState, useEffect, useCallback } from 'react';
import { swalError } from '@/lib/swal';
import api from '@/lib/api';
import { downloadCSV, downloadXLSX, downloadPDF } from '@/lib/utils';
import Breadcrumb from '@/components/ui/Breadcrumb';

interface LoginLog {
  id: number;
  user_id?: number;
  username: string;
  success: boolean;
  ip_address?: string;
  user_agent?: string;
  failure_reason?: string;
  created_at: string;
}

export default function LoginHistoryPage() {
  const [logs, setLogs] = useState<LoginLog[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [successFilter, setSuccessFilter] = useState('');
  const [page, setPage] = useState(0);
  const limit = 50;

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = { skip: page * limit, limit };
      if (search) params.search = search;
      if (successFilter !== '') params.success = successFilter;
      const { data } = await api.get('/iam/login-history', { params });
      setLogs(data.items);
      setTotal(data.total);
    } catch (err: any) {
      swalError(err.response?.data?.detail || 'Failed to load login history');
    } finally {
      setLoading(false);
    }
  }, [search, successFilter, page]);

  useEffect(() => { fetchLogs(); }, [fetchLogs]);
  useEffect(() => { setPage(0); }, [search, successFilter]);

  const trimUA = (ua?: string) => {
    if (!ua) return '—';
    // Extract browser name from user agent
    if (ua.includes('Chrome')) return 'Chrome';
    if (ua.includes('Firefox')) return 'Firefox';
    if (ua.includes('Safari')) return 'Safari';
    if (ua.includes('Edge')) return 'Edge';
    return ua.slice(0, 30) + (ua.length > 30 ? '…' : '');
  };

  return (
    <div className="space-y-4 fade-in">
      <Breadcrumb items={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Admin' }, { label: 'Login History' }]} />
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-black text-gray-900 dark:text-white">Login History</h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            <i className="fa-solid fa-circle-dot text-[8px] mr-1 text-emerald-500" />
            {total} total attempts
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => {
            const headers = ['Time', 'Username', 'Status', 'IP Address', 'Browser', 'Failure Reason'];
            const rows = logs.map(l => [new Date(l.created_at).toLocaleString(), l.username, l.success ? 'Success' : 'Failed', l.ip_address ?? '', trimUA(l.user_agent), l.failure_reason ?? '']);
            downloadCSV(`login-history-${new Date().toISOString().slice(0, 10)}.csv`, [headers, ...rows]);
          }} className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors">
            <i className="fa-solid fa-file-csv" /> CSV
          </button>
          <button onClick={() => {
            const headers = ['Time', 'Username', 'Status', 'IP Address', 'Browser', 'Failure Reason'];
            const rows = logs.map(l => [new Date(l.created_at).toLocaleString(), l.username, l.success ? 'Success' : 'Failed', l.ip_address ?? '', trimUA(l.user_agent), l.failure_reason ?? '']);
            downloadXLSX(`login-history-${new Date().toISOString().slice(0, 10)}`, headers, rows, 'Login History');
          }} className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors">
            <i className="fa-solid fa-file-excel" /> Excel
          </button>
          <button onClick={() => {
            const headers = ['Time', 'Username', 'Status', 'IP Address', 'Browser', 'Failure Reason'];
            const rows = logs.map(l => [new Date(l.created_at).toLocaleString(), l.username, l.success ? 'Success' : 'Failed', l.ip_address ?? '', trimUA(l.user_agent), l.failure_reason ?? '']);
            downloadPDF(`login-history-${new Date().toISOString().slice(0, 10)}`, headers, rows, 'Login History');
          }} className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/50 transition-colors">
            <i className="fa-solid fa-file-pdf" /> PDF
          </button>
          <button
            onClick={fetchLogs}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:border-brandRed hover:text-brandRed dark:hover:text-brandRed shadow-sm transition-all active:scale-95 disabled:opacity-50"
          >
            <i className={`fa-solid fa-rotate-right text-xs ${loading ? 'fa-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="glass-card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 min-w-0">
          <i className="fa-solid fa-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
          <input
            className="form-input icon-input"
            placeholder="Search by username..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="relative sm:w-44">
          <i className="fa-solid fa-filter absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
          <select
            className="form-input icon-input appearance-none cursor-pointer"
            value={successFilter}
            onChange={(e) => setSuccessFilter(e.target.value)}
          >
            <option value="">All Attempts</option>
            <option value="true">✓ Successful</option>
            <option value="false">✗ Failed</option>
          </select>
          <i className="fa-solid fa-chevron-down absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
        </div>
      </div>

      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 dark:border-gray-700 text-left">
                <th className="px-4 py-3 text-xs font-bold uppercase tracking-wide text-gray-500">Time</th>
                <th className="px-4 py-3 text-xs font-bold uppercase tracking-wide text-gray-500">Username</th>
                <th className="px-4 py-3 text-xs font-bold uppercase tracking-wide text-gray-500">Status</th>
                <th className="px-4 py-3 text-xs font-bold uppercase tracking-wide text-gray-500">IP Address</th>
                <th className="px-4 py-3 text-xs font-bold uppercase tracking-wide text-gray-500">Browser</th>
                <th className="px-4 py-3 text-xs font-bold uppercase tracking-wide text-gray-500">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 dark:divide-gray-700/50">
              {loading ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-400">
                  <i className="fa-solid fa-spinner fa-spin mr-2" />Loading...
                </td></tr>
              ) : logs.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-400">No login records found</td></tr>
              ) : logs.map((log) => (
                <tr key={log.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
                  <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">
                    {new Date(log.created_at).toLocaleString()}
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-semibold text-gray-800 dark:text-gray-200">@{log.username}</span>
                  </td>
                  <td className="px-4 py-3">
                    {log.success ? (
                      <span className="flex items-center gap-1.5 text-xs font-bold text-green-600 dark:text-green-400">
                        <i className="fa-solid fa-circle-check" /> Success
                      </span>
                    ) : (
                      <span className="flex items-center gap-1.5 text-xs font-bold text-red-600 dark:text-red-400">
                        <i className="fa-solid fa-circle-xmark" /> Failed
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs font-mono text-gray-500">{log.ip_address ?? '—'}</td>
                  <td className="px-4 py-3 text-xs text-gray-500">{trimUA(log.user_agent)}</td>
                  <td className="px-4 py-3 text-xs text-red-500 dark:text-red-400">
                    {log.failure_reason ?? '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {total > limit && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 dark:border-gray-700">
            <span className="text-xs text-gray-500">
              Showing {page * limit + 1}–{Math.min((page + 1) * limit, total)} of {total}
            </span>
            <div className="flex gap-2">
              <button onClick={() => setPage(p => p - 1)} disabled={page === 0}
                className="btn-page">
                ← Prev
              </button>
              <button onClick={() => setPage(p => p + 1)} disabled={(page + 1) * limit >= total}
                className="btn-page">
                Next →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
