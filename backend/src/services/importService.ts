import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import XLSX from 'xlsx';
import { asc, eq, sql } from 'drizzle-orm';
import { db, ensureDatabaseReady, sanitizeFk } from '../config/database.ts';
import { DATA_DIR } from '../config/env.ts';
import {
  importJobItems,
  importJobs,
  importValidationErrors,
  materials,
  projects,
} from '../../../src/db/schema.ts';
import { recordAuditLog, recordUserActivity } from '../utils/activityLogger.ts';
import { DbUserRow } from '../models/types.ts';
import { getImportEntityConfig, ImportEntityConfig } from './importConfigRegistry.ts';
import { parseImportBuffer, sanitizeCsvCell } from './fileParserService.ts';
import { buildAutoColumnMapping } from './columnMappingService.ts';
import {
  CommitMode,
  DuplicateStrategy,
  RowValidationError,
  validateImportBatch,
} from './validationService.ts';
import { getSynchronizedErpRecords } from './dashboardSyncService.ts';
import { resolvePgTable, snakeRecordToDrizzleValues } from './drizzleTableRegistry.ts';

export const IMPORT_UPLOADS_DIR = path.resolve(DATA_DIR, 'import_uploads');
fs.mkdirSync(IMPORT_UPLOADS_DIR, { recursive: true });

function saveUploadedArtifact(jobId: string, ext: string, buffer: Buffer): string | null {
  try {
    if (buffer.length > 10 * 1024 * 1024) return null;
    const safeExt = ['.xlsx', '.xls', '.csv'].includes(ext) ? ext : '.bin';
    const safeName = `${jobId.replace(/[^a-zA-Z0-9_-]/g, '')}${safeExt}`;
    const fullPath = path.resolve(IMPORT_UPLOADS_DIR, safeName);
    if (!fullPath.startsWith(IMPORT_UPLOADS_DIR + path.sep)) return null;
    fs.writeFileSync(fullPath, buffer);
    return fullPath;
  } catch {
    return null;
  }
}

export function generateTemplateWorkbook(entityKey: string): {
  fileName: string;
  buffer: Buffer;
} {
  const entity = getImportEntityConfig(entityKey);
  if (!entity) {
    throw new Error(`Unknown import entity "${entityKey}".`);
  }

  const headers = entity.fields.map((f) => f.label);
  const sampleRow = entity.fields.map((f) => f.exampleValue ?? '');

  const guideRows = entity.fields.map((f) => ({
    'Excel Header': f.label,
    'Database Field': f.key,
    'Data Type': f.type,
    Required: f.required ? 'YES' : 'Optional',
    'Allowed Values / Format': f.enumValues
      ? f.enumValues.join(' | ')
      : f.patternHint || f.foreignKey?.label || '-',
    Example: String(f.exampleValue ?? ''),
  }));

  const wb = XLSX.utils.book_new();
  const wsData = XLSX.utils.aoa_to_sheet([headers, sampleRow]);
  wsData['!cols'] = headers.map((h) => ({ wch: Math.max(18, h.length + 4) }));
  XLSX.utils.book_append_sheet(wb, wsData, 'Import_Template');

  const wsGuide = XLSX.utils.json_to_sheet(guideRows);
  wsGuide['!cols'] = [
    { wch: 24 },
    { wch: 22 },
    { wch: 14 },
    { wch: 12 },
    { wch: 42 },
    { wch: 28 },
  ];
  XLSX.utils.book_append_sheet(wb, wsGuide, 'Field_Guide');

  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
  return {
    fileName: `SAMS_${entity.entityKey}_import_template.xlsx`,
    buffer,
  };
}

