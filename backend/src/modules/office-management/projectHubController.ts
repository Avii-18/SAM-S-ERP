import crypto from 'crypto';
import fs from 'fs';
import fsp from 'fs/promises';
import path from 'path';
import express from 'express';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { db, ensureDatabaseReady, rowsToSnake, toSnakeRow } from '../../config/database.ts';
import { DATA_DIR } from '../../config/env.ts';
import {
  approvals,
  buildingFloors,
  dailyProgressReports,
  procurementRequests,
  projectBuildings,
  projectDocuments,
  projects,
  taskAssignments,
  tasks,
} from '../../../../src/db/schema.ts';
import { recordAuditLog, recordUserActivity } from '../../utils/activityLogger.ts';
import { getClientIp } from '../../utils/crypto.ts';
import { syncProjectBimBundleToPg } from './bimService.ts';

export const PROJECT_UPLOADS_ROOT = path.resolve(DATA_DIR, 'uploads', 'projects');

export const ALLOWED_PROJECT_DOC_EXTS = new Set([
  '.pdf',
  '.dwg',
  '.dxf',
  '.ifc',
  '.png',
  '.jpg',
  '.jpeg',
  '.xlsx',
  '.xls',
  '.csv',
  '.doc',
  '.docx',
]);

export function ensureProjectUploadsDir(projectId: string): string {
  const safeProj = projectId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const dir = path.resolve(PROJECT_UPLOADS_ROOT, safeProj);
  if (!dir.startsWith(PROJECT_UPLOADS_ROOT + path.sep)) {
    throw new Error('Invalid project upload path.');
  }
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export const listProjects: express.RequestHandler = async (_req, res) => {
  try {
    await ensureDatabaseReady();
    const [projRows, bldgRows, taskCountRows, docCountRows] = await Promise.all([
      db.select().from(projects).orderBy(desc(projects.isTownship), asc(projects.code)),
      db.select().from(projectBuildings).orderBy(asc(projectBuildings.buildingCode)),
      db
        .select({
          project_id: tasks.projectId,
          total: sql<number>`COUNT(*)::int`,
          completed: sql<number>`SUM(CASE WHEN ${tasks.status} = 'Completed' THEN 1 ELSE 0 END)::int`,
          blocked: sql<number>`SUM(CASE WHEN ${tasks.status} = 'Blocked' THEN 1 ELSE 0 END)::int`,
        })
        .from(tasks)
        .groupBy(tasks.projectId),
      db
        .select({
          project_id: projectDocuments.projectId,
          total: sql<number>`COUNT(*)::int`,
        })
        .from(projectDocuments)
        .groupBy(projectDocuments.projectId),
    ]);

    return res.json({
      ok: true,
      projects: rowsToSnake(projRows),
      buildings: rowsToSnake(bldgRows),
      taskStats: Object.fromEntries(taskCountRows.map((t) => [t.project_id, t])),
      docStats: Object.fromEntries(docCountRows.map((d) => [d.project_id, d.total])),
    });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed loading projects.' });
  }
};

export const upsertProject: express.RequestHandler = async (req, res) => {
  try {
    await ensureDatabaseReady();
    const actor = req.auth!.user;
    const ip = getClientIp(req);
    const body = req.body as Record<string, any>;
    const project = body.project || body;
    if (!project || !project.name) {
      return res.status(400).json({ error: 'Project name is required.' });
    }

    const now = new Date().toISOString();
    const projectId = String(project.id || req.params.id || `PRJ-${Date.now().toString(36).toUpperCase()}`);
    const projectCode = String(project.code || `SAMS-${Math.floor(100 + Math.random() * 899)}`);
    const isTownship =
      project.isTownship ||
      /township|colony|mixed-use|villa/i.test(String(project.type || ''))
        ? 1
        : 0;

    let savedRow: typeof projects.$inferSelect | undefined;

    await db.transaction(async (tx) => {
      const [upserted] = await tx
        .insert(projects)
        .values({
          id: projectId,
          code: projectCode,
          name: String(project.name),
          type: String(project.type || 'Residential Building'),
          configuration: String(project.configuration || `${project.floors || 6} Floors`),
          buaSqm: Number(project.buaSqm || project.constructionAreaSqm || 12000),
          floors: Number(project.floors || 6),
          basements: Number(project.basements || 1),
          durationMonths: Number(project.durationMonths || 24),
          currentMonth: Number(project.currentMonth || 1),
          startDate: String(project.startDate || now.slice(0, 10)),
          targetDate: String(project.targetDate || now.slice(0, 10)),
          baselineBudget: Number(project.baselineBudget || 250000000),
          actualCost: Number(project.actualCost || 0),
          controlMode: String(project.controlMode || 'BENCHMARK'),
          grade: String(project.grade || 'Standard'),
          workDaysPerWeek: Number(project.workDaysPerWeek || 6),
          city: String(project.city || 'Mumbai'),
          location: String(project.location || project.city || 'Mumbai'),
          siteName: String(project.activeSiteFocus || `${project.name} Site`),
          status: String(project.status || 'On Track'),
          progress: Math.round(Number(project.progress || 0)),
          workforceCount: Math.round(Number(project.workforceCount || 0)),
          pendingApprovalsCount: Math.round(Number(project.pendingApprovalsCount || 0)),
          isCustom: 1,
          category: String(project.category || project.type || 'Residential Building'),
          clientName: String(project.clientName || ''),
          clientId: String(project.clientId || ''),
          projectManager: String(project.projectManager || actor.full_name || 'Unassigned'),
          department: String(project.department || 'Executive & PMO'),
          priority: String(project.priority || 'Medium'),
          description: String(project.description || ''),
          siteAddress: String(project.siteAddress || ''),
          landAreaSqm: Number(project.landAreaSqm || 0),
          constructionAreaSqm: Number(project.constructionAreaSqm || project.buaSqm || 0),
          numBuildings: Number(project.numBuildings || 1),
          numBlocks: Number(project.numBlocks || 1),
          numApartments: Number(project.numApartments || 0),
          numVillas: Number(project.numVillas || 0),
          parkingCapacity: Number(project.parkingCapacity || 0),
          landscapeAreaSqm: Number(project.landscapeAreaSqm || 0),
          roadInfraDetails: String(project.roadInfraDetails || ''),
          scope: String(project.scope || ''),
          specifications: String(project.specifications || ''),
          customFieldsJson: JSON.stringify(project.customFields || []),
          assignedEmployeesJson: JSON.stringify(project.assignedEmployees || []),
          isIllustrative: project.isIllustrative ? 1 : 0,
          isTownship,
          createdByUserId: actor.id,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: projects.id,
          set: {
            code: projectCode,
            name: String(project.name),
            type: String(project.type || 'Residential Building'),
            configuration: String(project.configuration || `${project.floors || 6} Floors`),
            buaSqm: Number(project.buaSqm || project.constructionAreaSqm || 12000),
            floors: Number(project.floors || 6),
            basements: Number(project.basements || 1),
            durationMonths: Number(project.durationMonths || 24),
            currentMonth: Number(project.currentMonth || 1),
            startDate: String(project.startDate || now.slice(0, 10)),
            targetDate: String(project.targetDate || now.slice(0, 10)),
            baselineBudget: Number(project.baselineBudget || 250000000),
            actualCost: Number(project.actualCost || 0),
            city: String(project.city || 'Mumbai'),
            location: String(project.location || project.city || 'Mumbai'),
            siteName: String(project.activeSiteFocus || `${project.name} Site`),
            status: String(project.status || 'On Track'),
            progress: Math.round(Number(project.progress || 0)),
            workforceCount: Math.round(Number(project.workforceCount || 0)),
            category: String(project.category || project.type || 'Residential Building'),
            clientName: String(project.clientName || ''),
            clientId: String(project.clientId || ''),
            projectManager: String(project.projectManager || actor.full_name || 'Unassigned'),
            department: String(project.department || 'Executive & PMO'),
            priority: String(project.priority || 'Medium'),
            description: String(project.description || ''),
            siteAddress: String(project.siteAddress || ''),
            landAreaSqm: Number(project.landAreaSqm || 0),
            constructionAreaSqm: Number(project.constructionAreaSqm || project.buaSqm || 0),
            numBuildings: Number(project.numBuildings || 1),
            numBlocks: Number(project.numBlocks || 1),
            numApartments: Number(project.numApartments || 0),
            numVillas: Number(project.numVillas || 0),
            parkingCapacity: Number(project.parkingCapacity || 0),
            landscapeAreaSqm: Number(project.landscapeAreaSqm || 0),
            roadInfraDetails: String(project.roadInfraDetails || ''),
            scope: String(project.scope || ''),
            specifications: String(project.specifications || ''),
            customFieldsJson: JSON.stringify(project.customFields || []),
            assignedEmployeesJson: JSON.stringify(project.assignedEmployees || []),
            isTownship,
            updatedAt: now,
          },
        })
        .returning();

      savedRow = upserted;

      if (Array.isArray(body.buildings) && body.buildings.length > 0) {
        for (const b of body.buildings) {
          const bId = String(b.id || `${projectId}-${b.buildingCode || 'BLD-A'}`);
          const bCode = String(b.buildingCode || 'BLD-A');
          const bFloors = Number(b.floors || project.floors || 6);
          await tx
            .insert(projectBuildings)
            .values({
              id: bId,
              projectId,
              buildingCode: bCode,
              name: String(b.name || 'Tower A'),
              buildingType: String(b.buildingType || project.type || 'Building'),
              floors: bFloors,
              basements: Number(b.basements || project.basements || 1),
              apartmentsPerFloor: Number(b.apartmentsPerFloor || 4),
              positionX: Number(b.positionX || 0),
              positionZ: Number(b.positionZ || 0),
              widthM: Number(b.widthM || 22),
              depthM: Number(b.depthM || 16),
              floorHeightM: Number(b.floorHeightM || 3.2),
              progressPct: Math.round(Number(b.progressPct || project.progress || 0)),
              status: String(b.status || 'In Progress'),
              metadataJson: JSON.stringify(b.metadata || {}),
              createdAt: now,
              updatedAt: now,
            })
            .onConflictDoUpdate({
              target: projectBuildings.id,
              set: {
                name: String(b.name || 'Tower A'),
                floors: bFloors,
                progressPct: Math.round(Number(b.progressPct || project.progress || 0)),
                status: String(b.status || 'In Progress'),
                updatedAt: now,
              },
            });

          // Create building floors if supplied
          if (Array.isArray(b.floorList)) {
            for (const fl of b.floorList) {
              const flId = String(fl.id || `${bId}-F${fl.floorNumber}`);
              await tx
                .insert(buildingFloors)
                .values({
                  id: flId,
                  projectId,
                  buildingId: bId,
                  floorCode: String(fl.floorCode || `F-${fl.floorNumber ?? 1}`),
                  floorNumber: Number(fl.floorNumber ?? 1),
                  label: String(fl.label || `Floor ${fl.floorNumber ?? 1}`),
                  elevationM: Number(fl.elevationM || 0),
                  areaSqm: Number(fl.areaSqm || 0),
                  slabStatus: String(fl.slabStatus || 'Planned'),
                  progressPct: Math.round(Number(fl.progressPct || 0)),
                  createdAt: now,
                  updatedAt: now,
                })
                .onConflictDoUpdate({
                  target: buildingFloors.id,
                  set: {
                    slabStatus: String(fl.slabStatus || 'Planned'),
                    progressPct: Math.round(Number(fl.progressPct || 0)),
                    updatedAt: now,
                  },
                });
            }
          }
        }
      }

      if (body.submitForApproval) {
        const apprId = `APR-PRJ-${Date.now().toString(36).toUpperCase()}`;
        await tx
          .insert(approvals)
          .values({
            id: apprId,
            projectId,
            approvalCode: apprId,
            approvalType: 'WORK_ORDER',
            title: `Project Charter Approval: ${project.name}`,
            department: String(project.department || 'Executive & PMO'),
            authority: 'Executive PMO Board',
            requester: actor.full_name || actor.username,
            amountInr: Number(project.baselineBudget || 0),
            stage: 'Pre-Construction',
            status: 'Pending Approval',
            remarks: `Initiated via Project Creation Wizard (${projectCode})`,
            submittedDate: now.slice(0, 10),
            createdAt: now,
            updatedAt: now,
          })
          .onConflictDoNothing();
      }
    });

    if (body.bundle) {
      await syncProjectBimBundleToPg(projectId, body.bundle, actor.full_name || actor.username);
    }

    await recordUserActivity({
      userId: actor.id,
      username: actor.username,
      userName: actor.full_name,
      employeeId: actor.emp_code,
      moduleKey: 'pmo',
      moduleName: 'Project Management & 3D BIM',
      actionType: req.method === 'PUT' ? 'UPDATE' : 'CREATE',
      description: `${req.method === 'PUT' ? 'Updated' : 'Created'} project "${project.name}" (${projectCode})`,
      projectId,
      projectName: String(project.name),
      recordId: projectId,
      ipAddress: ip,
    });

    await recordAuditLog({
      actorUserId: actor.id,
      actorUsername: actor.username,
      action: req.method === 'PUT' ? 'UPDATE_PROJECT' : 'CREATE_PROJECT',
      module: 'Project Management',
      recordId: projectId,
      updatedValue: { code: projectCode, name: project.name, status: project.status },
      result: 'Success',
      ipAddress: ip,
    });

    return res.json({
      ok: true,
      projectId,
      project: savedRow ? toSnakeRow(savedRow) : null,
    });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed saving project.' });
  }
};

export const deleteProject: express.RequestHandler = async (req, res) => {
  try {
    await ensureDatabaseReady();
    const actor = req.auth!.user;
    const projectId = String(req.params.id || '');
    const rows = await db
      .select({
        id: projects.id,
        name: projects.name,
        isCustom: projects.isCustom,
      })
      .from(projects)
      .where(eq(projects.id, projectId))
      .limit(1);

    const row = rows[0];
    if (!row) {
      return res.status(404).json({ error: 'Project not found.' });
    }
    if (!row.isCustom) {
      return res.status(400).json({ error: 'Core illustrative/seed projects cannot be deleted.' });
    }

    await db.transaction(async (tx) => {
      await tx.delete(projectBuildings).where(eq(projectBuildings.projectId, projectId));
      await tx.delete(tasks).where(eq(tasks.projectId, projectId));
      await tx.delete(projectDocuments).where(eq(projectDocuments.projectId, projectId));
      await tx.delete(projects).where(eq(projects.id, projectId));
    });

    await recordAuditLog({
      actorUserId: actor.id,
      actorUsername: actor.username,
      action: 'DELETE_PROJECT',
      module: 'Project Management',
      recordId: projectId,
      previousValue: { name: row.name },
      result: 'Success',
      ipAddress: getClientIp(req),
    });
    return res.json({ ok: true, projectId });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed deleting project.' });
  }
};

export const listProjectDocuments: express.RequestHandler = async (req, res) => {
  try {
    await ensureDatabaseReady();
    const projectId = String(req.params.id || '');
    const docs = await db
      .select()
      .from(projectDocuments)
      .where(eq(projectDocuments.projectId, projectId))
      .orderBy(desc(projectDocuments.createdAt));
    return res.json({ ok: true, documents: rowsToSnake(docs) });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed loading documents.' });
  }
};

export const uploadProjectDocuments: express.RequestHandler = async (req, res) => {
  try {
    await ensureDatabaseReady();
    const actor = req.auth!.user;
    const ip = getClientIp(req);
    const projectId = String(req.params.id || '');
    const files = (req.files as Express.Multer.File[] | undefined) || (req.file ? [req.file] : []);
    if (!files.length) {
      return res.status(400).json({ error: 'Please select at least one file to upload.' });
    }

    const projCheck = await db.select({ id: projects.id }).from(projects).where(eq(projects.id, projectId)).limit(1);
    if (!projCheck[0]) {
      return res.status(404).json({ error: 'Target project not found.' });
    }

    const category = String(req.body?.category || 'Architectural Drawing');
    const revision = String(req.body?.revision || 'Rev 01');
    const notes = String(req.body?.notes || '');
    const now = new Date().toISOString();

    const inserted: Array<Record<string, any>> = [];
    for (const file of files) {
      const ext = path.extname(file.originalname).toLowerCase();
      if (!ALLOWED_PROJECT_DOC_EXTS.has(ext)) {
        return res.status(400).json({ error: `Unsupported file type: ${ext}` });
      }
      const docId = `PDOC-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      const docCode = `${projectId.slice(-6)}-${Math.floor(100 + Math.random() * 899)}`;
      const title = String(req.body?.title || file.originalname.replace(/\.[^.]+$/, ''));

      const [saved] = await db
        .insert(projectDocuments)
        .values({
          id: docId,
          projectId,
          docCode,
          title,
          category,
          fileName: path.basename(file.originalname),
          storedPath: file.path,
          mimeType: file.mimetype || 'application/octet-stream',
          fileSizeBytes: file.size,
          revision,
          uploadedBy: actor.full_name || actor.username,
          uploadedByUserId: actor.id,
          notes,
          approvalStatus: 'Pending Review',
          createdAt: now,
          updatedAt: now,
        })
        .returning();

      if (saved) inserted.push(toSnakeRow(saved));
    }

    await recordUserActivity({
      userId: actor.id,
      username: actor.username,
      userName: actor.full_name,
      employeeId: actor.emp_code,
      moduleKey: 'engineering',
      moduleName: 'Project Documents',
      actionType: 'UPLOAD',
      description: `Uploaded ${inserted.length} project document(s) to ${projectId}`,
      projectId,
      recordId: inserted[0]?.id || projectId,
      ipAddress: ip,
    });

    return res.json({ ok: true, documents: inserted });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed uploading documents.' });
  }
};

export const downloadProjectDocument: express.RequestHandler = async (req, res) => {
  try {
    await ensureDatabaseReady();
    const projectId = String(req.params.id || '');
    const docId = String(req.params.docId || '');
    const rows = await db
      .select()
      .from(projectDocuments)
      .where(and(eq(projectDocuments.id, docId), eq(projectDocuments.projectId, projectId)))
      .limit(1);

    const doc = rows[0];
    if (!doc) {
      return res.status(404).json({ error: 'Document not found.' });
    }
    if (!doc.storedPath) {
      const summary = [
        `SAM'S Construction ERP — Document Descriptor`,
        `Document ID: ${docId}`,
        `Title: ${doc.title}`,
        `File Reference: ${doc.fileName}`,
        `Note: Reference descriptor. Upload a live CAD/PDF/IFC file to store and download the binary artifact.`,
      ].join('\n');
      res.setHeader('Content-Disposition', `attachment; filename="${path.basename(doc.fileName)}.txt"`);
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      return res.send(summary);
    }

    const resolved = path.resolve(doc.storedPath);
    if (!resolved.startsWith(PROJECT_UPLOADS_ROOT + path.sep)) {
      return res.status(403).json({ error: 'Invalid file location.' });
    }
    await fsp.access(resolved);
    return res.download(resolved, path.basename(doc.fileName));
  } catch (err: unknown) {
    return res.status(404).json({ error: err instanceof Error ? err.message : 'File unavailable.' });
  }
};

