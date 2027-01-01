import { STATUS_BADGES, PAYMENT_METHODS, ACTIONS } from './design-tokens';

export function formatCurrency(amount: number, lang = 'en'): string {
  if (lang === 'bn') {
    return `৳${amount.toLocaleString('bn-BD')}`;
  }
  return `৳${amount.toLocaleString('en-IN')}`;
}

export function formatDate(dateStr: string | undefined, lang = 'en'): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatMonthYear(monthYear: string): string {
  if (!monthYear) return '';
  const [year, month] = monthYear.split('-');
  const d = new Date(parseInt(year), parseInt(month) - 1);
  return d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
}

export function getStatusColor(status: string): string {
  const mapping = STATUS_BADGES[status as keyof typeof STATUS_BADGES];
  if (!mapping) {
    return 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300';
  }

  return `${mapping.light.bg} ${mapping.light.text} ${mapping.dark.bg} ${mapping.dark.text}`;
}

export function getPaymentMethodColor(method: string): string {
  const mapping = PAYMENT_METHODS[method as keyof typeof PAYMENT_METHODS];
  if (!mapping) {
    return 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300';
  }

  return `${mapping.light.bg} ${mapping.light.text} ${mapping.dark.bg} ${mapping.dark.text}`;
}

export function getActionColor(action: string): string {
  return ACTIONS[action as keyof typeof ACTIONS] || 'text-gray-600 dark:text-gray-400';
}

export function getCurrentMonthYear(): string {
  return localDate().slice(0, 7);
}

export function timeAgo(dateStr: string): string {
  if (!dateStr) return '';
  const then = new Date(dateStr);
  if (isNaN(then.getTime())) return '';
  const diffMins = Math.floor((Date.now() - then.getTime()) / 60000);
  if (diffMins < 1) return 'just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return formatDate(dateStr);
}

/** Today as YYYY-MM-DD in the user's own time zone (toISOString() would give the UTC day). */
export function localDate(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function printElement(elementId: string): void {
  window.print();
}

export function cn(...classes: (string | undefined | null | false)[]): string {
  return classes.filter(Boolean).join(' ');
}

export { downloadCSV, downloadElementPDF, downloadPDF, downloadXLSX } from './exports';
