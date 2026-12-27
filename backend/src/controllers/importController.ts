import express from 'express';
import fs from 'fs';
import path from 'path';
import { asc, desc, eq } from 'drizzle-orm';
import { db, ensureDatabaseReady } from '../config/database.ts';
import {
  importJobItems,
  importJobs,
  importValidationErrors,
  projectMilestones,
  projectProgressHistory,
  projectSchedules,
  projects,
} from '../../../src/db/schema.ts';
import { getClientIp } from '../utils/crypto.ts';
import { recordUserActivity } from '../utils/activityLogger.ts';
import {
  getImportEntityConfig,
  listPublicImportConfigs,
} from '../services/importConfigRegistry.ts';
import { parseImportBuffer } from '../services/fileParserService.ts';
import {
  buildAutoColumnMapping,
  detectColumnTypes,
} from '../services/columnMappingService.ts';
import {
  CommitMode,
  DuplicateStrategy,
  validateImportBatch,
} from '../services/validationService.ts';
import {
  IMPORT_UPLOADS_DIR,
  buildErrorReportCsv,
  executeEnterpriseImport,
  generateTemplateWorkbook,
} from '../services/importService.ts';
import {
  getDashboardSyncSummary,
  getSynchronizedErpRecords,
} from '../services/dashboardSyncService.ts';

export const getImportConfigs: express.RequestHandler = (_req, res) => {
  return res.json({
    ok: true,
    entities: listPublicImportConfigs(),
  });
};

export const downloadImportTemplate: express.RequestHandler = (req, res) => {
  try {
    const entityKey = String(req.params.entityKey || '').trim();
    const { fileName, buffer } = generateTemplateWorkbook(entityKey);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    return res.send(buffer);
  } catch (err: unknown) {
    return res.status(400).json({
      error: err instanceof Error ? err.message : 'Unable to generate Excel template.',
    });
  }
};

export const previewImportFile: express.RequestHandler = async (req, res) => {
  try {
    await ensureDatabaseReady();
    if (!req.file) {
      return res.status(400).json({ error: 'Please upload an Excel (.xlsx, .xls) or CSV file.' });
    }

    const entityKey = String(req.body?.entityKey || '').trim();
    const entity = getImportEntityConfig(entityKey);
    if (!entity) {
      return res.status(400).json({ error: `Unknown entity "${entityKey}".` });
    }

    const activeProjectId = String(req.body?.activeProjectId || '').trim() || undefined;
    const duplicateStrategy = (String(req.body?.duplicateStrategy || 'INSERT_ONLY').trim() ||
      'INSERT_ONLY') as DuplicateStrategy;

    let overrideMapping: Record<string, string | null> | undefined;
    if (req.body?.columnMapping) {
      try {
        overrideMapping =
          typeof req.body.columnMapping === 'string'
            ? JSON.parse(req.body.columnMapping)
            : req.body.columnMapping;
      } catch {
        return res.status(400).json({ error: 'Invalid columnMapping JSON payload.' });
      }
    }

    const parsed = parseImportBuffer({
      buffer: req.file.buffer,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
    });

    const detectedTypes = detectColumnTypes(parsed.headers, parsed.rows);
    const mappingInfo = buildAutoColumnMapping(parsed.headers, entity, overrideMapping);
    const validation = await validateImportBatch({
      entity,
      rows: parsed.rows,
      columnMapping: mappingInfo.mapping,
      activeProjectId,
      duplicateStrategy,
    });

    const previewRows = validation.validatedRows.slice(0, 20).map((r) => ({
      rowNumber: r.rowNumber,
      recordKey: r.recordKey,
      rawValues: r.rawValues,
      parsedValues: r.parsedValues,
      status: r.status,
      isValid: r.isValid,
      isDuplicateInFile: r.isDuplicateInFile,
      existsInDb: r.existsInDb,
      errors: r.errors,
      warnings: r.warnings,
    }));

    return res.json({
      ok: true,
      file: {
        fileName: parsed.fileName,
        ext: parsed.ext,
        sizeBytes: parsed.sizeBytes,
        sheetName: parsed.sheetName,
        totalRows: parsed.rows.length,
      },
      headers: parsed.headers,
      detectedTypes,
      mapping: mappingInfo.mapping,
      unmappedColumns: mappingInfo.unmappedColumns,
      missingRequiredFields: mappingInfo.missingRequiredFields,
      summary: {
        totalRows: validation.totalRows,
        validRows: validation.validRows,
        invalidRows: validation.invalidRows,
        duplicateInFileRows: validation.duplicateInFileRows,
        existingDbDuplicateRows: validation.existingDbDuplicateRows,
        attentionRows: validation.attentionRows,
      },
      previewRows,
      validationErrors: validation.allErrors.slice(0, 300),
    });
  } catch (err: unknown) {
    return res.status(400).json({
      error: err instanceof Error ? err.message : 'Failed parsing or validating import file.',
    });
  }
};

