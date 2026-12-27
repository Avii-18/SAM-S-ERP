import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import express from 'express';
import { asc, eq } from 'drizzle-orm';
import { db, ensureDatabaseReady, rowsToSnake, sanitizeFk, toSnakeRow } from '../../config/database.ts';
import { DATA_DIR } from '../../config/env.ts';
import {
  bimProgressSnapshots,
  projects,
  uploadedDrawings,
} from '../../../../src/db/schema.ts';
import { recordUserActivity } from '../../utils/activityLogger.ts';
import { getClientIp } from '../../utils/crypto.ts';
import { readBimStore, syncProjectBimBundleToPg } from './bimService.ts';
import { analyzeDrawingFile } from './drawingAnalyzerService.ts';

const DRAWINGS_UPLOADS_ROOT = path.resolve(DATA_DIR, 'uploads', 'drawings');

export const getBimStore: express.RequestHandler = async (_req, res) => {
  try {
    const store = await readBimStore();
    return res.json(store);
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed loading BIM store.' });
  }
};

export const saveBimProject: express.RequestHandler = async (req, res) => {
  try {
    await ensureDatabaseReady();
    const actor = req.auth!.user;
    const ip = getClientIp(req);
    const { project, bundle } = req.body as { project?: any; bundle?: any };
    if (!project || !project.id || !bundle) {
      return res.status(400).json({ error: 'project (with id) and bundle are required.' });
    }

    const now = new Date().toISOString();
    const pid = String(project.id);
    const pcode = String(project.code || pid);

    await db
      .insert(projects)
      .values({
        id: pid,
        code: pcode,
        name: String(project.name || 'Custom Project'),
        city: String(project.city || 'Mumbai'),
        location: String(project.location || project.city || 'Mumbai'),
        siteName: String(project.activeSiteFocus || project.siteName || `${project.name || 'Project'} Site`),
        status: String(project.status || 'On Track'),
        progress: Math.round(Number(project.progress || 0)),
        workforceCount: Math.round(Number(project.workforceCount || 0)),
        pendingApprovalsCount: Math.round(Number(project.pendingApprovalsCount || 0)),
        isCustom: 1,
        type: String(project.type || ''),
        floors: Math.round(Number(project.floors || bundle?.config?.totalFloors || 0)),
        basements: Math.round(Number(project.basements || bundle?.config?.basements || 0)),
        buaSqm: Number(project.buaSqm || project.buaSqM || 0),
        baselineBudget: Number(project.baselineBudget || 0),
        createdByUserId: actor.id,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: projects.id,
        set: {
          name: String(project.name || 'Custom Project'),
          progress: Math.round(Number(project.progress || 0)),
          status: String(project.status || 'On Track'),
          workforceCount: Math.round(Number(project.workforceCount || 0)),
          isCustom: 1,
          updatedAt: now,
        },
      });

    await syncProjectBimBundleToPg(pid, bundle, actor.full_name || actor.username);

    await recordUserActivity({
      userId: actor.id,
      username: actor.username,
      userName: actor.full_name,
      employeeId: actor.emp_code,
      moduleKey: 'engineering',
      moduleName: 'Engineering & Technical',
      actionType: 'CREATE',
      description: `Created 3D BIM project "${project.name}" (${pcode})`,
      projectId: pid,
      projectName: project.name,
      recordId: pid,
      ipAddress: ip,
    });

    return res.json({ ok: true, projectId: pid });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed saving BIM project.' });
  }
};

export const saveBimProgress: express.RequestHandler = async (req, res) => {
  try {
    await ensureDatabaseReady();
    const actor = req.auth!.user;
    const ip = getClientIp(req);
    const { projectId, bundle } = req.body as { projectId?: string; bundle?: any };
    if (!projectId || !bundle) {
      return res.status(400).json({ error: 'projectId and bundle are required.' });
    }
    await syncProjectBimBundleToPg(projectId, bundle, actor.full_name || actor.username);

    await recordUserActivity({
      userId: actor.id,
      username: actor.username,
      userName: actor.full_name,
      employeeId: actor.emp_code,
      moduleKey: 'engineering',
      moduleName: 'Engineering & Technical',
      actionType: 'UPDATE',
      description: 'Updated 3D BIM structural progress & schedule state',
      projectId,
      recordId: projectId,
      ipAddress: ip,
    });
    return res.json({ ok: true, projectId });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed saving BIM progress.' });
  }
};

