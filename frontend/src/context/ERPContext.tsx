import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
  DivisionId,
  SubmoduleId,
  CRMTabId,
  AITabId,
  Project,
  WBSPhase,
  MilestoneGate,
  PlanningCoefficients,
  TaskItem,
  NotificationItem,
  BOQItem,
  TenderBid,
  PreBidQuery,
  CommercialBudgetConfig,
  ContractCommercialTerms,
  QTOProjectConfig,
  VariationOrder,
  RABill,
  MaterialRequisition,
  PurchaseOrder,
  GRNRecord,
  YardStockItem,
  WorkRequisition,
  SubcontractWorkOrder,
  JointMeasurementSheet,
  SubcontractorCOPCertificate,
  MeasurementBookEntry,
  ExtraItemAnalysis,
  SupplierAPInvoice,
  GSTReturnRecord,
  EmployeeRecord,
  HRCandidate,
  HRCredentialRecord,
  CampAuditRecord,
  ContractClause,
  VendorRecord,
  DocumentRecord,
  AssetRecord,
  LookaheadItem,
  DPRRecord,
  EquipmentLog,
  MaterialWasteRecord,
  JMRRecord,
  ShopDrawingRecord,
  RFIRecord,
  MaterialSubmittal,
  WIRRecord,
  MIRRecord,
  NCRRecord,
  CubeTestRecord,
  PTWRecord,
  ToolboxTalkRecord,
  SafetyAuditRecord,
  CRMLead,
  CRMFollowup,
  CRMUnit,
  CRMQuotation,
  CRMBooking,
  CRMCollection,
  CRMHandover,
  CRMTicket,
  ExecutiveProfile,
  PANRCMApproval,
  PANRCMChallan,
  PANRCMKanbanCol,
  PANRCMRenewal,
  PANRCMRuleConfig,
  PANRCMStatus,
  PANRCMTabId,
  ProjectBuildingRecord,
  ProjectDocumentRecord,
  ProjectTaskRecord,
  BIMProgressSnapshotRecord,
} from '../types/erp';
import {
  BIMModelVersion,
  BuildingType,
  ConstructionPhase15,
  Project3DConfig,
  ProjectBIMBundle,
} from '../types/bim3d';
import { AuthUser } from '../types/auth';
import { EffectivePermissionsMap, PermissionActionKey } from '../types/superAdmin';
import { apiFetch, clearInMemoryAuthToken, getInMemoryAuthToken, setInMemoryAuthToken } from '../services/api';
import { fetchSyncedErpData } from '../services/importApi';
import {
  EMPTY_DB_EXTENDED,
  ErpDbExtendedCollections,
  ErpDbSummary,
  extractDbExtendedCollections,
  mergeBackendSyncIntoState,
} from '../utils/dbSyncMapper';
import {
  ERP_NAV_STATE_KEY,
  SUPER_ADMIN_TAB_KEY,
  isSuperAdminRoute,
  navigateToPath,
} from '../utils/navigation';
import {
  buildInitialBIMRegistry,
  createProjectBIMBundle,
} from '../data/bim3dData';
import {
  computeWeightedPhysicalProgress,
  deriveVisualState,
  recomputeFloorsFromElements,
} from '../utils/bimAnalytics';
import {
  buildInitialPANRCMApprovals,
  INITIAL_PANRCM_CHALLANS,
  INITIAL_PANRCM_CONFIGS,
  INITIAL_PANRCM_RENEWALS,
  statusToKanban,
} from '../data/panrcmData';
import {
  DEFAULT_INDIAN_COEFFICIENTS,
  buildDynamicSCurve,
  buildIndianBenchmarkWBS,
  buildIndianMilestones,
  computeActualCumulativePct,
  computeIndianDuration,
  computeIndianProjectBAC,
  hydratePlanningCoefficients,
  isoMonthDate,
  syncMilestoneDates,
  syncWBSPhaseDates,
} from '../utils/pmoIndianEngine';
import { buildDefaultQTOConfig } from '../utils/estimationIndianEngine';
import {
  INITIAL_PROJECTS,
  INITIAL_WBS_PHASES,
  INITIAL_MILESTONES,
  INITIAL_PLANNING_COEFFICIENTS,
  INITIAL_TASKS,
  INITIAL_NOTIFICATIONS,
  INITIAL_BOQ_ITEMS,
  INITIAL_TENDERS,
  INITIAL_PREBID_QUERIES,
  INITIAL_COMMERCIAL_BUDGETS,
  INITIAL_CONTRACT_TERMS,
  INITIAL_QTO_CONFIGS,
  INITIAL_VARIATION_ORDERS,
  INITIAL_RA_BILLS,
  INITIAL_MRS,
  INITIAL_POS,
  INITIAL_GRNS,
  INITIAL_YARD_STOCK,
  INITIAL_WORK_REQUISITIONS,
  INITIAL_WORK_ORDERS,
  INITIAL_JMS,
  INITIAL_SUBCONTRACTOR_COPS,
  INITIAL_MB_ENTRIES,
  INITIAL_EXTRA_ITEMS,
  INITIAL_SUPPLIER_AP_INVOICES,
  INITIAL_GST_RETURNS,
  INITIAL_EMPLOYEES,
  INITIAL_HR_CANDIDATES,
  INITIAL_HR_CREDENTIALS,
  INITIAL_CAMP_AUDITS,
  INITIAL_CONTRACTS,
  INITIAL_VENDORS,
  INITIAL_DOCUMENTS,
  INITIAL_ASSETS,
  INITIAL_LOOKAHEAD,
  INITIAL_DPRS,
  INITIAL_EQUIPMENT_LOGS,
  INITIAL_WASTE_RECORDS,
  INITIAL_JMRS,
  INITIAL_SHOP_DRAWINGS,
  INITIAL_RFIS,
  INITIAL_SUBMITTALS,
  INITIAL_WIRS,
  INITIAL_MIRS,
  INITIAL_NCRS,
  INITIAL_CUBE_TESTS,
  INITIAL_PTWS,
  INITIAL_TOOLBOX_TALKS,
  INITIAL_SAFETY_AUDITS,
  INITIAL_CRM_LEADS,
  INITIAL_CRM_FOLLOWUPS,
  INITIAL_CRM_UNITS,
  INITIAL_CRM_QUOTATIONS,
  INITIAL_CRM_BOOKINGS,
  INITIAL_CRM_COLLECTIONS,
  INITIAL_CRM_HANDOVERS,
  INITIAL_CRM_TICKETS,
} from '../data/initialData';

const UI_PREFS_STORAGE_KEY = 'sams_india_ui_prefs_v1';

const DEFAULT_PROFILE: ExecutiveProfile = {
  name: 'Rajesh Sharma',
  role: 'Director — Infrastructure & Real Estate',
  location: 'Mumbai HQ · Lower Parel',
  empCode: 'EMP-001',
  dinNumber: 'DIN-08492104',
  reraSignatoryId: 'MAHARERA-AUTH-P51900048120',
  email: 'rajesh.sharma@samsindia.in',
  phone: '+91 98201 44510',
  tenureYears: 14,
  signingLimitCr: 25,
  bio: 'Leads pan-India high-rise residential, commercial IT, and institutional execution across Mumbai, NCR, Bengaluru, and Pune with direct oversight on RA/GCC billing, MahaRERA escrow compliance, and critical-path tower delivery.',
  officeHours: 'Mon–Sat · 09:00 – 19:30 IST',
};

interface PersistedState {
  activeProjectId: string;
  theme: 'light' | 'dark';
  profile: ExecutiveProfile;
  projects: Project[];
  wbsPhases: WBSPhase[];
  milestones: MilestoneGate[];
  coefficients: PlanningCoefficients;
  tasks: TaskItem[];
  notifications: NotificationItem[];
  boqItems: BOQItem[];
  tenders: TenderBid[];
  preBidQueries: PreBidQuery[];
  commercialBudgets: Record<string, CommercialBudgetConfig>;
  contractCommercialTerms: Record<string, ContractCommercialTerms>;
  qtoConfigs: Record<string, QTOProjectConfig>;
  variationOrders: VariationOrder[];
  raBills: RABill[];
  mrs: MaterialRequisition[];
  pos: PurchaseOrder[];
  grns: GRNRecord[];
  yardStock: YardStockItem[];
  workRequisitions: WorkRequisition[];
  workOrders: SubcontractWorkOrder[];
  jmsList: JointMeasurementSheet[];
  copCertificates: SubcontractorCOPCertificate[];
  mbEntries: MeasurementBookEntry[];
  extraItems: ExtraItemAnalysis[];
  supplierAPInvoices: SupplierAPInvoice[];
  gstReturns: GSTReturnRecord[];
  employees: EmployeeRecord[];
  hrCandidates: HRCandidate[];
  hrCredentials: HRCredentialRecord[];
  campAudits: CampAuditRecord[];
  contracts: ContractClause[];
  vendors: VendorRecord[];
  documents: DocumentRecord[];
  assets: AssetRecord[];
  lookahead: LookaheadItem[];
  dprs: DPRRecord[];
  equipmentLogs: EquipmentLog[];
  wasteRecords: MaterialWasteRecord[];
  jmrs: JMRRecord[];
  shopDrawings: ShopDrawingRecord[];
  rfis: RFIRecord[];
  submittals: MaterialSubmittal[];
  wirs: WIRRecord[];
  mirs: MIRRecord[];
  ncrs: NCRRecord[];
  cubeTests: CubeTestRecord[];
  ptws: PTWRecord[];
  toolboxTalks: ToolboxTalkRecord[];
  safetyAudits: SafetyAuditRecord[];
  crmLeads: CRMLead[];
  crmFollowups: CRMFollowup[];
  crmUnits: CRMUnit[];
  crmQuotations: CRMQuotation[];
  crmBookings: CRMBooking[];
  crmCollections: CRMCollection[];
  crmHandovers: CRMHandover[];
  crmTickets: CRMTicket[];
  panrcmApprovals: PANRCMApproval[];
  panrcmChallans: PANRCMChallan[];
  panrcmRenewals: PANRCMRenewal[];
  panrcmConfigs: PANRCMRuleConfig[];
  bimRegistry: Record<string, ProjectBIMBundle>;
}

function loadInitialState(): PersistedState {
  let savedProjectId = 'PRJ-MUM-WORLI-200';
  let savedTheme: 'light' | 'dark' = 'light';
  try {
    localStorage.removeItem('sams_india_erp_state_v1');
    const rawPrefs = localStorage.getItem(UI_PREFS_STORAGE_KEY);
    if (rawPrefs) {
      const prefs = JSON.parse(rawPrefs) as { activeProjectId?: string; theme?: 'light' | 'dark' };
      if (prefs.activeProjectId) savedProjectId = prefs.activeProjectId;
      if (prefs.theme === 'dark') savedTheme = 'dark';
    }
  } catch {
    // ignore storage access issues
  }
  return {
    activeProjectId: savedProjectId,
    theme: savedTheme,
    profile: DEFAULT_PROFILE,
    projects: INITIAL_PROJECTS,
    wbsPhases: INITIAL_WBS_PHASES,
    milestones: INITIAL_MILESTONES,
    coefficients: INITIAL_PLANNING_COEFFICIENTS,
    tasks: INITIAL_TASKS,
    notifications: INITIAL_NOTIFICATIONS,
    boqItems: INITIAL_BOQ_ITEMS,
    tenders: INITIAL_TENDERS,
    preBidQueries: INITIAL_PREBID_QUERIES,
    commercialBudgets: INITIAL_COMMERCIAL_BUDGETS,
    contractCommercialTerms: INITIAL_CONTRACT_TERMS,
    qtoConfigs: INITIAL_QTO_CONFIGS,
    variationOrders: INITIAL_VARIATION_ORDERS,
    raBills: INITIAL_RA_BILLS,
    mrs: INITIAL_MRS,
    pos: INITIAL_POS,
    grns: INITIAL_GRNS,
    yardStock: INITIAL_YARD_STOCK,
    workRequisitions: INITIAL_WORK_REQUISITIONS,
    workOrders: INITIAL_WORK_ORDERS,
    jmsList: INITIAL_JMS,
    copCertificates: INITIAL_SUBCONTRACTOR_COPS,
    mbEntries: INITIAL_MB_ENTRIES,
    extraItems: INITIAL_EXTRA_ITEMS,
    supplierAPInvoices: INITIAL_SUPPLIER_AP_INVOICES,
    gstReturns: INITIAL_GST_RETURNS,
    employees: INITIAL_EMPLOYEES,
    hrCandidates: INITIAL_HR_CANDIDATES,
    hrCredentials: INITIAL_HR_CREDENTIALS,
    campAudits: INITIAL_CAMP_AUDITS,
    contracts: INITIAL_CONTRACTS,
    vendors: INITIAL_VENDORS,
    documents: INITIAL_DOCUMENTS,
    assets: INITIAL_ASSETS,
    lookahead: INITIAL_LOOKAHEAD,
    dprs: INITIAL_DPRS,
    equipmentLogs: INITIAL_EQUIPMENT_LOGS,
    wasteRecords: INITIAL_WASTE_RECORDS,
    jmrs: INITIAL_JMRS,
    shopDrawings: INITIAL_SHOP_DRAWINGS,
    rfis: INITIAL_RFIS,
    submittals: INITIAL_SUBMITTALS,
    wirs: INITIAL_WIRS,
    mirs: INITIAL_MIRS,
    ncrs: INITIAL_NCRS,
    cubeTests: INITIAL_CUBE_TESTS,
    ptws: INITIAL_PTWS,
    toolboxTalks: INITIAL_TOOLBOX_TALKS,
    safetyAudits: INITIAL_SAFETY_AUDITS,
    crmLeads: INITIAL_CRM_LEADS,
    crmFollowups: INITIAL_CRM_FOLLOWUPS,
    crmUnits: INITIAL_CRM_UNITS,
    crmQuotations: INITIAL_CRM_QUOTATIONS,
    crmBookings: INITIAL_CRM_BOOKINGS,
    crmCollections: INITIAL_CRM_COLLECTIONS,
    crmHandovers: INITIAL_CRM_HANDOVERS,
    crmTickets: INITIAL_CRM_TICKETS,
    panrcmApprovals: buildInitialPANRCMApprovals(),
    panrcmChallans: INITIAL_PANRCM_CHALLANS,
    panrcmRenewals: INITIAL_PANRCM_RENEWALS,
    panrcmConfigs: INITIAL_PANRCM_CONFIGS,
    bimRegistry: buildInitialBIMRegistry(INITIAL_PROJECTS),
  };
}

interface ERPContextValue extends PersistedState {
  activeProject: Project;
  activeDivision: DivisionId;
  activeSubmodule: SubmoduleId;
  activeCrmTab: CRMTabId;
  activeApprovalTab: PANRCMTabId;
  activeAiTab: AITabId;
  sidebarOpen: boolean;
  searchOpen: boolean;
  notificationsOpen: boolean;
  profileOpen: boolean;
  setActiveProjectId: (id: string) => void;
  navigateTo: (
    division: DivisionId,
    submodule: SubmoduleId,
    crmTab?: CRMTabId,
    approvalTab?: PANRCMTabId,
    aiTab?: AITabId
  ) => void;
  setActiveCrmTab: (tab: CRMTabId) => void;
  setActiveApprovalTab: (tab: PANRCMTabId) => void;
  setActiveAiTab: (tab: AITabId) => void;
  setSidebarOpen: (open: boolean) => void;
  setSearchOpen: (open: boolean) => void;
  setNotificationsOpen: (open: boolean) => void;
  setProfileOpen: (open: boolean) => void;
  updateProfile: (updates: Partial<ExecutiveProfile>) => Promise<{ ok: boolean; error?: string }>;
  toggleTheme: () => void;
  resetDemoData: () => void;

  // Mutation handlers
  updateWBSPhaseProgress: (phaseId: string, progress: number) => void;
  addWBSPhase: (phase: Omit<WBSPhase, 'id'>) => void;
  replaceProjectWBSPhases: (projectId: string, phases: Omit<WBSPhase, 'id'>[]) => void;
  updateWBSPhase: (phaseId: string, updates: Partial<WBSPhase>) => void;
  deleteWBSPhase: (phaseId: string) => void;
  updateMilestoneGate: (milestoneId: string, updates: Partial<MilestoneGate>) => void;
  addMilestoneGate: (gate: Omit<MilestoneGate, 'id'>) => void;
  deleteMilestoneGate: (milestoneId: string) => void;
  updateProjectControlMode: (projectId: string, mode: 'BENCHMARK' | 'PRIMAVERA') => void;
  updateProjectControls: (projectId: string, updates: Partial<Project>) => void;
  regenerateProjectBenchmark: (projectId: string, preserveZeroProgress?: boolean) => void;
  createPMOProject: (input: {
    name: string;
    code: string;
    location: string;
    region: string;
    type: string;
    buaSqM: number;
    floors: number;
    basements: number;
    durationMonths?: number;
    startDate?: string;
    grade?: 'Standard' | 'Premium' | 'Luxury';
    workDaysPerWeek?: number;
  }) => string;
  importPMOData: (payload: {
    projects?: Partial<Project>[];
    wbsPhases?: WBSPhase[];
    milestones?: MilestoneGate[];
    coefficients?: Partial<PlanningCoefficients>;
    replaceOnlyProjectId?: string;
  }) => Promise<void>;
  updatePlanningCoefficients: (updates: Partial<PlanningCoefficients>) => void;
  resetPlanningCoefficients: () => void;
  resolveTask: (taskId: string, status: TaskItem['status']) => void;
  addTask: (task: Omit<TaskItem, 'id'>) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;

  // Estimation & Procurement & Finance
  addBOQItem: (item: Omit<BOQItem, 'id'>) => void;
  updateBOQItem: (id: string, updates: Partial<BOQItem>) => void;
  deleteBOQItem: (id: string) => void;
  replaceProjectBOQItems: (projectId: string, items: Omit<BOQItem, 'id'>[]) => void;
  updateBOQExecuted: (id: string, executedQty: number) => void;
  saveTenderBid: (bid: Omit<TenderBid, 'id'> & { id?: string }) => void;
  addPreBidQuery: (q: Omit<PreBidQuery, 'id'>) => void;
  updatePreBidQuery: (id: string, updates: Partial<PreBidQuery>) => void;
  deletePreBidQuery: (id: string) => void;
  updateCommercialBudget: (projectId: string, config: CommercialBudgetConfig) => void;
  updateContractCommercialTerms: (projectId: string, terms: ContractCommercialTerms) => void;
  addRABill: (bill: Omit<RABill, 'id'>) => void;
  certifyRABill: (id: string, status: RABill['status']) => void;
  deleteRABill: (id: string) => void;
  addVariationOrder: (vo: Omit<VariationOrder, 'id'>) => void;
  updateVariationOrder: (id: string, updates: Partial<VariationOrder>) => void;
  deleteVariationOrder: (id: string) => void;
  updateQTOConfig: (projectId: string, config: QTOProjectConfig) => void;
  importEstimationData: (payload: {
    projects?: Partial<Project>[];
    boqItems?: BOQItem[];
    tenders?: TenderBid[];
    preBidQueries?: PreBidQuery[];
    commercialBudgets?: Record<string, CommercialBudgetConfig>;
    contractCommercialTerms?: Record<string, ContractCommercialTerms>;
    raBills?: RABill[];
    variationOrders?: VariationOrder[];
    qtoConfigs?: Record<string, QTOProjectConfig>;
  }) => void;
  addMaterialRequisition: (mr: Omit<MaterialRequisition, 'id'>) => void;
  updateMRStatus: (mrId: string, status: MaterialRequisition['status']) => void;
  issuePOFromMR: (mrId: string, vendorName: string, gstin: string, baseAmount: number) => void;
  addPurchaseOrder: (po: Omit<PurchaseOrder, 'id'>) => void;
  addGRNRecord: (grn: Omit<GRNRecord, 'id'>) => void;
  releaseGRNResult: (grnId: string, labResult: string) => void;
  rejectGRNResult: (grnId: string, reason: string) => void;
  transferYardStock: (itemId: string, destSite: 'siteA' | 'siteB', qty: number) => { ok: boolean; error?: string };
  addWorkRequisition: (wr: Omit<WorkRequisition, 'id'>) => void;
  addSubcontractWorkOrder: (wo: Omit<SubcontractWorkOrder, 'id'>) => void;
  addJMSRecord: (jms: Omit<JointMeasurementSheet, 'id'>) => void;
  saveCOPCertificate: (cop: Omit<SubcontractorCOPCertificate, 'id'>) => void;
  addVendorRecord: (vendor: Omit<VendorRecord, 'id'>) => void;
  addMBEntry: (entry: Omit<MeasurementBookEntry, 'id'>) => void;
  deleteMBEntry: (id: string) => void;
  addExtraItem: (item: Omit<ExtraItemAnalysis, 'id'>) => void;
  deleteExtraItem: (id: string) => void;
  addGSTReturn: (gst: Omit<GSTReturnRecord, 'id'>) => void;
  deleteGSTReturn: (id: string) => void;
  addSupplierAPInvoice: (inv: Omit<SupplierAPInvoice, 'id'>) => void;
  toggleSupplierAPStatus: (id: string) => void;
  advanceRABillApprovalStep: (id: string, step: number) => void;
  importFinanceData: (payload: {
    projects?: Partial<Project>[];
    raBills?: RABill[];
    mbEntries?: MeasurementBookEntry[];
    boqItems?: BOQItem[];
    workOrders?: SubcontractWorkOrder[];
    extraItems?: ExtraItemAnalysis[];
    supplierAPInvoices?: SupplierAPInvoice[];
    gstReturns?: GSTReturnRecord[];
    contractCommercialTerms?: Record<string, ContractCommercialTerms>;
  }) => void;
  addEmployee: (emp: Omit<EmployeeRecord, 'id'>) => void;
  updateEmployee: (id: string, updates: Partial<EmployeeRecord>) => void;
  deleteEmployee: (id: string) => void;
  addHRCandidate: (cand: Omit<HRCandidate, 'id'>) => void;
  updateHRCandidate: (id: string, updates: Partial<HRCandidate>) => void;
  deleteHRCandidate: (id: string) => void;
  replaceProjectHRCandidates: (projectId: string, items: Omit<HRCandidate, 'id'>[]) => void;
  addHRCredential: (cred: Omit<HRCredentialRecord, 'id'>) => void;
  updateHRCredential: (id: string, updates: Partial<HRCredentialRecord>) => void;
  deleteHRCredential: (id: string) => void;
  addCampAudit: (camp: Omit<CampAuditRecord, 'id'>) => void;
  updateCampAudit: (id: string, updates: Partial<CampAuditRecord>) => void;
  deleteCampAudit: (id: string) => void;
  addAssetRecord: (asset: Omit<AssetRecord, 'id'>) => void;
  updateAssetRecord: (id: string, updates: Partial<AssetRecord>) => void;
  deleteAssetRecord: (id: string) => void;
  importHRData: (payload: {
    projects?: Partial<Project>[];
    employees?: EmployeeRecord[];
    hrCandidates?: HRCandidate[];
    hrCredentials?: HRCredentialRecord[];
    campAudits?: CampAuditRecord[];
    assets?: AssetRecord[];
  }) => void;
  addDocument: (doc: Omit<DocumentRecord, 'id'>) => void;

