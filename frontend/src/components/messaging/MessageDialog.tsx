'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { create } from 'zustand';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import Modal from '@/components/ui/Modal';
import { useAppStore } from '@/store/store';
import { toCompany } from '@/lib/company';
import { DEFAULT_MESSAGES, KIND_LABELS, Lang, MessageKind, fillMessage, mailLink, smsLink, whatsappLink } from '@/lib/messages';
import type { Invoice, SMSTemplate } from '@/types';

interface Request {
  invoice: Invoice;
  kind: MessageKind;
  /** amount taken just now, for the thank-you message */
  received?: number;
}

const useMessageStore = create<{ request: Request | null; set: (r: Request | null) => void }>((set) => ({
  request: null,
  set: (request) => set({ request }),
}));

/** Opens the "send a message to the customer" window from anywhere. */
export const openMessage = (invoice: Invoice, kind: MessageKind, received?: number) =>
  useMessageStore.getState().set({ invoice, kind, received });

export default function MessageDialog() {
  const { request, set } = useMessageStore();
  const { language, hasPermission } = useAppStore();
  const bn = language === 'bn';
  const [lang, setLang] = useState<Lang>('bn');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  const { data: settings } = useQuery({
    queryKey: ['isp-settings'],
    queryFn: async () => (await api.get('/settings')).data,
    staleTime: 600_000,
    enabled: !!request,
  });
  const { data: templates } = useQuery<SMSTemplate[]>({
    queryKey: ['sms-templates'],
    queryFn: async () => (await api.get('/notifications/sms/templates')).data,
    staleTime: 600_000,
    enabled: !!request && hasPermission('sms', 'view'),
  });

  useEffect(() => {
    if (!request) return;
    const own = templates?.find((t) => t.sms_type === request.kind && t.is_active);
    const raw = (lang === 'bn' ? own?.message_bn : own?.message_en) || DEFAULT_MESSAGES[request.kind][lang];
    setText(fillMessage(raw, request.invoice, toCompany(settings), request.received));
  }, [request, lang, templates, settings]);

  if (!request) return null;

  const { invoice, kind } = request;
  const customer = invoice.customer;
  const phone = customer?.phone ?? '';
  const email = customer?.email ?? '';
  const subject = `${KIND_LABELS[kind].en} — ${invoice.invoice_number} — ${toCompany(settings).name}`;
  const close = () => set(null);

  const copy = async () => {
    await navigator.clipboard.writeText(text);
    toast.success(bn ? 'কপি হয়েছে' : 'Copied');
  };

  const sendFromSystem = async () => {
    setSending(true);
    try {
      const { data } = await api.post('/notifications/sms/send', {
        customer_id: invoice.customer_id, invoice_id: invoice.id, sms_type: 'manual', message: text, language: lang,
      });
      if (data.status === 'sent') { toast.success(bn ? 'SMS চলে গেছে' : 'SMS sent'); close(); }
      else toast.error(bn ? 'SMS যায়নি। সেটিংস দেখুন' : 'SMS failed. Check settings');
    } catch {
      toast.error(bn ? 'SMS যায়নি' : 'SMS failed');
    } finally {
      setSending(false);
    }
  };

  const button = 'flex flex-col items-center justify-center gap-1.5 py-3 rounded-2xl text-xs font-bold text-white';
  const off = 'opacity-40 pointer-events-none';

  return (
    <Modal isOpen onClose={close} title={KIND_LABELS[kind][language]} size="md">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="min-w-0">
          <p className="font-black text-gray-900 dark:text-white truncate">{customer?.name}</p>
          <p className="text-xs text-gray-500 truncate">{[phone, email].filter(Boolean).join(' • ')}</p>
        </div>
        <div className="flex gap-1 shrink-0">
          {(['bn', 'en'] as const).map((l) => (
            <button key={l} type="button" onClick={() => setLang(l)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold ${lang === l ? 'bg-brandRed text-white' : 'bg-gray-100 dark:bg-white/10 text-gray-600 dark:text-gray-300'}`}>
              {l === 'bn' ? 'বাংলা' : 'English'}
            </button>
          ))}
        </div>
      </div>

      <label className="form-label" htmlFor="customer-message">{bn ? 'মেসেজ (চাইলে বদলাতে পারেন)' : 'Message (you can edit it)'}</label>
      <textarea id="customer-message" className="form-input text-sm leading-relaxed" rows={8} value={text} onChange={(e) => setText(e.target.value)} />

      <div className="grid grid-cols-4 gap-2 mt-3">
        <a className={`${button} bg-emerald-600 ${phone ? '' : off}`} href={whatsappLink(phone, text)} target="_blank" rel="noopener noreferrer">
          <i className="fa-solid fa-comment-dots text-lg" />WhatsApp
        </a>
        <a className={`${button} bg-blue-600 ${phone ? '' : off}`} href={smsLink(phone, text)}>
          <i className="fa-solid fa-comment-sms text-lg" />SMS
        </a>
        <a className={`${button} bg-brandRed ${email ? '' : off}`} href={mailLink(email, subject, text)}>
          <i className="fa-solid fa-envelope text-lg" />{bn ? 'ইমেইল' : 'Email'}
        </a>
        <button type="button" className={`${button} bg-slate-600`} onClick={copy}>
          <i className="fa-solid fa-copy text-lg" />{bn ? 'কপি' : 'Copy'}
        </button>
      </div>
      {!email && <p className="text-[11px] text-gray-400 mt-2">{bn ? 'ইমেইল পাঠাতে গ্রাহকের তথ্যে ইমেইল যোগ করুন।' : 'Add an e-mail address to the customer to send e-mail.'}</p>}

      {settings?.sms_enabled && hasPermission('sms', 'create') && (
        <button type="button" className="btn-secondary w-full mt-3" disabled={sending} onClick={sendFromSystem}>
          <i className={`fa-solid ${sending ? 'fa-spinner fa-spin' : 'fa-paper-plane'} mr-1.5`} />
          {bn ? 'সিস্টেম থেকে SMS পাঠান' : 'Send SMS from the system'}
        </button>
      )}
    </Modal>
  );
}
