import crypto from 'crypto';
import fs from 'fs';
import fsp from 'fs/promises';
import path from 'path';
import express from 'express';
import multer from 'multer';
import { and, asc, desc, eq } from 'drizzle-orm';
import { db, ensureDatabaseReady, rowsToSnake, sanitizeFk, toSnakeRow } from '../config/database.ts';
import { DATA_DIR } from '../config/env.ts';
import {
  approvalComments,
  approvalHistory,
  approvals,
  approvalWorkflows,
  bimBuildings,
  bimComponents,
  bimFloors,
  bimModels,
  bimProgressSnapshots,
  buildingFloors,
  clients,
  communications,
  componentProgress,
  contracts,
  dailyProgressReports,
  departments,
  financialTransactions,
  hseRecords,
  invoices,
  leads,
  materialConsumption,
  materials,
  modelVersions,
  payments,
  procurementRequests,
  projectBudgets,
  projectBuildings,
  projectClients,
  projectCosts,
  projectDocuments,
  projectEmployees,
  projectMilestones,
  projectProgressHistory,
  projectSchedules,
  projects,
  projectTypes,
  purchaseOrders,
  qualityInspections,
  quotations,
  siteEmployees,
  siteEquipment,
  siteExpenses,
  sitePhotographs,
  taskAssignments,
  taskComments,
  taskDependencies,
  tasks,
  uploadedDrawings,
  vendors,
} from '../../../src/db/schema.ts';
import { requireAuth, requireModulePermission } from '../middleware/authMiddleware.ts';
import { recordAuditLog, recordUserActivity } from '../utils/activityLogger.ts';
import { getClientIp } from '../utils/crypto.ts';
import { getDashboardSyncSummary } from '../services/dashboardSyncService.ts';

export const erpRouter = express.Router();

const PHOTOS_UPLOADS_ROOT = path.resolve(DATA_DIR, 'uploads', 'photos');
fs.mkdirSync(PHOTOS_UPLOADS_ROOT, { recursive: true });

const ALLOWED_PHOTO_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

const photoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024, files: 5 },
});

function genId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
}

function paginateSlice<T extends Record<string, any>>(
  rows: T[],
  req: express.Request,
  searchFields: string[]
) {
  const search = String(req.query.search || '').trim().toLowerCase();
  const statusFilter = String(req.query.status || '').trim();
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(500, Math.max(1, Number(req.query.limit || 200)));

  let filtered = rows;
  if (statusFilter && statusFilter !== 'ALL') {
    filtered = filtered.filter((r) => String(r.status || r.approvalStatus || '').toLowerCase() === statusFilter.toLowerCase());
  }
  if (search) {
    filtered = filtered.filter((r) =>
      searchFields.some((f) => String(r[f] ?? '').toLowerCase().includes(search))
    );
  }

  const total = filtered.length;
  const start = (page - 1) * limit;
  const items = filtered.slice(start, start + limit);
  return {
    items: rowsToSnake(items),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

// ============================================================================
// 1. UNIFIED CENTRALIZED PROJECT DETAILS HUB (ONE PROJECT ID ACROSS ALL MODULES)
// ============================================================================

erpRouter.get('/project-details/:projectId', requireAuth, async (req, res) => {
  try {
    await ensureDatabaseReady();
    const projectId = String(req.params.projectId || '').trim();
    const projRows = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1);
    const project = projRows[0];
    if (!project) {
      return res.status(404).json({ error: `Project "${projectId}" not found.` });
    }

    const [
      bldgs,
      fls,
      projEmps,
      projClis,
      docs,
      budgets,
      milestones,
      progHist,
      dprs,
      expenses,
      siteEmps,
      equip,
      matCons,
      qaqc,
      hse,
      photos,
      mrs,
      pos,
      invs,
      pays,
      finTxns,
      costs,
      apprRows,
      crmClients,
      crmLeads,
      crmQuotes,
      crmContracts,
      crmComms,
      bModels,
      bBldgs,
      bFloors,
      bComps,
      bVersions,
      bDrawings,
      bSnaps,
      taskList,
      schedList,
      summary,
    ] = await Promise.all([
      db.select().from(projectBuildings).where(eq(projectBuildings.projectId, projectId)).orderBy(asc(projectBuildings.buildingCode)),
      db.select().from(buildingFloors).where(eq(buildingFloors.projectId, projectId)).orderBy(asc(buildingFloors.floorNumber)),
      db.select().from(projectEmployees).where(eq(projectEmployees.projectId, projectId)),
      db.select().from(projectClients).where(eq(projectClients.projectId, projectId)),
      db.select().from(projectDocuments).where(eq(projectDocuments.projectId, projectId)).orderBy(desc(projectDocuments.createdAt)),
      db.select().from(projectBudgets).where(eq(projectBudgets.projectId, projectId)).orderBy(asc(projectBudgets.budgetCode)),
      db.select().from(projectMilestones).where(eq(projectMilestones.projectId, projectId)).orderBy(asc(projectMilestones.baselineMonth)),
      db.select().from(projectProgressHistory).where(eq(projectProgressHistory.projectId, projectId)).orderBy(asc(projectProgressHistory.recordedDate)),
      db.select().from(dailyProgressReports).where(eq(dailyProgressReports.projectId, projectId)).orderBy(desc(dailyProgressReports.dprDate)),
      db.select().from(siteExpenses).where(eq(siteExpenses.projectId, projectId)).orderBy(desc(siteExpenses.expenseDate)),
      db.select().from(siteEmployees).where(eq(siteEmployees.projectId, projectId)),
      db.select().from(siteEquipment).where(eq(siteEquipment.projectId, projectId)),
      db.select().from(materialConsumption).where(eq(materialConsumption.projectId, projectId)).orderBy(desc(materialConsumption.logDate)),
      db.select().from(qualityInspections).where(eq(qualityInspections.projectId, projectId)).orderBy(desc(qualityInspections.inspectionDate)),
      db.select().from(hseRecords).where(eq(hseRecords.projectId, projectId)).orderBy(desc(hseRecords.recordDate)),
      db.select().from(sitePhotographs).where(eq(sitePhotographs.projectId, projectId)).orderBy(desc(sitePhotographs.capturedAt)),
      db.select().from(procurementRequests).where(eq(procurementRequests.projectId, projectId)).orderBy(desc(procurementRequests.createdAt)),
      db.select().from(purchaseOrders).where(eq(purchaseOrders.projectId, projectId)).orderBy(desc(purchaseOrders.createdAt)),
      db.select().from(invoices).where(eq(invoices.projectId, projectId)).orderBy(desc(invoices.periodEnd)),
      db.select().from(payments).where(eq(payments.projectId, projectId)).orderBy(desc(payments.paymentDate)),
      db.select().from(financialTransactions).where(eq(financialTransactions.projectId, projectId)).orderBy(desc(financialTransactions.txnDate)),
      db.select().from(projectCosts).where(eq(projectCosts.projectId, projectId)).orderBy(desc(projectCosts.recordedDate)),
      db.select().from(approvals).where(eq(approvals.projectId, projectId)).orderBy(desc(approvals.submittedDate)),
      db.select().from(clients).where(eq(clients.projectId, projectId)),
      db.select().from(leads).where(eq(leads.projectId, projectId)),
      db.select().from(quotations).where(eq(quotations.projectId, projectId)),
      db.select().from(contracts).where(eq(contracts.projectId, projectId)),
      db.select().from(communications).where(eq(communications.projectId, projectId)).orderBy(desc(communications.communicatedAt)),
      db.select().from(bimModels).where(eq(bimModels.projectId, projectId)),
      db.select().from(bimBuildings).where(eq(bimBuildings.projectId, projectId)),
      db.select().from(bimFloors).where(eq(bimFloors.projectId, projectId)).orderBy(asc(bimFloors.floorNumber)),
      db.select().from(bimComponents).where(eq(bimComponents.projectId, projectId)),
      db.select().from(modelVersions).where(eq(modelVersions.projectId, projectId)).orderBy(desc(modelVersions.versionNumber)),
      db.select().from(uploadedDrawings).where(eq(uploadedDrawings.projectId, projectId)).orderBy(desc(uploadedDrawings.createdAt)),
      db.select().from(bimProgressSnapshots).where(eq(bimProgressSnapshots.projectId, projectId)).orderBy(asc(bimProgressSnapshots.recordedAt)),
      db.select().from(tasks).where(eq(tasks.projectId, projectId)).orderBy(asc(tasks.dueDate)),
      db.select().from(projectSchedules).where(eq(projectSchedules.projectId, projectId)).orderBy(asc(projectSchedules.wbsCode)),
      getDashboardSyncSummary(projectId),
    ]);

    return res.json({
      ok: true,
      projectId,
      project: toSnakeRow(project),
      projectManagement: {
        buildings: rowsToSnake(bldgs),
        floors: rowsToSnake(fls),
        employees: rowsToSnake(projEmps),
        clients: rowsToSnake(projClis),
        documents: rowsToSnake(docs),
        budgets: rowsToSnake(budgets),
        milestones: rowsToSnake(milestones),
        progressHistory: rowsToSnake(progHist),
      },
      siteManagement: {
        dprs: rowsToSnake(dprs),
        expenses: rowsToSnake(expenses),
        siteEmployees: rowsToSnake(siteEmps),
        equipment: rowsToSnake(equip),
        materialConsumption: rowsToSnake(matCons),
        qualityInspections: rowsToSnake(qaqc),
        hseRecords: rowsToSnake(hse),
        photographs: rowsToSnake(photos),
      },
      officeManagement: {
        procurementRequests: rowsToSnake(mrs),
        purchaseOrders: rowsToSnake(pos),
        invoices: rowsToSnake(invs),
        payments: rowsToSnake(pays),
        financialTransactions: rowsToSnake(finTxns),
        projectCosts: rowsToSnake(costs),
      },
      approvals: rowsToSnake(apprRows),
      crm: {
        clients: rowsToSnake(crmClients),
        leads: rowsToSnake(crmLeads),
        quotations: rowsToSnake(crmQuotes),
        contracts: rowsToSnake(crmContracts),
        communications: rowsToSnake(crmComms),
      },
      bim: {
        models: rowsToSnake(bModels),
        buildings: rowsToSnake(bBldgs),
        floors: rowsToSnake(bFloors),
        components: rowsToSnake(bComps),
        versions: rowsToSnake(bVersions),
        drawings: rowsToSnake(bDrawings),
        snapshots: rowsToSnake(bSnaps),
      },
      scheduling: {
        tasks: rowsToSnake(taskList),
        schedules: rowsToSnake(schedList),
      },
      summary,
    });
  } catch (err: unknown) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed loading unified project details.',
    });
  }
});