  // Site Ops
  toggleLookaheadConstraint: (itemId: string, key: keyof LookaheadItem['constraints']) => void;
  addLookaheadItem: (item: Omit<LookaheadItem, 'id'>) => void;
  addDPR: (dpr: Omit<DPRRecord, 'id'>) => void;
  addRFI: (rfi: Omit<RFIRecord, 'id'>) => void;
  addWIR: (wir: Omit<WIRRecord, 'id'>) => void;
  addNCR: (ncr: Omit<NCRRecord, 'id'>) => void;
  closeNCR: (ncrId: string) => void;
  addPTW: (ptw: Omit<PTWRecord, 'id'>) => void;
  togglePTWStatus: (ptwId: string, status: PTWRecord['status']) => void;

  // CRM
  addCRMLead: (lead: Omit<CRMLead, 'id'>) => void;
  updateCRMLeadStage: (leadId: string, stage: CRMLead['stage']) => void;
  updateCRMUnitStatus: (unitId: string, status: CRMUnit['status'], buyerName?: string) => void;
  addCRMQuotation: (quote: Omit<CRMQuotation, 'id'>) => void;
  recordCRMCollection: (collectionId: string, receivedAmount: number) => void;
  addCRMCollection: (col: Omit<CRMCollection, 'id'>) => void;
  addCRMTicket: (ticket: Omit<CRMTicket, 'id'>) => void;
  updateCRMTicketStatus: (ticketId: string, status: CRMTicket['status']) => void;

  // PANRCM Approvals & Compliance
  addPANRCMApproval: (approval: Omit<PANRCMApproval, 'id' | 'kanbanCol'>) => void;
  updatePANRCMApprovalStatus: (id: number, projectId: string, status: PANRCMStatus) => void;
  movePANRCMKanbanCard: (id: number, projectId: string, kanbanCol: PANRCMKanbanCol) => void;
  applyPANRCMRuleEngine: (config: PANRCMRuleConfig) => void;
  addPANRCMChallan: (challan: Omit<PANRCMChallan, 'id'>) => void;
  renewPANRCMExpiry: (renewalId: string) => void;

  // 3D Project Intelligence & BIM Management
  addDynamicProject: (input: {
    name: string;
    code: string;
    location: string;
    city: string;
    buildingType: BuildingType;
    totalFloors: number;
    basements: number;
    buaSqM: number;
    baselineBudgetCr: number;
    startDate: string;
    targetDate: string;
    workforceCount: number;
    cranesCount: number;
    initialProgressPct: number;
  }) => string;
  updateElementProgress: (
    projectId: string,
    elementId: string,
    updates: {
      progressPct: number;
      delayDays: number;
      hasCriticalIssue: boolean;
      criticalIssueNote?: string;
      updatedBy: string;
      supportingEvidence: string;
    }
  ) => void;
  togglePhaseApplicability: (projectId: string, phaseNumber: number) => void;
  updatePhase15: (
    projectId: string,
    phaseNumber: number,
    updates: Partial<ConstructionPhase15>
  ) => void;
  updateProject3DConfig: (projectId: string, updates: Partial<Project3DConfig>) => void;
  uploadProjectBIMModel: (projectId: string, model: BIMModelVersion) => void;
  switchProjectBIMModelVersion: (projectId: string, modelId: string) => void;
  mapBIMElementToTarget: (
    projectId: string,
    modelId: string,
    meshKey: string,
    targetElementId: string
  ) => void;
  approveProgressRecord: (
    projectId: string,
    recordId: string,
    approvalStatus: 'Approved by PM' | 'Rejected'
  ) => void;
  setRecommendationApproval: (
    projectId: string,
    key: string,
    approvalState: 'Awaiting Personnel Review' | 'Acknowledged' | 'Deferred'
  ) => void;

  // Session Authentication & RBAC Permissions
  authToken: string | null;
  authUser: AuthUser | null;
  authChecked: boolean;
  effectivePermissions: EffectivePermissionsMap | null;
  isModuleAccessible: (moduleKey: string) => boolean;
  hasPermission: (moduleKey: string, action: PermissionActionKey) => boolean;
  logErpActivity: (payload: {
    moduleKey: string;
    moduleName: string;
    actionType:
      | 'MODULE_ACCESS'
      | 'CREATE'
      | 'UPDATE'
      | 'DELETE'
      | 'APPROVAL_SUBMIT'
      | 'APPROVAL_COMPLETE'
      | 'UPLOAD'
      | 'EXPORT'
      | 'PROJECT_ACTIVITY';
    description: string;
    projectId?: string;
    projectName?: string;
    recordId?: string;
  }) => void;
  loginSession: (
    token: string,
    user: AuthUser,
    permissions?: EffectivePermissionsMap,
    redirectTo?: string
  ) => void;
  logoutSession: () => void;

  // Real PostgreSQL Database Synchronization
  erpDbData: ErpDbExtendedCollections;
  erpDbSummary: ErpDbSummary | null;
  applyBackendSyncPayload: (payload: Record<string, any>) => void;
  refreshFromBackendDb: () => Promise<void>;

  // Enterprise Project Hub, Tasks, Documents, Snapshots & Cross-Module Sync
  upsertFullProject: (
    project: Partial<Project> & { name: string },
    options?: {
      buildings?: Partial<ProjectBuildingRecord>[];
      submitForApproval?: boolean;
      files?: File[];
      docCategory?: string;
    }
  ) => Promise<{ ok: boolean; projectId?: string; error?: string }>;
  deleteCustomProject: (projectId: string) => Promise<{ ok: boolean; error?: string }>;
  createProjectTask: (
    projectId: string,
    task: Partial<ProjectTaskRecord> & { title: string }
  ) => Promise<{ ok: boolean; task?: ProjectTaskRecord; error?: string }>;
  updateProjectTask: (
    projectId: string,
    taskId: string,
    updates: Partial<ProjectTaskRecord>
  ) => Promise<{ ok: boolean; error?: string }>;
  deleteProjectTask: (projectId: string, taskId: string) => Promise<void>;
  uploadProjectDocs: (
    projectId: string,
    files: File[],
    meta?: { category?: string; revision?: string; title?: string; notes?: string }
  ) => Promise<{ ok: boolean; documents?: ProjectDocumentRecord[]; error?: string }>;
  deleteProjectDoc: (projectId: string, docId: string) => Promise<void>;
  createBimSnapshot: (
    projectId: string,
    payload: {
      snapshotLabel: string;
      overallPct: number;
      plannedPct: number;
      buildingStates?: Record<string, number>;
      floorStates?: Record<string, number>;
      notes?: string;
    }
  ) => Promise<{ ok: boolean; error?: string }>;
  syncSiteDprWithBim: (
    projectId: string,
    dpr: Omit<DPRRecord, 'id'> & { newBuildingProgressPct?: number; floorId?: string; elementId?: string }
  ) => Promise<{ ok: boolean; error?: string }>;
  createSiteMaterialRequest: (
    projectId: string,
    payload: {
      materialName: string;
      qty: number;
      unit: string;
      requiredDate: string;
      priority: 'High' | 'Medium' | 'Low' | 'Critical';
      boqCode?: string;
      buildingId?: string;
      buildingName?: string;
      floorId?: string;
      floorName?: string;
      estimatedAmountINR?: number;
      requestedBy?: string;
    }
  ) => Promise<{ ok: boolean; mrNumber?: string; approvalCode?: string; error?: string }>;
}

const JSON_HEADERS = { 'Content-Type': 'application/json' };

function stableApprovalKey(str: string): number {
  let hash = 9000;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) % 900000;
  }
  return Math.max(1000, hash);
}

function mapSubmoduleToModuleMeta(
  submodule: SubmoduleId,
  crmTab?: CRMTabId
): { moduleKey: string; moduleName: string } {
  switch (submodule) {
    case 'approval-workspace':
    case 'office-pmo':
    case 'office-documents':
    case 'office-reports':
    case 'office-contracts':
      return { moduleKey: 'pmo', moduleName: 'PMO' };
    case 'admin-users':
      return { moduleKey: 'pmo', moduleName: 'Admin Employee & Password Access' };
    case 'office-estimation':
      return { moduleKey: 'estimation', moduleName: 'Estimation & Commercial' };
    case 'office-procurement':
    case 'office-vendors':
    case 'office-assets':
      return { moduleKey: 'procurement', moduleName: 'Procurement & Supply Chain' };
    case 'office-finance':
    case 'office-hr':
      return { moduleKey: 'finance', moduleName: 'Finance & Accounts' };
    case '3d-intelligence':
    case 'site-engineering':
      return { moduleKey: 'engineering', moduleName: 'Engineering & Technical' };
    case 'site-operations':
    case 'project-location-map':
      return { moduleKey: 'site_operations', moduleName: 'Site Operations' };
    case 'site-qaqc':
      return { moduleKey: 'qaqc', moduleName: 'Quality Control (QA/QC)' };
    case 'site-hse':
      return { moduleKey: 'hse', moduleName: 'HSE (Health, Safety & Environment)' };
    case 'crm-workspace': {
      if (crmTab === 'leads') return { moduleKey: 'crm_leads', moduleName: 'Lead Management' };
      if (crmTab === 'collections' || crmTab === 'dlp') {
        return { moduleKey: 'crm_communication', moduleName: 'Customer Communication' };
      }
      return { moduleKey: 'crm_clients', moduleName: 'Client Management' };
    }
    case 'ai-workspace':
      return { moduleKey: 'ai_tools', moduleName: 'AI-powered tools' };
    default:
      return { moduleKey: 'pmo', moduleName: 'Executive Dashboard' };
  }
}

interface PersistedNavState {
  userId?: string;
  activeDivision: DivisionId;
  activeSubmodule: SubmoduleId;
  activeCrmTab: CRMTabId;
  activeApprovalTab: PANRCMTabId;
  activeAiTab?: AITabId;
  profileOpen: boolean;
}

function readPersistedNavState(): PersistedNavState {
  try {
    const raw = localStorage.getItem(ERP_NAV_STATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedNavState>;
      return {
        userId: parsed.userId,
        activeDivision: parsed.activeDivision || 'executive',
        activeSubmodule: parsed.activeSubmodule || 'executive-dashboard',
        activeCrmTab: parsed.activeCrmTab || 'dashboard',
        activeApprovalTab: parsed.activeApprovalTab || 'dashboard',
        activeAiTab: parsed.activeAiTab || 'analytics',
        profileOpen: Boolean(parsed.profileOpen),
      };
    }
  } catch {
    // ignore
  }
  return {
    activeDivision: 'executive',
    activeSubmodule: 'executive-dashboard',
    activeCrmTab: 'dashboard',
    activeApprovalTab: 'dashboard',
    activeAiTab: 'analytics',
    profileOpen: false,
  };
}

function profileFromAuthUser(user: AuthUser, fallback: ExecutiveProfile): ExecutiveProfile {
  const locationText = user.city
    ? `${user.city}${user.organization ? ` · ${user.organization}` : ''}`
    : fallback.location;
  return {
    ...fallback,
    name: user.fullName || user.username,
    email: user.email,
    role: user.designation || user.role || fallback.role,
    location: locationText,
    empCode: user.empCode || fallback.empCode,
    phone: user.phone ?? fallback.phone,
    reraSignatoryId: user.reraSignatoryId || fallback.reraSignatoryId,
    bio: user.bio || fallback.bio,
  };
}

const ERPContext = createContext<ERPContextValue | null>(null);