export const executeImportFile: express.RequestHandler = async (req, res) => {
  try {
    const actor = req.auth!.user;
    if (!req.file) {
      return res.status(400).json({ error: 'Please upload an Excel (.xlsx, .xls) or CSV file.' });
    }

    const entityKey = String(req.body?.entityKey || '').trim();
    const activeProjectId = String(req.body?.activeProjectId || '').trim() || undefined;
    const duplicateStrategy = (String(req.body?.duplicateStrategy || 'INSERT_ONLY').trim() ||
      'INSERT_ONLY') as DuplicateStrategy;
    const commitMode = (String(req.body?.commitMode || 'SKIP_INVALID').trim() ||
      'SKIP_INVALID') as CommitMode;

    if (!['INSERT_ONLY', 'UPDATE_EXISTING', 'UPSERT'].includes(duplicateStrategy)) {
      return res.status(400).json({ error: 'Invalid duplicateStrategy.' });
    }
    if (!['SKIP_INVALID', 'ALL_OR_NOTHING'].includes(commitMode)) {
      return res.status(400).json({ error: 'Invalid commitMode.' });
    }

    let columnMapping: Record<string, string | null> = {};
    if (req.body?.columnMapping) {
      try {
        columnMapping =
          typeof req.body.columnMapping === 'string'
            ? JSON.parse(req.body.columnMapping)
            : req.body.columnMapping;
      } catch {
        return res.status(400).json({ error: 'Invalid columnMapping payload.' });
      }
    }

    const result = await executeEnterpriseImport({
      entityKey,
      fileBuffer: req.file.buffer,
      fileName: req.file.originalname,
      mimeType: req.file.mimetype,
      columnMapping,
      duplicateStrategy,
      commitMode,
      activeProjectId,
      actor,
      ipAddress: getClientIp(req),
    });

    if (result.rolledBack) {
      return res.status(422).json(result);
    }

    return res.status(201).json(result);
  } catch (err: unknown) {
    return res.status(400).json({
      error: err instanceof Error ? err.message : 'Bulk import execution failed.',
    });
  }
};