function buildRowColumns(
  entity: ImportEntityConfig,
  parsedValues: Record<string, unknown>,
  jobId: string,
  now: string,
  isInsert: boolean
): Record<string, unknown> {
  const cols: Record<string, unknown> = {};

  for (const f of entity.fields) {
    if (parsedValues[f.key] !== undefined) {
      cols[f.key] = parsedValues[f.key];
    }
  }

  if (entity.entityKey === 'attendance' && parsedValues.attendance_key) {
    cols.attendance_key = parsedValues.attendance_key;
  }

  if (entity.fixedColumns) {
    for (const [k, v] of Object.entries(entity.fixedColumns)) {
      cols[k] = v;
    }
  }

  if (entity.tableName === 'projects_registry') {
    cols.updated_at = now;
    cols.is_custom = 1;
    if (isInsert) {
      cols.created_at = now;
      if (!cols.city) cols.city = 'Mumbai';
      if (!cols.location) cols.location = String(cols.city || 'India');
      if (!cols.site_name) cols.site_name = String(cols.name || cols.code || 'Project Site');
    } else {
      for (const k of ['city', 'location', 'site_name', 'type', 'start_date', 'target_date', 'control_mode']) {
        if (cols[k] === '') delete cols[k];
      }
      for (const k of ['bua_sqm', 'floors', 'duration_months', 'baseline_budget']) {
        if (cols[k] === 0) delete cols[k];
      }
    }
  } else if (entity.tableName === 'departments') {
    if (isInsert) cols.created_at = now;
  } else {
    cols.updated_at = now;
    cols.import_job_id = jobId;
    if (isInsert) cols.created_at = now;
  }

  if (entity.tableName === 'erp_approvals') {
    if (!cols.authority) cols.authority = 'Internal Workflow';
    if (!cols.stage) cols.stage = 'Construction';
  }
  if (entity.tableName === 'erp_crm_quotations') {
    if (cols.registration_fee === undefined) cols.registration_fee = 30000;
  }
  if (entity.tableName === 'erp_ra_bills') {
    if (cols.approval_step === undefined) cols.approval_step = 1;
  }

  return cols;
}

async function applyStockMovementSideEffect(
  tx: any,
  parsedValues: Record<string, unknown>,
  now: string
) {
  const itemCode = String(parsedValues.item_code || '').trim();
  const txnType = String(parsedValues.txn_type || '').toUpperCase();
  const qty = Number(parsedValues.qty || 0);
  if (!itemCode || !Number.isFinite(qty) || qty <= 0) return;

  if (txnType === 'INWARD' || txnType === 'RETURN') {
    await tx
      .update(materials)
      .set({
        centralYardQty: sql`${materials.centralYardQty} + ${qty}`,
        updatedAt: now,
      })
      .where(sql`LOWER(${materials.itemCode}) = LOWER(${itemCode})`);
  } else if (txnType === 'ISSUE') {
    await tx
      .update(materials)
      .set({
        centralYardQty: sql`GREATEST(0, ${materials.centralYardQty} - ${qty})`,
        updatedAt: now,
      })
      .where(sql`LOWER(${materials.itemCode}) = LOWER(${itemCode})`);
  } else if (txnType === 'TRANSFER') {
    const target = String(parsedValues.target_location || '').toLowerCase();
    if (target.includes('site b')) {
      await tx
        .update(materials)
        .set({
          centralYardQty: sql`GREATEST(0, ${materials.centralYardQty} - ${qty})`,
          siteBQty: sql`${materials.siteBQty} + ${qty}`,
          updatedAt: now,
        })
        .where(sql`LOWER(${materials.itemCode}) = LOWER(${itemCode})`);
    } else {
      await tx
        .update(materials)
        .set({
          centralYardQty: sql`GREATEST(0, ${materials.centralYardQty} - ${qty})`,
          siteAQty: sql`${materials.siteAQty} + ${qty}`,
          updatedAt: now,
        })
        .where(sql`LOWER(${materials.itemCode}) = LOWER(${itemCode})`);
    }
  }
}

