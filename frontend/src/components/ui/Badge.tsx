import { getStatusColor, getPaymentMethodColor } from '@/lib/utils';

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold capitalize ${getStatusColor(status)}`}>
      {status}
    </span>
  );
}

export function PaymentMethodBadge({ method }: { method: string }) {
  const labelMap: Record<string, string> = {
    cash: 'Cash', bkash: 'bKash', nagad: 'Nagad', bank: 'Bank',
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold ${getPaymentMethodColor(method)}`}>
      {labelMap[method] || method}
    </span>
  );
}
