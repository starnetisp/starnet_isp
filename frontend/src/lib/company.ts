import api from './api';
import en from '@/i18n/en';

export const LOGO_SRC = '/brand/starnet-brand-logo.png';

export interface Company {
  name: string;
  tagline: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  taxId: string;
  tradeLicense: string;
}

interface SettingsResponse {
  company_name?: string | null;
  company_tagline?: string | null;
  company_address?: string | null;
  company_phone?: string | null;
  company_email?: string | null;
  company_website?: string | null;
  tax_id?: string | null;
  trade_license?: string | null;
}

/** Settings page values, falling back to the shop's printed details when a field is empty. */
export function toCompany(s?: SettingsResponse): Company {
  return {
    name: s?.company_name || en.receipt.company,
    tagline: s?.company_tagline || 'a higher speed internet',
    address: s?.company_address || en.receipt.address,
    phone: s?.company_phone || en.receipt.phone,
    email: s?.company_email || '',
    website: s?.company_website || '',
    taxId: s?.tax_id || '',
    tradeLicense: s?.trade_license || '',
  };
}

export async function getCompany(): Promise<Company> {
  try {
    return toCompany((await api.get('/settings')).data);
  } catch {
    return toCompany(); // offline: the document is still produced
  }
}

export function contactLine(c: Company): string {
  return [c.phone, c.email, c.website].filter(Boolean).join('  •  ');
}

export function legalLine(c: Company): string {
  return [c.tradeLicense && `Trade License: ${c.tradeLicense}`, c.taxId && `Tax ID: ${c.taxId}`]
    .filter(Boolean)
    .join('  •  ');
}
