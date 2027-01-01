'use client';

import { useState } from 'react';
import { downloadCSV, downloadPDF, downloadXLSX } from '@/lib/utils';
import { swalError } from '@/lib/swal';

interface Props {
  /** file name without extension */
  name: string;
  title: string;
  headers: string[];
  rows: (string | number | null | undefined)[][];
}

/** PDF / Excel / CSV buttons for one table. */
export default function ExportButtons({ name, title, headers, rows }: Props) {
  const [busy, setBusy] = useState(false);

  const run = async (job: () => Promise<void>) => {
    setBusy(true);
    try {
      await job();
    } catch {
      swalError('Export failed', 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const disabled = busy || rows.length === 0;

  return (
    <div className="flex items-center gap-2 flex-wrap no-print">
      <button type="button" disabled={disabled} className="btn-primary !py-2 flex items-center gap-1.5"
        onClick={() => run(() => downloadPDF(name, headers, rows, title))}>
        <i className={`fa-solid ${busy ? 'fa-spinner fa-spin' : 'fa-file-pdf'}`} /> PDF
      </button>
      <button type="button" disabled={disabled} className="btn-secondary !py-2 flex items-center gap-1.5 disabled:opacity-50"
        onClick={() => run(() => downloadXLSX(name, headers, rows, title))}>
        <i className="fa-solid fa-file-excel text-emerald-600" /> Excel
      </button>
      <button type="button" disabled={disabled} className="btn-secondary !py-2 flex items-center gap-1.5 disabled:opacity-50"
        onClick={() => run(() => downloadCSV(`${name}.csv`, [headers, ...rows]))}>
        <i className="fa-solid fa-file-csv" /> CSV
      </button>
    </div>
  );
}
