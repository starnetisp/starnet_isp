'use client';

import type { Invoice } from '@/types';
import { formatDate, formatCurrency } from '@/lib/utils';
import { LogoPrint } from '@/components/ui/StarNetLogo';
import { BRAND } from '@/lib/design-tokens';

interface Props {
  invoice: Invoice;
  mode?: 'a4' | 'pos';
  settings?: { company_name?: string; company_address?: string; company_phone?: string };
}

export default function InvoicePrint({ invoice, mode = 'a4', settings }: Props) {
  const companyAddress = settings?.company_address ?? 'অন্ধ কল্যাণ মার্কেট (২য় তলা), মেজরটিলা, সিলেট';
  const companyPhone = settings?.company_phone ?? '+8801706-828547 | +8801329-836341';
  const containerClass = mode === 'pos' ? 'print-receipt' : 'print-invoice';
  const isPaid = invoice.status === 'paid' || !!invoice.payment;
  const docTitle = isPaid ? 'PAYMENT RECEIPT' : 'INVOICE';
  const fmt = (n: number) => formatCurrency(n, 'en');

  return (
    <div id="invoice-print" className={`${containerClass} print-only bg-white text-black`}>
      {/* Header */}
      <div className={`flex items-start justify-between mb-5 pb-3 border-b-2 border-gray-800 ${mode === 'pos' ? 'flex-col text-center gap-2' : ''}`}>
        <div className={`flex items-center gap-3 ${mode === 'pos' ? 'justify-center' : ''}`}>
          <div>
            <LogoPrint width={mode === 'pos' ? 120 : 180} containerBg="light" />
            <p className="text-xs text-gray-600 italic mt-0.5">a higher speed internet</p>
          </div>
        </div>
        <div className={`${mode === 'pos' ? 'text-center' : 'text-right'} shrink-0`}>
          <p className={`font-black text-red-600 ${mode === 'pos' ? 'text-sm' : 'text-lg'}`}>
            {docTitle}
          </p>
          <p className="text-[10pt] text-gray-600 leading-snug break-words">
            {companyAddress}
          </p>
          <p className="text-[9pt] text-gray-500">{companyPhone}</p>
        </div>
      </div>

      {/* Invoice Meta */}
      <div className={`grid ${mode === 'pos' ? 'grid-cols-1 gap-1 text-xs' : 'grid-cols-2 gap-4 text-sm'} mb-4`}>
        <div>
          <table className="w-full text-xs">
            <tbody>
              <tr>
                <td className="font-bold pb-1 pr-3 align-top whitespace-nowrap">Invoice No:</td>
                <td className="font-black text-red-600 break-all">{invoice.invoice_number}</td>
              </tr>
              <tr>
                <td className="font-bold pb-1 pr-3 align-top whitespace-nowrap">Issue Date:</td>
                <td>{formatDate(invoice.issue_date)}</td>
              </tr>
              <tr>
                <td className="font-bold pb-1 pr-3 align-top whitespace-nowrap">Due Date:</td>
                <td>{formatDate(invoice.due_date)}</td>
              </tr>
              {invoice.paid_date && (
                <tr>
                  <td className="font-bold pb-1 pr-3 align-top whitespace-nowrap">Paid Date:</td>
                  <td className="text-green-700 font-bold">{formatDate(invoice.paid_date)}</td>
                </tr>
              )}
              <tr>
                <td className="font-bold pb-1 pr-3 align-top whitespace-nowrap">Month:</td>
                <td>{invoice.month_year}</td>
              </tr>
            </tbody>
          </table>
        </div>

        {mode === 'a4' && (
          <div className="bg-gray-50 p-3 rounded break-words">
            <p className="font-black text-xs uppercase mb-2 text-gray-500">Bill To</p>
            <p className="font-black">{invoice.customer?.name}</p>
            <p className="text-xs text-gray-600">{invoice.customer?.customer_id}</p>
            <p className="text-xs text-gray-600">{invoice.customer?.phone}</p>
            <p className="text-xs text-gray-600 mt-1 break-words">{invoice.customer?.address}</p>
          </div>
        )}
      </div>

      {mode === 'pos' && (
        <div className="border border-gray-300 rounded p-2 mb-3 text-xs break-words">
          <p className="font-black">{invoice.customer?.name}</p>
          <p className="break-all">{invoice.customer?.customer_id} | {invoice.customer?.phone}</p>
        </div>
      )}

      {/* Amount Table */}
      <table className="w-full text-xs mb-4 border-collapse">
        <thead>
          <tr className="bg-gray-100">
            <th className="text-left p-2 border border-gray-300 font-bold">Description</th>
            <th className="text-right p-2 border border-gray-300 font-bold whitespace-nowrap">Amount</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="p-2 border border-gray-300 break-words">Internet Service — {invoice.month_year}</td>
            <td className="p-2 border border-gray-300 text-right whitespace-nowrap">{fmt(invoice.amount)}</td>
          </tr>
          {invoice.discount > 0 && (
            <tr>
              <td className="p-2 border border-gray-300 text-green-700">Discount</td>
              <td className="p-2 border border-gray-300 text-right text-green-700 whitespace-nowrap">
                -{fmt(invoice.discount)}
              </td>
            </tr>
          )}
          {(invoice.late_fee ?? 0) > 0 && (
            <tr>
              <td className="p-2 border border-gray-300 text-amber-700">Late Fee</td>
              <td className="p-2 border border-gray-300 text-right text-amber-700 whitespace-nowrap">
                +{fmt(invoice.late_fee ?? 0)}
              </td>
            </tr>
          )}
          <tr className="font-black bg-gray-50">
            <td className="p-2 border border-gray-300">Total Due</td>
            <td className="p-2 border border-gray-300 text-right text-base whitespace-nowrap">
              {fmt(invoice.final_amount)}
            </td>
          </tr>
        </tbody>
      </table>

      {/* Payment Info */}
      {invoice.payment && (
        <div className={`border-2 border-green-500 rounded p-3 mb-4 ${mode === 'pos' ? 'text-xs' : 'text-sm'}`}>
          <p className="font-black text-green-700 mb-1">[PAID]</p>
          <div className="grid grid-cols-2 gap-1 text-xs">
            <span className="font-bold">Method:</span>
            <span className="capitalize break-words">{invoice.payment.payment_method}</span>
            <span className="font-bold">Amount:</span>
            <span className="font-black whitespace-nowrap">{fmt(invoice.payment.amount)}</span>
            {invoice.payment.transaction_id && (
              <>
                <span className="font-bold">TXN ID:</span>
                <span className="break-all">{invoice.payment.transaction_id}</span>
              </>
            )}
            {invoice.payment.received_by && (
              <>
                <span className="font-bold">Received by:</span>
                <span className="break-words">{invoice.payment.received_by}</span>
              </>
            )}
          </div>
        </div>
      )}

      {invoice.status === 'unpaid' && (
        <div className="border-2 border-red-400 rounded p-2 mb-4 text-center">
          <p className="font-black text-red-600 text-sm break-words">
            UNPAID — Please pay by {formatDate(invoice.due_date)}
          </p>
        </div>
      )}

      {/* Footer */}
      <div className={`print-footer border-t border-gray-300 pt-3 text-center ${mode === 'pos' ? 'text-[8pt]' : 'text-xs'} text-gray-500`}>
        <p className="font-bold">Thank you for choosing StarNet!</p>
        <p className="italic" style={{ color: BRAND.red }}>a higher speed internet</p>
        <p className="mt-1 break-words">{companyAddress} | {companyPhone}</p>
        {mode === 'pos' && <p className="mt-2 tracking-widest">- - - - - - - - - - - - - - - -</p>}
      </div>
    </div>
  );
}
