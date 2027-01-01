'use client';

import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '@/lib/api';
import { useAppStore } from '@/store/store';
import { swalError, swalSuccess } from '@/lib/swal';
import { DEFAULT_MESSAGES, KIND_LABELS, Lang, MessageKind, PLACEHOLDERS } from '@/lib/messages';
import type { SMSTemplate } from '@/types';

const KINDS: { kind: MessageKind; icon: string; bn: string; en: string }[] = [
  { kind: 'bill_notice', icon: 'fa-file-invoice', bn: 'নতুন বিল তৈরি হলে', en: 'When a bill is made' },
  { kind: 'due_reminder', icon: 'fa-bell', bn: 'টাকা বাকি থাকলে', en: 'When money is due' },
  { kind: 'payment_confirm', icon: 'fa-circle-check', bn: 'টাকা পাওয়ার পর', en: 'After a payment' },
];

const preview = (text: string) => text.replace(/\{[a-z_]+\}/g, (k) => PLACEHOLDERS.find((p) => p.key === k)?.sample ?? k);

/** One card per moment a customer is messaged. No codes to type: values are added with buttons. */
export default function TemplateManager() {
  const { language, hasPermission } = useAppStore();
  const bn = language === 'bn';
  const canEdit = hasPermission('sms', 'update');
  const [editing, setEditing] = useState<MessageKind | null>(null);
  const [lang, setLang] = useState<Lang>('bn');
  const [draft, setDraft] = useState<Record<Lang, string>>({ bn: '', en: '' });
  const [saving, setSaving] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);

  const { data: templates, refetch } = useQuery<SMSTemplate[]>({
    queryKey: ['sms-templates'],
    queryFn: async () => (await api.get('/notifications/sms/templates')).data,
  });
  const saved = (kind: MessageKind) => templates?.find((t) => t.sms_type === kind && t.is_active);

  const open = (kind: MessageKind) => {
    const t = saved(kind);
    setDraft({ bn: t?.message_bn || DEFAULT_MESSAGES[kind].bn, en: t?.message_en || DEFAULT_MESSAGES[kind].en });
    setEditing(kind);
  };

  const insert = (key: string) => {
    const el = box.current;
    const at = el?.selectionStart ?? draft[lang].length;
    const end = el?.selectionEnd ?? at;
    setDraft((d) => ({ ...d, [lang]: d[lang].slice(0, at) + key + d[lang].slice(end) }));
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(at + key.length, at + key.length); });
  };

  const save = async (kind: MessageKind) => {
    setSaving(true);
    const body = { name: KIND_LABELS[kind].en, sms_type: kind, message_en: draft.en.trim(), message_bn: draft.bn.trim(), is_active: true };
    try {
      const t = saved(kind);
      if (t) await api.put(`/notifications/sms/templates/${t.id}`, body);
      else await api.post('/notifications/sms/templates', body);
      swalSuccess(bn ? 'মেসেজ সেভ হয়েছে' : 'Message saved');
      setEditing(null);
      refetch();
    } catch {
      swalError(bn ? 'সেভ করা যায়নি' : 'Could not save');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-sm font-black text-gray-800 dark:text-gray-200">{bn ? 'গ্রাহকের মেসেজ (SMS, WhatsApp, ইমেইল)' : 'Customer messages (SMS, WhatsApp, e-mail)'}</h3>
        <p className="text-xs text-gray-500">{bn ? 'যেটা বদলাতে চান সেটায় চাপ দিন।' : 'Tap the one you want to change.'}</p>
      </div>
      {KINDS.map(({ kind, icon, ...label }) => (
        <div key={kind} className="rounded-2xl border border-gray-200 dark:border-gray-700 overflow-hidden">
          <button type="button" disabled={!canEdit} onClick={() => (editing === kind ? setEditing(null) : open(kind))} className="w-full flex items-start gap-3 p-3 text-left">
            <span className="w-9 h-9 shrink-0 rounded-xl bg-brandRed/10 text-brandRed flex items-center justify-center"><i className={`fa-solid ${icon}`} /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-gray-800 dark:text-gray-100">{label[language]}</span>
              <span className="block text-xs text-gray-500 line-clamp-2">{preview(saved(kind)?.message_bn || DEFAULT_MESSAGES[kind].bn)}</span>
            </span>
            {canEdit && <i className={`fa-solid ${editing === kind ? 'fa-chevron-up' : 'fa-pen'} text-gray-400 mt-1`} />}
          </button>

          {editing === kind && (
            <div className="p-3 border-t border-gray-100 dark:border-gray-700 space-y-3 bg-gray-50 dark:bg-gray-900/40">
              <div className="flex gap-1">
                {(['bn', 'en'] as const).map((l) => (
                  <button key={l} type="button" onClick={() => setLang(l)} className={`px-4 py-1.5 rounded-lg text-xs font-bold ${lang === l ? 'bg-brandRed text-white' : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300'}`}>
                    {l === 'bn' ? 'বাংলা' : 'English'}
                  </button>
                ))}
              </div>
              <textarea ref={box} className="form-input text-sm" rows={7} value={draft[lang]} onChange={(e) => setDraft({ ...draft, [lang]: e.target.value })} />
              <div>
                <p className="text-[11px] text-gray-500 mb-1.5">{bn ? 'মেসেজে বসাতে চাপুন:' : 'Tap to add to the message:'}</p>
                <div className="flex flex-wrap gap-1.5">
                  {PLACEHOLDERS.map((p) => (
                    <button key={p.key} type="button" onClick={() => insert(p.key)} className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">
                      + {p[language]}
                    </button>
                  ))}
                </div>
              </div>
              <div className="rounded-xl bg-white dark:bg-gray-800 p-3">
                <p className="text-[11px] font-bold text-gray-400 mb-1">{bn ? 'গ্রাহক যেমন দেখবেন' : 'What the customer sees'}</p>
                <p className="text-sm whitespace-pre-wrap break-words text-gray-800 dark:text-gray-100">{preview(draft[lang])}</p>
              </div>
              <div className="flex flex-wrap gap-2 justify-end">
                <button type="button" className="btn-secondary !text-xs mr-auto" onClick={() => setDraft(DEFAULT_MESSAGES[kind])}>{bn ? 'আগের সুন্দর লেখা ফেরান' : 'Use recommended text'}</button>
                <button type="button" className="btn-secondary !text-xs" onClick={() => setEditing(null)}>{bn ? 'বাতিল' : 'Cancel'}</button>
                <button type="button" className="btn-primary !text-xs" disabled={saving || !draft.en.trim() || !draft.bn.trim()} onClick={() => save(kind)}>{bn ? 'সেভ করুন' : 'Save'}</button>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
