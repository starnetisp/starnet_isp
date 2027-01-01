'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bar, Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS, ArcElement, CategoryScale, LinearScale, BarElement,
  Title, Tooltip, Legend,
} from 'chart.js';
import api from '@/lib/api';
import { useAppStore } from '@/store/store';
import en from '@/i18n/en';
import bn from '@/i18n/bn';
import { formatCurrency, formatDate, getPaymentMethodColor, downloadCSV, downloadXLSX, localDate } from '@/lib/utils';
import Breadcrumb from '@/components/ui/Breadcrumb';
import Letterhead from '@/components/ui/Letterhead';
import { COMPANY_URL, DEVELOPER_URL } from '@/lib/brand';
import type { DashboardStats } from '@/types';

ChartJS.register(ArcElement, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

type Tab = 'summary' | 'revenue' | 'collection' | 'expense' | 'activity'
         | 'aging' | 'area' | 'performance'
         | 'customers' | 'packages' | 'reconciliation';

const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: 'summary',     label: 'Summary',      icon: 'fa-chart-pie' },
  { key: 'revenue',     label: 'Revenue',      icon: 'fa-money-bill-trend-up' },
  { key: 'collection',  label: 'Collection',   icon: 'fa-hand-holding-dollar' },
  { key: 'expense',     label: 'Expenses',     icon: 'fa-arrow-trend-down' },
  { key: 'activity',    label: 'Activity',     icon: 'fa-list-check' },
  { key: 'aging',       label: 'Due Aging',    icon: 'fa-clock-rotate-left' },
  { key: 'area',        label: 'Area Report',  icon: 'fa-map-location-dot' },
  { key: 'performance', label: 'Collectors',   icon: 'fa-people-carry-box' },
  { key: 'customers',   label: 'Customers',    icon: 'fa-users' },
  { key: 'packages',    label: 'Packages',     icon: 'fa-wifi' },
  { key: 'reconciliation', label: 'Reconcile', icon: 'fa-scale-balanced' },
];

