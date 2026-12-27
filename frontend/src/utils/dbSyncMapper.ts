import {
  AssetRecord,
  BIMProgressSnapshotRecord,
  BOQItem,
  CRMCollection,
  CRMFollowup,
  CRMLead,
  CRMQuotation,
  CRMUnit,
  CubeTestRecord,
  DPRRecord,
  DocumentRecord,
  EmployeeRecord,
  MIRRecord,
  MaterialRequisition,
  MeasurementBookEntry,
  MilestoneGate,
  NCRRecord,
  PANRCMApproval,
  PTWRecord,
  Project,
  ProjectBuildingRecord,
  ProjectDocumentRecord,
  ProjectTaskRecord,
  PurchaseOrder,
  RABill,
  SafetyAuditRecord,
  SubcontractWorkOrder,
  TenderBid,
  ToolboxTalkRecord,
  VariationOrder,
  VendorRecord,
  WBSPhase,
  WIRRecord,
  YardStockItem,
} from '../types/erp';
import { ERP_ASSETS } from '../assets/images';
import {
  buildDynamicSCurve,
  computeActualCumulativePct,
  isoMonthDate,
  syncMilestoneDates,
  syncWBSPhaseDates,
} from './pmoIndianEngine';

export interface ErpDbSummary {
  counts: Record<string, number>;
  financials: Record<string, number>;
  updatedAt: string;
}

export interface ErpDbExtendedCollections {
  departments: any[];
  attendance: any[];
  payroll: any[];
  leaves: any[];
  expenses: any[];
  stockTransactions: any[];
  workforceLabour: any[];
  subcontractors: any[];
  materialConsumption: any[];
  equipmentMaintenance: any[];
  qaqcRecords: any[];
  hseRecords: any[];
  approvals: any[];
  crmClients: any[];
  crmContacts: any[];
  crmOpportunities: any[];
  reProperties: any[];
  reUnits: any[];
  reSalesRentals: any[];
  rePayments: any[];
  projectBuildings: ProjectBuildingRecord[];
  projectTasks: ProjectTaskRecord[];
  projectDocuments: ProjectDocumentRecord[];
  bimSnapshots: BIMProgressSnapshotRecord[];
}

export const EMPTY_DB_EXTENDED: ErpDbExtendedCollections = {
  departments: [],
  attendance: [],
  payroll: [],
  leaves: [],
  expenses: [],
  stockTransactions: [],
  workforceLabour: [],
  subcontractors: [],
  materialConsumption: [],
  equipmentMaintenance: [],
  qaqcRecords: [],
  hseRecords: [],
  approvals: [],
  crmClients: [],
  crmContacts: [],
  crmOpportunities: [],
  reProperties: [],
  reUnits: [],
  reSalesRentals: [],
  rePayments: [],
  projectBuildings: [],
  projectTasks: [],
  projectDocuments: [],
  bimSnapshots: [],
};

function mergeByKey<T>(existing: T[], incoming: T[], getKey: (item: T) => string): T[] {
  if (!incoming || incoming.length === 0) return existing;
  const incomingMap = new Map<string, T>();
  for (const item of incoming) {
    const k = getKey(item).trim().toUpperCase();
    if (k) incomingMap.set(k, item);
  }
  const updatedExisting = existing.map((item) => {
    const k = getKey(item).trim().toUpperCase();
    const match = incomingMap.get(k);
    if (match) {
      incomingMap.delete(k);
      return { ...item, ...match };
    }
    return item;
  });
  return [...Array.from(incomingMap.values()), ...updatedExisting];
}

function stableNumericId(str: string): number {
  let hash = 9000;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) % 900000;
  }
  return Math.max(1000, hash);
}

