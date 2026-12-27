import { apiFetch } from './api';

export type ImportCategory =
  | 'Office Management'
  | 'Site Management'
  | 'Approval Management'
  | 'CRM'
  | 'Real Estate';

export type DuplicateStrategy = 'INSERT_ONLY' | 'UPDATE_EXISTING' | 'UPSERT';
export type CommitMode = 'SKIP_INVALID' | 'ALL_OR_NOTHING';

export interface ImportFieldPublicDef {
  key: string;
  label: string;
  type: 'string' | 'number' | 'currency' | 'date' | 'email' | 'phone' | 'boolean' | 'enum';
  required: boolean;
  enumValues?: string[];
  patternHint?: string;
  foreignKeyLabel: string | null;
  exampleValue: string | number | boolean;
}

export interface ImportEntityPublicConfig {
  entityKey: string;
  category: ImportCategory;
  label: string;
  description: string;
  rbacModuleKey: string;
  uniqueKeys: string[];
  projectScoped: boolean;
  enforcePendingApproval: boolean;
  syncGroup: string;
  fields: ImportFieldPublicDef[];
}

export interface RowValidationError {
  rowNumber: number;
  fieldName: string;
  excelColumn: string;
  rawValue: string;
  errorCode: string;
  errorMessage: string;
}

export interface ImportPreviewRow {
  rowNumber: number;
  recordKey: string;
  rawValues: Record<string, unknown>;
  parsedValues: Record<string, unknown>;
  status: 'VALID' | 'INVALID' | 'DUPLICATE_IN_FILE' | 'DUPLICATE_IN_DB';
  isValid: boolean;
  isDuplicateInFile: boolean;
  existsInDb: boolean;
  errors: RowValidationError[];
  warnings: string[];
}

export interface ImportPreviewResponse {
  ok: boolean;
  file: {
    fileName: string;
    ext: string;
    sizeBytes: number;
    sheetName: string;
    totalRows: number;
  };
  headers: string[];
  detectedTypes: Record<string, string>;
  mapping: Record<string, string | null>;
  unmappedColumns: string[];
  missingRequiredFields: string[];
  summary: {
    totalRows: number;
    validRows: number;
    invalidRows: number;
    duplicateInFileRows: number;
    existingDbDuplicateRows: number;
    attentionRows: number;
  };
  previewRows: ImportPreviewRow[];
  validationErrors: RowValidationError[];
}

export interface ImportExecuteResponse {
  ok: boolean;
  rolledBack: boolean;
  jobId: string;
  status: string;
  message?: string;
  entityKey?: string;
  entityLabel?: string;
  category?: string;
  syncGroup?: string;
  fileName?: string;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  insertedRows: number;
  updatedRows: number;
  skippedRows: number;
  failedRows: number;
  errors: RowValidationError[];
  erpData?: Record<string, any>;
}

export interface ImportJobSummary {
  id: string;
  entityKey: string;
  moduleKey: string;
  category: string;
  entityLabel: string;
  projectId: string | null;
  projectName: string | null;
  fileName: string;
  fileExt: string;
  fileSizeBytes: number;
  duplicateStrategy: DuplicateStrategy;
  commitMode: CommitMode;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  duplicateRows: number;
  insertedRows: number;
  updatedRows: number;
  skippedRows: number;
  failedRows: number;
  status: 'Processing' | 'Completed' | 'Completed with Errors' | 'Rolled Back' | 'Failed';
  errorSummary: string | null;
  importedByUserId: string | null;
  importedByUsername: string;
  importedByName: string;
  startedAt: string;
  completedAt: string | null;
  hasOriginalFile: number;
}

async function triggerBlobDownload(url: string, fallbackName: string): Promise<void> {
  const res = await apiFetch(url);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Download failed.');
  }
  const blob = await res.blob();
  const disp = res.headers.get('Content-Disposition') || '';
  const match = disp.match(/filename="?([^"]+)"?/i);
  const fileName = match?.[1] || fallbackName;
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(href), 1500);
}

export async function fetchImportConfigs(): Promise<ImportEntityPublicConfig[]> {
  const res = await apiFetch('/api/imports/config');
  const data = await res.json();
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Failed loading import module configurations.');
  }
  return data.entities as ImportEntityPublicConfig[];
}