export async function executeEnterpriseImport(params: {
  entityKey: string;
  fileBuffer: Buffer;
  fileName: string;
  mimeType?: string;
  columnMapping: Record<string, string | null>;
  duplicateStrategy: DuplicateStrategy;
  commitMode: CommitMode;
  activeProjectId?: string;
  actor: DbUserRow;
  ipAddress: string;
}) {
  await ensureDatabaseReady();

  const entity = getImportEntityConfig(params.entityKey);
  if (!entity) {
    throw new Error(`Unknown import entity "${params.entityKey}".`);
  }

  const parsed = parseImportBuffer({
    buffer: params.fileBuffer,
    originalName: params.fileName,
    mimeType: params.mimeType,
  });

  const hasExplicitMapping =
    params.columnMapping &&
    typeof params.columnMapping === 'object' &&
    Object.keys(params.columnMapping).length > 0;
  const resolvedMapping = buildAutoColumnMapping(
    parsed.headers,
    entity,
    hasExplicitMapping ? params.columnMapping : undefined
  ).mapping;

  const validActiveProjectId = params.activeProjectId
    ? await sanitizeFk(projects, projects.id, params.activeProjectId)
    : null;

  const validation = await validateImportBatch({
    entity,
    rows: parsed.rows,
    columnMapping: resolvedMapping,
    activeProjectId: validActiveProjectId || undefined,
    duplicateStrategy: params.duplicateStrategy,
  });

  const now = new Date().toISOString();
  const jobId = `IMP-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const storedPath = saveUploadedArtifact(jobId, parsed.ext, params.fileBuffer);

  let projectName = 'Portfolio / All Projects';
  if (validActiveProjectId) {
    const pRows = await db
      .select({ name: projects.name })
      .from(projects)
      .where(eq(projects.id, validActiveProjectId))
      .limit(1);
    if (pRows[0]?.name) projectName = pRows[0].name;
  }

  const validActorId = await sanitizeFk(
    (await import('../../../src/db/schema.ts')).users,
    (await import('../../../src/db/schema.ts')).users.id,
    params.actor.id
  );

  if (params.commitMode === 'ALL_OR_NOTHING' && validation.invalidRows > 0) {
    const summaryMsg = `All-or-Nothing mode rolled back batch: ${validation.invalidRows} invalid row(s) detected out of ${validation.totalRows}.`;
    await db.transaction(async (tx) => {
      await tx.insert(importJobs).values({
        id: jobId,
        entityKey: entity.entityKey,
        moduleKey: entity.rbacModuleKey,
        moduleName: entity.category,
        entityLabel: entity.label,
        projectId: validActiveProjectId,
        projectName,
        fileName: parsed.fileName,
        fileExt: parsed.ext,
        fileSizeBytes: parsed.sizeBytes,
        fileSha256: parsed.sha256,
        storedFilePath: storedPath,
        duplicateStrategy: params.duplicateStrategy,
        commitMode: params.commitMode,
        columnMappingJson: JSON.stringify(resolvedMapping),
        totalRows: validation.totalRows,
        validRows: validation.validRows,
        invalidRows: validation.invalidRows,
        duplicateRows: validation.duplicateInFileRows + validation.existingDbDuplicateRows,
        insertedRows: 0,
        updatedRows: 0,
        skippedRows: 0,
        failedRows: validation.invalidRows,
        status: 'Rolled Back',
        errorSummary: summaryMsg,
        importedByUserId: validActorId,
        importedByUsername: params.actor.username,
        importedByName: params.actor.full_name,
        startedAt: now,
        completedAt: new Date().toISOString(),
      });

      if (validation.allErrors.length > 0) {
        await tx.insert(importValidationErrors).values(
          validation.allErrors.map((err) => ({
            id: `IERR-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
            jobId,
            rowNumber: err.rowNumber,
            fieldName: err.fieldName,
            excelColumn: err.excelColumn,
            rawValue: err.rawValue,
            errorCode: err.errorCode,
            errorMessage: err.errorMessage,
            createdAt: now,
          }))
        );
      }

      const itemsSlice = validation.validatedRows.slice(0, 500);
      if (itemsSlice.length > 0) {
        await tx.insert(importJobItems).values(
          itemsSlice.map((r) => ({
            id: `IITEM-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
            jobId,
            rowNumber: r.rowNumber,
            recordKey: r.recordKey,
            action: r.isValid ? 'SKIP' : 'ERROR',
            status: 'Rolled Back',
            rawDataJson: JSON.stringify(r.rawValues),
            mappedDataJson: JSON.stringify(r.parsedValues),
            errorMessage: r.errors.map((e) => e.errorMessage).join('; ') || 'Batch rolled back',
            createdAt: now,
          }))
        );
      }
    });

    await recordAuditLog({
      actorUserId: params.actor.id,
      actorUsername: params.actor.username,
      action: 'BULK_IMPORT_ROLLED_BACK',
      module: entity.label,
      recordId: jobId,
      updatedValue: { fileName: parsed.fileName, invalidRows: validation.invalidRows },
      result: 'Failed',
      ipAddress: params.ipAddress,
    });

    return {
      ok: false,
      rolledBack: true,
      jobId,
      status: 'Rolled Back' as const,
      message: summaryMsg,
      totalRows: validation.totalRows,
      validRows: validation.validRows,
      invalidRows: validation.invalidRows,
      insertedRows: 0,
      updatedRows: 0,
      skippedRows: 0,
      failedRows: validation.invalidRows,
      errors: validation.allErrors,
    };
  }

  let insertedRows = 0;
  let updatedRows = 0;
  let skippedRows = 0;
  let failedRows = 0;
  const runtimeErrors: RowValidationError[] = [...validation.allErrors];
  const pgTable = resolvePgTable(entity.tableName);

  try {
    await db.transaction(async (tx) => {
      await tx.insert(importJobs).values({
        id: jobId,
        entityKey: entity.entityKey,
        moduleKey: entity.rbacModuleKey,
        moduleName: entity.category,
        entityLabel: entity.label,
        projectId: validActiveProjectId,
        projectName,
        fileName: parsed.fileName,
        fileExt: parsed.ext,
        fileSizeBytes: parsed.sizeBytes,
        fileSha256: parsed.sha256,
        storedFilePath: storedPath,
        duplicateStrategy: params.duplicateStrategy,
        commitMode: params.commitMode,
        columnMappingJson: JSON.stringify(resolvedMapping),
        totalRows: validation.totalRows,
        validRows: validation.validRows,
        invalidRows: validation.invalidRows,
        duplicateRows: validation.duplicateInFileRows + validation.existingDbDuplicateRows,
        insertedRows: 0,
        updatedRows: 0,
        skippedRows: 0,
        failedRows: 0,
        status: 'Processing',
        errorSummary: null,
        importedByUserId: validActorId,
        importedByUsername: params.actor.username,
        importedByName: params.actor.full_name,
        startedAt: now,
        completedAt: null,
      });

      const itemsBuffer: Array<typeof importJobItems.$inferInsert> = [];

      for (const row of validation.validatedRows) {
        if (!row.isValid) {
          failedRows++;
          itemsBuffer.push({
            id: `IITEM-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
            jobId,
            rowNumber: row.rowNumber,
            recordKey: row.recordKey,
            action: 'ERROR',
            status: 'Failed',
            rawDataJson: JSON.stringify(row.rawValues),
            mappedDataJson: JSON.stringify(row.parsedValues),
            errorMessage: row.errors.map((e) => e.errorMessage).join('; '),
            createdAt: now,
          });
          continue;
        }

        // Use a savepoint per row so an unexpected constraint error doesn't abort the whole PG transaction
        const spName = `sp_row_${row.rowNumber}`;
        try {
          await tx.execute(sql.raw(`SAVEPOINT ${spName}`));

          if (row.existsInDb && row.existingDbId) {
            if (params.duplicateStrategy === 'INSERT_ONLY') {
              await tx.execute(sql.raw(`RELEASE SAVEPOINT ${spName}`));
              skippedRows++;
              itemsBuffer.push({
                id: `IITEM-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
                jobId,
                rowNumber: row.rowNumber,
                recordKey: row.recordKey,
                action: 'SKIP',
                status: 'Skipped',
                rawDataJson: JSON.stringify(row.rawValues),
                mappedDataJson: JSON.stringify(row.parsedValues),
                errorMessage: 'Existing record skipped (Insert Only mode)',
                createdAt: now,
              });
              continue;
            }

            const cols = buildRowColumns(entity, row.parsedValues, jobId, now, false);
            const drizzleVals = snakeRecordToDrizzleValues(pgTable, cols);
            await tx.update(pgTable).set(drizzleVals).where(eq(pgTable.id, row.existingDbId));
            await tx.execute(sql.raw(`RELEASE SAVEPOINT ${spName}`));

            updatedRows++;
            itemsBuffer.push({
              id: `IITEM-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
              jobId,
              rowNumber: row.rowNumber,
              recordKey: row.recordKey,
              action: 'UPDATE',
              status: 'Success',
              rawDataJson: JSON.stringify(row.rawValues),
              mappedDataJson: JSON.stringify(row.parsedValues),
              errorMessage: row.warnings.join('; ') || null,
              createdAt: now,
            });
          } else {
            if (params.duplicateStrategy === 'UPDATE_EXISTING') {
              await tx.execute(sql.raw(`RELEASE SAVEPOINT ${spName}`));
              skippedRows++;
              itemsBuffer.push({
                id: `IITEM-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
                jobId,
                rowNumber: row.rowNumber,
                recordKey: row.recordKey,
                action: 'SKIP',
                status: 'Skipped',
                rawDataJson: JSON.stringify(row.rawValues),
                mappedDataJson: JSON.stringify(row.parsedValues),
                errorMessage: 'New record skipped (Update Existing mode)',
                createdAt: now,
              });
              continue;
            }

            const cols = buildRowColumns(entity, row.parsedValues, jobId, now, true);
            const newId = `${entity.entityKey.toUpperCase().slice(0, 6)}-${Date.now().toString(36)}-${crypto
              .randomBytes(3)
              .toString('hex')}`;
            const drizzleVals = snakeRecordToDrizzleValues(pgTable, { id: newId, ...cols });
            await tx.insert(pgTable).values(drizzleVals);

            if (entity.entityKey === 'stock_transactions') {
              await applyStockMovementSideEffect(tx, row.parsedValues, now);
            }

            await tx.execute(sql.raw(`RELEASE SAVEPOINT ${spName}`));
            insertedRows++;
            itemsBuffer.push({
              id: `IITEM-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
              jobId,
              rowNumber: row.rowNumber,
              recordKey: row.recordKey,
              action: 'INSERT',
              status: 'Success',
              rawDataJson: JSON.stringify(row.rawValues),
              mappedDataJson: JSON.stringify(row.parsedValues),
              errorMessage: row.warnings.join('; ') || null,
              createdAt: now,
            });
          }
        } catch (rowErr: unknown) {
          await tx.execute(sql.raw(`ROLLBACK TO SAVEPOINT ${spName}`)).catch(() => {});
          failedRows++;
          const msg = rowErr instanceof Error ? rowErr.message : 'Database write error';
          runtimeErrors.push({
            rowNumber: row.rowNumber,
            fieldName: '',
            excelColumn: '',
            rawValue: row.recordKey,
            errorCode: 'DB_WRITE_ERROR',
            errorMessage: msg,
          });
          itemsBuffer.push({
            id: `IITEM-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
            jobId,
            rowNumber: row.rowNumber,
            recordKey: row.recordKey,
            action: 'ERROR',
            status: 'Failed',
            rawDataJson: JSON.stringify(row.rawValues),
            mappedDataJson: JSON.stringify(row.parsedValues),
            errorMessage: msg,
            createdAt: now,
          });
        }
      }

      if (itemsBuffer.length > 0) {
        await tx.insert(importJobItems).values(itemsBuffer);
      }

      if (runtimeErrors.length > 0) {
        await tx.insert(importValidationErrors).values(
          runtimeErrors.map((err) => ({
            id: `IERR-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
            jobId,
            rowNumber: err.rowNumber,
            fieldName: err.fieldName,
            excelColumn: err.excelColumn,
            rawValue: err.rawValue,
            errorCode: err.errorCode,
            errorMessage: err.errorMessage,
            createdAt: now,
          }))
        );
      }

      const finalStatus =
        failedRows > 0 && insertedRows === 0 && updatedRows === 0
          ? 'Failed'
          : failedRows > 0
          ? 'Completed with Errors'
          : 'Completed';

      const errorSummary =
        failedRows > 0
          ? `${failedRows} row(s) failed validation or constraints.`
          : null;

      await tx
        .update(importJobs)
        .set({
          insertedRows,
          updatedRows,
          skippedRows,
          failedRows,
          status: finalStatus,
          errorSummary,
          completedAt: new Date().toISOString(),
        })
        .where(eq(importJobs.id, jobId));
    });

    const finalStatus =
      failedRows > 0 && insertedRows === 0 && updatedRows === 0
        ? 'Failed'
        : failedRows > 0
        ? 'Completed with Errors'
        : 'Completed';

    await recordUserActivity({
      userId: params.actor.id,
      username: params.actor.username,
      userName: params.actor.full_name,
      employeeId: params.actor.emp_code,
      moduleKey: entity.rbacModuleKey,
      moduleName: entity.label,
      actionType: 'UPLOAD',
      description: `Bulk imported "${parsed.fileName}" into ${entity.label}: ${insertedRows} inserted, ${updatedRows} updated, ${skippedRows} skipped, ${failedRows} failed.`,
      projectId: validActiveProjectId,
      projectName,
      recordId: jobId,
      ipAddress: params.ipAddress,
    });

    await recordAuditLog({
      actorUserId: params.actor.id,
      actorUsername: params.actor.username,
      action: 'BULK_IMPORT_EXECUTED',
      module: entity.label,
      recordId: jobId,
      updatedValue: {
        entityKey: entity.entityKey,
        fileName: parsed.fileName,
        strategy: params.duplicateStrategy,
        insertedRows,
        updatedRows,
        skippedRows,
        failedRows,
        status: finalStatus,
      },
      result: finalStatus === 'Failed' ? 'Failed' : 'Success',
      ipAddress: params.ipAddress,
    });

    return {
      ok: true,
      rolledBack: false,
      jobId,
      status: finalStatus,
      entityKey: entity.entityKey,
      entityLabel: entity.label,
      category: entity.category,
      syncGroup: entity.syncGroup,
      fileName: parsed.fileName,
      totalRows: validation.totalRows,
      validRows: validation.validRows,
      invalidRows: validation.invalidRows,
      insertedRows,
      updatedRows,
      skippedRows,
      failedRows,
      errors: runtimeErrors,
      erpData: await getSynchronizedErpRecords(),
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unexpected import transaction error.';

    try {
      await db.insert(importJobs).values({
        id: jobId,
        entityKey: entity.entityKey,
        moduleKey: entity.rbacModuleKey,
        moduleName: entity.category,
        entityLabel: entity.label,
        projectId: validActiveProjectId,
        projectName,
        fileName: parsed.fileName,
        fileExt: parsed.ext,
        fileSizeBytes: parsed.sizeBytes,
        fileSha256: parsed.sha256,
        storedFilePath: storedPath,
        duplicateStrategy: params.duplicateStrategy,
        commitMode: params.commitMode,
        columnMappingJson: JSON.stringify(params.columnMapping),
        totalRows: validation.totalRows,
        validRows: validation.validRows,
        invalidRows: validation.invalidRows,
        duplicateRows: validation.duplicateInFileRows + validation.existingDbDuplicateRows,
        insertedRows: 0,
        updatedRows: 0,
        skippedRows: 0,
        failedRows: validation.totalRows,
        status: 'Failed',
        errorSummary: msg,
        importedByUserId: validActorId,
        importedByUsername: params.actor.username,
        importedByName: params.actor.full_name,
        startedAt: now,
        completedAt: new Date().toISOString(),
      });
    } catch {
      // Ignore secondary logging error
    }

    throw new Error(msg);
  }
}

