'use client';

import { useAppStore } from '@/store/store';
import en from '@/i18n/en';
import bn from '@/i18n/bn';
import { APP_VERSION, COMPANY_URL, DEVELOPER_URL } from '@/lib/brand';

const LINK = 'inline-block py-2 px-2 font-bold text-brandRed hover:underline underline-offset-2 rounded';

/** Developer and company credits, each with its own link. */
export default function Credits({ className = '' }: { className?: string }) {
  const language = useAppStore((s) => s.language);
  const t = language === 'bn' ? bn : en;

  return (
    <div className={`flex flex-col items-center gap-1 text-center text-[11px] text-gray-500 dark:text-gray-400 ${className}`}>
      <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
        <span>
          {t.brand.developer}{' '}
          <a href={DEVELOPER_URL} target="_blank" rel="noopener noreferrer" className={LINK}>
            {t.brand.developerName}
          </a>
        </span>
        <span aria-hidden="true" className="text-gray-300 dark:text-gray-600">•</span>
        <a href={COMPANY_URL} target="_blank" rel="noopener noreferrer" className={LINK}>
          {t.brand.poweredBy}
        </a>
      </p>
      <p className="text-[10px] text-gray-400 dark:text-gray-500">
        {t.brand.copyright.replace('{year}', new Date().toLocaleDateString(language === 'bn' ? 'bn-BD' : 'en-GB', { year: 'numeric' }))} · v{APP_VERSION}
      </p>
    </div>
  );
}
