'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

/**
 * On phones, wide tables are shown as one card per row (CSS: `table[data-cards]`).
 * This copies each column heading onto its cells so the card can label the value.
 * Printed invoices are left as real tables.
 */
export function useMobileCardTables(ready: boolean) {
  const pathname = usePathname();

  useEffect(() => {
    if (!ready) return;
    const main = document.querySelector('main');
    if (!main) return;

    const label = () => {
      main.querySelectorAll('table').forEach((table) => {
        if (table.closest('#invoice-print')) return;
        const heads = table.querySelectorAll(':scope > thead > tr');
        if (heads.length !== 1) return;
        const titles = Array.from(heads[0].children, (th) => th.textContent?.trim() ?? '');
        table.setAttribute('data-cards', '');
        table.querySelectorAll(':scope > tbody > tr').forEach((tr) => {
          Array.from(tr.children).forEach((cell, i) => {
            const value = (cell as HTMLTableCellElement).colSpan > 1 ? '' : titles[i] ?? '';
            if (cell.getAttribute('data-label') !== value) cell.setAttribute('data-label', value);
          });
        });
      });
    };

    label();
    // childList/characterData only: our own attribute writes do not re-trigger it
    const observer = new MutationObserver(label);
    observer.observe(main, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [pathname, ready]);
}
