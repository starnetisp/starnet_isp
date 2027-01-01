'use client';

import type { CSSProperties, ReactNode } from 'react';
import type { Invoice } from '@/types';
import { formatDate, formatCurrency } from '@/lib/utils';
import { LOGO_SRC, contactLine, legalLine, toCompany } from '@/lib/company';
import { takaInWords } from '@/lib/words';
import { qrDataUrl } from '@/lib/qr';

interface Props {
  invoice: Invoice;
  /** a5 = two small copies (customer + office) on one A4 sheet */
  mode?: 'a4' | 'a5' | 'pos';
  settings?: Parameters<typeof toCompany>[0];
}

const RED = '#E31837';
const NAVY = '#0B1220';
const MUTED = '#64748b';
const LINE = '#e2e8f0';

const METHODS: Record<string, string> = { cash: 'Cash', bkash: 'bKash', nagad: 'Nagad', bank: 'Bank' };

const label: CSSProperties = { fontSize: '8pt', fontWeight: 800, color: MUTED, textTransform: 'uppercase', letterSpacing: '0.06em' };

function Row({ name, children, strong }: { name: string; children: ReactNode; strong?: boolean }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '2px 0' }}>
      <span style={{ color: MUTED }}>{name}</span>
      <span style={{ fontWeight: strong ? 800 : 600, textAlign: 'right', overflowWrap: 'anywhere' }}>{children}</span>
    </div>
  );
}

