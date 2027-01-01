const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

const under100 = (n: number) => (n < 20 ? ONES[n] : `${TENS[Math.floor(n / 10)]} ${ONES[n % 10]}`.trim());

function words(n: number): string {
  const parts: string[] = [];
  if (n >= 10000000) { parts.push(`${words(Math.floor(n / 10000000))} Crore`); n %= 10000000; }
  if (n >= 100000) { parts.push(`${under100(Math.floor(n / 100000))} Lakh`); n %= 100000; }
  if (n >= 1000) { parts.push(`${under100(Math.floor(n / 1000))} Thousand`); n %= 1000; }
  if (n >= 100) { parts.push(`${ONES[Math.floor(n / 100)]} Hundred`); n %= 100; }
  if (n) parts.push(under100(n));
  return parts.join(' ');
}

/** "Eight Hundred Taka Only" — for invoices and receipts (lakh/crore counting). */
export function takaInWords(amount: number): string {
  const total = Math.round(Math.abs(amount) * 100);
  const taka = Math.floor(total / 100);
  const paisa = total % 100;
  return `${words(taka) || 'Zero'} Taka${paisa ? ` and ${under100(paisa)} Paisa` : ''} Only`;
}