export const saveBimPhases: express.RequestHandler = async (req, res) => {
  try {
    await ensureDatabaseReady();
    const actor = req.auth!.user;
    const ip = getClientIp(req);
    const { projectId, phases } = req.body as { projectId?: string; phases?: unknown[] };
    if (!projectId || !Array.isArray(phases)) {
      return res.status(400).json({ error: 'projectId and phases array are required.' });
    }
    const store = await readBimStore();
    const existing = (store.bimRegistry[projectId] as Record<string, unknown>) || {};
    await syncProjectBimBundleToPg(
      projectId,
      { ...existing, phases },
      actor.full_name || actor.username
    );

    await recordUserActivity({
      userId: actor.id,
      username: actor.username,
      userName: actor.full_name,
      employeeId: actor.emp_code,
      moduleKey: 'engineering',
      moduleName: 'Engineering & Technical',
      actionType: 'UPDATE',
      description: 'Updated 15-phase construction workflow configuration',
      projectId,
      recordId: projectId,
      ipAddress: ip,
    });
    return res.json({ ok: true, projectId });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed saving phases.' });
  }
};

export const saveBimModels: express.RequestHandler = async (req, res) => {
  try {
    await ensureDatabaseReady();
    const actor = req.auth!.user;
    const ip = getClientIp(req);
    const { projectId, modelVersion, bundle } = req.body as {
      projectId?: string;
      modelVersion?: any;
      bundle?: any;
    };
    if (!projectId || (!modelVersion && !bundle)) {
      return res.status(400).json({ error: 'projectId and modelVersion or bundle are required.' });
    }
    const store = await readBimStore();
    const currentBundle = (bundle || store.bimRegistry[projectId] || {}) as Record<string, any>;
    await syncProjectBimBundleToPg(
      projectId,
      currentBundle,
      actor.full_name || actor.username,
      modelVersion
    );

    await recordUserActivity({
      userId: actor.id,
      username: actor.username,
      userName: actor.full_name,
      employeeId: actor.emp_code,
      moduleKey: 'engineering',
      moduleName: 'Engineering & Technical',
      actionType: modelVersion ? 'UPLOAD' : 'UPDATE',
      description: modelVersion
        ? `Uploaded BIM model revision "${modelVersion.name || modelVersion.id}"`
        : 'Updated 3D BIM mesh-to-element mapping',
      projectId,
      recordId: modelVersion?.id || projectId,
      ipAddress: ip,
    });
    return res.json({ ok: true, projectId, modelId: modelVersion?.id });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed saving BIM model.' });
  }
};

