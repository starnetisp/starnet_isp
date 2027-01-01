'use client';

import { useQuery } from '@tanstack/react-query';
import api from '@/lib/api';
import { LOGO_SRC, contactLine, toCompany } from '@/lib/company';
import { qrDataUrl } from '@/lib/qr';

/** Company header that appears only on paper (print and PDF). */
export default function Letterhead({ title }: { title: string }) {
  const { data } = useQuery({
    queryKey: ['isp-settings'],
    queryFn: async () => (await api.get('/settings')).data,
    staleTime: 300_000,
  });
  const company = toCompany(data);
  const now = new Date().toLocaleString('en-GB');
  const qr = typeof document === 'undefined' ? '' : qrDataUrl([company.name, title, `Date: ${now}`, `Phone: ${company.phone}`].join('\n'), 4);

  return (
    <div className="pdf-only mb-4">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, paddingBottom: 10, borderBottom: '3px solid #E31837' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={LOGO_SRC} alt={company.name} style={{ width: 170, height: 'auto' }} />
        <div style={{ textAlign: 'right', color: '#334155', fontSize: 11 }}>
          <div style={{ fontSize: 20, fontWeight: 900, color: '#0B1220' }}>{company.name}</div>
          <div>{company.address}</div>
          <div>{contactLine(company)}</div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {qr && <img src={qr} alt="QR code" style={{ width: 76, height: 76, flex: 'none' }} />}
      </div>
      <div style={{ marginTop: 10, padding: '7px 12px', background: '#0B1220', color: '#fff', borderRadius: 6, fontWeight: 800, display: 'flex', justifyContent: 'space-between' }}>
        <span>{title}</span>
        <span style={{ fontWeight: 400, fontSize: 11 }}>{now}</span>
      </div>
    </div>
  );
}
