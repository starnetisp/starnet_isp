import api from '@/lib/api';
import type { Invoice } from '@/types';

export async function sendSMSForInvoice(inv: Invoice, language = 'en'): Promise<boolean> {
  if (!inv.customer?.name || !inv.customer_id) return false;
  // Fallback message used when no template is configured for this sms_type
  const fallbackMsg = `Dear ${inv.customer.name}, your invoice ${inv.invoice_number} of ৳${inv.final_amount.toFixed(2)} is ${inv.status}. Due: ${inv.due_date}. Pay now to avoid late fees. - StarNet ISP`;
  try {
    await api.post('/notifications/sms/send', {
      customer_id: inv.customer_id,
      message: fallbackMsg,
      sms_type: inv.status === 'overdue' ? 'due_reminder' : 'bill_notice',
      invoice_id: inv.id,
      language,
    });
    return true;
  } catch {
    return false;
  }
}
