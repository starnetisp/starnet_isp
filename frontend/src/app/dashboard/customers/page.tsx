'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { swalConfirm, swalSuccess, swalError } from '@/lib/swal';
import api from '@/lib/api';
import { useAppStore } from '@/store/store';
import en from '@/i18n/en';
import bn from '@/i18n/bn';
import { formatCurrency, formatDate, downloadCSV, downloadXLSX, downloadPDF, localDate } from '@/lib/utils';
import Breadcrumb from '@/components/ui/Breadcrumb';
import { StatusBadge } from '@/components/ui/Badge';
import CustomerModal from '@/components/customers/CustomerModal';
import CustomerDetailDrawer from '@/components/customers/CustomerDetailDrawer';
import type { Customer, Package, ApiListResponse } from '@/types';

export default function CustomersPage() {
  const { language } = useAppStore();
  const t = language === 'bn' ? bn : en;
  const qc = useQueryClient();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [areaFilter, setAreaFilter] = useState('');
  const [packageFilter, setPackageFilter] = useState('');
  const [sortField, setSortField] = useState('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [drawerCustomer, setDrawerCustomer] = useState<Customer | null>(null);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 20;

  const { data, isLoading } = useQuery<ApiListResponse<Customer>>({
    queryKey: ['customers', search, statusFilter, areaFilter, packageFilter, page, sortField, sortDir],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (statusFilter) params.set('status', statusFilter);
      if (areaFilter) params.set('area', areaFilter);
      if (packageFilter) params.set('package_id', packageFilter);
      params.set('limit', String(PAGE_SIZE));
      params.set('skip', String((page - 1) * PAGE_SIZE));
      params.set('sort_by', sortField);
      params.set('sort_dir', sortDir);
      return (await api.get(`/customers?${params}`)).data;
    },
  });

  const { data: packages } = useQuery<Package[]>({
    queryKey: ['packages'],
    queryFn: async () => (await api.get('/packages')).data,
  });

  const { data: areasData } = useQuery<ApiListResponse<Customer>>({
    queryKey: ['customers-areas'],
    queryFn: async () => (await api.get('/customers?limit=500')).data,
    staleTime: 5 * 60 * 1000,
  });

  const areas = Array.from(new Set((areasData?.items ?? []).map((c: Customer) => c.area ?? '').filter(Boolean))).sort();

  const handleDelete = async (c: Customer) => {
    const result = await swalConfirm({
      title: 'Delete Customer?',
      text: `"${c.name}" will be permanently deleted.`,
      confirmText: 'Yes, delete',
    });
    if (!result.isConfirmed) return;
    try {
      await api.delete(`/customers/${c.id}`);
      qc.invalidateQueries({ queryKey: ['customers'] });
      swalSuccess('Deleted!');
    } catch (err: any) {
      swalError('Cannot Delete', err.response?.data?.detail || 'Failed to delete customer');
    }
  };

  const openAdd = () => { setEditing(null); setModalOpen(true); };

  // Deep links from the header: ?q=<search> and ?new=1
  const router = useRouter();
  const params = useSearchParams();
  useEffect(() => {
    const q = params.get('q');
    const isNew = params.get('new');
    if (q === null && !isNew) return;
    if (q !== null) { setSearch(q); setPage(1); }
    if (isNew) openAdd();
    router.replace('/dashboard/customers', { scroll: false });
  }, [params]); // eslint-disable-line react-hooks/exhaustive-deps
  const openEdit = (c: Customer) => { setEditing(c); setModalOpen(true); };
  const openDetail = (c: Customer) => setDrawerCustomer(c);

  const handleSearchChange = (v: string) => { setSearch(v); setPage(1); };
  const handleFilterChange = (cb: () => void) => { cb(); setPage(1); };
  const handleStatusChange = (v: string) => { setStatusFilter(v); setPage(1); };

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDir('asc');
    }
    setPage(1);
  };

  const SortIcon = ({ field }: { field: string }) => {
    if (sortField !== field) return <i className="fa-solid fa-sort text-gray-300 ml-1 text-[9px]" />;
    return sortDir === 'asc'
      ? <i className="fa-solid fa-sort-up text-brandRed ml-1 text-[9px]" />
      : <i className="fa-solid fa-sort-down text-brandRed ml-1 text-[9px]" />;
  };

  const totalPages = Math.ceil((data?.total ?? 0) / PAGE_SIZE);

  const exportHeaders = ['ID', 'Name', 'Phone', 'Email', 'Area', 'Package', 'Speed', 'Monthly Fee', 'Status', 'Joined Date'];
  const getExportRows = () => (data?.items ?? []).map((c) => [
    c.customer_id, c.name, c.phone, c.email ?? '', c.area ?? '',
    c.package?.name ?? (c.package_id ? String(c.package_id) : ''),
    c.package?.speed ?? '',
    c.monthly_fee, c.status, c.joined_date ?? '',
  ]);

  const handleExportCSV = () => {
    const rows = getExportRows().map(r => r.map(String));
    downloadCSV(`customers-${localDate()}.csv`, [exportHeaders, ...rows]);
  };

  const handleExportXLSX = () => {
    downloadXLSX(`customers-${localDate()}`, exportHeaders, getExportRows(), 'Customers');
  };

  const handleExportPDF = () => {
    downloadPDF(`customers-${localDate()}`, exportHeaders, getExportRows(), 'Customers');
  };

  return (
    <div className="space-y-5 fade-in">
      <Breadcrumb items={[{ label: 'Dashboard', href: '/dashboard' }, { label: t.customers.title }]} />
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-gray-900 dark:text-white">{t.customers.title}</h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            <i className="fa-solid fa-circle-dot text-[8px] mr-1 text-emerald-500" />
            {data?.total ?? 0} customers found
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={handleExportCSV}
            className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors whitespace-nowrap"
            title="Export CSV">
            <i className="fa-solid fa-file-csv" /> CSV
          </button>
          <button onClick={handleExportXLSX}
            className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors whitespace-nowrap"
            title="Export Excel">
            <i className="fa-solid fa-file-excel" /> Excel
          </button>
          <button onClick={handleExportPDF}
            className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/50 transition-colors whitespace-nowrap"
            title="Export Excel">
            <i className="fa-solid fa-file-pdf" /> PDF
          </button>
          <button onClick={openAdd} className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-gradient-to-r from-brandRed to-red-700 text-white hover:from-red-700 hover:to-red-800 shadow-md shadow-red-200/40 dark:shadow-red-900/30 transition-all active:scale-95 whitespace-nowrap">
            <i className="fa-solid fa-plus" />{t.customers.add}
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="glass-card p-4 flex flex-col sm:flex-row sm:flex-wrap gap-3">
        <div className="relative flex-1 min-w-0 sm:min-w-[14rem]">
          <i className="fa-solid fa-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
          <input
            className="form-input icon-input"
            placeholder={t.customers.search}
            value={search} onChange={(e) => handleSearchChange(e.target.value)}
          />
        </div>
        <div className="relative sm:w-40">
          <i className="fa-solid fa-filter absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
          <select
            className="form-input icon-input appearance-none cursor-pointer"
            value={statusFilter} onChange={(e) => handleStatusChange(e.target.value)}>
            <option value="">{t.common.all}</option>
            <option value="active">{t.customers.active}</option>
            <option value="inactive">{t.customers.inactive}</option>
            <option value="suspended">{t.customers.suspended}</option>
          </select>
          <i className="fa-solid fa-chevron-down absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
        </div>
        <div className="relative sm:w-36">
          <i className="fa-solid fa-map-location-dot absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
          <select
            className="form-input icon-input appearance-none cursor-pointer"
            value={areaFilter} onChange={(e) => handleFilterChange(() => setAreaFilter(e.target.value))}>
            <option value="">All Areas</option>
            {areas.map((a: string) => <option key={a} value={a}>{a}</option>)}
          </select>
          <i className="fa-solid fa-chevron-down absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
        </div>
        <div className="relative sm:w-40">
          <i className="fa-solid fa-box absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
          <select
            className="form-input icon-input appearance-none cursor-pointer"
            value={packageFilter} onChange={(e) => handleFilterChange(() => setPackageFilter(e.target.value))}>
            <option value="">All Packages</option>
            {(packages ?? []).map((p: Package) => <option key={p.id} value={String(p.id)}>{p.name}</option>)}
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
                <th className="cursor-pointer select-none" onClick={() => handleSort('customer_id')}>
                  {t.customers.id}<SortIcon field="customer_id" />
                </th>
                <th className="cursor-pointer select-none" onClick={() => handleSort('name')}>
                  {t.customers.name}<SortIcon field="name" />
                </th>
                <th>{t.customers.phone}</th>
                <th className="cursor-pointer select-none" onClick={() => handleSort('area')}>
                  {t.customers.area}<SortIcon field="area" />
                </th>
                <th>{t.customers.package}</th>
                <th className="cursor-pointer select-none" onClick={() => handleSort('monthly_fee')}>
                  {t.customers.monthlyFee}<SortIcon field="monthly_fee" />
                </th>
                <th className="cursor-pointer select-none" onClick={() => handleSort('status')}>
                  {t.customers.status}<SortIcon field="status" />
                </th>
                <th>{t.common.actions}</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && (
                <tr><td colSpan={8} className="text-center py-10">
                  <i className="fa-solid fa-spinner fa-spin text-brandRed text-xl" />
                </td></tr>
              )}
              {!isLoading && (data?.items ?? []).length === 0 && (
                <tr><td colSpan={8} className="text-center py-10 text-gray-400">{t.common.noData}</td></tr>
              )}
              {(data?.items ?? []).map((c) => (
                <tr
                  key={c.id}
                  onClick={() => openDetail(c)}
                  className="cursor-pointer"
                >
                  <td className="font-mono text-xs font-bold text-brandRed">{c.customer_id}</td>
                  <td>
                    <div className="font-bold">{c.name}</div>
                    {c.email && <div className="text-xs text-gray-400">{c.email}</div>}
                  </td>
                  <td className="text-sm">{c.phone}</td>
                  <td className="text-sm text-gray-500">{c.area || '—'}</td>
                  <td className="text-xs">
                    {c.package ? (
                      <span className="font-semibold">{c.package.name}<br/>
                        <span className="text-gray-400">{c.package.speed}</span>
                      </span>
                    ) : '—'}
                  </td>
                  <td className="font-bold text-emerald-600">
                    {formatCurrency(c.monthly_fee, language)}
                  </td>
                  <td><StatusBadge status={c.status} /></td>
                  <td>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={(e) => { e.stopPropagation(); openEdit(c); }}
                        className="btn-icon-blue"
                        title={t.common.edit}
                        aria-label={`Edit customer ${c.name}`}
                      >
                        <i className="fa-solid fa-pen text-xs" />
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); handleDelete(c); }}
                        className="btn-icon-red"
                        title={t.common.delete}
                        aria-label={`Delete customer ${c.name}`}
                      >
                        <i className="fa-solid fa-trash text-xs" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 dark:border-gray-700">
            <span className="text-xs text-gray-500">
              Page {page} of {totalPages} · {data?.total ?? 0} total
            </span>
            <div className="flex items-center gap-1">
              <button onClick={() => setPage(1)} disabled={page === 1} aria-label="First page"
                className="px-2 py-1 rounded text-xs font-semibold text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40">
                «
              </button>
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} aria-label="Previous page"
                className="px-2 py-1 rounded text-xs font-semibold text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40">
                ‹
              </button>
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                const start = Math.max(1, Math.min(page - 2, totalPages - 4));
                const pg = start + i;
                return (
                  <button key={pg} onClick={() => setPage(pg)} aria-label={`Page ${pg}`} aria-current={pg === page ? 'page' : undefined}
                    className={`px-2.5 py-1 rounded text-xs font-bold transition-colors ${pg === page ? 'bg-brandRed text-white' : 'text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700'}`}>
                    {pg}
                  </button>
                );
              })}
              <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages} aria-label="Next page"
                className="px-2 py-1 rounded text-xs font-semibold text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40">
                ›
              </button>
              <button onClick={() => setPage(totalPages)} disabled={page === totalPages} aria-label="Last page"
                className="px-2 py-1 rounded text-xs font-semibold text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40">
                »
              </button>
            </div>
          </div>
        )}
      </div>

      <CustomerDetailDrawer
        customerId={drawerCustomer?.id ?? null}
        customer={drawerCustomer}
        onClose={() => setDrawerCustomer(null)}
        onEdit={(c) => { setEditing(c); setModalOpen(true); }}
        onSuccess={() => qc.invalidateQueries({ queryKey: ['customers'] })}
      />

      <CustomerModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        customer={editing}
        packages={packages ?? []}
        onSuccess={() => qc.invalidateQueries({ queryKey: ['customers'] })}
      />
    </div>
  );
}