export function extractDbExtendedCollections(payload: Record<string, any>): ErpDbExtendedCollections {
  return {
    departments: Array.isArray(payload.departments) ? payload.departments : [],
    attendance: Array.isArray(payload.attendance) ? payload.attendance : [],
    payroll: Array.isArray(payload.payroll) ? payload.payroll : [],
    leaves: Array.isArray(payload.leaves) ? payload.leaves : [],
    expenses: Array.isArray(payload.expenses) ? payload.expenses : [],
    stockTransactions: Array.isArray(payload.stockTransactions) ? payload.stockTransactions : [],
    workforceLabour: Array.isArray(payload.workforceLabour) ? payload.workforceLabour : [],
    subcontractors: Array.isArray(payload.subcontractors) ? payload.subcontractors : [],
    materialConsumption: Array.isArray(payload.materialConsumption) ? payload.materialConsumption : [],
    equipmentMaintenance: Array.isArray(payload.equipmentMaintenance) ? payload.equipmentMaintenance : [],
    qaqcRecords: Array.isArray(payload.qaqcRecords) ? payload.qaqcRecords : [],
    hseRecords: Array.isArray(payload.hseRecords) ? payload.hseRecords : [],
    approvals: Array.isArray(payload.approvals) ? payload.approvals : [],
    crmClients: Array.isArray(payload.crmClients) ? payload.crmClients : [],
    crmContacts: Array.isArray(payload.crmContacts) ? payload.crmContacts : [],
    crmOpportunities: Array.isArray(payload.crmOpportunities) ? payload.crmOpportunities : [],
    reProperties: Array.isArray(payload.reProperties) ? payload.reProperties : [],
    reUnits: Array.isArray(payload.reUnits) ? payload.reUnits : [],
    reSalesRentals: Array.isArray(payload.reSalesRentals) ? payload.reSalesRentals : [],
    rePayments: Array.isArray(payload.rePayments) ? payload.rePayments : [],
    projectBuildings: Array.isArray(payload.projectBuildings)
      ? payload.projectBuildings.map((b: any) => ({
          id: b.id,
          projectId: b.project_id,
          buildingCode: b.building_code,
          name: b.name,
          buildingType: b.building_type,
          floors: Number(b.floors) || 10,
          basements: Number(b.basements) || 1,
          apartmentsPerFloor: Number(b.apartments_per_floor) || 4,
          positionX: Number(b.position_x) || 0,
          positionZ: Number(b.position_z) || 0,
          widthM: Number(b.width_m) || 22,
          depthM: Number(b.depth_m) || 16,
          floorHeightM: Number(b.floor_height_m) || 3.2,
          progressPct: Number(b.progress_pct) || 0,
          status: b.status || 'In Progress',
          metadata: (() => {
            try {
              return JSON.parse(b.metadata_json || '{}');
            } catch {
              return {};
            }
          })(),
        }))
      : [],
    projectTasks: Array.isArray(payload.projectTasks)
      ? payload.projectTasks.map((t: any) => ({
          id: t.id,
          taskCode: t.task_code,
          projectId: t.project_id,
          buildingId: t.building_id || '',
          floorId: t.floor_id || '',
          elementId: t.element_id || '',
          elementLabel: t.element_label || '',
          title: t.title,
          description: t.description || '',
          department: t.department || 'Site Operations',
          assignedEmployee: t.assigned_employee || '',
          priority: t.priority || 'Medium',
          startDate: t.start_date,
          dueDate: t.due_date,
          status: t.status || 'Pending',
          estimatedCost: Number(t.estimated_cost) || 0,
          actualCost: Number(t.actual_cost) || 0,
          dependencies: (() => {
            try {
              return JSON.parse(t.dependencies_json || '[]');
            } catch {
              return [];
            }
          })(),
          attachments: (() => {
            try {
              return JSON.parse(t.attachments_json || '[]');
            } catch {
              return [];
            }
          })(),
          comments: (() => {
            try {
              return JSON.parse(t.comments_json || '[]');
            } catch {
              return [];
            }
          })(),
          completionPct: Number(t.completion_pct) || 0,
        }))
      : [],
    projectDocuments: Array.isArray(payload.projectDocuments)
      ? payload.projectDocuments.map((d: any) => ({
          id: d.id,
          projectId: d.project_id,
          docCode: d.doc_code,
          title: d.title,
          category: d.category,
          fileName: d.file_name,
          mimeType: d.mime_type,
          fileSizeBytes: Number(d.file_size_bytes) || 0,
          revision: d.revision || 'Rev 01',
          uploadedBy: d.uploaded_by || 'System',
          notes: d.notes || '',
          approvalStatus: d.approval_status || 'Pending Review',
          createdAt: d.created_at,
        }))
      : [],
    bimSnapshots: Array.isArray(payload.bimSnapshots)
      ? payload.bimSnapshots.map((s: any) => ({
          id: s.id,
          projectId: s.project_id,
          snapshotLabel: s.snapshot_label,
          recordedAt: s.recorded_at,
          recordedBy: s.recorded_by || '',
          overallPct: Number(s.overall_pct) || 0,
          plannedPct: Number(s.planned_pct) || 0,
          buildingStates: (() => {
            try {
              return JSON.parse(s.building_states_json || '{}');
            } catch {
              return {};
            }
          })(),
          floorStates: (() => {
            try {
              return JSON.parse(s.floor_states_json || '{}');
            } catch {
              return {};
            }
          })(),
          notes: s.notes || '',
        }))
      : [],
  };
}

export function mergeBackendSyncIntoState<
  TState extends {
    projects: Project[];
    employees: EmployeeRecord[];
    vendors: VendorRecord[];
    boqItems: BOQItem[];
    tenders: TenderBid[];
    variationOrders: VariationOrder[];
    raBills: RABill[];
    mbEntries: MeasurementBookEntry[];
    mrs: MaterialRequisition[];
    pos: PurchaseOrder[];
    yardStock: YardStockItem[];
    workOrders: SubcontractWorkOrder[];
    assets: AssetRecord[];
    dprs: DPRRecord[];
    documents: DocumentRecord[];
    wbsPhases: WBSPhase[];
    milestones: MilestoneGate[];
    wirs: WIRRecord[];
    mirs: MIRRecord[];
    ncrs: NCRRecord[];
    cubeTests: CubeTestRecord[];
    ptws: PTWRecord[];
    toolboxTalks: ToolboxTalkRecord[];
    safetyAudits: SafetyAuditRecord[];
    crmLeads: CRMLead[];
    crmFollowups: CRMFollowup[];
    crmQuotations: CRMQuotation[];
    crmCollections: CRMCollection[];
    crmUnits: CRMUnit[];
    panrcmApprovals: PANRCMApproval[];
  },
