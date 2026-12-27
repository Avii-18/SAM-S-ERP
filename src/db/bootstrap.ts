import { DatabaseSync } from 'node:sqlite';
import fs from 'fs';
import { eq, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import * as s from './schema.ts';
import { DB_FILE, LEGACY_AUTH_USERS_FILE, BIM_STORE_FILE } from '../../backend/src/config/env.ts';
import {
  DEFAULT_ROLES_SEED,
  DEPARTMENTS_SEED,
  ERP_MODULES_SEED,
  PERMISSION_ACTIONS,
  PROJECTS_SEED,
  ROLE_DEFAULT_MATRIX,
} from '../../backend/src/config/constants.ts';
import type { PermissionActionKey } from '../../backend/src/models/types.ts';

let readyPromise: Promise<void> | null = null;
let isReady = false;

export function sanitizeFk(val: unknown): string | null;
export function sanitizeFk(table: any, column: any, val: unknown): Promise<string | null>;
export function sanitizeFk(
  valOrTable: unknown,
  column?: any,
  val?: unknown
): string | null | Promise<string | null> {
  if (arguments.length === 1) {
    if (valOrTable === undefined || valOrTable === null) return null;
    const trimmed = String(valOrTable).trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  const trimmed = val === undefined || val === null ? '' : String(val).trim();
  if (!trimmed) return Promise.resolve(null);
  return db
    .select({ id: column })
    .from(valOrTable as any)
    .where(eq(column, trimmed))
    .limit(1)
    .then((rows) => (rows[0]?.id !== undefined && rows[0]?.id !== null ? String(rows[0].id) : null))
    .catch(() => null);
}

export function mapLegacyRoleToRoleRecord(rawRole: string): {
  id: string;
  name: string;
  department: string;
} {
  const lower = (rawRole || '').toLowerCase();
  if (lower.includes('site manager') || lower.includes('site lead')) {
    return { id: 'ROLE-SITE-MGR', name: 'Site Manager', department: 'Site Operations' };
  }
  if (lower.includes('accountant') || lower.includes('finance') || lower.includes('qs')) {
    return { id: 'ROLE-ACCOUNTANT', name: 'Accountant', department: 'Finance & Accounts' };
  }
  if (lower.includes('procurement') || lower.includes('supply')) {
    return {
      id: 'ROLE-PROCUREMENT-MGR',
      name: 'Procurement Manager',
      department: 'Procurement & Supply Chain',
    };
  }
  if (lower.includes('engineer') || lower.includes('qa/qc') || lower.includes('hse')) {
    return { id: 'ROLE-ENGINEER', name: 'Engineer', department: 'Engineering & Technical' };
  }
  if (
    lower.includes('director') ||
    lower.includes('project manager') ||
    lower.includes('pmo') ||
    lower.includes('crm')
  ) {
    return { id: 'ROLE-PROJECT-MGR', name: 'Project Manager', department: 'Executive & PMO' };
  }
  return { id: 'ROLE-EMPLOYEE', name: 'Employee', department: 'Site Operations' };
}

function safeAllSqlite(sqlite: DatabaseSync, table: string): Array<Record<string, any>> {
  try {
    const exists = sqlite
      .prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?`)
      .get(table) as { name: string } | undefined;
    if (!exists) return [];
    return sqlite.prepare(`SELECT * FROM ${table}`).all() as Array<Record<string, any>>;
  } catch {
    return [];
  }
}

async function seedCoreRbacAndProjects(now: string) {
  await db
    .insert(s.permissions)
    .values(
      PERMISSION_ACTIONS.map((p) => ({
        id: `PERM-${p.actionKey.toUpperCase()}`,
        actionKey: p.actionKey,
        label: p.label,
        description: p.description,
      }))
    )
    .onConflictDoNothing();

  await db
    .insert(s.modules)
    .values(
      ERP_MODULES_SEED.map((m) => ({
        id: `MOD-${m.moduleKey.toUpperCase()}`,
        moduleKey: m.moduleKey,
        name: m.name,
        category: m.category,
        description: m.description,
        displayOrder: m.displayOrder,
        isActive: 1,
        createdAt: now,
      }))
    )
    .onConflictDoNothing();

  await db
    .insert(s.roles)
    .values(
      DEFAULT_ROLES_SEED.map((r) => ({
        id: r.id,
        name: r.name,
        slug: r.slug,
        description: r.description,
        isSystem: r.isSystem,
        isSuperAdmin: r.isSuperAdmin,
        createdAt: now,
        updatedAt: now,
      }))
    )
    .onConflictDoNothing();

  const existingRolePermsCount = await db
    .select({ cnt: sql<number>`count(*)::int` })
    .from(s.rolePermissions);
  if ((existingRolePermsCount[0]?.cnt ?? 0) === 0) {
    const modRows = await db.select({ id: s.modules.id, moduleKey: s.modules.moduleKey }).from(s.modules);
    const permRows = await db
      .select({ id: s.permissions.id, actionKey: s.permissions.actionKey })
      .from(s.permissions);

    const rpBatch: Array<typeof s.rolePermissions.$inferInsert> = [];
    for (const r of DEFAULT_ROLES_SEED) {
      for (const m of modRows) {
        const allowedList =
          r.id === 'ROLE-SUPER-ADMIN'
            ? PERMISSION_ACTIONS.map((a) => a.actionKey)
            : ROLE_DEFAULT_MATRIX[r.id]?.[m.moduleKey] || [];
        for (const p of permRows) {
          rpBatch.push({
            id: `RP-${r.id}-${m.moduleKey}-${p.actionKey}`,
            roleId: r.id,
            moduleId: m.id,
            permissionId: p.id,
            allowed: allowedList.includes(p.actionKey as PermissionActionKey) ? 1 : 0,
            updatedAt: now,
          });
        }
      }
    }
    if (rpBatch.length > 0) {
      await db.insert(s.rolePermissions).values(rpBatch).onConflictDoNothing();
    }
  }

  await db
    .insert(s.departments)
    .values(
      DEPARTMENTS_SEED.map((d) => ({
        id: d.id,
        name: d.name,
        code: d.code,
        headName: d.headName,
        description: d.description,
        createdAt: now,
      }))
    )
    .onConflictDoNothing();

  await db
    .insert(s.projectTypes)
    .values([
      {
        id: 'PT-RES-HR',
        code: 'RES-HR',
        name: 'Residential High-Rise',
        category: 'Residential',
        defaultControlMode: 'BENCHMARK',
        defaultDurationMonths: 36,
        description: 'High-rise apartment towers using Mivan / RCC shear wall construction',
        createdAt: now,
      },
      {
        id: 'PT-RES-TWP',
        code: 'RES-TWP',
        name: 'Residential Colony / Township',
        category: 'Township',
        defaultControlMode: 'BENCHMARK',
        defaultDurationMonths: 42,
        description: 'Multi-tower residential townships with villas, clubhouse, and site infra',
        createdAt: now,
      },
      {
        id: 'PT-COM-IT',
        code: 'COM-IT',
        name: 'Commercial / IT Park Tower',
        category: 'Commercial',
        defaultControlMode: 'BENCHMARK',
        defaultDurationMonths: 30,
        description: 'Grade-A commercial offices, IT parks, and medical hubs',
        createdAt: now,
      },
      {
        id: 'PT-INF-HUB',
        code: 'INF-HUB',
        name: 'Infrastructure & Logistics Hub',
        category: 'Infrastructure',
        defaultControlMode: 'PRIMAVERA',
        defaultDurationMonths: 24,
        description: 'Central batching yards, precast logistics, and utility infrastructure',
        createdAt: now,
      },
      {
        id: 'PT-LUX-BTQ',
        code: 'LUX-BTQ',
        name: 'Luxury Boutique Residence',
        category: 'Residential',
        defaultControlMode: 'BENCHMARK',
        defaultDurationMonths: 28,
        description: 'Ultra-luxury bespoke urban residential towers',
        createdAt: now,
      },
    ])
    .onConflictDoNothing();

  const extraCrmProjects = [
    {
      id: 'PRJ-MUM-POWAI-01',
      code: 'PRJ-POWAI-01',
      name: 'Lakeview Residences Powai',
      city: 'Mumbai',
      location: 'Lakeview Residences, Powai, Mumbai',
      siteName: 'Powai Lakeview Site',
      status: 'On Track',
      progress: 70,
      workforceCount: 195,
      pendingApprovalsCount: 2,
      type: 'Residential High-Rise',
      projectTypeId: 'PT-RES-HR',
    },
    {
      id: 'PRJ-MUM-ANDHERI-01',
      code: 'PRJ-ANDHERI-01',
      name: 'Skyline Towers Andheri West',
      city: 'Mumbai',
      location: 'Skyline Towers, Andheri West, Mumbai',
      siteName: 'Andheri West Skyline Site',
      status: 'On Track',
      progress: 45,
      workforceCount: 180,
      pendingApprovalsCount: 2,
      type: 'Residential High-Rise',
      projectTypeId: 'PT-RES-HR',
    },
    {
      id: 'PRJ-THANE-01',
      code: 'PRJ-THANE-01',
      name: 'Ghodbunder Greens Thane West',
      city: 'Thane',
      location: 'Ghodbunder Road, Thane West, Maharashtra',
      siteName: 'Thane Ghodbunder Site',
      status: 'On Track',
      progress: 55,
      workforceCount: 210,
      pendingApprovalsCount: 1,
      type: 'Residential High-Rise',
      projectTypeId: 'PT-RES-HR',
    },
  ];

  const allSeedProjects = [
    ...PROJECTS_SEED.map((pr) => ({
      id: pr.id,
      code: pr.code,
      name: pr.name,
      city: pr.city,
      location: pr.location,
      siteName: pr.siteName,
      status: pr.status,
      progress: pr.progress,
      workforceCount: pr.workforceCount,
      pendingApprovalsCount: pr.pendingApprovalsCount,
      isCustom: 0,
      type:
        pr.id === 'PRJ-SAMS-GV-001'
          ? 'Residential Colony / Township'
          : pr.id === 'PRJ-DEL-DLF-02' || pr.id === 'PRJ-PUN-HIN-04'
          ? 'Commercial / IT Park Tower'
          : pr.id === 'PRJ-TAL-HUB'
          ? 'Infrastructure & Logistics Hub'
          : 'Residential High-Rise',
      projectTypeId:
        pr.id === 'PRJ-SAMS-GV-001'
          ? 'PT-RES-TWP'
          : pr.id === 'PRJ-DEL-DLF-02' || pr.id === 'PRJ-PUN-HIN-04'
          ? 'PT-COM-IT'
          : pr.id === 'PRJ-TAL-HUB'
          ? 'PT-INF-HUB'
          : 'PT-RES-HR',
      createdAt: now,
      updatedAt: now,
    })),
    ...extraCrmProjects.map((pr) => ({
      ...pr,
      isCustom: 0,
      createdAt: now,
      updatedAt: now,
    })),
  ];

  await db.insert(s.projects).values(allSeedProjects).onConflictDoNothing();

  // Enrich SAMS Green Valley illustrative township if not yet enriched
  await db
    .update(s.projects)
    .set({
      type: 'Residential Colony / Township',
      projectTypeId: 'PT-RES-TWP',
      category: 'Large Residential Township Development',
      configuration: '6 Towers (G+10) + 12 Villas + Clubhouse',
      buaSqm: 88500,
      floors: 11,
      basements: 1,
      durationMonths: 36,
      currentMonth: 19,
      startDate: '2025-05-01',
      targetDate: '2028-04-30',
      baselineBudget: 3450000000,
      actualCost: 1785000000,
      controlMode: 'BENCHMARK',
      grade: 'Premium',
      workDaysPerWeek: 6,
      clientName: 'Green Valley Township Consortium (Illustrative)',
      projectManager: 'Anil Deshpande (PM)',
      department: 'Executive & PMO',
      priority: 'Critical',
      description:
        'Illustrative Sample Township Masterplan: 6 residential apartment towers (Building A–F, G+10), 12 independent villas, central landscaped garden, clubhouse, swimming pool, jogging track, utility zone, internal roads and underground/surface parking.',
      siteAddress: 'Survey 114–128, Hinjewadi-Wakad Masterplan Corridor, Pune 411057',
      landAreaSqm: 64000,
      constructionAreaSqm: 88500,
      numBuildings: 6,
      numBlocks: 8,
      numApartments: 264,
      numVillas: 12,
      parkingCapacity: 420,
      landscapeAreaSqm: 18500,
      roadInfraDetails:
        '12m & 9m Internal Concrete Roads, Storm Drainage, Underground HV Ducts, 2.4m Pedestrian Walkway',
      scope:
        'Full Township EPC: RCC Towers A–F, 12 Luxury Villas, Clubhouse, Pool, STP, WTP, Substation & Roads',
      specifications:
        'IS 456 M45/M50 RCC, Fe 550D TMT, Low-E Double Glazing, Solar Streetlights, Rainwater Harvesting',
      assignedEmployeesJson: JSON.stringify([
        'Rajesh Sharma',
        'Anil Deshpande',
        'Sandeep Kulkarni',
        'CA Neha Chawla',
      ]),
      isIllustrative: 1,
      isTownship: 1,
    })
    .where(sql`${s.projects.id} = 'PRJ-SAMS-GV-001' AND (${s.projects.category} = '' OR ${s.projects.category} IS NULL)`);
}

async function seedRichOperationalBaselines(now: string) {
  // Approval Workflows
  await db
    .insert(s.approvalWorkflows)
    .values([
      {
        id: 'WF-PO-STD',
        workflowCode: 'WF-PO-STD',
        name: 'Standard Procurement & PO Approval',
        approvalType: 'PURCHASE_ORDER',
        minAmount: 0,
        maxAmount: 5000000,
        department: 'Procurement & Supply Chain',
        stepsJson: JSON.stringify(['Site Manager Verification', 'Procurement Head', 'Finance Controller']),
        slaHours: 48,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'WF-RA-BILL',
        workflowCode: 'WF-RA-BILL',
        name: 'RA Bill & Subcontractor Certification',
        approvalType: 'RA_BILL',
        minAmount: 0,
        maxAmount: 100000000,
        department: 'Finance & Accounts',
        stepsJson: JSON.stringify(['QS Measurement Audit', 'Project Manager Signoff', 'Director Approval']),
        slaHours: 72,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'WF-PRJ-CHARTER',
        workflowCode: 'WF-PRJ-CHARTER',
        name: 'Project Charter & Budget Sanction',
        approvalType: 'WORK_ORDER',
        minAmount: 0,
        maxAmount: 5000000000,
        department: 'Executive & PMO',
        stepsJson: JSON.stringify(['PMO Review', 'Commercial Audit', 'Executive Board Approval']),
        slaHours: 48,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
    ])
    .onConflictDoNothing();

  // Vendors
  await db
    .insert(s.vendors)
    .values([
      {
        id: 'VND-SEED-01',
        projectId: 'PRJ-MUM-WORLI-200',
        vendorCode: 'VND-001',
        name: 'Ultratech Ready Mix Mumbai',
        category: 'Ready Mix Concrete',
        gstin: '27AAACU1234F1Z5',
        pan: 'AAACU1234F',
        city: 'Mumbai',
        contactPerson: 'Rohan Mehta',
        phone: '+91 98201 11223',
        qualityScore: 96,
        onTimeDeliveryPct: 94,
        activePoValue: 48500000,
        status: 'Approved Tier-1',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'VND-SEED-02',
        projectId: 'PRJ-MUM-WORLI-200',
        vendorCode: 'VND-002',
        name: 'JSW Steel Coated & TMT Ltd',
        category: 'Reinforcement Steel',
        gstin: '27AAACJ4321D1Z2',
        pan: 'AAACJ4321D',
        city: 'Mumbai',
        contactPerson: 'Vikram Deshmukh',
        phone: '+91 98204 22119',
        qualityScore: 97,
        onTimeDeliveryPct: 92,
        activePoValue: 64000000,
        status: 'Approved Tier-1',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'VND-SEED-03',
        projectId: 'PRJ-MUM-BANDRA-01',
        vendorCode: 'VND-003',
        name: 'Schindler India Elevators',
        category: 'MEP & Vertical Transport',
        gstin: '27AAACS5521L1Z8',
        pan: 'AAACS5521L',
        city: 'Mumbai',
        contactPerson: 'Amitabh Rao',
        phone: '+91 98192 88334',
        qualityScore: 95,
        onTimeDeliveryPct: 91,
        activePoValue: 39000000,
        status: 'Approved Tier-1',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'VND-SEED-04',
        projectId: 'PRJ-DEL-DLF-02',
        vendorCode: 'VND-004',
        name: 'Saint-Gobain Glass India',
        category: 'Facade & Glazing',
        gstin: '07AAACS1109K1Z1',
        pan: 'AAACS1109K',
        city: 'Gurugram',
        contactPerson: 'Nikhil Kapoor',
        phone: '+91 98100 55442',
        qualityScore: 94,
        onTimeDeliveryPct: 89,
        activePoValue: 27500000,
        status: 'Approved Tier-1',
        createdAt: now,
        updatedAt: now,
      },
    ])
    .onConflictDoNothing();

  // HR Staff (employee_records)
  await db
    .insert(s.employeeRecords)
    .values([
      {
        id: 'HR-SEED-01',
        projectId: 'PRJ-MUM-WORLI-200',
        empCode: 'EMP-001',
        name: 'Rajesh Sharma',
        email: 'rajesh.sharma@samsindia.in',
        phone: '+91 98201 44510',
        designation: 'Director — Infrastructure',
        department: 'Executive & PMO',
        pan: 'ABCRS4921K',
        aadhaarMasked: 'XXXX-XXXX-4510',
        uan: '100451290112',
        esicNo: 'ESIC-MH-9012',
        bocwReg: 'BOCW-MH-001',
        monthlyBasic: 185000,
        monthlyAllowances: 65000,
        overtimePay: 0,
        yearsOfService: 14,
        joiningDate: '2012-04-10',
        status: 'Active',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'HR-SEED-02',
        projectId: 'PRJ-MUM-WORLI-200',
        empCode: 'EMP-102',
        name: 'Anil Deshpande',
        email: 'anil.deshpande@samsindia.in',
        phone: '+91 98203 77112',
        designation: 'Senior Site Manager',
        department: 'Site Operations',
        pan: 'BCDPD8821L',
        aadhaarMasked: 'XXXX-XXXX-7112',
        uan: '100451290145',
        esicNo: 'ESIC-MH-9045',
        bocwReg: 'BOCW-MH-045',
        monthlyBasic: 92000,
        monthlyAllowances: 34000,
        overtimePay: 4500,
        yearsOfService: 8,
        joiningDate: '2018-06-15',
        status: 'Active',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'HR-SEED-03',
        projectId: 'PRJ-MUM-WORLI-200',
        empCode: 'EMP-103',
        name: 'CA Neha Chawla',
        email: 'neha.chawla@samsindia.in',
        phone: '+91 98209 33210',
        designation: 'Head of Finance & GST',
        department: 'Finance & Accounts',
        pan: 'ADEPC7721M',
        aadhaarMasked: 'XXXX-XXXX-3210',
        uan: '100451290188',
        esicNo: 'ESIC-MH-9088',
        bocwReg: 'BOCW-MH-088',
        monthlyBasic: 110000,
        monthlyAllowances: 42000,
        overtimePay: 0,
        yearsOfService: 6,
        joiningDate: '2020-02-01',
        status: 'Active',
        createdAt: now,
        updatedAt: now,
      },
    ])
    .onConflictDoNothing();

  // Materials / Yard Stock
  await db
    .insert(s.materials)
    .values([
      {
        id: 'STK-SEED-01',
        projectId: 'PRJ-TAL-HUB',
        itemCode: 'STK-REBAR',
        itemName: 'Fe 550D TMT Rebar (16mm-25mm)',
        spec: 'IS 1786 CRS',
        category: 'Reinforcement Steel',
        unit: 'MT',
        centralYardQty: 240,
        siteAQty: 85,
        siteBQty: 62,
        reorderThreshold: 50,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'STK-SEED-02',
        projectId: 'PRJ-TAL-HUB',
        itemCode: 'STK-CEM-OPC53',
        itemName: 'OPC 53 Grade Bulk Cement',
        spec: 'IS 12269',
        category: 'Cement & Binders',
        unit: 'MT',
        centralYardQty: 180,
        siteAQty: 45,
        siteBQty: 38,
        reorderThreshold: 40,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'STK-SEED-03',
        projectId: 'PRJ-TAL-HUB',
        itemCode: 'STK-MIVAN-PNL',
        itemName: 'Aluminum Formwork Wall Panels',
        spec: '6061-T6 Alloy',
        category: 'Formwork',
        unit: 'Sq.M',
        centralYardQty: 1650,
        siteAQty: 820,
        siteBQty: 440,
        reorderThreshold: 300,
        createdAt: now,
        updatedAt: now,
      },
    ])
    .onConflictDoNothing();

  // CRM Statutory & Rates
  await db
    .insert(s.erpCrmStatutoryConfig)
    .values({
      id: 'DEFAULT',
      gst: 5,
      gstC: 12,
      mclr: 9.0,
      esc: 70,
      regCap: 30000,
      cp: 2.0,
      updatedAt: now,
    })
    .onConflictDoNothing();

  const seedProjRates: Array<[string, string, string, string, string, string, number, number, number, number, number, string]> = [
    ['PR-1', 'PRJ-MUM-POWAI-01', 'Powai', 'Lakeview Residences, Powai', 'S-Ward', 'P51800045101', 39500, 21500, 6, 5, 70, '2027-06-30'],
    ['PR-2', 'PRJ-MUM-ANDHERI-01', 'Andheri W', 'Skyline Towers, Andheri West', 'K/W-Ward', 'P51800045102', 42000, 26200, 6, 5, 45, '2027-12-31'],
    ['PR-3', 'PRJ-MUM-WORLI-200', 'Worli', 'Sea-Face Crest, Worli', 'G/S-Ward', 'P51900045103', 62000, 42500, 6, 5, 95, '2026-12-31'],
    ['PR-4', 'PRJ-THANE-01', 'Thane', 'Ghodbunder Greens, Thane West', 'TMC-Majiwada', 'P51700045104', 15500, 11200, 7, 6, 55, '2027-09-30'],
    ['PR-5', 'PRJ-MUM-BANDRA-01', 'Bandra W', 'Pali Crest Boutique, Bandra West', 'H/W-Ward', 'P51800045105', 68000, 46000, 6, 5, 30, '2028-03-31'],
  ];
  await db
    .insert(s.erpCrmProjectRates)
    .values(
      seedProjRates.map((p) => ({
        id: p[0],
        projectId: p[1],
        name: p[2],
        loc: p[3],
        ward: p[4],
        rera: p[5],
        rate: p[6],
        rr: p[7],
        stM: p[8],
        stF: p[9],
        slabPct: p[10],
        possDate: p[11],
        createdAt: now,
        updatedAt: now,
      }))
    )
    .onConflictDoNothing();

  await db
    .insert(s.erpReProperties)
    .values({
      id: 'PROP-SEED-01',
      projectId: 'PRJ-MUM-WORLI-200',
      propertyCode: 'PROP-WORLI-01',
      propertyName: 'Worli Crest Residence Tower',
      propertyType: 'Luxury High-Rise Residential Tower',
      city: 'Mumbai',
      address: 'Worli Sea Face Road, Lower Parel, Mumbai',
      totalFloors: 45,
      totalUnits: 180,
      totalAreaSqft: 350000,
      reraRegNo: 'P51900048120',
      status: 'Under Construction',
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoNothing();

  const unitCnt = await db.select({ cnt: sql<number>`count(*)::int` }).from(s.erpReUnits);
  if ((unitCnt[0]?.cnt ?? 0) === 0) {
    const ratesMap: Record<string, { pid: string; rate: number }> = {
      Powai: { pid: 'PRJ-MUM-POWAI-01', rate: 39500 },
      'Andheri W': { pid: 'PRJ-MUM-ANDHERI-01', rate: 42000 },
      Worli: { pid: 'PRJ-MUM-WORLI-200', rate: 62000 },
      Thane: { pid: 'PRJ-THANE-01', rate: 15500 },
      'Bandra W': { pid: 'PRJ-MUM-BANDRA-01', rate: 68000 },
    };
    const seedUnits: Array<[string, string, string, number, string, string, number, string, string, string, string]> = [
      ['UN-1001', 'P-0801', 'Powai', 8, 'A', '2 BHK', 750, 'Available', 'Stilt Bay #12', 'Lake View', ''],
      ['UN-1002', 'P-0802', 'Powai', 8, 'A', '2 BHK', 750, 'Booked', 'Stilt Bay #13', 'Lake View', 'Rajesh Mehta'],
      ['UN-1003', 'P-1201', 'Powai', 12, 'A', '3 BHK', 1100, 'Available', 'Podium #31', 'East-West', ''],
      ['UN-1004', 'P-1202', 'Powai', 12, 'A', '3 BHK', 1100, 'On Hold', 'Podium #32', 'Garden', ''],
      ['UN-1005', 'P-1501', 'Powai', 15, 'B', '3 BHK', 1140, 'Booked', 'Podium #44', 'Lake View', ''],
      ['UN-1006', 'A-0501', 'Andheri W', 5, 'T1', '1 BHK', 520, 'Available', 'Stack #04', 'East', ''],
      ['UN-1007', 'A-0502', 'Andheri W', 5, 'T1', '2 BHK', 780, 'Booked', 'Stack #05', 'West', 'Sneha Iyer'],
      ['UN-1008', 'A-0901', 'Andheri W', 9, 'T1', '2 BHK', 780, 'Available', 'Stack #09', 'North-East', ''],
      ['UN-1009', 'A-1102', 'Andheri W', 11, 'T2', '3 BHK', 1050, 'Booked', 'Basement #14', 'City Skyline', ''],
      ['UN-1010', 'A-G01', 'Andheri W', 0, 'Retail', 'Retail Shop', 400, 'Available', 'Visitor Bay', 'Main Road', ''],
      ['UN-1011', 'W-2501', 'Worli', 25, 'Sea', '3 BHK', 1450, 'Available', 'B2 #18', 'Arabian Sea', ''],
      ['UN-1012', 'W-2601', 'Worli', 26, 'Sea', '3 BHK', 1450, 'Booked', 'B2 #19', 'Arabian Sea', 'Ananya Kapoor'],
      ['UN-1013', 'W-3001', 'Worli', 30, 'Sea', '4 BHK', 2100, 'Handover', 'B1 #02 + B1 #03', 'Sea-Link Panoramic', 'Karan Malhotra'],
      ['UN-1014', 'W-3101', 'Worli', 31, 'Sea', '4 BHK', 2100, 'Booked', 'B1 #04 + B1 #05', 'Sea-Link Panoramic', 'Harshvardhan Singhal'],
      ['UN-1015', 'T-0701', 'Thane', 7, 'C', '1 BHK', 430, 'Available', 'Open #08', 'Yeoor Hills', ''],
      ['UN-1016', 'T-0702', 'Thane', 7, 'C', '2 BHK', 640, 'Available', 'Open #09', 'Clubhouse', ''],
      ['UN-1017', 'T-1101', 'Thane', 11, 'C', '2 BHK', 640, 'Booked', 'Podium #21', 'Yeoor Hills', 'Vikram Patil'],
      ['UN-1018', 'T-1402', 'Thane', 14, 'D', '3 BHK', 890, 'On Hold', 'Podium #28', 'Corner', ''],
      ['UN-1019', 'B-0401', 'Bandra W', 4, 'Boutique', '3 BHK', 1320, 'Booked', 'Mechanized #03', 'Tree-lined', 'Farhan Merchant'],
      ['UN-1020', 'B-0701', 'Bandra W', 7, 'Boutique', '4 BHK', 1850, 'Available', 'Mechanized #07', 'Sea Breeze', ''],
    ];
    await db
      .insert(s.erpReUnits)
      .values(
        seedUnits.map((u) => {
          const meta = ratesMap[u[2]];
          return {
            id: u[0],
            projectId: meta.pid,
            propertyCode: `PROP-${u[2].toUpperCase()}`,
            projectName: u[2],
            unitNumber: u[1],
            towerWing: u[4],
            floor: u[3],
            configuration: u[5],
            unitType: u[5],
            carpetSqft: u[6],
            ratePerSqft: meta.rate,
            basePrice: u[6] * meta.rate,
            facing: u[9],
            parking: u[8],
            status: u[7],
            buyerName: u[10],
            createdAt: now,
            updatedAt: now,
          };
        })
      )
      .onConflictDoNothing();
  }

  const clientCnt = await db.select({ cnt: sql<number>`count(*)::int` }).from(s.clients);
  if ((clientCnt[0]?.cnt ?? 0) === 0) {
    const seedCusts = [
      ['CU-1001', 'PRJ-MUM-WORLI-200', 'CU-1001', 'Karan Malhotra', '', 'karan.m@example.in', '+91 98200 99001', 'ABCPM1234K', 'Mumbai', 'Resident', 'Resident', '4821', 'Male', 'Verified', 'Ananya Sharma'],
      ['CU-1002', 'PRJ-MUM-POWAI-01', 'CU-1002', 'Rajesh Mehta', '', 'rajesh.m@example.in', '+91 98200 11234', 'AAEPM5521Q', 'Mumbai', 'Resident', 'Resident', '7733', 'Male', 'Verified', 'Rohan Deshmukh'],
      ['CU-1003', 'PRJ-MUM-ANDHERI-01', 'CU-1003', 'Sneha Iyer', '', 'sneha.i@example.in', '+91 98210 55671', 'BKLPI8812D', 'Pune', 'Resident', 'Resident', '1209', 'Female', 'Verified', 'Priya Kulkarni'],
      ['CU-1004', 'PRJ-THANE-01', 'CU-1004', 'Vikram Patil', '', 'vikram.p@example.in', '+91 99600 77123', 'CDRPP3341L', 'Dubai (NRI)', 'NRI', 'NRI', '9054', 'Male', 'Verified', 'Aditya Shetty'],
      ['CU-1005', 'PRJ-MUM-WORLI-200', 'CU-1005', 'Ananya Kapoor', '', 'ananya.k@example.in', '+91 98190 33210', 'FGHPK7765B', 'London (OCI)', 'OCI', 'OCI', '3318', 'Female', 'Pending Docs', 'Neha Joshi'],
      ['CU-1006', 'PRJ-MUM-BANDRA-01', 'CU-1006', 'Farhan Merchant', '', 'farhan.m@example.in', '+91 98201 77440', 'AAKPM9087R', 'Mumbai', 'Resident', 'Resident', '6190', 'Male', 'Verified', 'Siddharth Menon'],
      ['CU-1007', 'PRJ-MUM-WORLI-200', 'CU-1007', 'Harshvardhan Singhal', '', 'h.singhal@example.in', '+91 98111 65432', 'AABPS4412H', 'Mumbai', 'Resident', 'Resident', '2204', 'Male', 'Verified', 'Neha Joshi'],
    ];
    await db
      .insert(s.clients)
      .values(
        seedCusts.map((c) => ({
          id: c[0],
          projectId: c[1],
          clientCode: c[2],
          name: c[3],
          companyName: c[4],
          email: c[5],
          phone: c[6],
          pan: c[7],
          city: c[8],
          clientType: c[9],
          residencyType: c[10],
          aadhaar4: c[11],
          gender: c[12],
          kyc: c[13],
          assignedRm: c[14],
          status: 'Active',
          createdAt: now,
          updatedAt: now,
        }))
      )
      .onConflictDoNothing();
  }

  const leadCnt = await db.select({ cnt: sql<number>`count(*)::int` }).from(s.leads);
  if ((leadCnt[0]?.cnt ?? 0) === 0) {
    const pIds: Record<string, string> = {
      Powai: 'PRJ-MUM-POWAI-01',
      'Andheri W': 'PRJ-MUM-ANDHERI-01',
      Worli: 'PRJ-MUM-WORLI-200',
      Thane: 'PRJ-THANE-01',
      'Bandra W': 'PRJ-MUM-BANDRA-01',
    };
    const seedLeads: Array<[string, string, string, string, number, string, string, string, string, string, string, string, string]> = [
      ['LD-2001', 'Rajesh Mehta', '+91 98200 11234', 'Powai', 3.1, '2 BHK', '99acres', '', 'Converted', 'Rohan Deshmukh', 'Consent given', 'AFS registration slot at SRO Kurla', '2026-10-10'],
      ['LD-2002', 'Sneha Iyer', '+91 98210 55671', 'Andheri W', 3.4, '2 BHK', 'MagicBricks', '', 'Converted', 'Priya Kulkarni', 'Consent given', 'Collect SBI disbursement docket', '2026-10-15'],
      ['LD-2003', 'Vikram Patil', '+91 99600 77123', 'Thane', 1.1, '2 BHK', 'Channel Partner', 'PropTiger Mumbai (A51800001234)', 'Converted', 'Aditya Shetty', 'Consent given', 'Follow up on Plinth demand overdue', '2026-10-05'],
      ['LD-2004', 'Ananya Kapoor', '+91 98190 33210', 'Worli', 9.5, '3 BHK', 'Meta Ads', '', 'Converted', 'Neha Joshi', 'Consent given', 'Accounts approval & e-SBTR stamp duty', '2026-11-01'],
      ['LD-2005', 'Imran Sheikh', '+91 90040 88765', 'Powai', 2.95, '2 BHK', 'Website', '', 'Negotiation', 'Rohan Deshmukh', 'Consent given', 'Floor rise waiver approval for P-0801', '2026-11-24'],
      ['LD-2006', 'Deepa Nair', '+91 98330 41290', 'Andheri W', 2.25, '1 BHK', 'Housing.com', '', 'Qualified', 'Priya Kulkarni', 'Consent given', 'Share revised cost sheet for A-0501', '2026-11-25'],
      ['LD-2007', 'Farhan Merchant', '+91 98201 77440', 'Bandra W', 9.2, '3 BHK', 'Channel Partner', 'Knight Frank India (A51900009988)', 'Converted', 'Siddharth Menon', 'Consent given', 'Plinth milestone demand due', '2026-10-28'],
      ['LD-2008', 'Dr. Kavita Gokhale', '+91 98690 22311', 'Powai', 4.4, '3 BHK', 'Referral', '', 'Visit Scheduled', 'Aditya Shetty', 'Consent given', 'Show flat visit P-1201 Sunday 11:30 AM', '2026-11-27'],
      ['LD-2009', 'Harshvardhan Singhal', '+91 98111 65432', 'Worli', 13.5, '4 BHK', 'Channel Partner', 'Sothebys Realty (A51900004411)', 'Converted', 'Neha Joshi', 'Consent given', 'Final finishing demand & snag inspection', '2026-08-14'],
      ['LD-2010', 'Nilesh Sawant', '+91 97690 11009', 'Thane', 1.45, '3 BHK', 'Walk-in', '', 'New', 'Unassigned', 'Not verified', 'Assign executive & verify DND', '2026-11-29'],
    ];
    await db
      .insert(s.leads)
      .values(
        seedLeads.map((l) => ({
          id: l[0],
          projectId: pIds[l[3]] || 'PRJ-MUM-WORLI-200',
          leadCode: l[0],
          buyerName: l[1],
          phone: l[2],
          email: '',
          isNri: l[1].includes('Vikram') || l[1].includes('Ananya') ? 1 : 0,
          source: l[6],
          budgetCr: l[4],
          preferredUnitType: l[5],
          stage: l[8],
          assignedRm: l[9],
          lastContacted: l[12],
          projectName: l[3],
          cpName: l[7],
          dnd: l[10],
          nextAction: l[11],
          createdAt: now,
          updatedAt: now,
        }))
      )
      .onConflictDoNothing();
  }

  const followupCnt = await db.select({ cnt: sql<number>`count(*)::int` }).from(s.erpCrmFollowups);
  if ((followupCnt[0]?.cnt ?? 0) === 0) {
    const seedTasks = [
      ['TK-1001', 'PRJ-MUM-POWAI-01', 'TK-1001', 'LD-2005', 'Imran Sheikh', 'Imran Sheikh', 'Negotiation call – floor rise & parking waiver', 'Price Negotiation', '2026-11-30', 'Negotiation call – floor rise & parking waiver'],
      ['TK-1002', 'PRJ-MUM-POWAI-01', 'TK-1002', 'LD-2008', 'Dr. Kavita Gokhale', 'Dr. Kavita Gokhale', 'Powai Lakeview show flat visit (P-1201)', 'Site Visit', '2026-12-03', 'Powai Lakeview show flat visit (P-1201)'],
      ['TK-1003', 'PRJ-MUM-ANDHERI-01', 'TK-1003', 'LD-2006', 'Deepa Nair', 'Deepa Nair', 'WhatsApp revised cost sheet A-0501', 'WhatsApp', '2026-11-29', 'WhatsApp revised cost sheet A-0501'],
      ['TK-1004', 'PRJ-THANE-01', 'TK-1004', 'LD-2003', 'Vikram Patil', 'Vikram Patil', 'Overdue Plinth demand follow-up (DEM-405)', 'Phone Call', '2026-11-28', 'Overdue Plinth demand follow-up (DEM-405)'],
      ['TK-1005', 'PRJ-MUM-ANDHERI-01', 'TK-1005', 'LD-2002', 'Sneha Iyer', 'Sneha Iyer', 'Collect SBI NOC & Tripartite Agreement', 'Document Collection', '2026-12-02', 'Collect SBI NOC & Tripartite Agreement'],
    ];
    await db
      .insert(s.erpCrmFollowups)
      .values(
        seedTasks.map((t) => ({
          id: t[0],
          projectId: t[1],
          followupCode: t[2],
          leadId: t[3],
          buyerName: t[4],
          leadName: t[5],
          title: t[6],
          channel: t[7],
          scheduledDate: t[8],
          notes: t[9],
          status: 'Scheduled',
          done: 'No',
          createdAt: now,
          updatedAt: now,
        }))
      )
      .onConflictDoNothing();
  }

  const quoteCnt = await db.select({ cnt: sql<number>`count(*)::int` }).from(s.quotations);
  if ((quoteCnt[0]?.cnt ?? 0) === 0) {
    await db
      .insert(s.quotations)
      .values([
        {
          id: 'QT-901',
          projectId: 'PRJ-MUM-POWAI-01',
          quoteNo: 'QT-901',
          buyerName: 'Imran Sheikh',
          unitNumber: 'P-0801',
          baseAgreementValue: 30025000,
          stampDutyPct: 6,
          registrationFee: 30000,
          gstPct: 5,
          discountAmount: 250000,
          validUntil: '2026-12-15',
          status: 'Pending Approval',
          quoteDate: '2026-11-26',
          gender: 'Joint (M+F)',
          floorRise: 200,
          parking: 500000,
          otherCharges: 350000,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: 'QT-902',
          projectId: 'PRJ-MUM-ANDHERI-01',
          quoteNo: 'QT-902',
          buyerName: 'Deepa Nair',
          unitNumber: 'A-0501',
          baseAgreementValue: 22140000,
          stampDutyPct: 5,
          registrationFee: 30000,
          gstPct: 5,
          discountAmount: 100000,
          validUntil: '2026-12-15',
          status: 'Approved',
          quoteDate: '2026-11-27',
          gender: 'Female',
          floorRise: 0,
          parking: 400000,
          otherCharges: 275000,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: 'QT-903',
          projectId: 'PRJ-MUM-POWAI-01',
          quoteNo: 'QT-903',
          buyerName: 'Dr. Kavita Gokhale',
          unitNumber: 'P-1201',
          baseAgreementValue: 44590000,
          stampDutyPct: 5,
          registrationFee: 30000,
          gstPct: 5,
          discountAmount: 0,
          validUntil: '2026-12-20',
          status: 'Draft',
          quoteDate: '2026-11-28',
          gender: 'Female',
          floorRise: 400,
          parking: 700000,
          otherCharges: 450000,
          createdAt: now,
          updatedAt: now,
        },
      ])
      .onConflictDoNothing();
  }

  const seedBookings: Array<[string, string, string, string, string, string, number, number, string, string, number, string, string, string, string, string]> = [
    ['BK-700', 'PRJ-MUM-WORLI-200', '2026-06-10', 'Karan Malhotra', 'Ritu Malhotra', 'W-3001', 130200000, 130200000, 'Home loan', 'HDFC Bank', 80000000, 'Registered at SRO', 'Yes', 'AFS_W3001_Reg.pdf', 'P51900045103', 'ABCPM1234K'],
    ['BK-701', 'PRJ-MUM-POWAI-01', '2026-10-18', 'Rajesh Mehta', 'Pooja Mehta', 'P-0802', 29625000, 2962500, 'Self-funded', '', 0, 'Under Legal Review', 'Yes', 'AFS_P0802_Draft.docx', 'P51800045101', 'AAEPM5521Q'],
    ['BK-702', 'PRJ-MUM-ANDHERI-01', '2026-10-22', 'Sneha Iyer', '—', 'A-0502', 32760000, 3276000, 'Home loan', 'SBI Home Loans', 24000000, 'Stamp Duty Paid (e-SBTR)', 'Yes', 'eSBTR_A0502.pdf', 'P51800045102', 'BKLPI8812D'],
    ['BK-703', 'PRJ-THANE-01', '2026-10-12', 'Vikram Patil', 'Meera Patil', 'T-1101', 9920000, 2976000, 'Home loan', 'ICICI Bank', 7500000, 'Registered at SRO', 'Yes', 'AFS_T1101_Reg.pdf', 'P51700045104', 'CDRPP3341L'],
    ['BK-704', 'PRJ-MUM-WORLI-200', '2026-11-05', 'Ananya Kapoor', '—', 'W-2601', 89900000, 13485000, 'Self-funded', '', 0, 'Draft Prepared', 'No', '', 'P51900045103', 'FGHPK7765B'],
    ['BK-705', 'PRJ-MUM-BANDRA-01', '2026-10-30', 'Farhan Merchant', 'Zoya Merchant', 'B-0401', 89760000, 26928000, 'Home loan', 'Axis Bank', 60000000, 'Registered at SRO', 'Yes', 'AFS_B0401_Reg.pdf', 'P51800045105', 'AAKPM9087R'],
    ['BK-706', 'PRJ-MUM-WORLI-200', '2026-08-20', 'Harshvardhan Singhal', 'Nandini Singhal', 'W-3101', 130200000, 117180000, 'Home loan', 'Kotak Mahindra', 90000000, 'Registered at SRO', 'Yes', 'AFS_W3101_Reg.pdf', 'P51900045103', 'AABPS4412H'],
  ];
  await db
    .insert(s.erpCrmBookings)
    .values(
      seedBookings.map((b) => ({
        id: b[0],
        projectId: b[1],
        bookingNo: b[0],
        bookingDate: b[2],
        customer: b[3],
        coApplicant: b[4],
        unitNumber: b[5],
        av: b[6],
        paid: b[7],
        fund: b[8],
        bank: b[9],
        loan: b[10],
        afs: b[11],
        approved: b[12],
        draftFile: b[13],
        mahaReraRegNo: b[14],
        panNo: b[15],
        kycVerified: 1,
        aadhaarUploaded: 1,
        panUploaded: 1,
        createdAt: now,
        updatedAt: now,
      }))
    )
    .onConflictDoNothing();

  const seedLoans: Array<[string, string, string, string, string, string, string, number, number, string, string, string]> = [
    ['LN-301', 'PRJ-MUM-WORLI-200', 'BK-700', 'Karan Malhotra', 'W-3001', 'HDFC Bank', 'HDFC Direct Worli', 80000000, 80000000, 'Issued', 'Executed', 'Fully Disbursed'],
    ['LN-302', 'PRJ-MUM-ANDHERI-01', 'BK-702', 'Sneha Iyer', 'A-0502', 'SBI Home Loans', 'SBI RACPC Andheri', 24000000, 0, 'Issued', 'Signed', 'Sanctioned'],
    ['LN-303', 'PRJ-THANE-01', 'BK-703', 'Vikram Patil', 'T-1101', 'ICICI Bank', 'ICICI NRI Desk', 7500000, 1984000, 'Issued', 'Executed', 'Part Disbursed'],
    ['LN-304', 'PRJ-MUM-BANDRA-01', 'BK-705', 'Farhan Merchant', 'B-0401', 'Axis Bank', 'Axis BKC Home Hub', 60000000, 17952000, 'Issued', 'Executed', 'Part Disbursed'],
    ['LN-305', 'PRJ-MUM-WORLI-200', 'BK-706', 'Harshvardhan Singhal', 'W-3101', 'Kotak Mahindra', 'Kotak Private BKC', 90000000, 81000000, 'Issued', 'Executed', 'Part Disbursed'],
  ];
  await db
    .insert(s.erpCrmLoans)
    .values(
      seedLoans.map((ln) => ({
        id: ln[0],
        projectId: ln[1],
        bookingId: ln[2],
        customer: ln[3],
        unitNumber: ln[4],
        bank: ln[5],
        dsa: ln[6],
        sanctioned: ln[7],
        disbursed: ln[8],
        noc: ln[9],
        tripartite: ln[10],
        status: ln[11],
        createdAt: now,
        updatedAt: now,
      }))
    )
    .onConflictDoNothing();

  const colCnt = await db.select({ cnt: sql<number>`count(*)::int` }).from(s.erpCrmTransactions);
  if ((colCnt[0]?.cnt ?? 0) === 0) {
    const seedCols: Array<[string, string, string, string, string, string, number, number, string, string, string, string, string, string, string]> = [
      ['DEM-401', 'PRJ-MUM-POWAI-01', 'BK-701', 'Rajesh Mehta', 'P-0802', 'Booking Amount', 2962500, 2962500, 'NEFT/RTGS', 'HDFC Bank', '2026-10-25', 'Verified', 'HDFCR52026101801', 'hdfc_adv_701.pdf', 'Powai'],
      ['DEM-402', 'PRJ-MUM-ANDHERI-01', 'BK-702', 'Sneha Iyer', 'A-0502', 'Booking Amount', 3276000, 0, 'UPI', 'SBI', '2026-10-29', 'Pending Verification', 'UPI-6120-4417', 'upi_scr.jpg', 'Andheri W'],
      ['DEM-403', 'PRJ-THANE-01', 'BK-703', 'Vikram Patil', 'T-1101', 'On Registration of Agreement for Sale', 1984000, 1984000, 'Home loan disbursement', 'ICICI Bank', '2026-11-12', 'Verified', 'ICICI-HL-88231', 'icici_disb.pdf', 'Thane'],
      ['DEM-404', 'PRJ-MUM-WORLI-200', 'BK-704', 'Ananya Kapoor', 'W-2601', 'Booking Amount', 13485000, 13485000, 'NEFT/RTGS', 'Axis Bank', '2026-11-12', 'Verified', 'AXISR5202611050', 'axis_neft.pdf', 'Worli'],
      ['DEM-405', 'PRJ-THANE-01', 'BK-703', 'Vikram Patil', 'T-1101', 'Completion of Plinth & Foundation', 1488000, 0, '', '', '2026-11-15', 'Demand Raised', '', '', 'Thane'],
      ['DEM-406', 'PRJ-MUM-ANDHERI-01', 'BK-702', 'Sneha Iyer', 'A-0502', 'On Registration of Agreement for Sale', 6552000, 0, '', '', '2026-12-15', 'Demand Raised', '', '', 'Andheri W'],
      ['DEM-407', 'PRJ-MUM-BANDRA-01', 'BK-705', 'Farhan Merchant', 'B-0401', 'On Registration of Agreement for Sale', 17952000, 17952000, 'Home loan disbursement', 'Axis Bank', '2026-11-18', 'Verified', 'AXIS-HL-99210', 'axis_tranche1.pdf', 'Bandra W'],
      ['DEM-408', 'PRJ-MUM-WORLI-200', 'BK-706', 'Harshvardhan Singhal', 'W-3101', 'External Plumbing & Terrace Waterproofing', 6510000, 0, '', '', '2026-11-10', 'Demand Raised', '', '', 'Worli'],
    ];
    await db
      .insert(s.erpCrmTransactions)
      .values(
        seedCols.map((c) => ({
          id: c[0],
          projectId: c[1],
          demandNo: c[0],
          bookingNo: c[2],
          buyerName: c[3],
          unitNumber: c[4],
          milestoneName: c[5],
          milestonePct: 10,
          demandAmount: c[6],
          receivedAmount: c[7],
          paymentMode: c[8],
          bankName: c[9],
          dueDate: c[10],
          status: c[11],
          txnRef: c[12],
          proofFile: c[13],
          projectName: c[14],
          createdAt: now,
          updatedAt: now,
        }))
      )
      .onConflictDoNothing();
  }

  await db
    .insert(s.erpCrmHandovers)
    .values([
      {
        id: 'HO-1001',
        projectId: 'PRJ-MUM-WORLI-200',
        unitNumber: 'W-3001',
        customer: 'Karan Malhotra',
        dues: 'Cleared (TDS 26QB proof received)',
        oc: 'Received',
        elec: 'Meter Installed',
        fire: 'NOC Issued',
        status: 'Ready for Possession',
        keyHandoverDate: '2026-12-05',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'HO-1002',
        projectId: 'PRJ-MUM-WORLI-200',
        unitNumber: 'W-3101',
        customer: 'Harshvardhan Singhal',
        dues: 'Pending',
        oc: 'Applied to BMC',
        elec: 'Applied',
        fire: 'NOC Issued',
        status: 'Not Ready',
        keyHandoverDate: 'Target Dec 2026',
        createdAt: now,
        updatedAt: now,
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(s.erpCrmTickets)
    .values([
      {
        id: 'TCK-501',
        projectId: 'PRJ-MUM-WORLI-200',
        ticketNo: 'TCK-501',
        unitNumber: 'W-3001',
        customer: 'Karan Malhotra',
        cat: 'Waterproofing / Seepage',
        desc: 'Damp patch on master bedroom external wall post-monsoon',
        staff: 'Santosh Pawar (QA/QC Civil)',
        reportedDate: '2026-10-25',
        priority: 'Urgent',
        status: 'In Progress',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'TCK-502',
        projectId: 'PRJ-MUM-WORLI-200',
        ticketNo: 'TCK-502',
        unitNumber: 'W-3001',
        customer: 'Karan Malhotra',
        cat: 'Electrical',
        desc: 'Video door phone intercom audio static in lobby',
        staff: 'Mahesh Jadhav (MEP)',
        reportedDate: '2026-11-22',
        priority: 'Normal',
        status: 'Open',
        createdAt: now,
        updatedAt: now,
      },
    ])
    .onConflictDoNothing();

  // Green Valley Township Buildings, Tasks, Snapshots, Documents, Budgets & BIM model
  const gvBuildings: Array<[string, string, string, number, number, number, string, string]> = [
    ['BLD-A', 'Building A (Maple Tower)', 'Apartment Tower (G+10)', -44, -34, 88, 'In Progress', '4 Units/Floor · 44 Apartments'],
    ['BLD-B', 'Building B (Oak Tower)', 'Apartment Tower (G+10)', 0, -36, 74, 'In Progress', '4 Units/Floor · 44 Apartments'],
    ['BLD-C', 'Building C (Cedar Tower)', 'Apartment Tower (G+10)', 44, -34, 62, 'In Progress', '4 Units/Floor · 44 Apartments'],
    ['BLD-D', 'Building D (Pine Tower)', 'Apartment Tower (G+10)', -44, 34, 48, 'Delayed', '4 Units/Floor · 44 Apartments · MEP Sleeve Hold'],
    ['BLD-E', 'Building E (Birch Tower)', 'Apartment Tower (G+10)', 0, 36, 36, 'In Progress', '4 Units/Floor · 44 Apartments'],
    ['BLD-F', 'Building F (Willow Tower)', 'Apartment Tower (G+10)', 44, 34, 18, 'Critical', '4 Units/Floor · 44 Apartments · Slab Pour Cube Review'],
  ];
  await db
    .insert(s.projectBuildings)
    .values(
      gvBuildings.map((b) => ({
        id: `PRJ-SAMS-GV-001-${b[0]}`,
        projectId: 'PRJ-SAMS-GV-001',
        buildingCode: b[0],
        name: b[1],
        buildingType: b[2],
        floors: 11,
        basements: 1,
        apartmentsPerFloor: 4,
        positionX: b[3],
        positionZ: b[4],
        widthM: 22,
        depthM: 16,
        floorHeightM: 3.2,
        progressPct: b[5],
        status: b[6],
        metadataJson: JSON.stringify({ summary: b[7], isIllustrative: true }),
        createdAt: now,
        updatedAt: now,
      }))
    )
    .onConflictDoNothing();

  const gvTaskCnt = await db
    .select({ cnt: sql<number>`count(*)::int` })
    .from(s.tasks)
    .where(eq(s.tasks.projectId, 'PRJ-SAMS-GV-001'));
  if ((gvTaskCnt[0]?.cnt ?? 0) === 0) {
    const seedGVTasks: Array<[string, string, string, string, string, string, string, string, string, string, string, string, string, string, number, number, string, string, number]> = [
      ['TSK-GV-01', 'GV-TSK-101', 'PRJ-SAMS-GV-001-BLD-A', 'PRJ-SAMS-GV-001-F-8', 'PRJ-SAMS-GV-001-F-8-EL-FACADE', 'Building A · Floor 8 Glazing', 'Building A Level 8 Facade Curtain Wall & Balcony Railings', 'Install anodized aluminium window frames and toughened balcony glass across all 4 apartments on Floor 8.', 'Engineering & Technical', 'Sandeep Kulkarni', 'High', '2026-11-05', '2026-12-08', 'In Progress', 4200000, 3150000, '[]', JSON.stringify([{ author: 'Anil Deshpande', text: 'West elevation mullions completed; balcony SS shoe alignment verified.', at: '2026-11-28' }]), 75],
      ['TSK-GV-02', 'GV-TSK-102', 'PRJ-SAMS-GV-001-BLD-B', 'PRJ-SAMS-GV-001-F-6', 'PRJ-SAMS-GV-001-F-6-EL-ELECTRICAL', 'Building B · Floor 6 DB Risers', 'Building B Floor 6 Electrical Shaft Busbar & Conduiting', 'Complete 3-phase rising mains and apartment DB distribution rough-in.', 'Site Operations', 'Anil Deshpande', 'Medium', '2026-11-12', '2026-12-12', 'In Progress', 1850000, 1100000, JSON.stringify(['TSK-GV-01']), '[]', 60],
      ['TSK-GV-03', 'GV-TSK-103', 'PRJ-SAMS-GV-001-BLD-D', 'PRJ-SAMS-GV-001-F-4', 'PRJ-SAMS-GV-001-F-4-EL-PLUMBING', 'Building D · Floor 4 PHE Shaft', 'Resolve Building D Floor 4 Fire & PHE Core Sleeve Clash', 'Coordinate core-cut clearance before concrete pour clearance is signed by QA/QC.', 'QA/QC & HSE', 'Dr. Kavita Joshi', 'Critical', '2026-11-18', '2026-12-02', 'Blocked', 950000, 380000, '[]', JSON.stringify([{ author: 'Dr. Kavita Joshi', text: 'RFI-042 open with structural consultant for sleeve strengthening.', at: '2026-11-25' }]), 35],
      ['TSK-GV-04', 'GV-TSK-104', 'PRJ-SAMS-GV-001-BLD-F', 'PRJ-SAMS-GV-001-F-2', 'PRJ-SAMS-GV-001-F-2-EL-SLAB', 'Building F · Floor 2 Slab', 'Building F Floor 2 M45 Concrete Cube 28-Day Test & De-shuttering', 'Verify IS 516 28-day compressive strength >= 45 MPa before stripping props.', 'QA/QC & HSE', 'Dr. Kavita Joshi', 'Critical', '2026-11-20', '2026-12-06', 'Review', 2800000, 2600000, '[]', '[]', 85],
      ['TSK-GV-05', 'GV-TSK-105', 'VILLAS-ZONE', '', '', 'Villas 01–12 Cluster', 'Independent Villas (1–6) Pitched Roof Truss & Terrace Waterproofing', 'Install sloped clay-tile roofing and elastomeric membrane across East Villa row.', 'Site Operations', 'Anil Deshpande', 'Medium', '2026-11-10', '2026-12-18', 'In Progress', 6400000, 4100000, '[]', '[]', 68],
      ['TSK-GV-06', 'GV-TSK-106', 'CLUBHOUSE-ZONE', '', '', 'Clubhouse & Swimming Pool', 'Clubhouse Filtration Plant & Infinity Pool Waterproof Tiling', 'Pressure test pool surge tank piping and complete glass mosaic laying.', 'Procurement & Supply Chain', 'Vikramjit Bedi', 'High', '2026-11-15', '2026-12-22', 'In Progress', 5200000, 2400000, '[]', '[]', 45],
      ['TSK-GV-07', 'GV-TSK-107', 'INFRA-ROADS', '', '', 'Internal Roads & Solar Streetlights', 'Central Boulevard Concrete Paving & 48 LED Solar Streetlight Poles', 'Complete M40 PQC road surface, pedestrian curbs, and feeder trenching.', 'Site Operations', 'Anil Deshpande', 'Low', '2026-12-01', '2027-01-15', 'Pending', 7800000, 0, JSON.stringify(['TSK-GV-03']), '[]', 10],
      ['TSK-GV-08', 'GV-TSK-108', 'GARDEN-ZONE', '', '', 'Central Garden & Jogging Track', 'Central Landscaped Garden Topsoil Grading & Kids Play Equipment Anchor', 'Pour EPDM shock-pad sub-base for children playground and 600m jogging loop.', 'Real Estate CRM', 'Meenakshi Iyer', 'Medium', '2026-12-04', '2027-01-20', 'Pending', 3900000, 0, JSON.stringify(['TSK-GV-06']), '[]', 0],
    ];
    await db
      .insert(s.tasks)
      .values(
        seedGVTasks.map((t) => ({
          id: t[0],
          taskCode: t[1],
          projectId: 'PRJ-SAMS-GV-001',
          buildingId: t[2],
          floorId: t[3],
          elementId: t[4],
          elementLabel: t[5],
          title: t[6],
          description: t[7],
          department: t[8],
          assignedEmployee: t[9],
          priority: t[10],
          startDate: t[11],
          dueDate: t[12],
          status: t[13],
          estimatedCost: t[14],
          actualCost: t[15],
          dependenciesJson: t[16],
          attachmentsJson: '[]',
          commentsJson: t[17],
          completionPct: t[18],
          createdAt: now,
          updatedAt: now,
        }))
      )
      .onConflictDoNothing();
  }

  const snapCnt = await db
    .select({ cnt: sql<number>`count(*)::int` })
    .from(s.bimProgressSnapshots)
    .where(eq(s.bimProgressSnapshots.projectId, 'PRJ-SAMS-GV-001'));
  if ((snapCnt[0]?.cnt ?? 0) === 0) {
    const snapshots: Array<[string, string, string, string, number, number, Record<string, number>, string]> = [
      ['SNP-GV-Q1', 'Q1 2026 · Excavation & Substructure', '2026-03-31', 'Rajesh Sharma', 18, 20, { 'BLD-A': 32, 'BLD-B': 26, 'BLD-C': 20, 'BLD-D': 14, 'BLD-E': 10, 'BLD-F': 6 }, 'Illustrative baseline: pile caps & basement rafts for Buildings A–D.'],
      ['SNP-GV-Q2', 'Q2 2026 · Lower Superstructure & Villas', '2026-06-30', 'Anil Deshpande', 32, 35, { 'BLD-A': 52, 'BLD-B': 44, 'BLD-C': 36, 'BLD-D': 28, 'BLD-E': 20, 'BLD-F': 10 }, 'Illustrative Q2 milestone: Buildings A–C podium & typical floors up to L4.'],
      ['SNP-GV-Q3', 'Q3 2026 · Mid-Rise & Clubhouse Shell', '2026-09-30', 'Anil Deshpande', 44, 48, { 'BLD-A': 72, 'BLD-B': 60, 'BLD-C': 49, 'BLD-D': 39, 'BLD-E': 28, 'BLD-F': 14 }, 'Illustrative Q3 milestone: Clubhouse RCC roof cast; Villas 1–6 brickwork complete.'],
      ['SNP-GV-CUR', 'Current · Nov 2026 Live Twin', '2026-11-25', 'SAMS Live Sync', 54, 57, { 'BLD-A': 88, 'BLD-B': 74, 'BLD-C': 62, 'BLD-D': 48, 'BLD-E': 36, 'BLD-F': 18 }, 'Illustrative active status: Building A topping out; Building D/F monitored holds.'],
    ];
    await db
      .insert(s.bimProgressSnapshots)
      .values(
        snapshots.map((sn) => ({
          id: sn[0],
          projectId: 'PRJ-SAMS-GV-001',
          snapshotLabel: sn[1],
          recordedAt: sn[2],
          recordedBy: sn[3],
          overallPct: sn[4],
          plannedPct: sn[5],
          buildingStatesJson: JSON.stringify(sn[6]),
          floorStatesJson: '{}',
          notes: sn[7],
        }))
      )
      .onConflictDoNothing();
  }

  const docCnt = await db
    .select({ cnt: sql<number>`count(*)::int` })
    .from(s.projectDocuments)
    .where(eq(s.projectDocuments.projectId, 'PRJ-SAMS-GV-001'));
  if ((docCnt[0]?.cnt ?? 0) === 0) {
    await db
      .insert(s.projectDocuments)
      .values([
        {
          id: 'PDOC-GV-01',
          projectId: 'PRJ-SAMS-GV-001',
          docCode: 'GV-MP-101',
          title: 'Township Master Site Plan (Illustrative)',
          category: 'Site Masterplan',
          fileName: 'SAMS_Green_Valley_Masterplan_Rev2.dxf',
          storedPath: '',
          mimeType: 'application/dxf',
          fileSizeBytes: 2480000,
          revision: 'Rev 02',
          uploadedBy: 'Sandeep Kulkarni',
          notes: '6 Towers + 12 Villas + Central Garden & 12m Roads',
          approvalStatus: 'Approved',
          createdAt: now,
          updatedAt: now,
        },
        {
          id: 'PDOC-GV-02',
          projectId: 'PRJ-SAMS-GV-001',
          docCode: 'GV-ARC-204',
          title: 'Building A–F Typical G+10 Floor Plan',
          category: 'Architectural Floor Plan',
          fileName: 'GreenValley_Towers_AF_FloorPlan.pdf',
          storedPath: '',
          mimeType: 'application/pdf',
          fileSizeBytes: 4120000,
          revision: 'Rev 03',
          uploadedBy: 'Sandeep Kulkarni',
          notes: '4 Apartments per floor architectural layout',
          approvalStatus: 'Approved',
          createdAt: now,
          updatedAt: now,
        },
      ])
      .onConflictDoNothing();
  }

  // Project budgets baseline for Green Valley
  await db
    .insert(s.projectBudgets)
    .values([
      {
        id: 'BDG-GV-CIV',
        projectId: 'PRJ-SAMS-GV-001',
        budgetCode: 'GV-CIV-01',
        fiscalYear: 'FY 2026-27',
        category: 'Civil & RCC Superstructure',
        wbsCode: 'WBS-02',
        approvedAmount: 1656000000,
        revisedAmount: 1690000000,
        committedAmount: 1120000000,
        spentAmount: 940000000,
        currency: 'INR',
        status: 'Active',
        notes: 'RCC Towers A–F & Villas structural package',
        approvedBy: 'Rajesh Sharma',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'BDG-GV-MEP',
        projectId: 'PRJ-SAMS-GV-001',
        budgetCode: 'GV-MEP-02',
        fiscalYear: 'FY 2026-27',
        category: 'MEP, Elevators & Utilities',
        wbsCode: 'WBS-04',
        approvedAmount: 828000000,
        revisedAmount: 828000000,
        committedAmount: 540000000,
        spentAmount: 425000000,
        currency: 'INR',
        status: 'Active',
        notes: 'Lifts, STP/WTP, HV substation & HVAC risers',
        approvedBy: 'CA Neha Chawla',
        createdAt: now,
        updatedAt: now,
      },
    ])
    .onConflictDoNothing();
}

async function migrateFromLegacySqlite(now: string) {
  if (!fs.existsSync(DB_FILE)) return;
  let sqlite: DatabaseSync | null = null;
  try {
    sqlite = new DatabaseSync(DB_FILE, { readOnly: true });
  } catch {
    return;
  }

  try {
    // 1. Roles, Departments, Modules, Permissions
    const rolesRows = safeAllSqlite(sqlite, 'roles');
    if (rolesRows.length) {
      await db
        .insert(s.roles)
        .values(
          rolesRows.map((r) => ({
            id: String(r.id),
            name: String(r.name),
            slug: String(r.slug),
            description: String(r.description || ''),
            isSystem: Number(r.is_system || 0),
            isSuperAdmin: Number(r.is_super_admin || 0),
            createdAt: String(r.created_at || now),
            updatedAt: String(r.updated_at || now),
          }))
        )
        .onConflictDoNothing();
    }

    const deptRows = safeAllSqlite(sqlite, 'departments');
    if (deptRows.length) {
      await db
        .insert(s.departments)
        .values(
          deptRows.map((d) => ({
            id: String(d.id),
            name: String(d.name),
            code: String(d.code),
            headName: String(d.head_name || ''),
            description: String(d.description || ''),
            createdAt: String(d.created_at || now),
          }))
        )
        .onConflictDoNothing();
    }

    // 2. Projects Registry -> projects
    const sqliteProjs = safeAllSqlite(sqlite, 'projects_registry');
    if (sqliteProjs.length) {
      await db
        .insert(s.projects)
        .values(
          sqliteProjs.map((p) => ({
            id: String(p.id),
            code: String(p.code),
            name: String(p.name),
            city: String(p.city || 'Mumbai'),
            location: String(p.location || p.city || 'India'),
            siteName: String(p.site_name || `${p.name} Site`),
            status: String(p.status || 'On Track'),
            progress: Number(p.progress || 0),
            workforceCount: Number(p.workforce_count || 0),
            pendingApprovalsCount: Number(p.pending_approvals_count || 0),
            isCustom: Number(p.is_custom || 0),
            latitude: p.latitude !== null && p.latitude !== undefined ? Number(p.latitude) : null,
            longitude: p.longitude !== null && p.longitude !== undefined ? Number(p.longitude) : null,
            formattedAddress: p.formatted_address ? String(p.formatted_address) : null,
            placeId: p.place_id ? String(p.place_id) : null,
            geofenceRadiusM: Number(p.geofence_radius_m || 350),
            geocodedAt: p.geocoded_at ? String(p.geocoded_at) : null,
            type: String(p.type || ''),
            configuration: String(p.configuration || ''),
            buaSqm: Number(p.bua_sqm || 0),
            floors: Number(p.floors || 0),
            basements: Number(p.basements || 0),
            durationMonths: Number(p.duration_months || 0),
            currentMonth: Number(p.current_month || 0),
            startDate: String(p.start_date || ''),
            targetDate: String(p.target_date || ''),
            baselineBudget: Number(p.baseline_budget || 0),
            actualCost: Number(p.actual_cost || 0),
            controlMode: String(p.control_mode || ''),
            grade: String(p.grade || ''),
            workDaysPerWeek: Number(p.work_days_per_week || 6),
            category: String(p.category || ''),
            clientName: String(p.client_name || ''),
            clientId: String(p.client_id || ''),
            projectManager: String(p.project_manager || ''),
            department: String(p.department || 'Executive & PMO'),
            priority: String(p.priority || 'High'),
            description: String(p.description || ''),
            siteAddress: String(p.site_address || ''),
            landAreaSqm: Number(p.land_area_sqm || 0),
            constructionAreaSqm: Number(p.construction_area_sqm || 0),
            numBuildings: Number(p.num_buildings || 1),
            numBlocks: Number(p.num_blocks || 1),
            numApartments: Number(p.num_apartments || 0),
            numVillas: Number(p.num_villas || 0),
            parkingCapacity: Number(p.parking_capacity || 0),
            landscapeAreaSqm: Number(p.landscape_area_sqm || 0),
            roadInfraDetails: String(p.road_infra_details || ''),
            scope: String(p.scope || ''),
            specifications: String(p.specifications || ''),
            customFieldsJson: String(p.custom_fields_json || '{}'),
            assignedEmployeesJson: String(p.assigned_employees_json || '[]'),
            isIllustrative: Number(p.is_illustrative || 0),
            isTownship: Number(p.is_township || 0),
            createdAt: String(p.updated_at || now),
            updatedAt: String(p.updated_at || now),
          }))
        )
        .onConflictDoNothing();
    }

    const validProjRows = await db.select({ id: s.projects.id }).from(s.projects);
    const validProjectIds = new Set(validProjRows.map((p) => p.id));
    const optProjFk = (val: unknown): string | null => {
      const clean = sanitizeFk(val);
      return clean && validProjectIds.has(clean) ? clean : null;
    };
    const reqProjFk = (val: unknown): string | null => {
      const clean = sanitizeFk(val);
      return clean && validProjectIds.has(clean) ? clean : null;
    };

    // 3. Users, Employees, Admin Accounts
    const sqliteUsers = safeAllSqlite(sqlite, 'users');
    for (const u of sqliteUsers) {
      const exists = await db
        .select({ id: s.users.id })
        .from(s.users)
        .where(
          or(
            eq(s.users.id, String(u.id)),
            sql`LOWER(${s.users.email}) = LOWER(${String(u.email)})`,
            sql`LOWER(${s.users.username}) = LOWER(${String(u.username)})`
          )
        )
        .limit(1);
      if (exists.length) continue;

      await db
        .insert(s.users)
        .values({
          id: String(u.id),
          username: String(u.username),
          email: String(u.email).toLowerCase(),
          fullName: String(u.full_name || u.username),
          passwordSalt: String(u.password_salt || ''),
          passwordHash: String(u.password_hash || ''),
          roleId: String(u.role_id || 'ROLE-EMPLOYEE'),
          roleName: String(u.role_name || 'Employee'),
          organization: String(u.organization || "SAM'S Solution India"),
          city: String(u.city || 'Mumbai'),
          phone: String(u.phone || ''),
          empCode: String(u.emp_code || ''),
          designation: String(u.designation || ''),
          reraSignatoryId: String(u.rera_signatory_id || ''),
          bio: String(u.bio || ''),
          status: String(u.status || 'Active'),
          accountCompleted: Number(u.account_completed ?? 1),
          isSuperAdmin: Number(u.is_super_admin ?? 0),
          lastLoginAt: u.last_login_at ? String(u.last_login_at) : null,
          lastActiveAt: u.last_active_at ? String(u.last_active_at) : null,
          createdAt: String(u.created_at || now),
          updatedAt: String(u.updated_at || now),
        })
        .onConflictDoNothing();
    }

    const validUserRows = await db.select({ id: s.users.id }).from(s.users);
    const validUserIds = new Set(validUserRows.map((u) => u.id));
    const optUserFk = (val: unknown): string | null => {
      const clean = sanitizeFk(val);
      return clean && validUserIds.has(clean) ? clean : null;
    };

    const sqliteEmps = safeAllSqlite(sqlite, 'employees');
    for (const e of sqliteEmps) {
      if (!validUserIds.has(String(e.user_id))) continue;
      await db
        .insert(s.employees)
        .values({
          id: String(e.id),
          userId: String(e.user_id),
          employeeId: String(e.employee_id),
          fullName: String(e.full_name),
          email: String(e.email),
          phone: String(e.phone || ''),
          department: String(e.department || 'Executive & PMO'),
          designation: String(e.designation || 'Project Engineer'),
          assignedProjectId: optProjFk(e.assigned_project_id),
          assignedProjectName: String(e.assigned_project_name || 'All Sites'),
          assignedSite: String(e.assigned_site || 'Mumbai HQ'),
          roleId: String(e.role_id || 'ROLE-EMPLOYEE'),
          status: String(e.status || 'Active'),
          joiningDate: String(e.joining_date || now.slice(0, 10)),
          lastLoginAt: e.last_login_at ? String(e.last_login_at) : null,
          createdAt: String(e.created_at || now),
          updatedAt: String(e.updated_at || now),
        })
        .onConflictDoNothing();
    }

    const sqliteAdmins = safeAllSqlite(sqlite, 'admin_accounts');
    for (const a of sqliteAdmins) {
      if (!validUserIds.has(String(a.user_id))) continue;
      await db
        .insert(s.adminAccounts)
        .values({
          id: String(a.id),
          userId: String(a.user_id),
          employeeId: String(a.employee_id),
          department: String(a.department || 'IT & Administration'),
          designation: String(a.designation || 'System Administrator'),
          adminLevel: String(a.admin_level || 'Admin'),
          status: String(a.status || 'Active'),
          createdByUserId: optUserFk(a.created_by_user_id),
          createdAt: String(a.created_at || now),
          updatedAt: String(a.updated_at || now),
        })
        .onConflictDoNothing();
    }

    const sqliteUserPerms = safeAllSqlite(sqlite, 'user_permissions');
    for (const up of sqliteUserPerms) {
      if (!validUserIds.has(String(up.user_id))) continue;
      await db
        .insert(s.userPermissions)
        .values({
          id: String(up.id),
          userId: String(up.user_id),
          moduleId: String(up.module_id),
          permissionId: String(up.permission_id),
          allowed: Number(up.allowed || 0),
          grantedByUserId: optUserFk(up.granted_by_user_id),
          updatedAt: String(up.updated_at || now),
        })
        .onConflictDoNothing();
    }

    const sqliteSessions = safeAllSqlite(sqlite, 'login_sessions');
    for (const ls of sqliteSessions) {
      if (!validUserIds.has(String(ls.user_id))) continue;
      await db
        .insert(s.userSessions)
        .values({
          id: String(ls.id),
          userId: String(ls.user_id),
          portal: String(ls.portal || 'erp'),
          ipAddress: String(ls.ip_address || 'unknown'),
          userAgent: String(ls.user_agent || ''),
          status: String(ls.status || 'Active'),
          loginAt: String(ls.login_at || now),
          lastActiveAt: String(ls.last_active_at || now),
          logoutAt: ls.logout_at ? String(ls.logout_at) : null,
          expiresAt: String(ls.expires_at || now),
        })
        .onConflictDoNothing();
    }

    // 4. Project Children
    const bldRows = safeAllSqlite(sqlite, 'project_buildings');
    for (const b of bldRows) {
      const pid = reqProjFk(b.project_id);
      if (!pid) continue;
      await db
        .insert(s.projectBuildings)
        .values({
          id: String(b.id),
          projectId: pid,
          buildingCode: String(b.building_code),
          name: String(b.name),
          buildingType: String(b.building_type || 'Residential Tower'),
          floors: Number(b.floors || 10),
          basements: Number(b.basements || 1),
          apartmentsPerFloor: Number(b.apartments_per_floor || 4),
          positionX: Number(b.position_x || 0),
          positionZ: Number(b.position_z || 0),
          widthM: Number(b.width_m || 24),
          depthM: Number(b.depth_m || 16),
          floorHeightM: Number(b.floor_height_m || 3.2),
          progressPct: Number(b.progress_pct || 0),
          status: String(b.status || 'In Progress'),
          metadataJson: String(b.metadata_json || '{}'),
          createdAt: String(b.created_at || now),
          updatedAt: String(b.updated_at || now),
        })
        .onConflictDoNothing();
    }

    const taskRows = safeAllSqlite(sqlite, 'project_tasks');
    for (const t of taskRows) {
      const pid = reqProjFk(t.project_id);
      if (!pid) continue;
      await db
        .insert(s.tasks)
        .values({
          id: String(t.id),
          taskCode: String(t.task_code || t.id),
          projectId: pid,
          buildingId: String(t.building_id || ''),
          floorId: String(t.floor_id || ''),
          elementId: String(t.element_id || ''),
          elementLabel: String(t.element_label || ''),
          title: String(t.title),
          description: String(t.description || ''),
          department: String(t.department || 'Site Operations'),
          assignedEmployee: String(t.assigned_employee || ''),
          priority: String(t.priority || 'Medium'),
          startDate: String(t.start_date || now.slice(0, 10)),
          dueDate: String(t.due_date || now.slice(0, 10)),
          status: String(t.status || 'Pending'),
          estimatedCost: Number(t.estimated_cost || 0),
          actualCost: Number(t.actual_cost || 0),
          dependenciesJson: String(t.dependencies_json || '[]'),
          attachmentsJson: String(t.attachments_json || '[]'),
          commentsJson: String(t.comments_json || '[]'),
          completionPct: Number(t.completion_pct || 0),
          createdAt: String(t.created_at || now),
          updatedAt: String(t.updated_at || now),
        })
        .onConflictDoNothing();
    }

    const pdocRows = safeAllSqlite(sqlite, 'project_documents');
    for (const d of pdocRows) {
      const pid = reqProjFk(d.project_id);
      if (!pid) continue;
      await db
        .insert(s.projectDocuments)
        .values({
          id: String(d.id),
          projectId: pid,
          docCode: String(d.doc_code || d.id),
          title: String(d.title),
          category: String(d.category || 'Architectural Drawing'),
          fileName: String(d.file_name || 'document'),
          storedPath: String(d.stored_path || ''),
          mimeType: String(d.mime_type || 'application/octet-stream'),
          fileSizeBytes: Number(d.file_size_bytes || 0),
          revision: String(d.revision || 'Rev 01'),
          uploadedBy: String(d.uploaded_by || 'System'),
          notes: String(d.notes || ''),
          approvalStatus: String(d.approval_status || 'Pending Review'),
          createdAt: String(d.created_at || now),
          updatedAt: String(d.updated_at || now),
        })
        .onConflictDoNothing();
    }

    const snapRows = safeAllSqlite(sqlite, 'bim_progress_snapshots');
    for (const sn of snapRows) {
      const pid = reqProjFk(sn.project_id);
      if (!pid) continue;
      await db
        .insert(s.bimProgressSnapshots)
        .values({
          id: String(sn.id),
          projectId: pid,
          snapshotLabel: String(sn.snapshot_label),
          recordedAt: String(sn.recorded_at || now.slice(0, 10)),
          recordedBy: String(sn.recorded_by || ''),
          overallPct: Number(sn.overall_pct || 0),
          plannedPct: Number(sn.planned_pct || 0),
          buildingStatesJson: String(sn.building_states_json || '{}'),
          floorStatesJson: String(sn.floor_states_json || '{}'),
          notes: String(sn.notes || ''),
        })
        .onConflictDoNothing();
    }

    // 5. PMO WBS & Milestones
    const wbsRows = safeAllSqlite(sqlite, 'erp_wbs_phases');
    for (const w of wbsRows) {
      const pid = reqProjFk(w.project_id);
      if (!pid) continue;
      await db
        .insert(s.projectSchedules)
        .values({
          id: String(w.id),
          projectId: pid,
          wbsCode: String(w.wbs_code),
          name: String(w.name),
          startMonth: Number(w.start_month || 1),
          durationMonths: Number(w.duration_months || 1),
          progress: Number(w.progress || 0),
          weightPct: Number(w.weight_pct || 10),
          isCritical: Number(w.is_critical || 0),
          owner: String(w.owner || ''),
          status: String(w.status || 'Planned'),
          startDate: String(w.start_date || ''),
          finishDate: String(w.finish_date || ''),
          importJobId: sanitizeFk(w.import_job_id),
          createdAt: String(w.created_at || now),
          updatedAt: String(w.updated_at || now),
        })
        .onConflictDoNothing();
    }

    const msRows = safeAllSqlite(sqlite, 'erp_milestones');
    for (const m of msRows) {
      const pid = reqProjFk(m.project_id);
      if (!pid) continue;
      await db
        .insert(s.projectMilestones)
        .values({
          id: String(m.id),
          projectId: pid,
          code: String(m.code),
          title: String(m.title),
          baselineMonth: Number(m.baseline_month || 1),
          forecastMonth: Number(m.forecast_month || 1),
          status: String(m.status || 'On-Track'),
          contractPenaltyNote: String(m.contract_penalty_note || ''),
          phaseId: String(m.phase_id || ''),
          targetDate: String(m.target_date || ''),
          forecastDate: String(m.forecast_date || ''),
          importJobId: sanitizeFk(m.import_job_id),
          createdAt: String(m.created_at || now),
          updatedAt: String(m.updated_at || now),
        })
        .onConflictDoNothing();
    }

    // 6. Office Management (Vendors, HR Staff, MRs, POs, Invoices/RA Bills, Payments, Approvals)
    for (const v of safeAllSqlite(sqlite, 'erp_vendors')) {
      await db
        .insert(s.vendors)
        .values({
          id: String(v.id),
          projectId: optProjFk(v.project_id),
          vendorCode: String(v.vendor_code),
          name: String(v.name),
          category: String(v.category || 'Supplier'),
          gstin: String(v.gstin || ''),
          pan: String(v.pan || ''),
          city: String(v.city || ''),
          tradeLicense: String(v.trade_license || ''),
          msmeUdyam: String(v.msme_udyam || ''),
          contactPerson: String(v.contact_person || ''),
          email: String(v.email || ''),
          phone: String(v.phone || ''),
          qualityScore: Number(v.quality_score || 90),
          onTimeDeliveryPct: Number(v.on_time_delivery_pct || 90),
          activePoValue: Number(v.active_po_value || 0),
          status: String(v.status || 'Approved Tier-1'),
          importJobId: sanitizeFk(v.import_job_id),
          createdAt: String(v.created_at || now),
          updatedAt: String(v.updated_at || now),
        })
        .onConflictDoNothing();
    }

    for (const st of safeAllSqlite(sqlite, 'erp_hr_staff')) {
      await db
        .insert(s.employeeRecords)
        .values({
          id: String(st.id),
          projectId: optProjFk(st.project_id),
          empCode: String(st.emp_code),
          name: String(st.name),
          email: String(st.email || ''),
          phone: String(st.phone || ''),
          designation: String(st.designation || 'Engineer'),
          department: String(st.department || 'Site Operations'),
          pan: String(st.pan || ''),
          aadhaarMasked: String(st.aadhaar_masked || ''),
          uan: String(st.uan || ''),
          esicNo: String(st.esic_no || ''),
          bocwReg: String(st.bocw_reg || ''),
          monthlyBasic: Number(st.monthly_basic || 0),
          monthlyAllowances: Number(st.monthly_allowances || 0),
          overtimePay: Number(st.overtime_pay || 0),
          yearsOfService: Number(st.years_of_service || 0),
          joiningDate: String(st.joining_date || now.slice(0, 10)),
          status: String(st.status || 'Active'),
          importJobId: sanitizeFk(st.import_job_id),
          createdAt: String(st.created_at || now),
          updatedAt: String(st.updated_at || now),
        })
        .onConflictDoNothing();
    }

    for (const mr of safeAllSqlite(sqlite, 'erp_material_requisitions')) {
      const pid = reqProjFk(mr.project_id);
      if (!pid) continue;
      await db
        .insert(s.procurementRequests)
        .values({
          id: String(mr.id),
          projectId: pid,
          mrNumber: String(mr.mr_number),
          materialName: String(mr.material_name),
          spec: String(mr.spec || ''),
          mainCategory: String(mr.main_category || ''),
          subCategory: String(mr.sub_category || ''),
          wbsCode: String(mr.wbs_code || ''),
          targetSite: String(mr.target_site || ''),
          qty: Number(mr.qty || 0),
          unit: String(mr.unit || 'Nos'),
          requiredBy: String(mr.required_by || now.slice(0, 10)),
          requestedBy: String(mr.requested_by || 'Site Engineer'),
          status: String(mr.status || 'Pending Approval'),
          buildingId: String(mr.building_id || ''),
          buildingName: String(mr.building_name || ''),
          floorId: String(mr.floor_id || ''),
          floorName: String(mr.floor_name || ''),
          importJobId: sanitizeFk(mr.import_job_id),
          createdAt: String(mr.created_at || now),
          updatedAt: String(mr.updated_at || now),
        })
        .onConflictDoNothing();
    }

    for (const po of safeAllSqlite(sqlite, 'erp_purchase_orders')) {
      const pid = reqProjFk(po.project_id);
      if (!pid) continue;
      await db
        .insert(s.purchaseOrders)
        .values({
          id: String(po.id),
          projectId: pid,
          poNumber: String(po.po_number),
          vendorName: String(po.vendor_name),
          gstin: String(po.gstin || ''),
          materialSummary: String(po.material_summary),
          baseAmount: Number(po.base_amount || 0),
          cgstPct: Number(po.cgst_pct || 9),
          sgstPct: Number(po.sgst_pct || 9),
          deliveryDate: String(po.delivery_date || now.slice(0, 10)),
          poDate: String(po.po_date || ''),
          qty: Number(po.qty || 1),
          unit: String(po.unit || 'Nos'),
          unitRate: Number(po.unit_rate || 0),
          status: String(po.status || 'Pending Approval'),
          importJobId: sanitizeFk(po.import_job_id),
          createdAt: String(po.created_at || now),
          updatedAt: String(po.updated_at || now),
        })
        .onConflictDoNothing();
    }

    for (const bill of safeAllSqlite(sqlite, 'erp_ra_bills')) {
      const pid = reqProjFk(bill.project_id);
      if (!pid) continue;
      await db
        .insert(s.invoices)
        .values({
          id: String(bill.id),
          projectId: pid,
          billNumber: String(bill.bill_number),
          contractorName: String(bill.contractor_name || ''),
          gstin: String(bill.gstin || ''),
          periodEnd: String(bill.period_end || now.slice(0, 10)),
          grossValue: Number(bill.gross_value || 0),
          retentionPct: Number(bill.retention_pct || 5),
          mobAdvanceRecovery: Number(bill.mob_advance_recovery || 0),
          gstPct: Number(bill.gst_pct || 18),
          tdsPct: Number(bill.tds_pct || 2),
          utrNumber: String(bill.utr_number || ''),
          bankName: String(bill.bank_name || ''),
          approvalStep: Number(bill.approval_step || 1),
          status: String(bill.status || 'Under QS Verification'),
          importJobId: sanitizeFk(bill.import_job_id),
          createdAt: String(bill.created_at || now),
          updatedAt: String(bill.updated_at || now),
        })
        .onConflictDoNothing();
    }

    for (const py of safeAllSqlite(sqlite, 'erp_re_payments')) {
      await db
        .insert(s.payments)
        .values({
          id: String(py.id),
          projectId: optProjFk(py.project_id),
          paymentCode: String(py.payment_code),
          unitNumber: String(py.unit_number || ''),
          payerName: String(py.payer_name),
          paymentFor: String(py.payment_for || 'Installment'),
          amount: Number(py.amount || 0),
          paymentDate: String(py.payment_date || now.slice(0, 10)),
          paymentMode: String(py.payment_mode || 'RTGS'),
          referenceNo: String(py.reference_no || ''),
          status: String(py.status || 'Received'),
          importJobId: sanitizeFk(py.import_job_id),
          createdAt: String(py.created_at || now),
          updatedAt: String(py.updated_at || now),
        })
        .onConflictDoNothing();
    }

    for (const ap of safeAllSqlite(sqlite, 'erp_approvals')) {
      await db
        .insert(s.approvals)
        .values({
          id: String(ap.id),
          projectId: optProjFk(ap.project_id),
          approvalCode: String(ap.approval_code),
          approvalType: String(ap.approval_type),
          title: String(ap.title),
          department: String(ap.department || ''),
          authority: String(ap.authority || 'Internal Workflow'),
          requester: String(ap.requester || ''),
          amountInr: Number(ap.amount_inr || 0),
          stage: String(ap.stage || 'Construction'),
          status: String(ap.status || 'Under Scrutiny'),
          remarks: String(ap.remarks || ''),
          submittedDate: String(ap.submitted_date || now.slice(0, 10)),
          importJobId: sanitizeFk(ap.import_job_id),
          createdAt: String(ap.created_at || now),
          updatedAt: String(ap.updated_at || now),
        })
        .onConflictDoNothing();
    }

    // 7. Site Management
    for (const dpr of safeAllSqlite(sqlite, 'erp_dprs')) {
      const pid = reqProjFk(dpr.project_id);
      if (!pid) continue;
      await db
        .insert(s.dailyProgressReports)
        .values({
          id: String(dpr.id),
          projectId: pid,
          dprCode: String(dpr.dpr_code),
          dprDate: String(dpr.dpr_date || now.slice(0, 10)),
          shift: String(dpr.shift || 'Day Shift (08:00-20:00)'),
          weather: String(dpr.weather || 'Clear'),
          masons: Number(dpr.masons || 0),
          barBenders: Number(dpr.bar_benders || 0),
          carpenters: Number(dpr.carpenters || 0),
          helpers: Number(dpr.helpers || 0),
          mepTechs: Number(dpr.mep_techs || 0),
          activitySummary: String(dpr.activity_summary),
          achievedQty: String(dpr.achieved_qty || ''),
          delayNote: String(dpr.delay_note || ''),
          buildingId: String(dpr.building_id || ''),
          buildingName: String(dpr.building_name || ''),
          floorId: String(dpr.floor_id || ''),
          floorName: String(dpr.floor_name || ''),
          importJobId: sanitizeFk(dpr.import_job_id),
          createdAt: String(dpr.created_at || now),
          updatedAt: String(dpr.updated_at || now),
        })
        .onConflictDoNothing();
    }

    for (const exp of safeAllSqlite(sqlite, 'erp_expenses')) {
      await db
        .insert(s.siteExpenses)
        .values({
          id: String(exp.id),
          projectId: optProjFk(exp.project_id),
          expenseCode: String(exp.expense_code),
          expenseScope: String(exp.expense_scope || 'COMPANY'),
          category: String(exp.category),
          vendorName: String(exp.vendor_name || ''),
          department: String(exp.department || ''),
          description: String(exp.description),
          amount: Number(exp.amount || 0),
          gstAmount: Number(exp.gst_amount || 0),
          expenseDate: String(exp.expense_date || now.slice(0, 10)),
          paidBy: String(exp.paid_by || ''),
          approvalStatus: String(exp.approval_status || 'Pending Approval'),
          paymentStatus: String(exp.payment_status || 'Unpaid'),
          importJobId: sanitizeFk(exp.import_job_id),
          createdAt: String(exp.created_at || now),
          updatedAt: String(exp.updated_at || now),
        })
        .onConflictDoNothing();
    }

    for (const se of safeAllSqlite(sqlite, 'erp_workforce_labour')) {
      const pid = reqProjFk(se.project_id);
      if (!pid) continue;
      await db
        .insert(s.siteEmployees)
        .values({
          id: String(se.id),
          projectId: pid,
          workerCode: String(se.worker_code),
          workerName: String(se.worker_name),
          trade: String(se.trade),
          contractorName: String(se.contractor_name || ''),
          shift: String(se.shift || 'Day Shift'),
          dailyWage: Number(se.daily_wage || 0),
          phone: String(se.phone || ''),
          bocwId: String(se.bocw_id || ''),
          attendanceStatus: String(se.attendance_status || 'Active'),
          workDate: String(se.work_date || now.slice(0, 10)),
          importJobId: sanitizeFk(se.import_job_id),
          createdAt: String(se.created_at || now),
          updatedAt: String(se.updated_at || now),
        })
        .onConflictDoNothing();
    }

    for (const eqRow of safeAllSqlite(sqlite, 'erp_assets')) {
      const pid = reqProjFk(eqRow.project_id);
      if (!pid) continue;
      await db
        .insert(s.siteEquipment)
        .values({
          id: String(eqRow.id),
          projectId: pid,
          assetCode: String(eqRow.asset_code),
          name: String(eqRow.name),
          category: String(eqRow.category),
          makeModel: String(eqRow.make_model || ''),
          assignedStaff: String(eqRow.assigned_staff || ''),
          dailyRateInr: Number(eqRow.daily_rate_inr || 0),
          utilizationPct: Number(eqRow.utilization_pct || 0),
          nextServiceDate: String(eqRow.next_service_date || ''),
          status: String(eqRow.status || 'Operational'),
          importJobId: sanitizeFk(eqRow.import_job_id),
          createdAt: String(eqRow.created_at || now),
          updatedAt: String(eqRow.updated_at || now),
        })
        .onConflictDoNothing();
    }

    for (const ys of safeAllSqlite(sqlite, 'erp_yard_stock')) {
      await db
        .insert(s.materials)
        .values({
          id: String(ys.id),
          projectId: optProjFk(ys.project_id),
          itemCode: String(ys.item_code),
          itemName: String(ys.item_name),
          spec: String(ys.spec || ''),
          category: String(ys.category || 'General'),
          unit: String(ys.unit),
          centralYardQty: Number(ys.central_yard_qty || 0),
          siteAQty: Number(ys.site_a_qty || 0),
          siteBQty: Number(ys.site_b_qty || 0),
          reorderThreshold: Number(ys.reorder_threshold || 0),
          importJobId: sanitizeFk(ys.import_job_id),
          createdAt: String(ys.created_at || now),
          updatedAt: String(ys.updated_at || now),
        })
        .onConflictDoNothing();
    }

    for (const mc of safeAllSqlite(sqlite, 'erp_material_consumption')) {
      const pid = reqProjFk(mc.project_id);
      if (!pid) continue;
      await db
        .insert(s.materialConsumption)
        .values({
          id: String(mc.id),
          projectId: pid,
          consumptionCode: String(mc.consumption_code),
          materialName: String(mc.material_name),
          category: String(mc.category || 'General'),
          unit: String(mc.unit),
          wbsCode: String(mc.wbs_code || ''),
          theoreticalQty: Number(mc.theoretical_qty || 0),
          actualIssuedQty: Number(mc.actual_issued_qty || 0),
          consumedQty: Number(mc.consumed_qty || 0),
          wastagePct: Number(mc.wastage_pct || 0),
          logDate: String(mc.log_date || now.slice(0, 10)),
          qaStatus: String(mc.qa_status || 'Accepted'),
          importJobId: sanitizeFk(mc.import_job_id),
          createdAt: String(mc.created_at || now),
          updatedAt: String(mc.updated_at || now),
        })
        .onConflictDoNothing();
    }

    for (const qa of safeAllSqlite(sqlite, 'erp_qaqc_records')) {
      const pid = reqProjFk(qa.project_id);
      if (!pid) continue;
      await db
        .insert(s.qualityInspections)
        .values({
          id: String(qa.id),
          projectId: pid,
          recordType: String(qa.record_type),
          refNo: String(qa.ref_no),
          titleOrMaterial: String(qa.title_or_material),
          location: String(qa.location || ''),
          inspectorOrSupplier: String(qa.inspector_or_supplier || ''),
          inspectionDate: String(qa.inspection_date || now.slice(0, 10)),
          metricValue: String(qa.metric_value || ''),
          severity: String(qa.severity || 'Minor'),
          rootCause: String(qa.root_cause || ''),
          status: qa.status === 'Quarantined' ? 'Result' : String(qa.status || 'Open'),
          importJobId: sanitizeFk(qa.import_job_id),
          createdAt: String(qa.created_at || now),
          updatedAt: String(qa.updated_at || now),
        })
        .onConflictDoNothing();
    }

    for (const hs of safeAllSqlite(sqlite, 'erp_hse_records')) {
      const pid = reqProjFk(hs.project_id);
      if (!pid) continue;
      await db
        .insert(s.hseRecords)
        .values({
          id: String(hs.id),
          projectId: pid,
          recordType: String(hs.record_type),
          refNo: String(hs.ref_no),
          titleOrWorkType: String(hs.title_or_work_type),
          zone: String(hs.zone || ''),
          officerOrConductor: String(hs.officer_or_conductor || ''),
          recordDate: String(hs.record_date || now.slice(0, 10)),
          scoreOrCount: Number(hs.score_or_count || 0),
          remarks: String(hs.remarks || ''),
          status: String(hs.status || 'Active'),
          importJobId: sanitizeFk(hs.import_job_id),
          createdAt: String(hs.created_at || now),
          updatedAt: String(hs.updated_at || now),
        })
        .onConflictDoNothing();
    }

    // 8. CRM & RE & Remaining Operational Tables
    for (const c of safeAllSqlite(sqlite, 'erp_crm_clients')) {
      await db
        .insert(s.clients)
        .values({
          id: String(c.id),
          projectId: optProjFk(c.project_id),
          clientCode: String(c.client_code),
          name: String(c.name),
          companyName: String(c.company_name || ''),
          email: String(c.email || ''),
          phone: String(c.phone || ''),
          pan: String(c.pan || ''),
          gstin: String(c.gstin || ''),
          city: String(c.city || ''),
          clientType: String(c.client_type || 'Individual Buyer'),
          residencyType: String(c.residency_type || 'Resident'),
          aadhaar4: String(c.aadhaar4 || ''),
          gender: String(c.gender || 'Male'),
          kyc: String(c.kyc || 'Verified'),
          assignedRm: String(c.assigned_rm || ''),
          status: String(c.status || 'Active'),
          importJobId: sanitizeFk(c.import_job_id),
          createdAt: String(c.created_at || now),
          updatedAt: String(c.updated_at || now),
        })
        .onConflictDoNothing();
    }

    for (const l of safeAllSqlite(sqlite, 'erp_crm_leads')) {
      await db
        .insert(s.leads)
        .values({
          id: String(l.id),
          projectId: optProjFk(l.project_id),
          leadCode: String(l.lead_code),
          buyerName: String(l.buyer_name),
          phone: String(l.phone || ''),
          email: String(l.email || ''),
          isNri: Number(l.is_nri || 0),
          source: String(l.source || 'Walk-in'),
          budgetCr: Number(l.budget_cr || 0),
          preferredUnitType: String(l.preferred_unit_type || ''),
          stage: String(l.stage || 'New Enquiry'),
          assignedRm: String(l.assigned_rm || ''),
          lastContacted: String(l.last_contacted || ''),
          projectName: String(l.project_name || ''),
          cpName: String(l.cp_name || ''),
          dnd: String(l.dnd || 'Consent given'),
          nextAction: String(l.next_action || ''),
          importJobId: sanitizeFk(l.import_job_id),
          createdAt: String(l.created_at || now),
          updatedAt: String(l.updated_at || now),
        })
        .onConflictDoNothing();
    }

    for (const cc of safeAllSqlite(sqlite, 'erp_crm_contacts')) {
      await db
        .insert(s.clientContacts)
        .values({
          id: String(cc.id),
          projectId: optProjFk(cc.project_id),
          contactCode: String(cc.contact_code),
          fullName: String(cc.full_name),
          roleTitle: String(cc.role_title || ''),
          clientOrCompany: String(cc.client_or_company || ''),
          email: String(cc.email || ''),
          phone: String(cc.phone || ''),
          city: String(cc.city || ''),
          isPrimary: Number(cc.is_primary || 0),
          notes: String(cc.notes || ''),
          importJobId: sanitizeFk(cc.import_job_id),
          createdAt: String(cc.created_at || now),
          updatedAt: String(cc.updated_at || now),
        })
        .onConflictDoNothing();
    }

    for (const q of safeAllSqlite(sqlite, 'erp_crm_quotations')) {
      await db
        .insert(s.quotations)
        .values({
          id: String(q.id),
          projectId: optProjFk(q.project_id),
          quoteNo: String(q.quote_no),
          buyerName: String(q.buyer_name),
          unitNumber: String(q.unit_number),
          baseAgreementValue: Number(q.base_agreement_value || 0),
          stampDutyPct: Number(q.stamp_duty_pct || 6),
          registrationFee: Number(q.registration_fee || 30000),
          gstPct: Number(q.gst_pct || 5),
          discountAmount: Number(q.discount_amount || 0),
          validUntil: String(q.valid_until || now.slice(0, 10)),
          status: String(q.status || 'Sent'),
          quoteDate: String(q.quote_date || ''),
          gender: String(q.gender || 'Male'),
          floorRise: Number(q.floor_rise || 0),
          parking: Number(q.parking || 0),
          otherCharges: Number(q.other_charges || 300000),
          importJobId: sanitizeFk(q.import_job_id),
          createdAt: String(q.created_at || now),
          updatedAt: String(q.updated_at || now),
        })
        .onConflictDoNothing();
    }

    for (const boq of safeAllSqlite(sqlite, 'erp_boq_items')) {
      const pid = reqProjFk(boq.project_id);
      if (!pid) continue;
      await db
        .insert(s.erpBoqItems)
        .values({
          id: String(boq.id),
          projectId: pid,
          boqCode: String(boq.boq_code),
          isCode: String(boq.is_code || ''),
          description: String(boq.description),
          category: String(boq.category || 'Civil & Structural'),
          discipline: String(boq.discipline || 'Civil & Structural'),
          unit: String(boq.unit),
          boqQty: Number(boq.boq_qty || 0),
          executedQty: Number(boq.executed_qty || 0),
          rate: Number(boq.rate || 0),
          actualRate: Number(boq.actual_rate || 0),
          drawingRef: String(boq.drawing_ref || ''),
          importJobId: sanitizeFk(boq.import_job_id),
          createdAt: String(boq.created_at || now),
          updatedAt: String(boq.updated_at || now),
        })
        .onConflictDoNothing();
    }

    for (const doc of safeAllSqlite(sqlite, 'erp_documents')) {
      const pid = reqProjFk(doc.project_id);
      if (!pid) continue;
      await db
        .insert(s.erpDocuments)
        .values({
          id: String(doc.id),
          projectId: pid,
          docNumber: String(doc.doc_number),
          title: String(doc.title),
          category: String(doc.category || 'IFC Drawing'),
          revision: String(doc.revision || 'Rev 00'),
          issuedBy: String(doc.issued_by || ''),
          issueDate: String(doc.issue_date || now.slice(0, 10)),
          status: String(doc.status || 'Under Authority Review'),
          importJobId: sanitizeFk(doc.import_job_id),
          createdAt: String(doc.created_at || now),
          updatedAt: String(doc.updated_at || now),
        })
        .onConflictDoNothing();
    }

    for (const job of safeAllSqlite(sqlite, 'import_jobs')) {
      await db
        .insert(s.importJobs)
        .values({
          id: String(job.id),
          entityKey: String(job.entity_key),
          moduleKey: String(job.module_key),
          moduleName: String(job.module_name),
          entityLabel: String(job.entity_label),
          projectId: optProjFk(job.project_id),
          projectName: job.project_name ? String(job.project_name) : null,
          fileName: String(job.file_name),
          fileExt: String(job.file_ext),
          fileSizeBytes: Number(job.file_size_bytes || 0),
          fileSha256: String(job.file_sha256 || ''),
          storedFilePath: job.stored_file_path ? String(job.stored_file_path) : null,
          duplicateStrategy: String(job.duplicate_strategy || 'INSERT_ONLY'),
          commitMode: String(job.commit_mode || 'SKIP_INVALID'),
          columnMappingJson: String(job.column_mapping_json || '{}'),
          totalRows: Number(job.total_rows || 0),
          validRows: Number(job.valid_rows || 0),
          invalidRows: Number(job.invalid_rows || 0),
          duplicateRows: Number(job.duplicate_rows || 0),
          insertedRows: Number(job.inserted_rows || 0),
          updatedRows: Number(job.updated_rows || 0),
          skippedRows: Number(job.skipped_rows || 0),
          failedRows: Number(job.failed_rows || 0),
          status: String(job.status || 'Completed'),
          errorSummary: job.error_summary ? String(job.error_summary) : null,
          importedByUserId: optUserFk(job.imported_by_user_id),
          importedByUsername: String(job.imported_by_username || 'system'),
          importedByName: String(job.imported_by_name || 'System'),
          startedAt: String(job.started_at || now),
          completedAt: job.completed_at ? String(job.completed_at) : null,
        })
        .onConflictDoNothing();
    }

    for (const act of safeAllSqlite(sqlite, 'user_activity_logs')) {
      if (!validUserIds.has(String(act.user_id))) continue;
      await db
        .insert(s.userActivityLogs)
        .values({
          id: String(act.id),
          userId: String(act.user_id),
          username: String(act.username),
          userName: String(act.user_name),
          employeeId: String(act.employee_id || ''),
          moduleKey: String(act.module_key),
          moduleName: String(act.module_name),
          actionType: String(act.action_type),
          description: String(act.description),
          projectId: sanitizeFk(act.project_id),
          projectName: act.project_name ? String(act.project_name) : null,
          siteName: act.site_name ? String(act.site_name) : null,
          recordId: act.record_id ? String(act.record_id) : null,
          ipAddress: String(act.ip_address || 'unknown'),
          createdAt: String(act.created_at || now),
        })
        .onConflictDoNothing();
    }

    for (const aud of safeAllSqlite(sqlite, 'audit_logs')) {
      await db
        .insert(s.auditLogs)
        .values({
          id: String(aud.id),
          actorUserId: optUserFk(aud.actor_user_id),
          actorUsername: String(aud.actor_username || 'system'),
          action: String(aud.action),
          module: String(aud.module),
          recordId: aud.record_id ? String(aud.record_id) : null,
          previousValue: aud.previous_value ? String(aud.previous_value) : null,
          updatedValue: aud.updated_value ? String(aud.updated_value) : null,
          result: String(aud.result || 'Success'),
          ipAddress: String(aud.ip_address || 'unknown'),
          createdAt: String(aud.created_at || now),
        })
        .onConflictDoNothing();
    }
  } finally {
    sqlite.close();
  }
}

async function migrateLegacyAuthUsers(now: string) {
  if (!fs.existsSync(LEGACY_AUTH_USERS_FILE)) return;
  try {
    const raw = fs.readFileSync(LEGACY_AUTH_USERS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return;

    for (const u of parsed) {
      if (!u || !u.email || !u.username || !u.passwordHash) continue;
      const cleanEmail = String(u.email).trim().toLowerCase();
      const cleanUsername = String(u.username).trim();
      const userId = String(u.id || `USR-${Date.now().toString().slice(-6)}`);

      const existing = await db
        .select({ id: s.users.id })
        .from(s.users)
        .where(
          or(
            eq(s.users.id, userId),
            sql`LOWER(${s.users.email}) = LOWER(${cleanEmail})`,
            sql`LOWER(${s.users.username}) = LOWER(${cleanUsername})`
          )
        )
        .limit(1);
      if (existing.length > 0) continue;

      const mapped = mapLegacyRoleToRoleRecord(String(u.role || ''));
      const empCode = String(u.empCode || `EMP-${Math.floor(100 + Math.random() * 899)}`).trim();
      const createdAt = String(u.createdAt || now);
      const updatedAt = String(u.updatedAt || createdAt);
      const fullName = String(u.fullName || cleanUsername).trim();

      await db
        .insert(s.users)
        .values({
          id: userId,
          username: cleanUsername,
          email: cleanEmail,
          fullName,
          passwordSalt: String(u.passwordSalt || ''),
          passwordHash: String(u.passwordHash),
          roleId: mapped.id,
          roleName: String(u.role || mapped.name).trim(),
          organization: String(u.organization || "SAM'S Solution India").trim(),
          city: String(u.city || 'Mumbai').trim(),
          phone: String(u.phone || '').trim(),
          empCode,
          status: 'Active',
          accountCompleted: u.accountCompleted ? 1 : 0,
          isSuperAdmin: 0,
          createdAt,
          updatedAt,
        })
        .onConflictDoNothing();

      await db
        .insert(s.employees)
        .values({
          id: `EMPREC-${userId}`,
          userId,
          employeeId: empCode,
          fullName,
          email: cleanEmail,
          phone: String(u.phone || '').trim(),
          department: mapped.department,
          designation: String(u.role || mapped.name).trim(),
          assignedProjectId: 'PRJ-MUM-WORLI-200',
          assignedProjectName: 'Worli Crest Residence Tower',
          assignedSite: 'Worli Sea Face Site · Zone A',
          roleId: mapped.id,
          status: 'Active',
          joiningDate: createdAt.slice(0, 10),
          createdAt,
          updatedAt,
        })
        .onConflictDoNothing();
    }
  } catch {
    // Non-fatal if JSON is unreadable
  }
}

async function migrateLegacyBimStore(now: string) {
  if (!fs.existsSync(BIM_STORE_FILE)) return;
  try {
    const raw = fs.readFileSync(BIM_STORE_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as {
      customProjects?: Array<Record<string, any>>;
      bimRegistry?: Record<string, Record<string, any>>;
    };
    if (Array.isArray(parsed.customProjects)) {
      for (const cp of parsed.customProjects) {
        if (!cp || !cp.id || !cp.name) continue;
        await db
          .insert(s.projects)
          .values({
            id: String(cp.id),
            code: String(cp.code || cp.id),
            name: String(cp.name),
            city: String(cp.city || 'Mumbai'),
            location: String(cp.location || cp.city || 'Mumbai'),
            siteName: String(cp.activeSiteFocus || `${cp.name} Site`),
            status: String(cp.status || 'On Track'),
            progress: Number(cp.progress || 0),
            workforceCount: Number(cp.workforceCount || 0),
            pendingApprovalsCount: Number(cp.pendingApprovalsCount || 0),
            isCustom: 1,
            createdAt: now,
            updatedAt: now,
          })
          .onConflictDoNothing();
      }
    }

    if (parsed.bimRegistry && typeof parsed.bimRegistry === 'object') {
      const validProjRows = await db.select({ id: s.projects.id }).from(s.projects);
      const validProjSet = new Set(validProjRows.map((p) => p.id));

      for (const [projectId, bundle] of Object.entries(parsed.bimRegistry)) {
        if (!validProjSet.has(projectId) || !bundle || typeof bundle !== 'object') continue;
        const modelId = `BIM-${projectId}`;
        await db
          .insert(s.bimModels)
          .values({
            id: modelId,
            projectId,
            modelCode: `MOD-${projectId.slice(-8)}`,
            name: `${projectId} Federated 3D Twin`,
            sourceFormat: 'THREE_PROCEDURAL',
            totalComponents: Array.isArray(bundle.elements) ? bundle.elements.length : 0,
            sceneConfigJson: JSON.stringify(bundle),
            createdBy: 'BIM Legacy Sync',
            createdAt: now,
            updatedAt: now,
          })
          .onConflictDoNothing();
      }
    }
  } catch {
    // Non-fatal
  }
}

async function syncExistingSuperAdminConsistency(now: string) {
  const candidates = await db
    .select()
    .from(s.users)
    .where(
      or(
        eq(s.users.isSuperAdmin, 1),
        eq(s.users.roleId, 'ROLE-SUPER-ADMIN'),
        sql`UPPER(REPLACE(TRIM(${s.users.roleName}), ' ', '_')) = 'SUPER_ADMIN'`
      )
    );

  for (const u of candidates) {
    const empRow = await db
      .select({
        id: s.employees.id,
        employeeId: s.employees.employeeId,
        department: s.employees.department,
        designation: s.employees.designation,
      })
      .from(s.employees)
      .where(eq(s.employees.userId, u.id))
      .limit(1);

    const cleanEmpId = (empRow[0]?.employeeId || u.empCode || `SAMS-SA-${u.id.slice(-4)}`).trim();
    const dept = (empRow[0]?.department || 'IT & Administration').trim();
    const desig = (empRow[0]?.designation || 'Super Administrator').trim();

    if (u.roleId !== 'ROLE-SUPER-ADMIN' || u.isSuperAdmin !== 1) {
      await db
        .update(s.users)
        .set({ roleId: 'ROLE-SUPER-ADMIN', isSuperAdmin: 1, updatedAt: now })
        .where(eq(s.users.id, u.id));
    }

    if (!empRow.length) {
      await db
        .insert(s.employees)
        .values({
          id: `EMPREC-${u.id}`,
          userId: u.id,
          employeeId: cleanEmpId,
          fullName: u.fullName,
          email: u.email,
          phone: u.phone || '',
          department: dept,
          designation: desig,
          assignedProjectId: null,
          assignedProjectName: 'All Portfolio Projects',
          assignedSite: 'Mumbai HQ · Command Center',
          roleId: 'ROLE-SUPER-ADMIN',
          status: u.status === 'Archived' ? 'Archived' : u.status === 'Inactive' ? 'Inactive' : 'Active',
          joiningDate: (u.createdAt || now).slice(0, 10),
          lastLoginAt: u.lastLoginAt || null,
          createdAt: u.createdAt || now,
          updatedAt: now,
        })
        .onConflictDoNothing();
    }

    const existingAdmin = await db
      .select({ id: s.adminAccounts.id, adminLevel: s.adminAccounts.adminLevel })
      .from(s.adminAccounts)
      .where(eq(s.adminAccounts.userId, u.id))
      .limit(1);

    if (!existingAdmin.length) {
      await db
        .insert(s.adminAccounts)
        .values({
          id: `ADM-${u.id}`,
          userId: u.id,
          employeeId: cleanEmpId,
          department: dept,
          designation: desig,
          adminLevel: 'Super Admin',
          status: u.status === 'Active' ? 'Active' : 'Inactive',
          createdByUserId: u.id,
          createdAt: u.createdAt || now,
          updatedAt: now,
        })
        .onConflictDoNothing();
    } else if (existingAdmin[0].adminLevel !== 'Super Admin') {
      await db
        .update(s.adminAccounts)
        .set({ adminLevel: 'Super Admin', updatedAt: now })
        .where(eq(s.adminAccounts.id, existingAdmin[0].id));
    }
  }
}

async function runBootstrap(): Promise<void> {
  const now = new Date().toISOString();
  await seedCoreRbacAndProjects(now);
  await seedRichOperationalBaselines(now);
  await migrateFromLegacySqlite(now);
  await migrateLegacyAuthUsers(now);
  await migrateLegacyBimStore(now);
  await syncExistingSuperAdminConsistency(now);
  isReady = true;
}

export async function ensureDatabaseReady(): Promise<void> {
  if (isReady) return;
  if (!readyPromise) {
    readyPromise = runBootstrap().catch((err) => {
      readyPromise = null;
      throw err;
    });
  }
  await readyPromise;
}
