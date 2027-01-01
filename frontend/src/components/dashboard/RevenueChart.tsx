'use client';

import { Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { useQuery } from '@tanstack/react-query';
import api from '@/lib/api';
import { CHARTS } from '@/lib/design-tokens';
import { useAppStore } from '@/store/store';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

interface RevenueData {
  month: string;
  revenue: number;
  invoices: number;
}

interface Props {
  title?: string;
}

export default function RevenueChart({ title = 'Revenue Overview' }: Props) {
  useAppStore((s) => s.theme); // re-render so axis colours follow a theme switch
  const { data, isLoading } = useQuery({
    queryKey: ['revenue-chart'],
    queryFn: async () => {
      const res = await api.get('/dashboard/revenue-chart');
      return res.data.monthly_revenue as RevenueData[];
    },
  });

  const isDark = typeof document !== 'undefined' && document.documentElement.classList.contains('dark');

  const chartData = {
    labels: (data || []).map((d) => {
      const [year, month] = d.month.split('-');
      return new Date(parseInt(year), parseInt(month) - 1).toLocaleDateString('en-GB', {
        month: 'short',
        year: '2-digit',
      });
    }),
    datasets: [
      {
        label: 'Revenue (৳)',
        data: (data || []).map((d) => d.revenue),
        backgroundColor: CHARTS.revenue,
        borderRadius: 8,
        borderSkipped: false,
        maxBarThickness: 56,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (ctx: any) => ` ৳${ctx.raw.toLocaleString('en-IN')}`,
        },
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        suggestedMax: 1000, // an all-zero month would otherwise show fractions of a taka
        grid: { color: isDark ? CHARTS.gridDark : CHARTS.gridLight },
        ticks: {
          color: isDark ? CHARTS.ticksDark : CHARTS.ticksLight,
          callback: (v: any) => (v >= 1000 ? `৳${+(v / 1000).toFixed(1)}k` : `৳${v}`),
        },
      },
      x: {
        grid: { display: false },
        ticks: { color: isDark ? CHARTS.ticksDark : CHARTS.ticksLight },
      },
    },
  };

  if (isLoading) {
    return (
      <div className="premium-card p-5">
        <h3 className="text-sm font-black text-gray-700 dark:text-gray-200 mb-4">{title}</h3>
        <div className="h-48 flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brandRed" />
        </div>
      </div>
    );
  }

  return (
    <div className="premium-card p-5">
      <h3 className="text-sm font-black text-gray-700 dark:text-gray-200 mb-4">{title}</h3>
      <div className="h-52">
        <Bar data={chartData} options={options as any} />
      </div>
    </div>
  );
}
