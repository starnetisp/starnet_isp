/**
 * PDF, Excel and CSV documents with the company letterhead.
 * PDF pages are drawn by the browser and placed as images, so Bangla text and the taka sign render correctly.
 */
import { APP_VERSION, COMPANY_URL, DEVELOPER_URL } from './brand';
import { Company, LOGO_SRC, contactLine, getCompany, legalLine } from './company';
import { buildXlsx } from './xlsx';
import { qrDataUrl } from './qr';
import { readSession } from '@/lib/session';

export type Cell = string | number | null | undefined;

export interface Section {
  heading?: string;
  headers: string[];
  rows: Cell[][];
}

export interface DocumentSpec {
  filename: string;
  title: string;
  /** label / value pairs shown in boxes above the tables */
  summary?: [string, string][];
  /** boxed block under the letterhead, e.g. the customer the document is for */
  party?: { label: string; lines: string[] };
  sections: Section[];
}

const MONEY = /amount|fee|paid|total|income|expense|due$|dues|balance|collected|discount|invoiced/i;
const NOT_MONEY = /date|#|no\.|phone|\bid$|status/i;

function toNumber(v: Cell): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const s = String(v ?? '').replace(/[৳,\s]/g, '');
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : null;
}

/** Column is money when its heading says so and every filled cell is a number. */
function moneyColumns({ headers, rows }: Section): boolean[] {
  return headers.map((h, i) => {
    if (!MONEY.test(h) || NOT_MONEY.test(h)) return false;
    const filled = rows.map((r) => r[i]).filter((v) => v !== '' && v !== null && v !== undefined && v !== '—');
    return filled.length > 0 && filled.every((v) => toNumber(v) !== null);
  });
}

function totalsRow(section: Section): (string | number)[] | undefined {
  const money = moneyColumns(section);
  if (!money.some(Boolean) || section.rows.length < 2) return undefined;
  return section.headers.map((_, i) => {
    if (money[i]) return Math.round(section.rows.reduce((sum, r) => sum + (toNumber(r[i]) ?? 0), 0) * 100) / 100;
    return i === 0 ? 'Total' : '';
  });
}

/** "Area Report" stays as it is; "Customers" becomes "Customers Report". */
const reportTitle = (name: string) => `${name.replace(/\s*\breport\b\s*/gi, ' ').trim() || 'Data'} Report`;

const grouped = (n: number) => n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
const stamp = () => new Date().toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

function currentUser(): string {
  try {
    return JSON.parse(readSession('starnet_user') || 'null')?.name ?? '';
  } catch {
    return '';
  }
}

function el(parent: HTMLElement, tag: string, css: string, text?: string): HTMLElement {
  const node = document.createElement(tag);
  node.style.cssText = css;
  if (text !== undefined) node.textContent = text; // textContent: customer data is never parsed as HTML
  parent.appendChild(node);
  return node;
}

// ── PDF ──────────────────────────────────────────────────────────────────────

function letterhead(box: HTMLElement, company: Company, logo: string, title: string, code: string) {
  const head = el(box, 'div', 'display:flex;justify-content:space-between;align-items:center;gap:20px;padding-bottom:12px;border-bottom:3px solid #E31837');
  const img = el(head, 'img', 'width:190px;height:auto') as HTMLImageElement;
  img.src = logo;
  const info = el(head, 'div', 'text-align:right;flex:1');
  el(info, 'div', 'font-size:22px;font-weight:800;color:#0B1220;line-height:1.3', company.name);
  el(info, 'div', 'font-size:11px;color:#E31837;font-style:italic', company.tagline);
  el(info, 'div', 'font-size:11.5px;color:#334155;margin-top:3px', company.address);
  el(info, 'div', 'font-size:11.5px;color:#334155', contactLine(company));
  if (legalLine(company)) el(info, 'div', 'font-size:10px;color:#64748b', legalLine(company));
  const qr = el(head, 'img', 'width:78px;height:78px;flex:none') as HTMLImageElement;
  qr.src = code;

  const bar = el(box, 'div', 'display:flex;justify-content:space-between;align-items:center;margin:12px 0 10px;padding:8px 12px;background:#0B1220;color:#fff;border-radius:6px');
  el(bar, 'div', 'font-size:15px;font-weight:800;letter-spacing:.04em;text-transform:uppercase', title);
  el(bar, 'div', 'font-size:11px;color:#cbd5e1', stamp());
}

