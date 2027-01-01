'use client';

import Link from 'next/link';

interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface Props {
  items: BreadcrumbItem[];
}

export default function Breadcrumb({ items }: Props) {
  return (
    <nav aria-label="Breadcrumb" className="hidden md:flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400 mb-1">
      {items.map((item, i) => (
        <span key={i} className="flex items-center gap-1.5">
          {i > 0 && <i className="fa-solid fa-chevron-right text-[9px] text-gray-300 dark:text-gray-600" aria-hidden="true" />}
          {item.href && i < items.length - 1 ? (
            <Link href={item.href} className="hover:text-brandRed dark:hover:text-brandRed transition-colors font-medium">
              {item.label}
            </Link>
          ) : (
            <span className={i === items.length - 1 ? 'font-bold text-gray-700 dark:text-gray-200' : 'font-medium'}>
              {item.label}
            </span>
          )}
        </span>
      ))}
    </nav>
  );
}
