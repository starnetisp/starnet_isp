'use client';

import { useState, useCallback, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { swalConfirm, swalError } from '@/lib/swal';
import api from '@/lib/api';
import { formatCurrency, formatDate, downloadCSV, downloadXLSX, downloadPDF, localDate } from '@/lib/utils';
import { useAppStore } from '@/store/store';

import Breadcrumb from '@/components/ui/Breadcrumb';
import Modal from '@/components/ui/Modal';

type Tab = 'summary' | 'income' | 'expense' | 'accounts' | 'transactions' | 'partners';
type Modal = null | 'income' | 'expense' | 'account' | 'partner_create' | 'partner_edit' | 'partner_ownership' | 'partner_history' | 'transfer';

const INCOME_CATS = ['subscription', 'connection_fee', 'late_fee', 'other'];
const EXPENSE_CATS = ['salary', 'equipment', 'rent', 'utilities', 'maintenance', 'marketing', 'other'];
const ACCOUNT_TYPES = ['cash', 'bank', 'mobile_banking'];

const STATUS_STYLE: Record<string, string> = {
  pending:  'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
  approved: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
  rejected: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
};

interface Partner {
  id: number;
  name: string;
  phone?: string;
  email?: string;
  address?: string;
  nid?: string;
  ownership_pct: number;
  investment_amount: number;
  status: string;
  notes?: string;
  created_at: string;
  ownership_history: Array<{
    id: number; old_pct: number; new_pct: number;
    reason?: string; changed_by_name?: string; changed_at: string;
  }>;
}

const PARTNER_EMPTY = {
  name: '', phone: '', email: '', address: '', nid: '',
  ownership_pct: 0, investment_amount: 0, status: 'active', notes: '',
};

export default function FinancePage() {
  const qc = useQueryClient();
  const { language } = useAppStore();
  const [tab, setTab] = useState<Tab>('summary');
  const [modal, setModal] = useState<Modal>(null);
  const [transferForm, setTransferForm] = useState({ from_account_id: '', to_account_id: '', amount: '', description: '', transaction_date: localDate() });
  const [partnerSearch, setPartnerSearch] = useState('');
  const [selectedPartner, setSelectedPartner] = useState<Partner | null>(null);
  const [partnerForm, setPartnerForm] = useState({ ...PARTNER_EMPTY });
  const [newOwnership, setNewOwnership] = useState({ pct: 0, reason: '' });
  const [incomeForm, setIncomeForm] = useState({ category: 'subscription', amount: 0, description: '', income_date: localDate(), fund_account_id: '', reference: '' });
  const [expenseForm, setExpenseForm] = useState({ category: 'salary', amount: 0, description: '', expense_date: localDate(), fund_account_id: '', reference: '', receipt_number: '' });
  const [accountForm, setAccountForm] = useState({ name: '', account_type: 'cash', bank_name: '', account_number: '', balance: 0, notes: '' });

  const fmt = (n?: number) => formatCurrency(n ?? 0, language);

  // Deep links from the header "New" button: ?new=income | expense
  const router = useRouter();
  const params = useSearchParams();
  useEffect(() => {
    const kind = params.get('new');
    if (kind !== 'income' && kind !== 'expense') return;
    setModal(kind);
    router.replace('/dashboard/finance', { scroll: false });
  }, [params, router]);

  const { data: summary } = useQuery({
    queryKey: ['finance-summary'],
    queryFn: async () => (await api.get('/finance/summary')).data,
  });

  const [incomePage, setIncomePage] = useState(1);
  const [expensePage, setExpensePage] = useState(1);
  const [txPage, setTxPage] = useState(1);
  const FIN_PAGE_SIZE = 25;

  const { data: incomeData } = useQuery({
    queryKey: ['finance-income', incomePage],
    queryFn: async () => (await api.get(`/finance/income?limit=${FIN_PAGE_SIZE}&skip=${(incomePage - 1) * FIN_PAGE_SIZE}`)).data,
    enabled: tab === 'income',
  });

  const { data: expenseData } = useQuery({
    queryKey: ['finance-expenses', expensePage],
    queryFn: async () => (await api.get(`/finance/expenses?limit=${FIN_PAGE_SIZE}&skip=${(expensePage - 1) * FIN_PAGE_SIZE}`)).data,
    enabled: tab === 'expense',
  });

  const { data: accountsData } = useQuery({
    queryKey: ['finance-accounts'],
    queryFn: async () => (await api.get('/finance/accounts')).data,
    enabled: tab === 'accounts' || tab === 'summary' || modal === 'income' || modal === 'expense',
  });

  const { data: txData } = useQuery({
    queryKey: ['finance-transactions', txPage],
    queryFn: async () => (await api.get(`/finance/transactions?limit=${FIN_PAGE_SIZE}&skip=${(txPage - 1) * FIN_PAGE_SIZE}`)).data,
    enabled: tab === 'transactions',
  });

  const { data: partnersData, isLoading: loadingPartners } = useQuery<{ total: number; items: Partner[] }>({
    queryKey: ['finance-partners', partnerSearch],
    queryFn: async () => (await api.get(`/partners?search=${partnerSearch}&limit=50`)).data,
    enabled: tab === 'partners',
  });

  const totalOwnership = (partnersData?.items ?? [])
    .filter(p => p.status === 'active')
    .reduce((s, p) => s + p.ownership_pct, 0);

  const partnerSaveMutation = useMutation({
    mutationFn: async (payload: typeof PARTNER_EMPTY & { id?: number }) => {
      if (payload.id) return api.put(`/partners/${payload.id}`, payload);
      return api.post('/partners', payload);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['finance-partners'] }); setModal(null); setSelectedPartner(null); },
    onError: (e: any) => swalError(e.response?.data?.detail || 'Save failed'),
  });

  const ownershipMutation = useMutation({
    mutationFn: async ({ id, pct, reason }: { id: number; pct: number; reason: string }) =>
      api.post(`/partners/${id}/ownership`, { new_ownership_pct: pct, reason }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['finance-partners'] }); setModal(null); setSelectedPartner(null); },
    onError: (e: any) => swalError(e.response?.data?.detail || 'Update failed'),
  });

  const partnerStatusMutation = useMutation({
    mutationFn: async ({ id, action }: { id: number; action: 'activate' | 'deactivate' }) =>
      api.post(`/partners/${id}/${action}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['finance-partners'] }),
    onError: (e: any) => swalError(e.response?.data?.detail || 'Failed'),
  });

  const partnerDeleteMutation = useMutation({
    mutationFn: async (id: number) => api.delete(`/partners/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['finance-partners'] }),
    onError: (e: any) => swalError(e.response?.data?.detail || 'Delete failed'),
  });

  const handlePartnerDelete = useCallback(async (p: Partner) => {
    const res = await swalConfirm({ title: 'Delete Partner?', text: `Remove "${p.name}" permanently?`, confirmText: 'Delete' });
    if (res.isConfirmed) partnerDeleteMutation.mutate(p.id);
  }, [partnerDeleteMutation]);

  const incomeMutation = useMutation({
    mutationFn: (d: any) => api.post('/finance/income', { ...d, amount: parseFloat(d.amount), fund_account_id: d.fund_account_id || null }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['finance-summary'] });
      qc.invalidateQueries({ queryKey: ['finance-income'] });
      setModal(null);
    },
    onError: (e: any) => swalError(e.response?.data?.detail || 'Failed'),
  });

  const expenseMutation = useMutation({
    mutationFn: (d: any) => api.post('/finance/expenses', { ...d, amount: parseFloat(d.amount), fund_account_id: d.fund_account_id || null }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['finance-summary'] });
      qc.invalidateQueries({ queryKey: ['finance-expenses'] });
      setModal(null);
    },
    onError: (e: any) => swalError(e.response?.data?.detail || 'Failed'),
  });

  const accountMutation = useMutation({
    mutationFn: (d: any) => api.post('/finance/accounts', { ...d, balance: parseFloat(d.balance) || 0 }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['finance-summary'] });
      qc.invalidateQueries({ queryKey: ['finance-accounts'] });
      setModal(null);
    },
    onError: (e: any) => swalError(e.response?.data?.detail || 'Failed'),
  });

  const transferMutation = useMutation({
    mutationFn: (d: typeof transferForm) => api.post('/finance/transactions', {
      from_account_id: parseInt(d.from_account_id),
      to_account_id: parseInt(d.to_account_id),
      amount: parseFloat(d.amount),
      description: d.description || null,
      transaction_date: d.transaction_date,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['finance-accounts'] });
      qc.invalidateQueries({ queryKey: ['finance-transactions'] });
      qc.invalidateQueries({ queryKey: ['finance-summary'] });
      setModal(null);
      setTransferForm({ from_account_id: '', to_account_id: '', amount: '', description: '', transaction_date: localDate() });
    },
    onError: (e: any) => swalError(e.response?.data?.detail || 'Transfer failed'),
  });

  const approveMutation = useMutation({
    mutationFn: ({ type, id }: { type: 'income' | 'expense'; id: number }) =>
      api.post(`/finance/${type === 'income' ? 'income' : 'expenses'}/${id}/approve`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['finance-summary'] });
      qc.invalidateQueries({ queryKey: ['finance-income'] });
      qc.invalidateQueries({ queryKey: ['finance-expenses'] });
      qc.invalidateQueries({ queryKey: ['finance-accounts'] });
      qc.invalidateQueries({ queryKey: ['finance-transactions'] });
    },
    onError: (e: any) => swalError(e.response?.data?.detail || 'Failed'),
  });

  const TABS: { key: Tab; label: string; icon: string }[] = [
    { key: 'summary',      label: 'Summary',      icon: 'fa-chart-pie' },
    { key: 'income',       label: 'Income',        icon: 'fa-arrow-trend-up' },
    { key: 'expense',      label: 'Expenses',      icon: 'fa-arrow-trend-down' },
    { key: 'accounts',     label: 'Fund Accounts', icon: 'fa-building-columns' },
    { key: 'transactions', label: 'Transactions',  icon: 'fa-list' },
    { key: 'partners',     label: 'Partners',      icon: 'fa-handshake' },
  ];

  return (
    <div className="space-y-4 fade-in">
      <Breadcrumb items={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Finance' }]} />
      {/* Header */}
      <div className="flex flex-wrap flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex-1">
          <h1 className="text-xl font-black text-gray-900 dark:text-white">Financial Management</h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Income, expenses, fund accounts & profit tracking</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {tab === 'income' && (
            <>
              <button onClick={() => {
                const headers = ['Category', 'Description', 'Amount', 'Date', 'Status', 'Reference'];
                const rows = (incomeData?.items ?? []).map((i: any) => [i.category, i.description ?? '', String(i.amount), i.income_date ?? '', i.status ?? '', i.reference ?? '']);
                downloadCSV(`income-${localDate()}.csv`, [headers, ...rows]);
              }} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors">
                <i className="fa-solid fa-file-csv" /> CSV
              </button>
              <button onClick={() => {
                const headers = ['Category', 'Description', 'Amount', 'Date', 'Status', 'Reference'];
                const rows = (incomeData?.items ?? []).map((i: any) => [i.category, i.description ?? '', i.amount, i.income_date ?? '', i.status ?? '', i.reference ?? '']);
                downloadXLSX(`income-${localDate()}`, headers, rows, 'Income');
              }} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors">
                <i className="fa-solid fa-file-excel" /> Excel
              </button>
              <button onClick={() => {
                const headers = ['Category', 'Description', 'Amount', 'Date', 'Status', 'Reference'];
                const rows = (incomeData?.items ?? []).map((i: any) => [i.category, i.description ?? '', i.amount, i.income_date ?? '', i.status ?? '', i.reference ?? '']);
                downloadPDF(`income-${localDate()}`, headers, rows, 'Income');
              }} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/50 transition-colors">
                <i className="fa-solid fa-file-pdf" /> PDF
              </button>
              <button onClick={() => setModal('income')} className="btn-primary flex items-center gap-2">
                <i className="fa-solid fa-plus" /> Add Income
              </button>
            </>
          )}
          {tab === 'expense' && (
            <>
              <button onClick={() => {
                const headers = ['Category', 'Description', 'Amount', 'Date', 'Status', 'Receipt #'];
                const rows = (expenseData?.items ?? []).map((e: any) => [e.category, e.description ?? '', String(e.amount), e.expense_date ?? '', e.status ?? '', e.receipt_number ?? '']);
                downloadCSV(`expenses-${localDate()}.csv`, [headers, ...rows]);
              }} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors">
                <i className="fa-solid fa-file-csv" /> CSV
              </button>
              <button onClick={() => {
                const headers = ['Category', 'Description', 'Amount', 'Date', 'Status', 'Receipt #'];
                const rows = (expenseData?.items ?? []).map((e: any) => [e.category, e.description ?? '', e.amount, e.expense_date ?? '', e.status ?? '', e.receipt_number ?? '']);
                downloadXLSX(`expenses-${localDate()}`, headers, rows, 'Expenses');
              }} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors">
                <i className="fa-solid fa-file-excel" /> Excel
              </button>
              <button onClick={() => {
                const headers = ['Category', 'Description', 'Amount', 'Date', 'Status', 'Receipt #'];
                const rows = (expenseData?.items ?? []).map((e: any) => [e.category, e.description ?? '', e.amount, e.expense_date ?? '', e.status ?? '', e.receipt_number ?? '']);
                downloadPDF(`expenses-${localDate()}`, headers, rows, 'Expenses');
              }} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/50 transition-colors">
                <i className="fa-solid fa-file-pdf" /> PDF
              </button>
              <button onClick={() => setModal('expense')} className="btn-primary flex items-center gap-2">
                <i className="fa-solid fa-plus" /> Add Expense
              </button>
            </>
          )}
          {tab === 'accounts' && (
            <button onClick={() => setModal('account')} className="btn-primary flex items-center gap-2">
              <i className="fa-solid fa-plus" /> Add Account
            </button>
          )}
          {tab === 'transactions' && (
            <>
              <button onClick={() => {
                const headers = ['From Account', 'To Account', 'Amount', 'Date', 'Description'];
                const rows = (txData?.items ?? []).map((t: any) => [t.from_account_name ?? '', t.to_account_name ?? '', String(t.amount), t.transaction_date ?? '', t.description ?? '']);
                downloadCSV(`transactions-${localDate()}.csv`, [headers, ...rows]);
              }} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors">
                <i className="fa-solid fa-file-csv" /> CSV
              </button>
              <button onClick={() => {
                const headers = ['From Account', 'To Account', 'Amount', 'Date', 'Description'];
                const rows = (txData?.items ?? []).map((t: any) => [t.from_account_name ?? '', t.to_account_name ?? '', t.amount, t.transaction_date ?? '', t.description ?? '']);
                downloadXLSX(`transactions-${localDate()}`, headers, rows, 'Transactions');
              }} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors">
                <i className="fa-solid fa-file-excel" /> Excel
              </button>
              <button onClick={() => {
                const headers = ['From Account', 'To Account', 'Amount', 'Date', 'Description'];
                const rows = (txData?.items ?? []).map((t: any) => [t.from_account_name ?? '', t.to_account_name ?? '', t.amount, t.transaction_date ?? '', t.description ?? '']);
                downloadPDF(`transactions-${localDate()}`, headers, rows, 'Transactions');
              }} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/50 transition-colors">
                <i className="fa-solid fa-file-pdf" /> PDF
              </button>
              <button onClick={() => setModal('transfer')} className="btn-primary flex items-center gap-2">
                <i className="fa-solid fa-right-left" /> New Transfer
              </button>
            </>
          )}
          {tab === 'partners' && (
            <button onClick={() => { setPartnerForm({ ...PARTNER_EMPTY }); setSelectedPartner(null); setModal('partner_create'); }}
              className="btn-primary flex items-center gap-2">
              <i className="fa-solid fa-plus" /> Add Partner
            </button>
          )}
        </div>
      </div>

      {/* Financial Health Strip — always visible */}
      <div className="finance-strip">
        <div className="finance-strip-card">
          <p className="finance-strip-label"><i className="fa-solid fa-arrow-trend-up mr-1" />Income</p>
          <p className="finance-strip-value text-emerald-600 dark:text-emerald-400">{fmt(summary?.total_income)}</p>
        </div>
        <div className="finance-strip-card">
          <p className="finance-strip-label"><i className="fa-solid fa-arrow-trend-down mr-1" />Expenses</p>
          <p className="finance-strip-value text-red-500 dark:text-red-400">{fmt(summary?.total_expense)}</p>
        </div>
        <div className="finance-strip-card">
          <p className="finance-strip-label"><i className="fa-solid fa-chart-pie mr-1" />Net Profit</p>
          <p className={`finance-strip-value ${(summary?.net_profit ?? 0) >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-500 dark:text-red-400'}`}>
            {fmt(summary?.net_profit)}
          </p>
        </div>
        <div className="finance-strip-card">
          <p className="finance-strip-label"><i className="fa-solid fa-wifi mr-1" />Subscription</p>
          <p className="finance-strip-value text-blue-600 dark:text-blue-400">{fmt(summary?.subscription_revenue)}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="tab-bar">
        {TABS.map(({ key, label, icon }) => (
          <button key={key} onClick={() => setTab(key)}
            className={`tab-btn ${tab === key ? 'tab-btn-active' : 'tab-btn-inactive'}`}>
            <i className={`fa-solid ${icon}`} /> {label}
          </button>
        ))}
      </div>

      {/* Summary Tab */}
      {tab === 'summary' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { label: 'Total Income', val: fmt(summary?.total_income), icon: 'fa-arrow-trend-up', color: 'text-emerald-600' },
              { label: 'Total Expenses', val: fmt(summary?.total_expense), icon: 'fa-arrow-trend-down', color: 'text-red-500' },
              { label: 'Net Profit', val: fmt(summary?.net_profit), icon: 'fa-chart-pie', color: summary?.net_profit >= 0 ? 'text-emerald-600' : 'text-red-500' },
              { label: 'Subscription Revenue', val: fmt(summary?.subscription_revenue), icon: 'fa-wifi', color: 'text-blue-600' },
              { label: 'Pending Expenses', val: fmt(summary?.pending_expenses), icon: 'fa-hourglass-half', color: 'text-amber-600' },
              { label: 'Fund Accounts', val: (accountsData ?? []).length, icon: 'fa-building-columns', color: 'text-purple-600' },
            ].map((item) => (
              <div key={item.label} className="glass-card p-4">
                <div className="flex items-center gap-2 mb-1">
                  <i className={`fa-solid ${item.icon} text-sm text-gray-400`} />
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">{item.label}</p>
                </div>
                <p className={`text-xl font-black ${item.color}`}>{item.val}</p>
              </div>
            ))}
          </div>
          {/* Fund Accounts */}
          <div className="glass-card overflow-hidden">
            <div className="card-header">
              <h3 className="card-title"><i className="fa-solid fa-building-columns text-brandRed" /> Fund Account Balances</h3>
            </div>
            <div className="divide-y divide-gray-50 dark:divide-gray-700/50">
              {(accountsData ?? []).length === 0 ? (
                <div className="empty-state py-8">
                  <i className="empty-icon fa-solid fa-building-columns" />
                  <p className="empty-text">No fund accounts yet</p>
                </div>
              ) : (accountsData ?? []).map((a: any) => (
                <div key={a.id} className="px-5 py-3 flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-sm text-gray-800 dark:text-gray-200">{a.name}</p>
                    <p className="text-xs text-gray-400 capitalize">{a.account_type.replace('_', ' ')}{a.bank_name ? ` — ${a.bank_name}` : ''}</p>
                  </div>
                  <span className={`font-black text-sm ${a.balance >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                    {fmt(a.balance)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Income Tab */}
      {tab === 'income' && (
        <div className="glass-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th><th>Category</th><th>Amount</th><th>Reference</th><th>Status</th><th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {(incomeData?.items ?? []).length === 0 ? (
                  <tr><td colSpan={6} className="text-center text-gray-400 py-10">No income records yet</td></tr>
                ) : (incomeData?.items ?? []).map((i: any) => (
                  <tr key={i.id}>
                    <td className="text-xs text-gray-500">{formatDate(i.income_date, language)}</td>
                    <td className="font-semibold capitalize">{i.category.replace('_', ' ')}</td>
                    <td className="font-bold text-emerald-600">{fmt(i.amount)}</td>
                    <td className="text-xs text-gray-400">{i.reference || '—'}</td>
                    <td><span className={`px-2 py-0.5 rounded-full text-xs font-bold ${STATUS_STYLE[i.status]}`}>{i.status}</span></td>
                    <td>
                      {i.status === 'pending' && (
                        <button onClick={() => approveMutation.mutate({ type: 'income', id: i.id })}
                          className="text-xs font-bold text-emerald-600 hover:underline">Approve</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {(incomeData?.total ?? 0) > FIN_PAGE_SIZE && (() => {
            const totalPages = Math.ceil(incomeData.total / FIN_PAGE_SIZE);
            return (
              <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 dark:border-gray-700">
                <span className="text-xs text-gray-500">Page {incomePage} of {totalPages} · {incomeData.total} total</span>
                <div className="flex items-center gap-1">
                  <button onClick={() => setIncomePage(p => Math.max(1, p - 1))} disabled={incomePage === 1} className="px-2 py-1 rounded text-xs font-semibold text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40">‹ Prev</button>
                  <button onClick={() => setIncomePage(p => Math.min(totalPages, p + 1))} disabled={incomePage === totalPages} className="px-2 py-1 rounded text-xs font-semibold text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40">Next ›</button>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* Expense Tab */}
      {tab === 'expense' && (
        <div className="glass-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th><th>Category</th><th>Amount</th><th>Description</th><th>Status</th><th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {(expenseData?.items ?? []).length === 0 ? (
                  <tr><td colSpan={6} className="text-center text-gray-400 py-10">No expense records yet</td></tr>
                ) : (expenseData?.items ?? []).map((e: any) => (
                  <tr key={e.id}>
                    <td className="text-xs text-gray-500">{formatDate(e.expense_date, language)}</td>
                    <td className="font-semibold capitalize">{e.category.replace('_', ' ')}</td>
                    <td className="font-bold text-red-500">{fmt(e.amount)}</td>
                    <td className="text-xs text-gray-500 max-w-xs truncate">{e.description || '—'}</td>
                    <td><span className={`px-2 py-0.5 rounded-full text-xs font-bold ${STATUS_STYLE[e.status]}`}>{e.status}</span></td>
                    <td>
                      {e.status === 'pending' && (
                        <button onClick={() => approveMutation.mutate({ type: 'expense', id: e.id })}
                          className="text-xs font-bold text-emerald-600 hover:underline">Approve</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {(expenseData?.total ?? 0) > FIN_PAGE_SIZE && (() => {
            const totalPages = Math.ceil(expenseData.total / FIN_PAGE_SIZE);
            return (
              <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 dark:border-gray-700">
                <span className="text-xs text-gray-500">Page {expensePage} of {totalPages} · {expenseData.total} total</span>
                <div className="flex items-center gap-1">
                  <button onClick={() => setExpensePage(p => Math.max(1, p - 1))} disabled={expensePage === 1} className="px-2 py-1 rounded text-xs font-semibold text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40">‹ Prev</button>
                  <button onClick={() => setExpensePage(p => Math.min(totalPages, p + 1))} disabled={expensePage === totalPages} className="px-2 py-1 rounded text-xs font-semibold text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40">Next ›</button>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* Accounts Tab */}
      {tab === 'accounts' && (
        <div className="glass-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr><th>Name</th><th>Type</th><th>Bank / Number</th><th>Balance</th><th>Status</th></tr>
              </thead>
              <tbody>
                {(accountsData ?? []).length === 0 ? (
                  <tr><td colSpan={5} className="text-center text-gray-400 py-10">No accounts yet</td></tr>
                ) : (accountsData ?? []).map((a: any) => (
                  <tr key={a.id}>
                    <td className="font-semibold">{a.name}</td>
                    <td className="capitalize text-xs">{a.account_type.replace('_', ' ')}</td>
                    <td className="text-xs text-gray-500">{a.bank_name || ''} {a.account_number ? `· ${a.account_number}` : ''}</td>
                    <td className={`font-black ${a.balance >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>{fmt(a.balance)}</td>
                    <td><span className={`px-2 py-0.5 rounded-full text-xs font-bold ${a.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>{a.is_active ? 'Active' : 'Inactive'}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Transactions Tab */}
      {tab === 'transactions' && (
        <div className="glass-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr><th>Date</th><th>Type</th><th>Amount</th><th>Balance After</th><th>Description</th><th>By</th></tr>
              </thead>
              <tbody>
                {(txData?.items ?? []).length === 0 ? (
                  <tr><td colSpan={6} className="text-center text-gray-400 py-10">No transactions yet</td></tr>
                ) : (txData?.items ?? []).map((t: any) => (
                  <tr key={t.id}>
                    <td className="text-xs text-gray-500">{formatDate(t.transaction_date, language)}</td>
                    <td>
                      <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${t.transaction_type === 'credit' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-600'}`}>
                        {t.transaction_type}
                      </span>
                    </td>
                    <td className={`font-bold ${t.transaction_type === 'credit' ? 'text-emerald-600' : 'text-red-500'}`}>{fmt(t.amount)}</td>
                    <td className="font-semibold">{fmt(t.balance_after)}</td>
                    <td className="text-xs text-gray-500 max-w-xs truncate">{t.description || '—'}</td>
                    <td className="text-xs text-gray-400">{t.created_by_name || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {(txData?.total ?? 0) > FIN_PAGE_SIZE && (() => {
            const totalPages = Math.ceil(txData.total / FIN_PAGE_SIZE);
            return (
              <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 dark:border-gray-700">
                <span className="text-xs text-gray-500">Page {txPage} of {totalPages} · {txData.total} total</span>
                <div className="flex items-center gap-1">
                  <button onClick={() => setTxPage(p => Math.max(1, p - 1))} disabled={txPage === 1} className="px-2 py-1 rounded text-xs font-semibold text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40">‹ Prev</button>
                  <button onClick={() => setTxPage(p => Math.min(totalPages, p + 1))} disabled={txPage === totalPages} className="px-2 py-1 rounded text-xs font-semibold text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40">Next ›</button>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* Income Modal */}
      <Modal isOpen={modal === 'income'} onClose={() => setModal(null)} title="Record Income" size="md">
        <div className="space-y-4">
          <div>
            <label className="form-label">Category *</label>
            <select className="form-input" value={incomeForm.category}
              onChange={(e) => setIncomeForm(f => ({ ...f, category: e.target.value }))}>
              {INCOME_CATS.map(c => <option key={c} value={c}>{c.replace('_', ' ')}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Amount (৳) *</label>
            <input className="form-input" type="number" min={0} step={0.01} value={incomeForm.amount}
              onChange={(e) => setIncomeForm(f => ({ ...f, amount: parseFloat(e.target.value) || 0 }))} />
          </div>
          <div>
            <label className="form-label">Date *</label>
            <input className="form-input" type="date" value={incomeForm.income_date}
              onChange={(e) => setIncomeForm(f => ({ ...f, income_date: e.target.value }))} />
          </div>
          <div>
            <label className="form-label">Fund Account</label>
            <select className="form-input" value={incomeForm.fund_account_id}
              onChange={(e) => setIncomeForm(f => ({ ...f, fund_account_id: e.target.value }))}>
              <option value="">— None —</option>
              {(accountsData ?? []).map((a: any) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Description</label>
            <input className="form-input" type="text" value={incomeForm.description}
              onChange={(e) => setIncomeForm(f => ({ ...f, description: e.target.value }))} />
          </div>
          <div>
            <label className="form-label">Reference</label>
            <input className="form-input" type="text" value={incomeForm.reference}
              onChange={(e) => setIncomeForm(f => ({ ...f, reference: e.target.value }))} />
          </div>
          <div className="flex gap-3 pt-1">
            <button onClick={() => setModal(null)} className="flex-1 btn-secondary">Cancel</button>
            <button onClick={() => incomeMutation.mutate(incomeForm)} disabled={incomeMutation.isPending}
              className="flex-1 btn-primary">
              {incomeMutation.isPending ? <i className="fa-solid fa-spinner fa-spin" /> : 'Save'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Expense Modal */}
      <Modal isOpen={modal === 'expense'} onClose={() => setModal(null)} title="Record Expense" size="md">
        <div className="space-y-4">
          <div>
            <label className="form-label">Category *</label>
            <select className="form-input" value={expenseForm.category}
              onChange={(e) => setExpenseForm(f => ({ ...f, category: e.target.value }))}>
              {EXPENSE_CATS.map(c => <option key={c} value={c}>{c.replace('_', ' ')}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Amount (৳) *</label>
            <input className="form-input" type="number" min={0} step={0.01} value={expenseForm.amount}
              onChange={(e) => setExpenseForm(f => ({ ...f, amount: parseFloat(e.target.value) || 0 }))} />
          </div>
          <div>
            <label className="form-label">Date *</label>
            <input className="form-input" type="date" value={expenseForm.expense_date}
              onChange={(e) => setExpenseForm(f => ({ ...f, expense_date: e.target.value }))} />
          </div>
          <div>
            <label className="form-label">Fund Account</label>
            <select className="form-input" value={expenseForm.fund_account_id}
              onChange={(e) => setExpenseForm(f => ({ ...f, fund_account_id: e.target.value }))}>
              <option value="">— None —</option>
              {(accountsData ?? []).map((a: any) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Description</label>
            <input className="form-input" type="text" value={expenseForm.description}
              onChange={(e) => setExpenseForm(f => ({ ...f, description: e.target.value }))} />
          </div>
          <div>
            <label className="form-label">Receipt Number</label>
            <input className="form-input" type="text" value={expenseForm.receipt_number}
              onChange={(e) => setExpenseForm(f => ({ ...f, receipt_number: e.target.value }))} />
          </div>
          <div className="flex gap-3 pt-1">
            <button onClick={() => setModal(null)} className="flex-1 btn-secondary">Cancel</button>
            <button onClick={() => expenseMutation.mutate(expenseForm)} disabled={expenseMutation.isPending}
              className="flex-1 btn-primary">
              {expenseMutation.isPending ? <i className="fa-solid fa-spinner fa-spin" /> : 'Save'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Partners Tab */}
      {tab === 'partners' && (
        <div className="space-y-4">
          <div className="glass-card p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-gray-600 dark:text-gray-300">Ownership Distribution</span>
              <span className="text-xs font-bold text-gray-500">{(100 - totalOwnership).toFixed(1)}% unallocated</span>
            </div>
            <div className="h-3 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden flex">
              {(partnersData?.items ?? []).filter(p => p.status === 'active' && p.ownership_pct > 0).map((p, i) => {
                const colors = ['bg-brandRed', 'bg-blue-500', 'bg-emerald-500', 'bg-amber-500', 'bg-purple-500'];
                return (
                  <div key={p.id} title={`${p.name}: ${p.ownership_pct}%`}
                    className={`${colors[i % colors.length]} h-full`}
                    style={{ width: `${p.ownership_pct}%` }} />
                );
              })}
            </div>
            <div className="flex flex-wrap gap-3 mt-2">
              {(partnersData?.items ?? []).filter(p => p.status === 'active').map((p, i) => {
                const colors = ['text-brandRed', 'text-blue-500', 'text-emerald-500', 'text-amber-500', 'text-purple-500'];
                return <span key={p.id} className={`text-[10px] font-bold ${colors[i % colors.length]}`}>{p.name}: {p.ownership_pct}%</span>;
              })}
            </div>
          </div>
          <div className="relative">
            <i className="fa-solid fa-search absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
            <input className="form-input icon-input" placeholder="Search partners..." value={partnerSearch}
              onChange={e => setPartnerSearch(e.target.value)} />
          </div>
          <div className="glass-card overflow-hidden">
            {loadingPartners ? (
              <div className="flex items-center justify-center h-40"><i className="fa-solid fa-spinner fa-spin text-brandRed text-2xl" /></div>
            ) : (partnersData?.items ?? []).length === 0 ? (
              <div className="text-center py-16 text-gray-400">
                <i className="fa-solid fa-handshake text-4xl mb-3 block" />
                <p className="font-semibold">No partners yet</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="data-table">
                  <thead><tr>
                    <th>Partner</th><th>Contact</th><th>Ownership</th><th>Investment</th><th>Status</th><th>Actions</th>
                  </tr></thead>
                  <tbody>
                    {(partnersData?.items ?? []).map((p) => (
                      <tr key={p.id}>
                        <td>
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-full bg-brandRed flex items-center justify-center text-white text-xs font-black shrink-0">
                              {p.name.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <p className="font-bold text-sm">{p.name}</p>
                              {p.nid && <p className="text-[10px] text-gray-400">NID: {p.nid}</p>}
                            </div>
                          </div>
                        </td>
                        <td>
                          <p className="text-sm">{p.phone || '—'}</p>
                          <p className="text-xs text-gray-400">{p.email || ''}</p>
                        </td>
                        <td>
                          <div className="flex items-center gap-2">
                            <div className="h-2 w-20 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                              <div className="h-full bg-brandRed rounded-full" style={{ width: `${p.ownership_pct}%` }} />
                            </div>
                            <span className="font-black text-sm">{p.ownership_pct}%</span>
                          </div>
                        </td>
                        <td className="font-bold text-emerald-600">{fmt(p.investment_amount)}</td>
                        <td>
                          <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-bold ${
                            p.status === 'active' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                            : 'bg-gray-100 text-gray-500 dark:bg-gray-700'
                          }`}>{p.status}</span>
                        </td>
                        <td>
                          <div className="flex items-center gap-1">
                            <button onClick={() => { setSelectedPartner(p); setPartnerForm({ name: p.name, phone: p.phone || '', email: p.email || '', address: p.address || '', nid: p.nid || '', ownership_pct: p.ownership_pct, investment_amount: p.investment_amount, status: p.status, notes: p.notes || '' }); setModal('partner_edit'); }} className="btn-icon-blue"><i className="fa-solid fa-pen text-xs" /></button>
                            <button onClick={() => { setSelectedPartner(p); setNewOwnership({ pct: p.ownership_pct, reason: '' }); setModal('partner_ownership'); }} className="btn-icon-amber"><i className="fa-solid fa-percent text-xs" /></button>
                            <button onClick={() => { setSelectedPartner(p); setModal('partner_history'); }} className="btn-icon-purple"><i className="fa-solid fa-clock-rotate-left text-xs" /></button>
                            <button onClick={() => partnerStatusMutation.mutate({ id: p.id, action: p.status === 'active' ? 'deactivate' : 'activate' })}
                              className={p.status === 'active' ? 'btn-icon-gray' : 'btn-icon-emerald'}>
                              <i className={`fa-solid ${p.status === 'active' ? 'fa-ban' : 'fa-circle-check'} text-xs`} />
                            </button>
                            <button onClick={() => handlePartnerDelete(p)} className="btn-icon-red"><i className="fa-solid fa-trash text-xs" /></button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Partner Create/Edit Modal */}
      <Modal
        isOpen={modal === 'partner_create' || modal === 'partner_edit'}
        onClose={() => { setModal(null); setSelectedPartner(null); }}
        title={modal === 'partner_create' ? 'Add Partner' : 'Edit Partner'}
        size="lg"
      >
        <div className="space-y-4">
          {[
            { label: 'Full Name *', key: 'name', type: 'text' },
            { label: 'Phone', key: 'phone', type: 'text' },
            { label: 'Email', key: 'email', type: 'email' },
            { label: 'NID Number', key: 'nid', type: 'text' },
            { label: 'Investment Amount (৳)', key: 'investment_amount', type: 'number' },
          ].map(({ label, key, type }) => (
            <div key={key}>
              <label className="form-label">{label}</label>
              <input className="form-input" type={type} value={(partnerForm as any)[key]}
                onChange={(e) => setPartnerForm(f => ({ ...f, [key]: type === 'number' ? parseFloat(e.target.value) || 0 : e.target.value }))} />
            </div>
          ))}
          {modal === 'partner_create' && (() => {
            const wouldExceed = partnerForm.ownership_pct + totalOwnership > 100;
            return (
              <div>
                <label className="form-label">Ownership % *</label>
                <input
                  className={`form-input ${wouldExceed ? 'border-red-400 focus:ring-red-400' : ''}`}
                  type="number" min={0} max={100} step={0.1} value={partnerForm.ownership_pct}
                  onChange={(e) => setPartnerForm(f => ({ ...f, ownership_pct: parseFloat(e.target.value) || 0 }))}
                />
                <p className={`text-xs mt-1 ${wouldExceed ? 'text-red-500 font-semibold' : 'text-gray-400'}`}>
                  {wouldExceed
                    ? `⚠ Total would be ${(totalOwnership + partnerForm.ownership_pct).toFixed(1)}% — exceeds 100%`
                    : `Current total: ${totalOwnership.toFixed(1)}% · Available: ${(100 - totalOwnership).toFixed(1)}%`}
                </p>
              </div>
            );
          })()}
          <div>
            <label className="form-label">Address</label>
            <textarea className="form-input" rows={2} value={partnerForm.address}
              onChange={(e) => setPartnerForm(f => ({ ...f, address: e.target.value }))} />
          </div>
          <div>
            <label className="form-label">Notes</label>
            <textarea className="form-input" rows={2} value={partnerForm.notes}
              onChange={(e) => setPartnerForm(f => ({ ...f, notes: e.target.value }))} />
          </div>
          <div className="flex gap-3 pt-1">
            <button onClick={() => { setModal(null); setSelectedPartner(null); }} className="flex-1 btn-secondary">Cancel</button>
            <button
              onClick={() => partnerSaveMutation.mutate(modal === 'partner_edit' ? { ...partnerForm, id: selectedPartner!.id } : partnerForm as any)}
              disabled={partnerSaveMutation.isPending || !partnerForm.name || (modal === 'partner_create' && partnerForm.ownership_pct + totalOwnership > 100)}
              className="flex-1 btn-primary">
              {partnerSaveMutation.isPending ? <i className="fa-solid fa-spinner fa-spin" /> : 'Save'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Ownership Update Modal */}
      {modal === 'partner_ownership' && selectedPartner && (() => {
        const otherOwnership = totalOwnership - selectedPartner.ownership_pct;
        const wouldExceed = newOwnership.pct + otherOwnership > 100;
        return (
          <Modal isOpen onClose={() => { setModal(null); setSelectedPartner(null); }} title="Update Ownership" size="sm">
            <div className="space-y-4">
              <p className="text-sm text-gray-500">Partner: <strong>{selectedPartner.name}</strong></p>
              <p className="text-sm text-gray-500">Current: <strong>{selectedPartner.ownership_pct}%</strong> · Others: <strong>{otherOwnership.toFixed(1)}%</strong></p>
              <div>
                <label className="form-label">New Ownership %</label>
                <input
                  className={`form-input ${wouldExceed ? 'border-red-400 focus:ring-red-400' : ''}`}
                  type="number" min={0} max={100} step={0.1}
                  value={newOwnership.pct}
                  onChange={(e) => setNewOwnership(s => ({ ...s, pct: parseFloat(e.target.value) || 0 }))}
                />
                {wouldExceed && (
                  <p className="text-xs text-red-500 mt-1 font-semibold">
                    ⚠ Total would be {(newOwnership.pct + otherOwnership).toFixed(1)}% — exceeds 100%
                  </p>
                )}
                {!wouldExceed && (
                  <p className="text-xs text-gray-400 mt-1">
                    Total after update: {(newOwnership.pct + otherOwnership).toFixed(1)}% · Remaining: {(100 - newOwnership.pct - otherOwnership).toFixed(1)}%
                  </p>
                )}
              </div>
              <div>
                <label className="form-label">Reason</label>
                <textarea className="form-input" rows={2} value={newOwnership.reason}
                  onChange={(e) => setNewOwnership(s => ({ ...s, reason: e.target.value }))} />
              </div>
              <div className="flex gap-3 pt-1">
                <button onClick={() => { setModal(null); setSelectedPartner(null); }} className="flex-1 btn-secondary">Cancel</button>
                <button
                  onClick={() => ownershipMutation.mutate({ id: selectedPartner.id, pct: newOwnership.pct, reason: newOwnership.reason })}
                  disabled={ownershipMutation.isPending || wouldExceed}
                  className="flex-1 btn-primary">
                  {ownershipMutation.isPending ? <i className="fa-solid fa-spinner fa-spin" /> : 'Update'}
                </button>
              </div>
            </div>
          </Modal>
        );
      })()}

      {/* Ownership History Modal */}
      {modal === 'partner_history' && selectedPartner && (
        <Modal isOpen onClose={() => { setModal(null); setSelectedPartner(null); }} title={`Ownership History — ${selectedPartner.name}`} size="md">
          <div className="space-y-3">
            {selectedPartner.ownership_history.length === 0 ? (
              <div className="empty-state">
                <i className="empty-icon fa-solid fa-clock-rotate-left" />
                <p className="empty-text">No ownership changes recorded</p>
              </div>
            ) : (
              selectedPartner.ownership_history.map((h) => (
                <div key={h.id} className="border border-gray-100 dark:border-gray-700 rounded-xl p-3">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-bold">{h.old_pct}% → <span className="text-brandRed">{h.new_pct}%</span></span>
                    <span className="text-xs text-gray-400">{formatDate(h.changed_at, language)}</span>
                  </div>
                  {h.reason && <p className="text-xs text-gray-500">{h.reason}</p>}
                  {h.changed_by_name && <p className="text-xs text-gray-400">By: {h.changed_by_name}</p>}
                </div>
              ))
            )}
            <button onClick={() => { setModal(null); setSelectedPartner(null); }} className="w-full btn-secondary mt-2">Close</button>
          </div>
        </Modal>
      )}

      {/* Account Modal */}
      <Modal isOpen={modal === 'account'} onClose={() => setModal(null)} title="Add Fund Account" size="md">
        <div className="space-y-4">
          <div>
            <label className="form-label">Account Name *</label>
            <input className="form-input" type="text" value={accountForm.name}
              onChange={(e) => setAccountForm(f => ({ ...f, name: e.target.value }))} />
          </div>
          <div>
            <label className="form-label">Type</label>
            <select className="form-input" value={accountForm.account_type}
              onChange={(e) => setAccountForm(f => ({ ...f, account_type: e.target.value }))}>
              {ACCOUNT_TYPES.map(t => <option key={t} value={t}>{t.replace('_', ' ')}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Bank Name</label>
            <input className="form-input" type="text" value={accountForm.bank_name}
              onChange={(e) => setAccountForm(f => ({ ...f, bank_name: e.target.value }))} />
          </div>
          <div>
            <label className="form-label">Account Number</label>
            <input className="form-input" type="text" value={accountForm.account_number}
              onChange={(e) => setAccountForm(f => ({ ...f, account_number: e.target.value }))} />
          </div>
          <div>
            <label className="form-label">Opening Balance (৳)</label>
            <input className="form-input" type="number" min={0} step={0.01} value={accountForm.balance}
              onChange={(e) => setAccountForm(f => ({ ...f, balance: parseFloat(e.target.value) || 0 }))} />
          </div>
          <div>
            <label className="form-label">Notes</label>
            <textarea className="form-input" rows={2} value={accountForm.notes}
              onChange={(e) => setAccountForm(f => ({ ...f, notes: e.target.value }))} />
          </div>
          <div className="flex gap-3 pt-1">
            <button onClick={() => setModal(null)} className="flex-1 btn-secondary">Cancel</button>
            <button onClick={() => accountMutation.mutate(accountForm)} disabled={accountMutation.isPending}
              className="flex-1 btn-primary">
              {accountMutation.isPending ? <i className="fa-solid fa-spinner fa-spin" /> : 'Save'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Fund Transfer Modal */}
      <Modal isOpen={modal === 'transfer'} onClose={() => setModal(null)} title="Transfer Between Accounts" size="md">
        {(() => {
          const fromAcct = (accountsData ?? []).find((a: any) => a.id === parseInt(transferForm.from_account_id));
          const transferAmt = parseFloat(transferForm.amount) || 0;
          const insufficientBalance = fromAcct && transferAmt > fromAcct.balance;
          const sameAccount = transferForm.from_account_id && transferForm.to_account_id && transferForm.from_account_id === transferForm.to_account_id;
          return (
            <div className="space-y-4">
              <div>
                <label className="form-label">From Account *</label>
                <select className="form-input" value={transferForm.from_account_id}
                  onChange={(e) => setTransferForm(f => ({ ...f, from_account_id: e.target.value }))}>
                  <option value="">— Select source —</option>
                  {(accountsData ?? []).map((a: any) => (
                    <option key={a.id} value={a.id}>{a.name} ({fmt(a.balance)})</option>
                  ))}
                </select>
                {fromAcct && (
                  <p className="text-xs text-gray-400 mt-1">Available: <strong className={fromAcct.balance <= 0 ? 'text-red-500' : 'text-emerald-600'}>{fmt(fromAcct.balance)}</strong></p>
                )}
              </div>
              <div>
                <label className="form-label">To Account *</label>
                <select className="form-input" value={transferForm.to_account_id}
                  onChange={(e) => setTransferForm(f => ({ ...f, to_account_id: e.target.value }))}>
                  <option value="">— Select destination —</option>
                  {(accountsData ?? []).filter((a: any) => a.id !== parseInt(transferForm.from_account_id)).map((a: any) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
                {sameAccount && <p className="text-xs text-red-500 mt-1">Source and destination cannot be the same account.</p>}
              </div>
              <div>
                <label className="form-label">Amount (৳) *</label>
                <input
                  className={`form-input ${insufficientBalance ? 'border-red-400 focus:ring-red-400' : ''}`}
                  type="number" min={0.01} step={0.01} value={transferForm.amount}
                  onChange={(e) => setTransferForm(f => ({ ...f, amount: e.target.value }))}
                />
                {insufficientBalance && (
                  <p className="text-xs text-red-500 mt-1 font-semibold">
                    ⚠ Amount exceeds available balance of {fmt(fromAcct!.balance)}
                  </p>
                )}
              </div>
              <div>
                <label className="form-label">Date *</label>
                <input className="form-input" type="date" value={transferForm.transaction_date}
                  onChange={(e) => setTransferForm(f => ({ ...f, transaction_date: e.target.value }))} />
              </div>
              <div>
                <label className="form-label">Description</label>
                <input className="form-input" type="text" value={transferForm.description}
                  onChange={(e) => setTransferForm(f => ({ ...f, description: e.target.value }))} />
              </div>
              <div className="flex gap-3 pt-1">
                <button onClick={() => setModal(null)} className="flex-1 btn-secondary">Cancel</button>
                <button
                  onClick={() => transferMutation.mutate(transferForm)}
                  disabled={transferMutation.isPending || !transferForm.from_account_id || !transferForm.to_account_id || !transferForm.amount || !!insufficientBalance || !!sameAccount}
                  className="flex-1 btn-primary">
                  {transferMutation.isPending ? <i className="fa-solid fa-spinner fa-spin" /> : 'Transfer'}
                </button>
              </div>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
}
