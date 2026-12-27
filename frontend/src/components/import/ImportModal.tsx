import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Database,
  FileSpreadsheet,
  Loader2,
  X,
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import {
  CommitMode,
  DuplicateStrategy,
  ImportEntityPublicConfig,
  ImportExecuteResponse,
  ImportPreviewResponse,
  executeImportUpload,
  fetchImportConfigs,
  previewImportUpload,
} from '../../services/importApi';
import { FileUploader } from './FileUploader';
import { ColumnMapper } from './ColumnMapper';
import { DataPreview } from './DataPreview';
import { ValidationSummary } from './ValidationSummary';
import { ImportProgress } from './ImportProgress';

interface ImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  entityOptions?: string[];
  defaultEntityKey?: string;
  moduleTitle?: string;
  onImportSuccess?: (result: ImportExecuteResponse) => void;
}

type WizardStep = 1 | 2 | 3 | 4 | 5;

const STEPS: Array<{ id: WizardStep; label: string }> = [
  { id: 1, label: 'Upload' },
  { id: 2, label: 'Column Mapping' },
  { id: 3, label: 'Preview' },
  { id: 4, label: 'Validation' },
  { id: 5, label: 'Import' },
];

export const ImportModal: React.FC<ImportModalProps> = ({
  isOpen,
  onClose,
  entityOptions,
  defaultEntityKey,
  moduleTitle,
  onImportSuccess,
}) => {
  const { activeProject, applyBackendSyncPayload, navigateTo } = useERP();

  const [configs, setConfigs] = useState<ImportEntityPublicConfig[]>([]);
  const [loadingConfigs, setLoadingConfigs] = useState(false);
  const [selectedEntityKey, setSelectedEntityKey] = useState<string>(
    defaultEntityKey || entityOptions?.[0] || ''
  );
  const [step, setStep] = useState<WizardStep>(1);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [duplicateStrategy, setDuplicateStrategy] = useState<DuplicateStrategy>('INSERT_ONLY');
  const [commitMode, setCommitMode] = useState<CommitMode>('SKIP_INVALID');
  const [preview, setPreview] = useState<ImportPreviewResponse | null>(null);
  const [mapping, setMapping] = useState<Record<string, string | null>>({});
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [executeResult, setExecuteResult] = useState<ImportExecuteResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setStep(1);
    setSelectedFile(null);
    setPreview(null);
    setMapping({});
    setDuplicateStrategy('INSERT_ONLY');
    setCommitMode('SKIP_INVALID');
    setExecuteResult(null);
    setErrorMsg(null);

    let cancelled = false;
    setLoadingConfigs(true);
    fetchImportConfigs()
      .then((all) => {
        if (cancelled) return;
        const filtered =
          entityOptions && entityOptions.length > 0
            ? entityOptions
                .map((key) => all.find((e) => e.entityKey === key))
                .filter((e): e is ImportEntityPublicConfig => Boolean(e))
            : all;
        const list = filtered.length > 0 ? filtered : all;
        setConfigs(list);
        const preferred =
          (defaultEntityKey && list.find((c) => c.entityKey === defaultEntityKey)?.entityKey) ||
          (entityOptions?.[0] && list.find((c) => c.entityKey === entityOptions[0])?.entityKey) ||
          list[0]?.entityKey ||
          '';
        setSelectedEntityKey(preferred);
        if (['projects', 'project_milestones', 'project_progress_updates'].includes(preferred)) {
          setDuplicateStrategy('UPSERT');
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Unable to load import definitions.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingConfigs(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, defaultEntityKey, entityOptions]);

  const activeEntity = useMemo(
    () => configs.find((c) => c.entityKey === selectedEntityKey) || configs[0] || null,
    [configs, selectedEntityKey]
  );

  const computedUnmappedAndMissing = useMemo(() => {
    if (!activeEntity || !preview) {
      return { unmappedColumns: [] as string[], missingRequiredFields: [] as string[] };
    }
    const unmapped = preview.headers.filter((h) => !mapping[h]);
    const mappedKeys = new Set(Object.values(mapping).filter((v): v is string => Boolean(v)));
    const missing = activeEntity.fields
      .filter((f) => f.required && !mappedKeys.has(f.key))
      .map((f) => f.key);
    return { unmappedColumns: unmapped, missingRequiredFields: missing };
  }, [activeEntity, preview, mapping]);

  if (!isOpen) return null;

  const runPreviewRequest = async (
    customMapping?: Record<string, string | null>,
    customStrategy?: DuplicateStrategy
  ): Promise<ImportPreviewResponse | null> => {
    if (!selectedFile || !activeEntity) return null;
    setLoadingPreview(true);
    setErrorMsg(null);
    try {
      const resp = await previewImportUpload({
        entityKey: activeEntity.entityKey,
        file: selectedFile,
        activeProjectId: activeProject?.id,
        columnMapping: customMapping,
        duplicateStrategy: customStrategy || duplicateStrategy,
      });
      setPreview(resp);
      setMapping(resp.mapping || {});
      return resp;
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Spreadsheet parsing failed.');
      return null;
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleAnalyzeFile = async () => {
    const resp = await runPreviewRequest(undefined, duplicateStrategy);
    if (resp) {
      setStep(2);
    }
  };

  const handleApplyMapping = async () => {
    const resp = await runPreviewRequest(mapping, duplicateStrategy);
    if (resp) {
      setStep(3);
    }
  };

  const handleProceedToValidation = async () => {
    const resp = await runPreviewRequest(mapping, duplicateStrategy);
    if (resp) {
      setStep(4);
    }
  };

  const handleChangeDuplicateStrategy = async (strategy: DuplicateStrategy) => {
    setDuplicateStrategy(strategy);
    await runPreviewRequest(mapping, strategy);
  };

  const handleExecuteImport = async () => {
    if (!selectedFile || !activeEntity) return;
    setStep(5);
    setExecuting(true);
    setErrorMsg(null);
    try {
      const res = await executeImportUpload({
        entityKey: activeEntity.entityKey,
        file: selectedFile,
        activeProjectId: activeProject?.id,
        columnMapping: mapping,
        duplicateStrategy,
        commitMode,
      });
      setExecuteResult(res);
      if (res.erpData) {
        applyBackendSyncPayload(res.erpData);
      }
      onImportSuccess?.(res);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to execute import.');
      setStep(4);
    } finally {
      setExecuting(false);
    }
  };

  const handleOpenHistory = () => {
    onClose();
    navigateTo('office', 'office-imports');
  };

  const canImportRecords =
    Boolean(preview) &&
    computedUnmappedAndMissing.missingRequiredFields.length === 0 &&
    (commitMode === 'ALL_OR_NOTHING' || (preview?.summary.validRows || 0) > 0);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Enterprise Excel and CSV Import Wizard"
    >
      <div className="w-full max-w-5xl max-h-[92vh] flex flex-col rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-[#F8F5EF] dark:bg-[#0B221D] border-b border-[#E8DFD2] dark:border-[#1C3D34] flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#062B23] text-[#E8C58C] flex items-center justify-center shrink-0 mt-0.5">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-[#B99A65] dark:text-[#E8C58C]">
                <span>{moduleTitle || activeEntity?.category || 'Enterprise Data Import'}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{activeProject?.code || 'PORTFOLIO'}</span>
                <span aria-hidden="true">·</span>
                <span>Transactional Database Sync</span>
              </div>
              <h3 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3] truncate mt-0.5">
                Bulk Excel / CSV Import — {activeEntity?.label || 'Select Module Entity'}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={executing}
            aria-label="Close import modal"
            className="p-1.5 rounded-lg text-[#718078] hover:text-[#26352F] dark:hover:text-white hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F] cursor-pointer shrink-0 disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Stepper */}
        <div className="px-5 py-2.5 bg-[#F4EEE4]/70 dark:bg-[#16201E] border-b border-[#E8DFD2] dark:border-[#1C3D34] flex items-center gap-2 overflow-x-auto shrink-0">
          {STEPS.map((s, idx) => {
            const isCompleted = step > s.id;
            const isCurrent = step === s.id;
            return (
              <React.Fragment key={s.id}>
                <div
                  className={`flex items-center gap-2 px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 ${
                    isCurrent
                      ? 'bg-[#062B23] text-white'
                      : isCompleted
                      ? 'text-[#27865A] dark:text-[#E8C58C]'
                      : 'text-[#718078] dark:text-[#9BB1A7]'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full text-[10px] font-mono font-bold flex items-center justify-center ${
                      isCurrent
                        ? 'bg-white/20 text-white'
                        : isCompleted
                        ? 'bg-[#27865A]/15 text-[#27865A] dark:text-[#E8C58C]'
                        : 'bg-[#E8DFD2]/60 dark:bg-[#1C3D34] text-[#718078] dark:text-[#9BB1A7]'
                    }`}
                  >
                    {isCompleted ? <Check className="w-2.5 h-2.5" /> : s.id}
                  </span>
                  <span>{s.label}</span>
                </div>
                {idx < STEPS.length - 1 && (
                  <span className="text-[#C5B8A5] dark:text-[#324641] text-xs select-none">/</span>
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {loadingConfigs ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-[#718078] dark:text-[#9BB1A7]">
              <Loader2 className="w-5 h-5 animate-spin text-[#062B23] dark:text-[#E8C58C]" />
              <span>Loading ERP schema mapping rules...</span>
            </div>
          ) : (
            <>
              {step === 1 && (
                <div className="space-y-4">
                  {configs.length > 1 && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0B221D] border border-[#E8DFD2] dark:border-[#1C3D34]">
                      <div>
                        <label className="block text-[11px] font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                          Target ERP Module / Dataset
                        </label>
                        <select
                          value={selectedEntityKey}
                          onChange={(e) => {
                            const nextKey = e.target.value;
                            setSelectedEntityKey(nextKey);
                            setDuplicateStrategy(
                              ['projects', 'project_milestones', 'project_progress_updates'].includes(nextKey)
                                ? 'UPSERT'
                                : 'INSERT_ONLY'
                            );
                            setPreview(null);
                            setMapping({});
                            setErrorMsg(null);
                          }}
                          className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold text-[#26352F] dark:text-[#F0ECE3]"
                        >
                          {configs.map((cfg) => (
                            <option key={cfg.entityKey} value={cfg.entityKey}>
                              {cfg.label} ({cfg.category})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex flex-col justify-center text-xs text-[#718078] dark:text-[#9BB1A7]">
                        <div className="font-semibold text-[#26352F] dark:text-[#F0ECE3]">
                          Target Fields ({activeEntity?.fields.length || 0})
                        </div>
                        <p className="text-[11px] mt-0.5 line-clamp-2">
                          {activeEntity?.description}
                        </p>
                      </div>
                    </div>
                  )}

                  <FileUploader
                    entity={activeEntity}
                    selectedFile={selectedFile}
                    onFileSelected={(file) => {
                      setSelectedFile(file);
                      setPreview(null);
                      setErrorMsg(null);
                    }}
                    loading={loadingPreview}
                    errorMsg={errorMsg}
                  />
                </div>
              )}

              {step === 2 && activeEntity && preview && (
                <ColumnMapper
                  entity={activeEntity}
                  headers={preview.headers}
                  detectedTypes={preview.detectedTypes}
                  mapping={mapping}
                  unmappedColumns={computedUnmappedAndMissing.unmappedColumns}
                  missingRequiredFields={computedUnmappedAndMissing.missingRequiredFields}
                  onChangeMapping={(excelCol, fieldKey) =>
                    setMapping((prev) => ({ ...prev, [excelCol]: fieldKey }))
                  }
                />
              )}

              {step === 3 && activeEntity && preview && (
                <DataPreview
                  entity={activeEntity}
                  previewRows={preview.previewRows}
                  totalRows={preview.summary.totalRows}
                  mapping={mapping}
                />
              )}

              {step === 4 && activeEntity && preview && (
                <ValidationSummary
                  summary={preview.summary}
                  validationErrors={preview.validationErrors}
                  duplicateStrategy={duplicateStrategy}
                  commitMode={commitMode}
                  enforcePendingApproval={activeEntity.enforcePendingApproval}
                  onChangeDuplicateStrategy={handleChangeDuplicateStrategy}
                  onChangeCommitMode={setCommitMode}
                />
              )}

              {step === 5 && (
                <ImportProgress
                  executing={executing}
                  result={executeResult}
                  onOpenHistory={handleOpenHistory}
                />
              )}

              {errorMsg && step !== 1 && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-[#DC5555]/10 border border-[#DC5555]/30 text-xs text-[#DC5555]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 bg-[#F8F5EF] dark:bg-[#0B221D] border-t border-[#E8DFD2] dark:border-[#1C3D34] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-[11px] text-[#718078] dark:text-[#9BB1A7]">
            {preview ? (
              <>
                <Database className="w-3.5 h-3.5 text-[#27865A]" />
                <span>
                  Sheet: <span className="font-mono font-semibold">{preview.file.sheetName}</span> ·{' '}
                  <span className="font-mono tabular-nums">{preview.summary.totalRows}</span> rows
                </span>
              </>
            ) : (
              <span>Upload .xlsx, .xls, or .csv to begin schema validation.</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {step === 1 && (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-medium text-[#26352F] dark:text-[#F0ECE3] hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F] whitespace-nowrap cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!selectedFile || !activeEntity || loadingPreview}
                  onClick={handleAnalyzeFile}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold hover:bg-[#0B382D] disabled:opacity-45 whitespace-nowrap cursor-pointer"
                >
                  {loadingPreview ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Parsing Columns...</span>
                    </>
                  ) : (
                    <>
                      <span>Analyze &amp; Auto-Map</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </>
            )}

            {step === 2 && (
              <>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-medium text-[#26352F] dark:text-[#F0ECE3] hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F] whitespace-nowrap cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  disabled={loadingPreview}
                  onClick={handleApplyMapping}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold hover:bg-[#0B382D] disabled:opacity-45 whitespace-nowrap cursor-pointer"
                >
                  {loadingPreview ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Validating Rows...</span>
                    </>
                  ) : (
                    <>
                      <span>Apply Mapping &amp; Preview</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </>
            )}

            {step === 3 && (
              <>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-medium text-[#26352F] dark:text-[#F0ECE3] hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F] whitespace-nowrap cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Adjust Mapping</span>
                </button>
                <button
                  type="button"
                  disabled={loadingPreview}
                  onClick={handleProceedToValidation}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold hover:bg-[#0B382D] disabled:opacity-45 whitespace-nowrap cursor-pointer"
                >
                  <span>Validation Summary</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </>
            )}

            {step === 4 && (
              <>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-medium text-[#26352F] dark:text-[#F0ECE3] hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F] whitespace-nowrap cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Preview</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-medium text-[#718078] hover:text-[#26352F] dark:hover:text-white whitespace-nowrap cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!canImportRecords || loadingPreview || executing}
                  onClick={handleExecuteImport}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold hover:bg-[#0B382D] disabled:opacity-45 whitespace-nowrap cursor-pointer"
                >
                  <Database className="w-3.5 h-3.5" />
                  <span>
                    {commitMode === 'ALL_OR_NOTHING'
                      ? `Commit Atomic Batch (${preview?.summary.totalRows || 0})`
                      : `Import Valid Records (${preview?.summary.validRows || 0})`}
                  </span>
                </button>
              </>
            )}

            {step === 5 && !executing && (
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold hover:bg-[#0B382D] whitespace-nowrap cursor-pointer"
              >
                Done &amp; Sync Workspace
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