>(prev: TState, payload: Record<string, any>): TState {
  const next = { ...prev };
  const templateProject = prev.projects[0];

  if (Array.isArray(payload.projectsRegistry) && payload.projectsRegistry.length > 0 && templateProject) {
    const incomingProjects: Project[] = payload.projectsRegistry.map((r: any) => {
      const existing = prev.projects.find((p) => p.id === r.id || p.code === r.code);
      if (existing) {
        const buaSqM = Number(r.bua_sqm) > 0 ? Number(r.bua_sqm) : existing.buaSqM;
        const durationMonths = Number(r.duration_months) > 0 ? Number(r.duration_months) : existing.durationMonths;
        const startDate = r.start_date || existing.startDate;
        const targetDate = r.target_date || existing.targetDate;
        const progress =
          typeof r.progress === 'number' ? r.progress : existing.progress;
        const parseJsonSafe = <T,>(raw: any, fallback: T): T => {
          try {
            return raw ? (JSON.parse(String(raw)) as T) : fallback;
          } catch {
            return fallback;
          }
        };
        return {
          ...existing,
          name: r.name || existing.name,
          location: r.location || existing.location,
          city: r.city || existing.city,
          type: r.type || existing.type,
          configuration: r.configuration || existing.configuration,
          buaSqM,
          buaSqFt: buaSqM ? Math.round(buaSqM * 10.7639) : existing.buaSqFt,
          floors: Number(r.floors) > 0 ? Number(r.floors) : existing.floors,
          basements: typeof r.basements === 'number' ? Number(r.basements) : existing.basements,
          durationMonths,
          currentMonth: Number(r.current_month) > 0 ? Number(r.current_month) : existing.currentMonth,
          baselineBudget: Number(r.baseline_budget) > 0 ? Number(r.baseline_budget) : existing.baselineBudget,
          actualCost: typeof r.actual_cost === 'number' ? Number(r.actual_cost) : existing.actualCost,
          controlMode: (r.control_mode === 'PRIMAVERA' || r.control_mode === 'BENCHMARK') ? r.control_mode : existing.controlMode,
          grade: (r.grade === 'Standard' || r.grade === 'Premium' || r.grade === 'Luxury') ? r.grade : existing.grade,
          workDaysPerWeek: Number(r.work_days_per_week) > 0 ? Number(r.work_days_per_week) : existing.workDaysPerWeek,
          progress,
          workforceCount: Number(r.workforce_count) || existing.workforceCount,
          status: (r.status as Project['status']) || existing.status,
          startDate,
          targetDate,
          category: r.category || existing.category,
          clientName: r.client_name || existing.clientName,
          clientId: r.client_id || existing.clientId,
          projectManager: r.project_manager || existing.projectManager,
          department: r.department || existing.department,
          priority: r.priority || existing.priority,
          description: r.description || existing.description,
          siteAddress: r.site_address || existing.siteAddress,
          landAreaSqm: Number(r.land_area_sqm) || existing.landAreaSqm,
          constructionAreaSqm: Number(r.construction_area_sqm) || existing.constructionAreaSqm,
          numBuildings: Number(r.num_buildings) || existing.numBuildings,
          numBlocks: Number(r.num_blocks) || existing.numBlocks,
          numApartments: Number(r.num_apartments) || existing.numApartments,
          numVillas: Number(r.num_villas) || existing.numVillas,
          parkingCapacity: Number(r.parking_capacity) || existing.parkingCapacity,
          landscapeAreaSqm: Number(r.landscape_area_sqm) || existing.landscapeAreaSqm,
          roadInfraDetails: r.road_infra_details || existing.roadInfraDetails,
          scope: r.scope || existing.scope,
          specifications: r.specifications || existing.specifications,
          customFields: r.custom_fields_json ? parseJsonSafe(r.custom_fields_json, existing.customFields || []) : existing.customFields,
          assignedEmployees: r.assigned_employees_json ? parseJsonSafe(r.assigned_employees_json, existing.assignedEmployees || []) : existing.assignedEmployees,
          isIllustrative: Boolean(r.is_illustrative) || existing.isIllustrative,
          isTownship: Boolean(r.is_township) || existing.isTownship,
          isCustom: Boolean(r.is_custom),
        };
      }
      const buaSqM = Number(r.bua_sqm) || 10000;
      const durationMonths = Number(r.duration_months) || 24;
      const startDate = r.start_date || '2026-01-01';
      const newProj: Project = {
        ...templateProject,
        id: r.id,
        code: r.code,
        shortName: String(r.name || r.code).slice(0, 22),
        name: r.name,
        location: r.location || r.city || 'India',
        city: r.city || 'Mumbai',
        type: r.type || 'Commercial / IT Park Tower',
        configuration: r.configuration || 'Imported Project',
        buaSqM,
        buaSqFt: Math.round(buaSqM * 10.764),
        floors: Number(r.floors) > 0 ? Number(r.floors) : 15,
        basements: Number(r.basements) || 1,
        baselineBudget: Number(r.baseline_budget) || 500000000,
        actualCost: Number(r.actual_cost) || 0,
        certifiedWork: 0,
        paidAmount: 0,
        retentionAmount: 0,
        progress: Number(r.progress) || 0,
        startDate,
        targetDate: r.target_date || isoMonthDate(startDate, durationMonths - 1, true),
        durationMonths,
        currentMonth: Number(r.current_month) || 1,
        controlMode: (r.control_mode === 'PRIMAVERA' || r.control_mode === 'BENCHMARK') ? r.control_mode : 'BENCHMARK',
        grade: (r.grade === 'Standard' || r.grade === 'Premium' || r.grade === 'Luxury') ? r.grade : 'Standard',
        workDaysPerWeek: Number(r.work_days_per_week) || 6,
        status: (r.status as Project['status']) || 'On Track',
        workforceCount: Number(r.workforce_count) || 50,
        cranesCount: 1,
        pendingApprovalsCount: 0,
        image: ERP_ASSETS.heroMumbaiSkyline,
        isFlagship: false,
        category: r.category || r.type || 'Construction Project',
        clientName: r.client_name || '',
        clientId: r.client_id || '',
        projectManager: r.project_manager || '',
        department: r.department || 'Executive & PMO',
        priority: r.priority || 'Medium',
        description: r.description || '',
        siteAddress: r.site_address || '',
        landAreaSqm: Number(r.land_area_sqm) || 0,
        constructionAreaSqm: Number(r.construction_area_sqm) || buaSqM,
        numBuildings: Number(r.num_buildings) || 1,
        numBlocks: Number(r.num_blocks) || 1,
        numApartments: Number(r.num_apartments) || 0,
        numVillas: Number(r.num_villas) || 0,
        parkingCapacity: Number(r.parking_capacity) || 0,
        landscapeAreaSqm: Number(r.landscape_area_sqm) || 0,
        roadInfraDetails: r.road_infra_details || '',
        scope: r.scope || '',
        specifications: r.specifications || '',
        isIllustrative: Boolean(r.is_illustrative),
        isTownship: Boolean(r.is_township),
        isCustom: Boolean(r.is_custom),
      };
      const dynamicCurve = buildDynamicSCurve(newProj, [], newProj.baselineBudget);
      return {
        ...newProj,
        sCurveMonthly: dynamicCurve.map((pt) => ({
          month: pt.monthLabel,
          plannedPct: pt.plannedPct,
          earnedPct: pt.actualPct ?? 0,
          plannedCostCr: pt.plannedCostCr,
          actualCostCr: pt.actualCostCr ?? 0,
        })),
      };
    });
    next.projects = mergeByKey(prev.projects, incomingProjects, (p) => p.code || p.id);
  }

  if (Array.isArray(payload.employees)) {
    const mapped: EmployeeRecord[] = payload.employees
      .filter((r: any) => Boolean(r.import_job_id))
      .map((r: any) => ({
        id: r.id,
        projectId: r.project_id || prev.projects[0]?.id || 'PRJ-MUM-WORLI-200',
        empCode: r.emp_code,
        name: r.name,
        designation: r.designation || 'Engineer',
        department: (r.department || 'Site Engineering') as EmployeeRecord['department'],
        pan: r.pan || '',
        aadhaarMasked: r.aadhaar_masked || 'XXXX-XXXX-0000',
        uan: r.uan || '',
        esicNo: r.esic_no || '',
        bocwReg: r.bocw_reg || '',
        monthlyBasic: Number(r.monthly_basic) || 0,
        monthlyAllowances: Number(r.monthly_allowances) || 0,
        overtimePay: Number(r.overtime_pay) || 0,
        yearsOfService: Number(r.years_of_service) || 0,
        joiningDate: r.joining_date || '2026-01-01',
        status: (r.status === 'On Site Rotation' ? 'On Site Rotation' : 'Active'),
      }));
    next.employees = mergeByKey(prev.employees, mapped, (e) => e.empCode);
  }

  if (Array.isArray(payload.vendors)) {
    const mapped: VendorRecord[] = payload.vendors
      .filter((r: any) => Boolean(r.import_job_id))
      .map((r: any) => ({
        id: r.id,
        projectId: r.project_id || prev.projects[0]?.id || 'PRJ-MUM-WORLI-200',
        name: r.name,
        category: r.category || 'Material Supplier',
        gstin: r.gstin || '',
        pan: r.pan || '',
        city: r.city || '',
        tradeLicense: r.trade_license || undefined,
        msmeUdyam: r.msme_udyam || undefined,
        contactPerson: r.contact_person || undefined,
        phone: r.phone || undefined,
        qualityScore: Number(r.quality_score) || 90,
        onTimeDeliveryPct: Number(r.on_time_delivery_pct) || 90,
        activePOValue: Number(r.active_po_value) || 0,
        status: r.status === 'Conditional' ? 'Conditional' : 'Approved Tier-1',
      }));
    next.vendors = mergeByKey(prev.vendors, mapped, (v) => v.name);
  }

  if (Array.isArray(payload.boqItems)) {
    const mapped: BOQItem[] = payload.boqItems.map((r: any) => ({
      id: r.id,
      projectId: r.project_id,
      boqCode: r.boq_code,
      isCode: r.is_code || 'IS 1200',
      description: r.description,
      category: r.category || 'Civil & Structural',
      discipline: r.discipline || r.category || 'Civil & Structural',
      unit: r.unit,
      boqQty: Number(r.boq_qty) || 0,
      executedQty: Number(r.executed_qty) || 0,
      rate: Number(r.rate) || 0,
      actualRate: Number(r.actual_rate) || Number(r.rate) || 0,
      drawingRef: r.drawing_ref || undefined,
    }));
    next.boqItems = mergeByKey(prev.boqItems, mapped, (b) => `${b.projectId}:${b.boqCode}`);
  }

  if (Array.isArray(payload.tenders)) {
    const mapped: TenderBid[] = payload.tenders.map((r: any) => ({
      id: r.id,
      projectId: r.project_id,
      tenderNo: r.tender_no,
      packageTitle: r.package_title,
      issuingAuthority: r.issuing_authority,
      estimatedValue: Number(r.estimated_value) || 0,
      emdAmount: Number(r.emd_amount) || 0,
      submissionDate: r.submission_date,
      status: (r.status as TenderBid['status']) || 'Submitted',
      winProbPct: Number(r.win_prob_pct) || 50,
      clientBudget: Number(r.client_budget) || 0,
      commercialLead: r.commercial_lead || '',
    }));
    next.tenders = mergeByKey(prev.tenders, mapped, (t) => t.tenderNo);
  }

  if (Array.isArray(payload.variationOrders)) {
    const mapped: VariationOrder[] = payload.variationOrders.map((r: any) => ({
      id: r.id,
      projectId: r.project_id,
      voNumber: r.vo_number,
      title: r.title,
      reason: r.reason || '',
      amount: Number(r.amount) || 0,
      claimedAmount: Number(r.claimed_amount) || Number(r.amount) || 0,
      impactDays: Number(r.impact_days) || 0,
      status: (r.status as VariationOrder['status']) || 'Submitted',
    }));
    next.variationOrders = mergeByKey(prev.variationOrders, mapped, (v) => v.voNumber);
  }

  if (Array.isArray(payload.raBills)) {
    const mapped: RABill[] = payload.raBills.map((r: any) => ({
      id: r.id,
      projectId: r.project_id,
      billNumber: r.bill_number,
      contractorName: r.contractor_name || '',
      gstin: r.gstin || '',
      periodEnd: r.period_end,
      grossValue: Number(r.gross_value) || 0,
      retentionPct: Number(r.retention_pct) || 5,
      mobAdvanceRecovery: Number(r.mob_advance_recovery) || 0,
      gstPct: Number(r.gst_pct) || 18,
      tdsPct: Number(r.tds_pct) || 2,
      utrNumber: r.utr_number || '',
      bankName: r.bank_name || '',
      approvalStep: Number(r.approval_step) || 1,
      status: (r.status as RABill['status']) || 'Under QS Verification',
    }));
    next.raBills = mergeByKey(prev.raBills, mapped, (b) => b.billNumber);
  }

  if (Array.isArray(payload.mbEntries)) {
    const mapped: MeasurementBookEntry[] = payload.mbEntries.map((r: any) => ({
      id: r.id,
      projectId: r.project_id,
      mbNumber: r.mb_number,
      boqCode: r.boq_code,
      wirRef: r.wir_ref || '',
      locationGrid: r.location_grid || '',
      description: r.description,
      nos: Number(r.nos) || 1,
      length: Number(r.length) || 0,
      width: Number(r.width) || 0,
      height: Number(r.height) || 0,
      unit: r.unit,
      recordedDate: r.recorded_date,
    }));
    next.mbEntries = mergeByKey(prev.mbEntries, mapped, (m) => m.mbNumber);
  }

  if (Array.isArray(payload.mrs)) {
    const mapped: MaterialRequisition[] = payload.mrs.map((r: any) => ({
      id: r.id,
      projectId: r.project_id,
      mrNumber: r.mr_number,
      materialName: r.material_name,
      spec: r.spec || '',
      mainCategory: r.main_category || '',
      subCategory: r.sub_category || '',
      wbsCode: r.wbs_code || '',
      targetSite: r.target_site || '',
      qty: Number(r.qty) || 0,
      unit: r.unit,
      requiredBy: r.required_by,
      requestedBy: r.requested_by,
      status: (r.status as MaterialRequisition['status']) || 'Pending Approval',
      buildingId: r.building_id || undefined,
      buildingName: r.building_name || undefined,
      floorId: r.floor_id || undefined,
      floorName: r.floor_name || undefined,
    }));
    next.mrs = mergeByKey(prev.mrs, mapped, (m) => m.mrNumber);
  }

  if (Array.isArray(payload.pos)) {
    const mapped: PurchaseOrder[] = payload.pos.map((r: any) => ({
      id: r.id,
      projectId: r.project_id,
      poNumber: r.po_number,
      vendorName: r.vendor_name,
      gstin: r.gstin || '',
      materialSummary: r.material_summary,
      baseAmount: Number(r.base_amount) || 0,
      cgstPct: Number(r.cgst_pct) || 9,
      sgstPct: Number(r.sgst_pct) || 9,
      deliveryDate: r.delivery_date,
      poDate: r.po_date || '',
      qty: Number(r.qty) || 1,
      unit: r.unit || 'Nos',
      unitRate: Number(r.unit_rate) || 0,
      status:
        r.status === 'Dispatched' || r.status === 'Partially Delivered' ? r.status : 'Issued',
    }));
    next.pos = mergeByKey(prev.pos, mapped, (p) => p.poNumber);
  }

  if (Array.isArray(payload.yardStock)) {
    const mapped: YardStockItem[] = payload.yardStock
      .filter((r: any) => Boolean(r.import_job_id) || Number(r.central_yard_qty) > 0)
      .map((r: any) => ({
        id: r.id,
        itemCode: r.item_code,
        itemName: r.item_name,
        spec: r.spec || '',
        category: r.category || 'General',
        unit: r.unit,
        centralYardQty: Number(r.central_yard_qty) || 0,
        siteAQty: Number(r.site_a_qty) || 0,
        siteBQty: Number(r.site_b_qty) || 0,
        reorderThreshold: Number(r.reorder_threshold) || 0,
      }));
    if (mapped.length > 0) {
      next.yardStock = mergeByKey(prev.yardStock, mapped, (s) => s.itemCode);
    }
  }

  if (Array.isArray(payload.workOrders)) {
    const mapped: SubcontractWorkOrder[] = payload.workOrders.map((r: any) => ({
      id: r.id,
      projectId: r.project_id,
      woNumber: r.wo_number,
      contractorName: r.contractor_name,
      gstin: r.gstin || '',
      scope: r.scope,
      supplySplit: r.supply_split || '',
      measurementStandard: r.measurement_standard || 'IS 1200',
      retentionPct: Number(r.retention_pct) || 5,
      mobAdvancePct: Number(r.mob_advance_pct) || 10,
      contractValue: Number(r.contract_value) || 0,
      certifiedToDate: Number(r.certified_to_date) || 0,
      status: r.status === 'Completed' ? 'Completed' : 'Active',
    }));
    next.workOrders = mergeByKey(prev.workOrders, mapped, (w) => w.woNumber);
  }

  if (Array.isArray(payload.assets)) {
    const mapped: AssetRecord[] = payload.assets.map((r: any) => ({
      id: r.id,
      projectId: r.project_id,
      assetCode: r.asset_code,
      name: r.name,
      category: (r.category as AssetRecord['category']) || 'Heavy Crane',
      makeModel: r.make_model || '',
      assignedStaff: r.assigned_staff || '',
      dailyRateINR: Number(r.daily_rate_inr) || 0,
      utilizationPct: Number(r.utilization_pct) || 0,
      nextServiceDate: r.next_service_date || '',
      status: r.status === 'Scheduled Maintenance' ? 'Scheduled Maintenance' : 'Operational',
    }));
    next.assets = mergeByKey(prev.assets, mapped, (a) => a.assetCode);
  }

  if (Array.isArray(payload.dprs)) {
    const mapped: DPRRecord[] = payload.dprs.map((r: any) => ({
      id: r.dpr_code || r.id,
      projectId: r.project_id,
      date: r.dpr_date,
      shift:
        r.shift === 'Night Pour Shift (20:00-06:00)'
          ? 'Night Pour Shift (20:00-06:00)'
          : 'Day Shift (08:00-20:00)',
      weather: r.weather || 'Clear',
      masons: Number(r.masons) || 0,
      barBenders: Number(r.bar_benders) || 0,
      carpenters: Number(r.carpenters) || 0,
      helpers: Number(r.helpers) || 0,
      mepTechs: Number(r.mep_techs) || 0,
      activitySummary: r.activity_summary,
      achievedQty: r.achieved_qty || '',
      delayNote: r.delay_note || 'None',
      buildingId: r.building_id || undefined,
      buildingName: r.building_name || undefined,
      floorId: r.floor_id || undefined,
      floorName: r.floor_name || undefined,
    }));
    next.dprs = mergeByKey(prev.dprs, mapped, (d) => `${d.projectId}:${d.id}`);
  }

  if (Array.isArray(payload.documents)) {
    const mapped: DocumentRecord[] = payload.documents.map((r: any) => ({
      id: r.id,
      projectId: r.project_id,
      docNumber: r.doc_number,
      title: r.title,
      category: (r.category as DocumentRecord['category']) || 'IFC Drawing',
      revision: r.revision || 'Rev 00',
      issuedBy: r.issued_by || '',
      issueDate: r.issue_date,
      status: (r.status as DocumentRecord['status']) || 'Under Authority Review',
    }));
    next.documents = mergeByKey(prev.documents, mapped, (d) => d.docNumber);
  }

  if (Array.isArray(payload.wbsPhases) && payload.wbsPhases.length > 0) {
    const projectMap = new Map(next.projects.map((p) => [p.id, p]));
    const mapped: WBSPhase[] = payload.wbsPhases.map((r: any) => {
      const existing = prev.wbsPhases.find(
        (w) => w.projectId === r.project_id && w.wbsCode === r.wbs_code
      );
      const proj = projectMap.get(r.project_id);
      const rawPhase: WBSPhase = {
        id: existing?.id || r.id,
        projectId: r.project_id,
        wbsCode: r.wbs_code,
        name: r.name,
        startMonth: Number(r.start_month) || existing?.startMonth || 1,
        durationMonths: Number(r.duration_months) || existing?.durationMonths || 1,
        progress: Number(r.progress) || 0,
        weightPct: Number(r.weight_pct) || existing?.weightPct || 10,
        isCritical: Boolean(r.is_critical),
        predecessorIds: existing?.predecessorIds || [],
        owner: r.owner || existing?.owner || '',
        status: (r.status as WBSPhase['status']) || 'Planned',
        startDate: r.start_date || '',
        finishDate: r.finish_date || '',
      };
      return syncWBSPhaseDates(
        rawPhase,
        proj?.startDate,
        proj?.workDaysPerWeek || 6,
        Boolean(r.start_date || r.finish_date)
      );
    });
    const syncedScheduleProjIds = new Set<string>(
      payload.wbsPhases
        .filter((r: any) => r.import_job_id === 'PMO-EXCEL-SYNC')
        .map((r: any) => String(r.project_id || ''))
        .filter(Boolean)
    );
    const preservedPrevPhases =
      syncedScheduleProjIds.size > 0
        ? prev.wbsPhases.filter((p) => !syncedScheduleProjIds.has(p.projectId))
        : prev.wbsPhases;
    next.wbsPhases = mergeByKey(preservedPrevPhases, mapped, (w) => `${w.projectId}:${w.wbsCode}`);

    const affectedProjectIds = new Set(mapped.map((m) => m.projectId));
    next.projects = next.projects.map((prj) => {
      if (!affectedProjectIds.has(prj.id)) return prj;
      const projPhases = next.wbsPhases.filter((w) => w.projectId === prj.id);
      if (projPhases.length === 0) return prj;
      const weighted = Math.round(computeActualCumulativePct(projPhases, prj.progress));
      const maxEnd = Math.ceil(
        projPhases.reduce((mx, p) => Math.max(mx, (p.startMonth || 1) + Math.max(0.5, p.durationMonths || 1)), 0)
      );
      const nextDuration = Math.max(prj.durationMonths || 24, maxEnd);
      const updatedBase: Project = {
        ...prj,
        durationMonths: nextDuration,
        targetDate: prj.startDate ? isoMonthDate(prj.startDate, nextDuration - 1, true) : prj.targetDate,
        progress: weighted,
        shortName: `${prj.name.split(' ').slice(0, 2).join(' ')} (${weighted}%)`,
      };
      const dynamicCurve = buildDynamicSCurve(updatedBase, projPhases, updatedBase.baselineBudget);
      return {
        ...updatedBase,
        sCurveMonthly: dynamicCurve.map((pt) => ({
          month: pt.monthLabel,
          plannedPct: pt.plannedPct,
          earnedPct: pt.actualPct ?? 0,
          plannedCostCr: pt.plannedCostCr,
          actualCostCr: pt.actualCostCr ?? 0,
        })),
      };
    });
  }

  if (Array.isArray(payload.milestones) && payload.milestones.length > 0) {
    const projectMap = new Map(next.projects.map((p) => [p.id, p]));
    const mapped: MilestoneGate[] = payload.milestones.map((r: any) => {
      const proj = projectMap.get(r.project_id);
      return syncMilestoneDates(
        {
          id: r.id,
          projectId: r.project_id,
          code: r.code,
          title: r.title,
          baselineMonth: Number(r.baseline_month) || 1,
          forecastMonth: Number(r.forecast_month) || 1,
          status: (r.status as MilestoneGate['status']) || 'On-Track',
          contractPenaltyNote: r.contract_penalty_note || '',
          phaseId: r.phase_id || '',
          targetDate: r.target_date || '',
          forecastDate: r.forecast_date || '',
        },
        proj?.startDate,
        Boolean(r.target_date || r.forecast_date)
      );
    });
    const syncedMilestoneProjIds = new Set<string>(
      payload.milestones
        .filter((r: any) => r.import_job_id === 'PMO-EXCEL-SYNC')
        .map((r: any) => String(r.project_id || ''))
        .filter(Boolean)
    );
    const preservedPrevMilestones =
      syncedMilestoneProjIds.size > 0
        ? prev.milestones.filter((m) => !syncedMilestoneProjIds.has(m.projectId))
        : prev.milestones;
    next.milestones = mergeByKey(preservedPrevMilestones, mapped, (m) => `${m.projectId}:${m.code}`);
  }

  if (Array.isArray(payload.qaqcRecords)) {
    const wirs: WIRRecord[] = [];
    const mirs: MIRRecord[] = [];
    const ncrs: NCRRecord[] = [];
    const cubes: CubeTestRecord[] = [];
    for (const r of payload.qaqcRecords) {
      if (r.record_type === 'WIR') {
        wirs.push({
          id: r.id,
          projectId: r.project_id,
          wirNo: r.ref_no,
          location: r.location || '',
          activity: r.title_or_material,
          inspectionDate: r.inspection_date,
          inspector: r.inspector_or_supplier || '',
          result: (r.status as WIRRecord['result']) || 'Approved',
        });
      } else if (r.record_type === 'MIR') {
        mirs.push({
          id: r.id,
          projectId: r.project_id,
          mirNo: r.ref_no,
          material: r.title_or_material,
          supplier: r.inspector_or_supplier || '',
          batchQty: r.metric_value || '',
          tcVerified: true,
          status: r.status === 'Result' || r.status === 'Quarantined' ? 'Result' : 'Accepted',
        });
      } else if (r.record_type === 'NCR') {
        ncrs.push({
          id: r.id,
          projectId: r.project_id,
          ncrNo: r.ref_no,
          location: r.location || '',
          issueDescription: r.title_or_material,
          severity: r.severity === 'Major' ? 'Major' : 'Minor',
          rootCauseAction: r.root_cause || '',
          status: r.status === 'Rectified & Closed' ? 'Rectified & Closed' : 'Open',
        });
      } else if (r.record_type === 'CUBE_TEST') {
        cubes.push({
          id: r.id,
          projectId: r.project_id,
          sampleId: r.ref_no,
          grade: r.metric_value || 'M40',
          pourLocation: r.location || '',
          castDate: r.inspection_date,
          strength7DayMPa: 32,
          strength28DayMPa: null,
          status: 'Pending 28-Day Crush',
        });
      }
    }
    if (wirs.length) next.wirs = mergeByKey(prev.wirs, wirs, (x) => x.wirNo);
    if (mirs.length) next.mirs = mergeByKey(prev.mirs, mirs, (x) => x.mirNo);
    if (ncrs.length) next.ncrs = mergeByKey(prev.ncrs, ncrs, (x) => x.ncrNo);
    if (cubes.length) next.cubeTests = mergeByKey(prev.cubeTests, cubes, (x) => x.sampleId);
  }

  if (Array.isArray(payload.hseRecords)) {
    const ptws: PTWRecord[] = [];
    const talks: ToolboxTalkRecord[] = [];
    const audits: SafetyAuditRecord[] = [];
    for (const r of payload.hseRecords) {
      if (r.record_type === 'PTW') {
        ptws.push({
          id: r.id,
          projectId: r.project_id,
          permitNo: r.ref_no,
          workType: (r.title_or_work_type as PTWRecord['workType']) || 'Hot Work / Welding',
          zone: r.zone || '',
          windLimitNote: r.remarks || '',
          validDate: r.record_date,
          safetyOfficer: r.officer_or_conductor || '',
          status: r.status === 'Closed' ? 'Closed' : 'Active',
        });
      } else if (r.record_type === 'TOOLBOX_TALK') {
        talks.push({
          id: r.id,
          projectId: r.project_id,
          date: r.record_date,
          topic: r.title_or_work_type,
          conductor: r.officer_or_conductor || '',
          attendeesCount: Number(r.score_or_count) || 20,
          language: 'Hindi / Marathi',
        });
      } else {
        audits.push({
          id: r.id,
          projectId: r.project_id,
          auditRef: r.ref_no,
          authority: 'Internal HSE Audit',
          date: r.record_date,
          scorePct: Number(r.score_or_count) || 90,
          openObservations: 0,
          status: r.status === 'Follow-up Due' ? 'Follow-up Due' : 'Compliant',
        });
      }
    }
    if (ptws.length) next.ptws = mergeByKey(prev.ptws, ptws, (x) => x.permitNo);
    if (talks.length) next.toolboxTalks = mergeByKey(prev.toolboxTalks, talks, (x) => x.id);
    if (audits.length) next.safetyAudits = mergeByKey(prev.safetyAudits, audits, (x) => x.auditRef);
  }

  if (Array.isArray(payload.crmLeads)) {
    const mapped: CRMLead[] = payload.crmLeads.map((r: any) => ({
      id: r.id,
      projectId: r.project_id || prev.projects[0]?.id || 'PRJ-MUM-WORLI-200',
      leadCode: r.lead_code,
      buyerName: r.buyer_name,
      phone: r.phone || '',
      email: r.email || '',
      isNRI: Boolean(r.is_nri),
      source: (r.source as CRMLead['source']) || 'Walk-in',
      budgetCr: Number(r.budget_cr) || 0,
      preferredUnitType: r.preferred_unit_type || '3 BHK',
      stage: (r.stage as CRMLead['stage']) || 'New Enquiry',
      assignedRM: r.assigned_rm || '',
      lastContacted: r.last_contacted || '',
    }));
    next.crmLeads = mergeByKey(prev.crmLeads, mapped, (l) => l.leadCode);
  }

  if (Array.isArray(payload.crmFollowups)) {
    const mapped: CRMFollowup[] = payload.crmFollowups.map((r: any) => ({
      id: r.id,
      projectId: r.project_id || prev.projects[0]?.id || 'PRJ-MUM-WORLI-200',
      leadId: r.lead_id || '',
      buyerName: r.buyer_name,
      channel: (r.channel as CRMFollowup['channel']) || 'Call',
      scheduledDate: r.scheduled_date,
      notes: r.notes || '',
      status: r.status === 'Completed' ? 'Completed' : 'Scheduled',
    }));
    next.crmFollowups = mergeByKey(prev.crmFollowups, mapped, (f) => f.id);
  }

  if (Array.isArray(payload.crmQuotations)) {
    const mapped: CRMQuotation[] = payload.crmQuotations.map((r: any) => ({
      id: r.id,
      projectId: r.project_id || prev.projects[0]?.id || 'PRJ-MUM-WORLI-200',
      quoteNo: r.quote_no,
      buyerName: r.buyer_name,
      unitNumber: r.unit_number,
      baseAgreementValue: Number(r.base_agreement_value) || 0,
      stampDutyPct: Number(r.stamp_duty_pct) || 6,
      registrationFee: Number(r.registration_fee) || 30000,
      gstPct: Number(r.gst_pct) || 5,
      discountAmount: Number(r.discount_amount) || 0,
      validUntil: r.valid_until,
      status: (r.status as CRMQuotation['status']) || 'Sent',
    }));
    next.crmQuotations = mergeByKey(prev.crmQuotations, mapped, (q) => q.quoteNo);
  }

  if (Array.isArray(payload.crmTransactions)) {
    const mapped: CRMCollection[] = payload.crmTransactions.map((r: any) => ({
      id: r.id,
      projectId: r.project_id || prev.projects[0]?.id || 'PRJ-MUM-WORLI-200',
      demandNo: r.demand_no,
      bookingNo: r.booking_no || '',
      buyerName: r.buyer_name,
      unitNumber: r.unit_number || '',
      milestoneName: r.milestone_name || '',
      milestonePct: Number(r.milestone_pct) || 0,
      demandAmount: Number(r.demand_amount) || 0,
      receivedAmount: Number(r.received_amount) || 0,
      paymentMode: (r.payment_mode as CRMCollection['paymentMode']) || 'RTGS',
      bankName: r.bank_name || '',
      dueDate: r.due_date,
      status:
        r.status === 'Cleared to RERA Escrow' || r.status === 'Overdue' ? r.status : 'Due',
    }));
    next.crmCollections = mergeByKey(prev.crmCollections, mapped, (c) => c.demandNo);
  }

  if (Array.isArray(payload.reUnits)) {
    const mapped: CRMUnit[] = payload.reUnits
      .filter((r: any) => Boolean(r.import_job_id))
      .map((r: any) => ({
        id: r.id,
        projectId: r.project_id || prev.projects[0]?.id || 'PRJ-MUM-WORLI-200',
        unitNumber: r.unit_number,
        towerWing: r.tower_wing || 'Tower A',
        floor: Number(r.floor) || 1,
        configuration: r.configuration || '3 BHK',
        carpetSqFt: Number(r.carpet_sqft) || 1000,
        basePrice: Number(r.base_price) || 0,
        facing: r.facing || 'East',
        status: (r.status as CRMUnit['status']) || 'Available',
        buyerName: r.buyer_name || undefined,
      }));
    if (mapped.length > 0) {
      next.crmUnits = mergeByKey(prev.crmUnits, mapped, (u) => `${u.projectId}:${u.unitNumber}`);
    }
  }

  if (Array.isArray(payload.approvals) && payload.approvals.length > 0) {
    const mapped: PANRCMApproval[] = payload.approvals.map((r: any) => ({
      id: stableNumericId(r.approval_code || r.id),
      projectId: r.project_id || prev.projects[0]?.id || 'PRJ-MUM-WORLI-200',
      name: `${r.approval_code} · ${r.title}`,
      dept: 'External Authorities',
      authority: r.authority || 'Internal Workflow',
      stage: 'Construction',
      applicable: 'Yes',
      status:
        r.status === 'Approved'
          ? 'Approved'
          : r.status === 'Action Needed'
          ? 'Action Needed'
          : 'Under Scrutiny',
      kanbanCol: r.status === 'Approved' ? 'Approved' : 'Scrutiny',
      remarks: `${r.approval_type} · ${r.department || 'General'} · Req: ${r.requester || 'N/A'}${
        r.amount_inr ? ` · ₹${Number(r.amount_inr).toLocaleString('en-IN')}` : ''
      }`,
    }));
    next.panrcmApprovals = mergeByKey(prev.panrcmApprovals, mapped, (a) => `${a.projectId}:${a.id}`);
  }

  return next;
}