// ============================================================================
// 2. PROJECT TYPES, DEPARTMENTS, BUILDINGS, FLOORS, BUDGETS & MILESTONES
// ============================================================================

erpRouter.get('/project-types', requireAuth, async (_req, res) => {
  await ensureDatabaseReady();
  const rows = await db.select().from(projectTypes).orderBy(asc(projectTypes.name));
  return res.json({ ok: true, items: rowsToSnake(rows) });
});

erpRouter.get('/departments', requireAuth, async (req, res) => {
  await ensureDatabaseReady();
  const rows = await db.select().from(departments).orderBy(asc(departments.name));
  return res.json({ ok: true, ...paginateSlice(rows, req, ['name', 'code', 'headName']) });
});

erpRouter.post('/departments', requireAuth, requireModulePermission('finance', 'create'), async (req, res) => {
  try {
    await ensureDatabaseReady();
    const { name, code, headName, description } = req.body as Record<string, string>;
    if (!name || !code) return res.status(400).json({ error: 'Department name and code are required.' });
    const now = new Date().toISOString();
    const id = genId('DEPT');
    const [created] = await db
      .insert(departments)
      .values({
        id,
        name: name.trim(),
        code: code.trim().toUpperCase(),
        headName: String(headName || ''),
        description: String(description || ''),
        createdAt: now,
      })
      .returning();
    return res.status(201).json({ ok: true, department: toSnakeRow(created) });
  } catch (err: unknown) {
    return res.status(400).json({ error: err instanceof Error ? err.message : 'Failed creating department.' });
  }
});

erpRouter.get('/budgets', requireAuth, async (req, res) => {
  await ensureDatabaseReady();
  const pid = typeof req.query.projectId === 'string' && req.query.projectId !== 'ALL' ? req.query.projectId.trim() : '';
  const rows = pid
    ? await db.select().from(projectBudgets).where(eq(projectBudgets.projectId, pid)).orderBy(asc(projectBudgets.budgetCode))
    : await db.select().from(projectBudgets).orderBy(desc(projectBudgets.updatedAt));
  return res.json({ ok: true, ...paginateSlice(rows, req, ['budgetCode', 'category', 'wbsCode', 'fiscalYear']) });
});

erpRouter.post('/budgets', requireAuth, requireModulePermission('finance', 'create'), async (req, res) => {
  try {
    await ensureDatabaseReady();
    const actor = req.auth!.user;
    const b = req.body as Record<string, any>;
    const projectId = String(b.projectId || '').trim();
    if (!projectId || !b.category) {
      return res.status(400).json({ error: 'projectId and category are required.' });
    }
    const projOk = await sanitizeFk(projects, projects.id, projectId);
    if (!projOk) return res.status(404).json({ error: 'Project not found.' });

    const now = new Date().toISOString();
    const id = String(b.id || genId('BDG'));
    const budgetCode = String(b.budgetCode || `BDG-${Date.now().toString().slice(-6)}`);
    const [saved] = await db
      .insert(projectBudgets)
      .values({
        id,
        projectId,
        budgetCode,
        fiscalYear: String(b.fiscalYear || 'FY 2026-27'),
        category: String(b.category),
        wbsCode: String(b.wbsCode || ''),
        approvedAmount: Number(b.approvedAmount || 0),
        revisedAmount: Number(b.revisedAmount || b.approvedAmount || 0),
        committedAmount: Number(b.committedAmount || 0),
        spentAmount: Number(b.spentAmount || 0),
        currency: String(b.currency || 'INR'),
        status: String(b.status || 'Active'),
        notes: String(b.notes || ''),
        approvedBy: String(b.approvedBy || actor.full_name || ''),
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [projectBudgets.projectId, projectBudgets.budgetCode],
        set: {
          category: String(b.category),
          approvedAmount: Number(b.approvedAmount || 0),
          revisedAmount: Number(b.revisedAmount || b.approvedAmount || 0),
          committedAmount: Number(b.committedAmount || 0),
          spentAmount: Number(b.spentAmount || 0),
          notes: String(b.notes || ''),
          updatedAt: now,
        },
      })
      .returning();

    await recordAuditLog({
      actorUserId: actor.id,
      actorUsername: actor.username,
      action: 'SAVE_PROJECT_BUDGET',
      module: 'Project Management',
      recordId: saved.id,
      updatedValue: { projectId, budgetCode, approvedAmount: saved.approvedAmount },
      ipAddress: getClientIp(req),
    });

    return res.status(201).json({ ok: true, budget: toSnakeRow(saved) });
  } catch (err: unknown) {
    return res.status(400).json({ error: err instanceof Error ? err.message : 'Failed saving budget.' });
  }
});

erpRouter.get('/buildings', requireAuth, async (req, res) => {
  await ensureDatabaseReady();
  const pid = typeof req.query.projectId === 'string' && req.query.projectId !== 'ALL' ? req.query.projectId.trim() : '';
  const rows = pid
    ? await db.select().from(projectBuildings).where(eq(projectBuildings.projectId, pid)).orderBy(asc(projectBuildings.buildingCode))
    : await db.select().from(projectBuildings).orderBy(asc(projectBuildings.buildingCode));
  return res.json({ ok: true, buildings: rowsToSnake(rows) });
});

