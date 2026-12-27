import crypto from 'crypto';
import fs from 'fs/promises';
import { desc, eq } from 'drizzle-orm';
import { db, ensureDatabaseReady } from '../../config/database.ts';
import { BIM_STORE_FILE } from '../../config/env.ts';
import {
  bimBuildings,
  bimComponents,
  bimFloors,
  bimModels,
  modelMetadata,
  modelVersions,
  projects,
} from '../../../../src/db/schema.ts';
import { BimStorePayload } from '../../models/types.ts';

function mapPgProjectToCustomCard(p: typeof projects.$inferSelect) {
  let customFields: unknown[] = [];
  let assignedEmployees: unknown[] = [];
  try {
    const parsedCf = JSON.parse(p.customFieldsJson || '[]');
    if (Array.isArray(parsedCf)) customFields = parsedCf;
  } catch {
    customFields = [];
  }
  try {
    const parsedEmp = JSON.parse(p.assignedEmployeesJson || '[]');
    if (Array.isArray(parsedEmp)) assignedEmployees = parsedEmp;
  } catch {
    assignedEmployees = [];
  }

  return {
    id: p.id,
    code: p.code,
    name: p.name,
    shortName: p.siteName || p.name,
    city: p.city,
    region: p.city,
    location: p.location,
    siteName: p.siteName,
    type: p.type,
    configuration: p.configuration,
    buaSqM: p.buaSqm,
    buaSqm: p.buaSqm,
    floors: p.floors,
    basements: p.basements,
    durationMonths: p.durationMonths,
    currentMonth: p.currentMonth,
    startDate: p.startDate,
    targetDate: p.targetDate,
    baselineBudget: p.baselineBudget,
    actualCost: p.actualCost,
    controlMode: p.controlMode || 'BENCHMARK',
    grade: p.grade,
    workDaysPerWeek: p.workDaysPerWeek,
    status: p.status,
    progress: p.progress,
    workforceCount: p.workforceCount,
    pendingApprovalsCount: p.pendingApprovalsCount,
    activeSiteFocus: p.siteName,
    category: p.category,
    clientName: p.clientName,
    clientId: p.clientId,
    projectManager: p.projectManager,
    department: p.department,
    priority: p.priority,
    description: p.description,
    siteAddress: p.siteAddress,
    landAreaSqm: p.landAreaSqm,
    constructionAreaSqm: p.constructionAreaSqm,
    numBuildings: p.numBuildings,
    numBlocks: p.numBlocks,
    numApartments: p.numApartments,
    numVillas: p.numVillas,
    parkingCapacity: p.parkingCapacity,
    landscapeAreaSqm: p.landscapeAreaSqm,
    roadInfraDetails: p.roadInfraDetails,
    scope: p.scope,
    specifications: p.specifications,
    customFields,
    assignedEmployees,
    isIllustrative: p.isIllustrative === 1,
    isTownship: p.isTownship === 1,
    isCustom: p.isCustom === 1,
    updatedAt: p.updatedAt,
  };
}

