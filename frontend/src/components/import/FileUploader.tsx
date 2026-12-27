import React, { useRef, useState } from 'react';
import { Download, FileSpreadsheet, UploadCloud, X, AlertCircle } from 'lucide-react';
import { ImportEntityPublicConfig, downloadImportTemplate } from '../../services/importApi';

const MAX_BYTES = 15 * 1024 * 1024;
const ALLOWED_EXTS = ['.xlsx', '.xls', '.csv'];

interface FileUploaderProps {
  entity: ImportEntityPublicConfig | null;
  selectedFile: File | null;
  onFileSelected: (file: File | null) => void;
  loading?: boolean;
  errorMsg?: string | null;
}

export const FileUploader: React.FC<FileUploaderProps> = ({
  entity,
  selectedFile,
  onFileSelected,
  loading,
  errorMsg,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);

  const validateAndAccept = (file: File | null) => {
    setLocalError(null);
    if (!file) {
      onFileSelected(null);
      return;
    }
    const nameLower = file.name.toLowerCase();
    const validExt = ALLOWED_EXTS.some((ext) => nameLower.endsWith(ext));
    if (!validExt) {
      setLocalError('Unsupported format. Please select an .xlsx, .xls, or .csv file.');
      return;
    }
    if (file.size === 0) {
      setLocalError('The selected file is empty (0 bytes).');
      return;
    }
    if (file.size > MAX_BYTES) {
      setLocalError('File exceeds the maximum 15 MB limit.');
      return;
    }
    onFileSelected(file);
  };

  const handleDownloadTemplate = async () => {
    if (!entity) return;
    setDownloadingTemplate(true);
    setLocalError(null);
    try {
      await downloadImportTemplate(entity.entityKey);
    } catch (err: unknown) {
      setLocalError(err instanceof Error ? err.message : 'Unable to download Excel template.');
    } finally {
      setDownloadingTemplate(false);
    }
  };

  const displayError = errorMsg || localError;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-lg bg-[#F4EEE4] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-[#26352F] dark:text-[#F0ECE3]">
            Official Excel Template — {entity?.label || 'Module'}
          </div>
          <p className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-0.5">
            Includes required column headers, field guide, allowed values, and a sample record.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadTemplate}
          disabled={!entity || downloadingTemplate}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold text-[#062B23] dark:text-[#E8C58C] hover:border-[#B99A65] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span>{downloadingTemplate ? 'Downloading...' : 'Download Excel Template'}</span>
        </button>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          const dropped = e.dataTransfer.files?.[0] || null;
          validateAndAccept(dropped);
        }}
        onClick={() => !loading && inputRef.current?.click()}
        className={`rounded-xl border-2 border-dashed p-8 text-center transition-colors cursor-pointer ${
          dragOver
            ? 'border-[#27865A] bg-[#27865A]/5'
            : 'border-[#D5C9B8] dark:border-[#1C3D34] bg-[#F8F5EF] dark:bg-[#0B221D] hover:border-[#B99A65]'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          className="hidden"
          onChange={(e) => validateAndAccept(e.target.files?.[0] || null)}
        />
        <div className="w-11 h-11 rounded-xl bg-[#062B23]/10 dark:bg-[#E8C58C]/10 border border-[#062B23]/15 dark:border-[#E8C58C]/20 flex items-center justify-center mx-auto text-[#062B23] dark:text-[#E8C58C]">
          <UploadCloud className="w-5 h-5" />
        </div>
        <div className="mt-3 text-sm font-semibold text-[#26352F] dark:text-[#F0ECE3]">
          Drag and drop your Excel or CSV file here, or click to browse
        </div>
        <div className="mt-1 text-xs text-[#718078] dark:text-[#9BB1A7]">
          Supported formats: <span className="font-mono">.xlsx</span>, <span className="font-mono">.xls</span>, <span className="font-mono">.csv</span> · Max size 15 MB · Up to 10,000 rows
        </div>
      </div>

      {selectedFile && (
        <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34]">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileSpreadsheet className="w-4 h-4 text-[#27865A] shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#26352F] dark:text-[#F0ECE3] truncate">
                {selectedFile.name}
              </div>
              <div className="text-[11px] font-mono tabular-nums text-[#718078] dark:text-[#9BB1A7]">
                {(selectedFile.size / 1024).toFixed(1)} KB
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onFileSelected(null);
            }}
            aria-label="Remove selected file"
            className="p-1.5 rounded-md text-[#718078] hover:text-[#DC5555] hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {displayError && (
        <div className="flex items-start gap-2 p-3 rounded-lg bg-[#DC5555]/10 border border-[#DC5555]/30 text-xs text-[#DC5555] dark:text-[#DC5555]">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{displayError}</span>
        </div>
      )}
    </div>
  );
};
