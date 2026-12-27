import { and, eq, or, sql } from 'drizzle-orm';
import { db, ensureDatabaseReady } from '../config/database.ts';
import { employees } from '../../../src/db/schema.ts';
import {
  ImportEntityConfig,
  ImportForeignKeyRule,
} from './importConfigRegistry.ts';
import { resolvePgColumnBySnake, resolvePgTable } from './drizzleTableRegistry.ts';

export type DuplicateStrategy = 'INSERT_ONLY' | 'UPDATE_EXISTING' | 'UPSERT';
export type CommitMode = 'SKIP_INVALID' | 'ALL_OR_NOTHING';

export interface RowValidationError {
  rowNumber: number;
  fieldName: string;
  excelColumn: string;
  rawValue: string;
  errorCode: string;
  errorMessage: string;
}

export interface ValidatedRowResult {
  rowNumber: number;
  recordKey: string;
  rawValues: Record<string, unknown>;
  parsedValues: Record<string, unknown>;
  isValid: boolean;
  isDuplicateInFile: boolean;
  existsInDb: boolean;
  existingDbId: string | null;
  status: 'VALID' | 'INVALID' | 'DUPLICATE_IN_FILE' | 'DUPLICATE_IN_DB';
  errors: RowValidationError[];
  warnings: string[];
}

export interface ValidationBatchSummary {
  totalRows: number;
  validRows: number;
  invalidRows: number;
  duplicateInFileRows: number;
  existingDbDuplicateRows: number;
  attentionRows: number;
  validatedRows: ValidatedRowResult[];
  allErrors: RowValidationError[];
}

function parseDateString(raw: unknown): { ok: boolean; value?: string; error?: string } {
  const s = String(raw ?? '').trim();
  if (!s) return { ok: false, error: 'Date is empty.' };

  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const dt = new Date(`${s}T00:00:00Z`);
    if (!Number.isNaN(dt.getTime()) && dt.toISOString().slice(0, 10) === s) {
      return { ok: true, value: s };
    }
    return { ok: false, error: `Invalid calendar date "${s}".` };
  }

  const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (dmy) {
    const first = Number(dmy[1]);
    const second = Number(dmy[2]);
    let year = Number(dmy[3]);
    if (year < 100) year += 2000;

    let day = first;
    let month = second;
    if (second > 12 && first <= 12) {
      month = first;
      day = second;
    }

    if (month < 1 || month > 12 || day < 1 || day > 31) {
      return { ok: false, error: `Invalid date "${s}". Expected YYYY-MM-DD or DD/MM/YYYY.` };
    }
    const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const dt = new Date(`${iso}T00:00:00Z`);
    if (!Number.isNaN(dt.getTime()) && dt.toISOString().slice(0, 10) === iso) {
      return { ok: true, value: iso };
    }
    return { ok: false, error: `Invalid calendar date "${s}".` };
  }

  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) {
    return { ok: true, value: parsed.toISOString().slice(0, 10) };
  }

  return { ok: false, error: `Unrecognized date format "${s}". Use YYYY-MM-DD or DD/MM/YYYY.` };
}

function parseNumericOrCurrency(raw: unknown): { ok: boolean; value?: number; error?: string } {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return { ok: true, value: raw };
  }
  let s = String(raw ?? '').trim();
  if (!s) return { ok: false, error: 'Numeric value is empty.' };

  let multiplier = 1;
  if (/cr$/i.test(s)) {
    multiplier = 1e7;
    s = s.replace(/cr$/i, '').trim();
  } else if (/lakhs?$/i.test(s) || /lac$/i.test(s)) {
    multiplier = 1e5;
    s = s.replace(/(lakhs?|lac)$/i, '').trim();
  }

  const isNegativeParen = /^\(.*\)$/.test(s);
  s = s.replace(/[₹$,\s]/g, '').replace(/^(inr|aed|rs\.?)/i, '').replace(/[()]/g, '').trim();
  const num = Number(s);
  if (!Number.isFinite(num) || s === '') {
    return { ok: false, error: `Invalid numeric/currency value "${raw}".` };
  }
  const signed = isNegativeParen ? -Math.abs(num) : num;
  return { ok: true, value: Number((signed * multiplier).toFixed(2)) };
}