export async function downloadDocument(spec: DocumentSpec): Promise<void> {
  const [{ default: html2canvas }, { jsPDF }, company] = await Promise.all([
    import('html2canvas'), import('jspdf'), getCompany(),
  ]);

  // always upright A4; tables with many columns use smaller type instead of turning the paper
  const dense = Math.max(...spec.sections.map((s) => s.headers.length)) > 6;
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const W = 794; // A4 at 96 dpi
  const H = 1123;
  const footerH = 56;

  // Tailwind's `img { display: block }` shifts html2canvas text baselines downwards.
  const fix = document.createElement('style');
  fix.textContent = 'img { display: inline-block !important; }';
  document.head.appendChild(fix);

  const pages: { box: HTMLElement; body: HTMLElement; pageNo: HTMLElement }[] = [];
  const newPage = () => {
    const box = document.createElement('div');
    box.style.cssText = `position:fixed;left:-20000px;top:0;width:${W}px;height:${H}px;box-sizing:border-box;padding:34px 36px 0;background:#fff;color:#0f172a;font:11.5px/1.45 Inter,'Noto Sans Bengali',sans-serif`;
    document.body.appendChild(box);
    const body = el(box, 'div', '');
    const footer = el(box, 'div', `position:absolute;left:36px;right:36px;bottom:18px;display:flex;justify-content:space-between;align-items:center;border-top:1px solid #e2e8f0;padding-top:8px;font-size:9.5px;color:#64748b`);
    el(footer, 'div', 'flex:1;min-width:0;padding-right:10px', [company.name, company.phone, 'Computer generated'].filter(Boolean).join(' • '));
    const credit = el(footer, 'div', 'display:flex;gap:14px;white-space:nowrap;margin-right:14px');
    el(credit, 'span', 'color:#E31837;font-weight:700', 'Developer: SUMON').dataset.link = DEVELOPER_URL;
    el(credit, 'span', 'color:#E31837;font-weight:700', 'Powered by ABO Enterprise').dataset.link = COMPANY_URL;
    const pageNo = el(footer, 'div', 'font-weight:700;white-space:nowrap');
    pages.push({ box, body, pageNo });
    return pages[pages.length - 1];
  };

  try {
    const response = await fetch(LOGO_SRC);
    const logo = await new Promise<string>((resolve, reject) => {
      response.blob().then((blob) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      }, reject);
    });

    let page = newPage();
    const code = qrDataUrl([
      company.name, spec.title, spec.party?.lines[0] ?? '', `Date: ${stamp()}`,
      `Records: ${spec.sections.reduce((n, s) => n + s.rows.length, 0)}`, `Phone: ${company.phone}`,
    ].filter(Boolean).join('\n'));
    letterhead(page.body, company, logo, spec.title, code);
    await Promise.all(Array.from(page.body.querySelectorAll('img'), (img) => img.decode().catch(() => undefined)));
    const full = () => page.body.offsetHeight > H - 34 - footerH;

    if (spec.party) {
      const block = el(page.body, 'div', 'border:1px solid #e2e8f0;border-left:4px solid #E31837;border-radius:6px;padding:9px 12px;margin-bottom:10px');
      el(block, 'div', 'font-size:9.5px;font-weight:800;color:#64748b;text-transform:uppercase', spec.party.label);
      spec.party.lines.filter(Boolean).forEach((line, i) => el(block, 'div', i === 0 ? 'font-size:14px;font-weight:800' : '', line));
    }
    if (spec.summary?.length) {
      const strip = el(page.body, 'div', 'display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px');
      spec.summary.forEach(([label, value]) => {
        const card = el(strip, 'div', 'flex:1;min-width:130px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:7px 10px');
        el(card, 'div', 'font-size:9px;font-weight:800;color:#64748b;text-transform:uppercase', label);
        el(card, 'div', 'font-size:15px;font-weight:800', value);
      });
    }

    for (const section of spec.sections) {
      const money = moneyColumns(section);
      let tbody: HTMLElement;
      const startTable = (heading?: string) => {
        if (heading) el(page.body, 'div', 'font-size:12.5px;font-weight:800;margin:6px 0', heading);
        const table = el(page.body, 'table', 'width:100%;border-collapse:collapse;margin-bottom:10px');
        tbody = el(table, 'tbody', '');
        const tr = el(tbody, 'tr', '');
        section.headers.forEach((h, i) => el(tr, 'th', `border:1px solid #cbd5e1;background:#fde8eb;color:#0B1220;padding:${dense ? '5px 4px' : '6px 7px'};font-size:${dense ? 8.5 : 10}px;font-weight:800;text-transform:uppercase;text-align:${money[i] ? 'right' : 'left'}`, h));
      };
      const addRow = (cells: Cell[], index: number, total = false) => {
        const draw = () => {
          const tr = el(tbody, 'tr', total ? 'background:#0B1220;color:#fff;font-weight:800' : index % 2 ? 'background:#f8fafc' : '');
          section.headers.forEach((_, i) => {
            const n = money[i] ? toNumber(cells[i]) : null;
            const text = n === null ? String(cells[i] ?? '') : grouped(n);
            // only very long unbroken text (e-mail, ids) may break inside a word; dates and names stay whole
            const wrap = /\S{19,}/.test(text) ? 'anywhere' : 'break-word';
            el(tr, 'td', `border:1px solid ${total ? '#0B1220' : '#e2e8f0'};padding:${dense ? '4px' : '5px 7px'};font-size:${dense ? 9.5 : 11.5}px;vertical-align:top;overflow-wrap:${wrap};text-align:${money[i] ? 'right' : 'left'}`, text);
          });
          return tr;
        };
        const tr = draw();
        if (full()) { // move the row to a fresh page, repeating the column headings
          tr.remove();
          page = newPage();
          startTable(section.heading && `${section.heading} (continued)`);
          draw();
        }
      };

      startTable(section.heading);
      if (full()) { page = newPage(); startTable(section.heading); }
      section.rows.forEach((row, i) => addRow(row, i));
      if (!section.rows.length) {
        const td = el(el(tbody!, 'tr', ''), 'td', 'border:1px solid #e2e8f0;padding:14px;text-align:center;color:#64748b', 'No records') as HTMLTableCellElement;
        td.colSpan = section.headers.length;
      }
      const totals = totalsRow(section);
      if (totals) addRow(totals, 0, true);
    }

    const by = currentUser();
    const count = spec.sections.reduce((n, s) => n + s.rows.length, 0);
    const note = () => el(page.body, 'div', 'font-size:10px;color:#64748b', `${count} records${by ? ` • Prepared by ${by}` : ''} • v${APP_VERSION}`);
    const noteEl = note();
    if (full()) { noteEl.remove(); page = newPage(); note(); }

    for (let i = 0; i < pages.length; i++) {
      const { box, pageNo } = pages[i];
      pageNo.textContent = `Page ${i + 1} of ${pages.length}`;
      const canvas = await html2canvas(box, { scale: 2, backgroundColor: '#ffffff', logging: false });
      if (i > 0) pdf.addPage();
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.93), 'JPEG', 0, 0, pageW, pageH, undefined, 'FAST');
      const origin = box.getBoundingClientRect();
      box.querySelectorAll<HTMLElement>('[data-link]').forEach((a) => {
        const r = a.getBoundingClientRect();
        pdf.link(((r.left - origin.left) / W) * pageW, ((r.top - origin.top) / H) * pageH,
          (r.width / W) * pageW, (r.height / H) * pageH, { url: a.dataset.link! });
      });
    }
  } finally {
    pages.forEach((p) => p.box.remove());
    fix.remove();
  }
  pdf.save(spec.filename.endsWith('.pdf') ? spec.filename : `${spec.filename}.pdf`);
}

