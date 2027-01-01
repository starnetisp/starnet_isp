'use client';

import { useState, useEffect, useCallback } from 'react';
import { swalError } from '@/lib/swal';
import api from '@/lib/api';
import { downloadCSV, downloadXLSX, downloadPDF } from '@/lib/utils';
import Breadcrumb from '@/components/ui/Breadcrumb';

interface ActivityLog {
  id: number;
  user_id?: number;
  user_name?: string;
  action: string;
  entity?: string;
  entity_id?: number;
  description?: string;
  ip_address?: string;
  created_at: string;
}

const ACTION_COLORS: Record<string, string> = {
  CREATE: 'bg-green-100 dark:bg-green-900/20 text-green-700 dark:text-green-300',
  UPDATE: 'bg-blue-100 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300',
  DELETE: 'bg-red-100 dark:bg-red-900/20 text-red-700 dark:text-red-300',
  LOGIN: 'bg-purple-100 dark:bg-purple-900/20 text-purple-700 dark:text-purple-300',
  PAYMENT: 'bg-yellow-100 dark:bg-yellow-900/20 text-yellow-700 dark:text-yellow-300',
  ACTIVATE: 'bg-teal-100 dark:bg-teal-900/20 text-teal-700 dark:text-teal-300',
  DEACTIVATE: 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300',
  SUSPEND: 'bg-orange-100 dark:bg-orange-900/20 text-orange-700 dark:text-orange-300',
  SYSTEM: 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300',
};

export default function ActivityLogsPage() {
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [page, setPage] = useState(0);
  const limit = 50;

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = { skip: page * limit, limit };
      if (search) params.search = search;
      if (actionFilter) params.action = actionFilter;
      const { data } = await api.get('/iam/activity-logs', { params });
      setLogs(data.items);
      setTotal(data.total);
    } catch (err: any) {
      swalError(err.response?.data?.detail || 'Failed to load activity logs');
    } finally {
      setLoading(false);
    }
  }, [search, actionFilter, page]);

  useEffect(() => { fetchLogs(); }, [fetchLogs]);
  useEffect(() => { setPage(0); }, [search, actionFilter]);

  const actionBadge = (action: string) => {
    const cls = ACTION_COLORS[action] ?? 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300';
    return <span className={`px-2 py-0.5 rounded-lg text-[10px] font-black uppercase ${cls}`}>{action}</span>;
  };

  return (
    <div className="space-y-4 fade-in">
      <Breadcrumb items={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Admin' }, { label: 'Activity Logs' }]} />
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-black text-gray-900 dark:text-white">Activity Logs</h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            <i className="fa-solid fa-circle-dot text-[8px] mr-1 text-purple-500" />
            {total} total entries
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => {
            const headers = ['Time', 'User', 'Action', 'Entity', 'Entity ID', 'Description', 'IP'];
            const rows = logs.map(l => [new Date(l.created_at).toLocaleString(), l.user_name ?? 'System', l.action, l.entity ?? '', String(l.entity_id ?? ''), l.description ?? '', l.ip_address ?? '']);
            downloadCSV(`activity-logs-${new Date().toISOString().slice(0, 10)}.csv`, [headers, ...rows]);
          }} className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors">
            <i className="fa-solid fa-file-csv" /> CSV
          </button>
          <button onClick={() => {
            const headers = ['Time', 'User', 'Action', 'Entity', 'Entity ID', 'Description', 'IP'];
            const rows = logs.map(l => [new Date(l.created_at).toLocaleString(), l.user_name ?? 'System', l.action, l.entity ?? '', l.entity_id ?? '', l.description ?? '', l.ip_address ?? '']);
            downloadXLSX(`activity-logs-${new Date().toISOString().slice(0, 10)}`, headers, rows, 'Activity Logs');
          }} className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors">
            <i className="fa-solid fa-file-excel" /> Excel
          </button>
          <button onClick={() => {
            const headers = ['Time', 'User', 'Action', 'Entity', 'Entity ID', 'Description', 'IP'];
            const rows = logs.map(l => [new Date(l.created_at).toLocaleString(), l.user_name ?? 'System', l.action, l.entity ?? '', l.entity_id ?? '', l.description ?? '', l.ip_address ?? '']);
            downloadPDF(`activity-logs-${new Date().toISOString().slice(0, 10)}`, headers, rows, 'Activity Logs');
          }} className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/50 transition-colors">
            <i className="fa-solid fa-file-pdf" /> PDF
          </button>
          <button
            onClick={fetchLogs}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:border-brandRed hover:text-brandRed shadow-sm transition-all active:scale-95 disabled:opacity-50"
          >
            <i className={`fa-solid fa-rotate-right text-xs ${loading ? 'fa-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      <div className="glass-card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 min-w-0">
          <i className="fa-solid fa-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
          <input
            className="form-input icon-input"
            placeholder="Search description, user, entity..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="relative sm:w-48">
          <i className="fa-solid fa-filter absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
          <select
            className="form-input icon-input appearance-none cursor-pointer"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
          >
            <option value="">All Actions</option>
            {['CREATE', 'UPDATE', 'DELETE', 'LOGIN', 'PAYMENT', 'ACTIVATE', 'DEACTIVATE', 'SUSPEND', 'RESET_PASSWORD', 'CLONE', 'SYSTEM'].map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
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
                <th className="px-4 py-3 text-xs font-bold uppercase tracking-wide text-gray-500">User</th>
                <th className="px-4 py-3 text-xs font-bold uppercase tracking-wide text-gray-500">Action</th>
                <th className="px-4 py-3 text-xs font-bold uppercase tracking-wide text-gray-500">Entity</th>
                <th className="px-4 py-3 text-xs font-bold uppercase tracking-wide text-gray-500">Description</th>
                <th className="px-4 py-3 text-xs font-bold uppercase tracking-wide text-gray-500">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 dark:divide-gray-700/50">
              {loading ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-400">
                  <i className="fa-solid fa-spinner fa-spin mr-2" />Loading...
                </td></tr>
              ) : logs.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-400">No logs found</td></tr>
              ) : logs.map((log) => (
                <tr key={log.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
                  <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">
                    {new Date(log.created_at).toLocaleString()}
                  </td>
                  <td className="px-4 py-3">
                    <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                      {log.user_name ?? <span className="text-gray-400">System</span>}
                    </span>
                  </td>
                  <td className="px-4 py-3">{actionBadge(log.action)}</td>
                  <td className="px-4 py-3 text-xs">
                    {log.entity && (
                      <span className="text-gray-600 dark:text-gray-400">{log.entity}
                        {log.entity_id && <span className="text-gray-400"> #{log.entity_id}</span>}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-600 dark:text-gray-400 max-w-xs truncate">
                    {log.description ?? '—'}
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-400 font-mono">{log.ip_address ?? '—'}</td>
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