export const getImportHistory: express.RequestHandler = async (req, res) => {
  try {
    await ensureDatabaseReady();
    const entityKey = String(req.query.entityKey || '').trim();
    const category = String(req.query.category || '').trim();
    const status = String(req.query.status || '').trim();
    const startDate = String(req.query.startDate || '').trim();
    const endDate = String(req.query.endDate || '').trim();
    const search = String(req.query.search || '').trim().toLowerCase();
    const limit = Math.min(250, Math.max(10, Number(req.query.limit || 100)));

    const rows = await db
      .select({
        id: importJobs.id,
        entityKey: importJobs.entityKey,
        moduleKey: importJobs.moduleKey,
        category: importJobs.moduleName,
        entityLabel: importJobs.entityLabel,
        projectId: importJobs.projectId,
        projectName: importJobs.projectName,
        fileName: importJobs.fileName,
        fileExt: importJobs.fileExt,
        fileSizeBytes: importJobs.fileSizeBytes,
        duplicateStrategy: importJobs.duplicateStrategy,
        commitMode: importJobs.commitMode,
        totalRows: importJobs.totalRows,
        validRows: importJobs.validRows,
        invalidRows: importJobs.invalidRows,
        duplicateRows: importJobs.duplicateRows,
        insertedRows: importJobs.insertedRows,
        updatedRows: importJobs.updatedRows,
        skippedRows: importJobs.skippedRows,
        failedRows: importJobs.failedRows,
        status: importJobs.status,
        errorSummary: importJobs.errorSummary,
        importedByUserId: importJobs.importedByUserId,
        importedByUsername: importJobs.importedByUsername,
        importedByName: importJobs.importedByName,
        startedAt: importJobs.startedAt,
        completedAt: importJobs.completedAt,
        storedFilePath: importJobs.storedFilePath,
      })
      .from(importJobs)
      .orderBy(desc(importJobs.startedAt))
      .limit(limit);

    const mapped = rows.map(({ storedFilePath, ...rest }) => ({
      ...rest,
      hasOriginalFile: storedFilePath ? 1 : 0,
    }));

    const filtered = mapped.filter((r) => {
      if (entityKey && entityKey !== 'ALL' && r.entityKey !== entityKey) return false;
      if (category && category !== 'ALL' && r.category !== category) return false;
      if (status && status !== 'ALL' && r.status !== status) return false;
      const day = String(r.startedAt || '').slice(0, 10);
      if (startDate && day < startDate) return false;
      if (endDate && day > endDate) return false;
      if (search) {
        const hay = `${r.id} ${r.fileName} ${r.entityLabel} ${r.category} ${r.importedByName} ${r.importedByUsername} ${r.projectName || ''}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    return res.json({ ok: true, jobs: filtered });
  } catch (err: unknown) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed loading import history.',
    });
  }
};

export const getImportJobDetails: express.RequestHandler = async (req, res) => {
  try {
    await ensureDatabaseReady();
    const jobId = String(req.params.jobId || '').trim();
    const jobRows = await db
      .select()
      .from(importJobs)
      .where(eq(importJobs.id, jobId))
      .limit(1);

    const rawJob = jobRows[0];
    if (!rawJob) {
      return res.status(404).json({ error: 'Import job not found.' });
    }

    const { storedFilePath, moduleName, ...restJob } = rawJob;
    const job = {
      ...restJob,
      category: moduleName,
      hasOriginalFile: storedFilePath ? 1 : 0,
    };

    const [items, errors] = await Promise.all([
      db
        .select({
          id: importJobItems.id,
          rowNumber: importJobItems.rowNumber,
          recordKey: importJobItems.recordKey,
          action: importJobItems.action,
          status: importJobItems.status,
          rawDataJson: importJobItems.rawDataJson,
          mappedDataJson: importJobItems.mappedDataJson,
          errorMessage: importJobItems.errorMessage,
          createdAt: importJobItems.createdAt,
        })
        .from(importJobItems)
        .where(eq(importJobItems.jobId, jobId))
        .orderBy(asc(importJobItems.rowNumber))
        .limit(300),
      db
        .select({
          id: importValidationErrors.id,
          rowNumber: importValidationErrors.rowNumber,
          fieldName: importValidationErrors.fieldName,
          excelColumn: importValidationErrors.excelColumn,
          rawValue: importValidationErrors.rawValue,
          errorCode: importValidationErrors.errorCode,
          errorMessage: importValidationErrors.errorMessage,
        })
        .from(importValidationErrors)
        .where(eq(importValidationErrors.jobId, jobId))
        .orderBy(asc(importValidationErrors.rowNumber))
        .limit(500),
    ]);

    return res.json({ ok: true, job, items, errors });
  } catch (err: unknown) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed loading import job details.',
    });
  }
};

export const downloadImportErrorReport: express.RequestHandler = async (req, res) => {
  try {
    const jobId = String(req.params.jobId || '').trim();
    const { fileName, csv } = await buildErrorReportCsv(jobId);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    return res.send(csv);
  } catch (err: unknown) {
    return res.status(404).json({
      error: err instanceof Error ? err.message : 'Unable to generate error report.',
    });
  }
};

export const downloadOriginalImportFile: express.RequestHandler = async (req, res) => {
  try {
    await ensureDatabaseReady();
    const jobId = String(req.params.jobId || '').trim();
    const rows = await db
      .select({
        fileName: importJobs.fileName,
        storedFilePath: importJobs.storedFilePath,
      })
      .from(importJobs)
      .where(eq(importJobs.id, jobId))
      .limit(1);

    const row = rows[0];
    if (!row || !row.storedFilePath) {
      return res.status(404).json({ error: 'Original import file is not available on disk.' });
    }

    const resolved = path.resolve(row.storedFilePath);
    if (!resolved.startsWith(IMPORT_UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
      return res.status(404).json({ error: 'Original import file is not available on disk.' });
    }

    const safeDownloadName = path.basename(row.fileName || `import_${jobId}.xlsx`);
    return res.download(resolved, safeDownloadName);
  } catch (err: unknown) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Unable to download import file.',
    });
  }
};

export const getSynchronizedErpState: express.RequestHandler = async (req, res) => {
  try {
    const projectId = typeof req.query.projectId === 'string' ? req.query.projectId.trim() : undefined;
    const data = await getSynchronizedErpRecords(projectId);
    return res.json({
      ok: true,
      ...data,
    });
  } catch (err: unknown) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed loading synchronized ERP records.',
    });
  }
};

export const getDashboardSummaryEndpoint: express.RequestHandler = async (req, res) => {
  try {
    const projectId = String(req.query.projectId || '').trim() || undefined;
    const summary = await getDashboardSyncSummary(projectId);
    return res.json({
      ok: true,
      summary,
    });
  } catch (err: unknown) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed loading dashboard summary.',
    });
  }
};

export const syncPmoExcelToDb: express.RequestHandler = async (req, res) => {
  try {
    await ensureDatabaseReady();
    const actor = req.auth!.user;
    const body = (req.body || {}) as {
      projects?: Array<Record<string, unknown>>;
      wbsPhases?: Array<Record<string, unknown>>;
      milestones?: Array<Record<string, unknown>>;
      replaceOnlyProjectId?: string;
    };
    const now = new Date().toISOString();

    await db.transaction(async (tx) => {
      if (Array.isArray(body.projects) && body.projects.length > 0) {
        for (const p of body.projects) {
          const id = String(p.id || '').trim();
          const code = String(p.code || id).trim();
          const name = String(p.name || code).trim();
          if (!id || !code) continue;

          const existingById = await tx
            .select()
            .from(projects)
            .where(eq(projects.id, id))
            .limit(1);

          const city = String(p.city || p.region || existingById[0]?.city || 'Mumbai');
          const location = String(p.location || p.city || existingById[0]?.location || 'India');
          const shortName = String(p.shortName || name).slice(0, 60);
          const hasProgress = p.progress !== undefined && p.progress !== null && p.progress !== '';
          const progress = hasProgress
            ? Math.max(0, Math.min(100, Math.round(Number(p.progress) || 0)))
            : (existingById[0]?.progress ?? 0);
          const wf = Math.round(Number(p.workforceCount) || 0);
          const bua = Number(p.buaSqm ?? p.buaSqM) || 0;
          const floors = Math.round(Number(p.floors) || 0);
          const hasBasements = p.basements !== undefined && p.basements !== null && p.basements !== '';
          const basements = hasBasements
            ? Math.max(0, Math.round(Number(p.basements) || 0))
            : (existingById[0]?.basements ?? 0);
          const dur = Math.round(Number(p.durationMonths) || 0);
          const curMonth = Math.round(Number(p.currentMonth) || 1);
          const hasBaseline = p.baselineBudget !== undefined && p.baselineBudget !== null && p.baselineBudget !== '';
          const baselineBudget = hasBaseline
            ? Number(p.baselineBudget) || 0
            : (existingById[0]?.baselineBudget ?? 0);
          const hasActualCost = p.actualCost !== undefined && p.actualCost !== null && p.actualCost !== '';
          const actualCost = hasActualCost
            ? Number(p.actualCost) || 0
            : (existingById[0]?.actualCost ?? 0);
          const wdpw = Math.round(Number(p.workDaysPerWeek) || 6);

          if (existingById[0]) {
            const ex = existingById[0];
            await tx
              .update(projects)
              .set({
                isCustom: 1,
                code: code || ex.code,
                name: name || ex.name,
                city: String(p.city || p.region || '') || ex.city,
                location: String(p.location || p.city || '') || ex.location,
                siteName: shortName || ex.siteName,
                status: String(p.status || '') || ex.status,
                progress,
                workforceCount: wf > 0 ? wf : ex.workforceCount,
                type: String(p.type || '') || ex.type,
                configuration: String(p.configuration || '') || ex.configuration,
                buaSqm: bua > 0 ? bua : ex.buaSqm,
                floors: floors > 0 ? floors : ex.floors,
                basements,
                durationMonths: dur > 0 ? dur : ex.durationMonths,
                currentMonth: p.currentMonth !== undefined && curMonth > 0 ? curMonth : ex.currentMonth,
                startDate: String(p.startDate || '') || ex.startDate,
                targetDate: String(p.targetDate || '') || ex.targetDate,
                baselineBudget: baselineBudget > 0 ? baselineBudget : ex.baselineBudget,
                actualCost,
                controlMode: String(p.controlMode || '') || ex.controlMode,
                grade: String(p.grade || '') || ex.grade,
                workDaysPerWeek: p.workDaysPerWeek !== undefined && wdpw > 0 ? wdpw : ex.workDaysPerWeek,
                updatedAt: now,
              })
              .where(eq(projects.id, id));
          } else {
            await tx.insert(projects).values({
              id,
              code,
              name,
              city,
              location,
              siteName: shortName,
              status: String(p.status || 'On Track'),
              progress,
              workforceCount: wf,
              isCustom: 1,
              type: String(p.type || ''),
              configuration: String(p.configuration || ''),
              buaSqm: bua,
              floors,
              basements,
              durationMonths: dur,
              currentMonth: curMonth,
              startDate: String(p.startDate || ''),
              targetDate: String(p.targetDate || ''),
              baselineBudget,
              actualCost,
              controlMode: String(p.controlMode || ''),
              grade: String(p.grade || ''),
              workDaysPerWeek: wdpw,
              createdByUserId: actor.id,
              createdAt: now,
              updatedAt: now,
            });
          }

          // Record progress history snapshot in PostgreSQL
          await tx.insert(projectProgressHistory).values({
            id: `PH-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
            projectId: id,
            recordedDate: now.slice(0, 10),
            plannedPct: Math.min(100, Math.round((curMonth / Math.max(1, dur || 24)) * 100)),
            actualPct: progress,
            earnedValue: Math.round((baselineBudget * progress) / 100),
            actualCost,
            notes: 'PMO Excel Import Synchronization',
            recordedBy: actor.full_name || actor.username,
            createdAt: now,
          });
        }
      }

      if (Array.isArray(body.wbsPhases) && (body.wbsPhases.length > 0 || body.replaceOnlyProjectId)) {
        const affectedProjIds = Array.from(
          new Set(
            body.replaceOnlyProjectId
              ? [body.replaceOnlyProjectId]
              : body.wbsPhases.map((w) => String(w.projectId || '').trim()).filter(Boolean)
          )
        );
        for (const pid of affectedProjIds) {
          await tx.delete(projectSchedules).where(eq(projectSchedules.projectId, pid));
        }

        for (const w of body.wbsPhases) {
          const pid = String(w.projectId || '').trim();
          const wbsCode = String(w.wbsCode || '').trim();
          if (!pid || !wbsCode) continue;

          // Verify project exists before inserting schedule phase
          const projExists = await tx.select({ id: projects.id }).from(projects).where(eq(projects.id, pid)).limit(1);
          if (!projExists[0]) continue;

          const rowVals = {
            id: String(w.id || `WBS-XLS-${pid}-${wbsCode}`),
            projectId: pid,
            wbsCode,
            name: String(w.name || `Phase ${wbsCode}`),
            startMonth: Number(w.startMonth) || 1,
            durationMonths: Number(w.durationMonths) || 1,
            progress: Number(w.progress) || 0,
            weightPct: Number(w.weightPct) || 10,
            isCritical: w.isCritical ? 1 : 0,
            owner: String(w.owner || 'PMO Cell'),
            status: String(w.status || 'Planned'),
            startDate: String(w.startDate || ''),
            finishDate: String(w.finishDate || ''),
            importJobId: 'PMO-EXCEL-SYNC',
            createdAt: now,
            updatedAt: now,
          };

          await tx
            .insert(projectSchedules)
            .values(rowVals)
            .onConflictDoUpdate({
              target: [projectSchedules.projectId, projectSchedules.wbsCode],
              set: {
                name: rowVals.name,
                startMonth: rowVals.startMonth,
                durationMonths: rowVals.durationMonths,
                progress: rowVals.progress,
                weightPct: rowVals.weightPct,
                isCritical: rowVals.isCritical,
                owner: rowVals.owner,
                status: rowVals.status,
                startDate: rowVals.startDate,
                finishDate: rowVals.finishDate,
                updatedAt: now,
              },
            });
        }
      }

      if (Array.isArray(body.milestones) && (body.milestones.length > 0 || body.replaceOnlyProjectId)) {
        const affectedGatePids = Array.from(
          new Set(
            body.replaceOnlyProjectId
              ? [body.replaceOnlyProjectId]
              : body.milestones.map((m) => String(m.projectId || '').trim()).filter(Boolean)
          )
        );
        for (const pid of affectedGatePids) {
          await tx.delete(projectMilestones).where(eq(projectMilestones.projectId, pid));
        }

        for (const m of body.milestones) {
          const pid = String(m.projectId || '').trim();
          const code = String(m.code || '').trim();
          if (!pid || !code) continue;

          const projExists = await tx.select({ id: projects.id }).from(projects).where(eq(projects.id, pid)).limit(1);
          if (!projExists[0]) continue;

          const msVals = {
            id: String(m.id || `MS-XLS-${pid}-${code}`),
            projectId: pid,
            code,
            title: String(m.title || code),
            baselineMonth: Number(m.baselineMonth) || 1,
            forecastMonth: Number(m.forecastMonth) || 1,
            status: String(m.status || 'On-Track'),
            contractPenaltyNote: String(m.contractPenaltyNote || ''),
            phaseId: String(m.phaseId || ''),
            targetDate: String(m.targetDate || ''),
            forecastDate: String(m.forecastDate || ''),
            importJobId: 'PMO-EXCEL-SYNC',
            createdAt: now,
            updatedAt: now,
          };

          await tx
            .insert(projectMilestones)
            .values(msVals)
            .onConflictDoUpdate({
              target: [projectMilestones.projectId, projectMilestones.code],
              set: {
                title: msVals.title,
                baselineMonth: msVals.baselineMonth,
                forecastMonth: msVals.forecastMonth,
                status: msVals.status,
                contractPenaltyNote: msVals.contractPenaltyNote,
                phaseId: msVals.phaseId,
                targetDate: msVals.targetDate,
                forecastDate: msVals.forecastDate,
                updatedAt: now,
              },
            });
        }
      }
    });

    await recordUserActivity({
      userId: actor.id,
      username: actor.username,
      userName: actor.full_name,
      employeeId: actor.emp_code,
      moduleKey: 'pmo',
      moduleName: 'PMO Controls',
      actionType: 'UPLOAD',
      description: `Synchronized PMO Excel workbook (${body.projects?.length || 0} project(s), ${body.wbsPhases?.length || 0} WBS phase(s), ${body.milestones?.length || 0} milestone(s))`,
      projectId: body.replaceOnlyProjectId || (body.projects?.[0]?.id ? String(body.projects[0].id) : null),
      ipAddress: getClientIp(req),
    });

    return res.json({
      ok: true,
      erpData: await getSynchronizedErpRecords(),
    });
  } catch (err: unknown) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to sync PMO Excel data to database.',
    });
  }
};