export async function syncProjectBimBundleToPg(
  projectId: string,
  bundle: Record<string, any>,
  actorName = 'System',
  modelVersion?: Record<string, any>
): Promise<void> {
  await ensureDatabaseReady();
  const projRows = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1);
  if (!projRows[0]) return;

  const now = new Date().toISOString();
  const modelId = `BIM-${projectId}`;
  const config = (bundle.config || {}) as Record<string, any>;
  const elements = Array.isArray(bundle.elements) ? bundle.elements : [];
  const floors = Array.isArray(bundle.floors) ? bundle.floors : [];
  const versions = Array.isArray(bundle.modelVersions) ? bundle.modelVersions : [];
  const activeMv = modelVersion || versions[versions.length - 1];

  await db.transaction(async (tx) => {
    await tx
      .insert(bimModels)
      .values({
        id: modelId,
        projectId,
        modelCode: `MOD-${projRows[0].code || projectId}`,
        name: `${projRows[0].name} 3D Master Model`,
        discipline: 'Federated Architectural + Structural',
        sourceFormat: activeMv?.format ? String(activeMv.format).toUpperCase() : 'THREE_PROCEDURAL',
        fileName: activeMv?.fileName ? String(activeMv.fileName) : '',
        fileSizeBytes: activeMv?.fileSizeKB ? Math.round(Number(activeMv.fileSizeKB) * 1024) : 0,
        currentVersion: Math.max(1, versions.length),
        activeStatus: 'Active',
        totalComponents: elements.length,
        boundingBoxJson: JSON.stringify({
          widthM: Number(config.footprintWidthM || 32),
          depthM: Number(config.footprintDepthM || 24),
          floors: Number(config.totalFloors || projRows[0].floors || 6),
        }),
        sceneConfigJson: JSON.stringify(bundle),
        createdBy: actorName,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: bimModels.id,
        set: {
          sourceFormat: activeMv?.format ? String(activeMv.format).toUpperCase() : 'THREE_PROCEDURAL',
          fileName: activeMv?.fileName ? String(activeMv.fileName) : '',
          currentVersion: Math.max(1, versions.length),
          totalComponents: elements.length,
          sceneConfigJson: JSON.stringify(bundle),
          updatedAt: now,
        },
      });

    await tx
      .insert(modelMetadata)
      .values({
        id: `META-${modelId}-BUNDLE`,
        projectId,
        bimModelId: modelId,
        metaKey: 'BIM_BUNDLE',
        metaCategory: 'FullSceneBundle',
        metaValueJson: JSON.stringify(bundle),
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [modelMetadata.bimModelId, modelMetadata.metaKey],
        set: {
          metaValueJson: JSON.stringify(bundle),
          updatedAt: now,
        },
      });

    // Ensure at least one primary bimBuilding & sync floors cleanly
    const primaryBldgId = `BBLD-${projectId}-01`;
    await tx
      .insert(bimBuildings)
      .values({
        id: primaryBldgId,
        projectId,
        bimModelId: modelId,
        buildingCode: 'TWR-01',
        name: projRows[0].name,
        buildingType: String(config.buildingType || projRows[0].type || 'Residential'),
        floorsCount: Number(config.totalFloors || projRows[0].floors || 6),
        basementsCount: Number(config.basements || projRows[0].basements || 1),
        widthM: Number(config.footprintWidthM || 30),
        depthM: Number(config.footprintDepthM || 20),
        floorHeightM: Number(config.floorHeightM || 3.2),
        progressPct: Number(projRows[0].progress || 0),
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: bimBuildings.id,
        set: {
          floorsCount: Number(config.totalFloors || projRows[0].floors || 6),
          basementsCount: Number(config.basements || projRows[0].basements || 1),
          progressPct: Number(projRows[0].progress || 0),
          updatedAt: now,
        },
      });

    for (const fl of floors.slice(0, 80)) {
      const fid = String(fl.id || `${primaryBldgId}-F${fl.floorNumber}`);
      await tx
        .insert(bimFloors)
        .values({
          id: fid,
          projectId,
          bimBuildingId: primaryBldgId,
          floorCode: `FL-${fl.floorNumber ?? 0}`,
          floorNumber: Number(fl.floorNumber ?? 0),
          label: String(fl.name || `Floor ${fl.floorNumber ?? 0}`),
          elevationM: Number(fl.elevationMeters || 0),
          heightM: Number(fl.heightMeters || 3.2),
          progressPct: Math.round(Number(fl.completionPct || 0)),
          status: String(fl.status || 'Planned'),
          geometryJson: JSON.stringify(fl),
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: bimFloors.id,
          set: {
            progressPct: Math.round(Number(fl.completionPct || 0)),
            status: String(fl.status || 'Planned'),
            geometryJson: JSON.stringify(fl),
            updatedAt: now,
          },
        });
    }

    for (const el of elements.slice(0, 200)) {
      const compId = String(el.id || `${modelId}-${el.bimGuid || crypto.randomBytes(3).toString('hex')}`);
      const guid = String(el.bimGuid || compId);
      await tx
        .insert(bimComponents)
        .values({
          id: compId,
          projectId,
          bimModelId: modelId,
          bimBuildingId: primaryBldgId,
          componentGuid: guid,
          elementType: String(el.category || 'Slab'),
          label: String(el.name || guid),
          status: String(el.status || 'In Progress'),
          progressPct: Math.round(Number(el.progressPct || 0)),
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: [bimComponents.bimModelId, bimComponents.componentGuid],
          set: {
            status: String(el.status || 'In Progress'),
            progressPct: Math.round(Number(el.progressPct || 0)),
            updatedAt: now,
          },
        });
    }

    if (modelVersion && modelVersion.id) {
      await tx
        .insert(modelVersions)
        .values({
          id: String(modelVersion.id),
          projectId,
          bimModelId: modelId,
          versionTag: String(modelVersion.version || 'v1.0'),
          versionNumber: Math.max(1, versions.length),
          changeSummary: String(modelVersion.notes || modelVersion.fileName || 'Model revision saved'),
          snapshotJson: JSON.stringify(modelVersion),
          createdBy: String(modelVersion.uploadedBy || actorName),
          createdAt: String(modelVersion.uploadedAt || now),
        })
        .onConflictDoUpdate({
          target: modelVersions.id,
          set: {
            versionTag: String(modelVersion.version || 'v1.0'),
            changeSummary: String(modelVersion.notes || modelVersion.fileName || 'Model revision saved'),
            snapshotJson: JSON.stringify(modelVersion),
          },
        });
    }
  });
}