erpRouter.post('/buildings', requireAuth, requireModulePermission('engineering', 'create'), async (req, res) => {
  try {
    await ensureDatabaseReady();
    const b = req.body as Record<string, any>;
    const projectId = String(b.projectId || '').trim();
    if (!projectId || !b.name) {
      return res.status(400).json({ error: 'projectId and building name are required.' });
    }
    const projOk = await sanitizeFk(projects, projects.id, projectId);
    if (!projOk) return res.status(404).json({ error: 'Project not found.' });

    const now = new Date().toISOString();
    const id = String(b.id || genId('BLD'));
    const buildingCode = String(b.buildingCode || `BLD-${Math.floor(10 + Math.random() * 89)}`);
    const floorsCount = Math.max(1, Math.round(Number(b.floors || 6)));

    const saved = await db.transaction(async (tx) => {
      const [bld] = await tx
        .insert(projectBuildings)
        .values({
          id,
          projectId,
          buildingCode,
          name: String(b.name),
          buildingType: String(b.buildingType || 'Residential Tower'),
          floors: floorsCount,
          basements: Math.round(Number(b.basements || 1)),
          apartmentsPerFloor: Math.round(Number(b.apartmentsPerFloor || 4)),
          positionX: Number(b.positionX || 0),
          positionZ: Number(b.positionZ || 0),
          widthM: Number(b.widthM || 24),
          depthM: Number(b.depthM || 16),
          floorHeightM: Number(b.floorHeightM || 3.2),
          progressPct: Math.round(Number(b.progressPct || 0)),
          status: String(b.status || 'In Progress'),
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: [projectBuildings.projectId, projectBuildings.buildingCode],
          set: {
            name: String(b.name),
            floors: floorsCount,
            progressPct: Math.round(Number(b.progressPct || 0)),
            status: String(b.status || 'In Progress'),
            updatedAt: now,
          },
        })
        .returning();

      // Auto-create floors if none exist for building
      const existingFl = await tx.select({ id: buildingFloors.id }).from(buildingFloors).where(eq(buildingFloors.buildingId, bld.id)).limit(1);
      if (!existingFl[0]) {
        const floorRows = [];
        for (let f = 1; f <= Math.min(60, floorsCount); f++) {
          floorRows.push({
            id: `${bld.id}-F${f}`,
            projectId,
            buildingId: bld.id,
            floorCode: `FL-${String(f).padStart(2, '0')}`,
            floorNumber: f,
            label: `Floor ${f}`,
            elevationM: Number((f * Number(b.floorHeightM || 3.2)).toFixed(2)),
            areaSqm: Number(b.widthM || 24) * Number(b.depthM || 16),
            slabStatus: 'Planned',
            progressPct: 0,
            createdAt: now,
            updatedAt: now,
          });
        }
        if (floorRows.length > 0) await tx.insert(buildingFloors).values(floorRows);
      }
      return bld;
    });

    return res.status(201).json({ ok: true, building: toSnakeRow(saved) });
  } catch (err: unknown) {
    return res.status(400).json({ error: err instanceof Error ? err.message : 'Failed saving building.' });
  }
});

erpRouter.get('/floors', requireAuth, async (req, res) => {
  await ensureDatabaseReady();
  const pid = typeof req.query.projectId === 'string' && req.query.projectId !== 'ALL' ? req.query.projectId.trim() : '';
  const bid = typeof req.query.buildingId === 'string' ? req.query.buildingId.trim() : '';
  const conds = [];
  if (pid) conds.push(eq(buildingFloors.projectId, pid));
  if (bid) conds.push(eq(buildingFloors.buildingId, bid));
  const rows =
    conds.length > 0
      ? await db.select().from(buildingFloors).where(and(...conds)).orderBy(asc(buildingFloors.floorNumber))
      : await db.select().from(buildingFloors).orderBy(asc(buildingFloors.floorNumber));
  return res.json({ ok: true, floors: rowsToSnake(rows) });
});

erpRouter.get('/milestones', requireAuth, async (req, res) => {
  await ensureDatabaseReady();
  const pid = typeof req.query.projectId === 'string' && req.query.projectId !== 'ALL' ? req.query.projectId.trim() : '';
  const rows = pid
    ? await db.select().from(projectMilestones).where(eq(projectMilestones.projectId, pid)).orderBy(asc(projectMilestones.baselineMonth))
    : await db.select().from(projectMilestones).orderBy(asc(projectMilestones.baselineMonth));
  return res.json({ ok: true, ...paginateSlice(rows, req, ['code', 'title', 'status']) });
});

erpRouter.post('/milestones', requireAuth, requireModulePermission('pmo', 'create'), async (req, res) => {
  try {
    await ensureDatabaseReady();
    const b = req.body as Record<string, any>;
    const projectId = String(b.projectId || '').trim();
    if (!projectId || !b.title || !b.code) {
      return res.status(400).json({ error: 'projectId, code, and title are required.' });
    }
    const projOk = await sanitizeFk(projects, projects.id, projectId);
    if (!projOk) return res.status(404).json({ error: 'Project not found.' });
    const now = new Date().toISOString();
    const [saved] = await db
      .insert(projectMilestones)
      .values({
        id: String(b.id || genId('MS')),
        projectId,
        code: String(b.code),
        title: String(b.title),
        baselineMonth: Number(b.baselineMonth || 1),
        forecastMonth: Number(b.forecastMonth || b.baselineMonth || 1),
        status: String(b.status || 'On-Track'),
        contractPenaltyNote: String(b.contractPenaltyNote || ''),
        phaseId: String(b.phaseId || ''),
        targetDate: String(b.targetDate || ''),
        forecastDate: String(b.forecastDate || ''),
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [projectMilestones.projectId, projectMilestones.code],
        set: {
          title: String(b.title),
          baselineMonth: Number(b.baselineMonth || 1),
          forecastMonth: Number(b.forecastMonth || 1),
          status: String(b.status || 'On-Track'),
          updatedAt: now,
        },
      })
      .returning();
    return res.status(201).json({ ok: true, milestone: toSnakeRow(saved) });
  } catch (err: unknown) {
    return res.status(400).json({ error: err instanceof Error ? err.message : 'Failed saving milestone.' });
  }
});

erpRouter.patch('/milestones/:id', requireAuth, requireModulePermission('pmo', 'edit'), async (req, res) => {
  try {
    await ensureDatabaseReady();
    const id = String(req.params.id || '').trim();
    const b = req.body as Record<string, any>;
    const existing = await db.select().from(projectMilestones).where(eq(projectMilestones.id, id)).limit(1);
    if (!existing[0]) return res.status(404).json({ error: 'Milestone not found.' });
    const now = new Date().toISOString();
    const [saved] = await db
      .update(projectMilestones)
      .set({
        ...(b.title !== undefined ? { title: String(b.title) } : {}),
        ...(b.baselineMonth !== undefined ? { baselineMonth: Number(b.baselineMonth) } : {}),
        ...(b.forecastMonth !== undefined ? { forecastMonth: Number(b.forecastMonth) } : {}),
        ...(b.status !== undefined ? { status: String(b.status) } : {}),
        ...(b.contractPenaltyNote !== undefined ? { contractPenaltyNote: String(b.contractPenaltyNote) } : {}),
        updatedAt: now,
      })
      .where(eq(projectMilestones.id, id))
      .returning();
    return res.json({ ok: true, milestone: toSnakeRow(saved) });
  } catch (err: unknown) {
    return res.status(400).json({ error: err instanceof Error ? err.message : 'Failed updating milestone.' });
  }
});

erpRouter.delete('/milestones/:id', requireAuth, requireModulePermission('pmo', 'delete'), async (req, res) => {
  try {
    await ensureDatabaseReady();
    const id = String(req.params.id || '').trim();
    const deleted = await db.delete(projectMilestones).where(eq(projectMilestones.id, id)).returning();
    if (!deleted[0]) return res.status(404).json({ error: 'Milestone not found.' });
    return res.json({ ok: true, id });
  } catch (err: unknown) {
    return res.status(400).json({ error: err instanceof Error ? err.message : 'Failed deleting milestone.' });
  }
});

// ============================================================================
// 3. SITE MANAGEMENT REST APIs (DPRs, Expenses, Workforce, Equipment, Materials, QAQC, HSE, Photos)
// ============================================================================

erpRouter.get('/dprs', requireAuth, async (req, res) => {
  await ensureDatabaseReady();
  const pid = typeof req.query.projectId === 'string' && req.query.projectId !== 'ALL' ? req.query.projectId.trim() : '';
  const rows = pid
    ? await db.select().from(dailyProgressReports).where(eq(dailyProgressReports.projectId, pid)).orderBy(desc(dailyProgressReports.dprDate))
    : await db.select().from(dailyProgressReports).orderBy(desc(dailyProgressReports.dprDate));
  return res.json({ ok: true, ...paginateSlice(rows, req, ['dprCode', 'activitySummary', 'buildingName', 'floorName']) });
});

erpRouter.get('/expenses', requireAuth, async (req, res) => {
  await ensureDatabaseReady();
  const pid = typeof req.query.projectId === 'string' && req.query.projectId !== 'ALL' ? req.query.projectId.trim() : '';
  const rows = pid
    ? await db.select().from(siteExpenses).where(eq(siteExpenses.projectId, pid)).orderBy(desc(siteExpenses.expenseDate))
    : await db.select().from(siteExpenses).orderBy(desc(siteExpenses.expenseDate));
  return res.json({ ok: true, ...paginateSlice(rows, req, ['expenseCode', 'category', 'vendorName', 'description']) });
});