export const deleteProjectDocument: express.RequestHandler = async (req, res) => {
  try {
    await ensureDatabaseReady();
    const projectId = String(req.params.id || '');
    const docId = String(req.params.docId || '');
    const rows = await db
      .select({ storedPath: projectDocuments.storedPath })
      .from(projectDocuments)
      .where(and(eq(projectDocuments.id, docId), eq(projectDocuments.projectId, projectId)))
      .limit(1);
    const doc = rows[0];
    if (!doc) {
      return res.status(404).json({ error: 'Document not found.' });
    }
    if (doc.storedPath) {
      const resolved = path.resolve(doc.storedPath);
      if (resolved.startsWith(PROJECT_UPLOADS_ROOT + path.sep)) {
        await fsp.unlink(resolved).catch(() => {});
      }
    }
    await db
      .delete(projectDocuments)
      .where(and(eq(projectDocuments.id, docId), eq(projectDocuments.projectId, projectId)));
    return res.json({ ok: true, docId });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed deleting document.' });
  }
};

export const listProjectTasks: express.RequestHandler = async (req, res) => {
  try {
    await ensureDatabaseReady();
    const projectId = String(req.params.id || '');
    const taskRows =
      projectId === 'ALL'
        ? await db.select().from(tasks).orderBy(asc(tasks.dueDate), desc(tasks.updatedAt))
        : await db
            .select()
            .from(tasks)
            .where(eq(tasks.projectId, projectId))
            .orderBy(asc(tasks.dueDate), desc(tasks.updatedAt));
    return res.json({ ok: true, tasks: rowsToSnake(taskRows) });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed loading tasks.' });
  }
};

