/**
 * Customer messages (bill, due reminder, payment thanks) and the free ways to send them:
 * WhatsApp, the phone's own SMS app and e-mail. Mirrors the placeholders in backend/routers/notifications.py.
 */
import type { Company } from './company';
import type { Invoice } from '@/types';
import { formatDate } from './utils';

export type MessageKind = 'bill_notice' | 'due_reminder' | 'payment_confirm';
export type Lang = 'en' | 'bn';

export const KIND_LABELS: Record<string, Record<Lang, string>> = {
  bill_notice: { bn: 'নতুন বিলের খবর', en: 'New bill' },
  due_reminder: { bn: 'বকেয়া আদায়ের তাগাদা', en: 'Due reminder' },
  payment_confirm: { bn: 'টাকা পাওয়ার ধন্যবাদ', en: 'Payment received' },
  manual: { bn: 'নিজের লেখা', en: 'Own message' },
  bulk: { bn: 'সবাইকে একসাথে', en: 'To everyone' },
};

/** Words the owner can tap into a message; each is replaced with the customer's own value. */
export const PLACEHOLDERS: { key: string; bn: string; en: string; sample: string }[] = [
  { key: '{name}', bn: 'গ্রাহকের নাম', en: 'Customer name', sample: 'রহিম উদ্দিন' },
  { key: '{customer_id}', bn: 'গ্রাহক আইডি', en: 'Customer ID', sample: 'SN-001' },
  { key: '{month}', bn: 'বিলের মাস', en: 'Bill month', sample: '2027-01' },
  { key: '{invoice_number}', bn: 'ইনভয়েস নম্বর', en: 'Invoice no.', sample: 'INV-2027-0001' },
  { key: '{amount}', bn: 'বিলের টাকা', en: 'Bill amount', sample: '500' },
  { key: '{paid_amount}', bn: 'জমা দেওয়া টাকা', en: 'Amount paid', sample: '500' },
  { key: '{balance}', bn: 'বাকি টাকা', en: 'Balance', sample: '500' },
  { key: '{due_date}', bn: 'শেষ তারিখ', en: 'Last date', sample: '10 Jan 2027' },
  { key: '{company_name}', bn: 'দোকানের নাম', en: 'Shop name', sample: 'StarNet' },
  { key: '{company_phone}', bn: 'দোকানের ফোন', en: 'Shop phone', sample: '01700-000000' },
];

export const DEFAULT_MESSAGES: Record<MessageKind, Record<Lang, string>> = {
  bill_notice: {
    bn: 'প্রিয় {name},\nআপনার {month} মাসের ইন্টারনেট বিল ৳{amount} তৈরি হয়েছে।\nইনভয়েস: {invoice_number}\nপরিশোধের শেষ তারিখ: {due_date}\nপ্রয়োজনে কল করুন: {company_phone}\nধন্যবাদ, {company_name}',
    en: 'Dear {name},\nYour internet bill for {month} is BDT {amount}.\nInvoice: {invoice_number}\nPlease pay by {due_date}.\nHelp line: {company_phone}\nThank you, {company_name}',
  },
  due_reminder: {
    bn: 'সম্মানিত {name},\nআপনার ইন্টারনেট বিলের ৳{balance} বকেয়া আছে (ইনভয়েস {invoice_number}, শেষ তারিখ {due_date})।\nনিরবচ্ছিন্ন সেবা পেতে অনুগ্রহ করে দ্রুত পরিশোধ করুন। ইতিমধ্যে পরিশোধ করে থাকলে আমাদের জানান।\nযোগাযোগ: {company_phone}\nধন্যবাদ, {company_name}',
    en: 'Dear {name},\nBDT {balance} is due on your internet bill (invoice {invoice_number}, due date {due_date}).\nPlease pay soon to keep your connection running. If you have already paid, kindly let us know.\nContact: {company_phone}\nThank you, {company_name}',
  },
  payment_confirm: {
    bn: 'প্রিয় {name},\nআপনার ৳{paid_amount} পেমেন্ট আমরা পেয়েছি। ✅\nইনভয়েস: {invoice_number} ({month})\nবর্তমান বকেয়া: ৳{balance}\nআমাদের সাথে থাকার জন্য আন্তরিক ধন্যবাদ।\n{company_name}, {company_phone}',
    en: 'Dear {name},\nWe have received your payment of BDT {paid_amount}. ✅\nInvoice: {invoice_number} ({month})\nBalance now: BDT {balance}\nThank you for staying with us.\n{company_name}, {company_phone}',
  },
};

const money = (n: number) => (Math.round(n * 100) / 100).toLocaleString('en-IN');

export function fillMessage(template: string, invoice: Invoice, company: Company, received?: number): string {
  const paid = invoice.paid_amount ?? 0;
  const balance = invoice.status === 'paid' ? 0 : Math.max(0, invoice.final_amount - paid);
  const values: Record<string, string> = {
    '{name}': invoice.customer?.name ?? '',
    '{customer_id}': invoice.customer?.customer_id ?? '',
    '{month}': invoice.month_year ?? '',
    '{invoice_number}': invoice.invoice_number,
    '{amount}': money(invoice.final_amount),
    '{paid_amount}': money(received ?? paid),
    '{balance}': money(balance),
    '{due_date}': formatDate(invoice.due_date),
    '{status}': invoice.status,
    '{company_name}': company.name,
    '{company_phone}': company.phone,
    '{phone}': invoice.customer?.phone ?? '',
  };
  return template.replace(/\{[a-z_]+\}/g, (key) => values[key] ?? key);
}

/** 017xxxxxxxx → 88017xxxxxxxx, the form WhatsApp expects. */
function international(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return digits.startsWith('0') ? `88${digits}` : digits;
}

export const whatsappLink = (phone: string, text: string) => `https://wa.me/${international(phone)}?text=${encodeURIComponent(text)}`;
export const smsLink = (phone: string, text: string) => `sms:${phone.replace(/[^\d+]/g, '')}?body=${encodeURIComponent(text)}`;
export const mailLink = (email: string, subject: string, text: string) =>
  `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
