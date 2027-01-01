'use client';

import { useState, useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { useAppStore } from '@/store/store';
import { formatCurrency, formatDate, localDate } from '@/lib/utils';
import Breadcrumb from '@/components/ui/Breadcrumb';
import ExportButtons from '@/components/ui/ExportButtons';

interface Customer {
  id: number;
  customer_id: string;
  name: string;
  phone: string;
  address: string;
  area?: string;
  credit_balance?: number;
}

interface IncomeRecord {
  id: number;
  category: string;
  amount: number;
  description?: string;
  income_date: string;
  status: string;
  created_by_name?: string;
  created_at: string;
}

const EMPTY_FORM = {
  amount: '',
  payment_date: localDate(),
  payment_method: 'cash',
  notes: '',
};

const PAGE_SIZE = 25;

export default function AdvancePaymentsPage() {
  const qc = useQueryClient();
  const { language } = useAppStore();
  const fmt = (n?: number) => formatCurrency(n ?? 0, language);

  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [histPage, setHistPage] = useState(1);

  // Customer search
  const { data: customerResults, isFetching: searchingCustomers } = useQuery<{ items: Customer[] }>({
    queryKey: ['customer-search-advance', customerSearch],
    queryFn: async () => (await api.get(`/customers?search=${encodeURIComponent(customerSearch)}&limit=8`)).data,
    enabled: customerSearch.trim().length >= 2,
    staleTime: 10_000,
  });

  // Advance payment history (all, paginated)
  const { data: histData, isFetching: loadingHist } = useQuery<{ total: number; items: IncomeRecord[] }>({
    queryKey: ['advance-payment-history', histPage],
    queryFn: async () =>
      (await api.get(`/finance/income?category=advance_payment&limit=${PAGE_SIZE}&skip=${(histPage - 1) * PAGE_SIZE}`)).data,
    staleTime: 30_000,
  });

  const handleSelectCustomer = useCallback((c: Customer) => {
    setSelectedCustomer(c);
    setCustomerSearch('');
    setSuccessMsg('');
    setErrorMsg('');
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer) return;
    const amount = parseFloat(form.amount);
    if (isNaN(amount) || amount <= 0) {
      setErrorMsg('Amount must be greater than 0');
      return;
    }
    setSaving(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await api.post(`/customers/${selectedCustomer.id}/advance-payment`, {
        amount,
        payment_date: form.payment_date,
        notes: form.notes || undefined,
      });
      const newBalance = res.data?.credit_balance ?? 0;
      setSelectedCustomer((prev) => prev ? { ...prev, credit_balance: newBalance } : prev);
      setSuccessMsg(`Advance payment of ${fmt(amount)} recorded. New credit balance: ${fmt(newBalance)}`);
      setForm({ ...EMPTY_FORM });
      qc.invalidateQueries({ queryKey: ['advance-payment-history'] });
      qc.invalidateQueries({ queryKey: ['customers'] });
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.detail ?? 'Failed to record advance payment');
    } finally {
      setSaving(false);
    }
  };

  const totalPages = Math.ceil((histData?.total ?? 0) / PAGE_SIZE);

  return (
    <div className="space-y-6 fade-in">
      <Breadcrumb items={[{ label: language === 'bn' ? 'অগ্রিম পেমেন্ট' : 'Advance Payments' }]} />

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-gray-900 dark:text-white">
            {language === 'bn' ? 'অগ্রিম পেমেন্ট' : 'Advance Payments'}
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {language === 'bn'
              ? 'গ্রাহকের ক্রেডিট ব্যালেন্সে অগ্রিম পেমেন্ট যোগ করুন'
              : 'Record advance payments to customer credit balances'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Record Payment Form */}
        <div className="glass-card p-6 space-y-4">
          <h2 className="text-base font-black text-gray-900 dark:text-white">
            {language === 'bn' ? 'পেমেন্ট রেকর্ড করুন' : 'Record Advance Payment'}
          </h2>

          {/* Customer Search */}
          {!selectedCustomer ? (
            <div>
              <label className="block text-xs font-bold text-gray-500 mb-1.5">
                {language === 'bn' ? 'গ্রাহক খুঁজুন' : 'Search Customer'}
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  placeholder={language === 'bn' ? 'নাম, ফোন বা আইডি দিন...' : 'Name, phone, or customer ID...'}
                  className="input-field w-full pl-9"
                />
                <i className="fa-solid fa-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
                {searchingCustomers && (
                  <i className="fa-solid fa-spinner fa-spin absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
                )}
              </div>
              {customerSearch.trim().length >= 2 && customerResults && (
                <div className="mt-1 border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden shadow-lg bg-white dark:bg-darkCard">
                  {(customerResults.items ?? []).length === 0 ? (
                    <p className="px-4 py-3 text-sm text-gray-500">No customers found</p>
                  ) : (
                    (customerResults.items ?? []).map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handleSelectCustomer(c)}
                        className="w-full text-left px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-700 border-b border-gray-100 dark:border-gray-700 last:border-0 transition-colors"
                      >
                        <p className="font-bold text-sm text-gray-900 dark:text-white">{c.name}</p>
                        <p className="text-xs text-gray-500">{c.customer_id} · {c.phone}</p>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-start justify-between p-3 bg-emerald-50 dark:bg-emerald-900/20 rounded-xl border border-emerald-200 dark:border-emerald-700">
              <div>
                <p className="font-black text-gray-900 dark:text-white text-sm">{selectedCustomer.name}</p>
                <p className="text-xs text-gray-500">{selectedCustomer.customer_id} · {selectedCustomer.phone}</p>
                <p className="text-xs text-emerald-700 dark:text-emerald-400 font-bold mt-1">
                  Credit Balance: {fmt(selectedCustomer.credit_balance ?? 0)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => { setSelectedCustomer(null); setSuccessMsg(''); setErrorMsg(''); }}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 text-sm"
              >
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
          )}

          {selectedCustomer && (
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-gray-500 mb-1">
                  {language === 'bn' ? 'পরিমাণ (৳)' : 'Amount (৳)'}
                </label>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  required
                  value={form.amount}
                  onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
                  className="input-field w-full"
                  placeholder="0.00"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-500 mb-1">
                  {language === 'bn' ? 'তারিখ' : 'Payment Date'}
                </label>
                <input
                  type="date"
                  required
                  value={form.payment_date}
                  onChange={(e) => setForm((f) => ({ ...f, payment_date: e.target.value }))}
                  className="input-field w-full"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-500 mb-1">
                  {language === 'bn' ? 'নোট' : 'Notes (optional)'}
                </label>
                <input
                  type="text"
                  value={form.notes}
                  onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                  className="input-field w-full"
                  placeholder={language === 'bn' ? 'অতিরিক্ত তথ্য...' : 'Any additional notes...'}
                />
              </div>

              {errorMsg && (
                <p className="text-sm text-red-600 dark:text-red-400 font-semibold">{errorMsg}</p>
              )}
              {successMsg && (
                <p className="text-sm text-emerald-600 dark:text-emerald-400 font-semibold">{successMsg}</p>
              )}

              <button
                type="submit"
                disabled={saving}
                className="btn-primary w-full disabled:opacity-50"
              >
                {saving ? (
                  <><i className="fa-solid fa-spinner fa-spin mr-2" />{language === 'bn' ? 'সংরক্ষণ হচ্ছে...' : 'Saving...'}</>
                ) : (
                  <><i className="fa-solid fa-wallet mr-2" />{language === 'bn' ? 'অগ্রিম পেমেন্ট রেকর্ড করুন' : 'Record Advance Payment'}</>
                )}
              </button>
            </form>
          )}
        </div>

        {/* Info panel */}
        <div className="glass-card p-6 space-y-3">
          <h2 className="text-base font-black text-gray-900 dark:text-white">
            {language === 'bn' ? 'অগ্রিম পেমেন্ট সম্পর্কে' : 'About Advance Payments'}
          </h2>
          <ul className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
            <li className="flex gap-2">
              <i className="fa-solid fa-circle-check text-emerald-500 mt-0.5 shrink-0" />
              <span>Advance payments add to the customer&apos;s <strong>credit balance</strong>.</span>
            </li>
            <li className="flex gap-2">
              <i className="fa-solid fa-circle-check text-emerald-500 mt-0.5 shrink-0" />
              <span>Credit is automatically applied when the next invoice is generated.</span>
            </li>
            <li className="flex gap-2">
              <i className="fa-solid fa-circle-check text-emerald-500 mt-0.5 shrink-0" />
              <span>The payment is recorded as income under the <em>advance_payment</em> category in Finance.</span>
            </li>
            <li className="flex gap-2">
              <i className="fa-solid fa-circle-info text-blue-500 mt-0.5 shrink-0" />
              <span>Credit reduces the final amount of future invoices, not past ones.</span>
            </li>
          </ul>
        </div>
      </div>

      {/* History Table */}
      <div className="glass-card">
        <div className="p-4 border-b border-gray-100 dark:border-gray-700 flex flex-wrap items-center gap-3 justify-between">
          <h2 className="font-black text-gray-900 dark:text-white">
            {language === 'bn' ? 'অগ্রিম পেমেন্ট ইতিহাস' : 'Advance Payment History'}
          </h2>
          <ExportButtons
            name="advance-payments"
            title="Advance Payments"
            headers={['Date', 'Customer', 'Recorded By', 'Status', 'Amount']}
            rows={(histData?.items ?? []).map((r) => [r.income_date, r.description?.replace('Advance payment for ', '') ?? '', r.created_by_name ?? '', r.status, r.amount])}
          />
          {histData && (
            <span className="text-xs text-gray-500 font-semibold">
              {histData.total} {language === 'bn' ? 'টি রেকর্ড' : 'records'}
            </span>
          )}
        </div>

        {loadingHist ? (
          <div className="flex items-center justify-center py-12">
            <i className="fa-solid fa-spinner fa-spin text-brandRed text-2xl" />
          </div>
        ) : (histData?.items ?? []).length === 0 ? (
          <div className="text-center py-12 text-gray-400">
            <i className="fa-solid fa-wallet text-4xl mb-3 opacity-30" />
            <p className="font-semibold">
              {language === 'bn' ? 'কোনো অগ্রিম পেমেন্ট পাওয়া যায়নি' : 'No advance payments found'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 dark:border-gray-700">
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 uppercase">Date</th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 uppercase">Customer</th>
                  <th className="px-4 py-3 text-right text-xs font-bold text-gray-500 uppercase">Amount</th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 uppercase">Recorded By</th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 uppercase">Status</th>
                </tr>
              </thead>
              <tbody>
                {(histData?.items ?? []).map((rec) => (
                  <tr key={rec.id} className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700/40 transition-colors">
                    <td className="px-4 py-3 text-xs text-gray-600 dark:text-gray-400">
                      {formatDate(rec.income_date, language)}
                    </td>
                    <td className="px-4 py-3 text-gray-800 dark:text-gray-200 font-semibold">
                      {rec.description?.replace('Advance payment for ', '') ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-black text-emerald-600 dark:text-emerald-400">
                      {fmt(rec.amount)}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-600 dark:text-gray-400">
                      {rec.created_by_name ?? '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400">
                        {rec.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="p-4 flex items-center justify-between border-t border-gray-100 dark:border-gray-700">
            <button
              onClick={() => setHistPage((p) => Math.max(1, p - 1))}
              disabled={histPage === 1}
              className="btn-secondary text-sm disabled:opacity-40"
            >
              <i className="fa-solid fa-chevron-left mr-1.5" /> Prev
            </button>
            <span className="text-xs text-gray-500 font-semibold">
              Page {histPage} of {totalPages}
            </span>
            <button
              onClick={() => setHistPage((p) => Math.min(totalPages, p + 1))}
              disabled={histPage === totalPages}
              className="btn-secondary text-sm disabled:opacity-40"
            >
              Next <i className="fa-solid fa-chevron-right ml-1.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