export const createProjectTask: express.RequestHandler = async (req, res) => {
  try {
    await ensureDatabaseReady();
    const actor = req.auth!.user;
    const projectId = String(req.params.id || '');
    const body = req.body as Record<string, any>;
    if (!body.title) {
      return res.status(400).json({ error: 'Task title is required.' });
    }
    const projCheck = await db.select({ id: projects.id }).from(projects).where(eq(projects.id, projectId)).limit(1);
    if (!projCheck[0]) {
      return res.status(404).json({ error: 'Project not found.' });
    }

    const now = new Date().toISOString();
    const id = String(body.id || `TSK-${crypto.randomBytes(4).toString('hex').toUpperCase()}`);
    const taskCode = String(body.taskCode || `TSK-${Math.floor(1000 + Math.random() * 8999)}`);
    const status = ['Pending', 'In Progress', 'Review', 'Completed', 'Blocked'].includes(String(body.status))
      ? String(body.status)
      : 'Pending';
    const priority = ['Low', 'Medium', 'High', 'Critical'].includes(String(body.priority))
      ? String(body.priority)
      : 'Medium';
    const completionPct = status === 'Completed' ? 100 : Math.round(Number(body.completionPct || 0));
    const assignee = String(body.assignedEmployee || actor.full_name || '');

    const saved = await db.transaction(async (tx) => {
      const [inserted] = await tx
        .insert(tasks)
        .values({
          id,
          taskCode,
          projectId,
          buildingId: String(body.buildingId || ''),
          floorId: String(body.floorId || ''),
          elementId: String(body.elementId || ''),
          elementLabel: String(body.elementLabel || ''),
          title: String(body.title),
          description: String(body.description || ''),
          department: String(body.department || 'Site Operations'),
          assignedEmployee: assignee,
          priority,
          startDate: String(body.startDate || now.slice(0, 10)),
          dueDate: String(body.dueDate || now.slice(0, 10)),
          status,
          estimatedCost: Number(body.estimatedCost || 0),
          actualCost: Number(body.actualCost || 0),
          dependenciesJson: JSON.stringify(body.dependencies || []),
          attachmentsJson: JSON.stringify(body.attachments || []),
          commentsJson: JSON.stringify(body.comments || []),
          completionPct,
          createdAt: now,
          updatedAt: now,
        })
        .returning();

      if (assignee) {
        await tx.insert(taskAssignments).values({
          id: `TA-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
          projectId,
          taskId: id,
          assigneeName: assignee,
          roleInTask: 'Owner',
          assignedHours: 8,
          status: 'Assigned',
          assignedAt: now,
        });
      }

      return inserted;
    });

    await recordUserActivity({
      userId: actor.id,
      username: actor.username,
      userName: actor.full_name,
      employeeId: actor.emp_code,
      moduleKey: 'pmo',
      moduleName: 'Task & Scheduling',
      actionType: 'CREATE',
      description: `Created construction task "${body.title}" (${taskCode})`,
      projectId,
      recordId: id,
      ipAddress: getClientIp(req),
    });

    return res.json({ ok: true, task: saved ? toSnakeRow(saved) : null });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed creating task.' });
  }
};

export const updateProjectTask: express.RequestHandler = async (req, res) => {
  try {
    await ensureDatabaseReady();
    const projectId = String(req.params.id || '');
    const taskId = String(req.params.taskId || '');
    const existingRows = await db
      .select()
      .from(tasks)
      .where(and(eq(tasks.id, taskId), eq(tasks.projectId, projectId)))
      .limit(1);

    const existing = existingRows[0];
    if (!existing) {
      return res.status(404).json({ error: 'Task not found.' });
    }
    const body = req.body as Record<string, any>;
    const now = new Date().toISOString();
    const status =
      body.status && ['Pending', 'In Progress', 'Review', 'Completed', 'Blocked'].includes(String(body.status))
        ? String(body.status)
        : existing.status;
    const priority =
      body.priority && ['Low', 'Medium', 'High', 'Critical'].includes(String(body.priority))
        ? String(body.priority)
        : existing.priority;
    const completionPct =
      status === 'Completed'
        ? 100
        : body.completionPct !== undefined
          ? Math.round(Number(body.completionPct))
          : existing.completionPct;

    const [updated] = await db
      .update(tasks)
      .set({
        buildingId: body.buildingId !== undefined ? String(body.buildingId) : existing.buildingId,
        floorId: body.floorId !== undefined ? String(body.floorId) : existing.floorId,
        elementId: body.elementId !== undefined ? String(body.elementId) : existing.elementId,
        elementLabel: body.elementLabel !== undefined ? String(body.elementLabel) : existing.elementLabel,
        title: body.title !== undefined ? String(body.title) : existing.title,
        description: body.description !== undefined ? String(body.description) : existing.description,
        department: body.department !== undefined ? String(body.department) : existing.department,
        assignedEmployee: body.assignedEmployee !== undefined ? String(body.assignedEmployee) : existing.assignedEmployee,
        priority,
        startDate: body.startDate !== undefined ? String(body.startDate) : existing.startDate,
        dueDate: body.dueDate !== undefined ? String(body.dueDate) : existing.dueDate,
        status,
        estimatedCost: body.estimatedCost !== undefined ? Number(body.estimatedCost) : existing.estimatedCost,
        actualCost: body.actualCost !== undefined ? Number(body.actualCost) : existing.actualCost,
        dependenciesJson: body.dependencies !== undefined ? JSON.stringify(body.dependencies) : existing.dependenciesJson,
        attachmentsJson: body.attachments !== undefined ? JSON.stringify(body.attachments) : existing.attachmentsJson,
        commentsJson: body.comments !== undefined ? JSON.stringify(body.comments) : existing.commentsJson,
        completionPct,
        updatedAt: now,
      })
      .where(and(eq(tasks.id, taskId), eq(tasks.projectId, projectId)))
      .returning();

    return res.json({ ok: true, task: updated ? toSnakeRow(updated) : null });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed updating task.' });
  }
};

export const deleteProjectTask: express.RequestHandler = async (req, res) => {
  try {
    await ensureDatabaseReady();
    const projectId = String(req.params.id || '');
    const taskId = String(req.params.taskId || '');
    await db
      .delete(tasks)
      .where(and(eq(tasks.id, taskId), eq(tasks.projectId, projectId)));
    return res.json({ ok: true, taskId });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed deleting task.' });
  }
};

export const createSiteDprWithBimSync: express.RequestHandler = async (req, res) => {
  try {
    await ensureDatabaseReady();
    const actor = req.auth!.user;
    const projectId = String(req.params.id || '');
    const b = req.body as Record<string, any>;
    if (!b.activitySummary) {
      return res.status(400).json({ error: 'DPR activitySummary is required.' });
    }
    const projCheck = await db.select({ id: projects.id }).from(projects).where(eq(projects.id, projectId)).limit(1);
    if (!projCheck[0]) {
      return res.status(404).json({ error: 'Project not found.' });
    }

    const now = new Date().toISOString();
    const id = String(b.id || `DPR-${crypto.randomBytes(4).toString('hex').toUpperCase()}`);
    const dprCode = String(b.dprCode || `DPR-${Date.now().toString().slice(-6)}`);

    await db.transaction(async (tx) => {
      await tx.insert(dailyProgressReports).values({
        id,
        projectId,
        dprCode,
        dprDate: String(b.dprDate || now.slice(0, 10)),
        shift: String(b.shift || 'Day Shift (08:00-20:00)'),
        weather: String(b.weather || 'Clear'),
        masons: Math.round(Number(b.masons || 0)),
        barBenders: Math.round(Number(b.barBenders || 0)),
        carpenters: Math.round(Number(b.carpenters || 0)),
        helpers: Math.round(Number(b.helpers || 0)),
        mepTechs: Math.round(Number(b.mepTechs || 0)),
        activitySummary: String(b.activitySummary),
        achievedQty: String(b.achievedQty || ''),
        delayNote: String(b.delayNote || ''),
        buildingId: String(b.buildingId || ''),
        buildingName: String(b.buildingName || ''),
        floorId: String(b.floorId || ''),
        floorName: String(b.floorName || ''),
        createdAt: now,
        updatedAt: now,
      });

      if (b.buildingId && Number.isFinite(Number(b.newBuildingProgressPct))) {
        await tx
          .update(projectBuildings)
          .set({
            progressPct: Math.max(0, Math.min(100, Math.round(Number(b.newBuildingProgressPct)))),
            updatedAt: now,
          })
          .where(and(eq(projectBuildings.id, String(b.buildingId)), eq(projectBuildings.projectId, projectId)));
      }
    });

    await recordUserActivity({
      userId: actor.id,
      username: actor.username,
      userName: actor.full_name,
      employeeId: actor.emp_code,
      moduleKey: 'site_operations',
      moduleName: 'Site Operations',
      actionType: 'CREATE',
      description: `Submitted Site DPR ${dprCode} (${b.buildingName || 'Site'} ${b.floorName || ''})`,
      projectId,
      recordId: id,
      ipAddress: getClientIp(req),
    });

    return res.json({ ok: true, id, dprCode });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed saving DPR.' });
  }
};

export const createSiteMaterialRequest: express.RequestHandler = async (req, res) => {
  try {
    await ensureDatabaseReady();
    const actor = req.auth!.user;
    const projectId = String(req.params.id || '');
    const b = req.body as Record<string, any>;
    if (!b.materialName || !b.qty) {
      return res.status(400).json({ error: 'materialName and qty are required.' });
    }
    const projCheck = await db.select({ id: projects.id }).from(projects).where(eq(projects.id, projectId)).limit(1);
    if (!projCheck[0]) {
      return res.status(404).json({ error: 'Project not found.' });
    }

    const now = new Date().toISOString();
    const mrId = String(b.id || `MR-${crypto.randomBytes(4).toString('hex').toUpperCase()}`);
    const mrNumber = String(b.mrNumber || `MR-${Date.now().toString().slice(-6)}`);
    const buildingName = String(b.buildingName || '');
    const floorName = String(b.floorName || '');
    const apprId = `APR-${mrNumber}`;
    const requesterName = String(b.requestedBy || actor.full_name || actor.username);

    await db.transaction(async (tx) => {
      await tx.insert(procurementRequests).values({
        id: mrId,
        projectId,
        mrNumber,
        materialName: String(b.materialName),
        spec: String(b.spec || ''),
        wbsCode: String(b.boqCode || b.wbsCode || 'GEN-SITE'),
        targetSite: [buildingName, floorName].filter(Boolean).join(' · ') || String(b.wbsZone || b.targetSite || 'Site'),
        qty: Number(b.qty),
        unit: String(b.unit || 'Units'),
        requiredBy: String(b.requiredDate || b.requiredBy || now.slice(0, 10)),
        requestedBy: requesterName,
        priority: String(b.priority || 'High'),
        status: 'Pending Approval',
        buildingId: String(b.buildingId || ''),
        buildingName,
        floorId: String(b.floorId || ''),
        floorName,
        createdAt: now,
        updatedAt: now,
      });

      await tx
        .insert(approvals)
        .values({
          id: apprId,
          projectId,
          approvalCode: apprId,
          approvalType: 'MATERIAL_REQUEST',
          title: `Site Material Request: ${b.materialName} (${b.qty} ${b.unit || 'Units'})`,
          department: 'Procurement & Site',
          authority: 'Head of Procurement',
          requester: requesterName,
          amountInr: Number(b.estimatedAmountINR || 0),
          stage: 'Construction',
          status: 'Pending Approval',
          remarks: `Requested for ${[buildingName, floorName].filter(Boolean).join(' / ') || 'Site Zone'}`,
          submittedDate: now.slice(0, 10),
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoNothing();
    });

    await recordUserActivity({
      userId: actor.id,
      username: actor.username,
      userName: actor.full_name,
      employeeId: actor.emp_code,
      moduleKey: 'site_operations',
      moduleName: 'Site Operations → Procurement & Approval',
      actionType: 'CREATE',
      description: `Raised Site Material Request ${mrNumber} (${b.materialName})`,
      projectId,
      recordId: mrId,
      ipAddress: getClientIp(req),
    });

    return res.json({ ok: true, mrId, mrNumber, approvalCode: apprId });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed raising material request.' });
  }
};