export default function ReportsPage() {
  const { language } = useAppStore();
  const t = language === 'bn' ? bn : en;
  const [tab, setTab] = useState<Tab>('summary');
  const [exporting, setExporting] = useState(false);
  const [areaMY, setAreaMY] = useState(localDate().slice(0, 7));
  const [perfFrom, setPerfFrom] = useState(localDate(new Date(new Date().getFullYear(), new Date().getMonth(), 1)));
  const [perfTo, setPerfTo] = useState(localDate());
  const [packMY, setPackMY] = useState(localDate().slice(0, 7));
  const [reconFrom, setReconFrom] = useState(localDate(new Date(new Date().getFullYear(), new Date().getMonth(), 1)));
  const [reconTo, setReconTo] = useState(localDate());
  const [collectionFrom, setCollectionFrom] = useState(localDate(new Date(new Date().getFullYear(), new Date().getMonth(), 1)));
  const [collectionTo, setCollectionTo] = useState(localDate());
  const [expenseFrom, setExpenseFrom] = useState(localDate(new Date(new Date().getFullYear(), new Date().getMonth(), 1)));
  const [expenseTo, setExpenseTo] = useState(localDate());

  const fmt = (n?: number | null) => formatCurrency(n ?? 0, language);

  // ── Common data ──────────────────────────────────────────────────────────────
  const { data: stats } = useQuery<DashboardStats>({
    queryKey: ['dashboard-stats'],
    queryFn: async () => (await api.get('/dashboard/stats')).data,
  });

  const { data: chart } = useQuery<{ monthly_revenue: { month: string; revenue: number; invoices: number }[] }>({
    queryKey: ['revenue-chart'],
    queryFn: async () => (await api.get('/dashboard/revenue-chart')).data,
  });

  // ── Collection data ───────────────────────────────────────────────────────────
  const { data: payments, isLoading: loadingPayments } = useQuery<{ total: number; items: any[] }>({
    queryKey: ['report-payments', collectionFrom, collectionTo],
    queryFn: async () => (await api.get(`/payments?limit=500&from_date=${collectionFrom}&to_date=${collectionTo}`)).data,
    enabled: tab === 'collection',
  });

  // ── Expense data ─────────────────────────────────────────────────────────────
  const { data: expenses, isLoading: loadingExpenses } = useQuery<{ total: number; items: any[] }>({
    queryKey: ['report-expenses', expenseFrom, expenseTo],
    queryFn: async () => (await api.get(`/finance/expenses?limit=500&from_date=${expenseFrom}&to_date=${expenseTo}`)).data,
    enabled: tab === 'expense',
  });

  // ── Activity data ─────────────────────────────────────────────────────────────
  const { data: activityLogs, isLoading: loadingActivity } = useQuery<any[]>({
    queryKey: ['report-activity'],
    queryFn: async () => (await api.get('/dashboard/activity-logs?limit=200')).data,
    enabled: tab === 'activity',
  });

  // ── Finance summary (for expense totals) ──────────────────────────────────────
  const { data: financeSummary } = useQuery<any>({
    queryKey: ['finance-summary'],
    queryFn: async () => (await api.get('/finance/summary')).data,
    enabled: tab === 'expense' || tab === 'summary',
  });

  // ── New report queries ────────────────────────────────────────────────────────
  const { data: agingData, isLoading: loadingAging } = useQuery<any>({
    queryKey: ['report-aging'],
    queryFn: async () => (await api.get('/reports/due-aging')).data,
    enabled: tab === 'aging',
  });

  const { data: areaData, isLoading: loadingArea } = useQuery<any>({
    queryKey: ['report-area', areaMY],
    queryFn: async () => (await api.get(`/reports/area-collection?month_year=${areaMY}`)).data,
    enabled: tab === 'area',
  });

  const { data: perfData, isLoading: loadingPerf } = useQuery<any>({
    queryKey: ['report-perf', perfFrom, perfTo],
    queryFn: async () => (await api.get(`/reports/collector-performance?from_date=${perfFrom}&to_date=${perfTo}`)).data,
    enabled: tab === 'performance',
  });

  const { data: custData, isLoading: loadingCust } = useQuery<any>({
    queryKey: ['report-customers'],
    queryFn: async () => (await api.get('/customers?limit=500')).data,
    enabled: tab === 'customers',
  });

  const { data: packData, isLoading: loadingPack } = useQuery<any>({
    queryKey: ['report-packages', packMY],
    queryFn: async () => (await api.get(`/reports/package-summary?month_year=${packMY}`)).data,
    enabled: tab === 'packages',
  });

  const { data: reconData, isLoading: loadingRecon } = useQuery<any>({
    queryKey: ['report-recon', reconFrom, reconTo],
    queryFn: async () => (await api.get(`/reports/reconciliation?from_date=${reconFrom}&to_date=${reconTo}`)).data,
    enabled: tab === 'reconciliation',
  });

  // ── Export helpers ───────────────────────────────────────────────────────────
  const handlePrint = () => window.print();

  const handleExportPDF = async () => {
    setExporting(true);
    try {
      const html2pdf = (await import('html2pdf.js' as any)).default;
      const el = document.getElementById('report-print');
      if (!el) return;
      const root = document.documentElement;
      const wasDark = root.classList.contains('dark');
      const fix = document.createElement('style');
      fix.textContent = 'img { display: inline-block !important; }';
      document.head.appendChild(fix);
      root.classList.remove('dark');
      el.classList.add('exporting-pdf');
      const cards = Array.from(el.querySelectorAll('table[data-cards]'));
      cards.forEach((table) => table.removeAttribute('data-cards'));
      const oldWidth = el.style.width;
      el.style.width = '718px'; // A4 less the margins is 733px: anything wider is cut off
      try {
        const worker = html2pdf().set({
          margin: [10, 8, 12, 8],
          filename: `starnet-report-${tab}-${localDate()}.pdf`,
          image: { type: 'jpeg', quality: 0.95 },
          html2canvas: { scale: 2, useCORS: true },
          jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
          pagebreak: { mode: ['css', 'legacy'], avoid: ['tr', '.glass-card'] },
        }).from(el).toPdf();
        const pdf = await worker.get('pdf');
        // footer on every page
        const total = pdf.internal.getNumberOfPages();
        const w = pdf.internal.pageSize.getWidth();
        const h = pdf.internal.pageSize.getHeight();
        for (let i = 1; i <= total; i++) {
          pdf.setPage(i);
          pdf.setDrawColor(226, 232, 240);
          pdf.line(8, h - 9, w - 8, h - 9);
          pdf.setFontSize(8);
          pdf.setTextColor(100, 116, 139);
          pdf.text('StarNet Business OS - Computer generated', 8, h - 5);
          pdf.setTextColor(227, 24, 55);
          pdf.textWithLink('Developer: SUMON', w / 2 - 14, h - 5, { url: DEVELOPER_URL });
          pdf.textWithLink('Powered by ABO Enterprise', w / 2 + 18, h - 5, { url: COMPANY_URL });
          pdf.setTextColor(100, 116, 139);
          pdf.text(`Page ${i} of ${total}`, w - 8, h - 5, { align: 'right' });
        }
        await worker.save();
      } finally {
        el.classList.remove('exporting-pdf');
        el.style.width = oldWidth;
        cards.forEach((table) => table.setAttribute('data-cards', ''));
        root.classList.toggle('dark', wasDark);
        fix.remove();
      }
    } catch {
      // PDF export failed — setExporting(false) in finally resets the button
    } finally {
      setExporting(false);
    }
  };

  const handleExportCollectionCSV = () => {
    const headers = ['Customer', 'Invoice #', 'Amount', 'Method', 'Date'];
    const rows = paymentItems.map((p: any) => [
      p.customer_name ?? '', p.invoice_number ?? '', String(p.amount), p.payment_method, p.payment_date ?? '',
    ]);
    downloadCSV(`collection-${collectionFrom}-to-${collectionTo}.csv`, [headers, ...rows]);
  };
  const handleExportCollectionXLSX = () => {
    const headers = ['Customer', 'Invoice #', 'Amount', 'Method', 'Date'];
    const rows = paymentItems.map((p: any) => [p.customer_name ?? '', p.invoice_number ?? '', p.amount, p.payment_method, p.payment_date ?? '']);
    downloadXLSX(`collection-${collectionFrom}-to-${collectionTo}`, headers, rows, 'Collection');
  };

  const handleExportExpenseCSV = () => {
    const headers = ['Category', 'Description', 'Amount', 'Date', 'Status'];
    const rows = expenseItems.map((e: any) => [
      e.category.replace(/_/g, ' '), e.description ?? '', String(e.amount), e.expense_date ?? '', e.status,
    ]);
    downloadCSV(`expenses-${expenseFrom}-to-${expenseTo}.csv`, [headers, ...rows]);
  };
  const handleExportExpenseXLSX = () => {
    const headers = ['Category', 'Description', 'Amount', 'Date', 'Status'];
    const rows = expenseItems.map((e: any) => [e.category.replace(/_/g, ' '), e.description ?? '', e.amount, e.expense_date ?? '', e.status]);
    downloadXLSX(`expenses-${expenseFrom}-to-${expenseTo}`, headers, rows, 'Expenses');
  };

  const handleExportAgingCSV = () => {
    const headers = ['Bucket', 'Count', 'Total Due'];
    const rows = (agingData?.buckets ?? []).map((b: any) => [b.label, String(b.count), String(b.total_due)]);
    downloadCSV(`due-aging-${localDate()}.csv`, [headers, ...rows]);
  };
  const handleExportAgingXLSX = () => {
    const headers = ['Bucket', 'Count', 'Total Due'];
    const rows = (agingData?.buckets ?? []).map((b: any) => [b.label, b.count, b.total_due]);
    downloadXLSX(`due-aging-${localDate()}`, headers, rows, 'Due Aging');
  };

  const handleExportAreaCSV = () => {
    const headers = ['Area', 'Customers', 'Total Collected', 'Pending'];
    const rows = (areaData?.areas ?? []).map((a: any) => [a.area, String(a.customer_count ?? 0), String(a.total_collected ?? 0), String(a.pending ?? 0)]);
    downloadCSV(`area-report-${areaMY}.csv`, [headers, ...rows]);
  };
  const handleExportAreaXLSX = () => {
    const headers = ['Area', 'Customers', 'Total Collected', 'Pending'];
    const rows = (areaData?.areas ?? []).map((a: any) => [a.area, a.customer_count ?? 0, a.total_collected ?? 0, a.pending ?? 0]);
    downloadXLSX(`area-report-${areaMY}`, headers, rows, 'Area Report');
  };

  const handleExportPerfCSV = () => {
    const headers = ['Collector', 'Assigned', 'Collected', 'Failed', 'Total Amount'];
    const rows = (perfData?.collectors ?? []).map((c: any) => [c.name, String(c.assigned_count ?? 0), String(c.collected_count ?? 0), String(c.failed_count ?? 0), String(c.total_amount ?? 0)]);
    downloadCSV(`collector-performance-${perfFrom}-to-${perfTo}.csv`, [headers, ...rows]);
  };
  const handleExportPerfXLSX = () => {
    const headers = ['Collector', 'Assigned', 'Collected', 'Failed', 'Total Amount'];
    const rows = (perfData?.collectors ?? []).map((c: any) => [c.name, c.assigned_count ?? 0, c.collected_count ?? 0, c.failed_count ?? 0, c.total_amount ?? 0]);
    downloadXLSX(`collector-performance-${perfFrom}-to-${perfTo}`, headers, rows, 'Performance');
  };

  const handleExportCustCSV = () => {
    const headers = ['Customer ID', 'Name', 'Phone', 'Area', 'Package', 'Monthly Fee', 'Status', 'Joined'];
    const rows = (custData?.items ?? []).map((c: any) => [c.customer_id, c.name, c.phone, c.area ?? '', c.package?.name ?? '', String(c.monthly_fee), c.status, c.joined_date ?? '']);
    downloadCSV(`customers-report-${localDate()}.csv`, [headers, ...rows]);
  };
  const handleExportCustXLSX = () => {
    const headers = ['Customer ID', 'Name', 'Phone', 'Area', 'Package', 'Monthly Fee', 'Status', 'Joined'];
    const rows = (custData?.items ?? []).map((c: any) => [c.customer_id, c.name, c.phone, c.area ?? '', c.package?.name ?? '', c.monthly_fee, c.status, c.joined_date ?? '']);
    downloadXLSX(`customers-report-${localDate()}`, headers, rows, 'Customers');
  };

  const handleExportPackCSV = () => {
    const headers = ['Package', 'Speed', 'Subscribers', 'Revenue'];
    const rows = (packData?.packages ?? []).map((p: any) => [p.name, p.speed ?? '', String(p.subscriber_count ?? 0), String(p.revenue ?? 0)]);
    downloadCSV(`packages-report-${packMY}.csv`, [headers, ...rows]);
  };
  const handleExportPackXLSX = () => {
    const headers = ['Package', 'Speed', 'Subscribers', 'Revenue'];
    const rows = (packData?.packages ?? []).map((p: any) => [p.name, p.speed ?? '', p.subscriber_count ?? 0, p.revenue ?? 0]);
    downloadXLSX(`packages-report-${packMY}`, headers, rows, 'Packages');
  };

  const handleExportReconCSV = () => {
    const headers = ['Category', 'Amount'];
    const rows = [
      ['Total Invoiced', String(reconData?.total_invoiced ?? 0)],
      ['Total Collected', String(reconData?.total_collected ?? 0)],
      ['Outstanding', String(reconData?.outstanding ?? 0)],
    ];
    downloadCSV(`reconciliation-${reconFrom}-to-${reconTo}.csv`, [headers, ...rows]);
  };
  const handleExportReconXLSX = () => {
    const headers = ['Category', 'Amount'];
    const rows = [
      ['Total Invoiced', reconData?.total_invoiced ?? 0],
      ['Total Collected', reconData?.total_collected ?? 0],
      ['Outstanding', reconData?.outstanding ?? 0],
    ];
    downloadXLSX(`reconciliation-${reconFrom}-to-${reconTo}`, headers, rows, 'Reconciliation');
  };

  // ── Chart data ───────────────────────────────────────────────────────────────
  const barData = {
    labels: (chart?.monthly_revenue ?? []).map((d) => d.month),
    datasets: [{
      label: 'Revenue (৳)',
      data: (chart?.monthly_revenue ?? []).map((d) => d.revenue),
      backgroundColor: 'rgba(227,24,55,0.8)',
      borderRadius: 6,
    }],
  };

  const customerData = {
    labels: ['Active', 'Inactive', 'Suspended'],
    datasets: [{
      data: [stats?.active_customers ?? 0, stats?.inactive_customers ?? 0, stats?.suspended_customers ?? 0],
      backgroundColor: ['#10B981', '#6B7280', '#F59E0B'],
      borderWidth: 0,
    }],
  };

  // ── Collection aggregations ──────────────────────────────────────────────────
  const paymentItems = payments?.items ?? [];
  const byMethod: Record<string, number> = {};
  let collectionTotal = 0;
  for (const p of paymentItems) {
    byMethod[p.payment_method] = (byMethod[p.payment_method] ?? 0) + p.amount;
    collectionTotal += p.amount;
  }

  // ── Expense aggregations ─────────────────────────────────────────────────────
  const expenseItems = expenses?.items ?? [];
  const byCat: Record<string, number> = {};
  let expenseTotal = 0;
  for (const e of expenseItems) {
    if (e.status === 'approved') {
      byCat[e.category] = (byCat[e.category] ?? 0) + e.amount;
      expenseTotal += e.amount;
    }
  }

  return (
    <div className="space-y-4 fade-in">
      <Breadcrumb items={[{ label: 'Dashboard', href: '/dashboard' }, { label: t.reports.title }]} />
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 no-print">
        <div className="flex-1">
          <h1 className="text-xl font-black text-gray-900 dark:text-white">{t.reports.title}</h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Business performance reports — all data is live
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {tab === 'collection' && (
            <>
              <button onClick={handleExportCollectionCSV} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"><i className="fa-solid fa-file-csv" /> CSV</button>
              <button onClick={handleExportCollectionXLSX} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 transition-colors"><i className="fa-solid fa-file-excel" /> Excel</button>
            </>
          )}
          {tab === 'expense' && (
            <>
              <button onClick={handleExportExpenseCSV} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"><i className="fa-solid fa-file-csv" /> CSV</button>
              <button onClick={handleExportExpenseXLSX} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 transition-colors"><i className="fa-solid fa-file-excel" /> Excel</button>
            </>
          )}
          {tab === 'aging' && (
            <>
              <button onClick={handleExportAgingCSV} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"><i className="fa-solid fa-file-csv" /> CSV</button>
              <button onClick={handleExportAgingXLSX} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 transition-colors"><i className="fa-solid fa-file-excel" /> Excel</button>
            </>
          )}
          {tab === 'area' && (
            <>
              <button onClick={handleExportAreaCSV} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"><i className="fa-solid fa-file-csv" /> CSV</button>
              <button onClick={handleExportAreaXLSX} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 transition-colors"><i className="fa-solid fa-file-excel" /> Excel</button>
            </>
          )}
          {tab === 'performance' && (
            <>
              <button onClick={handleExportPerfCSV} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"><i className="fa-solid fa-file-csv" /> CSV</button>
              <button onClick={handleExportPerfXLSX} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 transition-colors"><i className="fa-solid fa-file-excel" /> Excel</button>
            </>
          )}
          {tab === 'customers' && (
            <>
              <button onClick={handleExportCustCSV} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"><i className="fa-solid fa-file-csv" /> CSV</button>
              <button onClick={handleExportCustXLSX} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 transition-colors"><i className="fa-solid fa-file-excel" /> Excel</button>
            </>
          )}
          {tab === 'packages' && (
            <>
              <button onClick={handleExportPackCSV} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"><i className="fa-solid fa-file-csv" /> CSV</button>
              <button onClick={handleExportPackXLSX} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 transition-colors"><i className="fa-solid fa-file-excel" /> Excel</button>
            </>
          )}
          {tab === 'reconciliation' && (
            <>
              <button onClick={handleExportReconCSV} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"><i className="fa-solid fa-file-csv" /> CSV</button>
              <button onClick={handleExportReconXLSX} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 transition-colors"><i className="fa-solid fa-file-excel" /> Excel</button>
            </>
          )}
          <button onClick={handlePrint}
            className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors">
            <i className="fa-solid fa-print" />
            Print
          </button>
          <button onClick={handleExportPDF} disabled={exporting}
            className="btn-primary flex items-center gap-2">
            {exporting
              ? <><i className="fa-solid fa-spinner fa-spin" /> Exporting...</>
              : <><i className="fa-solid fa-file-pdf" /> PDF</>
            }
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="tab-bar no-print">
        {TABS.map((tb) => (
          <button
            key={tb.key}
            onClick={() => setTab(tb.key)}
            className={`tab-btn ${tab === tb.key ? 'tab-btn-active' : 'tab-btn-inactive'}`}
          >
            <i className={`fa-solid ${tb.icon}`} />
            {tb.label}
          </button>
        ))}
      </div>

      {/* Printable area */}
      <div id="report-print">
        <Letterhead title={`${TABS.find(t => t.key === tab)?.label} Report`} />

        {/* ── SUMMARY TAB ──────────────────────────────────────────────────── */}
        {tab === 'summary' && (
          <div className="space-y-4">
            <div className="glass-card overflow-hidden">
              <div className="card-header">
                <h3 className="card-title">Business Summary</h3>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-0 divide-x divide-y divide-gray-100 dark:divide-gray-700">
                {[
                  { label: 'Total Revenue', val: fmt(stats?.total_revenue) },
                  { label: 'Monthly Revenue', val: fmt(stats?.monthly_revenue) },
                  { label: 'Pending Amount', val: fmt(stats?.pending_amount) },
                  { label: 'Paid Invoices', val: String(stats?.paid_invoices_total ?? 0) },
                  { label: 'Active Customers', val: String(stats?.active_customers ?? 0) },
                  { label: 'Total Customers', val: String((stats?.active_customers ?? 0) + (stats?.inactive_customers ?? 0) + (stats?.suspended_customers ?? 0)) },
                ].map((row) => (
                  <div key={row.label} className="p-4">
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-1">{row.label}</p>
                    <p className="text-lg font-black text-gray-800 dark:text-white">{row.val}</p>
                  </div>
                ))}
              </div>
            </div>

            {financeSummary && (
              <div className="glass-card overflow-hidden">
                <div className="card-header">
                  <h3 className="card-title">Financial Overview</h3>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-0 divide-x divide-y divide-gray-100 dark:divide-gray-700">
                  {[
                    { label: 'Total Income', val: fmt(financeSummary.total_income), color: 'text-emerald-600' },
                    { label: 'Total Expenses', val: fmt(financeSummary.total_expense), color: 'text-red-600' },
                    { label: 'Net Profit', val: fmt(financeSummary.net_profit), color: financeSummary.net_profit >= 0 ? 'text-emerald-600' : 'text-red-600' },
                    { label: 'Subscription Income', val: fmt(financeSummary.subscription_revenue), color: 'text-blue-600' },
                  ].map((row) => (
                    <div key={row.label} className="p-4">
                      <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-1">{row.label}</p>
                      <p className={`text-lg font-black ${row.color}`}>{row.val}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

          </div>
        )}

        {/* ── REVENUE TAB ──────────────────────────────────────────────────── */}
        {tab === 'revenue' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'Total Revenue', val: fmt(stats?.total_revenue), color: 'text-emerald-600', icon: 'fa-money-bill-trend-up' },
                { label: 'Monthly Revenue', val: fmt(stats?.monthly_revenue), color: 'text-blue-600', icon: 'fa-calendar' },
                { label: 'Pending', val: fmt(stats?.pending_amount), color: 'text-amber-600', icon: 'fa-hourglass-half' },
                { label: 'Paid Invoices', val: stats?.paid_invoices_total ?? 0, color: 'text-purple-600', icon: 'fa-receipt' },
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

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 glass-card p-5">
                <h3 className="text-sm font-black text-gray-700 dark:text-gray-200 mb-4">{t.reports.revenue}</h3>
                <div className="h-56">
                  <Bar data={barData} options={{
                    responsive: true, maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: {
                      y: { beginAtZero: true, ticks: { callback: (v: any) => (v >= 1000 ? `৳${+(v / 1000).toFixed(1)}k` : `৳${v}`) } },
                      x: { grid: { display: false } },
                    },
                  } as any} />
                </div>
              </div>
              <div className="glass-card p-5">
                <h3 className="text-sm font-black text-gray-700 dark:text-gray-200 mb-4">{t.reports.customers}</h3>
                <div className="h-48 flex items-center justify-center">
                  <Doughnut data={customerData} options={{
                    responsive: true, maintainAspectRatio: false,
                    plugins: { legend: { position: 'bottom', labels: { font: { size: 11, weight: 'bold' as any } } } },
                    cutout: '65%',
                  }} />
                </div>
              </div>
            </div>

            {(chart?.monthly_revenue ?? []).length > 0 && (
              <div className="glass-card overflow-hidden">
                <div className="card-header">
                  <h3 className="card-title">Monthly Revenue Breakdown</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="data-table">
                    <thead>
                      <tr className="border-b border-gray-100 dark:border-gray-700">
                        <th className="px-4 py-2 text-left text-xs font-bold text-gray-500 uppercase">Month</th>
                        <th className="px-4 py-2 text-right text-xs font-bold text-gray-500 uppercase">Revenue</th>
                        <th className="px-4 py-2 text-right text-xs font-bold text-gray-500 uppercase">Invoices</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50 dark:divide-gray-700/50">
                      {(chart?.monthly_revenue ?? []).map((row) => (
                        <tr key={row.month} className="hover:bg-gray-50 dark:hover:bg-gray-700/30">
                          <td className="px-4 py-2 font-semibold text-gray-700 dark:text-gray-300">{row.month}</td>
                          <td className="px-4 py-2 text-right font-black text-emerald-600">{fmt(row.revenue)}</td>
                          <td className="px-4 py-2 text-right text-gray-500">{row.invoices}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── COLLECTION TAB ────────────────────────────────────────────────── */}
        {tab === 'collection' && (
          <div className="space-y-4">
          <div className="glass-card p-4 no-print">
            <div className="flex flex-wrap items-center gap-3">
              <i className="fa-solid fa-filter text-gray-400 text-sm" />
              <span className="text-xs font-bold text-gray-500 uppercase tracking-wide">Date Range</span>
              <div className="flex items-center gap-2">
                <label className="text-xs text-gray-500 font-semibold">From</label>
                <input type="date" className="form-input text-xs py-1.5 px-2 h-auto"
                  value={collectionFrom} onChange={(e) => setCollectionFrom(e.target.value)} />
              </div>
              <div className="flex items-center gap-2">
                <label className="text-xs text-gray-500 font-semibold">To</label>
                <input type="date" className="form-input text-xs py-1.5 px-2 h-auto"
                  value={collectionTo} onChange={(e) => setCollectionTo(e.target.value)} />
              </div>
              <button
                onClick={() => { setCollectionFrom(localDate(new Date(new Date().getFullYear(), new Date().getMonth(), 1))); setCollectionTo(localDate()); }}
                className="text-xs font-semibold text-brandRed hover:underline">
                Reset to this month
              </button>
              <button onClick={handleExportCollectionCSV}
                className="ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-colors">
                <i className="fa-solid fa-file-csv" /> Export CSV
              </button>
            </div>
          </div>
          {loadingPayments ? (
            <div className="flex items-center justify-center h-32">
              <i className="fa-solid fa-spinner fa-spin text-brandRed text-2xl" />
            </div>
          ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                { label: 'Total Collected', val: fmt(collectionTotal), color: 'text-emerald-600', icon: 'fa-sack-dollar' },
                { label: 'Total Payments', val: String(paymentItems.length), color: 'text-blue-600', icon: 'fa-receipt' },
                { label: 'Cash', val: fmt(byMethod['cash']), color: 'text-gray-700 dark:text-gray-200', icon: 'fa-money-bill' },
                { label: 'bKash / Nagad', val: fmt((byMethod['bkash'] ?? 0) + (byMethod['nagad'] ?? 0)), color: 'text-pink-600', icon: 'fa-mobile-screen' },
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

            <div className="glass-card overflow-hidden">
              <div className="card-header">
                <h3 className="card-title">Collection by Payment Method</h3>
              </div>
              <div className="p-5 space-y-3">
                {Object.entries(byMethod).map(([method, total]) => (
                  <div key={method}>
                    <div className="flex justify-between text-xs font-semibold mb-1">
                      <span className="capitalize font-bold text-gray-600 dark:text-gray-300">{method}</span>
                      <span className="font-black text-gray-800 dark:text-white">{fmt(total)}</span>
                    </div>
                    <div className="h-2 rounded-full bg-gray-100 dark:bg-gray-700">
                      <div
                        className="h-2 rounded-full bg-brandRed"
                        style={{ width: collectionTotal > 0 ? `${(total / collectionTotal) * 100}%` : '0%' }}
                      />
                    </div>
                    <p className="text-right text-[10px] text-gray-400 mt-0.5">
                      {collectionTotal > 0 ? ((total / collectionTotal) * 100).toFixed(1) : 0}%
                    </p>
                  </div>
                ))}
                {Object.keys(byMethod).length === 0 && (
                  <div className="empty-state py-8">
                    <i className="empty-icon fa-solid fa-hand-holding-dollar" />
                    <p className="empty-text">No collection data</p>
                  </div>
                )}
              </div>
            </div>

            <div className="glass-card overflow-hidden">
              <div className="card-header">
                <h3 className="card-title">Payment Records</h3>
                <span className="text-xs font-bold text-gray-500">{paymentItems.length} records</span>
              </div>
              <div className="overflow-x-auto">
                <table className="data-table">
                  <thead>
                    <tr className="border-b border-gray-100 dark:border-gray-700">
                      <th className="px-4 py-2 text-left text-xs font-bold text-gray-500 uppercase">Customer</th>
                      <th className="px-4 py-2 text-left text-xs font-bold text-gray-500 uppercase">Invoice</th>
                      <th className="px-4 py-2 text-right text-xs font-bold text-gray-500 uppercase">Amount</th>
                      <th className="px-4 py-2 text-center text-xs font-bold text-gray-500 uppercase">Method</th>
                      <th className="px-4 py-2 text-center text-xs font-bold text-gray-500 uppercase">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50 dark:divide-gray-700/50">
                    {paymentItems.slice(0, 100).map((p: any) => (
                      <tr key={p.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30">
                        <td className="px-4 py-2 font-semibold text-gray-800 dark:text-gray-200">{p.customer_name ?? '—'}</td>
                        <td className="px-4 py-2 text-xs text-gray-500 font-mono">{p.invoice_number ?? '—'}</td>
                        <td className="px-4 py-2 text-right font-black text-emerald-600">{fmt(p.amount)}</td>
                        <td className="px-4 py-2 text-center">
                          <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-bold ${getPaymentMethodColor(p.payment_method)}`}>
                            {p.payment_method}
                          </span>
                        </td>
                        <td className="px-4 py-2 text-center text-xs text-gray-500">{formatDate(p.payment_date, language)}</td>
                      </tr>
                    ))}
                    {paymentItems.length === 0 && (
                      <tr><td colSpan={5} className="text-center py-8 text-gray-400">No payment records</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
          )}
          </div>
        )}

        {/* ── EXPENSE TAB ───────────────────────────────────────────────────── */}
        {tab === 'expense' && (
          <div className="space-y-4">
          <div className="glass-card p-4 no-print">
            <div className="flex flex-wrap items-center gap-3">
              <i className="fa-solid fa-filter text-gray-400 text-sm" />
              <span className="text-xs font-bold text-gray-500 uppercase tracking-wide">Date Range</span>
              <div className="flex items-center gap-2">
                <label className="text-xs text-gray-500 font-semibold">From</label>
                <input type="date" className="form-input text-xs py-1.5 px-2 h-auto"
                  value={expenseFrom} onChange={(e) => setExpenseFrom(e.target.value)} />
              </div>
              <div className="flex items-center gap-2">
                <label className="text-xs text-gray-500 font-semibold">To</label>
                <input type="date" className="form-input text-xs py-1.5 px-2 h-auto"
                  value={expenseTo} onChange={(e) => setExpenseTo(e.target.value)} />
              </div>
              <button
                onClick={() => { setExpenseFrom(localDate(new Date(new Date().getFullYear(), new Date().getMonth(), 1))); setExpenseTo(localDate()); }}
                className="text-xs font-semibold text-brandRed hover:underline">
                Reset to this month
              </button>
              <button onClick={handleExportExpenseCSV}
                className="ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/40 transition-colors">
                <i className="fa-solid fa-file-csv" /> Export CSV
              </button>
            </div>
          </div>
          {loadingExpenses ? (
            <div className="flex items-center justify-center h-32">
              <i className="fa-solid fa-spinner fa-spin text-brandRed text-2xl" />
            </div>
          ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                { label: 'Total Expenses', val: fmt(expenseTotal), color: 'text-red-600', icon: 'fa-arrow-trend-down' },
                { label: 'Approved', val: String(expenseItems.filter((e: any) => e.status === 'approved').length), color: 'text-emerald-600', icon: 'fa-circle-check' },
                { label: 'Pending', val: String(expenseItems.filter((e: any) => e.status === 'pending').length), color: 'text-amber-600', icon: 'fa-clock' },
                { label: 'Net Profit', val: fmt(financeSummary?.net_profit), color: (financeSummary?.net_profit ?? 0) >= 0 ? 'text-emerald-600' : 'text-red-600', icon: 'fa-chart-line' },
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

            <div className="glass-card overflow-hidden">
              <div className="card-header">
                <h3 className="card-title">Expenses by Category</h3>
              </div>
              <div className="p-5 space-y-3">
                {Object.entries(byCat).map(([cat, total]) => (
                  <div key={cat}>
                    <div className="flex justify-between text-xs font-semibold mb-1">
                      <span className="capitalize font-bold text-gray-600 dark:text-gray-300">{cat.replace(/_/g, ' ')}</span>
                      <span className="font-black text-gray-800 dark:text-white">{fmt(total)}</span>
                    </div>
                    <div className="h-2 rounded-full bg-gray-100 dark:bg-gray-700">
                      <div
                        className="h-2 rounded-full bg-red-500"
                        style={{ width: expenseTotal > 0 ? `${(total / expenseTotal) * 100}%` : '0%' }}
                      />
                    </div>
                  </div>
                ))}
                {Object.keys(byCat).length === 0 && (
                  <div className="empty-state py-8">
                    <i className="empty-icon fa-solid fa-arrow-trend-down" />
                    <p className="empty-text">No approved expense data</p>
                  </div>
                )}
              </div>
            </div>

            <div className="glass-card overflow-hidden">
              <div className="card-header">
                <h3 className="card-title">Expense Records</h3>
                <span className="text-xs font-bold text-gray-500">{expenseItems.length} records</span>
              </div>
              <div className="overflow-x-auto">
                <table className="data-table">
                  <thead>
                    <tr className="border-b border-gray-100 dark:border-gray-700">
                      <th className="px-4 py-2 text-left text-xs font-bold text-gray-500 uppercase">Category</th>
                      <th className="px-4 py-2 text-left text-xs font-bold text-gray-500 uppercase">Description</th>
                      <th className="px-4 py-2 text-right text-xs font-bold text-gray-500 uppercase">Amount</th>
                      <th className="px-4 py-2 text-center text-xs font-bold text-gray-500 uppercase">Date</th>
                      <th className="px-4 py-2 text-center text-xs font-bold text-gray-500 uppercase">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50 dark:divide-gray-700/50">
                    {expenseItems.map((e: any) => (
                      <tr key={e.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30">
                        <td className="px-4 py-2 capitalize font-semibold text-gray-700 dark:text-gray-300">{e.category.replace(/_/g, ' ')}</td>
                        <td className="px-4 py-2 text-xs text-gray-500">{e.description ?? '—'}</td>
                        <td className="px-4 py-2 text-right font-black text-red-600">{fmt(e.amount)}</td>
                        <td className="px-4 py-2 text-center text-xs text-gray-500">{formatDate(e.expense_date, language)}</td>
                        <td className="px-4 py-2 text-center">
                          <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                            e.status === 'approved' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                            : e.status === 'rejected' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                            : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                          }`}>{e.status}</span>
                        </td>
                      </tr>
                    ))}
                    {expenseItems.length === 0 && (
                      <tr><td colSpan={5} className="text-center py-8 text-gray-400">No expense records</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
          )}
          </div>
        )}

        {/* ── ACTIVITY TAB ──────────────────────────────────────────────────── */}
        {tab === 'activity' && (
          <div className="space-y-4">
            {loadingActivity ? (
              <div className="flex items-center justify-center h-32">
                <i className="fa-solid fa-spinner fa-spin text-brandRed text-2xl" />
              </div>
            ) : (
              <div className="glass-card overflow-hidden">
                <div className="card-header">
                  <h3 className="card-title">Activity Log Report</h3>
                  <span className="text-xs font-bold text-gray-500">{activityLogs?.length ?? 0} total records</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="data-table">
                    <thead>
                      <tr className="border-b border-gray-100 dark:border-gray-700">
                        <th className="px-4 py-2 text-left text-xs font-bold text-gray-500 uppercase">Action</th>
                        <th className="px-4 py-2 text-left text-xs font-bold text-gray-500 uppercase">User</th>
                        <th className="px-4 py-2 text-left text-xs font-bold text-gray-500 uppercase">Entity</th>
                        <th className="px-4 py-2 text-left text-xs font-bold text-gray-500 uppercase">Description</th>
                        <th className="px-4 py-2 text-center text-xs font-bold text-gray-500 uppercase">Date & Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50 dark:divide-gray-700/50">
                      {(activityLogs ?? []).map((log: any) => (
                        <tr key={log.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30">
                          <td className="px-4 py-2">
                            <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                              log.action === 'CREATE' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
                              : log.action === 'DELETE' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                              : log.action === 'LOGIN' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                              : log.action === 'BACKUP' || log.action === 'RESTORE' ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400'
                              : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400'
                            }`}>{log.action}</span>
                          </td>
                          <td className="px-4 py-2 font-semibold text-gray-700 dark:text-gray-300 text-xs">{log.user_name ?? '—'}</td>
                          <td className="px-4 py-2 text-xs text-gray-500">{log.entity ?? '—'}</td>
                          <td className="px-4 py-2 text-xs text-gray-600 dark:text-gray-400 min-w-[12rem] break-words">{log.description ?? '—'}</td>
                          <td className="px-4 py-2 text-center text-xs text-gray-500 whitespace-nowrap">
                            {log.created_at ? formatDate(log.created_at, language) : '—'}
                          </td>
                        </tr>
                      ))}
                      {(activityLogs ?? []).length === 0 && (
                        <tr><td colSpan={5} className="text-center py-8 text-gray-400">No activity records</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── DUE AGING TAB ────────────────────────────────────────────── */}
        {tab === 'aging' && (
          <div className="space-y-4">
            {loadingAging ? (
              <div className="flex items-center justify-center h-32"><i className="fa-solid fa-spinner fa-spin text-brandRed text-2xl" /></div>
            ) : agingData ? (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {[
                    { label: '0–30 Days', key: '0_30', color: 'text-amber-500' },
                    { label: '31–60 Days', key: '31_60', color: 'text-orange-600' },
                    { label: '61–90 Days', key: '61_90', color: 'text-red-600' },
                    { label: '90+ Days', key: 'over_90', color: 'text-red-800 dark:text-red-400' },
                  ].map(b => (
                    <div key={b.key} className="glass-card p-4">
                      <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-1">{b.label}</p>
                      <p className={`text-xl font-black ${b.color}`}>{fmt(agingData.buckets[b.key]?.amount)}</p>
                      <p className="text-xs text-gray-400 mt-0.5">{agingData.buckets[b.key]?.count ?? 0} invoices</p>
                    </div>
                  ))}
                </div>
                <div className="glass-card overflow-hidden">
                  <div className="card-header">
                    <h3 className="card-title">All Due Invoices</h3>
                    <span className="text-xs font-bold text-gray-500">Total: {fmt(agingData.total_due)}</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="data-table">
                      <thead><tr className="border-b border-gray-100 dark:border-gray-700">
                        <th className="px-4 py-2 text-left text-xs font-bold text-gray-500 uppercase">Customer</th>
                        <th className="px-4 py-2 text-left text-xs font-bold text-gray-500 uppercase">Invoice</th>
                        <th className="px-4 py-2 text-right text-xs font-bold text-gray-500 uppercase">Remaining</th>
                        <th className="px-4 py-2 text-center text-xs font-bold text-gray-500 uppercase">Due Date</th>
                        <th className="px-4 py-2 text-center text-xs font-bold text-gray-500 uppercase">Days Overdue</th>
                      </tr></thead>
                      <tbody className="divide-y divide-gray-50 dark:divide-gray-700/50">
                        {Object.entries(agingData.buckets).flatMap(([, b]: any) => b.invoices).map((inv: any) => (
                          <tr key={inv.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30">
                            <td className="px-4 py-2 font-semibold text-gray-700 dark:text-gray-300 text-xs">{inv.customer_name ?? '—'}</td>
                            <td className="px-4 py-2 text-xs font-mono text-brandRed">{inv.invoice_number}</td>
                            <td className="px-4 py-2 text-right font-black text-red-600">{fmt(inv.remaining)}</td>
                            <td className="px-4 py-2 text-center text-xs text-gray-500">{formatDate(inv.due_date, language)}</td>
                            <td className="px-4 py-2 text-center">
                              <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-black ${
                                inv.days_overdue > 90 ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                                : inv.days_overdue > 60 ? 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400'
                                : inv.days_overdue > 30 ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                                : 'bg-yellow-50 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400'
                              }`}>{inv.days_overdue}d</span>
                            </td>
                          </tr>
                        ))}
                        {agingData.total_count === 0 && (
                          <tr><td colSpan={5} className="text-center py-8 text-gray-400">No due invoices</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            ) : null}
          </div>
        )}

        {/* ── AREA COLLECTION TAB ──────────────────────────────────────── */}
        {tab === 'area' && (
          <div className="space-y-4">
            <div className="glass-card p-4 flex items-center gap-3">
              <label className="text-sm font-bold text-gray-600 dark:text-gray-300 whitespace-nowrap">Month:</label>
              <input type="month" className="form-input max-w-[200px]" value={areaMY}
                onChange={e => setAreaMY(e.target.value)} />
            </div>
            {loadingArea ? (
              <div className="flex items-center justify-center h-32"><i className="fa-solid fa-spinner fa-spin text-brandRed text-2xl" /></div>
            ) : areaData ? (
              <div className="glass-card overflow-hidden">
                <div className="card-header">
                  <h3 className="card-title">Area-wise Collection — {areaData.month_year}</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="data-table">
                    <thead><tr className="border-b border-gray-100 dark:border-gray-700">
                      <th className="px-4 py-2 text-left text-xs font-bold text-gray-500 uppercase">Area</th>
                      <th className="px-4 py-2 text-center text-xs font-bold text-gray-500 uppercase">Total</th>
                      <th className="px-4 py-2 text-center text-xs font-bold text-gray-500 uppercase">Collected</th>
                      <th className="px-4 py-2 text-center text-xs font-bold text-gray-500 uppercase">Partial</th>
                      <th className="px-4 py-2 text-center text-xs font-bold text-gray-500 uppercase">Due</th>
                      <th className="px-4 py-2 text-right text-xs font-bold text-gray-500 uppercase">Collected ৳</th>
                      <th className="px-4 py-2 text-right text-xs font-bold text-gray-500 uppercase">Due ৳</th>
                    </tr></thead>
                    <tbody className="divide-y divide-gray-50 dark:divide-gray-700/50">
                      {(areaData.areas ?? []).map((a: any) => (
                        <tr key={a.area} className="hover:bg-gray-50 dark:hover:bg-gray-700/30">
                          <td className="px-4 py-2 font-bold text-gray-700 dark:text-gray-300">{a.area}</td>
                          <td className="px-4 py-2 text-center text-gray-500">{a.total}</td>
                          <td className="px-4 py-2 text-center text-emerald-600 font-bold">{a.collected}</td>
                          <td className="px-4 py-2 text-center text-amber-600 font-bold">{a.partial}</td>
                          <td className="px-4 py-2 text-center text-red-600 font-bold">{a.due}</td>
                          <td className="px-4 py-2 text-right font-black text-emerald-600">{fmt(a.collected_amount)}</td>
                          <td className="px-4 py-2 text-right font-black text-red-600">{fmt(a.due_amount)}</td>
                        </tr>
                      ))}
                      {(areaData.areas ?? []).length === 0 && (
                        <tr><td colSpan={7} className="text-center py-8 text-gray-400">No data for this month</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}
          </div>
        )}

        {/* ── COLLECTOR PERFORMANCE TAB ────────────────────────────────── */}
        {tab === 'performance' && (
          <div className="space-y-4">
            <div className="glass-card p-4 flex flex-wrap items-center gap-3">
              <label className="text-sm font-bold text-gray-600 dark:text-gray-300 whitespace-nowrap">From:</label>
              <input type="date" className="form-input max-w-[180px]" value={perfFrom}
                onChange={e => setPerfFrom(e.target.value)} />
              <label className="text-sm font-bold text-gray-600 dark:text-gray-300 whitespace-nowrap">To:</label>
              <input type="date" className="form-input max-w-[180px]" value={perfTo}
                onChange={e => setPerfTo(e.target.value)} />
            </div>
            {loadingPerf ? (
              <div className="flex items-center justify-center h-32"><i className="fa-solid fa-spinner fa-spin text-brandRed text-2xl" /></div>
            ) : perfData ? (
              <div className="glass-card overflow-hidden">
                <div className="card-header">
                  <h3 className="card-title">
                    Collector Performance — {formatDate(perfData.from_date, language)} to {formatDate(perfData.to_date, language)}
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="data-table">
                    <thead><tr className="border-b border-gray-100 dark:border-gray-700">
                      <th className="px-4 py-2 text-left text-xs font-bold text-gray-500 uppercase">Collector</th>
                      <th className="px-4 py-2 text-center text-xs font-bold text-gray-500 uppercase">Assigned</th>
                      <th className="px-4 py-2 text-center text-xs font-bold text-gray-500 uppercase">Collected</th>
                      <th className="px-4 py-2 text-center text-xs font-bold text-gray-500 uppercase">Failed</th>
                      <th className="px-4 py-2 text-center text-xs font-bold text-gray-500 uppercase">Pending</th>
                      <th className="px-4 py-2 text-right text-xs font-bold text-gray-500 uppercase">Amount</th>
                      <th className="px-4 py-2 text-center text-xs font-bold text-gray-500 uppercase">Success %</th>
                    </tr></thead>
                    <tbody className="divide-y divide-gray-50 dark:divide-gray-700/50">
                      {(perfData.collectors ?? []).map((c: any) => (
                        <tr key={c.collector_id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30">
                          <td className="px-4 py-2 font-bold text-gray-700 dark:text-gray-300">{c.collector_name}</td>
                          <td className="px-4 py-2 text-center text-gray-500">{c.assigned}</td>
                          <td className="px-4 py-2 text-center text-emerald-600 font-bold">{c.collected}</td>
                          <td className="px-4 py-2 text-center text-red-500 font-bold">{c.failed}</td>
                          <td className="px-4 py-2 text-center text-amber-600 font-bold">{c.pending + c.visited}</td>
                          <td className="px-4 py-2 text-right font-black text-emerald-600">{fmt(c.total_amount)}</td>
                          <td className="px-4 py-2 text-center">
                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-black ${
                              c.success_rate >= 80 ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                              : c.success_rate >= 50 ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                              : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                            }`}>{c.success_rate}%</span>
                          </td>
                        </tr>
                      ))}
                      {(perfData.collectors ?? []).length === 0 && (
                        <tr><td colSpan={7} className="text-center py-8 text-gray-400">No collection data in this period</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}
          </div>
        )}

        {/* ── CUSTOMERS TAB ────────────────────────────────────────────── */}
        {tab === 'customers' && (
          loadingCust ? (
            <div className="flex items-center justify-center h-32"><i className="fa-solid fa-spinner fa-spin text-brandRed text-2xl" /></div>
          ) : custData ? (
            <div className="glass-card overflow-hidden">
              <div className="card-header">
                <h3 className="card-title">Customer Breakdown</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="data-table">
                  <thead><tr className="border-b border-gray-100 dark:border-gray-700">
                    <th className="px-4 py-2 text-left text-xs font-bold text-gray-500 uppercase">Customer</th>
                    <th className="px-4 py-2 text-left text-xs font-bold text-gray-500 uppercase">Package</th>
                    <th className="px-4 py-2 text-left text-xs font-bold text-gray-500 uppercase">Area</th>
                    <th className="px-4 py-2 text-right text-xs font-bold text-gray-500 uppercase">Monthly Fee</th>
                    <th className="px-4 py-2 text-center text-xs font-bold text-gray-500 uppercase">Status</th>
                  </tr></thead>
                  <tbody className="divide-y divide-gray-50 dark:divide-gray-700/50">
                    {(custData.items ?? []).map((c: any) => (
                      <tr key={c.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30">
                        <td className="px-4 py-2 font-semibold text-gray-700 dark:text-gray-300 text-xs">{c.name}</td>
                        <td className="px-4 py-2 text-xs text-gray-500">{c.package?.name ?? '—'}</td>
                        <td className="px-4 py-2 text-xs text-gray-500">{c.area ?? '—'}</td>
                        <td className="px-4 py-2 text-right font-black text-blue-600">{fmt(c.monthly_fee)}</td>
                        <td className="px-4 py-2 text-center capitalize text-xs"><span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                          c.status === 'active' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                          : c.status === 'inactive' ? 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'
                          : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                        }`}>{c.status}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null
        )}

        {/* ── PACKAGES TAB ────────────────────────────────────────────── */}
        {tab === 'packages' && (
          <div className="space-y-4">
            <div className="glass-card p-4 flex items-center gap-3">
              <label className="text-sm font-bold text-gray-600 dark:text-gray-300 whitespace-nowrap">Month:</label>
              <input type="month" className="form-input max-w-[200px]" value={packMY}
                onChange={e => setPackMY(e.target.value)} />
            </div>
            {loadingPack ? (
              <div className="flex items-center justify-center h-32"><i className="fa-solid fa-spinner fa-spin text-brandRed text-2xl" /></div>
            ) : packData ? (
              <div className="glass-card overflow-hidden">
                <div className="card-header">
                  <h3 className="card-title">Package Summary — {packMY}</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="data-table">
                    <thead><tr className="border-b border-gray-100 dark:border-gray-700">
                      <th className="px-4 py-2 text-left text-xs font-bold text-gray-500 uppercase">Package</th>
                      <th className="px-4 py-2 text-center text-xs font-bold text-gray-500 uppercase">Customers</th>
                      <th className="px-4 py-2 text-right text-xs font-bold text-gray-500 uppercase">Monthly Fee</th>
                      <th className="px-4 py-2 text-right text-xs font-bold text-gray-500 uppercase">Total Invoiced</th>
                      <th className="px-4 py-2 text-right text-xs font-bold text-gray-500 uppercase">Collected</th>
                      <th className="px-4 py-2 text-right text-xs font-bold text-gray-500 uppercase">Due</th>
                      <th className="px-4 py-2 text-center text-xs font-bold text-gray-500 uppercase">Collection %</th>
                    </tr></thead>
                    <tbody className="divide-y divide-gray-50 dark:divide-gray-700/50">
                      {(packData.packages ?? []).map((p: any) => (
                        <tr key={p.package_id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30">
                          <td className="px-4 py-2 font-semibold text-gray-700 dark:text-gray-300">{p.package_name}</td>
                          <td className="px-4 py-2 text-center text-gray-500">{p.customer_count}</td>
                          <td className="px-4 py-2 text-right text-xs text-gray-600">{fmt(p.monthly_fee)}</td>
                          <td className="px-4 py-2 text-right font-black text-blue-600">{fmt(p.total_invoiced)}</td>
                          <td className="px-4 py-2 text-right font-black text-emerald-600">{fmt(p.total_collected)}</td>
                          <td className="px-4 py-2 text-right font-black text-red-600">{fmt(p.total_due)}</td>
                          <td className="px-4 py-2 text-center"><span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-black bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400">{p.collection_rate}%</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}
          </div>
        )}

        {/* ── RECONCILIATION TAB ──────────────────────────────────────── */}
        {tab === 'reconciliation' && (
          <div className="space-y-4">
            <div className="glass-card p-4 flex flex-wrap items-center gap-3">
              <label className="text-sm font-bold text-gray-600 dark:text-gray-300 whitespace-nowrap">From:</label>
              <input type="date" className="form-input max-w-[180px]" value={reconFrom}
                onChange={e => setReconFrom(e.target.value)} />
              <label className="text-sm font-bold text-gray-600 dark:text-gray-300 whitespace-nowrap">To:</label>
              <input type="date" className="form-input max-w-[180px]" value={reconTo}
                onChange={e => setReconTo(e.target.value)} />
            </div>
            {loadingRecon ? (
              <div className="flex items-center justify-center h-32"><i className="fa-solid fa-spinner fa-spin text-brandRed text-2xl" /></div>
            ) : reconData ? (
              <div className="glass-card p-5 space-y-3">
                <h3 className="card-title">Reconciliation Report</h3>
                {[
                  { label: 'Invoices Issued', val: reconData.invoices_issued, color: 'text-blue-600' },
                  { label: 'Total Invoiced', val: fmt(reconData.total_invoiced), color: 'text-blue-600' },
                  { label: 'Payments Received', val: reconData.payments_received, color: 'text-emerald-600' },
                  { label: 'Total Collected', val: fmt(reconData.total_collected), color: 'text-emerald-600' },
                  { label: 'Variance', val: fmt(reconData.variance), color: reconData.variance >= 0 ? 'text-blue-600' : 'text-red-600' },
                  { label: 'Collection Rate', val: `${reconData.collection_rate}%`, color: 'text-purple-600' },
                ].map(row => (
                  <div key={row.label} className="flex justify-between items-center py-2 border-b border-gray-50 dark:border-gray-700/50 last:border-0">
                    <span className="font-semibold text-gray-600 dark:text-gray-300">{row.label}</span>
                    <span className={`font-black text-base ${row.color}`}>{row.val}</span>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        )}

        {/* Print footer */}
        <div className="hidden print-show mt-8 pt-4 border-t border-gray-300 text-center text-xs text-gray-400">
          StarNet Business OS — Powered by ABO Enterprise — Developer: Mumain Ahmed Sumon
        </div>
      </div>
    </div>
  );
}
