import React, { useState } from 'react';
import { Check, Copy, Download, FileSpreadsheet } from 'lucide-react';
import {
  copyTextToClipboard,
  downloadTextFile,
  tableToCSV,
  tableToMarkdown,
  tableToTSV,
  type TableCell,
} from '../utils/formatters';

interface CopyTableButtonProps {
  headers: string[];
  rows: TableCell[][];
  filenameBase?: string;
  label?: string;
  compact?: boolean;
}

export const CopyTableButton: React.FC<CopyTableButtonProps> = ({
  headers,
  rows,
  filenameBase = 'table-export',
  label = 'Copy Table (Excel / Sheets)',
  compact = false,
}) => {
  const [copiedMode, setCopiedMode] = useState<'tsv' | 'md' | null>(null);

  const handleCopyTSV = async () => {
    const tsv = tableToTSV(headers, rows);
    const ok = await copyTextToClipboard(tsv);
    if (ok) {
      setCopiedMode('tsv');
      setTimeout(() => setCopiedMode(null), 2200);
    }
  };

  const handleCopyMarkdown = async () => {
    const md = tableToMarkdown(headers, rows);
    const ok = await copyTextToClipboard(md);
    if (ok) {
      setCopiedMode('md');
      setTimeout(() => setCopiedMode(null), 2200);
    }
  };

  const handleDownloadCSV = () => {
    const csv = tableToCSV(headers, rows);
    downloadTextFile(`${filenameBase}.csv`, csv, 'text/csv;charset=utf-8;');
  };

  return (
    <div className="inline-flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        onClick={handleCopyTSV}
        title="Copies tab-separated table ready to paste directly into Excel or Google Sheets"
        className={`inline-flex items-center gap-1.5 rounded-lg border font-medium transition cursor-pointer ${
          copiedMode === 'tsv'
            ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
            : 'border-indigo-200 bg-indigo-50/80 text-indigo-700 hover:bg-indigo-100'
        } ${compact ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-xs'}`}
      >
        {copiedMode === 'tsv' ? (
          <>
            <Check className="h-3.5 w-3.5" />
            <span>Copied for Excel / Sheets!</span>
          </>
        ) : (
          <>
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>{label}</span>
          </>
        )}
      </button>

      <button
        type="button"
        onClick={handleCopyMarkdown}
        title="Copy as Markdown table"
        className={`inline-flex items-center gap-1 rounded-lg border font-medium transition cursor-pointer ${
          copiedMode === 'md'
            ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
        } ${compact ? 'px-2 py-1 text-xs' : 'px-2.5 py-1.5 text-xs'}`}
      >
        {copiedMode === 'md' ? (
          <>
            <Check className="h-3.5 w-3.5" />
            <span>Copied MD</span>
          </>
        ) : (
          <>
            <Copy className="h-3.5 w-3.5" />
            <span>MD</span>
          </>
        )}
      </button>

      <button
        type="button"
        onClick={handleDownloadCSV}
        title="Download as CSV file"
        className={`inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 cursor-pointer ${
          compact ? 'px-2 py-1 text-xs' : 'px-2.5 py-1.5 text-xs'
        }`}
      >
        <Download className="h-3.5 w-3.5" />
        <span>CSV</span>
      </button>
    </div>
  );
};