export async function downloadImportTemplate(entityKey: string): Promise<void> {
  return triggerBlobDownload(
    `/api/imports/template/${encodeURIComponent(entityKey)}`,
    `SAMS_${entityKey}_import_template.xlsx`
  );
}

export async function previewImportUpload(params: {
  entityKey: string;
  file: File;
  activeProjectId?: string;
  columnMapping?: Record<string, string | null>;
  duplicateStrategy?: DuplicateStrategy;
}): Promise<ImportPreviewResponse> {
  const form = new FormData();
  form.append('file', params.file);
  form.append('entityKey', params.entityKey);
  if (params.activeProjectId) form.append('activeProjectId', params.activeProjectId);
  if (params.duplicateStrategy) form.append('duplicateStrategy', params.duplicateStrategy);
  if (params.columnMapping) form.append('columnMapping', JSON.stringify(params.columnMapping));

  const res = await apiFetch('/api/imports/preview', {
    method: 'POST',
    body: form,
  });
  const data = await res.json();
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Failed to parse and validate uploaded spreadsheet.');
  }
  return data as ImportPreviewResponse;
}

export async function executeImportUpload(params: {
  entityKey: string;
  file: File;
  activeProjectId?: string;
  columnMapping: Record<string, string | null>;
  duplicateStrategy: DuplicateStrategy;
  commitMode: CommitMode;
}): Promise<ImportExecuteResponse> {
  const form = new FormData();
  form.append('file', params.file);
  form.append('entityKey', params.entityKey);
  if (params.activeProjectId) form.append('activeProjectId', params.activeProjectId);
  form.append('columnMapping', JSON.stringify(params.columnMapping));
  form.append('duplicateStrategy', params.duplicateStrategy);
  form.append('commitMode', params.commitMode);

  const res = await apiFetch('/api/imports/execute', {
    method: 'POST',
    body: form,
  });
  const data = await res.json();
  if (!res.ok && !data.rolledBack) {
    throw new Error(data.error || 'Failed executing bulk import.');
  }
  return data as ImportExecuteResponse;
}

export async function fetchImportHistory(filters?: {
  entityKey?: string;
  category?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
}): Promise<ImportJobSummary[]> {
  const qs = new URLSearchParams();
  if (filters?.entityKey && filters.entityKey !== 'ALL') qs.set('entityKey', filters.entityKey);
  if (filters?.category && filters.category !== 'ALL') qs.set('category', filters.category);
  if (filters?.status && filters.status !== 'ALL') qs.set('status', filters.status);
  if (filters?.startDate) qs.set('startDate', filters.startDate);
  if (filters?.endDate) qs.set('endDate', filters.endDate);
  if (filters?.search) qs.set('search', filters.search);

  const queryStr = qs.toString();
  const res = await apiFetch(`/api/imports/history${queryStr ? `?${queryStr}` : ''}`);
  const data = await res.json();
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Failed loading import history.');
  }
  return data.jobs as ImportJobSummary[];
}

export async function fetchImportJobDetails(jobId: string): Promise<{
  job: ImportJobSummary & { columnMappingJson?: string };
  items: Array<{
    id: string;
    rowNumber: number;
    recordKey: string;
    action: string;
    status: string;
    rawDataJson: string;
    mappedDataJson: string;
    errorMessage: string | null;
  }>;
  errors: RowValidationError[];
}> {
  const res = await apiFetch(`/api/imports/history/${encodeURIComponent(jobId)}`);
  const data = await res.json();
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Failed loading import job details.');
  }
  return data;
}

export async function downloadErrorReportCsv(jobId: string): Promise<void> {
  return triggerBlobDownload(
    `/api/imports/history/${encodeURIComponent(jobId)}/errors`,
    `error_report_${jobId}.csv`
  );
}

export async function downloadOriginalImportFile(jobId: string, fileName?: string): Promise<void> {
  return triggerBlobDownload(
    `/api/imports/history/${encodeURIComponent(jobId)}/file`,
    fileName || `import_${jobId}.xlsx`
  );
}

export async function fetchSyncedErpData(): Promise<Record<string, any> | null> {
  try {
    const res = await apiFetch('/api/imports/erp-data');
    if (!res.ok) return null;
    const data = await res.json();
    return data?.ok ? data : null;
  } catch {
    return null;
  }
}