export function downloadPDF(filename: string, headers: string[], rows: Cell[][], title = 'Report'): Promise<void> {
  return downloadDocument({ filename, title: reportTitle(title), sections: [{ headers, rows }] });
}

// ── Excel & CSV ──────────────────────────────────────────────────────────────

function save(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadXLSX(filename: string, headers: string[], rows: Cell[][], sheetName = 'Data'): Promise<void> {
  const company = await getCompany();
  const money = moneyColumns({ headers, rows });
  const clean = rows.map((row) => headers.map((_, i) => (money[i] ? toNumber(row[i]) ?? '' : row[i] ?? '')));
  const logo = await fetch(LOGO_SRC).then((r) => r.arrayBuffer()).then((b) => new Uint8Array(b)).catch(() => undefined);
  const bytes = buildXlsx({
    sheetName,
    letterhead: [company.name, company.address, contactLine(company), legalLine(company)].filter(Boolean),
    title: reportTitle(sheetName),
    meta: `Generated: ${stamp()}  •  ${rows.length} records  •  StarNet Business OS v${APP_VERSION}`,
    headers,
    rows: clean,
    totals: totalsRow({ headers, rows }),
    logo,
  });
  save(filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`,
    new Blob([bytes as unknown as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
}

function csvCell(value: Cell): string {
  let s = String(value ?? '');
  // a cell starting with = or @ would run as a formula when the file is opened
  if (/^[=@\t\r]/.test(s) || /^[+-](?![\d.\s-]*$)/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** `rows[0]` is the heading row. The letterhead is written above it. */
export async function downloadCSV(filename: string, rows: Cell[][]): Promise<void> {
  const company = await getCompany();
  const [headers = [], ...body] = rows;
  const section = { headers: headers.map((h) => String(h ?? '')), rows: body };
  const title = filename.replace(/\.csv$/, '').replace(/-?\d{4}-\d{2}(-\d{2})?/g, '').replace(/-to\b/g, '').replace(/[-_]+/g, ' ').trim();
  const totals = totalsRow(section);
  const all: Cell[][] = [
    [company.name], [company.address], [`Contact: ${contactLine(company)}`],
    [reportTitle(title).toUpperCase()], [`Generated: ${stamp()}`, `${body.length} records`], [],
    headers, ...body, ...(totals ? [totals] : []),
  ];
  const csv = all.map((row) => row.map(csvCell).join(',')).join('\r\n');
  save(filename, new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' }));
}

// ── Single printed document (invoice / receipt) ──────────────────────────────

/**
 * Saves an on-page invoice as PDF: one A4 page, two A5 copies side by side on A4, or an 80 mm roll receipt.
 */
export async function downloadElementPDF(source: HTMLElement, filename: string, paper: 'a4' | 'a5' | 'pos'): Promise<void> {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);
  const fix = document.createElement('style');
  fix.textContent = 'img { display: inline-block !important; }';
  document.head.appendChild(fix);

  const capture = async (sheet: HTMLElement) => {
    const clone = sheet.cloneNode(true) as HTMLElement;
    // captured at full size; A5 is reached by placing the image smaller
    clone.style.cssText += ';display:block;position:fixed;left:-20000px;top:0;margin:0;zoom:1';
    document.body.appendChild(clone);
    try {
      await Promise.all(Array.from(clone.querySelectorAll('img'), (img) => img.decode().catch(() => undefined)));
      return await html2canvas(clone, { scale: 2, backgroundColor: '#ffffff', logging: false });
    } finally {
      clone.remove();
    }
  };

  try {
    const sheets = Array.from(source.querySelectorAll<HTMLElement>('[data-sheet]'));
    const first = await capture(sheets[0]);
    const pdf = paper === 'pos'
      ? new jsPDF({ unit: 'mm', format: [80, Math.max((first.height * 80) / first.width, 90)] })
      : new jsPDF({ unit: 'mm', format: 'a4' });
    const pageH = pdf.internal.pageSize.getHeight();
    const width = paper === 'pos' ? 80 : 210;
    const room = paper === 'a5' ? pageH / 2 : pageH; // half-page copies stack one above the other
    const place = (canvas: HTMLCanvasElement, top: number) => {
      const height = (canvas.height * width) / canvas.width;
      const fit = Math.min(1, room / height); // a copy never spills out of its part of the page
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', (width - width * fit) / 2, top, width * fit, height * fit);
    };
    place(first, 0);
    if (paper === 'a5' && sheets[1]) {
      place(await capture(sheets[1]), room);
    }
    pdf.save(`${filename}.pdf`);
  } finally {
    fix.remove();
  }
}
