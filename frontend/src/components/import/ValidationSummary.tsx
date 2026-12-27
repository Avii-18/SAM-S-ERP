import React from 'react';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';
import {
  CommitMode,
  DuplicateStrategy,
  RowValidationError,
} from '../../services/importApi';

interface ValidationSummaryProps {
  summary: {
    totalRows: number;
    validRows: number;
    invalidRows: number;
    duplicateInFileRows: number;
    existingDbDuplicateRows: number;
    attentionRows: number;
  };
  validationErrors: RowValidationError[];
  duplicateStrategy: DuplicateStrategy;
  commitMode: CommitMode;
  enforcePendingApproval: boolean;
  onChangeDuplicateStrategy: (strategy: DuplicateStrategy) => void;
  onChangeCommitMode: (mode: CommitMode) => void;
}

export const ValidationSummary: React.FC<ValidationSummaryProps> = ({
  summary,
  validationErrors,
  duplicateStrategy,
  commitMode,
  enforcePendingApproval,
  onChangeDuplicateStrategy,
  onChangeCommitMode,
}) => {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="p-3 rounded-lg bg-[#F4EEE4] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
          <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">Total Records</div>
          <div className="text-lg font-mono font-bold tabular-nums">{summary.totalRows}</div>
        </div>
        <div className="p-3 rounded-lg bg-[#F4EEE4] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
          <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">Valid Records</div>
          <div className="text-lg font-mono font-bold tabular-nums text-[#27865A]">
            {summary.validRows}
          </div>
        </div>
        <div className="p-3 rounded-lg bg-[#F4EEE4] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
          <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">Invalid Records</div>
          <div className="text-lg font-mono font-bold tabular-nums text-[#DC5555]">
            {summary.invalidRows}
          </div>
        </div>
        <div className="p-3 rounded-lg bg-[#F4EEE4] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
          <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">Duplicate Records</div>
          <div className="text-lg font-mono font-bold tabular-nums text-[#D69A28]">
            {summary.duplicateInFileRows + summary.existingDbDuplicateRows}
          </div>
        </div>
        <div className="p-3 rounded-lg bg-[#F4EEE4] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
          <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">Needs Attention</div>
          <div className="text-lg font-mono font-bold tabular-nums text-[#D69A28]">
            {summary.attentionRows}
          </div>
        </div>
      </div>

      {enforcePendingApproval && (
        <div className="flex items-start gap-2.5 p-3 rounded-lg bg-[#27865A]/10 border border-[#27865A]/30 text-xs text-[#26352F] dark:text-[#F0ECE3]">
          <Info className="w-4 h-4 text-[#27865A] shrink-0 mt-0.5" />
          <span>
            <span className="font-semibold">Approval Workflow Guardrail Active:</span> Imported approval records always start in a pending review state and never auto-approve upon import.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-3.5 rounded-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] space-y-2">
          <div className="text-xs font-semibold text-[#26352F] dark:text-[#F0ECE3]">
            Duplicate Record Strategy
          </div>
          <div className="space-y-1.5 text-xs">
            {(
              [
                {
                  id: 'INSERT_ONLY',
                  label: 'Insert Only',
                  desc: 'Create new records and skip records whose unique ID already exists.',
                },
                {
                  id: 'UPDATE_EXISTING',
                  label: 'Update Existing',
                  desc: 'Update only matching records already in the database; skip new ones.',
                },
                {
                  id: 'UPSERT',
                  label: 'Insert or Update (Upsert)',
                  desc: 'Insert new rows and update existing matching database records.',
                },
              ] as const
            ).map((opt) => (
              <label
                key={opt.id}
                className="flex items-start gap-2 p-2 rounded-md hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F] cursor-pointer"
              >
                <input
                  type="radio"
                  name="duplicateStrategy"
                  checked={duplicateStrategy === opt.id}
                  onChange={() => onChangeDuplicateStrategy(opt.id)}
                  className="mt-0.5 accent-[#062B23]"
                />
                <div>
                  <div className="font-semibold text-[#26352F] dark:text-[#F0ECE3]">{opt.label}</div>
                  <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">{opt.desc}</div>
                </div>
              </label>
            ))}
          </div>
        </div>

        <div className="p-3.5 rounded-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] space-y-2">
          <div className="text-xs font-semibold text-[#26352F] dark:text-[#F0ECE3]">
            Validation Error Handling
          </div>
          <div className="space-y-1.5 text-xs">
            <label className="flex items-start gap-2 p-2 rounded-md hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F] cursor-pointer">
              <input
                type="radio"
                name="commitMode"
                checked={commitMode === 'SKIP_INVALID'}
                onChange={() => onChangeCommitMode('SKIP_INVALID')}
                className="mt-0.5 accent-[#062B23]"
              />
              <div>
                <div className="font-semibold text-[#26352F] dark:text-[#F0ECE3]">
                  Import Valid Records &amp; Skip Invalid Rows
                </div>
                <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                  Commits all valid rows to the database and generates a downloadable error report for failed rows.
                </div>
              </div>
            </label>
            <label className="flex items-start gap-2 p-2 rounded-md hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F] cursor-pointer">
              <input
                type="radio"
                name="commitMode"
                checked={commitMode === 'ALL_OR_NOTHING'}
                onChange={() => onChangeCommitMode('ALL_OR_NOTHING')}
                className="mt-0.5 accent-[#062B23]"
              />
              <div>
                <div className="font-semibold text-[#26352F] dark:text-[#F0ECE3]">
                  All-or-Nothing Atomic Batch (Rollback on Any Error)
                </div>
                <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                  Zero partial writes: rolls back the entire upload if any row fails validation.
                </div>
              </div>
            </label>
          </div>
        </div>
      </div>

      {validationErrors.length > 0 ? (
        <div className="border border-[#DC5555]/30 rounded-lg overflow-hidden">
          <div className="px-3.5 py-2 bg-[#DC5555]/10 border-b border-[#DC5555]/20 flex items-center gap-2 text-xs font-semibold text-[#DC5555]">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>Row Validation Errors ({validationErrors.length})</span>
          </div>
          <div className="max-h-48 overflow-y-auto divide-y divide-[#E8DFD2] dark:divide-[#1C3D34] bg-white dark:bg-[#0D2620] text-xs">
            {validationErrors.slice(0, 100).map((err, idx) => (
              <div key={idx} className="px-3.5 py-2 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="font-mono font-semibold text-[#DC5555]">Row {err.rowNumber}</span>
                  <span className="mx-1.5 text-[#B99A65]">·</span>
                  <span className="font-semibold text-[#26352F] dark:text-[#F0ECE3]">
                    {err.excelColumn || err.fieldName}
                  </span>
                  <span className="mx-1.5 text-[#718078]">—</span>
                  <span className="text-[#718078] dark:text-[#9BB1A7]">{err.errorMessage}</span>
                </div>
                {err.rawValue && (
                  <span className="font-mono text-[11px] text-[#B99A65] shrink-0 max-w-[160px] truncate">
                    &ldquo;{err.rawValue}&rdquo;
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-[#27865A]/10 border border-[#27865A]/30 text-xs text-[#2D624D] dark:text-[#E8C58C]">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>Zero validation errors found. All records are clean and verified against database constraints.</span>
        </div>
      )}
    </div>
  );
};