export const ERPProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(() => loadInitialState());
  const stateRef = useRef<PersistedState>(state);
  stateRef.current = state;

  const [initialNav] = useState<PersistedNavState>(() => readPersistedNavState());
  const [activeDivision, setActiveDivision] = useState<DivisionId>(initialNav.activeDivision);
  const [activeSubmodule, setActiveSubmodule] = useState<SubmoduleId>(initialNav.activeSubmodule);
  const [activeCrmTab, setActiveCrmTab] = useState<CRMTabId>(initialNav.activeCrmTab);
  const [activeApprovalTab, setActiveApprovalTab] = useState<PANRCMTabId>(initialNav.activeApprovalTab);
  const [activeAiTab, setActiveAiTab] = useState<AITabId>(initialNav.activeAiTab || 'analytics');
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [notificationsOpen, setNotificationsOpen] = useState<boolean>(false);
  const [profileOpen, setProfileOpen] = useState<boolean>(initialNav.profileOpen);
  const [authToken, setAuthToken] = useState<string | null>(() => getInMemoryAuthToken());
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState<boolean>(false);
  const [effectivePermissions, setEffectivePermissions] = useState<EffectivePermissionsMap | null>(null);
  const [erpDbData, setErpDbData] = useState<ErpDbExtendedCollections>(EMPTY_DB_EXTENDED);
  const [erpDbSummary, setErpDbSummary] = useState<ErpDbSummary | null>(null);

  const applyBackendSyncPayload = useCallback((payload: Record<string, any>) => {
    if (!payload || typeof payload !== 'object') return;
    setErpDbData(extractDbExtendedCollections(payload));
    if (payload.summary) {
      setErpDbSummary(payload.summary as ErpDbSummary);
    }
    setState((prev) => mergeBackendSyncIntoState(prev, payload));
  }, []);

  const refreshFromBackendDb = useCallback(async () => {
    const payload = await fetchSyncedErpData();
    if (payload) {
      applyBackendSyncPayload(payload);
    }
  }, [applyBackendSyncPayload]);

  const hydrateServerBimStore = useCallback(async () => {
    try {
      const res = await apiFetch('/api/bim/store');
      const data = res.ok ? await res.json() : null;
      if (!data) return;
      const customProjects = Array.isArray(data.customProjects) ? (data.customProjects as Project[]) : [];
      const serverReg =
        data.bimRegistry && typeof data.bimRegistry === 'object'
          ? (data.bimRegistry as Record<string, ProjectBIMBundle>)
          : {};
      if (customProjects.length === 0 && Object.keys(serverReg).length === 0) return;
      setState((prev) => {
        const existingIds = new Set(prev.projects.map((p) => p.id));
        const mergedProjects = [
          ...customProjects.filter((cp) => cp && cp.id && !existingIds.has(cp.id)),
          ...prev.projects,
        ];
        return {
          ...prev,
          projects: mergedProjects,
          bimRegistry: {
            ...buildInitialBIMRegistry(mergedProjects),
            ...prev.bimRegistry,
            ...serverReg,
          },
        };
      });
    } catch {
      // ignore transient offline error
    }
  }, []);

  // Persist active ERP module/tab across browser refresh for the authenticated user
  useEffect(() => {
    if (!authUser?.id) return;
    try {
      const payload: PersistedNavState = {
        userId: authUser.id,
        activeDivision,
        activeSubmodule,
        activeCrmTab,
        activeApprovalTab,
        activeAiTab,
        profileOpen,
      };
      localStorage.setItem(ERP_NAV_STATE_KEY, JSON.stringify(payload));
    } catch {
      // ignore
    }
  }, [authUser?.id, activeDivision, activeSubmodule, activeCrmTab, activeApprovalTab, activeAiTab, profileOpen]);

  // Verify existing HttpOnly cookie / in-memory auth session on startup
  useEffect(() => {
    let cancelled = false;
    apiFetch('/api/auth/me')
      .then(async (res) => {
        if (res.ok) return { ok: true as const, data: await res.json() };
        return { ok: false as const, status: res.status };
      })
      .then((result) => {
        if (cancelled) return;
        if (result.ok && result.data?.user) {
          const user = result.data.user as AuthUser;
          setAuthToken(getInMemoryAuthToken());
          setAuthUser(user);
          if (result.data.permissions) {
            setEffectivePermissions(result.data.permissions as EffectivePermissionsMap);
          } else {
            apiFetch('/api/erp/my-permissions')
              .then((r) => (r.ok ? r.json() : null))
              .then((permData) => {
                if (!cancelled && permData?.permissions) {
                  setEffectivePermissions(permData.permissions as EffectivePermissionsMap);
                }
              })
              .catch(() => {});
          }
          setState((prev) => ({
            ...prev,
            profile: profileFromAuthUser(user, prev.profile),
          }));

          // If saved nav state belongs to a different user, reset to dashboard
          const savedNav = readPersistedNavState();
          if (savedNav.userId && savedNav.userId !== user.id) {
            setActiveDivision('executive');
            setActiveSubmodule('executive-dashboard');
            setActiveCrmTab('dashboard');
            setActiveApprovalTab('dashboard');
            setProfileOpen(false);
          }

          // Enforce route protection: non-Super-Admin users cannot remain on /super-admin
          if (!user.isSuperAdmin && user.canonicalRole !== 'SUPER_ADMIN' && isSuperAdminRoute()) {
            navigateToPath('/');
          }

          // Hydrate persisted PostgreSQL ERP records & server BIM registry
          refreshFromBackendDb().catch(() => {});
          hydrateServerBimStore().catch(() => {});
        } else if (!result.ok && (result.status === 401 || result.status === 403)) {
          clearInMemoryAuthToken();
          setAuthToken(null);
          setAuthUser(null);
          setEffectivePermissions(null);
        }
        setAuthChecked(true);
      })
      .catch(() => {
        if (!cancelled) {
          setAuthChecked(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [refreshFromBackendDb, hydrateServerBimStore]);

  const loginSession = useCallback(
    (
      token: string,
      user: AuthUser,
      permissions?: EffectivePermissionsMap,
      redirectTo?: string
    ) => {
      setInMemoryAuthToken(token);
      setAuthToken(token || null);
      setAuthUser(user);
      setAuthChecked(true);
      if (permissions) {
        setEffectivePermissions(permissions);
      } else {
        apiFetch('/api/erp/my-permissions')
          .then((r) => (r.ok ? r.json() : null))
          .then((permData) => {
            if (permData?.permissions) {
              setEffectivePermissions(permData.permissions as EffectivePermissionsMap);
            }
          })
          .catch(() => {});
      }

      const savedNav = readPersistedNavState();
      if (savedNav.userId !== user.id) {
        setActiveDivision('executive');
        setActiveSubmodule('executive-dashboard');
        setActiveCrmTab('dashboard');
        setActiveApprovalTab('dashboard');
        setProfileOpen(false);
      }

      setState((prev) => ({
        ...prev,
        profile: profileFromAuthUser(user, prev.profile),
      }));

      const isSuperAdmin = Boolean(
        user.isSuperAdmin ||
          user.canonicalRole === 'SUPER_ADMIN' ||
          redirectTo === '/super-admin' ||
          user.redirectTo === '/super-admin'
      );
      if (isSuperAdmin) {
        navigateToPath('/super-admin');
      } else if (isSuperAdminRoute()) {
        navigateToPath('/');
      }
      refreshFromBackendDb().catch(() => {});
      hydrateServerBimStore().catch(() => {});
    },
    [refreshFromBackendDb, hydrateServerBimStore]
  );

  const logoutSession = useCallback(() => {
    apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    clearInMemoryAuthToken();
    try {
      localStorage.removeItem(ERP_NAV_STATE_KEY);
      localStorage.removeItem(SUPER_ADMIN_TAB_KEY);
    } catch {
      // ignore
    }
    setAuthToken(null);
    setAuthUser(null);
    setEffectivePermissions(null);
    setActiveDivision('executive');
    setActiveSubmodule('executive-dashboard');
    setActiveCrmTab('dashboard');
    setActiveApprovalTab('dashboard');
    setProfileOpen(false);
    setState((prev) => ({
      ...prev,
      profile: DEFAULT_PROFILE,
    }));
    setErpDbData(EMPTY_DB_EXTENDED);
    setErpDbSummary(null);
    if (isSuperAdminRoute()) {
      navigateToPath('/');
    }
  }, []);

  const isModuleAccessible = useCallback(
    (moduleKey: string): boolean => {
      if (authUser?.isSuperAdmin) return true;
      if (!effectivePermissions) return true;
      return Boolean(effectivePermissions[moduleKey]?.view);
    },
    [authUser?.isSuperAdmin, effectivePermissions]
  );

  const hasPermission = useCallback(
    (moduleKey: string, action: PermissionActionKey): boolean => {
      if (authUser?.isSuperAdmin) return true;
      if (!effectivePermissions) return true;
      return Boolean(effectivePermissions[moduleKey]?.[action]);
    },
    [authUser?.isSuperAdmin, effectivePermissions]
  );

  const logErpActivity = useCallback(
    (payload: {
      moduleKey: string;
      moduleName: string;
      actionType:
        | 'MODULE_ACCESS'
        | 'CREATE'
        | 'UPDATE'
        | 'DELETE'
        | 'APPROVAL_SUBMIT'
        | 'APPROVAL_COMPLETE'
        | 'UPLOAD'
        | 'EXPORT'
        | 'PROJECT_ACTIVITY';
      description: string;
      projectId?: string;
      projectName?: string;
      recordId?: string;
    }) => {
      if (!authUser?.id) return;
      apiFetch('/api/erp/activity', {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify(payload),
      }).catch(() => {});
    },
    [authUser?.id]
  );

  // Sync dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (state.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.theme]);

  // Persist only lightweight UI preferences (theme + activeProjectId) in localStorage
  useEffect(() => {
    try {
      localStorage.setItem(
        UI_PREFS_STORAGE_KEY,
        JSON.stringify({ activeProjectId: state.activeProjectId, theme: state.theme })
      );
    } catch {
      // ignore quota errors
    }
  }, [state.activeProjectId, state.theme]);

  // Global Ctrl+K / Cmd+K search listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const activeProject =
    state.projects.find((p) => p.id === state.activeProjectId) || state.projects[0];

  const setActiveProjectId = useCallback((id: string) => {
    setState((prev) => ({ ...prev, activeProjectId: id }));
  }, []);

  const navigateTo = useCallback(
    (
      division: DivisionId,
      submodule: SubmoduleId,
      crmTab?: CRMTabId,
      approvalTab?: PANRCMTabId,
      aiTab?: AITabId
    ) => {
      setActiveDivision(division);
      setActiveSubmodule(submodule);
      if (crmTab) {
        setActiveCrmTab(crmTab);
      }
      if (approvalTab) {
        setActiveApprovalTab(approvalTab);
      }
      if (aiTab) {
        setActiveAiTab(aiTab);
      }
      setProfileOpen(false);
      const meta = mapSubmoduleToModuleMeta(submodule, crmTab);
      logErpActivity({
        moduleKey: meta.moduleKey,
        moduleName: meta.moduleName,
        actionType: 'MODULE_ACCESS',
        description: `Opened ${meta.moduleName} (${submodule})`,
        projectId: activeProject?.id,
        projectName: activeProject?.name,
      });
    },
    [logErpActivity, activeProject?.id, activeProject?.name]
  );

  const updateProfile = useCallback(
    async (updates: Partial<ExecutiveProfile>): Promise<{ ok: boolean; error?: string }> => {
      if (!authUser) {
        setState((prev) => ({
          ...prev,
          profile: { ...prev.profile, ...updates },
        }));
        return { ok: true };
      }

      const locationParts = updates.location
        ? updates.location.split('·').map((s) => s.trim()).filter(Boolean)
        : [];
      const cityPart = locationParts[0] || undefined;
      const orgPart = locationParts.length > 1 ? locationParts.slice(1).join(' · ') : undefined;

      try {
        const res = await apiFetch('/api/auth/profile', {
          method: 'PATCH',
          headers: JSON_HEADERS,
          body: JSON.stringify({
            fullName: updates.name,
            email: updates.email,
            phone: updates.phone,
            city: cityPart,
            organization: orgPart,
            designation: updates.role,
            reraSignatoryId: updates.reraSignatoryId,
            bio: updates.bio,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          user?: AuthUser;
          error?: string;
        };
        if (!res.ok || !data.user) {
          return { ok: false, error: data.error || 'Could not update profile.' };
        }
        const savedUser = data.user;
        setAuthUser(savedUser);
        setState((prev) => ({
          ...prev,
          profile: profileFromAuthUser(savedUser, { ...prev.profile, ...updates }),
        }));
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error while saving profile changes.' };
      }
    },
    [authUser]
  );

  const toggleTheme = useCallback(() => {
    setState((prev) => ({ ...prev, theme: prev.theme === 'light' ? 'dark' : 'light' }));
  }, []);

  const resetDemoData = useCallback(() => {
    try {
      localStorage.removeItem(UI_PREFS_STORAGE_KEY);
    } catch {
      // ignore
    }
    setState({
      activeProjectId: 'PRJ-MUM-WORLI-200',
      theme: state.theme,
      profile: authUser ? profileFromAuthUser(authUser, DEFAULT_PROFILE) : DEFAULT_PROFILE,
      projects: INITIAL_PROJECTS,
      wbsPhases: INITIAL_WBS_PHASES,
      milestones: INITIAL_MILESTONES,
      coefficients: INITIAL_PLANNING_COEFFICIENTS,
      tasks: INITIAL_TASKS,
      notifications: INITIAL_NOTIFICATIONS,
      boqItems: INITIAL_BOQ_ITEMS,
      tenders: INITIAL_TENDERS,
      preBidQueries: INITIAL_PREBID_QUERIES,
      commercialBudgets: INITIAL_COMMERCIAL_BUDGETS,
      contractCommercialTerms: INITIAL_CONTRACT_TERMS,
      qtoConfigs: INITIAL_QTO_CONFIGS,
      variationOrders: INITIAL_VARIATION_ORDERS,
      raBills: INITIAL_RA_BILLS,
      mrs: INITIAL_MRS,
      pos: INITIAL_POS,
      grns: INITIAL_GRNS,
      yardStock: INITIAL_YARD_STOCK,
      workRequisitions: INITIAL_WORK_REQUISITIONS,
      workOrders: INITIAL_WORK_ORDERS,
      jmsList: INITIAL_JMS,
      copCertificates: INITIAL_SUBCONTRACTOR_COPS,
      mbEntries: INITIAL_MB_ENTRIES,
      extraItems: INITIAL_EXTRA_ITEMS,
      supplierAPInvoices: INITIAL_SUPPLIER_AP_INVOICES,
      gstReturns: INITIAL_GST_RETURNS,
      employees: INITIAL_EMPLOYEES,
      hrCandidates: INITIAL_HR_CANDIDATES,
      hrCredentials: INITIAL_HR_CREDENTIALS,
      campAudits: INITIAL_CAMP_AUDITS,
      contracts: INITIAL_CONTRACTS,
      vendors: INITIAL_VENDORS,
      documents: INITIAL_DOCUMENTS,
      assets: INITIAL_ASSETS,
      lookahead: INITIAL_LOOKAHEAD,
      dprs: INITIAL_DPRS,
      equipmentLogs: INITIAL_EQUIPMENT_LOGS,
      wasteRecords: INITIAL_WASTE_RECORDS,
      jmrs: INITIAL_JMRS,
      shopDrawings: INITIAL_SHOP_DRAWINGS,
      rfis: INITIAL_RFIS,
      submittals: INITIAL_SUBMITTALS,
      wirs: INITIAL_WIRS,
      mirs: INITIAL_MIRS,
      ncrs: INITIAL_NCRS,
      cubeTests: INITIAL_CUBE_TESTS,
      ptws: INITIAL_PTWS,
      toolboxTalks: INITIAL_TOOLBOX_TALKS,
      safetyAudits: INITIAL_SAFETY_AUDITS,
      crmLeads: INITIAL_CRM_LEADS,
      crmFollowups: INITIAL_CRM_FOLLOWUPS,
      crmUnits: INITIAL_CRM_UNITS,
      crmQuotations: INITIAL_CRM_QUOTATIONS,
      crmBookings: INITIAL_CRM_BOOKINGS,
      crmCollections: INITIAL_CRM_COLLECTIONS,
      crmHandovers: INITIAL_CRM_HANDOVERS,
      crmTickets: INITIAL_CRM_TICKETS,
      panrcmApprovals: buildInitialPANRCMApprovals(),
      panrcmChallans: INITIAL_PANRCM_CHALLANS,
      panrcmRenewals: INITIAL_PANRCM_RENEWALS,
      panrcmConfigs: INITIAL_PANRCM_CONFIGS,
      bimRegistry: buildInitialBIMRegistry(INITIAL_PROJECTS),
    });
  }, [state.theme]);

  const recalcProjectsFromWBS = (
    projectsList: Project[],
    phasesList: WBSPhase[],
    targetProjectId: string,
    coeff: PlanningCoefficients = DEFAULT_INDIAN_COEFFICIENTS
  ): Project[] => {
    const projPhases = phasesList.filter((p) => p.projectId === targetProjectId);
    if (projPhases.length === 0) return projectsList;
    const weighted = Math.round(computeActualCumulativePct(projPhases, 0));
    const maxPhaseEnd = Math.ceil(
      projPhases.reduce((mx, p) => Math.max(mx, (Number(p.startMonth) || 1) + Math.max(0.5, Number(p.durationMonths) || 1)), 0)
    );
    return projectsList.map((prj) => {
      if (prj.id !== targetProjectId) return prj;
      const nextDuration = Math.max(prj.durationMonths || 24, maxPhaseEnd);
      const nextTargetDate =
        prj.startDate && maxPhaseEnd > (prj.durationMonths || 0)
          ? isoMonthDate(prj.startDate, nextDuration - 1, true)
          : prj.targetDate;
      const updatedBase: Project = {
        ...prj,
        durationMonths: nextDuration,
        targetDate: nextTargetDate,
        progress: weighted,
        shortName: `${prj.name.split(' ').slice(0, 2).join(' ')} (${weighted}%)`,
      };
      const bac =
        updatedBase.baselineBudget > 0
          ? updatedBase.baselineBudget
          : computeIndianProjectBAC(updatedBase.buaSqM, updatedBase.type, coeff);
      const dynamicCurve = buildDynamicSCurve(updatedBase, projPhases, bac);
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
  };

  // WBS progress update recalculates parent project's overall progress & S-curve live + persists to PostgreSQL
  const updateWBSPhaseProgress = useCallback(
    (phaseId: string, progress: number) => {
      const prev = stateRef.current;
      const clamped = Math.max(0, Math.min(100, progress));
      const updatedPhases = prev.wbsPhases.map((ph) => {
        if (ph.id !== phaseId) return ph;
        const newStatus: WBSPhase['status'] =
          clamped === 100 ? 'Completed' : clamped === 0 ? 'Planned' : ph.status === 'At Risk' ? 'At Risk' : 'In Progress';
        return { ...ph, progress: clamped, status: newStatus };
      });
      const targetPhase = updatedPhases.find((p) => p.id === phaseId);
      if (!targetPhase) {
        setState((p) => ({ ...p, wbsPhases: updatedPhases }));
        return;
      }

      const updatedProjects = recalcProjectsFromWBS(
        prev.projects,
        updatedPhases,
        targetPhase.projectId,
        prev.coefficients
      );
      setState((p) => ({ ...p, wbsPhases: updatedPhases, projects: updatedProjects }));

      if (authUser) {
        const updatedProj = updatedProjects.find((p) => p.id === targetPhase.projectId);
        apiFetch('/api/imports/pmo-sync', {
          method: 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify({
            projects: updatedProj ? [updatedProj] : [],
            wbsPhases: [targetPhase],
          }),
        }).catch(() => {});
      }
    },
    [authUser]
  );

  const addWBSPhase = useCallback(
    (phase: Omit<WBSPhase, 'id'>) => {
      const prev = stateRef.current;
      const id = `WBS-${Date.now()}`;
      const proj = prev.projects.find((p) => p.id === phase.projectId);
      const synced = syncWBSPhaseDates(
        { ...phase, id },
        proj?.startDate,
        proj?.workDaysPerWeek || prev.coefficients.workDaysPerWeek || 6,
        Boolean(phase.startDate || phase.finishDate)
      );
      const nextPhases = [...prev.wbsPhases, synced];
      const nextProjects = recalcProjectsFromWBS(prev.projects, nextPhases, phase.projectId, prev.coefficients);
      setState((p) => ({ ...p, wbsPhases: nextPhases, projects: nextProjects }));

      if (authUser) {
        const updatedProj = nextProjects.find((p) => p.id === phase.projectId);
        apiFetch('/api/imports/pmo-sync', {
          method: 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify({
            projects: updatedProj ? [updatedProj] : [],
            wbsPhases: nextPhases.filter((ph) => ph.projectId === phase.projectId),
            replaceOnlyProjectId: phase.projectId,
          }),
        }).catch(() => {});
      }
      logErpActivity({
        moduleKey: 'pmo',
        moduleName: 'PMO',
        actionType: 'CREATE',
        description: `Added WBS activity ${phase.wbsCode} ${phase.name}`,
        projectId: phase.projectId,
        recordId: id,
      });
    },
    [authUser, logErpActivity]
  );

  const replaceProjectWBSPhases = useCallback(
    (projectId: string, phases: Omit<WBSPhase, 'id'>[]) => {
      const prev = stateRef.current;
      const proj = prev.projects.find((p) => p.id === projectId);
      const stamped: WBSPhase[] = phases.map((ph, idx) =>
        syncWBSPhaseDates(
          { ...ph, id: `WBS-AI-${Date.now()}-${idx}` },
          proj?.startDate,
          proj?.workDaysPerWeek || prev.coefficients.workDaysPerWeek || 6,
          Boolean(ph.startDate || ph.finishDate)
        )
      );
      const nextPhases = [...prev.wbsPhases.filter((p) => p.projectId !== projectId), ...stamped];
      const nextProjects = recalcProjectsFromWBS(prev.projects, nextPhases, projectId, prev.coefficients);
      setState((p) => ({ ...p, wbsPhases: nextPhases, projects: nextProjects }));

      if (authUser) {
        const updatedProj = nextProjects.find((p) => p.id === projectId);
        apiFetch('/api/imports/pmo-sync', {
          method: 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify({
            projects: updatedProj ? [updatedProj] : [],
            wbsPhases: stamped,
            replaceOnlyProjectId: projectId,
          }),
        }).catch(() => {});
      }
      logErpActivity({
        moduleKey: 'pmo',
        moduleName: 'PMO',
        actionType: 'UPDATE',
        description: `Generated ${stamped.length} WBS phases from BOQ for project ${projectId}`,
        projectId,
      });
    },
    [authUser, logErpActivity]
  );

  const updateWBSPhase = useCallback(
    (phaseId: string, updates: Partial<WBSPhase>) => {
      const prev = stateRef.current;
      let targetProjId = '';
      let updatedPhase: WBSPhase | null = null;
      const nextPhases = prev.wbsPhases.map((ph) => {
        if (ph.id !== phaseId) return ph;
        targetProjId = ph.projectId;
        const proj = prev.projects.find((p) => p.id === ph.projectId);
        const nextProgress =
          updates.progress !== undefined ? Math.max(0, Math.min(100, updates.progress)) : ph.progress;
        const nextStatus: WBSPhase['status'] =
          updates.status ||
          (nextProgress === 100
            ? 'Completed'
            : nextProgress === 0
            ? 'Planned'
            : ph.status === 'At Risk'
            ? 'At Risk'
            : 'In Progress');
        const merged = { ...ph, ...updates, progress: nextProgress, status: nextStatus };
        const preferDates =
          (updates.startDate !== undefined || updates.finishDate !== undefined) &&
          updates.startMonth === undefined &&
          updates.durationMonths === undefined;
        updatedPhase = syncWBSPhaseDates(
          merged,
          proj?.startDate,
          proj?.workDaysPerWeek || prev.coefficients.workDaysPerWeek || 6,
          preferDates
        );
        return updatedPhase;
      });
      if (!targetProjId) return;
      const nextProjects = recalcProjectsFromWBS(prev.projects, nextPhases, targetProjId, prev.coefficients);
      setState((p) => ({ ...p, wbsPhases: nextPhases, projects: nextProjects }));

      if (authUser && updatedPhase) {
        const updatedProj = nextProjects.find((p) => p.id === targetProjId);
        apiFetch('/api/imports/pmo-sync', {
          method: 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify({
            projects: updatedProj ? [updatedProj] : [],
            wbsPhases: [updatedPhase],
          }),
        }).catch(() => {});
      }
    },
    [authUser]
  );

  const deleteWBSPhase = useCallback(
    (phaseId: string) => {
      const prev = stateRef.current;
      const target = prev.wbsPhases.find((p) => p.id === phaseId);
      if (!target) return;
      const nextPhases = prev.wbsPhases.filter((p) => p.id !== phaseId);
      const nextProjects = recalcProjectsFromWBS(prev.projects, nextPhases, target.projectId, prev.coefficients);
      setState((p) => ({ ...p, wbsPhases: nextPhases, projects: nextProjects }));

      if (authUser) {
        const updatedProj = nextProjects.find((p) => p.id === target.projectId);
        apiFetch('/api/imports/pmo-sync', {
          method: 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify({
            projects: updatedProj ? [updatedProj] : [],
            wbsPhases: nextPhases.filter((ph) => ph.projectId === target.projectId),
            replaceOnlyProjectId: target.projectId,
          }),
        }).catch(() => {});
      }
      logErpActivity({
        moduleKey: 'pmo',
        moduleName: 'PMO',
        actionType: 'DELETE',
        description: `Removed WBS activity ${phaseId}`,
        projectId: target.projectId,
        recordId: phaseId,
      });
    },
    [authUser, logErpActivity]
  );

  const updateMilestoneGate = useCallback(
    (milestoneId: string, updates: Partial<MilestoneGate>) => {
      const prev = stateRef.current;
      let syncedGate: MilestoneGate | null = null;
      const nextMilestones = prev.milestones.map((m) => {
        if (m.id !== milestoneId) return m;
        const proj = prev.projects.find((p) => p.id === m.projectId);
        const merged = { ...m, ...updates };
        const preferDates =
          (updates.targetDate !== undefined || updates.forecastDate !== undefined) &&
          updates.baselineMonth === undefined &&
          updates.forecastMonth === undefined;
        syncedGate = syncMilestoneDates(merged, proj?.startDate, preferDates);
        return syncedGate;
      });
      setState((p) => ({ ...p, milestones: nextMilestones }));

      if (authUser && syncedGate) {
        const gateToSave = syncedGate as MilestoneGate;
        apiFetch(`/api/erp/milestones/${encodeURIComponent(milestoneId)}`, {
          method: 'PATCH',
          headers: JSON_HEADERS,
          body: JSON.stringify(gateToSave),
        })
          .then((res) => {
            if (res.status === 404) {
              return apiFetch('/api/erp/milestones', {
                method: 'POST',
                headers: JSON_HEADERS,
                body: JSON.stringify(gateToSave),
              });
            }
            return res;
          })
          .catch(() => {});
      }
    },
    [authUser]
  );

  const addMilestoneGate = useCallback(
    (gate: Omit<MilestoneGate, 'id'>) => {
      const prev = stateRef.current;
      const id = `MS-${Date.now()}`;
      const proj = prev.projects.find((p) => p.id === gate.projectId);
      const synced = syncMilestoneDates(
        { ...gate, id },
        proj?.startDate,
        Boolean(gate.targetDate || gate.forecastDate)
      );
      setState((p) => ({
        ...p,
        milestones: [...p.milestones, synced],
      }));
      if (authUser) {
        apiFetch('/api/erp/milestones', {
          method: 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify(synced),
        }).catch(() => {});
      }
      logErpActivity({
        moduleKey: 'pmo',
        moduleName: 'PMO',
        actionType: 'CREATE',
        description: `Added milestone gate ${gate.code}: ${gate.title}`,
        projectId: gate.projectId,
        recordId: id,
      });
    },
    [authUser, logErpActivity]
  );

  const deleteMilestoneGate = useCallback(
    (milestoneId: string) => {
      setState((prev) => ({
        ...prev,
        milestones: prev.milestones.filter((m) => m.id !== milestoneId),
      }));
      if (authUser) {
        apiFetch(`/api/erp/milestones/${encodeURIComponent(milestoneId)}`, {
          method: 'DELETE',
        }).catch(() => {});
      }
    },
    [authUser]
  );

  const updateProjectControlMode = useCallback(
    (projectId: string, mode: 'BENCHMARK' | 'PRIMAVERA') => {
      const prev = stateRef.current;
      const nextProjects = prev.projects.map((p) => (p.id === projectId ? { ...p, controlMode: mode } : p));
      setState((p) => ({ ...p, projects: nextProjects }));
      const updatedProj = nextProjects.find((p) => p.id === projectId);
      if (authUser && updatedProj) {
        apiFetch('/api/imports/pmo-sync', {
          method: 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify({ projects: [updatedProj] }),
        }).catch(() => {});
      }
    },
    [authUser]
  );

  const updateProjectControls = useCallback(
    (projectId: string, updates: Partial<Project>) => {
      const prev = stateRef.current;
      let updatedProjStart: string | undefined;
      let updatedWorkDays = prev.coefficients.workDaysPerWeek || 6;
      const nextProjects = prev.projects.map((p) => {
        if (p.id !== projectId) return p;
        const nextProj = { ...p, ...updates };
        if (nextProj.startDate && nextProj.durationMonths) {
          nextProj.targetDate = isoMonthDate(nextProj.startDate, nextProj.durationMonths - 1, true);
        }
        if (updates.buaSqM !== undefined) {
          nextProj.buaSqFt = Math.round(updates.buaSqM * 10.7639);
        }
        if (updates.name) {
          nextProj.shortName = `${updates.name.split(' ').slice(0, 2).join(' ')} (${nextProj.progress}%)`;
        }
        updatedProjStart = nextProj.startDate;
        updatedWorkDays = nextProj.workDaysPerWeek || updatedWorkDays;
        return nextProj;
      });

      const shouldResyncDates = Boolean(updates.startDate || updates.workDaysPerWeek || updates.durationMonths);
      const nextPhases = shouldResyncDates
        ? prev.wbsPhases.map((ph) =>
            ph.projectId === projectId
              ? syncWBSPhaseDates(ph, updatedProjStart, updatedWorkDays, false)
              : ph
          )
        : prev.wbsPhases;
      const nextMilestones = shouldResyncDates
        ? prev.milestones.map((m) =>
            m.projectId === projectId ? syncMilestoneDates(m, updatedProjStart, false) : m
          )
        : prev.milestones;

      const finalProjects = recalcProjectsFromWBS(nextProjects, nextPhases, projectId, prev.coefficients);
      setState((p) => ({
        ...p,
        projects: finalProjects,
        wbsPhases: nextPhases,
        milestones: nextMilestones,
      }));

      const updatedProj = finalProjects.find((p) => p.id === projectId);
      if (authUser && updatedProj) {
        apiFetch('/api/imports/pmo-sync', {
          method: 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify({
            projects: [updatedProj],
            ...(shouldResyncDates
              ? {
                  wbsPhases: nextPhases.filter((ph) => ph.projectId === projectId),
                  milestones: nextMilestones.filter((m) => m.projectId === projectId),
                }
              : {}),
          }),
        }).catch(() => {});
      }

      logErpActivity({
        moduleKey: 'pmo',
        moduleName: 'PMO',
        actionType: 'UPDATE',
        description: `Updated PMO controls setup for project ${projectId}`,
        projectId,
      });
    },
    [authUser, logErpActivity]
  );

  const regenerateProjectBenchmark = useCallback(
    (projectId: string, preserveZeroProgress = false) => {
      const prev = stateRef.current;
      const proj = prev.projects.find((p) => p.id === projectId);
      if (!proj) return;
      const coeff = hydratePlanningCoefficients(prev.coefficients);
      const computedDur =
        proj.autoDuration === false
          ? proj.durationMonths
          : computeIndianDuration(
              {
                type: proj.type,
                region: proj.region || proj.city,
                city: proj.city,
                buaSqM: proj.buaSqM,
                floors: proj.floors ?? 15,
                basements: proj.basements ?? 1,
                grade: proj.grade || 'Standard',
                workDaysPerWeek: proj.workDaysPerWeek || coeff.workDaysPerWeek || 6,
              },
              coeff
            );
      const updatedProj: Project = {
        ...proj,
        durationMonths: computedDur,
        targetDate: proj.startDate
          ? isoMonthDate(proj.startDate, computedDur - 1, true)
          : proj.targetDate,
        baselineBudget:
          computeIndianProjectBAC(proj.buaSqM, proj.type, coeff) || proj.baselineBudget,
      };
      const newPhases = buildIndianBenchmarkWBS(updatedProj, coeff, preserveZeroProgress);
      const newGates = buildIndianMilestones(updatedProj, newPhases);
      const weighted = Math.round(computeActualCumulativePct(newPhases, updatedProj.progress));
      updatedProj.progress = weighted;
      updatedProj.shortName = `${updatedProj.name.split(' ').slice(0, 2).join(' ')} (${weighted}%)`;

      setState((p) => ({
        ...p,
        projects: p.projects.map((pr) => (pr.id === projectId ? updatedProj : pr)),
        wbsPhases: [...p.wbsPhases.filter((ph) => ph.projectId !== projectId), ...newPhases],
        milestones: [...p.milestones.filter((m) => m.projectId !== projectId), ...newGates],
      }));

      if (authUser) {
        apiFetch('/api/imports/pmo-sync', {
          method: 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify({
            projects: [updatedProj],
            wbsPhases: newPhases,
            milestones: newGates,
            replaceOnlyProjectId: projectId,
          }),
        }).catch(() => {});
      }

      logErpActivity({
        moduleKey: 'pmo',
        moduleName: 'PMO',
        actionType: 'UPDATE',
        description: `Regenerated Indian Benchmark WBS & Milestones for ${projectId}`,
        projectId,
      });
    },
    [authUser, logErpActivity]
  );

  const createPMOProject = useCallback(
    (input: {
      name: string;
      code: string;
      location: string;
      region: string;
      type: string;
      buaSqM: number;
      floors: number;
      basements: number;
      durationMonths?: number;
      startDate?: string;
      grade?: 'Standard' | 'Premium' | 'Luxury';
      workDaysPerWeek?: number;
    }) => {
      const id = `PRJ-${input.code.replace(/[^A-Z0-9-]/gi, '').toUpperCase()}-${Date.now()
        .toString()
        .slice(-4)}`;
      const startISO = input.startDate || `${new Date().toISOString().slice(0, 7)}-01`;
      const coeff = hydratePlanningCoefficients(stateRef.current.coefficients);
      const dur =
        input.durationMonths && input.durationMonths > 0
          ? input.durationMonths
          : computeIndianDuration(
              {
                type: input.type,
                region: input.region,
                buaSqM: input.buaSqM,
                floors: input.floors,
                basements: input.basements,
                grade: input.grade || 'Standard',
                workDaysPerWeek: input.workDaysPerWeek || coeff.workDaysPerWeek || 6,
              },
              coeff
            );
      const bac = computeIndianProjectBAC(input.buaSqM, input.type, coeff) || 120000000;
      const targetDate = isoMonthDate(startISO, dur - 1, true) || startISO;
      const configLabel = `${input.basements > 0 ? `${input.basements}B+` : ''}G+${Math.max(
        0,
        input.floors - 1
      )} · ${input.floors} Floors`;

      const typeLower = input.type.toLowerCase();
      const bimType: BuildingType =
        typeLower.includes('commercial') || typeLower.includes('it park') || typeLower.includes('office')
          ? 'Office'
          : typeLower.includes('hospital') || typeLower.includes('hotel') || typeLower.includes('mixed') || typeLower.includes('institution')
          ? 'Commercial'
          : typeLower.includes('villa') || typeLower.includes('township')
          ? 'Villa'
          : typeLower.includes('warehouse') || typeLower.includes('industrial') || typeLower.includes('infra')
          ? 'Industrial'
          : 'Residential';

      const newProj: Project = {
        id,
        code: input.code.toUpperCase(),
        name: input.name,
        shortName: `${input.name.split(' ').slice(0, 2).join(' ')} (0%)`,
        location: input.location,
        city: input.region,
        region: input.region,
        consultant: 'SAMS PMO Advisory India',
        type: input.type,
        configuration: configLabel,
        buaSqFt: Math.round(input.buaSqM * 10.7639),
        buaSqM: input.buaSqM,
        baselineBudget: bac,
        actualCost: 0,
        certifiedWork: 0,
        paidAmount: 0,
        retentionAmount: 0,
        progress: 0,
        startDate: startISO,
        targetDate,
        durationMonths: dur,
        currentMonth: 1,
        controlMode: 'BENCHMARK',
        contractType: 'Item Rate Indian Standard',
        status: 'On Track',
        workforceCount: Math.max(40, Math.round(input.buaSqM / 150)),
        cranesCount: input.floors > 8 ? 2 : 1,
        pendingApprovalsCount: 1,
        floors: input.floors,
        basements: input.basements,
        grade: input.grade || 'Standard',
        workDaysPerWeek: input.workDaysPerWeek || coeff.workDaysPerWeek || 6,
        autoDuration: !input.durationMonths,
        activeSiteFocus: `${configLabel} · Mobilisation & Municipal IOD/CC Gate`,
        siteMetrics: {
          primaryLabel: 'Built-Up Area',
          primaryValue: `${input.buaSqM.toLocaleString('en-IN')} sq.m`,
          secondaryLabel: 'Target Duration',
          secondaryValue: `${dur} Months`,
          tertiaryLabel: 'Baseline BAC',
          tertiaryValue: `₹${(bac / 1e7).toFixed(2)} Cr`,
          regulatoryNote: `${input.region} Municipal & RERA Controls Active`,
        },
        image: INITIAL_PROJECTS[0].image,
        isFlagship: false,
        isCustom: true,
        sCurveMonthly: [
          { month: 'M1', plannedPct: 4, earnedPct: 0, plannedCostCr: Number(((bac * 0.04) / 1e7).toFixed(2)), actualCostCr: 0 },
        ],
        costBreakdown: {
          civilStructure: Math.round(bac * 0.48),
          mepElevators: Math.round(bac * 0.24),
          facadeFinishes: Math.round(bac * 0.18),
          prelimsStatutories: Math.round(bac * 0.1),
        },
      };

      const phases = buildIndianBenchmarkWBS(newProj, coeff, true);
      const gates = buildIndianMilestones(newProj, phases);
      const bundle = createProjectBIMBundle(newProj, {
        buildingType: bimType,
        totalFloors: Math.max(1, input.floors),
        basements: Math.max(0, input.basements),
      });

      setState((prev) => ({
        ...prev,
        activeProjectId: id,
        projects: [newProj, ...prev.projects],
        wbsPhases: [...prev.wbsPhases, ...phases],
        milestones: [...prev.milestones, ...gates],
        bimRegistry: {
          ...prev.bimRegistry,
          [id]: bundle,
        },
      }));

      if (authUser) {
        apiFetch('/api/imports/pmo-sync', {
          method: 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify({
            projects: [newProj],
            wbsPhases: phases,
            milestones: gates,
          }),
        }).catch(() => {});
        apiFetch('/api/bim/projects', {
          method: 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify({ project: newProj, bundle }),
        }).catch(() => {});
      }

      logErpActivity({
        moduleKey: 'pmo',
        moduleName: 'PMO',
        actionType: 'CREATE',
        description: `Initialized PMO project ${newProj.code} (${newProj.name})`,
        projectId: id,
      });

      return id;
    },
    [authUser, logErpActivity]
  );

  const importPMOData = useCallback(
    async (payload: {
      projects?: Partial<Project>[];
      wbsPhases?: WBSPhase[];
      milestones?: MilestoneGate[];
      coefficients?: Partial<PlanningCoefficients>;
      replaceOnlyProjectId?: string;
    }): Promise<void> => {
      const prev = stateRef.current;
      const syncProjectsList: Project[] = [];
      const syncPhasesList: WBSPhase[] = [];
      const syncMilestonesList: MilestoneGate[] = [];

      const nextCoeff = payload.coefficients
        ? hydratePlanningCoefficients({ ...prev.coefficients, ...payload.coefficients })
        : prev.coefficients;

      const idRemap = new Map<string, string>();
      let nextProjects = prev.projects;
      const importedProjectIds = new Set<string>();
      const newlyCreatedProjectIds = new Set<string>();
      const explicitProgressProjIds = new Set<string>();
      const explicitDurationProjIds = new Set<string>();

      if (Array.isArray(payload.projects) && payload.projects.length > 0) {
        const mergedMap = new Map<string, Project>();
        prev.projects.forEach((p) => mergedMap.set(p.id, p));
        payload.projects.forEach((incoming, idx) => {
          const existing =
            (incoming.id && mergedMap.get(incoming.id)) ||
            prev.projects.find(
              (p) => incoming.code && p.code.trim().toLowerCase() === incoming.code.trim().toLowerCase()
            ) ||
            prev.projects.find(
              (p) => incoming.name && p.name.trim().toLowerCase() === incoming.name.trim().toLowerCase()
            );

          const templateSeed = existing || INITIAL_PROJECTS[0];
          const cleanCode = (incoming.code || incoming.name || `PRJ-${Date.now()}-${idx}`)
            .replace(/[^a-zA-Z0-9-]/g, '')
            .toUpperCase()
            .slice(0, 14);
          const targetId =
            existing?.id ||
            (incoming.id && !mergedMap.has(incoming.id) ? incoming.id : '') ||
            `PRJ-XLS-${cleanCode}-${Date.now().toString().slice(-4)}-${idx}`;

          if (incoming.id && incoming.id !== targetId) {
            idRemap.set(incoming.id, targetId);
          }

          const merged: Project = {
            ...templateSeed,
            ...incoming,
            id: targetId,
            code: incoming.code || existing?.code || cleanCode,
            shortName:
              incoming.shortName ||
              (incoming.name ? `${incoming.name.split(' ').slice(0, 2).join(' ')}` : templateSeed.shortName),
            isFlagship: existing ? existing.isFlagship : false,
          };

          if (merged.buaSqM && (!incoming.buaSqFt || incoming.buaSqM !== existing?.buaSqM)) {
            merged.buaSqFt = Math.round(merged.buaSqM * 10.7639);
          }
          if (merged.startDate && merged.durationMonths && !incoming.targetDate) {
            merged.targetDate = isoMonthDate(merged.startDate, merged.durationMonths - 1, true);
          }
          if (typeof incoming.progress === 'number') {
            explicitProgressProjIds.add(targetId);
            merged.shortName = `${merged.name.split(' ').slice(0, 2).join(' ')} (${merged.progress}%)`;
          }
          if (typeof incoming.durationMonths === 'number') {
            explicitDurationProjIds.add(targetId);
          }
          if (!existing) {
            newlyCreatedProjectIds.add(targetId);
          }
          importedProjectIds.add(targetId);
          mergedMap.set(targetId, merged);
          syncProjectsList.push(merged);
        });
        nextProjects = Array.from(mergedMap.values());
      }

      const projectById = new Map(nextProjects.map((p) => [p.id, p]));

      let nextPhases = prev.wbsPhases;
      const wbsImportedProjIds = new Set<string>();
      if (Array.isArray(payload.wbsPhases) && payload.wbsPhases.length > 0) {
        const syncedIncoming = payload.wbsPhases.map((ph) => {
          const resolvedProjId = idRemap.get(ph.projectId) || ph.projectId;
          const proj = projectById.get(resolvedProjId);
          wbsImportedProjIds.add(resolvedProjId);
          importedProjectIds.add(resolvedProjId);
          return syncWBSPhaseDates(
            { ...ph, projectId: resolvedProjId },
            proj?.startDate,
            proj?.workDaysPerWeek || nextCoeff.workDaysPerWeek || 6,
            Boolean(ph.startDate || ph.finishDate)
          );
        });
        syncPhasesList.push(...syncedIncoming);
        if (payload.replaceOnlyProjectId) {
          const resolvedReplaceId = idRemap.get(payload.replaceOnlyProjectId) || payload.replaceOnlyProjectId;
          nextPhases = [
            ...prev.wbsPhases.filter((p) => p.projectId !== resolvedReplaceId),
            ...syncedIncoming,
          ];
        } else {
          const importedProjIds = new Set(syncedIncoming.map((p) => p.projectId));
          nextPhases = [
            ...prev.wbsPhases.filter((p) => !importedProjIds.has(p.projectId)),
            ...syncedIncoming,
          ];
        }
      } else if (importedProjectIds.size > 0) {
        nextPhases = prev.wbsPhases.map((ph) => {
          if (!importedProjectIds.has(ph.projectId)) return ph;
          const proj = projectById.get(ph.projectId);
          const synced = syncWBSPhaseDates(
            ph,
            proj?.startDate,
            proj?.workDaysPerWeek || nextCoeff.workDaysPerWeek || 6,
            false
          );
          syncPhasesList.push(synced);
          return synced;
        });
        newlyCreatedProjectIds.forEach((newId) => {
          const hasPhases = nextPhases.some((p) => p.projectId === newId);
          const proj = projectById.get(newId);
          if (!hasPhases && proj) {
            const generated = buildIndianBenchmarkWBS(proj, nextCoeff, proj.progress === 0);
            nextPhases = [...nextPhases, ...generated];
            syncPhasesList.push(...generated);
          }
        });
      }

      let nextGates = prev.milestones;
      if (Array.isArray(payload.milestones) && payload.milestones.length > 0) {
        const syncedGates = payload.milestones.map((ms) => {
          const resolvedProjId = idRemap.get(ms.projectId) || ms.projectId;
          const proj = projectById.get(resolvedProjId);
          importedProjectIds.add(resolvedProjId);
          return syncMilestoneDates(
            { ...ms, projectId: resolvedProjId },
            proj?.startDate,
            Boolean(ms.targetDate || ms.forecastDate)
          );
        });
        syncMilestonesList.push(...syncedGates);
        const importedGateProjIds = new Set(syncedGates.map((g) => g.projectId));
        nextGates = [
          ...prev.milestones.filter((m) => !importedGateProjIds.has(m.projectId)),
          ...syncedGates,
        ];
      } else if (importedProjectIds.size > 0) {
        nextGates = prev.milestones.map((m) => {
          if (!importedProjectIds.has(m.projectId)) return m;
          const proj = projectById.get(m.projectId);
          return syncMilestoneDates(m, proj?.startDate, false);
        });
        newlyCreatedProjectIds.forEach((newId) => {
          const hasGates = nextGates.some((m) => m.projectId === newId);
          const proj = projectById.get(newId);
          if (!hasGates && proj) {
            const projPhases = nextPhases.filter((p) => p.projectId === newId);
            const gates = buildIndianMilestones(proj, projPhases);
            nextGates = [...nextGates, ...gates];
            syncMilestonesList.push(...gates);
          }
        });
      }

      let recalculatedProjects = nextProjects;
      nextProjects.forEach((p) => {
        const hasImportedWbs = wbsImportedProjIds.has(p.id);
        if (hasImportedWbs) {
          recalculatedProjects = recalcProjectsFromWBS(recalculatedProjects, nextPhases, p.id, nextCoeff);
        } else if (importedProjectIds.has(p.id)) {
          const projPhases = nextPhases.filter((ph) => ph.projectId === p.id);
          const bac =
            p.baselineBudget > 0 ? p.baselineBudget : computeIndianProjectBAC(p.buaSqM, p.type, nextCoeff);
          const dynamicCurve = buildDynamicSCurve(p, projPhases, bac);
          recalculatedProjects = recalculatedProjects.map((rp) => {
            if (rp.id !== p.id) return rp;
            const nextProg = explicitProgressProjIds.has(p.id)
              ? p.progress
              : projPhases.length > 0
              ? Math.round(computeActualCumulativePct(projPhases, p.progress))
              : p.progress;
            return {
              ...rp,
              progress: nextProg,
              durationMonths: explicitDurationProjIds.has(p.id) ? p.durationMonths : rp.durationMonths,
              shortName: `${rp.name.split(' ').slice(0, 2).join(' ')} (${nextProg}%)`,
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
      });

      let nextActive = prev.activeProjectId;
      if (newlyCreatedProjectIds.size > 0) {
        nextActive = Array.from(newlyCreatedProjectIds)[0];
      } else if (
        importedProjectIds.size > 0 &&
        !importedProjectIds.has(prev.activeProjectId)
      ) {
        nextActive = Array.from(importedProjectIds)[0];
      } else if (!recalculatedProjects.some((p) => p.id === prev.activeProjectId)) {
        nextActive = recalculatedProjects[0]?.id || prev.activeProjectId;
      }

      setState((p) => ({
        ...p,
        activeProjectId: nextActive,
        projects: recalculatedProjects,
        wbsPhases: nextPhases,
        milestones: nextGates,
        coefficients: nextCoeff,
        bimRegistry: {
          ...buildInitialBIMRegistry(recalculatedProjects),
          ...p.bimRegistry,
        },
      }));

      if (authUser && (syncProjectsList.length > 0 || syncPhasesList.length > 0 || syncMilestonesList.length > 0)) {
        try {
          const finalProjectsToSync = recalculatedProjects.filter((rp) => importedProjectIds.has(rp.id));
          const resolvedReplaceId = payload.replaceOnlyProjectId
            ? idRemap.get(payload.replaceOnlyProjectId) || payload.replaceOnlyProjectId
            : undefined;
          const res = await apiFetch('/api/imports/pmo-sync', {
            method: 'POST',
            headers: JSON_HEADERS,
            body: JSON.stringify({
              projects: finalProjectsToSync,
              wbsPhases: syncPhasesList.length > 0 ? syncPhasesList : undefined,
              milestones: syncMilestonesList.length > 0 ? syncMilestonesList : undefined,
              replaceOnlyProjectId: resolvedReplaceId,
            }),
          });
          if (res.ok) {
            const syncRes = (await res.json().catch(() => ({}))) as { erpData?: Record<string, any> };
            if (syncRes.erpData) {
              applyBackendSyncPayload(syncRes.erpData);
            }
          }
        } catch {
          // ignore network error
        }
      }

      logErpActivity({
        moduleKey: 'pmo',
        moduleName: 'PMO',
        actionType: 'UPLOAD',
        description: 'Imported PMO Excel schedule & controls workbook',
      });
    },
    [authUser, applyBackendSyncPayload, logErpActivity]
  );

  const updatePlanningCoefficients = useCallback((updates: Partial<PlanningCoefficients>) => {
    setState((prev) => ({
      ...prev,
      coefficients: hydratePlanningCoefficients({ ...prev.coefficients, ...updates }),
    }));
  }, []);

  const resetPlanningCoefficients = useCallback(() => {
    setState((prev) => ({
      ...prev,
      coefficients: DEFAULT_INDIAN_COEFFICIENTS,
    }));
  }, []);

  const resolveTask = useCallback((taskId: string, status: TaskItem['status']) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, status } : t)),
    }));
  }, []);

  const addTask = useCallback((task: Omit<TaskItem, 'id'>) => {
    setState((prev) => ({
      ...prev,
      tasks: [{ ...task, id: `TSK-${Date.now()}` }, ...prev.tasks],
    }));
  }, []);

  const markNotificationRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  }, []);

  const addBOQItem = useCallback(
    (item: Omit<BOQItem, 'id'>) => {
      const id = `BOQ-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      setState((prev) => ({
        ...prev,
        boqItems: [{ ...item, id }, ...prev.boqItems],
      }));
      logErpActivity({
        moduleKey: 'estimation',
        moduleName: 'Estimation & Commercial',
        actionType: 'CREATE',
        description: `Added BOQ line item ${item.boqCode}: ${item.description}`,
        projectId: item.projectId,
        recordId: id,
      });
    },
    [logErpActivity]
  );

  const updateBOQItem = useCallback((id: string, updates: Partial<BOQItem>) => {
    setState((prev) => ({
      ...prev,
      boqItems: prev.boqItems.map((b) => (b.id === id ? { ...b, ...updates } : b)),
    }));
  }, []);

  const deleteBOQItem = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        boqItems: prev.boqItems.filter((b) => b.id !== id),
      }));
      logErpActivity({
        moduleKey: 'estimation',
        moduleName: 'Estimation & Commercial',
        actionType: 'DELETE',
        description: `Removed BOQ item ${id}`,
        recordId: id,
      });
    },
    [logErpActivity]
  );

  const replaceProjectBOQItems = useCallback(
    (projectId: string, items: Omit<BOQItem, 'id'>[]) => {
      const stamped: BOQItem[] = items.map((it, idx) => ({
        ...it,
        id: `BOQ-${Date.now()}-${idx}`,
      }));
      setState((prev) => ({
        ...prev,
        boqItems: [...prev.boqItems.filter((b) => b.projectId !== projectId), ...stamped],
      }));
      logErpActivity({
        moduleKey: 'estimation',
        moduleName: 'Estimation & Commercial',
        actionType: 'UPDATE',
        description: `Generated ${stamped.length} Indian parametric BOQ items for project ${projectId}`,
        projectId,
      });
    },
    [logErpActivity]
  );

  const updateBOQExecuted = useCallback((id: string, executedQty: number) => {
    setState((prev) => ({
      ...prev,
      boqItems: prev.boqItems.map((b) => (b.id === id ? { ...b, executedQty } : b)),
    }));
  }, []);

  const saveTenderBid = useCallback(
    (bid: Omit<TenderBid, 'id'> & { id?: string }) => {
      setState((prev) => {
        const targetId = bid.id;
        const existing = targetId
          ? prev.tenders.find((t) => t.id === targetId)
          : prev.tenders.find((t) => t.projectId === bid.projectId && t.tenderNo === bid.tenderNo);
        if (existing) {
          return {
            ...prev,
            tenders: prev.tenders.map((t) => (t.id === existing.id ? { ...t, ...bid, id: existing.id } : t)),
          };
        }
        const newTender: TenderBid = { ...bid, id: `TND-${Date.now()}` };
        return {
          ...prev,
          tenders: [newTender, ...prev.tenders],
        };
      });
      logErpActivity({
        moduleKey: 'estimation',
        moduleName: 'Estimation & Commercial',
        actionType: 'UPDATE',
        description: `Saved tender bid strategy ${bid.tenderNo}`,
        projectId: bid.projectId,
      });
    },
    [logErpActivity]
  );

  const addPreBidQuery = useCallback(
    (q: Omit<PreBidQuery, 'id'>) => {
      const id = `PBQ-${Date.now()}`;
      setState((prev) => ({
        ...prev,
        preBidQueries: [{ ...q, id }, ...prev.preBidQueries],
      }));
      logErpActivity({
        moduleKey: 'estimation',
        moduleName: 'Estimation & Commercial',
        actionType: 'CREATE',
        description: `Logged Pre-Bid Query (${q.clauseRef})`,
        projectId: q.projectId,
        recordId: id,
      });
    },
    [logErpActivity]
  );

  const updatePreBidQuery = useCallback((id: string, updates: Partial<PreBidQuery>) => {
    setState((prev) => ({
      ...prev,
      preBidQueries: prev.preBidQueries.map((q) => (q.id === id ? { ...q, ...updates } : q)),
    }));
  }, []);

  const deletePreBidQuery = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      preBidQueries: prev.preBidQueries.filter((q) => q.id !== id),
    }));
  }, []);

  const updateCommercialBudget = useCallback(
    (projectId: string, config: CommercialBudgetConfig) => {
      setState((prev) => ({
        ...prev,
        commercialBudgets: {
          ...prev.commercialBudgets,
          [projectId]: config,
        },
        projects: prev.projects.map((p) =>
          p.id === projectId && config.contractVal > 0 ? { ...p, baselineBudget: config.contractVal } : p
        ),
      }));
      logErpActivity({
        moduleKey: 'estimation',
        moduleName: 'Estimation & Commercial',
        actionType: 'UPDATE',
        description: `Updated commercial budget & margin controls for ${projectId}`,
        projectId,
      });
    },
    [logErpActivity]
  );

  const updateContractCommercialTerms = useCallback(
    (projectId: string, terms: ContractCommercialTerms) => {
      setState((prev) => ({
        ...prev,
        contractCommercialTerms: {
          ...prev.contractCommercialTerms,
          [projectId]: terms,
        },
      }));
      logErpActivity({
        moduleKey: 'estimation',
        moduleName: 'Estimation & Commercial',
        actionType: 'UPDATE',
        description: `Updated contract commercial terms (Retention ${terms.retentionPct}%, DLP ${terms.dlpMonths}m)`,
        projectId,
      });
    },
    [logErpActivity]
  );

  const addRABill = useCallback(
    (bill: Omit<RABill, 'id'>) => {
      const id = `RA-${Date.now()}`;
      setState((prev) => ({
        ...prev,
        raBills: [{ ...bill, id }, ...prev.raBills],
      }));
      if (authUser) {
        apiFetch('/api/erp/invoices', {
          method: 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify({ ...bill, id, invoiceType: 'RA_BILL' }),
        }).catch(() => {});
      }
      logErpActivity({
        moduleKey: 'finance',
        moduleName: 'Finance & Accounts',
        actionType: 'APPROVAL_SUBMIT',
        description: `Submitted RA Bill ${bill.billNumber} for certification`,
        projectId: bill.projectId,
        recordId: id,
      });
    },
    [authUser, logErpActivity]
  );

  const certifyRABill = useCallback(
    (id: string, status: RABill['status']) => {
      setState((prev) => ({
        ...prev,
        raBills: prev.raBills.map((r) => (r.id === id ? { ...r, status } : r)),
      }));
      if (authUser) {
        apiFetch(`/api/erp/invoices/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          headers: JSON_HEADERS,
          body: JSON.stringify({ status }),
        }).catch(() => {});
      }
      logErpActivity({
        moduleKey: 'finance',
        moduleName: 'Finance & Accounts',
        actionType:
          status === 'Certified & Paid' || status === 'Certified - Awaiting Payment'
            ? 'APPROVAL_COMPLETE'
            : 'UPDATE',
        description: `Updated RA Bill status to ${status}`,
        recordId: id,
      });
    },
    [authUser, logErpActivity]
  );

  const deleteRABill = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      raBills: prev.raBills.filter((r) => r.id !== id),
    }));
  }, []);

  const addVariationOrder = useCallback((vo: Omit<VariationOrder, 'id'>) => {
    setState((prev) => ({
      ...prev,
      variationOrders: [{ ...vo, id: `VO-${Date.now()}` }, ...prev.variationOrders],
    }));
  }, []);

  const updateVariationOrder = useCallback((id: string, updates: Partial<VariationOrder>) => {
    setState((prev) => ({
      ...prev,
      variationOrders: prev.variationOrders.map((v) => (v.id === id ? { ...v, ...updates } : v)),
    }));
  }, []);

  const deleteVariationOrder = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      variationOrders: prev.variationOrders.filter((v) => v.id !== id),
    }));
  }, []);

  const updateQTOConfig = useCallback((projectId: string, config: QTOProjectConfig) => {
    setState((prev) => ({
      ...prev,
      qtoConfigs: {
        ...prev.qtoConfigs,
        [projectId]: config,
      },
    }));
  }, []);

  const importEstimationData = useCallback(
    (payload: {
      projects?: Partial<Project>[];
      boqItems?: BOQItem[];
      tenders?: TenderBid[];
      preBidQueries?: PreBidQuery[];
      commercialBudgets?: Record<string, CommercialBudgetConfig>;
      contractCommercialTerms?: Record<string, ContractCommercialTerms>;
      raBills?: RABill[];
      variationOrders?: VariationOrder[];
      qtoConfigs?: Record<string, QTOProjectConfig>;
    }) => {
      setState((prev) => {
        const nextProjects =
          Array.isArray(payload.projects) && payload.projects.length > 0
            ? payload.projects.map((p) => {
                const existing = prev.projects.find((ep) => ep.id === p.id || (p.code && ep.code === p.code));
                const seed = existing || INITIAL_PROJECTS.find((sp) => sp.id === p.id) || INITIAL_PROJECTS[0];
                return { ...seed, ...p, id: existing?.id || p.id || seed.id };
              })
            : prev.projects;
        const nextQto = { ...prev.qtoConfigs, ...(payload.qtoConfigs || {}) };
        nextProjects.forEach((p) => {
          if (!nextQto[p.id]) nextQto[p.id] = buildDefaultQTOConfig(p);
        });
        return {
          ...prev,
          projects: nextProjects,
          boqItems: Array.isArray(payload.boqItems) ? payload.boqItems : prev.boqItems,
          tenders: Array.isArray(payload.tenders) ? payload.tenders : prev.tenders,
          preBidQueries: Array.isArray(payload.preBidQueries) ? payload.preBidQueries : prev.preBidQueries,
          commercialBudgets: payload.commercialBudgets
            ? { ...prev.commercialBudgets, ...payload.commercialBudgets }
            : prev.commercialBudgets,
          contractCommercialTerms: payload.contractCommercialTerms
            ? { ...prev.contractCommercialTerms, ...payload.contractCommercialTerms }
            : prev.contractCommercialTerms,
          raBills: Array.isArray(payload.raBills) ? payload.raBills : prev.raBills,
          variationOrders: Array.isArray(payload.variationOrders) ? payload.variationOrders : prev.variationOrders,
          qtoConfigs: nextQto,
        };
      });
      logErpActivity({
        moduleKey: 'estimation',
        moduleName: 'Estimation & Commercial',
        actionType: 'UPLOAD',
        description: 'Restored Commercial & QTO Suite Excel workbook',
      });
    },
    [logErpActivity]
  );

  const addMaterialRequisition = useCallback(
    (mr: Omit<MaterialRequisition, 'id'>) => {
      const id = `MR-${Date.now()}`;
      setState((prev) => ({
        ...prev,
        mrs: [{ ...mr, id }, ...prev.mrs],
      }));
      if (authUser) {
        apiFetch('/api/erp/procurement', {
          method: 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify({ ...mr, id }),
        }).catch(() => {});
      }
      logErpActivity({
        moduleKey: 'procurement',
        moduleName: 'Procurement & Supply Chain',
        actionType: 'CREATE',
        description: `Created Material Requisition ${mr.mrNumber} (${mr.materialName})`,
        projectId: mr.projectId,
        recordId: id,
      });
    },
    [authUser, logErpActivity]
  );

  const updateMRStatus = useCallback(
    (mrId: string, status: MaterialRequisition['status']) => {
      setState((prev) => ({
        ...prev,
        mrs: prev.mrs.map((m) => (m.id === mrId ? { ...m, status } : m)),
      }));
      if (authUser) {
        apiFetch(`/api/erp/procurement/${encodeURIComponent(mrId)}`, {
          method: 'PATCH',
          headers: JSON_HEADERS,
          body: JSON.stringify({ status }),
        }).catch(() => {});
      }
    },
    [authUser]
  );

  const issuePOFromMR = useCallback(
    (mrId: string, vendorName: string, gstin: string, baseAmount: number) => {
      const prev = stateRef.current;
      const target = prev.mrs.find((m) => m.id === mrId);
      if (!target) return;
      const poId = `PO-${Date.now()}`;
      const newPO: PurchaseOrder = {
        id: poId,
        projectId: target.projectId,
        poNumber: `PO-2026-${Math.floor(100 + Math.random() * 899)}`,
        vendorName,
        gstin,
        materialSummary: `${target.qty} ${target.unit} ${target.materialName}`,
        baseAmount,
        cgstPct: 9,
        sgstPct: 9,
        deliveryDate: target.requiredBy,
        poDate: new Date().toISOString().slice(0, 10),
        qty: target.qty,
        unit: target.unit,
        unitRate: target.qty > 0 ? Math.round(baseAmount / target.qty) : baseAmount,
        siteAllocations: [
          {
            siteName: target.targetSite || 'Project Primary Store',
            orderedQty: target.qty,
            deliveredQty: 0,
            unit: target.unit,
          },
        ],
        status: 'Issued',
      };
      setState((p) => ({
        ...p,
        mrs: p.mrs.map((m) => (m.id === mrId ? { ...m, status: 'PO Issued' } : m)),
        pos: [newPO, ...p.pos],
      }));
      if (authUser) {
        apiFetch('/api/erp/purchase-orders', {
          method: 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify(newPO),
        }).catch(() => {});
        apiFetch(`/api/erp/procurement/${encodeURIComponent(mrId)}`, {
          method: 'PATCH',
          headers: JSON_HEADERS,
          body: JSON.stringify({ status: 'PO Issued' }),
        }).catch(() => {});
      }
      logErpActivity({
        moduleKey: 'procurement',
        moduleName: 'Procurement & Supply Chain',
        actionType: 'APPROVAL_COMPLETE',
        description: `Issued Purchase Order to ${vendorName} from MR ${mrId}`,
        projectId: target.projectId,
        recordId: poId,
      });
    },
    [authUser, logErpActivity]
  );

  const addPurchaseOrder = useCallback(
    (po: Omit<PurchaseOrder, 'id'>) => {
      const id = `PO-${Date.now()}`;
      setState((prev) => ({
        ...prev,
        pos: [{ ...po, id }, ...prev.pos],
      }));
      if (authUser) {
        apiFetch('/api/erp/purchase-orders', {
          method: 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify({ ...po, id }),
        }).catch(() => {});
      }
      logErpActivity({
        moduleKey: 'procurement',
        moduleName: 'Procurement & Supply Chain',
        actionType: 'CREATE',
        description: `Issued GST PO ${po.poNumber} to ${po.vendorName}`,
        projectId: po.projectId,
        recordId: id,
      });
    },
    [authUser, logErpActivity]
  );

  const addGRNRecord = useCallback(
    (grn: Omit<GRNRecord, 'id'>) => {
      const id = `GRN-${Date.now()}`;
      setState((prev) => ({
        ...prev,
        grns: [{ ...grn, id }, ...prev.grns],
      }));
      logErpActivity({
        moduleKey: 'procurement',
        moduleName: 'Procurement & Supply Chain',
        actionType: 'CREATE',
        description: `Logged GRN ${grn.grnNumber} (${grn.material})`,
        projectId: grn.projectId,
        recordId: id,
      });
    },
    [logErpActivity]
  );

  const releaseGRNResult = useCallback((grnId: string, labResult: string) => {
    setState((prev) => ({
      ...prev,
      grns: prev.grns.map((g) =>
        g.id === grnId ? { ...g, status: 'Released to Stock', labResult } : g
      ),
    }));
  }, []);

  const rejectGRNResult = useCallback((grnId: string, reason: string) => {
    setState((prev) => ({
      ...prev,
      grns: prev.grns.map((g) =>
        g.id === grnId ? { ...g, status: 'Rejected', labResult: reason } : g
      ),
    }));
  }, []);

  const transferYardStock = useCallback(
    (itemId: string, destSite: 'siteA' | 'siteB', qty: number): { ok: boolean; error?: string } => {
      if (qty <= 0) {
        return { ok: false, error: 'Transfer quantity must be greater than zero.' };
      }
      const item = state.yardStock.find((s) => s.id === itemId);
      if (!item) {
        return { ok: false, error: 'Selected stock item not found.' };
      }
      if (item.centralYardQty < qty) {
        return {
          ok: false,
          error: `Insufficient Taloja Central Yard stock (${item.centralYardQty.toLocaleString('en-IN')} ${item.unit} available).`,
        };
      }
      setState((prev) => ({
        ...prev,
        yardStock: prev.yardStock.map((s) =>
          s.id === itemId
            ? {
                ...s,
                centralYardQty: s.centralYardQty - qty,
                siteAQty: destSite === 'siteA' ? s.siteAQty + qty : s.siteAQty,
                siteBQty: destSite === 'siteB' ? s.siteBQty + qty : s.siteBQty,
              }
            : s
        ),
      }));
      logErpActivity({
        moduleKey: 'procurement',
        moduleName: 'Procurement & Supply Chain',
        actionType: 'UPDATE',
        description: `Transferred ${qty} ${item.unit} of ${item.itemName} from Taloja Central Yard to ${destSite === 'siteA' ? 'Worli Site Store' : 'Bandra Site Store'}`,
        recordId: itemId,
      });
      return { ok: true };
    },
    [state.yardStock, logErpActivity]
  );

  const addWorkRequisition = useCallback(
    (wr: Omit<WorkRequisition, 'id'>) => {
      const id = `WR-${Date.now()}`;
      setState((prev) => ({
        ...prev,
        workRequisitions: [{ ...wr, id }, ...prev.workRequisitions],
      }));
      logErpActivity({
        moduleKey: 'procurement',
        moduleName: 'Procurement & Supply Chain',
        actionType: 'CREATE',
        description: `Raised Work Requisition ${wr.wrNumber}: ${wr.title}`,
        projectId: wr.projectId,
        recordId: id,
      });
    },
    [logErpActivity]
  );

  const addSubcontractWorkOrder = useCallback(
    (wo: Omit<SubcontractWorkOrder, 'id'>) => {
      const id = `WO-${Date.now()}`;
      setState((prev) => ({
        ...prev,
        workOrders: [{ ...wo, id }, ...prev.workOrders],
      }));
      logErpActivity({
        moduleKey: 'procurement',
        moduleName: 'Procurement & Supply Chain',
        actionType: 'CREATE',
        description: `Issued Subcontract Work Order ${wo.woNumber} to ${wo.contractorName}`,
        projectId: wo.projectId,
        recordId: id,
      });
    },
    [logErpActivity]
  );

  const addJMSRecord = useCallback(
    (jms: Omit<JointMeasurementSheet, 'id'>) => {
      const id = `JMS-${Date.now()}`;
      setState((prev) => ({
        ...prev,
        jmsList: [{ ...jms, id }, ...prev.jmsList],
      }));
      logErpActivity({
        moduleKey: 'procurement',
        moduleName: 'Procurement & Supply Chain',
        actionType: 'CREATE',
        description: `Logged Joint Measurement Sheet ${jms.jmsNumber} (${jms.trade})`,
        projectId: jms.projectId,
        recordId: id,
      });
    },
    [logErpActivity]
  );

  const saveCOPCertificate = useCallback(
    (cop: Omit<SubcontractorCOPCertificate, 'id'>) => {
      const id = `COP-${Date.now()}`;
      setState((prev) => ({
        ...prev,
        copCertificates: [{ ...cop, id }, ...prev.copCertificates],
      }));
      logErpActivity({
        moduleKey: 'procurement',
        moduleName: 'Procurement & Supply Chain',
        actionType: 'APPROVAL_COMPLETE',
        description: `Certified Subcontractor COP ${cop.certNumber} (${cop.contractorName})`,
        projectId: cop.projectId,
        recordId: id,
      });
    },
    [logErpActivity]
  );

  const addVendorRecord = useCallback(
    (vendor: Omit<VendorRecord, 'id'>) => {
      const id = `VND-${Date.now()}`;
      setState((prev) => ({
        ...prev,
        vendors: [{ ...vendor, id }, ...prev.vendors],
      }));
      if (authUser) {
        apiFetch('/api/erp/vendors', {
          method: 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify({ ...vendor, id }),
        }).catch(() => {});
      }
      logErpActivity({
        moduleKey: 'procurement',
        moduleName: 'Procurement & Supply Chain',
        actionType: 'CREATE',
        description: `Registered Indian Vendor ${vendor.name} (GSTIN: ${vendor.gstin})`,
        projectId: vendor.projectId,
        recordId: id,
      });
    },
    [authUser, logErpActivity]
  );

  const addMBEntry = useCallback(
    (entry: Omit<MeasurementBookEntry, 'id'>) => {
      const id = `MB-${Date.now()}`;
      setState((prev) => ({
        ...prev,
        mbEntries: [{ ...entry, id }, ...prev.mbEntries],
      }));
      logErpActivity({
        moduleKey: 'finance',
        moduleName: 'Finance & Accounts',
        actionType: 'CREATE',
        description: `Recorded Measurement Book entry ${entry.mbNumber}`,
        projectId: entry.projectId,
        recordId: id,
      });
    },
    [logErpActivity]
  );

  const deleteMBEntry = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        mbEntries: prev.mbEntries.filter((m) => m.id !== id),
      }));
      logErpActivity({
        moduleKey: 'finance',
        moduleName: 'Finance & Accounts',
        actionType: 'DELETE',
        description: `Deleted Measurement Book entry ${id}`,
        recordId: id,
      });
    },
    [logErpActivity]
  );

  const addExtraItem = useCallback(
    (item: Omit<ExtraItemAnalysis, 'id'>) => {
      const id = `EI-${Date.now()}`;
      setState((prev) => ({
        ...prev,
        extraItems: [{ ...item, id }, ...prev.extraItems],
      }));
      logErpActivity({
        moduleKey: 'finance',
        moduleName: 'Finance & Accounts',
        actionType: 'CREATE',
        description: `Added Extra Item rate analysis ${item.itemCode}`,
        projectId: item.projectId,
        recordId: id,
      });
    },
    [logErpActivity]
  );

  const deleteExtraItem = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      extraItems: prev.extraItems.filter((e) => e.id !== id),
    }));
  }, []);

  const addGSTReturn = useCallback(
    (gst: Omit<GSTReturnRecord, 'id'>) => {
      const id = `GST-${Date.now()}`;
      setState((prev) => ({
        ...prev,
        gstReturns: [{ ...gst, id }, ...prev.gstReturns],
      }));
      logErpActivity({
        moduleKey: 'finance',
        moduleName: 'Finance & Accounts',
        actionType: 'CREATE',
        description: `Recorded statutory tax entry ${gst.returnType} (${gst.period})`,
        projectId: gst.projectId,
        recordId: id,
      });
    },
    [logErpActivity]
  );

  const deleteGSTReturn = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      gstReturns: prev.gstReturns.filter((g) => g.id !== id),
    }));
  }, []);

  const addSupplierAPInvoice = useCallback(
    (inv: Omit<SupplierAPInvoice, 'id'>) => {
      const id = `AP-${Date.now()}`;
      setState((prev) => ({
        ...prev,
        supplierAPInvoices: [{ ...inv, id }, ...prev.supplierAPInvoices],
      }));
      logErpActivity({
        moduleKey: 'finance',
        moduleName: 'Finance & Accounts',
        actionType: 'CREATE',
        description: `Posted Supplier AP Invoice from ${inv.grnNumber} (${inv.supplierName})`,
        projectId: inv.projectId,
        recordId: id,
      });
    },
    [logErpActivity]
  );

  const toggleSupplierAPStatus = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      supplierAPInvoices: prev.supplierAPInvoices.map((inv) =>
        inv.id === id
          ? {
              ...inv,
              postingStatus:
                inv.postingStatus === 'Posted to Accounts Payable'
                  ? 'Pending Audit'
                  : 'Posted to Accounts Payable',
            }
          : inv
      ),
    }));
  }, []);

  const advanceRABillApprovalStep = useCallback(
    (id: string, step: number) => {
      const clamped = Math.max(1, Math.min(8, step));
      const nextStatus: RABill['status'] =
        clamped >= 8
          ? 'Certified & Paid'
          : clamped >= 5
          ? 'Certified - Awaiting Payment'
          : 'Under QS Verification';
      setState((prev) => ({
        ...prev,
        raBills: prev.raBills.map((r) =>
          r.id === id
            ? {
                ...r,
                approvalStep: clamped,
                status: nextStatus,
              }
            : r
        ),
      }));
      if (authUser) {
        apiFetch(`/api/erp/invoices/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          headers: JSON_HEADERS,
          body: JSON.stringify({ status: nextStatus }),
        }).catch(() => {});
      }
    },
    [authUser]
  );

  const importFinanceData = useCallback(
    (payload: {
      projects?: Partial<Project>[];
      raBills?: RABill[];
      mbEntries?: MeasurementBookEntry[];
      boqItems?: BOQItem[];
      workOrders?: SubcontractWorkOrder[];
      extraItems?: ExtraItemAnalysis[];
      supplierAPInvoices?: SupplierAPInvoice[];
      gstReturns?: GSTReturnRecord[];
      contractCommercialTerms?: Record<string, ContractCommercialTerms>;
    }) => {
      setState((prev) => ({
        ...prev,
        projects:
          Array.isArray(payload.projects) && payload.projects.length > 0
            ? payload.projects.map((p) => {
                const existing = prev.projects.find((ep) => ep.id === p.id || (p.code && ep.code === p.code));
                const seed = existing || INITIAL_PROJECTS.find((sp) => sp.id === p.id) || INITIAL_PROJECTS[0];
                return { ...seed, ...p, id: existing?.id || p.id || seed.id };
              })
            : prev.projects,
        raBills: Array.isArray(payload.raBills) ? payload.raBills : prev.raBills,
        mbEntries: Array.isArray(payload.mbEntries) ? payload.mbEntries : prev.mbEntries,
        boqItems: Array.isArray(payload.boqItems) ? payload.boqItems : prev.boqItems,
        workOrders: Array.isArray(payload.workOrders) ? payload.workOrders : prev.workOrders,
        extraItems: Array.isArray(payload.extraItems) ? payload.extraItems : prev.extraItems,
        supplierAPInvoices: Array.isArray(payload.supplierAPInvoices)
          ? payload.supplierAPInvoices
          : prev.supplierAPInvoices,
        gstReturns: Array.isArray(payload.gstReturns) ? payload.gstReturns : prev.gstReturns,
        contractCommercialTerms: payload.contractCommercialTerms
          ? { ...prev.contractCommercialTerms, ...payload.contractCommercialTerms }
          : prev.contractCommercialTerms,
      }));
      logErpActivity({
        moduleKey: 'finance',
        moduleName: 'Finance & Accounts',
        actionType: 'UPLOAD',
        description: 'Restored Finance, Billing & GST Accounts Excel workbook',
      });
    },
    [logErpActivity]
  );

  const addEmployee = useCallback((emp: Omit<EmployeeRecord, 'id'>) => {
    setState((prev) => ({
      ...prev,
      employees: [{ ...emp, id: `EMP-${Date.now()}` }, ...prev.employees],
    }));
  }, []);

  const updateEmployee = useCallback((id: string, updates: Partial<EmployeeRecord>) => {
    setState((prev) => ({
      ...prev,
      employees: prev.employees.map((emp) => (emp.id === id ? { ...emp, ...updates } : emp)),
    }));
  }, []);

  const deleteEmployee = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      employees: prev.employees.filter((emp) => emp.id !== id),
    }));
  }, []);

  const addHRCandidate = useCallback((cand: Omit<HRCandidate, 'id'>) => {
    setState((prev) => ({
      ...prev,
      hrCandidates: [{ ...cand, id: `HRC-${Date.now()}-${Math.floor(Math.random() * 1000)}` }, ...prev.hrCandidates],
    }));
  }, []);

  const updateHRCandidate = useCallback((id: string, updates: Partial<HRCandidate>) => {
    setState((prev) => ({
      ...prev,
      hrCandidates: prev.hrCandidates.map((c) => (c.id === id ? { ...c, ...updates } : c)),
    }));
  }, []);

  const deleteHRCandidate = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      hrCandidates: prev.hrCandidates.filter((c) => c.id !== id),
    }));
  }, []);

  const replaceProjectHRCandidates = useCallback((projectId: string, items: Omit<HRCandidate, 'id'>[]) => {
    const stamped: HRCandidate[] = items.map((item, idx) => ({
      ...item,
      id: `HRC-${Date.now()}-${idx}`,
    }));
    setState((prev) => ({
      ...prev,
      hrCandidates: [...stamped, ...prev.hrCandidates.filter((c) => c.projectId !== projectId)],
    }));
  }, []);

  const addHRCredential = useCallback((cred: Omit<HRCredentialRecord, 'id'>) => {
    setState((prev) => ({
      ...prev,
      hrCredentials: [{ ...cred, id: `CRD-${Date.now()}-${Math.floor(Math.random() * 1000)}` }, ...prev.hrCredentials],
    }));
  }, []);

  const updateHRCredential = useCallback((id: string, updates: Partial<HRCredentialRecord>) => {
    setState((prev) => ({
      ...prev,
      hrCredentials: prev.hrCredentials.map((c) => (c.id === id ? { ...c, ...updates } : c)),
    }));
  }, []);

  const deleteHRCredential = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      hrCredentials: prev.hrCredentials.filter((c) => c.id !== id),
    }));
  }, []);

  const addCampAudit = useCallback((camp: Omit<CampAuditRecord, 'id'>) => {
    setState((prev) => ({
      ...prev,
      campAudits: [{ ...camp, id: `CMP-${Date.now()}` }, ...prev.campAudits],
    }));
  }, []);

  const updateCampAudit = useCallback((id: string, updates: Partial<CampAuditRecord>) => {
    setState((prev) => ({
      ...prev,
      campAudits: prev.campAudits.map((c) => (c.id === id ? { ...c, ...updates } : c)),
    }));
  }, []);

  const deleteCampAudit = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      campAudits: prev.campAudits.filter((c) => c.id !== id),
    }));
  }, []);

  const addAssetRecord = useCallback((asset: Omit<AssetRecord, 'id'>) => {
    setState((prev) => ({
      ...prev,
      assets: [{ ...asset, id: `AST-${Date.now()}` }, ...prev.assets],
    }));
  }, []);

  const updateAssetRecord = useCallback((id: string, updates: Partial<AssetRecord>) => {
    setState((prev) => ({
      ...prev,
      assets: prev.assets.map((a) => (a.id === id ? { ...a, ...updates } : a)),
    }));
  }, []);

  const deleteAssetRecord = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      assets: prev.assets.filter((a) => a.id !== id),
    }));
  }, []);

  const importHRData = useCallback(
    (payload: {
      projects?: Partial<Project>[];
      employees?: EmployeeRecord[];
      hrCandidates?: HRCandidate[];
      hrCredentials?: HRCredentialRecord[];
      campAudits?: CampAuditRecord[];
      assets?: AssetRecord[];
    }) => {
      setState((prev) => ({
        ...prev,
        projects:
          Array.isArray(payload.projects) && payload.projects.length > 0
            ? payload.projects.map((p) => {
                const existing = prev.projects.find((ep) => ep.id === p.id || (p.code && ep.code === p.code));
                const seed = existing || INITIAL_PROJECTS.find((sp) => sp.id === p.id) || INITIAL_PROJECTS[0];
                return { ...seed, ...p, id: existing?.id || p.id || seed.id };
              })
            : prev.projects,
        employees: Array.isArray(payload.employees) ? payload.employees : prev.employees,
        hrCandidates: Array.isArray(payload.hrCandidates) ? payload.hrCandidates : prev.hrCandidates,
        hrCredentials: Array.isArray(payload.hrCredentials) ? payload.hrCredentials : prev.hrCredentials,
        campAudits: Array.isArray(payload.campAudits) ? payload.campAudits : prev.campAudits,
        assets: Array.isArray(payload.assets) ? payload.assets : prev.assets,
      }));
      logErpActivity({
        moduleKey: 'hr',
        moduleName: 'HR & Administration',
        actionType: 'UPLOAD',
        description: 'Restored HR, Statutory Payroll & Labour Compliance Excel workbook',
      });
    },
    [logErpActivity]
  );

  const addDocument = useCallback(
    (doc: Omit<DocumentRecord, 'id'>) => {
      const id = `DOC-${Date.now()}`;
      setState((prev) => ({
        ...prev,
        documents: [{ ...doc, id }, ...prev.documents],
      }));
      logErpActivity({
        moduleKey: 'pmo',
        moduleName: 'PMO',
        actionType: 'UPLOAD',
        description: `Uploaded document "${doc.title}" (${doc.category})`,
        projectId: doc.projectId,
        recordId: id,
      });
    },
    [logErpActivity]
  );

  const toggleLookaheadConstraint = useCallback(
    (itemId: string, key: keyof LookaheadItem['constraints']) => {
      setState((prev) => ({
        ...prev,
        lookahead: prev.lookahead.map((item) =>
          item.id === itemId
            ? {
                ...item,
                constraints: { ...item.constraints, [key]: !item.constraints[key] },
              }
            : item
        ),
      }));
    },
    []
  );

  const addLookaheadItem = useCallback((item: Omit<LookaheadItem, 'id'>) => {
    setState((prev) => ({
      ...prev,
      lookahead: [{ ...item, id: `LK-${Date.now()}` }, ...prev.lookahead],
    }));
  }, []);

  const addDPR = useCallback(
    (dpr: Omit<DPRRecord, 'id'>) => {
      const id = `DPR-${Date.now()}`;
      setState((prev) => ({
        ...prev,
        dprs: [{ ...dpr, id }, ...prev.dprs],
      }));
      if (authUser && dpr.projectId) {
        apiFetch(`/api/projects/${encodeURIComponent(dpr.projectId)}/site-dpr`, {
          method: 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify({
            dprDate: dpr.date,
            shift: dpr.shift,
            weather: dpr.weather,
            masons: dpr.masons,
            barBenders: dpr.barBenders,
            carpenters: dpr.carpenters,
            helpers: dpr.helpers,
            mepTechs: dpr.mepTechs,
            activitySummary: dpr.activitySummary,
            achievedQty: dpr.achievedQty,
            delayNote: dpr.delayNote,
            buildingId: dpr.buildingId,
            buildingName: dpr.buildingName,
            floorName: dpr.floorName,
          }),
        }).catch(() => {});
      }
      logErpActivity({
        moduleKey: 'site_operations',
        moduleName: 'Site Operations',
        actionType: 'CREATE',
        description: `Logged DPR for ${dpr.date} (${dpr.shift})`,
        projectId: dpr.projectId,
        recordId: id,
      });
    },
    [authUser, logErpActivity]
  );

  const addRFI = useCallback(
    (rfi: Omit<RFIRecord, 'id'>) => {
      const id = `RFI-${Date.now()}`;
      setState((prev) => ({
        ...prev,
        rfis: [{ ...rfi, id }, ...prev.rfis],
      }));
      logErpActivity({
        moduleKey: 'engineering',
        moduleName: 'Engineering & Technical',
        actionType: 'CREATE',
        description: `Submitted RFI ${rfi.rfiNo}: ${rfi.subject}`,
        projectId: rfi.projectId,
        recordId: id,
      });
    },
    [logErpActivity]
  );

  const addWIR = useCallback(
    (wir: Omit<WIRRecord, 'id'>) => {
      const id = `WIR-${Date.now()}`;
      setState((prev) => ({
        ...prev,
        wirs: [{ ...wir, id }, ...prev.wirs],
      }));
      if (authUser) {
        apiFetch('/api/erp/qaqc', {
          method: 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify({
            id,
            projectId: wir.projectId,
            recordType: 'WIR',
            refNo: wir.wirNo,
            titleOrMaterial: wir.activity,
            location: wir.location,
            inspectorOrSupplier: wir.inspector,
            inspectionDate: wir.inspectionDate,
            status: wir.result,
          }),
        }).catch(() => {});
      }
      logErpActivity({
        moduleKey: 'qaqc',
        moduleName: 'Quality Control (QA/QC)',
        actionType: 'CREATE',
        description: `Raised WIR ${wir.wirNo}: ${wir.activity}`,
        projectId: wir.projectId,
        recordId: id,
      });
    },
    [authUser, logErpActivity]
  );

  const addNCR = useCallback(
    (ncr: Omit<NCRRecord, 'id'>) => {
      const id = `NCR-${Date.now()}`;
      setState((prev) => ({
        ...prev,
        ncrs: [{ ...ncr, id }, ...prev.ncrs],
      }));
      if (authUser) {
        apiFetch('/api/erp/qaqc', {
          method: 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify({
            id,
            projectId: ncr.projectId,
            recordType: 'NCR',
            refNo: ncr.ncrNo,
            titleOrMaterial: ncr.issueDescription,
            location: ncr.location,
            severity: ncr.severity,
            rootCause: ncr.rootCauseAction,
            status: ncr.status,
          }),
        }).catch(() => {});
      }
      logErpActivity({
        moduleKey: 'qaqc',
        moduleName: 'Quality Control (QA/QC)',
        actionType: 'CREATE',
        description: `Raised NCR ${ncr.ncrNo} (${ncr.severity})`,
        projectId: ncr.projectId,
        recordId: id,
      });
    },
    [authUser, logErpActivity]
  );

  const closeNCR = useCallback(
    (ncrId: string) => {
      setState((prev) => ({
        ...prev,
        ncrs: prev.ncrs.map((n) => (n.id === ncrId ? { ...n, status: 'Rectified & Closed' } : n)),
      }));
      if (authUser) {
        apiFetch(`/api/erp/qaqc/${encodeURIComponent(ncrId)}`, {
          method: 'PATCH',
          headers: JSON_HEADERS,
          body: JSON.stringify({ status: 'Rectified & Closed' }),
        }).catch(() => {});
      }
      logErpActivity({
        moduleKey: 'qaqc',
        moduleName: 'Quality Control (QA/QC)',
        actionType: 'APPROVAL_COMPLETE',
        description: `Closed NCR ${ncrId} after rectification verification`,
        recordId: ncrId,
      });
    },
    [authUser, logErpActivity]
  );

  const addPTW = useCallback(
    (ptw: Omit<PTWRecord, 'id'>) => {
      const id = `PTW-${Date.now()}`;
      setState((prev) => ({
        ...prev,
        ptws: [{ ...ptw, id }, ...prev.ptws],
      }));
      if (authUser) {
        apiFetch('/api/erp/hse', {
          method: 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify({
            id,
            projectId: ptw.projectId,
            recordType: 'PTW',
            refNo: ptw.permitNo,
            titleOrWorkType: ptw.workType,
            zone: ptw.zone,
            officerOrConductor: ptw.safetyOfficer,
            recordDate: ptw.validDate,
            remarks: ptw.windLimitNote,
            status: ptw.status,
          }),
        }).catch(() => {});
      }
      logErpActivity({
        moduleKey: 'hse',
        moduleName: 'HSE (Health, Safety & Environment)',
        actionType: 'CREATE',
        description: `Issued Permit to Work ${ptw.permitNo} (${ptw.workType})`,
        projectId: ptw.projectId,
        recordId: id,
      });
    },
    [authUser, logErpActivity]
  );

  const togglePTWStatus = useCallback(
    (ptwId: string, status: PTWRecord['status']) => {
      setState((prev) => ({
        ...prev,
        ptws: prev.ptws.map((p) => (p.id === ptwId ? { ...p, status } : p)),
      }));
      if (authUser) {
        apiFetch(`/api/erp/hse/${encodeURIComponent(ptwId)}`, {
          method: 'PATCH',
          headers: JSON_HEADERS,
          body: JSON.stringify({ status }),
        }).catch(() => {});
      }
    },
    [authUser]
  );

  const addCRMLead = useCallback(
    (lead: Omit<CRMLead, 'id'>) => {
      const id = `LD-${Date.now()}`;
      setState((prev) => ({
        ...prev,
        crmLeads: [{ ...lead, id }, ...prev.crmLeads],
      }));
      logErpActivity({
        moduleKey: 'crm_leads',
        moduleName: 'Lead Management',
        actionType: 'CREATE',
        description: `Added CRM lead ${lead.buyerName} (${lead.source})`,
        projectId: lead.projectId,
        recordId: id,
      });
    },
    [logErpActivity]
  );

  const updateCRMLeadStage = useCallback((leadId: string, stage: CRMLead['stage']) => {
    setState((prev) => ({
      ...prev,
      crmLeads: prev.crmLeads.map((l) => (l.id === leadId ? { ...l, stage } : l)),
    }));
  }, []);

  const updateCRMUnitStatus = useCallback(
    (unitId: string, status: CRMUnit['status'], buyerName?: string) => {
      setState((prev) => ({
        ...prev,
        crmUnits: prev.crmUnits.map((u) =>
          u.id === unitId ? { ...u, status, buyerName: buyerName ?? u.buyerName } : u
        ),
      }));
    },
    []
  );

  const addCRMQuotation = useCallback((quote: Omit<CRMQuotation, 'id'>) => {
    setState((prev) => ({
      ...prev,
      crmQuotations: [{ ...quote, id: `QT-${Date.now()}` }, ...prev.crmQuotations],
    }));
  }, []);

  const recordCRMCollection = useCallback((collectionId: string, receivedAmount: number) => {
    setState((prev) => ({
      ...prev,
      crmCollections: prev.crmCollections.map((c) =>
        c.id === collectionId
          ? {
              ...c,
              receivedAmount,
              status: receivedAmount >= c.demandAmount ? 'Cleared to RERA Escrow' : c.status,
            }
          : c
      ),
    }));
  }, []);

  const addCRMCollection = useCallback((col: Omit<CRMCollection, 'id'>) => {
    setState((prev) => ({
      ...prev,
      crmCollections: [{ ...col, id: `COL-${Date.now()}` }, ...prev.crmCollections],
    }));
  }, []);

  const addCRMTicket = useCallback((ticket: Omit<CRMTicket, 'id'>) => {
    setState((prev) => ({
      ...prev,
      crmTickets: [{ ...ticket, id: `DLP-${Date.now()}` }, ...prev.crmTickets],
    }));
  }, []);

  const updateCRMTicketStatus = useCallback((ticketId: string, status: CRMTicket['status']) => {
    setState((prev) => ({
      ...prev,
      crmTickets: prev.crmTickets.map((t) => (t.id === ticketId ? { ...t, status } : t)),
    }));
  }, []);

  const addPANRCMApproval = useCallback(
    (approval: Omit<PANRCMApproval, 'id' | 'kanbanCol'>) => {
      setState((prev) => {
        const maxId = prev.panrcmApprovals
          .filter((a) => a.projectId === approval.projectId)
          .reduce((m, a) => Math.max(m, a.id), 0);
        return {
          ...prev,
          panrcmApprovals: [
            ...prev.panrcmApprovals,
            {
              ...approval,
              id: maxId + 1,
              kanbanCol: statusToKanban(approval.status),
            },
          ],
        };
      });
      if (authUser) {
        apiFetch('/api/erp/approvals', {
          method: 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify({
            projectId: approval.projectId,
            approvalType: approval.stage || 'STATUTORY',
            title: approval.name,
            department: approval.dept,
            authority: approval.authority,
            stage: approval.stage,
            remarks: approval.remarks,
          }),
        })
          .then((res) => (res.ok ? refreshFromBackendDb() : undefined))
          .catch(() => {});
      }
      logErpActivity({
        moduleKey: 'pmo',
        moduleName: 'PMO',
        actionType: 'APPROVAL_SUBMIT',
        description: `Created statutory approval "${approval.name}" (${approval.authority})`,
        projectId: approval.projectId,
      });
    },
    [authUser, refreshFromBackendDb, logErpActivity]
  );

  const updatePANRCMApprovalStatus = useCallback(
    (id: number, projectId: string, status: PANRCMStatus) => {
      setState((prev) => ({
        ...prev,
        panrcmApprovals: prev.panrcmApprovals.map((a) =>
          a.id === id && a.projectId === projectId
            ? { ...a, status, kanbanCol: statusToKanban(status) }
            : a
        ),
      }));
      if (authUser) {
        const matchedDbApproval = erpDbData.approvals.find(
          (row: any) =>
            row.project_id === projectId &&
            stableApprovalKey(String(row.approval_code || row.id)) === id
        );
        const mappedDecision =
          status === 'Approved'
            ? 'Approved'
            : status === 'Action Needed'
            ? 'Action Needed'
            : status === 'Under Scrutiny'
            ? 'Under Scrutiny'
            : null;
        if (matchedDbApproval && mappedDecision) {
          apiFetch(`/api/erp/approvals/${encodeURIComponent(matchedDbApproval.id)}/decision`, {
            method: 'POST',
            headers: JSON_HEADERS,
            body: JSON.stringify({ decision: mappedDecision, notes: `Updated status to ${status}` }),
          })
            .then((res) => (res.ok ? refreshFromBackendDb() : undefined))
            .catch(() => {});
        }
      }
      logErpActivity({
        moduleKey: 'pmo',
        moduleName: 'PMO',
        actionType: status === 'Approved' ? 'APPROVAL_COMPLETE' : 'UPDATE',
        description: `Updated approval #${id} status to ${status}`,
        projectId,
        recordId: String(id),
      });
    },
    [authUser, erpDbData.approvals, refreshFromBackendDb, logErpActivity]
  );

  const movePANRCMKanbanCard = useCallback(
    (id: number, projectId: string, kanbanCol: PANRCMKanbanCol) => {
      const colToStatus: Record<PANRCMKanbanCol, PANRCMStatus> = {
        Draft: 'Not Applicable',
        DocPrep: 'Action Needed',
        Scrutiny: 'Under Scrutiny',
        Remarks: 'Action Needed',
        Approved: 'Approved',
        Active: 'Approved',
      };
      setState((prev) => ({
        ...prev,
        panrcmApprovals: prev.panrcmApprovals.map((a) =>
          a.id === id && a.projectId === projectId
            ? { ...a, kanbanCol, status: colToStatus[kanbanCol] }
            : a
        ),
      }));
    },
    []
  );

  const applyPANRCMRuleEngine = useCallback((config: PANRCMRuleConfig) => {
    setState((prev) => {
      const hasConfig = prev.panrcmConfigs.some((c) => c.projectId === config.projectId);
      const updatedConfigs = hasConfig
        ? prev.panrcmConfigs.map((c) => (c.projectId === config.projectId ? config : c))
        : [...prev.panrcmConfigs, config];

      const updatedApprovals = prev.panrcmApprovals.map((a) => {
        if (a.projectId !== config.projectId) return a;
        // Environmental Clearance (id 23): BUA >= 20,000 sqm
        if (a.id === 23) {
          if (config.buaSqm >= 20000) {
            const nextStatus: PANRCMStatus = a.status === 'Approved' ? 'Approved' : 'Action Needed';
            return {
              ...a,
              status: nextStatus,
              kanbanCol: statusToKanban(nextStatus),
              applicable: 'Mandatory Core (Triggered)',
              remarks: `BUA ${config.buaSqm.toLocaleString('en-IN')} sqm >= 20,000 sqm threshold — SEIAA EC Required.`,
            };
          }
          return {
            ...a,
            status: 'Not Applicable' as PANRCMStatus,
            kanbanCol: 'Draft' as PANRCMKanbanCol,
            applicable: 'Conditional (Exempt)',
            remarks: `BUA ${config.buaSqm.toLocaleString('en-IN')} sqm < 20,000 sqm threshold`,
          };
        }
        // Airport NOC (id 24)
        if (a.id === 24) {
          if (config.airportFunnel === 'Yes') {
            const nextStatus: PANRCMStatus = a.status === 'Not Applicable' ? 'Action Needed' : a.status;
            return {
              ...a,
              status: nextStatus,
              kanbanCol: statusToKanban(nextStatus),
              applicable: 'Mandatory Core',
              remarks: 'Inside AAI Aviation Funnel Zone — Height NOC Required',
            };
          }
          return {
            ...a,
            status: 'Not Applicable' as PANRCMStatus,
            kanbanCol: 'Draft' as PANRCMKanbanCol,
            applicable: 'Conditional (Exempt)',
            remarks: 'Outside Airport Height Restriction Zone',
          };
        }
        // Tree Authority (id 22)
        if (a.id === 22) {
          if (config.treeClearance === 'Yes') {
            const nextStatus: PANRCMStatus = a.status === 'Not Applicable' ? 'Action Needed' : a.status;
            return {
              ...a,
              status: nextStatus,
              kanbanCol: statusToKanban(nextStatus),
              applicable: 'Mandatory Core',
            };
          }
          return {
            ...a,
            status: 'Not Applicable' as PANRCMStatus,
            kanbanCol: 'Draft' as PANRCMKanbanCol,
            applicable: 'Conditional (Exempt)',
            remarks: 'No trees affected on plot',
          };
        }
        // Fire High-Rise Scrutiny (>70m) (id 18)
        if (a.id === 18) {
          return {
            ...a,
            remarks:
              config.heightMeters > 70
                ? `High-Rise Scrutiny (>70m: ${config.heightMeters}m) — CFO & Refuge Floor compliance active`
                : `Standard Fire Scrutiny (${config.heightMeters}m proposed height)`,
          };
        }
        return a;
      });

      return {
        ...prev,
        panrcmConfigs: updatedConfigs,
        panrcmApprovals: updatedApprovals,
      };
    });
  }, []);

  const addPANRCMChallan = useCallback((challan: Omit<PANRCMChallan, 'id'>) => {
    setState((prev) => ({
      ...prev,
      panrcmChallans: [
        { ...challan, id: `CHL-${Date.now()}` },
        ...prev.panrcmChallans,
      ],
    }));
  }, []);

  const renewPANRCMExpiry = useCallback((renewalId: string) => {
    setState((prev) => ({
      ...prev,
      panrcmRenewals: prev.panrcmRenewals.map((r) =>
        r.id === renewalId
          ? {
              ...r,
              daysRemaining: 365,
              severity: 'valid',
              issuedDate: new Date().toISOString().slice(0, 10),
              expiryDate: new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
            }
          : r
      ),
    }));
  }, []);

  // --- 3D Project Intelligence & BIM Management ---
  const addDynamicProject = useCallback(
    (input: {
      name: string;
      code: string;
      location: string;
      city: string;
      buildingType: BuildingType;
      totalFloors: number;
      basements: number;
      buaSqM: number;
      baselineBudgetCr: number;
      startDate: string;
      targetDate: string;
      workforceCount: number;
      cranesCount: number;
      initialProgressPct: number;
    }) => {
      const id = `PRJ-${input.code.replace(/[^A-Z0-9-]/gi, '').toUpperCase()}-${Date.now().toString().slice(-4)}`;
      const baselineBudget = Math.max(1000000, Math.round(input.baselineBudgetCr * 10000000));
      const startMs = new Date(input.startDate).getTime();
      const endMs = new Date(input.targetDate).getTime();
      const durationMonths = Math.max(
        6,
        Math.round((endMs - startMs) / (86400000 * 30.4)) || 24
      );
      const currentMonth = Math.max(
        1,
        Math.min(durationMonths, Math.round((input.initialProgressPct / 100) * durationMonths))
      );
      const configLabel = `${input.basements > 0 ? `${input.basements}B+` : ''}G+${Math.max(0, input.totalFloors - 1)}`;

      const newProject: Project = {
        id,
        code: input.code.toUpperCase(),
        name: input.name,
        shortName: `${input.name.split(' ').slice(0, 2).join(' ')} (${input.initialProgressPct}%)`,
        location: input.location,
        city: input.city,
        consultant: 'SAMS Structural & BIM Associates',
        type: `${input.buildingType} Development`,
        configuration: configLabel,
        buaSqFt: Math.round(input.buaSqM * 10.7639),
        buaSqM: input.buaSqM,
        baselineBudget,
        actualCost: Math.round(baselineBudget * (input.initialProgressPct / 100) * 0.96),
        certifiedWork: Math.round(baselineBudget * (input.initialProgressPct / 100) * 0.88),
        paidAmount: Math.round(baselineBudget * (input.initialProgressPct / 100) * 0.8),
        retentionAmount: Math.round(baselineBudget * (input.initialProgressPct / 100) * 0.05),
        progress: input.initialProgressPct,
        startDate: input.startDate,
        targetDate: input.targetDate,
        durationMonths,
        currentMonth,
        controlMode: 'BENCHMARK',
        contractType: 'Lump-Sum Turnkey Standard',
        status: input.initialProgressPct >= 100 ? 'Completed' : 'On Track',
        workforceCount: input.workforceCount,
        cranesCount: input.cranesCount,
        pendingApprovalsCount: 2,
        activeSiteFocus: `${configLabel} · ${input.buildingType} Execution`,
        siteMetrics: {
          primaryLabel: 'Structure Cycle',
          primaryValue: `${input.initialProgressPct}% Physical`,
          secondaryLabel: 'Footprint',
          secondaryValue: `${input.totalFloors} Floors`,
          tertiaryLabel: 'Safety / QA',
          tertiaryValue: 'IS 456 Active',
          regulatoryNote: 'Indian NBC / RERA Compliance Active',
        },
        image: INITIAL_PROJECTS[0].image,
        isFlagship: false,
        sCurveMonthly: [
          { month: 'M1', plannedPct: 10, earnedPct: Math.min(12, input.initialProgressPct), actualCostCr: 1.2, plannedCostCr: 1.5 },
          { month: 'M2', plannedPct: 25, earnedPct: input.initialProgressPct, actualCostCr: 2.8, plannedCostCr: 3.0 },
        ],
        costBreakdown: {
          civilStructure: 48,
          mepElevators: 24,
          facadeFinishes: 18,
          prelimsStatutories: 10,
        },
      };

      const bundle = createProjectBIMBundle(newProject, {
        buildingType: input.buildingType,
        totalFloors: input.totalFloors,
        basements: input.basements,
      });

      setState((prev) => ({
        ...prev,
        activeProjectId: id,
        projects: [newProject, ...prev.projects],
        bimRegistry: {
          ...prev.bimRegistry,
          [id]: bundle,
        },
      }));

      apiFetch('/api/bim/projects', {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify({ project: newProject, bundle }),
      }).catch(() => {});

      return id;
    },
    []
  );

  const updateElementProgress = useCallback(
    (
      projectId: string,
      elementId: string,
      updates: {
        progressPct: number;
        delayDays: number;
        hasCriticalIssue: boolean;
        criticalIssueNote?: string;
        updatedBy: string;
        supportingEvidence: string;
      }
    ) => {
      setState((prev) => {
        const bundle = prev.bimRegistry[projectId];
        if (!bundle) return prev;
        const targetEl = bundle.elements.find((e) => e.id === elementId);
        if (!targetEl) return prev;

        const clampedPct = Math.max(0, Math.min(100, updates.progressPct));
        const nextStatus = deriveVisualState(
          clampedPct,
          updates.delayDays,
          updates.hasCriticalIssue
        );

        const nextElements = bundle.elements.map((el) =>
          el.id === elementId
            ? {
                ...el,
                progressPct: clampedPct,
                completedQty: Math.round((clampedPct / 100) * el.plannedQty),
                delayDays: updates.delayDays,
                status: nextStatus,
                criticalIssueNote: updates.hasCriticalIssue
                  ? updates.criticalIssueNote || 'Critical engineering hold raised'
                  : undefined,
                lastUpdated: new Date().toISOString().slice(0, 10),
              }
            : el
        );

        const nextActivities = bundle.activities.map((act) =>
          act.elementId === elementId
            ? {
                ...act,
                progressPct: clampedPct,
                delayDays: updates.delayDays,
                status: nextStatus,
                criticalNote: updates.hasCriticalIssue ? updates.criticalIssueNote : undefined,
              }
            : act
        );

        const nextFloors = recomputeFloorsFromElements(
          bundle.floors,
          nextElements,
          nextActivities
        );

        // Recompute matching phases dynamically from updated activities
        const nextPhases = bundle.phases.map((ph) => {
          const phActs = nextActivities.filter((a) => a.phaseNumber === ph.phaseNumber);
          if (phActs.length === 0 || !ph.isApplicable) return ph;
          const totalW = phActs.reduce((s, a) => s + a.weightQty, 0);
          const pct =
            totalW > 0
              ? Math.round(phActs.reduce((s, a) => s + a.progressPct * a.weightQty, 0) / totalW)
              : ph.completionPct;
          const maxD = phActs.reduce((m, a) => Math.max(m, a.delayDays), 0);
          const hasCrit = phActs.some((a) => a.status === 'Critical');
          return {
            ...ph,
            completionPct: pct,
            delayDays: maxD,
            pendingActivitiesCount: phActs.filter((a) => a.progressPct < 100).length,
            status: deriveVisualState(pct, maxD, hasCrit),
          };
        });

        const auditEntry = {
          id: `AUD-${Date.now()}`,
          projectId,
          floorId: targetEl.floorId,
          elementId: targetEl.id,
          targetLabel: targetEl.name,
          previousProgress: targetEl.progressPct,
          updatedProgress: clampedPct,
          previousStatus: targetEl.status,
          updatedStatus: nextStatus,
          updatedBy: updates.updatedBy || 'Site Engineer',
          timestamp: new Date().toLocaleString('en-IN', { hour12: false }),
          supportingEvidence: updates.supportingEvidence || 'Site Progress Verification',
          approvalStatus: 'Pending Review' as const,
        };

        const nextBundle: ProjectBIMBundle = {
          ...bundle,
          elements: nextElements,
          activities: nextActivities,
          floors: nextFloors,
          phases: nextPhases,
          progressHistory: [auditEntry, ...bundle.progressHistory],
        };

        const newWeightedPct = computeWeightedPhysicalProgress(nextElements);

        apiFetch('/api/bim/progress', {
          method: 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify({ projectId, bundle: nextBundle }),
        }).catch(() => {});

        return {
          ...prev,
          projects: prev.projects.map((p) =>
            p.id === projectId
              ? {
                  ...p,
                  progress: newWeightedPct,
                  shortName: `${p.name.split(' ').slice(0, 2).join(' ')} (${newWeightedPct}%)`,
                }
              : p
          ),
          bimRegistry: {
            ...prev.bimRegistry,
            [projectId]: nextBundle,
          },
        };
      });
    },
    []
  );

  const togglePhaseApplicability = useCallback((projectId: string, phaseNumber: number) => {
    setState((prev) => {
      const bundle = prev.bimRegistry[projectId];
      if (!bundle) return prev;
      const nextPhases = bundle.phases.map((p) =>
        p.phaseNumber === phaseNumber ? { ...p, isApplicable: !p.isApplicable } : p
      );
      apiFetch('/api/bim/phases', {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify({ projectId, phases: nextPhases }),
      }).catch(() => {});
      return {
        ...prev,
        bimRegistry: {
          ...prev.bimRegistry,
          [projectId]: { ...bundle, phases: nextPhases },
        },
      };
    });
  }, []);

  const updatePhase15 = useCallback(
    (projectId: string, phaseNumber: number, updates: Partial<ConstructionPhase15>) => {
      setState((prev) => {
        const bundle = prev.bimRegistry[projectId];
        if (!bundle) return prev;
        const nextPhases = bundle.phases.map((p) => {
          if (p.phaseNumber !== phaseNumber) return p;
          const nextPct = updates.completionPct ?? p.completionPct;
          const nextDelay = updates.delayDays ?? p.delayDays;
          const nextCrit = updates.status === 'Critical';
          return {
            ...p,
            ...updates,
            status: updates.status || deriveVisualState(nextPct, nextDelay, nextCrit),
          };
        });
        apiFetch('/api/bim/phases', {
          method: 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify({ projectId, phases: nextPhases }),
        }).catch(() => {});
        return {
          ...prev,
          bimRegistry: {
            ...prev.bimRegistry,
            [projectId]: { ...bundle, phases: nextPhases },
          },
        };
      });
    },
    []
  );

  const updateProject3DConfig = useCallback(
    (projectId: string, updates: Partial<Project3DConfig>) => {
      setState((prev) => {
        const project = prev.projects.find((p) => p.id === projectId);
        if (!project) return prev;
        const current = prev.bimRegistry[projectId] || createProjectBIMBundle(project);

        const structuralChanged =
          (updates.buildingType && updates.buildingType !== current.config.buildingType) ||
          (updates.totalFloors !== undefined && updates.totalFloors !== current.config.totalFloors) ||
          (updates.basements !== undefined && updates.basements !== current.config.basements);

        let nextBundle: ProjectBIMBundle;
        if (structuralChanged) {
          const rebuilt = createProjectBIMBundle(project, { ...current.config, ...updates });
          nextBundle = {
            ...rebuilt,
            config: {
              ...rebuilt.config,
              footprintWidthM: updates.footprintWidthM ?? current.config.footprintWidthM,
              footprintDepthM: updates.footprintDepthM ?? current.config.footprintDepthM,
              floorHeightM: updates.floorHeightM ?? current.config.floorHeightM,
              structuralSystem: updates.structuralSystem ?? rebuilt.config.structuralSystem,
              activeModelId: current.config.activeModelId,
            },
            modelVersions: current.modelVersions,
            progressHistory: current.progressHistory,
          };
        } else {
          nextBundle = {
            ...current,
            config: { ...current.config, ...updates },
          };
        }

        apiFetch('/api/bim/progress', {
          method: 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify({ projectId, bundle: nextBundle }),
        }).catch(() => {});

        return {
          ...prev,
          bimRegistry: {
            ...prev.bimRegistry,
            [projectId]: nextBundle,
          },
        };
      });
    },
    []
  );

  const uploadProjectBIMModel = useCallback((projectId: string, model: BIMModelVersion) => {
    setState((prev) => {
      const project = prev.projects.find((p) => p.id === projectId);
      const current = prev.bimRegistry[projectId] || (project ? createProjectBIMBundle(project) : undefined);
      if (!current) return prev;
      const nextBundle: ProjectBIMBundle = {
        ...current,
        config: {
          ...current.config,
          activeModelId: model.id,
        },
        modelVersions: [model, ...current.modelVersions],
      };
      apiFetch('/api/bim/models', {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify({ projectId, modelVersion: model, bundle: nextBundle }),
      }).catch(() => {});
      return {
        ...prev,
        bimRegistry: {
          ...prev.bimRegistry,
          [projectId]: nextBundle,
        },
      };
    });
  }, []);

  const switchProjectBIMModelVersion = useCallback((projectId: string, modelId: string) => {
    setState((prev) => {
      const project = prev.projects.find((p) => p.id === projectId);
      const current = prev.bimRegistry[projectId] || (project ? createProjectBIMBundle(project) : undefined);
      if (!current) return prev;
      const nextBundle: ProjectBIMBundle = {
        ...current,
        config: { ...current.config, activeModelId: modelId },
      };
      apiFetch('/api/bim/models', {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify({ projectId, bundle: nextBundle }),
      }).catch(() => {});
      return {
        ...prev,
        bimRegistry: {
          ...prev.bimRegistry,
          [projectId]: nextBundle,
        },
      };
    });
  }, []);

  const mapBIMElementToTarget = useCallback(
    (projectId: string, modelId: string, meshKey: string, targetElementId: string) => {
      setState((prev) => {
        const project = prev.projects.find((p) => p.id === projectId);
        const current = prev.bimRegistry[projectId] || (project ? createProjectBIMBundle(project) : undefined);
        if (!current) return prev;
        const nextVersions = current.modelVersions.map((m) =>
          m.id === modelId
            ? {
                ...m,
                elementMapping: { ...m.elementMapping, [meshKey]: targetElementId },
              }
            : m
        );
        const nextBundle = { ...current, modelVersions: nextVersions };
        apiFetch('/api/bim/models', {
          method: 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify({ projectId, bundle: nextBundle }),
        }).catch(() => {});
        return {
          ...prev,
          bimRegistry: {
            ...prev.bimRegistry,
            [projectId]: nextBundle,
          },
        };
      });
    },
    []
  );

  const approveProgressRecord = useCallback(
    (projectId: string, recordId: string, approvalStatus: 'Approved by PM' | 'Rejected') => {
      setState((prev) => {
        const current = prev.bimRegistry[projectId];
        if (!current) return prev;
        const nextBundle: ProjectBIMBundle = {
          ...current,
          progressHistory: current.progressHistory.map((rec) =>
            rec.id === recordId ? { ...rec, approvalStatus } : rec
          ),
        };
        apiFetch('/api/bim/progress', {
          method: 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify({ projectId, bundle: nextBundle }),
        }).catch(() => {});
        return {
          ...prev,
          bimRegistry: {
            ...prev.bimRegistry,
            [projectId]: nextBundle,
          },
        };
      });
    },
    []
  );

  const setRecommendationApproval = useCallback(
    (
      projectId: string,
      key: string,
      approvalState: 'Awaiting Personnel Review' | 'Acknowledged' | 'Deferred'
    ) => {
      setState((prev) => {
        const current = prev.bimRegistry[projectId];
        if (!current) return prev;
        return {
          ...prev,
          bimRegistry: {
            ...prev.bimRegistry,
            [projectId]: {
              ...current,
              recommendationApprovals: {
                ...current.recommendationApprovals,
                [key]: approvalState,
              },
            },
          },
        };
      });
    },
    []
  );

  // --- Enterprise Project Hub, Tasks, Documents, Snapshots & Cross-Module Sync ---
  const uploadProjectDocs = useCallback(
    async (
      projectId: string,
      files: File[],
      meta?: { category?: string; revision?: string; title?: string; notes?: string }
    ): Promise<{ ok: boolean; documents?: ProjectDocumentRecord[]; error?: string }> => {
      try {
        if (!authUser) return { ok: false, error: 'Authentication required to upload files.' };
        const form = new FormData();
        files.forEach((f) => form.append('files', f));
        if (meta?.category) form.append('category', meta.category);
        if (meta?.revision) form.append('revision', meta.revision);
        if (meta?.title) form.append('title', meta.title);
        if (meta?.notes) form.append('notes', meta.notes);
        const res = await apiFetch(`/api/projects/${encodeURIComponent(projectId)}/documents`, {
          method: 'POST',
          body: form,
        });
        const data = (await res.json().catch(() => ({}))) as { ok?: boolean; documents?: any[]; error?: string };
        if (!res.ok || !data.ok) {
          return { ok: false, error: data.error || 'Document upload failed.' };
        }
        await refreshFromBackendDb();
        return { ok: true, documents: data.documents as ProjectDocumentRecord[] };
      } catch (err: unknown) {
        return { ok: false, error: err instanceof Error ? err.message : 'Document upload failed.' };
      }
    },
    [authUser, refreshFromBackendDb]
  );

  const deleteProjectDoc = useCallback(
    async (projectId: string, docId: string) => {
      if (!authUser) return;
      await apiFetch(`/api/projects/${encodeURIComponent(projectId)}/documents/${encodeURIComponent(docId)}`, {
        method: 'DELETE',
      });
      await refreshFromBackendDb();
    },
    [authUser, refreshFromBackendDb]
  );

  const upsertFullProject = useCallback(
    async (
      projectInput: Partial<Project> & { name: string },
      options?: {
        buildings?: Partial<ProjectBuildingRecord>[];
        submitForApproval?: boolean;
        files?: File[];
        docCategory?: string;
      }
    ): Promise<{ ok: boolean; projectId?: string; error?: string }> => {
      try {
        const projectId =
          projectInput.id || `PRJ-${(projectInput.code || 'NEW').replace(/[^A-Z0-9-]/gi, '').toUpperCase()}-${Date.now().toString().slice(-4)}`;
        const projectCode = (projectInput.code || `SAMS-${Date.now().toString().slice(-4)}`).toUpperCase();
        const buaSqM = Number(projectInput.buaSqM || projectInput.constructionAreaSqm || 15000);
        const floors = Number(projectInput.floors || 8);
        const basements = Number(projectInput.basements ?? 1);
        const baselineBudget = Number(projectInput.baselineBudget || 250000000);
        const progress = Number(projectInput.progress || 0);
        const startDate = projectInput.startDate || new Date().toISOString().slice(0, 10);
        const targetDate = projectInput.targetDate || isoMonthDate(startDate, Number(projectInput.durationMonths || 24) - 1, true);
        const configLabel =
          projectInput.configuration ||
          `${basements > 0 ? `${basements}B+` : ''}G+${Math.max(0, floors - 1)}${
            projectInput.numBuildings && projectInput.numBuildings > 1 ? ` · ${projectInput.numBuildings} Towers` : ''
          }`;

        const mergedProject: Project = {
          ...INITIAL_PROJECTS[0],
          ...projectInput,
          id: projectId,
          code: projectCode,
          shortName: projectInput.shortName || `${projectInput.name.split(' ').slice(0, 2).join(' ')} (${progress}%)`,
          city: projectInput.city || 'Mumbai',
          location: projectInput.location || projectInput.siteAddress || projectInput.city || 'India',
          consultant: projectInput.consultant || 'SAMS Engineering & BIM Consultants',
          type: projectInput.type || 'Residential Building',
          configuration: configLabel,
          buaSqM,
          buaSqFt: Math.round(buaSqM * 10.7639),
          floors,
          basements,
          baselineBudget,
          actualCost: Number(projectInput.actualCost ?? Math.round(baselineBudget * (progress / 100))),
          progress,
          startDate,
          targetDate,
          durationMonths: Number(projectInput.durationMonths || 24),
          currentMonth: Number(projectInput.currentMonth || 1),
          status: (projectInput.status as Project['status']) || 'On Track',
          workforceCount: Number(projectInput.workforceCount || 120),
          cranesCount: Number(projectInput.cranesCount || (floors > 8 ? 2 : 1)),
          isFlagship: Boolean(projectInput.isFlagship),
          isCustom: true,
        };

        const existingBundle = state.bimRegistry[projectId];
        const bundle =
          existingBundle ||
          createProjectBIMBundle(mergedProject, {
            buildingType: inferProjectBimType(mergedProject),
            totalFloors: floors,
            basements,
            isTownship: Boolean(mergedProject.isTownship || (mergedProject.numBuildings || 1) >= 3),
            numBuildings: mergedProject.numBuildings || 1,
            numVillas: mergedProject.numVillas || 0,
          });

        const projectEndpoint = projectInput.id
          ? `/api/projects/${encodeURIComponent(projectId)}`
          : '/api/projects';
        const res = await apiFetch(projectEndpoint, {
          method: projectInput.id ? 'PUT' : 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify({
            project: mergedProject,
            bundle,
            buildings: options?.buildings,
            submitForApproval: Boolean(options?.submitForApproval),
          }),
        });
        const data = (await res.json().catch(() => ({}))) as { ok?: boolean; projectId?: string; error?: string };
        if (!res.ok || !data.ok) {
          return { ok: false, error: data.error || 'Could not save project to database.' };
        }

        if (options?.files && options.files.length > 0) {
          await uploadProjectDocs(projectId, options.files, {
            category: options.docCategory || 'Architectural Drawing',
          });
        }

        setState((prev) => {
          const exists = prev.projects.some((p) => p.id === projectId);
          const nextProjects = exists
            ? prev.projects.map((p) => (p.id === projectId ? mergedProject : p))
            : [mergedProject, ...prev.projects];
          return {
            ...prev,
            activeProjectId: projectId,
            projects: nextProjects,
            bimRegistry: {
              ...prev.bimRegistry,
              [projectId]: bundle,
            },
          };
        });

        await refreshFromBackendDb();
        return { ok: true, projectId };
      } catch (err: unknown) {
        return { ok: false, error: err instanceof Error ? err.message : 'Failed saving project.' };
      }
    },
    [state.bimRegistry, uploadProjectDocs, refreshFromBackendDb]
  );

  const deleteCustomProject = useCallback(
    async (projectId: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await apiFetch(`/api/projects/${encodeURIComponent(projectId)}`, {
          method: 'DELETE',
          headers: JSON_HEADERS,
        });
        const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
        if (!res.ok || !data.ok) {
          return { ok: false, error: data.error || 'Failed deleting project.' };
        }
        setState((prev) => {
          const nextProjects = prev.projects.filter((p) => p.id !== projectId);
          const nextActive =
            prev.activeProjectId === projectId ? nextProjects[0]?.id || 'PRJ-SAMS-GV-001' : prev.activeProjectId;
          return { ...prev, activeProjectId: nextActive, projects: nextProjects };
        });
        await refreshFromBackendDb();
        return { ok: true };
      } catch (err: unknown) {
        return { ok: false, error: err instanceof Error ? err.message : 'Failed deleting project.' };
      }
    },
    [refreshFromBackendDb]
  );

  const createProjectTask = useCallback(
    async (
      projectId: string,
      task: Partial<ProjectTaskRecord> & { title: string }
    ): Promise<{ ok: boolean; task?: ProjectTaskRecord; error?: string }> => {
      try {
        const res = await apiFetch(`/api/projects/${encodeURIComponent(projectId)}/tasks`, {
          method: 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify(task),
        });
        const data = (await res.json().catch(() => ({}))) as { ok?: boolean; task?: any; error?: string };
        if (!res.ok || !data.ok) {
          return { ok: false, error: data.error || 'Failed creating task.' };
        }
        await refreshFromBackendDb();
        return { ok: true };
      } catch (err: unknown) {
        return { ok: false, error: err instanceof Error ? err.message : 'Failed creating task.' };
      }
    },
    [refreshFromBackendDb]
  );

  const updateProjectTask = useCallback(
    async (
      projectId: string,
      taskId: string,
      updates: Partial<ProjectTaskRecord>
    ): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await apiFetch(
          `/api/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(taskId)}`,
          {
            method: 'PATCH',
            headers: JSON_HEADERS,
            body: JSON.stringify(updates),
          }
        );
        const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
        if (!res.ok || !data.ok) {
          return { ok: false, error: data.error || 'Failed updating task.' };
        }
        await refreshFromBackendDb();
        return { ok: true };
      } catch (err: unknown) {
        return { ok: false, error: err instanceof Error ? err.message : 'Failed updating task.' };
      }
    },
    [refreshFromBackendDb]
  );

  const deleteProjectTask = useCallback(
    async (projectId: string, taskId: string) => {
      await apiFetch(`/api/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(taskId)}`, {
        method: 'DELETE',
        headers: JSON_HEADERS,
      });
      await refreshFromBackendDb();
    },
    [refreshFromBackendDb]
  );

  const createBimSnapshot = useCallback(
    async (
      projectId: string,
      payload: {
        snapshotLabel: string;
        overallPct: number;
        plannedPct: number;
        buildingStates?: Record<string, number>;
        floorStates?: Record<string, number>;
        notes?: string;
      }
    ): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await apiFetch(`/api/bim/snapshots/${encodeURIComponent(projectId)}`, {
          method: 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify(payload),
        });
        const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
        if (!res.ok || !data.ok) return { ok: false, error: data.error || 'Failed saving snapshot.' };
        await refreshFromBackendDb();
        return { ok: true };
      } catch (err: unknown) {
        return { ok: false, error: err instanceof Error ? err.message : 'Failed saving snapshot.' };
      }
    },
    [refreshFromBackendDb]
  );

  const syncSiteDprWithBim = useCallback(
    async (
      projectId: string,
      dpr: Omit<DPRRecord, 'id'> & { newBuildingProgressPct?: number; floorId?: string; elementId?: string }
    ): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await apiFetch(`/api/projects/${encodeURIComponent(projectId)}/site-dpr`, {
          method: 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify({
            dprDate: dpr.date,
            shift: dpr.shift,
            weather: dpr.weather,
            masons: dpr.masons,
            barBenders: dpr.barBenders,
            carpenters: dpr.carpenters,
            helpers: dpr.helpers,
            mepTechs: dpr.mepTechs,
            activitySummary: dpr.activitySummary,
            achievedQty: dpr.achievedQty,
            delayNote: dpr.delayNote,
            buildingId: dpr.buildingId,
            buildingName: dpr.buildingName,
            floorId: dpr.floorId,
            floorName: dpr.floorName,
            newBuildingProgressPct: dpr.newBuildingProgressPct,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as { ok?: boolean; id?: string; error?: string };
        if (!res.ok || !data.ok) return { ok: false, error: data.error || 'Failed saving DPR.' };

        setState((prev) => ({
          ...prev,
          dprs: [{ ...dpr, id: data.id || `DPR-${Date.now()}` }, ...prev.dprs],
        }));

        if (dpr.elementId && dpr.newBuildingProgressPct !== undefined) {
          const bundle = state.bimRegistry[projectId];
          if (bundle) {
            const el = bundle.elements.find((e) => e.id === dpr.elementId);
            if (el) {
              const nextPct = Math.max(el.progressPct, dpr.newBuildingProgressPct);
              // reflect DPR work immediately in BIM bundle
              const updatedElements = bundle.elements.map((e) =>
                e.id === dpr.elementId
                  ? { ...e, progressPct: nextPct, status: deriveVisualState(nextPct, e.delayDays, false), lastUpdated: dpr.date }
                  : e
              );
              const nextFloors = recomputeFloorsFromElements(
                bundle.floors,
                updatedElements,
                bundle.activities
              );
              const nextBundle: ProjectBIMBundle = {
                ...bundle,
                elements: updatedElements,
                floors: nextFloors,
                progressHistory: [
                  {
                    id: `AUD-DPR-${Date.now()}`,
                    projectId,
                    floorId: dpr.floorId,
                    elementId: dpr.elementId,
                    targetLabel: `${dpr.buildingName || 'Site'} ${dpr.floorName || ''} — DPR Sync`,
                    previousProgress: el.progressPct,
                    updatedProgress: nextPct,
                    previousStatus: el.status,
                    updatedStatus: deriveVisualState(nextPct, 0, false),
                    updatedBy: authUser?.fullName || 'Site Engineer',
                    timestamp: `${dpr.date} Live DPR`,
                    supportingEvidence: dpr.activitySummary,
                    approvalStatus: 'Pending Review',
                  },
                  ...bundle.progressHistory,
                ],
              };
              setState((prev) => ({
                ...prev,
                bimRegistry: { ...prev.bimRegistry, [projectId]: nextBundle },
              }));
              apiFetch('/api/bim/progress', {
                method: 'POST',
                headers: JSON_HEADERS,
                body: JSON.stringify({ projectId, bundle: nextBundle }),
              }).catch(() => {});
            }
          }
        }
        await refreshFromBackendDb();
        return { ok: true };
      } catch (err: unknown) {
        return { ok: false, error: err instanceof Error ? err.message : 'Failed saving DPR.' };
      }
    },
    [state.bimRegistry, authUser?.fullName, refreshFromBackendDb]
  );

  const createSiteMaterialRequest = useCallback(
    async (
      projectId: string,
      payload: {
        materialName: string;
        qty: number;
        unit: string;
        requiredDate: string;
        priority: 'High' | 'Medium' | 'Low' | 'Critical';
        boqCode?: string;
        buildingId?: string;
        buildingName?: string;
        floorId?: string;
        floorName?: string;
        estimatedAmountINR?: number;
        requestedBy?: string;
      }
    ): Promise<{ ok: boolean; mrNumber?: string; approvalCode?: string; error?: string }> => {
      try {
        const res = await apiFetch(`/api/projects/${encodeURIComponent(projectId)}/material-request`, {
          method: 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify(payload),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          mrNumber?: string;
          approvalCode?: string;
          error?: string;
        };
        if (!res.ok || !data.ok) return { ok: false, error: data.error || 'Failed raising material request.' };
        await refreshFromBackendDb();
        return { ok: true, mrNumber: data.mrNumber, approvalCode: data.approvalCode };
      } catch (err: unknown) {
        return { ok: false, error: err instanceof Error ? err.message : 'Failed raising material request.' };
      }
    },
    [refreshFromBackendDb]
  );

  function inferProjectBimType(proj: Project): BuildingType {
    const t = `${proj.type || ''} ${proj.name || ''}`.toLowerCase();
    if (proj.isTownship || t.includes('township') || t.includes('colony')) return 'Township';
    if (t.includes('mixed')) return 'Mixed-Use';
    if (t.includes('villa')) return 'Villa';
    if (t.includes('industrial') || t.includes('factory') || t.includes('warehouse')) return 'Industrial';
    if (t.includes('commercial') || t.includes('office') || t.includes('it ')) return 'Commercial';
    if (t.includes('road') || t.includes('bridge') || t.includes('infra')) return 'Infrastructure';
    if (t.includes('institution') || t.includes('school') || t.includes('hospital')) return 'Institutional';
    return 'Residential';
  }

  return (
    <ERPContext.Provider
      value={{
        ...state,
        activeProject,
        activeDivision,
        activeSubmodule,
        activeCrmTab,
        activeApprovalTab,
        activeAiTab,
        sidebarOpen,
        searchOpen,
        notificationsOpen,
        profileOpen,
        setActiveProjectId,
        navigateTo,
        setActiveCrmTab,
        setActiveApprovalTab,
        setActiveAiTab,
        setSidebarOpen,
        setSearchOpen,
        setNotificationsOpen,
        setProfileOpen,
        updateProfile,
        toggleTheme,
        resetDemoData,
        updateWBSPhaseProgress,
        addWBSPhase,
        replaceProjectWBSPhases,
        updateWBSPhase,
        deleteWBSPhase,
        updateMilestoneGate,
        addMilestoneGate,
        deleteMilestoneGate,
        updateProjectControlMode,
        updateProjectControls,
        regenerateProjectBenchmark,
        createPMOProject,
        importPMOData,
        updatePlanningCoefficients,
        resetPlanningCoefficients,
        resolveTask,
        addTask,
        markNotificationRead,
        markAllNotificationsRead,
        addBOQItem,
        updateBOQItem,
        deleteBOQItem,
        replaceProjectBOQItems,
        updateBOQExecuted,
        saveTenderBid,
        addPreBidQuery,
        updatePreBidQuery,
        deletePreBidQuery,
        updateCommercialBudget,
        updateContractCommercialTerms,
        addRABill,
        certifyRABill,
        deleteRABill,
        addVariationOrder,
        updateVariationOrder,
        deleteVariationOrder,
        updateQTOConfig,
        importEstimationData,
        addMaterialRequisition,
        updateMRStatus,
        issuePOFromMR,
        addPurchaseOrder,
        addGRNRecord,
        releaseGRNResult,
        rejectGRNResult,
        transferYardStock,
        addWorkRequisition,
        addSubcontractWorkOrder,
        addJMSRecord,
        saveCOPCertificate,
        addVendorRecord,
        addMBEntry,
        deleteMBEntry,
        addExtraItem,
        deleteExtraItem,
        addGSTReturn,
        deleteGSTReturn,
        addSupplierAPInvoice,
        toggleSupplierAPStatus,
        advanceRABillApprovalStep,
        importFinanceData,
        addEmployee,
        updateEmployee,
        deleteEmployee,
        addHRCandidate,
        updateHRCandidate,
        deleteHRCandidate,
        replaceProjectHRCandidates,
        addHRCredential,
        updateHRCredential,
        deleteHRCredential,
        addCampAudit,
        updateCampAudit,
        deleteCampAudit,
        addAssetRecord,
        updateAssetRecord,
        deleteAssetRecord,
        importHRData,
        addDocument,
        toggleLookaheadConstraint,
        addLookaheadItem,
        addDPR,
        addRFI,
        addWIR,
        addNCR,
        closeNCR,
        addPTW,
        togglePTWStatus,
        addCRMLead,
        updateCRMLeadStage,
        updateCRMUnitStatus,
        addCRMQuotation,
        recordCRMCollection,
        addCRMCollection,
        addCRMTicket,
        updateCRMTicketStatus,
        addPANRCMApproval,
        updatePANRCMApprovalStatus,
        movePANRCMKanbanCard,
        applyPANRCMRuleEngine,
        addPANRCMChallan,
        renewPANRCMExpiry,
        addDynamicProject,
        updateElementProgress,
        togglePhaseApplicability,
        updatePhase15,
        updateProject3DConfig,
        uploadProjectBIMModel,
        switchProjectBIMModelVersion,
        mapBIMElementToTarget,
        approveProgressRecord,
        setRecommendationApproval,
        authToken,
        authUser,
        authChecked,
        effectivePermissions,
        isModuleAccessible,
        hasPermission,
        logErpActivity,
        loginSession,
        logoutSession,
        erpDbData,
        erpDbSummary,
        applyBackendSyncPayload,
        refreshFromBackendDb,
        upsertFullProject,
        deleteCustomProject,
        createProjectTask,
        updateProjectTask,
        deleteProjectTask,
        uploadProjectDocs,
        deleteProjectDoc,
        createBimSnapshot,
        syncSiteDprWithBim,
        createSiteMaterialRequest,
      }}
    >
      {children}
    </ERPContext.Provider>
  );
};

export function useERP(): ERPContextValue {
  const ctx = useContext(ERPContext);
  if (!ctx) throw new Error('useERP must be used within ERPProvider');
  return ctx;
}