export default function InvoicePrint({ invoice, mode = 'a4', settings }: Props) {
  const company = toCompany(settings);
  const pos = mode === 'pos';
  const isPaid = invoice.status === 'paid';
  const cancelled = invoice.status === 'cancelled';
  const paid = invoice.payment?.amount ?? invoice.paid_amount ?? 0;
  const balance = isPaid || cancelled ? 0 : Math.max(0, invoice.final_amount - (invoice.paid_amount ?? 0));
  const docTitle = isPaid ? 'PAYMENT RECEIPT' : 'INVOICE';
  const stamp = cancelled ? 'CANCELLED' : isPaid ? 'PAID' : invoice.status === 'overdue' ? 'OVERDUE' : 'UNPAID';
  const stampColor = isPaid ? '#059669' : cancelled ? MUTED : RED;
  const fmt = (n: number) => formatCurrency(n, 'en');
  const c = invoice.customer;

  const lines: [string, number][] = [[`Internet service — ${invoice.month_year}`, invoice.amount]];
  if (invoice.discount > 0) lines.push(['Discount', -invoice.discount]);
  if ((invoice.late_fee ?? 0) > 0) lines.push(['Late fee', invoice.late_fee ?? 0]);

  // what a scan shows: enough to check a paper copy against the records, with no server needed
  const qr = typeof document === 'undefined' ? '' : qrDataUrl([
    company.name,
    `${docTitle}: ${invoice.invoice_number}`,
    `ID: ${c?.customer_id ?? ''}`,
    `Month: ${invoice.month_year}`,
    `Total: BDT ${invoice.final_amount.toFixed(2)}`,
    `Balance: BDT ${balance.toFixed(2)}`,
    `Status: ${stamp}`,
    `Phone: ${company.phone}`,
  ].join('\n'));

  const cell: CSSProperties = { padding: pos ? '4px 2px' : '9px 12px', borderBottom: `1px solid ${LINE}`, verticalAlign: 'top' };

  const sheet = (copy?: string) => (
    <div
      className={pos ? 'print-receipt' : 'print-invoice'}
      data-sheet
      style={{
        background: '#fff', color: '#0f172a', fontSize: pos ? '8.5pt' : '10.5pt', lineHeight: 1.45,
        padding: pos ? '5mm' : '14mm 15mm',
        ...(copy ? { width: '210mm', margin: 0, zoom: 0.705 } : null),
      }}
    >
      {copy && <div style={{ ...label, textAlign: 'right', marginBottom: 4 }}>{copy}</div>}
      {/* Letterhead */}
      <div style={{ display: 'flex', flexDirection: pos ? 'column' : 'row', alignItems: 'center', justifyContent: 'space-between', gap: pos ? 4 : 18, paddingBottom: 10, borderBottom: `3px solid ${RED}`, textAlign: pos ? 'center' : 'left' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={LOGO_SRC} alt={company.name} style={{ width: pos ? '42mm' : '52mm', height: 'auto' }} />
        <div style={{ textAlign: pos ? 'center' : 'right', flex: 1 }}>
          <div style={{ fontSize: pos ? '11pt' : '17pt', fontWeight: 900, color: NAVY }}>{company.name}</div>
          <div style={{ fontStyle: 'italic', color: RED, fontSize: '8.5pt' }}>{company.tagline}</div>
          <div style={{ fontSize: pos ? '8pt' : '9.5pt' }}>{company.address}</div>
          <div style={{ fontSize: pos ? '8pt' : '9.5pt' }}>{contactLine(company)}</div>
          {legalLine(company) && <div style={{ fontSize: '8pt', color: MUTED }}>{legalLine(company)}</div>}
        </div>
      </div>

      {/* Title bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, margin: '10px 0', padding: pos ? '5px 8px' : '8px 12px', background: NAVY, color: '#fff', borderRadius: 6 }}>
        <span style={{ fontWeight: 900, letterSpacing: '0.08em', fontSize: pos ? '9pt' : '13pt' }}>{docTitle}</span>
        <span style={{ fontWeight: 800, whiteSpace: 'nowrap' }}>{invoice.invoice_number}</span>
      </div>

      {/* Customer and dates */}
      <div style={{ display: 'flex', flexDirection: pos ? 'column' : 'row', gap: pos ? 6 : 16, marginBottom: 12 }}>
        <div style={{ flex: 1.2, border: `1px solid ${LINE}`, borderLeft: `4px solid ${RED}`, borderRadius: 6, padding: '8px 10px', overflowWrap: 'anywhere' }}>
          <div style={label}>Bill to</div>
          <div style={{ fontWeight: 900, fontSize: pos ? '9.5pt' : '12pt' }}>{c?.name}</div>
          <div>ID: {c?.customer_id}</div>
          <div>Phone: {c?.phone}</div>
          {c?.address && <div>{c.address}</div>}
        </div>
        <div style={{ flex: 1, border: `1px solid ${LINE}`, borderRadius: 6, padding: '8px 10px' }}>
          <Row name="Billing month">{invoice.month_year}</Row>
          <Row name="Issue date">{formatDate(invoice.issue_date)}</Row>
          <Row name="Due date">{formatDate(invoice.due_date)}</Row>
          {invoice.paid_date && <Row name="Paid date" strong>{formatDate(invoice.paid_date)}</Row>}
        </div>
      </div>

      {/* Charges */}
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ background: '#fde8eb' }}>
            <th style={{ ...cell, ...label, color: NAVY, textAlign: 'left' }}>Description</th>
            <th style={{ ...cell, ...label, color: NAVY, textAlign: 'right' }}>Amount</th>
          </tr>
        </thead>
        <tbody>
          {lines.map(([name, value]) => (
            <tr key={name}>
              <td style={cell}>{name}</td>
              <td style={{ ...cell, textAlign: 'right', whiteSpace: 'nowrap' }}>{value < 0 ? `- ${fmt(-value)}` : fmt(value)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Totals + stamp */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginTop: 10 }}>
        <div style={{ border: `3px solid ${stampColor}`, color: stampColor, borderRadius: 8, padding: pos ? '3px 8px' : '6px 18px', fontWeight: 900, fontSize: pos ? '10pt' : '18pt', letterSpacing: '0.1em', transform: 'rotate(-6deg)' }}>
          {stamp}
        </div>
        <div style={{ width: pos ? '60%' : '46%' }}>
          <Row name="Total" strong>{fmt(invoice.final_amount)}</Row>
          {paid > 0 && <Row name="Paid">{fmt(paid)}</Row>}
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginTop: 4, padding: pos ? '4px 6px' : '7px 10px', background: NAVY, color: '#fff', borderRadius: 6, fontWeight: 900 }}>
            <span>Balance due</span>
            <span style={{ whiteSpace: 'nowrap' }}>{fmt(balance)}</span>
          </div>
        </div>
      </div>

      <div style={{ marginTop: 8, fontSize: pos ? '7.5pt' : '9.5pt' }}>
        <span style={{ color: MUTED }}>In words: </span>
        <strong>{takaInWords(invoice.final_amount)}</strong>
      </div>

      {invoice.payment && (
        <div style={{ marginTop: 10, border: `1px solid ${LINE}`, borderRadius: 6, padding: '8px 10px' }}>
          <div style={label}>Payment details</div>
          <Row name="Method">{METHODS[invoice.payment.payment_method] ?? invoice.payment.payment_method}</Row>
          {invoice.payment.transaction_id && <Row name="Transaction ID">{invoice.payment.transaction_id}</Row>}
          {invoice.payment.received_by && <Row name="Received by">{invoice.payment.received_by}</Row>}
        </div>
      )}

      {!isPaid && !cancelled && (
        <div style={{ marginTop: 10, color: RED, fontWeight: 800, textAlign: 'center' }}>
          Please pay by {formatDate(invoice.due_date)}
        </div>
      )}

      {/* Verification code */}
      <div style={{ display: 'flex', flexDirection: pos ? 'column' : 'row', alignItems: 'center', gap: 10, marginTop: 12, textAlign: pos ? 'center' : 'left' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {qr && <img src={qr} alt="QR code" style={{ width: pos ? '28mm' : '27mm', height: pos ? '28mm' : '27mm' }} />}
        <div style={{ fontSize: '8.5pt', color: MUTED }}>
          <div style={{ fontWeight: 800, color: '#0f172a' }}>Scan to verify</div>
          <div>{invoice.invoice_number} • {fmt(invoice.final_amount)}</div>
        </div>
      </div>

      {/* Signatures */}
      {!pos && (
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '14mm', fontSize: '9pt', color: MUTED }}>
          <div style={{ width: '55mm', borderTop: '1px solid #94a3b8', textAlign: 'center', paddingTop: 4 }}>Customer signature</div>
          <div style={{ width: '55mm', borderTop: '1px solid #94a3b8', textAlign: 'center', paddingTop: 4 }}>Authorised signature</div>
        </div>
      )}

      {/* Footer */}
      <div className="print-footer" style={{ marginTop: pos ? 10 : 18, paddingTop: 8, borderTop: `1px solid ${LINE}`, textAlign: 'center', fontSize: pos ? '7.5pt' : '8.5pt', color: MUTED }}>
        <div style={{ fontWeight: 800, color: '#0f172a' }}>Thank you for choosing {company.name}!</div>
        <div>This is a computer generated {isPaid ? 'receipt' : 'invoice'}.</div>
        <div>Developer: SUMON • Powered by ABO Enterprise</div>
      </div>
    </div>
  );

  if (mode !== 'a5') return <div id="invoice-print" className="print-only">{sheet()}</div>;

  return (
    <div id="invoice-print" className="print-pair print-only" style={{ width: '297mm', background: '#fff' }}>
      <div style={{ display: 'flex', alignItems: 'flex-start' }}>
        {sheet('Customer copy')}
        <div style={{ borderLeft: '1px dashed #94a3b8', height: '208mm' }} />
        {sheet('Office copy')}
      </div>
    </div>
  );
}