export const analyzeDrawingUpload: express.RequestHandler = async (req, res) => {
  try {
    await ensureDatabaseReady();
    const actor = req.auth!.user;
    const file = req.file;
    if (!file) {
      return res.status(400).json({ error: 'Please upload a drawing file (.pdf, .dwg, .dxf, .ifc, .png, .jpg).' });
    }
    const result = await analyzeDrawingFile(file.buffer, file.originalname, file.mimetype);
    const rawProjectId = String(req.body?.projectId || 'GENERAL').trim();
    const validProjectId = await sanitizeFk(projects, projects.id, rawProjectId);

    // Store large CAD/PDF/IFC drawing on disk under confined directory & save reference in PostgreSQL
    if (validProjectId) {
      const safeProj = validProjectId.replace(/[^a-zA-Z0-9_-]/g, '_');
      const projDir = path.resolve(DRAWINGS_UPLOADS_ROOT, safeProj);
      if (projDir.startsWith(DRAWINGS_UPLOADS_ROOT + path.sep)) {
        await fs.mkdir(projDir, { recursive: true });
        const ext = path.extname(file.originalname).toLowerCase() || '.bin';
        const safeBase = path
          .basename(file.originalname, ext)
          .replace(/[^a-zA-Z0-9_-]/g, '_')
          .slice(0, 60);
        const destPath = path.resolve(projDir, `${Date.now()}_${safeBase}${ext}`);
        if (destPath.startsWith(projDir + path.sep)) {
          await fs.writeFile(destPath, file.buffer);
          const now = new Date().toISOString();
          const drwId = `DRW-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
          await db.insert(uploadedDrawings).values({
            id: drwId,
            projectId: validProjectId,
            drawingCode: drwId,
            title: path.basename(file.originalname, ext),
            discipline: String(req.body?.discipline || 'Architectural'),
            fileFormat: result.detectedFormat,
            fileName: path.basename(file.originalname),
            storedPath: destPath,
            mimeType: file.mimetype || 'application/octet-stream',
            fileSizeBytes: file.size,
            revision: 'Rev 01',
            analysisStatus: 'Parsed',
            parsedSummaryJson: JSON.stringify(result.entitySummary || {}),
            uploadedBy: actor.full_name || actor.username,
            createdAt: now,
            updatedAt: now,
          });
        }
      }
    }

    await recordUserActivity({
      userId: actor.id,
      username: actor.username,
      userName: actor.full_name,
      employeeId: actor.emp_code,
      moduleKey: 'engineering',
      moduleName: 'Drawing-to-3D Analyzer',
      actionType: 'ANALYZE',
      description: `Analyzed ${result.detectedFormat} drawing "${file.originalname}" (${result.confidencePct}% confidence)`,
      projectId: validProjectId,
      recordId: file.originalname,
      ipAddress: getClientIp(req),
    });

    return res.json(result);
  } catch (err: unknown) {
    return res.status(400).json({
      error: err instanceof Error ? err.message : 'Failed analyzing uploaded drawing.',
    });
  }
};

export const listBimSnapshots: express.RequestHandler = async (req, res) => {
  try {
    await ensureDatabaseReady();
    const projectId = String(req.params.projectId || '');
    const snapshots = await db
      .select()
      .from(bimProgressSnapshots)
      .where(eq(bimProgressSnapshots.projectId, projectId))
      .orderBy(asc(bimProgressSnapshots.recordedAt));
    return res.json({ ok: true, snapshots: rowsToSnake(snapshots) });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed loading snapshots.' });
  }
};

export const createBimSnapshot: express.RequestHandler = async (req, res) => {
  try {
    await ensureDatabaseReady();
    const actor = req.auth!.user;
    const projectId = String(req.params.projectId || '');
    const projCheck = await db.select({ id: projects.id }).from(projects).where(eq(projects.id, projectId)).limit(1);
    if (!projCheck[0]) {
      return res.status(404).json({ error: 'Project not found.' });
    }

    const b = req.body as Record<string, any>;
    const id = `SNP-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const recordedAt = String(b.recordedAt || new Date().toISOString().slice(0, 10));
    const snapshotLabel = String(b.snapshotLabel || `Snapshot · ${recordedAt}`);

    const [inserted] = await db
      .insert(bimProgressSnapshots)
      .values({
        id,
        projectId,
        snapshotLabel,
        recordedAt,
        recordedBy: actor.full_name || actor.username,
        overallPct: Number(b.overallPct || 0),
        plannedPct: Number(b.plannedPct || 0),
        buildingStatesJson: JSON.stringify(b.buildingStates || {}),
        floorStatesJson: JSON.stringify(b.floorStates || {}),
        notes: String(b.notes || ''),
      })
      .returning();

    return res.json({ ok: true, snapshot: inserted ? toSnakeRow(inserted) : null });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed saving BIM snapshot.' });
  }
};