export async function buildErrorReportCsv(jobId: string): Promise<{ fileName: string; csv: string }> {
  await ensureDatabaseReady();
  const jobs = await db
    .select({
      id: importJobs.id,
      entityKey: importJobs.entityKey,
      fileName: importJobs.fileName,
    })
    .from(importJobs)
    .where(eq(importJobs.id, jobId))
    .limit(1);

  const job = jobs[0];
  if (!job) {
    throw new Error('Import job not found.');
  }

  const errors = await db
    .select({
      rowNumber: importValidationErrors.rowNumber,
      fieldName: importValidationErrors.fieldName,
      excelColumn: importValidationErrors.excelColumn,
      rawValue: importValidationErrors.rawValue,
      errorCode: importValidationErrors.errorCode,
      errorMessage: importValidationErrors.errorMessage,
    })
    .from(importValidationErrors)
    .where(eq(importValidationErrors.jobId, jobId))
    .orderBy(asc(importValidationErrors.rowNumber));

  const headerLine = ['Row Number', 'Excel Column', 'ERP Field', 'Raw Value', 'Error Code', 'Error Description']
    .map(sanitizeCsvCell)
    .join(',');

  const lines = errors.map((e) =>
    [
      e.rowNumber,
      e.excelColumn,
      e.fieldName,
      e.rawValue,
      e.errorCode,
      e.errorMessage,
    ]
      .map(sanitizeCsvCell)
      .join(',')
  );

  return {
    fileName: `error_report_${job.entityKey}_${job.id}.csv`,
    csv: '\uFEFF' + [headerLine, ...lines].join('\r\n'),
  };
}