erpRouter.post('/expenses', requireAuth, requireModulePermission('finance', 'create'), async (req, res) => {
  try {
    await ensureDatabaseReady();
    const actor = req.auth!.user;
    const b = req.body as Record<string, any>;
    if (!b.category || !b.description || Number(b.amount || 0) <= 0) {
      return res.status(400).json({ error: 'category, description, and positive amount are required.' });
    }
    const projectId = await sanitizeFk(projects, projects.id, b.projectId);
    const now = new Date().toISOString();
    const id = String(b.id || genId('EXP'));
    const expenseCode = String(b.expenseCode || `EXP-${Date.now().toString().slice(-6)}`);
    const apprId = `APR-${expenseCode}`;
    const scope = b.expenseScope === 'SITE' ? 'SITE' : 'COMPANY';

    const saved = await db.transaction(async (tx) => {
      const [exp] = await tx
        .insert(siteExpenses)
        .values({
          id,
          projectId,
          expenseCode,
          expenseScope: scope,
          category: String(b.category),
          vendorName: String(b.vendorName || ''),
          department: String(b.department || 'Finance & Accounts'),
          description: String(b.description),
          amount: Number(b.amount),
          gstAmount: Number(b.gstAmount || 0),
          expenseDate: String(b.expenseDate || now.slice(0, 10)),
          paidBy: String(b.paidBy || actor.full_name || actor.username),
          approvalStatus: 'Pending Approval',
          paymentStatus: 'Unpaid',
          createdAt: now,
          updatedAt: now,
        })
        .returning();

      await tx
        .insert(approvals)
        .values({
          id: apprId,
          projectId,
          approvalCode: apprId,
          approvalType: 'EXPENSE_CLAIM',
          title: `${scope === 'SITE' ? 'Site' : 'Company'} Expense: ${b.category} — ${b.description}`.slice(0, 140),
          department: String(b.department || 'Finance & Accounts'),
          authority: 'Finance Controller',
          requester: actor.full_name || actor.username,
          amountInr: Number(b.amount) + Number(b.gstAmount || 0),
          stage: 'Execution',
          status: 'Pending Approval',
          remarks: `Expense ref ${expenseCode}`,
          submittedDate: now.slice(0, 10),
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoNothing();

      return exp;
    });

    await recordUserActivity({
      userId: actor.id,
      username: actor.username,
      userName: actor.full_name,
      employeeId: actor.emp_code,
      moduleKey: 'finance',
      moduleName: scope === 'SITE' ? 'Site Expenses' : 'Company Expenses',
      actionType: 'CREATE',
      description: `Recorded expense ${expenseCode} (INR ${Number(b.amount)})`,
      projectId,
      recordId: saved.id,
      ipAddress: getClientIp(req),
    });

    return res.status(201).json({ ok: true, expense: toSnakeRow(saved), approvalCode: apprId });
  } catch (err: unknown) {
    return res.status(400).json({ error: err instanceof Error ? err.message : 'Failed recording expense.' });
  }
});

erpRouter.get('/qaqc', requireAuth, async (req, res) => {
  await ensureDatabaseReady();
  const pid = typeof req.query.projectId === 'string' && req.query.projectId !== 'ALL' ? req.query.projectId.trim() : '';
  const rows = pid
    ? await db.select().from(qualityInspections).where(eq(qualityInspections.projectId, pid)).orderBy(desc(qualityInspections.inspectionDate))
    : await db.select().from(qualityInspections).orderBy(desc(qualityInspections.inspectionDate));
  return res.json({ ok: true, ...paginateSlice(rows, req, ['refNo', 'recordType', 'titleOrMaterial', 'location']) });
});

erpRouter.post('/qaqc', requireAuth, requireModulePermission('site_operations', 'create'), async (req, res) => {
  try {
    await ensureDatabaseReady();
    const actor = req.auth!.user;
    const b = req.body as Record<string, any>;
    const projectId = String(b.projectId || '').trim();
    if (!projectId || !b.titleOrMaterial) {
      return res.status(400).json({ error: 'projectId and titleOrMaterial are required.' });
    }
    const projOk = await sanitizeFk(projects, projects.id, projectId);
    if (!projOk) return res.status(404).json({ error: 'Project not found.' });

    const now = new Date().toISOString();
    const id = String(b.id || genId('QAQC'));
    const refNo = String(b.refNo || `${String(b.recordType || 'WIR')}-${Date.now().toString().slice(-6)}`);
    const [saved] = await db
      .insert(qualityInspections)
      .values({
        id,
        projectId,
        recordType: String(b.recordType || 'WIR'),
        refNo,
        titleOrMaterial: String(b.titleOrMaterial),
        location: String(b.location || ''),
        inspectorOrSupplier: String(b.inspectorOrSupplier || actor.full_name || ''),
        inspectionDate: String(b.inspectionDate || now.slice(0, 10)),
        metricValue: String(b.metricValue || ''),
        severity: String(b.severity || 'Minor'),
        rootCause: String(b.rootCause || ''),
        status: String(b.status || 'Open'),
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    return res.status(201).json({ ok: true, record: toSnakeRow(saved) });
  } catch (err: unknown) {
    return res.status(400).json({ error: err instanceof Error ? err.message : 'Failed saving QA/QC record.' });
  }
});

erpRouter.patch('/qaqc/:id', requireAuth, requireModulePermission('site_operations', 'edit'), async (req, res) => {
  try {
    await ensureDatabaseReady();
    const id = String(req.params.id || '').trim();
    const b = req.body as Record<string, any>;
    const existing = await db.select().from(qualityInspections).where(eq(qualityInspections.id, id)).limit(1);
    if (!existing[0]) return res.status(404).json({ error: 'QA/QC record not found.' });
    const now = new Date().toISOString();
    const [saved] = await db
      .update(qualityInspections)
      .set({
        ...(b.status !== undefined ? { status: String(b.status) } : {}),
        ...(b.rootCause !== undefined ? { rootCause: String(b.rootCause) } : {}),
        ...(b.metricValue !== undefined ? { metricValue: String(b.metricValue) } : {}),
        updatedAt: now,
      })
      .where(eq(qualityInspections.id, id))
      .returning();
    return res.json({ ok: true, record: toSnakeRow(saved) });
  } catch (err: unknown) {
    return res.status(400).json({ error: err instanceof Error ? err.message : 'Failed updating QA/QC record.' });
  }
});

erpRouter.get('/hse', requireAuth, async (req, res) => {
  await ensureDatabaseReady();
  const pid = typeof req.query.projectId === 'string' && req.query.projectId !== 'ALL' ? req.query.projectId.trim() : '';
  const rows = pid
    ? await db.select().from(hseRecords).where(eq(hseRecords.projectId, pid)).orderBy(desc(hseRecords.recordDate))
    : await db.select().from(hseRecords).orderBy(desc(hseRecords.recordDate));
  return res.json({ ok: true, ...paginateSlice(rows, req, ['refNo', 'recordType', 'titleOrWorkType', 'zone']) });
});

erpRouter.post('/hse', requireAuth, requireModulePermission('site_operations', 'create'), async (req, res) => {
  try {
    await ensureDatabaseReady();
    const actor = req.auth!.user;
    const b = req.body as Record<string, any>;
    const projectId = String(b.projectId || '').trim();
    if (!projectId || !b.titleOrWorkType) {
      return res.status(400).json({ error: 'projectId and titleOrWorkType are required.' });
    }
    const projOk = await sanitizeFk(projects, projects.id, projectId);
    if (!projOk) return res.status(404).json({ error: 'Project not found.' });

    const now = new Date().toISOString();
    const id = String(b.id || genId('HSE'));
    const refNo = String(b.refNo || `${String(b.recordType || 'PTW')}-${Date.now().toString().slice(-6)}`);
    const [saved] = await db
      .insert(hseRecords)
      .values({
        id,
        projectId,
        recordType: String(b.recordType || 'PTW'),
        refNo,
        titleOrWorkType: String(b.titleOrWorkType),
        zone: String(b.zone || ''),
        officerOrConductor: String(b.officerOrConductor || actor.full_name || ''),
        recordDate: String(b.recordDate || now.slice(0, 10)),
        scoreOrCount: Number(b.scoreOrCount || 0),
        remarks: String(b.remarks || ''),
        status: String(b.status || 'Active'),
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    return res.status(201).json({ ok: true, record: toSnakeRow(saved) });
  } catch (err: unknown) {
    return res.status(400).json({ error: err instanceof Error ? err.message : 'Failed saving HSE record.' });
  }
});

erpRouter.patch('/hse/:id', requireAuth, requireModulePermission('site_operations', 'edit'), async (req, res) => {
  try {
    await ensureDatabaseReady();
    const id = String(req.params.id || '').trim();
    const b = req.body as Record<string, any>;
    const existing = await db.select().from(hseRecords).where(eq(hseRecords.id, id)).limit(1);
    if (!existing[0]) return res.status(404).json({ error: 'HSE record not found.' });
    const now = new Date().toISOString();
    const [saved] = await db
      .update(hseRecords)
      .set({
        ...(b.status !== undefined ? { status: String(b.status) } : {}),
        ...(b.remarks !== undefined ? { remarks: String(b.remarks) } : {}),
        updatedAt: now,
      })
      .where(eq(hseRecords.id, id))
      .returning();
    return res.json({ ok: true, record: toSnakeRow(saved) });
  } catch (err: unknown) {
    return res.status(400).json({ error: err instanceof Error ? err.message : 'Failed updating HSE record.' });
  }
});

erpRouter.get('/photographs', requireAuth, async (req, res) => {
  await ensureDatabaseReady();
  const pid = typeof req.query.projectId === 'string' && req.query.projectId !== 'ALL' ? req.query.projectId.trim() : '';
  const rows = pid
    ? await db.select().from(sitePhotographs).where(eq(sitePhotographs.projectId, pid)).orderBy(desc(sitePhotographs.capturedAt))
    : await db.select().from(sitePhotographs).orderBy(desc(sitePhotographs.capturedAt));
  return res.json({ ok: true, ...paginateSlice(rows, req, ['photoCode', 'title', 'category', 'zone']) });
});

erpRouter.post(
  '/photographs',
  requireAuth,
  requireModulePermission('site_operations', 'create'),
  photoUpload.single('file'),
  async (req, res) => {
    try {
      await ensureDatabaseReady();
      const actor = req.auth!.user;
      const projectId = String(req.body?.projectId || '').trim();
      if (!projectId || !req.file) {
        return res.status(400).json({ error: 'projectId and image file are required.' });
      }
      const projOk = await sanitizeFk(projects, projects.id, projectId);
      if (!projOk) return res.status(404).json({ error: 'Project not found.' });

      const ext = path.extname(req.file.originalname).toLowerCase();
      if (!ALLOWED_PHOTO_EXTS.has(ext)) {
        return res.status(400).json({ error: `Unsupported image type: ${ext}` });
      }

      const safeProj = projectId.replace(/[^a-zA-Z0-9_-]/g, '_');
      const dir = path.resolve(PHOTOS_UPLOADS_ROOT, safeProj);
      if (!dir.startsWith(PHOTOS_UPLOADS_ROOT + path.sep)) {
        return res.status(400).json({ error: 'Invalid project directory.' });
      }
      await fsp.mkdir(dir, { recursive: true });
      const fileName = path.basename(req.file.originalname).replace(/[^a-zA-Z0-9._-]/g, '_');
      const destPath = path.resolve(dir, `${Date.now()}_${fileName}`);
      if (!destPath.startsWith(dir + path.sep)) {
        return res.status(400).json({ error: 'Invalid file destination.' });
      }
      await fsp.writeFile(destPath, req.file.buffer);

      const now = new Date().toISOString();
      const id = genId('PHOTO');
      const buildingId = await sanitizeFk(projectBuildings, projectBuildings.id, req.body?.buildingId);
      const [saved] = await db
        .insert(sitePhotographs)
        .values({
          id,
          projectId,
          buildingId,
          photoCode: id,
          title: String(req.body?.title || fileName),
          category: String(req.body?.category || 'Site Progress'),
          zone: String(req.body?.zone || ''),
          capturedBy: actor.full_name || actor.username,
          capturedAt: String(req.body?.capturedAt || now),
          fileName,
          storedPath: destPath,
          mimeType: req.file.mimetype || 'image/jpeg',
          fileSizeBytes: req.file.size,
          notes: String(req.body?.notes || ''),
          createdAt: now,
        })
        .returning();

      return res.status(201).json({ ok: true, photograph: toSnakeRow(saved) });
    } catch (err: unknown) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Failed uploading site photograph.' });
    }
  }
);

erpRouter.get('/photographs/:id/file', requireAuth, async (req, res) => {
  try {
    await ensureDatabaseReady();
    const rows = await db.select().from(sitePhotographs).where(eq(sitePhotographs.id, req.params.id)).limit(1);
    const photo = rows[0];
    if (!photo || !photo.storedPath) return res.status(404).json({ error: 'Photograph not found.' });
    const resolved = path.resolve(photo.storedPath);
    if (!resolved.startsWith(PHOTOS_UPLOADS_ROOT + path.sep)) {
      return res.status(403).json({ error: 'Invalid photograph path.' });
    }
    await fsp.access(resolved);
    return res.sendFile(resolved);
  } catch {
    return res.status(404).json({ error: 'Photograph file unavailable.' });
  }
});

// ============================================================================
// 4. PROCUREMENT, POs, VENDORS, INVOICES, PAYMENTS, FINANCE TRANSACTIONS
// ============================================================================

erpRouter.get('/procurement', requireAuth, async (req, res) => {
  await ensureDatabaseReady();
  const pid = typeof req.query.projectId === 'string' && req.query.projectId !== 'ALL' ? req.query.projectId.trim() : '';
  const rows = pid
    ? await db.select().from(procurementRequests).where(eq(procurementRequests.projectId, pid)).orderBy(desc(procurementRequests.createdAt))
    : await db.select().from(procurementRequests).orderBy(desc(procurementRequests.createdAt));
  return res.json({ ok: true, ...paginateSlice(rows, req, ['mrNumber', 'materialName', 'requestedBy', 'status']) });
});

erpRouter.post('/procurement', requireAuth, requireModulePermission('procurement', 'create'), async (req, res) => {
  try {
    await ensureDatabaseReady();
    const actor = req.auth!.user;
    const b = req.body as Record<string, any>;
    const projectId = String(b.projectId || '').trim();
    if (!projectId || !b.materialName || !b.qty) {
      return res.status(400).json({ error: 'projectId, materialName, and qty are required.' });
    }
    const projOk = await sanitizeFk(projects, projects.id, projectId);
    if (!projOk) return res.status(404).json({ error: 'Project not found.' });

    const now = new Date().toISOString();
    const mrId = String(b.id || genId('MR'));
    const mrNumber = String(b.mrNumber || `MR-${Date.now().toString().slice(-6)}`);
    const apprId = `APR-${mrNumber}`;
    const requester = String(b.requestedBy || actor.full_name || actor.username);

    const saved = await db.transaction(async (tx) => {
      const [mr] = await tx
        .insert(procurementRequests)
        .values({
          id: mrId,
          projectId,
          mrNumber,
          materialName: String(b.materialName),
          spec: String(b.spec || ''),
          mainCategory: String(b.mainCategory || ''),
          subCategory: String(b.subCategory || ''),
          wbsCode: String(b.wbsCode || ''),
          targetSite: String(b.targetSite || ''),
          qty: Number(b.qty),
          unit: String(b.unit || 'Units'),
          requiredBy: String(b.requiredBy || now.slice(0, 10)),
          requestedBy: requester,
          priority: String(b.priority || 'Standard'),
          status: 'Pending Approval',
          buildingId: String(b.buildingId || ''),
          buildingName: String(b.buildingName || ''),
          floorId: String(b.floorId || ''),
          floorName: String(b.floorName || ''),
          createdAt: now,
          updatedAt: now,
        })
        .returning();

      await tx
        .insert(approvals)
        .values({
          id: apprId,
          projectId,
          approvalCode: apprId,
          approvalType: 'MATERIAL_REQUEST',
          title: `Procurement Requisition: ${b.materialName} (${b.qty} ${b.unit || 'Units'})`,
          department: 'Procurement & Site',
          authority: 'Head of Procurement',
          requester,
          amountInr: Number(b.estimatedAmountINR || 0),
          stage: 'Procurement',
          status: 'Pending Approval',
          remarks: `Linked MR ${mrNumber}`,
          submittedDate: now.slice(0, 10),
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoNothing();

      return mr;
    });

    await recordUserActivity({
      userId: actor.id,
      username: actor.username,
      userName: actor.full_name,
      employeeId: actor.emp_code,
      moduleKey: 'procurement',
      moduleName: 'Procurement & Supply Chain',
      actionType: 'CREATE',
      description: `Created Material Requisition ${mrNumber} (${b.materialName})`,
      projectId,
      recordId: saved.id,
      ipAddress: getClientIp(req),
    });

    return res.status(201).json({ ok: true, procurementRequest: toSnakeRow(saved), approvalCode: apprId });
  } catch (err: unknown) {
    return res.status(400).json({ error: err instanceof Error ? err.message : 'Failed creating procurement request.' });
  }
});

erpRouter.patch('/procurement/:id', requireAuth, requireModulePermission('procurement', 'edit'), async (req, res) => {
  try {
    await ensureDatabaseReady();
    const id = String(req.params.id || '').trim();
    const b = req.body as Record<string, any>;
    const existing = await db.select().from(procurementRequests).where(eq(procurementRequests.id, id)).limit(1);
    if (!existing[0]) return res.status(404).json({ error: 'Material requisition not found.' });
    const now = new Date().toISOString();
    const [saved] = await db
      .update(procurementRequests)
      .set({
        ...(b.status !== undefined ? { status: String(b.status) } : {}),
        ...(b.qty !== undefined ? { qty: Number(b.qty) } : {}),
        ...(b.priority !== undefined ? { priority: String(b.priority) } : {}),
        updatedAt: now,
      })
      .where(eq(procurementRequests.id, id))
      .returning();
    return res.json({ ok: true, procurementRequest: toSnakeRow(saved) });
  } catch (err: unknown) {
    return res.status(400).json({ error: err instanceof Error ? err.message : 'Failed updating material requisition.' });
  }
});

erpRouter.get('/purchase-orders', requireAuth, async (req, res) => {
  await ensureDatabaseReady();
  const pid = typeof req.query.projectId === 'string' && req.query.projectId !== 'ALL' ? req.query.projectId.trim() : '';
  const rows = pid
    ? await db.select().from(purchaseOrders).where(eq(purchaseOrders.projectId, pid)).orderBy(desc(purchaseOrders.createdAt))
    : await db.select().from(purchaseOrders).orderBy(desc(purchaseOrders.createdAt));
  return res.json({ ok: true, ...paginateSlice(rows, req, ['poNumber', 'vendorName', 'materialSummary', 'status']) });
});

erpRouter.post('/purchase-orders', requireAuth, requireModulePermission('procurement', 'create'), async (req, res) => {
  try {
    await ensureDatabaseReady();
    const actor = req.auth!.user;
    const b = req.body as Record<string, any>;
    const projectId = String(b.projectId || '').trim();
    if (!projectId || !b.vendorName || !b.materialSummary) {
      return res.status(400).json({ error: 'projectId, vendorName, and materialSummary are required.' });
    }
    const projOk = await sanitizeFk(projects, projects.id, projectId);
    if (!projOk) return res.status(404).json({ error: 'Project not found.' });

    const now = new Date().toISOString();
    const id = String(b.id || genId('PO'));
    const poNumber = String(b.poNumber || `PO-${Date.now().toString().slice(-6)}`);
    const vendorId = await sanitizeFk(vendors, vendors.id, b.vendorId);

    const saved = await db.transaction(async (tx) => {
      const [po] = await tx
        .insert(purchaseOrders)
        .values({
          id,
          projectId,
          vendorId,
          poNumber,
          vendorName: String(b.vendorName),
          gstin: String(b.gstin || ''),
          materialSummary: String(b.materialSummary),
          baseAmount: Number(b.baseAmount || 0),
          cgstPct: Number(b.cgstPct ?? 9),
          sgstPct: Number(b.sgstPct ?? 9),
          deliveryDate: String(b.deliveryDate || now.slice(0, 10)),
          poDate: String(b.poDate || now.slice(0, 10)),
          qty: Number(b.qty || 1),
          unit: String(b.unit || 'Nos'),
          unitRate: Number(b.unitRate || 0),
          status: 'Pending Approval',
          createdAt: now,
          updatedAt: now,
        })
        .returning();

      const apprId = `APR-${poNumber}`;
      await tx
        .insert(approvals)
        .values({
          id: apprId,
          projectId,
          approvalCode: apprId,
          approvalType: 'PURCHASE_ORDER',
          title: `PO ${poNumber}: ${b.vendorName} — ${b.materialSummary}`.slice(0, 140),
          department: 'Procurement & Supply Chain',
          authority: 'Procurement Director',
          requester: actor.full_name || actor.username,
          amountInr: Number(b.baseAmount || 0) * (1 + (Number(b.cgstPct ?? 9) + Number(b.sgstPct ?? 9)) / 100),
          stage: 'Procurement',
          status: 'Pending Approval',
          remarks: `Vendor GSTIN: ${b.gstin || 'N/A'}`,
          submittedDate: now.slice(0, 10),
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoNothing();

      return po;
    });

    return res.status(201).json({ ok: true, purchaseOrder: toSnakeRow(saved) });
  } catch (err: unknown) {
    return res.status(400).json({ error: err instanceof Error ? err.message : 'Failed creating purchase order.' });
  }
});

erpRouter.get('/vendors', requireAuth, async (req, res) => {
  await ensureDatabaseReady();
  const rows = await db.select().from(vendors).orderBy(asc(vendors.name));
  return res.json({ ok: true, ...paginateSlice(rows, req, ['vendorCode', 'name', 'category', 'city', 'gstin']) });
});

erpRouter.post('/vendors', requireAuth, requireModulePermission('procurement', 'create'), async (req, res) => {
  try {
    await ensureDatabaseReady();
    const b = req.body as Record<string, any>;
    if (!b.name) {
      return res.status(400).json({ error: 'Vendor name is required.' });
    }
    const now = new Date().toISOString();
    const id = String(b.id || genId('VND'));
    const saved = await db
      .insert(vendors)
      .values({
        id,
        projectId: await sanitizeFk(projects, projects.id, b.projectId),
        vendorCode: String(b.vendorCode || id),
        name: String(b.name),
        category: String(b.category || 'Material Supplier'),
        gstin: String(b.gstin || ''),
        pan: String(b.pan || ''),
        city: String(b.city || 'Mumbai'),
        tradeLicense: String(b.tradeLicense || ''),
        msmeUdyam: String(b.msmeUdyam || ''),
        contactPerson: String(b.contactPerson || ''),
        email: String(b.email || ''),
        phone: String(b.phone || ''),
        qualityScore: Number(b.qualityScore ?? 90),
        onTimeDeliveryPct: Number(b.onTimeDeliveryPct ?? 90),
        activePoValue: Number(b.activePoValue ?? b.activePOValue ?? 0),
        status: String(b.status || 'Approved Tier-1'),
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    return res.status(201).json({ ok: true, vendor: toSnakeRow(saved[0]) });
  } catch (err: unknown) {
    return res.status(400).json({ error: err instanceof Error ? err.message : 'Failed creating vendor.' });
  }
});

erpRouter.get('/materials', requireAuth, async (req, res) => {
  await ensureDatabaseReady();
  const rows = await db.select().from(materials).orderBy(asc(materials.itemCode));
  return res.json({ ok: true, ...paginateSlice(rows, req, ['itemCode', 'itemName', 'category']) });
});

erpRouter.get('/invoices', requireAuth, async (req, res) => {
  await ensureDatabaseReady();
  const pid = typeof req.query.projectId === 'string' && req.query.projectId !== 'ALL' ? req.query.projectId.trim() : '';
  const rows = pid
    ? await db.select().from(invoices).where(eq(invoices.projectId, pid)).orderBy(desc(invoices.periodEnd))
    : await db.select().from(invoices).orderBy(desc(invoices.periodEnd));
  return res.json({ ok: true, ...paginateSlice(rows, req, ['billNumber', 'contractorName', 'status']) });
});

erpRouter.post('/invoices', requireAuth, requireModulePermission('finance', 'create'), async (req, res) => {
  try {
    await ensureDatabaseReady();
    const b = req.body as Record<string, any>;
    const projectId = String(b.projectId || '').trim();
    if (!projectId || !b.billNumber || !b.contractorName) {
      return res.status(400).json({ error: 'projectId, billNumber, and contractorName are required.' });
    }
    const projOk = await sanitizeFk(projects, projects.id, projectId);
    if (!projOk) return res.status(404).json({ error: 'Project not found.' });

    const now = new Date().toISOString();
    const [saved] = await db
      .insert(invoices)
      .values({
        id: String(b.id || genId('INV')),
        projectId,
        vendorId: await sanitizeFk(vendors, vendors.id, b.vendorId),
        poId: await sanitizeFk(purchaseOrders, purchaseOrders.id, b.poId),
        billNumber: String(b.billNumber),
        invoiceType: String(b.invoiceType || 'RA_BILL'),
        contractorName: String(b.contractorName),
        gstin: String(b.gstin || ''),
        periodEnd: String(b.periodEnd || now.slice(0, 10)),
        dueDate: String(b.dueDate || now.slice(0, 10)),
        grossValue: Number(b.grossValue || 0),
        retentionPct: Number(b.retentionPct ?? 5),
        mobAdvanceRecovery: Number(b.mobAdvanceRecovery || 0),
        gstPct: Number(b.gstPct ?? 18),
        tdsPct: Number(b.tdsPct ?? 2),
        status: String(b.status || 'Under QS Verification'),
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    return res.status(201).json({ ok: true, invoice: toSnakeRow(saved) });
  } catch (err: unknown) {
    return res.status(400).json({ error: err instanceof Error ? err.message : 'Failed creating invoice.' });
  }
});

erpRouter.patch('/invoices/:id', requireAuth, requireModulePermission('finance', 'edit'), async (req, res) => {
  try {
    await ensureDatabaseReady();
    const id = String(req.params.id || '').trim();
    const b = req.body as Record<string, any>;
    const existing = await db.select().from(invoices).where(eq(invoices.id, id)).limit(1);
    if (!existing[0]) return res.status(404).json({ error: 'Invoice / RA Bill not found.' });
    const now = new Date().toISOString();
    const [saved] = await db
      .update(invoices)
      .set({
        ...(b.status !== undefined ? { status: String(b.status) } : {}),
        ...(b.grossValue !== undefined ? { grossValue: Number(b.grossValue) } : {}),
        updatedAt: now,
      })
      .where(eq(invoices.id, id))
      .returning();
    return res.json({ ok: true, invoice: toSnakeRow(saved) });
  } catch (err: unknown) {
    return res.status(400).json({ error: err instanceof Error ? err.message : 'Failed updating invoice.' });
  }
});

erpRouter.get('/payments', requireAuth, async (req, res) => {
  await ensureDatabaseReady();
  const pid = typeof req.query.projectId === 'string' && req.query.projectId !== 'ALL' ? req.query.projectId.trim() : '';
  const rows = pid
    ? await db.select().from(payments).where(eq(payments.projectId, pid)).orderBy(desc(payments.paymentDate))
    : await db.select().from(payments).orderBy(desc(payments.paymentDate));
  return res.json({ ok: true, ...paginateSlice(rows, req, ['paymentCode', 'payerName', 'referenceNo', 'status']) });
});

erpRouter.post('/payments', requireAuth, requireModulePermission('finance', 'create'), async (req, res) => {
  try {
    await ensureDatabaseReady();
    const actor = req.auth!.user;
    const b = req.body as Record<string, any>;
    if (!b.payerName || Number(b.amount || 0) <= 0) {
      return res.status(400).json({ error: 'payerName and positive amount are required.' });
    }
    const projectId = await sanitizeFk(projects, projects.id, b.projectId);
    const invoiceId = await sanitizeFk(invoices, invoices.id, b.invoiceId);
    const now = new Date().toISOString();
    const id = String(b.id || genId('PAY'));
    const paymentCode = String(b.paymentCode || `PAY-${Date.now().toString().slice(-6)}`);

    const saved = await db.transaction(async (tx) => {
      const [pay] = await tx
        .insert(payments)
        .values({
          id,
          projectId,
          invoiceId,
          paymentCode,
          unitNumber: String(b.unitNumber || ''),
          payerName: String(b.payerName),
          paymentFor: String(b.paymentFor || 'Invoice Settlement'),
          amount: Number(b.amount),
          paymentDate: String(b.paymentDate || now.slice(0, 10)),
          paymentMode: String(b.paymentMode || 'RTGS'),
          referenceNo: String(b.referenceNo || ''),
          status: String(b.status || 'Settled'),
          createdAt: now,
          updatedAt: now,
        })
        .returning();

      await tx.insert(financialTransactions).values({
        id: genId('FTXN'),
        projectId,
        txnCode: `TXN-${paymentCode}`,
        txnType: 'PAYMENT',
        category: String(b.paymentFor || 'Settlement'),
        partyName: String(b.payerName),
        invoiceId,
        paymentId: pay.id,
        debitAmount: Number(b.amount),
        creditAmount: 0,
        accountHead: 'Project Escrow Account',
        referenceNo: String(b.referenceNo || paymentCode),
        txnDate: String(b.paymentDate || now.slice(0, 10)),
        status: 'Posted',
        createdBy: actor.full_name || actor.username,
        createdAt: now,
        updatedAt: now,
      });

      return pay;
    });

    return res.status(201).json({ ok: true, payment: toSnakeRow(saved) });
  } catch (err: unknown) {
    return res.status(400).json({ error: err instanceof Error ? err.message : 'Failed recording payment.' });
  }
});

// ============================================================================
// 5. APPROVAL MANAGEMENT & WORKFLOWS
// ============================================================================

erpRouter.get('/approval-workflows', requireAuth, async (_req, res) => {
  await ensureDatabaseReady();
  const rows = await db.select().from(approvalWorkflows).orderBy(asc(approvalWorkflows.workflowCode));
  return res.json({ ok: true, workflows: rowsToSnake(rows) });
});

erpRouter.get('/approvals', requireAuth, async (req, res) => {
  await ensureDatabaseReady();
  const pid = typeof req.query.projectId === 'string' && req.query.projectId !== 'ALL' ? req.query.projectId.trim() : '';
  const rows = pid
    ? await db.select().from(approvals).where(eq(approvals.projectId, pid)).orderBy(desc(approvals.submittedDate), desc(approvals.updatedAt))
    : await db.select().from(approvals).orderBy(desc(approvals.submittedDate), desc(approvals.updatedAt));
  return res.json({ ok: true, ...paginateSlice(rows, req, ['approvalCode', 'approvalType', 'title', 'requester', 'department']) });
});

erpRouter.post('/approvals', requireAuth, async (req, res) => {
  try {
    await ensureDatabaseReady();
    const actor = req.auth!.user;
    const b = req.body as Record<string, any>;
    if (!b.title || !b.approvalType) {
      return res.status(400).json({ error: 'title and approvalType are required.' });
    }
    const projectId = await sanitizeFk(projects, projects.id, b.projectId);
    const now = new Date().toISOString();
    const id = String(b.id || genId('APR'));
    const approvalCode = String(b.approvalCode || id);

    const saved = await db.transaction(async (tx) => {
      const [appr] = await tx
        .insert(approvals)
        .values({
          id,
          projectId,
          approvalCode,
          approvalType: String(b.approvalType),
          title: String(b.title),
          department: String(b.department || 'Executive & PMO'),
          authority: String(b.authority || 'Internal Workflow'),
          requester: String(b.requester || actor.full_name || actor.username),
          amountInr: Number(b.amountInr || 0),
          stage: String(b.stage || 'Construction'),
          status: 'Pending Approval',
          remarks: String(b.remarks || ''),
          submittedDate: String(b.submittedDate || now.slice(0, 10)),
          createdAt: now,
          updatedAt: now,
        })
        .returning();

      await tx.insert(approvalHistory).values({
        id: genId('APH'),
        approvalId: appr.id,
        projectId,
        action: 'SUBMITTED',
        fromStatus: '',
        toStatus: 'Pending Approval',
        actorUserId: actor.id,
        actorName: actor.full_name || actor.username,
        actorRole: actor.role_name,
        notes: String(b.remarks || 'Submitted for approval'),
        actedAt: now,
      });

      return appr;
    });

    await recordAuditLog({
      actorUserId: actor.id,
      actorUsername: actor.username,
      action: 'SUBMIT_APPROVAL',
      module: 'Approval Management',
      recordId: saved.id,
      updatedValue: { approvalCode, status: 'Pending Approval' },
      ipAddress: getClientIp(req),
    });

    return res.status(201).json({ ok: true, approval: toSnakeRow(saved) });
  } catch (err: unknown) {
    return res.status(400).json({ error: err instanceof Error ? err.message : 'Failed submitting approval.' });
  }
});

erpRouter.post(
  '/approvals/:id/decision',
  requireAuth,
  requireModulePermission('approvals', 'approve'),
  async (req, res) => {
    try {
      await ensureDatabaseReady();
      const actor = req.auth!.user;
      const approvalId = String(req.params.id || '').trim();
      const { decision, notes } = req.body as { decision?: string; notes?: string };
      if (!decision || !['Approved', 'Rejected', 'Action Needed', 'Under Scrutiny'].includes(decision)) {
        return res.status(400).json({ error: 'Valid decision (Approved, Rejected, Action Needed, Under Scrutiny) is required.' });
      }

      const existingRows = await db.select().from(approvals).where(eq(approvals.id, approvalId)).limit(1);
      const existing = existingRows[0];
      if (!existing) return res.status(404).json({ error: 'Approval record not found.' });

      const now = new Date().toISOString();
      const updated = await db.transaction(async (tx) => {
        const [nextAppr] = await tx
          .update(approvals)
          .set({
            status: decision,
            remarks: notes ? `${existing.remarks ? `${existing.remarks} | ` : ''}${decision} by ${actor.full_name}: ${notes}` : existing.remarks,
            updatedAt: now,
          })
          .where(eq(approvals.id, approvalId))
          .returning();

        await tx.insert(approvalHistory).values({
          id: genId('APH'),
          approvalId,
          projectId: existing.projectId,
          action: decision.toUpperCase(),
          fromStatus: existing.status,
          toStatus: decision,
          actorUserId: actor.id,
          actorName: actor.full_name || actor.username,
          actorRole: actor.role_name,
          notes: String(notes || ''),
          actedAt: now,
        });

        if (notes) {
          await tx.insert(approvalComments).values({
            id: genId('APC'),
            approvalId,
            projectId: existing.projectId,
            authorUserId: actor.id,
            authorName: actor.full_name || actor.username,
            comment: notes,
            createdAt: now,
          });
        }

        // Propagate status to linked MR / PO / Expense if approvalCode matches APR-<code>
        const linkedCode = existing.approvalCode.replace(/^APR-/, '');
        if (existing.approvalType === 'MATERIAL_REQUEST') {
          await tx
            .update(procurementRequests)
            .set({ status: decision === 'Approved' ? 'Approved' : decision, updatedAt: now })
            .where(eq(procurementRequests.mrNumber, linkedCode));
        } else if (existing.approvalType === 'PURCHASE_ORDER') {
          await tx
            .update(purchaseOrders)
            .set({ status: decision === 'Approved' ? 'Approved' : decision, updatedAt: now })
            .where(eq(purchaseOrders.poNumber, linkedCode));
        } else if (existing.approvalType === 'EXPENSE_CLAIM') {
          await tx
            .update(siteExpenses)
            .set({ approvalStatus: decision === 'Approved' ? 'Approved' : decision, updatedAt: now })
            .where(eq(siteExpenses.expenseCode, linkedCode));
        }

        return nextAppr;
      });

      await recordAuditLog({
        actorUserId: actor.id,
        actorUsername: actor.username,
        action: `APPROVAL_${decision.toUpperCase()}`,
        module: 'Approval Management',
        recordId: approvalId,
        previousValue: { status: existing.status },
        updatedValue: { status: decision, notes },
        ipAddress: getClientIp(req),
      });

      return res.json({ ok: true, approval: toSnakeRow(updated) });
    } catch (err: unknown) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed processing approval decision.' });
    }
  }
);

// ============================================================================
// 6. CRM CONTRACTS & COMMUNICATIONS + BIM COMPONENT PROGRESS + ANALYTICS
// ============================================================================

erpRouter.get('/crm/contracts', requireAuth, async (req, res) => {
  await ensureDatabaseReady();
  const pid = typeof req.query.projectId === 'string' && req.query.projectId !== 'ALL' ? req.query.projectId.trim() : '';
  const rows = pid
    ? await db.select().from(contracts).where(eq(contracts.projectId, pid)).orderBy(desc(contracts.updatedAt))
    : await db.select().from(contracts).orderBy(desc(contracts.updatedAt));
  return res.json({ ok: true, ...paginateSlice(rows, req, ['contractCode', 'title', 'partyName', 'status']) });
});

erpRouter.post('/crm/contracts', requireAuth, requireModulePermission('crm_clients', 'create'), async (req, res) => {
  try {
    await ensureDatabaseReady();
    const b = req.body as Record<string, any>;
    if (!b.title || !b.partyName) {
      return res.status(400).json({ error: 'title and partyName are required.' });
    }
    const now = new Date().toISOString();
    const id = String(b.id || genId('CNT'));
    const [saved] = await db
      .insert(contracts)
      .values({
        id,
        projectId: await sanitizeFk(projects, projects.id, b.projectId),
        contractCode: String(b.contractCode || id),
        title: String(b.title),
        contractType: String(b.contractType || 'Agreement for Sale'),
        clientId: await sanitizeFk(clients, clients.id, b.clientId),
        partyName: String(b.partyName),
        unitNumber: String(b.unitNumber || ''),
        contractValue: Number(b.contractValue || 0),
        startDate: String(b.startDate || now.slice(0, 10)),
        endDate: String(b.endDate || ''),
        status: String(b.status || 'Active'),
        termsSummary: String(b.termsSummary || ''),
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    return res.status(201).json({ ok: true, contract: toSnakeRow(saved) });
  } catch (err: unknown) {
    return res.status(400).json({ error: err instanceof Error ? err.message : 'Failed saving contract.' });
  }
});

erpRouter.get('/crm/communications', requireAuth, async (req, res) => {
  await ensureDatabaseReady();
  const pid = typeof req.query.projectId === 'string' && req.query.projectId !== 'ALL' ? req.query.projectId.trim() : '';
  const rows = pid
    ? await db.select().from(communications).where(eq(communications.projectId, pid)).orderBy(desc(communications.communicatedAt))
    : await db.select().from(communications).orderBy(desc(communications.communicatedAt));
  return res.json({ ok: true, ...paginateSlice(rows, req, ['commCode', 'subject', 'recipient', 'channel']) });
});

erpRouter.post('/crm/communications', requireAuth, async (req, res) => {
  try {
    await ensureDatabaseReady();
    const actor = req.auth!.user;
    const b = req.body as Record<string, any>;
    if (!b.subject) return res.status(400).json({ error: 'subject is required.' });
    const now = new Date().toISOString();
    const id = genId('COMM');
    const [saved] = await db
      .insert(communications)
      .values({
        id,
        projectId: await sanitizeFk(projects, projects.id, b.projectId),
        commCode: id,
        clientId: await sanitizeFk(clients, clients.id, b.clientId),
        leadId: await sanitizeFk(leads, leads.id, b.leadId),
        channel: String(b.channel || 'Email'),
        direction: String(b.direction || 'Outbound'),
        subject: String(b.subject),
        messageBody: String(b.messageBody || ''),
        recipient: String(b.recipient || ''),
        sentBy: actor.full_name || actor.username,
        status: String(b.status || 'Sent'),
        communicatedAt: now,
        createdAt: now,
      })
      .returning();
    return res.status(201).json({ ok: true, communication: toSnakeRow(saved) });
  } catch (err: unknown) {
    return res.status(400).json({ error: err instanceof Error ? err.message : 'Failed recording communication.' });
  }
});

erpRouter.post(
  '/bim/components/:id/progress',
  requireAuth,
  requireModulePermission('engineering', 'edit'),
  async (req, res) => {
    try {
      await ensureDatabaseReady();
      const actor = req.auth!.user;
      const compId = String(req.params.id || '');
      const compRows = await db.select().from(bimComponents).where(eq(bimComponents.id, compId)).limit(1);
      const comp = compRows[0];
      if (!comp) return res.status(404).json({ error: 'BIM component not found.' });

      const b = req.body as Record<string, any>;
      const pct = Math.max(0, Math.min(100, Math.round(Number(b.completionPct ?? 0))));
      const status = String(b.inspectionStatus || (pct >= 100 ? 'Completed' : pct > 0 ? 'In Progress' : 'Not Started'));
      const now = new Date().toISOString();

      await db.transaction(async (tx) => {
        await tx
          .update(bimComponents)
          .set({ progressPct: pct, status, updatedAt: now })
          .where(eq(bimComponents.id, compId));

        await tx.insert(componentProgress).values({
          id: genId('CPG'),
          projectId: comp.projectId,
          bimComponentId: compId,
          inspectionStatus: status,
          completionPct: pct,
          recordedBy: actor.full_name || actor.username,
          notes: String(b.notes || ''),
          recordedAt: now,
        });
      });

      return res.json({ ok: true, componentId: compId, completionPct: pct, status });
    } catch (err: unknown) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed updating BIM component progress.' });
    }
  }
);

erpRouter.get('/analytics', requireAuth, async (req, res) => {
  try {
    const projectId = typeof req.query.projectId === 'string' ? req.query.projectId.trim() : undefined;
    const summary = await getDashboardSyncSummary(projectId);
    return res.json({ ok: true, summary });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed loading analytics.' });
  }
});