export async function readBimStore(): Promise<BimStorePayload> {
  await ensureDatabaseReady();

  const [customRows, metaRows, modelRows] = await Promise.all([
    db.select().from(projects).where(eq(projects.isCustom, 1)).orderBy(desc(projects.updatedAt)),
    db.select().from(modelMetadata).where(eq(modelMetadata.metaKey, 'BIM_BUNDLE')),
    db.select().from(bimModels),
  ]);

  const bimRegistry: Record<string, unknown> = {};
  let latestUpdatedAt = '';

  for (const m of modelRows) {
    if (m.sceneConfigJson && m.sceneConfigJson !== '{}') {
      try {
        bimRegistry[m.projectId] = JSON.parse(m.sceneConfigJson);
      } catch {
        // ignore invalid json
      }
    }
    if (m.updatedAt > latestUpdatedAt) latestUpdatedAt = m.updatedAt;
  }

  for (const meta of metaRows) {
    if (meta.metaValueJson && meta.metaValueJson !== '{}') {
      try {
        bimRegistry[meta.projectId] = JSON.parse(meta.metaValueJson);
      } catch {
        // ignore invalid json
      }
    }
    if (meta.updatedAt > latestUpdatedAt) latestUpdatedAt = meta.updatedAt;
  }

  // One-time fallback check for pre-existing bim_store.json if PG has no BIM bundles yet
  if (Object.keys(bimRegistry).length === 0) {
    try {
      const raw = await fs.readFile(BIM_STORE_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<BimStorePayload>;
      if (parsed.bimRegistry && typeof parsed.bimRegistry === 'object') {
        for (const [pid, bdl] of Object.entries(parsed.bimRegistry)) {
          bimRegistry[pid] = bdl;
          if (bdl && typeof bdl === 'object') {
            await syncProjectBimBundleToPg(pid, bdl as Record<string, any>, 'System Migration').catch(() => {});
          }
        }
      }
    } catch {
      // No legacy file present
    }
  }

  return {
    customProjects: customRows.map(mapPgProjectToCustomCard),
    bimRegistry,
    updatedAt: latestUpdatedAt || new Date().toISOString(),
  };
}

export async function writeBimStore(nextStore: BimStorePayload): Promise<void> {
  await ensureDatabaseReady();
  const entries = Object.entries(nextStore.bimRegistry || {});
  for (const [pid, bundle] of entries) {
    if (bundle && typeof bundle === 'object') {
      await syncProjectBimBundleToPg(pid, bundle as Record<string, any>);
    }
  }
}