function parseBooleanValue(raw: unknown): { ok: boolean; value?: number; error?: string } {
  if (typeof raw === 'boolean') return { ok: true, value: raw ? 1 : 0 };
  const s = String(raw ?? '').trim().toLowerCase();
  if (['true', 'yes', '1', 'y', 'active'].includes(s)) return { ok: true, value: 1 };
  if (['false', 'no', '0', 'n', 'inactive'].includes(s)) return { ok: true, value: 0 };
  return { ok: false, error: `Invalid boolean value "${raw}".` };
}

async function resolveForeignKey(
  rule: ImportForeignKeyRule,
  rawVal: unknown,
  fallbackProjectId?: string,
  fkCache?: Map<string, { ok: boolean; resolved?: string; error?: string }>
): Promise<{ ok: boolean; resolved?: string; error?: string }> {
  const input = String(rawVal ?? '').trim();
  if (!input) {
    if (rule.allowProjectFallback && fallbackProjectId) {
      return { ok: true, resolved: fallbackProjectId };
    }
    return { ok: false, error: `Missing ${rule.label}.` };
  }

  const cacheKey = `${rule.table}::${rule.returnColumn}::${input.toLowerCase()}`;
  const cached = fkCache?.get(cacheKey);
  if (cached) return cached;

  const pgTable = resolvePgTable(rule.table);
  const returnMeta = resolvePgColumnBySnake(pgTable, rule.returnColumn);
  if (!returnMeta) {
    return { ok: false, error: `Invalid FK target column "${rule.returnColumn}".` };
  }

  const matchConds = rule.matchColumns
    .map((colName) => resolvePgColumnBySnake(pgTable, colName))
    .filter((m): m is { prop: string; col: any } => Boolean(m))
    .map((m) => sql`LOWER(TRIM(${m.col})) = LOWER(${input})`);

  if (matchConds.length > 0) {
    const rows = await db
      .select({ val: returnMeta.col })
      .from(pgTable)
      .where(or(...matchConds))
      .limit(1);

    if (rows[0]?.val) {
      const result = { ok: true, resolved: String(rows[0].val) };
      fkCache?.set(cacheKey, result);
      return result;
    }
  }

  // Secondary fallback against `employees` table when resolving employee codes
  if (rule.table === 'erp_hr_staff') {
    const empRows = await db
      .select({ val: employees.employeeId })
      .from(employees)
      .where(
        or(
          sql`LOWER(TRIM(${employees.employeeId})) = LOWER(${input})`,
          sql`LOWER(TRIM(${employees.id})) = LOWER(${input})`
        )
      )
      .limit(1);
    if (empRows[0]?.val) {
      const result = { ok: true, resolved: String(empRows[0].val) };
      fkCache?.set(cacheKey, result);
      return result;
    }
  }

  const errRes = {
    ok: false,
    error: `${rule.label} "${input}" was not found in the ERP database.`,
  };
  fkCache?.set(cacheKey, errRes);
  return errRes;
}

async function lookupExistingRecordId(
  entity: ImportEntityConfig,
  parsedValues: Record<string, unknown>
): Promise<string | null> {
  if (entity.uniqueKeys.length === 0) return null;

  const pgTable = resolvePgTable(entity.tableName);
  const whereConds: any[] = [];

  for (const uk of entity.uniqueKeys) {
    const val = parsedValues[uk];
    if (val === undefined || val === null || String(val).trim() === '') {
      return null;
    }
    const colMeta = resolvePgColumnBySnake(pgTable, uk);
    if (!colMeta) return null;
    const strVal = String(val).trim();
    whereConds.push(sql`LOWER(TRIM(${colMeta.col})) = LOWER(${strVal})`);
  }

  if (entity.fixedColumns) {
    for (const [colName, fixedVal] of Object.entries(entity.fixedColumns)) {
      const colMeta = resolvePgColumnBySnake(pgTable, colName);
      if (colMeta) {
        whereConds.push(eq(colMeta.col, fixedVal));
      }
    }
  }

  const rows = await db
    .select({ id: pgTable.id })
    .from(pgTable)
    .where(and(...whereConds))
    .limit(1);

  return rows[0]?.id ? String(rows[0].id) : null;
}

