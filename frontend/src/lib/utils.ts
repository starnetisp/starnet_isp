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
  return new Date().toISOString().slice(0, 7);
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

export function printElement(elementId: string): void {
  window.print();
}

export function cn(...classes: (string | undefined | null | false)[]): string {
  return classes.filter(Boolean).join(' ');
}

export async function downloadXLSX(
  filename: string,
  headers: string[],
  rows: (string | number | null | undefined)[][],
  sheetName = 'Data'
): Promise<void> {
  const XLSX = await import('xlsx');
  const cleanRows = rows.map(row => row.map(cell => (cell === null || cell === undefined ? '' : cell)));
  const ws = XLSX.utils.aoa_to_sheet([headers, ...cleanRows]);
  ws['!cols'] = headers.map((h, i) => ({
    wch: Math.max(h.length, ...cleanRows.map(r => String(r[i] ?? '').length), 10),
  }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  XLSX.writeFile(wb, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

export function downloadCSV(filename: string, rows: string[][]): void {
  const BOM = '﻿';
  const csv = rows.map((row) =>
    row.map((cell) => {
      const s = String(cell ?? '').replace(/"/g, '""');
      return /[",\n\r]/.test(s) ? `"${s}"` : s;
    }).join(',')
  ).join('\r\n');
  const blob = new Blob([BOM + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// Rows are drawn by the browser and placed as images so Bangla text and the taka sign render correctly.
// One canvas per page keeps long lists within the browser's canvas size limit.
export async function downloadPDF(
  filename: string,
  headers: string[],
  rows: (string | number | null | undefined)[][],
  title = 'Report'
): Promise<void> {
  const html2canvas = (await import('html2canvas')).default;
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const margin = 8;
  const maxW = pdf.internal.pageSize.getWidth() - margin * 2;
  const maxH = pdf.internal.pageSize.getHeight() - margin * 2;
  const perPage = 22;
  const pages = Math.max(1, Math.ceil(rows.length / perPage));

  // Tailwind's `img { display: block }` shifts html2canvas text baselines downwards.
  const fix = document.createElement('style');
  fix.textContent = 'img { display: inline-block !important; }';
  document.head.appendChild(fix);
  try {
    for (let page = 0; page < pages; page++) {
      const box = document.createElement('div');
      box.style.cssText = 'position:fixed;left:-10000px;top:0;width:1120px;padding:8px;background:#fff;color:#111;font:12px sans-serif';
      const add = (parent: HTMLElement, tag: string, text: string, css: string) => {
        const el = document.createElement(tag);
        el.textContent = text; // textContent: customer data is never parsed as HTML
        el.style.cssText = css;
        parent.appendChild(el);
        return el;
      };
      add(box, 'div', `StarNet — ${title}`, 'font-size:18px;font-weight:700;color:#E31837');
      add(box, 'div', `${new Date().toLocaleDateString('en-GB')} · ${rows.length} records · page ${page + 1}/${pages}`, 'margin:2px 0 8px;color:#555');
      const table = add(box, 'table', '', 'width:100%;border-collapse:collapse');
      const head = add(table, 'tr', '', '');
      headers.forEach((h) => add(head, 'th', h, 'border:1px solid #bbb;padding:5px;text-align:left;background:#f1f5f9'));
      rows.slice(page * perPage, (page + 1) * perPage).forEach((row) => {
        const tr = add(table, 'tr', '', '');
        row.forEach((cell) => add(tr, 'td', String(cell ?? ''), 'border:1px solid #ddd;padding:5px;vertical-align:top'));
      });
      document.body.appendChild(box);
      try {
        const canvas = await html2canvas(box, { scale: 2, backgroundColor: '#ffffff' });
        const ratio = Math.min(maxW / canvas.width, maxH / canvas.height);
        if (page > 0) pdf.addPage();
        pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', margin, margin, canvas.width * ratio, canvas.height * ratio);
      } finally {
        box.remove();
      }
    }
  } finally {
    fix.remove();
  }
  pdf.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}
