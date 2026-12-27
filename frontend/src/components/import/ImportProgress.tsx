import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  History,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import {
  ImportExecuteResponse,
  downloadErrorReportCsv,
} from '../../services/importApi';

interface ImportProgressProps {
  executing: boolean;
  result: ImportExecuteResponse | null;
  onOpenHistory?: () => void;
}

export const ImportProgress: React.FC<ImportProgressProps> = ({
  executing,
  result,
  onOpenHistory,
}) => {
  const [downloadingErr, setDownloadingErr] = useState(false);

  if (executing) {
    return (
      <div className="py-10 text-center space-y-4">
        <div className="w-12 h-12 rounded-xl bg-[#062B23]/10 dark:bg-[#E8C58C]/10 flex items-center justify-center mx-auto text-[#062B23] dark:text-[#E8C58C]">
          <Loader2 className="w-6 h-6 animate-spin" />
        </div>
        <div>
          <h4 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3]">
            Validating &amp; Committing Records to ERP Database...
          </h4>
          <p className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-1">
            Running atomic database transaction, foreign-key checks, audit trail logging, and module dashboard sync.
          </p>
        </div>
      </div>
    );
  }

  if (!result) return null;

  const handleDownloadErrors = async () => {
    setDownloadingErr(true);
    try {
      await downloadErrorReportCsv(result.jobId);
    } finally {
      setDownloadingErr(false);
    }
  };

  return (
    <div className="space-y-4">
      <div
        className={`p-4 rounded-xl border flex items-start gap-3 ${
          result.rolledBack
            ? 'bg-[#DC5555]/10 border-[#DC5555]/30 text-[#DC5555]'
            : result.failedRows > 0
            ? 'bg-[#D69A28]/10 border-[#D69A28]/30 text-[#926223] dark:text-[#FBBF24]'
            : 'bg-[#27865A]/10 border-[#27865A]/30 text-[#2D624D] dark:text-[#E8C58C]'
        }`}
      >
        {result.rolledBack ? (
          <RotateCcw className="w-5 h-5 shrink-0 mt-0.5" />
        ) : result.failedRows > 0 ? (
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
        ) : (
          <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
        )}
        <div className="min-w-0 flex-1">
          <div className="text-sm font-bold">
            {result.rolledBack
              ? 'Batch Rolled Back (All-or-Nothing Mode)'
              : result.failedRows > 0
              ? 'Import Completed with Partial Errors'
              : 'Database Import Completed Successfully'}
          </div>
          <div className="text-xs mt-1 opacity-90">
            Import Job ID: <span className="font-mono font-semibold">{result.jobId}</span> · Status:{' '}
            <span className="font-semibold">{result.status}</span>
          </div>
          {result.message && <p className="text-xs mt-1">{result.message}</p>}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3 rounded-lg bg-[#F4EEE4] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
          <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">Inserted Rows</div>
          <div className="text-lg font-mono font-bold tabular-nums text-[#27865A]">
            {result.insertedRows}
          </div>
        </div>
        <div className="p-3 rounded-lg bg-[#F4EEE4] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
          <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">Updated Rows</div>
          <div className="text-lg font-mono font-bold tabular-nums text-[#062B23] dark:text-[#E8C58C]">
            {result.updatedRows}
          </div>
        </div>
        <div className="p-3 rounded-lg bg-[#F4EEE4] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
          <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">Skipped Rows</div>
          <div className="text-lg font-mono font-bold tabular-nums text-[#D69A28]">
            {result.skippedRows}
          </div>
        </div>
        <div className="p-3 rounded-lg bg-[#F4EEE4] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
          <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">Failed Rows</div>
          <div className="text-lg font-mono font-bold tabular-nums text-[#DC5555]">
            {result.failedRows}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <div className="flex flex-wrap items-center gap-2">
          {result.errors.length > 0 && (
            <button
              type="button"
              onClick={handleDownloadErrors}
              disabled={downloadingErr}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-[#0D2620] border border-[#DC5555]/40 text-xs font-semibold text-[#DC5555] hover:bg-[#DC5555]/5 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{downloadingErr ? 'Preparing...' : 'Download Error Report (CSV)'}</span>
            </button>
          )}
          {onOpenHistory && (
            <button
              type="button"
              onClick={onOpenHistory}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold text-[#26352F] dark:text-[#F0ECE3] hover:border-[#B99A65] whitespace-nowrap cursor-pointer"
            >
              <History className="w-3.5 h-3.5" />
              <span>View in Import History</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