function deriveRecordKey(entity: ImportEntityConfig, parsedValues: Record<string, unknown>): string {
  if (entity.entityKey === 'attendance') {
    const emp = String(parsedValues.emp_code || '').trim().toUpperCase();
    const dt = String(parsedValues.attendance_date || '').trim();
    return emp && dt ? `${emp}::${dt}` : '';
  }
  const parts = entity.uniqueKeys
    .map((k) => String(parsedValues[k] ?? '').trim().toUpperCase())
    .filter(Boolean);
  return parts.join('::');
}

export async function validateImportBatch(params: {
  entity: ImportEntityConfig;
  rows: Array<{ rowNumber: number; values: Record<string, unknown> }>;
  columnMapping: Record<string, string | null>;
  activeProjectId?: string;
  duplicateStrategy?: DuplicateStrategy;
}): Promise<ValidationBatchSummary> {
  await ensureDatabaseReady();
  const { entity, rows, columnMapping, activeProjectId } = params;
  const strategy: DuplicateStrategy = params.duplicateStrategy || 'INSERT_ONLY';

  const fieldToExcelCol: Record<string, string> = {};
  for (const [excelCol, dbField] of Object.entries(columnMapping)) {
    if (dbField) {
      fieldToExcelCol[dbField] = excelCol;
    }
  }

  const seenKeysInFile = new Map<string, number>();
  const fkCache = new Map<string, { ok: boolean; resolved?: string; error?: string }>();
  const validatedRows: ValidatedRowResult[] = [];
  const allErrors: RowValidationError[] = [];

  for (const row of rows) {
    const errors: RowValidationError[] = [];
    const warnings: string[] = [];
    const parsedValues: Record<string, unknown> = {};

    for (const field of entity.fields) {
      const excelCol = fieldToExcelCol[field.key] || '';
      const raw = excelCol ? row.values[excelCol] : undefined;
      const rawStr = String(raw ?? '').trim();

      if (!rawStr) {
        if (field.key === 'project_id' && activeProjectId && field.foreignKey?.allowProjectFallback) {
          parsedValues[field.key] = activeProjectId;
          continue;
        }
        if (field.required) {
          errors.push({
            rowNumber: row.rowNumber,
            fieldName: field.key,
            excelColumn: excelCol || '(Unmapped)',
            rawValue: '',
            errorCode: 'REQUIRED_MISSING',
            errorMessage: `${field.label} is required.`,
          });
        } else if (field.defaultValue !== undefined) {
          parsedValues[field.key] = field.defaultValue;
        } else {
          parsedValues[field.key] = '';
        }
        continue;
      }

      let finalVal: unknown = rawStr;

      if (field.type === 'email') {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(rawStr)) {
          errors.push({
            rowNumber: row.rowNumber,
            fieldName: field.key,
            excelColumn: excelCol,
            rawValue: rawStr,
            errorCode: 'INVALID_EMAIL',
            errorMessage: `Invalid email address "${rawStr}".`,
          });
        } else {
          finalVal = rawStr.toLowerCase();
        }
      } else if (field.type === 'phone') {
        const digits = rawStr.replace(/[^\d]/g, '');
        if (digits.length < 8 || digits.length > 15) {
          errors.push({
            rowNumber: row.rowNumber,
            fieldName: field.key,
            excelColumn: excelCol,
            rawValue: rawStr,
            errorCode: 'INVALID_PHONE',
            errorMessage: `Invalid phone number "${rawStr}" (expected 8–15 digits).`,
          });
        } else {
          finalVal = rawStr;
        }
      } else if (field.type === 'date') {
        const dt = parseDateString(raw);
        if (!dt.ok) {
          errors.push({
            rowNumber: row.rowNumber,
            fieldName: field.key,
            excelColumn: excelCol,
            rawValue: rawStr,
            errorCode: 'INVALID_DATE',
            errorMessage: dt.error || `Invalid date "${rawStr}".`,
          });
        } else {
          finalVal = dt.value;
        }
      } else if (field.type === 'number' || field.type === 'currency') {
        const numRes = parseNumericOrCurrency(raw);
        if (!numRes.ok || numRes.value === undefined) {
          errors.push({
            rowNumber: row.rowNumber,
            fieldName: field.key,
            excelColumn: excelCol,
            rawValue: rawStr,
            errorCode: 'INVALID_NUMBER',
            errorMessage: numRes.error || `Invalid numeric value "${rawStr}".`,
          });
        } else {
          if (field.min !== undefined && numRes.value < field.min) {
            errors.push({
              rowNumber: row.rowNumber,
              fieldName: field.key,
              excelColumn: excelCol,
              rawValue: rawStr,
              errorCode: 'RANGE_MIN',
              errorMessage: `${field.label} must be at least ${field.min}.`,
            });
          }
          if (field.max !== undefined && numRes.value > field.max) {
            errors.push({
              rowNumber: row.rowNumber,
              fieldName: field.key,
              excelColumn: excelCol,
              rawValue: rawStr,
              errorCode: 'RANGE_MAX',
              errorMessage: `${field.label} must not exceed ${field.max}.`,
            });
          }
          finalVal = numRes.value;
        }
      } else if (field.type === 'boolean') {
        const boolRes = parseBooleanValue(raw);
        if (!boolRes.ok) {
          errors.push({
            rowNumber: row.rowNumber,
            fieldName: field.key,
            excelColumn: excelCol,
            rawValue: rawStr,
            errorCode: 'INVALID_BOOLEAN',
            errorMessage: boolRes.error || `Invalid boolean "${rawStr}".`,
          });
        } else {
          finalVal = boolRes.value;
        }
      } else if (field.type === 'enum' && field.enumValues) {
        const matched = field.enumValues.find(
          (ev) => ev.toLowerCase() === rawStr.toLowerCase()
        );
        if (!matched) {
          errors.push({
            rowNumber: row.rowNumber,
            fieldName: field.key,
            excelColumn: excelCol,
            rawValue: rawStr,
            errorCode: 'INVALID_ENUM',
            errorMessage: `${field.label} "${rawStr}" must be one of: ${field.enumValues.join(', ')}.`,
          });
        } else {
          finalVal = matched;
        }
      }

      if (field.pattern && !field.pattern.test(rawStr)) {
        errors.push({
          rowNumber: row.rowNumber,
          fieldName: field.key,
          excelColumn: excelCol,
          rawValue: rawStr,
          errorCode: 'INVALID_FORMAT',
          errorMessage: `${field.label} "${rawStr}" failed format check (${field.patternHint || 'invalid format'}).`,
        });
      }

      if (field.foreignKey && errors.every((e) => e.fieldName !== field.key)) {
        const fkRes = await resolveForeignKey(field.foreignKey, rawStr, activeProjectId, fkCache);
        if (!fkRes.ok) {
          errors.push({
            rowNumber: row.rowNumber,
            fieldName: field.key,
            excelColumn: excelCol,
            rawValue: rawStr,
            errorCode: 'FOREIGN_KEY_NOT_FOUND',
            errorMessage: fkRes.error || `Foreign key reference "${rawStr}" not found.`,
          });
        } else {
          finalVal = fkRes.resolved;
        }
      }

      parsedValues[field.key] = finalVal;
    }

    if (entity.entityKey === 'leaves' && parsedValues.start_date && parsedValues.end_date) {
      if (String(parsedValues.end_date) < String(parsedValues.start_date)) {
        errors.push({
          rowNumber: row.rowNumber,
          fieldName: 'end_date',
          excelColumn: fieldToExcelCol.end_date || 'end_date',
          rawValue: String(parsedValues.end_date),
          errorCode: 'BUSINESS_RULE',
          errorMessage: 'Leave End Date cannot be earlier than Start Date.',
        });
      }
    }

    if (entity.enforcePendingApproval && entity.approvalStatusField && entity.forcedPendingValue) {
      const providedStatus = String(parsedValues[entity.approvalStatusField] ?? '').trim();
      if (
        providedStatus &&
        /approved|cleared|authorized|paid/i.test(providedStatus) &&
        providedStatus.toLowerCase() !== entity.forcedPendingValue.toLowerCase()
      ) {
        warnings.push(
          `Status "${providedStatus}" automatically reset to "${entity.forcedPendingValue}" to enforce approval workflow.`
        );
      }
      parsedValues[entity.approvalStatusField] = entity.forcedPendingValue;
    }

    if (entity.projectScoped && !parsedValues.project_id && activeProjectId) {
      parsedValues.project_id = activeProjectId;
    }

    if (entity.entityKey === 'attendance') {
      parsedValues.attendance_key = `${String(parsedValues.emp_code || '').trim().toUpperCase()}::${String(parsedValues.attendance_date || '').trim()}`;
    }

    const recordKey = deriveRecordKey(entity, parsedValues);
    let isDuplicateInFile = false;
    if (recordKey) {
      const prevRow = seenKeysInFile.get(recordKey);
      if (prevRow !== undefined) {
        isDuplicateInFile = true;
        errors.push({
          rowNumber: row.rowNumber,
          fieldName: entity.uniqueKeys.join(', '),
          excelColumn: entity.uniqueKeys.map((k) => fieldToExcelCol[k] || k).join(', '),
          rawValue: recordKey,
          errorCode: 'DUPLICATE_IN_FILE',
          errorMessage: `Duplicate record key "${recordKey}" already appears at row ${prevRow}.`,
        });
      } else {
        seenKeysInFile.set(recordKey, row.rowNumber);
      }
    }

    const existingDbId =
      errors.length === 0 ? await lookupExistingRecordId(entity, parsedValues) : null;
    const existsInDb = Boolean(existingDbId);

    if (existsInDb && strategy === 'INSERT_ONLY') {
      warnings.push(
        `Record key "${recordKey}" already exists in database and will be skipped under Insert Only mode.`
      );
    }

    let status: ValidatedRowResult['status'] = 'VALID';
    if (isDuplicateInFile) {
      status = 'DUPLICATE_IN_FILE';
    } else if (errors.length > 0) {
      status = 'INVALID';
    } else if (existsInDb) {
      status = 'DUPLICATE_IN_DB';
    }

    const isValid = errors.length === 0;
    allErrors.push(...errors);

    validatedRows.push({
      rowNumber: row.rowNumber,
      recordKey,
      rawValues: row.values,
      parsedValues,
      isValid,
      isDuplicateInFile,
      existsInDb,
      existingDbId,
      status,
      errors,
      warnings,
    });
  }

  const totalRows = validatedRows.length;
  const invalidRows = validatedRows.filter((r) => !r.isValid).length;
  const duplicateInFileRows = validatedRows.filter((r) => r.isDuplicateInFile).length;
  const existingDbDuplicateRows = validatedRows.filter((r) => r.isValid && r.existsInDb).length;
  const validRows = validatedRows.filter((r) => r.isValid).length;
  const attentionRows =
    invalidRows + (strategy === 'INSERT_ONLY' ? existingDbDuplicateRows : 0);

  return {
    totalRows,
    validRows,
    invalidRows,
    duplicateInFileRows,
    existingDbDuplicateRows,
    attentionRows,
    validatedRows,
    allErrors,
  };
}
