export type DivisionId = 'executive' | 'office' | 'site' | 'crm' | 'ai' | 'approval';

export type SubmoduleId =
  // Executive Dashboard & 3D Project Intelligence (Top-Level Modules)
  | 'executive-dashboard'
  | '3d-intelligence'
  // Office Management (10)
  | 'office-pmo'
  | 'office-estimation'
  | 'office-procurement'
  | 'office-finance'
  | 'office-hr'
  | 'office-contracts'
  | 'office-vendors'
  | 'office-documents'
  | 'office-assets'
  | 'office-reports'
  | 'office-imports'
  | 'admin-users'
  // Site Management (5)
  | 'site-operations'
  | 'project-location-map'
  | 'site-engineering'
  | 'site-qaqc'
  | 'site-hse'
  // Real Estate CRM (11 tabs unified or directly navigable)
  | 'crm-workspace'
  // AI Tools
  | 'ai-workspace'
  // Approval & NOC (PANRCM)
  | 'approval-workspace';

export type PANRCMTabId = 'dashboard' | 'config' | 'register' | 'kanban' | 'ai' | 'ledger';

export type AITabId =
  | 'analytics'
  | 'risk'
  | 'assistant'
  | 'contract'
  | 'drawing-boq'
  | 'boq-wbs'
  | 'scanner'
  | 'image-converter';

export type CRMTabId =
  | 'dashboard'
  | 'leads'
  | 'followups'
  | 'matrix'
  | 'quotations'
  | 'bookings'
  | 'loans'
  | 'kyc'
  | 'collections'
  | 'handover'
  | 'dlp'
  | 'projects'
  | 'mis';

export interface CrmStatutoryConfig {
  gst: number;
  gstC: number;
  mclr: number;
  esc: number;
  regCap: number;
  cp: number;
}

export interface CrmProjectRate {
  id: string;
  projectId: string;
  name: string;
  loc: string;
  ward: string;
  rera: string;
  rate: number;
  rr: number;
  stM: number;
  stF: number;
  slabPct: number;
  possDate: string;
}

export interface CrmLiveUnit {
  id: string;
  projectId: string;
  no: string;
  project: string;
  floor: number;
  wing: string;
  type: string;
  area: number;
  rate: number;
  basePrice: number;
  status: 'Available' | 'On Hold' | 'Booked' | 'Handover';
  parking: string;
  facing: string;
  buyerName: string;
}

export interface CrmLiveLead {
  id: string;
  projectId: string;
  leadCode: string;
  name: string;
  mobile: string;
  email: string;
  isNRI: boolean;
  project: string;
  budget: number;
  budgetCr: number;
  pref: string;
  src: string;
  cpName: string;
  stage: string;
  exec: string;
  dnd: string;
  next: string;
  date: string;
}

export interface CrmLiveTask {
  id: string;
  projectId: string;
  lead: string;
  title: string;
  date: string;
  type: string;
  done: 'Yes' | 'No';
  notes: string;
}

export interface CrmLiveQuote {
  id: string;
  projectId: string;
  quoteNo: string;
  date: string;
  customer: string;
  unit: string;
  gender: string;
  floorRise: number;
  parking: number;
  discount: number;
  other: number;
  baseAgreementValue: number;
  stampDutyPct: number;
  registrationFee: number;
  gstPct: number;
  validUntil: string;
  status: string;
}

export interface CrmLiveBooking {
  id: string;
  projectId: string;
  bookingNo: string;
  date: string;
  customer: string;
  coApplicant: string;
  unit: string;
  av: number;
  paid: number;
  fund: string;
  bank: string;
  loan: number;
  afs: string;
  approved: 'Yes' | 'No';
  draftFile: string;
  mahaReraRegNo: string;
  panNo: string;
  kycVerified: boolean;
}

export interface CrmLiveCustomer {
  id: string;
  projectId: string;
  clientCode: string;
  name: string;
  type: 'Resident' | 'NRI' | 'OCI' | string;
  pan: string;
  aadhaar4: string;
  mobile: string;
  email: string;
  city: string;
  gender: 'Male' | 'Female' | string;
  kyc: string;
}

export interface CrmLoanRecord {
  id: string;
  projectId: string;
  bookingId: string;
  customer: string;
  unit: string;
  bank: string;
  dsa: string;
  sanctioned: number;
  disbursed: number;
  noc: string;
  tripartite: string;
  status: string;
}

export interface CrmLiveCollection {
  id: string;
  projectId: string;
  demandNo: string;
  bookingNo: string;
  customer: string;
  unit: string;
  milestone: string;
  amount: number;
  receivedAmount: number;
  due: string;
  mode: string;
  bankName: string;
  txn: string;
  file: string;
  status: string;
}

export interface CrmLiveHandover {
  id: string;
  projectId: string;
  unit: string;
  customer: string;
  dues: string;
  oc: string;
  elec: string;
  fire: string;
  status: string;
  keyHandoverDate: string;
}

export interface CrmLiveTicket {
  id: string;
  projectId: string;
  ticketNo: string;
  customer: string;
  unit: string;
  cat: string;
  desc: string;
  staff: string;
  date: string;
  priority: string;
  status: string;
}

export interface CrmLiveWorkspaceData {
  cfg: CrmStatutoryConfig;
  projects: CrmProjectRate[];
  units: CrmLiveUnit[];
  leads: CrmLiveLead[];
  tasks: CrmLiveTask[];
  quotes: CrmLiveQuote[];
  bookings: CrmLiveBooking[];
  customers: CrmLiveCustomer[];
  loans: CrmLoanRecord[];
  collections: CrmLiveCollection[];
  handover: CrmLiveHandover[];
  service: CrmLiveTicket[];
}

export interface Project {
  id: string;
  code: string;
  name: string;
  shortName: string;
  location: string;
  city: string;
  consultant: string;
  type: string;
  configuration: string;
  buaSqFt: number;
  buaSqM: number;
  baselineBudget: number; // INR
  actualCost: number; // INR
  certifiedWork: number; // INR
  paidAmount: number; // INR
  retentionAmount: number; // INR
  progress: number; // 0-100
  startDate: string;
  targetDate: string;
  durationMonths: number;
  currentMonth: number;
  controlMode: 'BENCHMARK' | 'PRIMAVERA';
  contractType: string;
  status: 'On Track' | 'At Risk' | 'Delayed' | 'Completed';
  workforceCount: number;
  cranesCount: number;
  pendingApprovalsCount: number;
  floors?: number;
  basements?: number;
  region?: string;
  grade?: 'Standard' | 'Premium' | 'Luxury';
  workDaysPerWeek?: number;
  autoDuration?: boolean;
  estMode?: 'DETAILED' | 'BENCHMARK';
  finishTier?: 'Economy' | 'Standard' | 'Luxury';
  currencySymbol?: string;
  activeSiteFocus: string;
  siteMetrics: {
    primaryLabel: string;
    primaryValue: string;
    secondaryLabel: string;
    secondaryValue: string;
    tertiaryLabel: string;
    tertiaryValue: string;
    regulatoryNote: string;
  };
  image: string;
  heroImage?: string;
  siteImage?: string;
  isFlagship: boolean;
  category?: string;
  clientName?: string;
  clientId?: string;
  projectManager?: string;
  department?: string;
  priority?: 'Low' | 'Medium' | 'High' | 'Critical' | string;
  description?: string;
  siteAddress?: string;
  landAreaSqm?: number;
  constructionAreaSqm?: number;
  numBuildings?: number;
  numBlocks?: number;
  numApartments?: number;
  numVillas?: number;
  parkingCapacity?: number;
  landscapeAreaSqm?: number;
  roadInfraDetails?: string;
  scope?: string;
  specifications?: string;
  customFields?: Array<{ key: string; value: string }>;
  assignedEmployees?: string[];
  isIllustrative?: boolean;
  isTownship?: boolean;
  isCustom?: boolean;
  sCurveMonthly: Array<{
    month: string;
    plannedPct: number;
    earnedPct: number;
    actualCostCr: number;
    plannedCostCr: number;
  }>;
  costBreakdown: {
    civilStructure: number;
    mepElevators: number;
    facadeFinishes: number;
    prelimsStatutories: number;
  };
}

export interface ProjectBuildingRecord {
  id: string;
  projectId: string;
  buildingCode: string;
  name: string;
  buildingType: string;
  floors: number;
  basements: number;
  apartmentsPerFloor: number;
  positionX: number;
  positionZ: number;
  widthM: number;
  depthM: number;
  floorHeightM: number;
  progressPct: number;
  status: string;
  metadata?: Record<string, any>;
}

export interface ProjectTaskRecord {
  id: string;
  taskCode: string;
  projectId: string;
  buildingId: string;
  floorId: string;
  elementId: string;
  elementLabel: string;
  title: string;
  description: string;
  department: string;
  assignedEmployee: string;
  priority: 'Low' | 'Medium' | 'High' | 'Critical';
  startDate: string;
  dueDate: string;
  status: 'Pending' | 'In Progress' | 'Review' | 'Completed' | 'Blocked';
  estimatedCost: number;
  actualCost: number;
  dependencies: string[];
  attachments: Array<{ name: string; url?: string }>;
  comments: Array<{ author: string; text: string; at: string }>;
  completionPct: number;
}

export interface ProjectDocumentRecord {
  id: string;
  projectId: string;
  docCode: string;
  title: string;
  category: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  revision: string;
  uploadedBy: string;
  notes: string;
  approvalStatus: string;
  createdAt: string;
}

export interface BIMProgressSnapshotRecord {
  id: string;
  projectId: string;
  snapshotLabel: string;
  recordedAt: string;
  recordedBy: string;
  overallPct: number;
  plannedPct: number;
  buildingStates: Record<string, number>;
  floorStates: Record<string, number>;
  notes: string;
}

export interface WBSPhase {
  id: string;
  projectId: string;
  wbsCode: string;
  name: string;
  startMonth: number;
  durationMonths: number;
  progress: number;
  weightPct: number;
  isCritical: boolean;
  predecessorIds: string[];
  owner: string;
  status: 'Completed' | 'In Progress' | 'Planned' | 'At Risk';
  startDate?: string;
  finishDate?: string;
  workingDays?: number;
}

export interface MilestoneGate {
  id: string;
  projectId: string;
  code: string;
  title: string;
  baselineMonth: number;
  forecastMonth: number;
  status: 'Completed' | 'On-Track' | 'At-Risk' | 'Delayed';
  contractPenaltyNote?: string;
  phaseId: string;
  targetDate?: string;
  forecastDate?: string;
}

export interface IndianProjectTypeCoeff {
  base: number;
  perFloor: number;
  perBasement: number;
  perK: number;
  min: number;
  max: number;
  costPerSqmINR: number;
  weights: number[];
}

export interface IndianRegionFactor {
  factor: number;
  permitMonths: number;
  authority: string;
}

export interface PlanningCoefficients {
  monsoonSlowdownPct: number;
  festiveMigrationPct: number;
  monsoonMonths?: number;
  festiveMonths?: number;
  workDaysPerWeek?: number;
  grades?: Record<'Standard' | 'Premium' | 'Luxury', number>;
  regionFactors?: Record<string, IndianRegionFactor>;
  projectTypes?: Record<string, IndianProjectTypeCoeff>;
  permitLeadTimes: Array<{
    city: string;
    authority: string;
    leadMonths: number;
  }>;
}

export interface TaskItem {
  id: string;
  projectId: string;
  title: string;
  category: 'Statutory' | 'Commercial' | 'Site Ops' | 'QA/QC' | 'CRM';
  dueDate: string;
  priority: 'High' | 'Medium' | 'Low';
  assignee: string;
  status: 'Pending' | 'In Review' | 'Resolved';
}

export interface NotificationItem {
  id: string;
  projectId: string;
  title: string;
  message: string;
  category: 'MahaRERA' | 'BOCW' | 'Lab Result' | 'Compliance' | 'Commercial';
  severity: 'critical' | 'warning' | 'info';
  timestamp: string;
  read: boolean;
}

export interface BOQItem {
  id: string;
  projectId: string;
  boqCode: string;
  isCode: string;
  description: string;
  category: string;
  discipline?: string;
  unit: string;
  boqQty: number;
  executedQty: number;
  rate: number;
  actualRate?: number;
  drawingRef?: string;
}

export interface TenderBid {
  id: string;
  projectId: string;
  tenderNo: string;
  packageTitle: string;
  issuingAuthority: string;
  estimatedValue: number;
  emdAmount: number;
  submissionDate: string;
  status: 'Awarded' | 'Under Evaluation' | 'Submitted' | 'In Progress' | 'Rejected';
  winProbPct?: number;
  clientBudget?: number;
  commercialLead?: string;
}

export interface PreBidQuery {
  id: string;
  projectId: string;
  clauseRef: string;
  query: string;
  response: string;
  status: 'Open' | 'Clarified' | 'Closed';
}

export interface CommercialBudgetConfig {
  contractVal: number;
  marginPct: number;
  contingency: number;
  overhead: number;
}

export interface ContractCommercialTerms {
  startDate: string;
  retentionPct: number;
  advanceRec: number;
  dlpMonths: number;
  gstPct: number;
  tdsPct: number;
  bocwCessPct?: number;
  mosCreditPct?: number;
}

export interface QTODrawingCheckItem {
  name: string;
  checked: boolean;
}

export interface QTOProjectConfig {
  projectId: string;
  name: string;
  buildingType: string;
  city: string;
  basements: number;
  gstPct: number;
  builtArea: number;
  areaUnit: 'sq.m' | 'sq.ft';
  floors: number;
  structSystem: 'RCC Frame' | 'Structural Steel' | 'Load Bearing';
  finishLevel: 'Economy' | 'Standard' | 'Luxury';
  contingencyPercent: number;
  currencySymbol: string;
  drawings: QTODrawingCheckItem[];
}

export interface VariationOrder {
  id: string;
  projectId: string;
  voNumber: string;
  title: string;
  reason: string;
  amount: number;
  claimedAmount?: number;
  impactDays: number;
  status: 'Approved' | 'Submitted' | 'Draft' | 'Rejected';
}

export interface RABill {
  id: string;
  projectId: string;
  billNumber: string;
  contractorName?: string;
  gstin?: string;
  periodEnd: string;
  grossValue: number;
  retentionPct: number;
  mobAdvanceRecovery: number;
  gstPct: number; // 18%
  tdsPct: number; // 2% Sec 194C
  utrNumber?: string;
  bankName?: string;
  approvalStep?: number; // 1..8
  status: 'Certified & Paid' | 'Certified - Awaiting Payment' | 'Under QS Verification';
}

export interface MaterialRequisition {
  id: string;
  projectId: string;
  mrNumber: string;
  materialName: string;
  spec: string;
  mainCategory?: string;
  subCategory?: string;
  wbsCode?: string;
  targetSite?: string;
  createdDate?: string;
  qty: number;
  unit: string;
  requiredBy: string;
  requestedBy: string;
  status: 'Approved' | 'PO Issued' | 'Pending Approval' | 'Fulfilled';
  buildingId?: string;
  buildingName?: string;
  floorId?: string;
  floorName?: string;
}

export interface PurchaseOrder {
  id: string;
  projectId: string;
  poNumber: string;
  vendorName: string;
  gstin: string;
  materialSummary: string;
  baseAmount: number;
  cgstPct: number;
  sgstPct: number;
  deliveryDate: string;
  poDate?: string;
  qty?: number;
  unit?: string;
  unitRate?: number;
  siteAllocations?: Array<{
    siteName: string;
    orderedQty: number;
    deliveredQty: number;
    unit: string;
  }>;
  status: 'Dispatched' | 'Partially Delivered' | 'Issued';
}

export interface GRNRecord {
  id: string;
  projectId: string;
  grnNumber: string;
  lotCode?: string;
  poNumber: string;
  supplierName?: string;
  siteLocation?: string;
  material: string;
  qtyReceived: number;
  unit: string;
  shortageNote?: string;
  testStandard: string;
  labResult: string;
  status: 'Result - Awaiting 7/28d Lab' | 'Released to Stock' | 'Rejected';
  receivedDate: string;
}

export interface YardStockItem {
  id: string;
  itemCode: string;
  itemName: string;
  spec: string;
  category: string;
  unit: string;
  centralYardQty: number;
  siteAQty: number;
  siteBQty: number;
  reorderThreshold: number;
}

export interface WorkRequisition {
  id: string;
  projectId: string;
  wrNumber: string;
  title: string;
  scopeDesc: string;
  targetSite: string;
  estimatedBudgetINR: number;
  requiredStart: string;
  status: 'Approved for RFQ' | 'Under Review' | 'WO Issued';
}

export interface SubcontractWorkOrder {
  id: string;
  projectId: string;
  woNumber: string;
  contractorName: string;
  gstin: string;
  scope: string;
  supplySplit?: string;
  measurementStandard?: string;
  retentionPct?: number;
  mobAdvancePct?: number;
  contractValue: number;
  certifiedToDate: number;
  status: 'Active' | 'Completed';
}

export interface JointMeasurementSheet {
  id: string;
  projectId: string;
  jmsNumber: string;
  woNumber: string;
  contractor: string;
  locationGrid?: string;
  trade: string;
  measuredQty: number;
  unit: string;
  amount: number;
  signedOffBy: string;
  date?: string;
  status: 'Verified for Billing' | 'Pending Signoff';
}

export interface SubcontractorCOPCertificate {
  id: string;
  projectId: string;
  certNumber: string;
  woNumber: string;
  contractorName: string;
  raBillLabel: string;
  certDate: string;
  cumulativeWorkINR: number;
  previousCertifiedINR: number;
  materialsOnSiteINR: number;
  retentionPct: number;
  mobAdvancePct: number;
  backchargeINR: number;
  gstPct: number;
  tdsPct: number;
  status: 'Commercial Director Approved' | 'Pending Audit';
}

export interface MeasurementBookEntry {
  id: string;
  projectId: string;
  mbNumber: string;
  boqCode: string;
  wirRef: string;
  locationGrid?: string;
  description: string;
  nos: number;
  length: number;
  width: number;
  height: number;
  unit: string;
  recordedDate: string;
}

export interface ExtraItemAnalysis {
  id: string;
  projectId: string;
  itemCode: string;
  description: string;
  unit: string;
  materialCost: number;
  labourCost: number;
  plantCost: number;
  overheadProfitPct: number; // 15% Standard OH&P
  notes?: string;
  status: 'Approved' | 'Pending Engineer Rate Analysis';
}

export interface SupplierAPInvoice {
  id: string;
  projectId: string;
  grnNumber: string;
  supplierName: string;
  itemDescription: string;
  acceptedQty: number;
  unit?: string;
  invoiceGrossInclGST: number;
  gstPct: number;
  postingStatus: 'Posted to Accounts Payable' | 'Pending Audit';
  invoiceDate: string;
}

export interface GSTReturnRecord {
  id: string;
  projectId: string;
  period: string;
  returnType: 'GSTR-1 & GSTR-3B' | 'TDS 26Q (Sec 194C/194J)' | 'BOCW Labour Cess 1%';
  outputTaxOrLiability: number;
  itcClaimed: number;
  netPayable: number;
  challanRef: string;
  filingDate: string;
  status: 'Filed' | 'Ready to File';
}

export interface EmployeeRecord {
  id: string;
  projectId: string;
  empCode: string;
  name: string;
  designation: string;
  department: 'Site Engineering' | 'PMO & Planning' | 'QS & Commercial' | 'HSE & QA' | 'CRM Sales' | 'HR & Site Admin' | 'Skilled Trades';
  pan: string;
  aadhaarMasked: string;
  uan: string;
  esicNo: string;
  bocwReg: string;
  monthlyBasic: number;
  monthlyAllowances: number;
  overtimePay?: number;
  yearsOfService?: number;
  joiningDate: string;
  status: 'Active' | 'On Site Rotation';
}

export interface HRCandidate {
  id: string;
  projectId: string;
  name: string;
  role: string;
  department: 'Site Engineering' | 'HSE & QA' | 'QS & Commercial' | 'HR & Site Admin' | 'Stores & Logistics' | 'Skilled Trades';
  originAndExp: string;
  grossPayINR: number;
  stage: 'Applied' | 'CLRA Quota Approved' | 'Offer Issued' | 'Onboarded';
}

export interface HRCredentialRecord {
  id: string;
  projectId: string;
  empName: string;
  panOrAadhaar: string;
  credentialType: 'BOCW Worker ID' | 'EPFO UAN e-KYC' | 'ESIC Pahchan Card' | 'CLRA Labour License' | 'Site Safety Gate Pass' | 'Police Verification NOC';
  refNumber: string;
  issueDate: string;
  expDate: string;
}

export interface CampAuditRecord {
  id: string;
  projectId: string;
  campName: string;
  locationZone?: string;
  capacityBeds?: number;
  occupants: number;
  drinkingWaterScore: number;
  sanitationScore: number;
  medicalAidReady: boolean;
  lastAuditDate: string;
  transportAllocation?: string;
  remarks: string;
  status: 'Compliant' | 'Action Required';
}

export interface ContractClause {
  id: string;
  projectId: string;
  clauseRef: string;
  framework: string;
  title: string;
  summary: string;
  riskExposure: 'High' | 'Medium' | 'Low';
  claimStatus: 'Active Claim' | 'Protected' | 'Watchlist';
}

export interface VendorRecord {
  id: string;
  projectId: string;
  name: string;
  category: string;
  gstin: string;
  pan: string;
  city: string;
  tradeLicense?: string;
  msmeUdyam?: string;
  bankVerified?: boolean;
  contactPerson?: string;
  phone?: string;
  qualityScore: number; // out of 100
  onTimeDeliveryPct: number;
  activePOValue: number;
  status: 'Approved Tier-1' | 'Conditional';
}

export interface DocumentRecord {
  id: string;
  projectId: string;
  docNumber: string;
  title: string;
  category: 'IFC Drawing' | 'RERA NOC' | 'Municipal / BMC' | 'Fire & Aviation' | 'Structural Audit';
  revision: string;
  issuedBy: string;
  issueDate: string;
  status: 'Approved / IFC' | 'Under Authority Review' | 'Superseded';
}

export interface AssetRecord {
  id: string;
  projectId: string;
  assetCode: string;
  name: string;
  category: 'Heavy Crane' | 'Survey & Lab' | 'Power & Batching' | 'Fleet & IT';
  makeModel: string;
  assignedStaff?: string;
  dailyRateINR: number;
  utilizationPct: number;
  nextServiceDate: string;
  status: 'Operational' | 'Scheduled Maintenance';
}

// Site Management Types
export interface LookaheadItem {
  id: string;
  projectId: string;
  activityCode: string;
  wbsZone: string;
  description: string;
  drawingRef: string;
  boqRef: string;
  targetStart: string;
  targetEnd: string;
  plannedQty: number;
  unit: string;
  constraints: {
    drawingIFC: boolean;
    materialsStock: boolean;
    manpowerReady: boolean;
    equipmentCleared: boolean;
    prevZoneHandover: boolean;
    hsePermit: boolean;
  };
  blockerNote?: string;
}

export interface DPRRecord {
  id: string;
  projectId: string;
  date: string;
  shift: 'Day Shift (08:00-20:00)' | 'Night Pour Shift (20:00-06:00)';
  weather: string;
  masons: number;
  barBenders: number;
  carpenters: number;
  helpers: number;
  mepTechs: number;
  activitySummary: string;
  achievedQty: string;
  delayNote: string;
  buildingId?: string;
  buildingName?: string;
  floorId?: string;
  floorName?: string;
}

export interface EquipmentLog {
  id: string;
  projectId: string;
  date: string;
  equipmentName: string;
  operator: string;
  operatingHrs: number;
  downtimeHrs: number;
  dieselLiters: number;
  remarks: string;
}

export interface MaterialWasteRecord {
  id: string;
  projectId: string;
  material: string;
  unit: string;
  theoreticalQty: number;
  actualIssuedQty: number;
  allowedWastePct: number;
  qaCubeOrTestStatus: string;
}

export interface JMRRecord {
  id: string;
  projectId: string;
  jmrNo: string;
  subcontractor: string;
  workPackage: string;
  locationZone: string;
  measuredQty: number;
  unit: string;
  rate: number;
  date: string;
  status: 'Ready for QS RA Bill' | 'Pending Site Engineer Check';
}

export interface ShopDrawingRecord {
  id: string;
  projectId: string;
  drawingNo: string;
  title: string;
  discipline: 'Structural' | 'Facade' | 'MEP' | 'Architecture';
  rev: string;
  submittedDate: string;
  status: 'Code A - Approved' | 'Code B - Approved w/ Comments' | 'Under Consultant Review';
}

export interface RFIRecord {
  id: string;
  projectId: string;
  rfiNo: string;
  subject: string;
  discipline: string;
  raisedBy: string;
  assignedTo: string;
  dueDate: string;
  status: 'Open - Critical' | 'Responded' | 'Closed';
}

export interface MaterialSubmittal {
  id: string;
  projectId: string;
  submittalNo: string;
  material: string;
  brandManufacturer: string;
  isStandard: string;
  status: 'Approved' | 'Sample Testing';
}

export interface WIRRecord {
  id: string;
  projectId: string;
  wirNo: string;
  location: string;
  activity: string;
  inspectionDate: string;
  inspector: string;
  result: 'Approved' | 'Approved w/ Snags' | 'Hold / Re-Inspect';
}

export interface MIRRecord {
  id: string;
  projectId: string;
  mirNo: string;
  material: string;
  supplier: string;
  batchQty: string;
  tcVerified: boolean;
  status: 'Accepted' | 'Result';
}

export interface NCRRecord {
  id: string;
  projectId: string;
  ncrNo: string;
  location: string;
  issueDescription: string;
  severity: 'Major' | 'Minor';
  rootCauseAction: string;
  status: 'Open' | 'Rectified & Closed';
}

export interface CubeTestRecord {
  id: string;
  projectId: string;
  sampleId: string;
  grade: string;
  pourLocation: string;
  castDate: string;
  strength7DayMPa: number;
  strength28DayMPa: number | null;
  status: 'Passed (IS 516)' | 'Pending 28-Day Crush';
}

export interface PTWRecord {
  id: string;
  projectId: string;
  permitNo: string;
  workType: 'Hot Work / Welding' | 'Work at Height / Cradle' | 'Confined Space / Sump' | 'Night Crane Lift';
  zone: string;
  windLimitNote: string;
  validDate: string;
  safetyOfficer: string;
  status: 'Active' | 'Suspended (High Wind)' | 'Closed';
}

export interface ToolboxTalkRecord {
  id: string;
  projectId: string;
  date: string;
  topic: string;
  conductor: string;
  attendeesCount: number;
  language: string;
}

export interface SafetyAuditRecord {
  id: string;
  projectId: string;
  auditRef: string;
  authority: 'Mumbai Fire Brigade' | 'BOCW Safety Inspector' | 'Internal HSE Audit';
  date: string;
  scorePct: number;
  openObservations: number;
  status: 'Compliant' | 'Follow-up Due';
}

// CRM Types
export interface CRMLead {
  id: string;
  projectId: string;
  leadCode: string;
  buyerName: string;
  phone: string;
  email: string;
  isNRI: boolean;
  source: 'MagicBricks' | '99acres' | 'Housing.com' | 'Channel Partner' | 'Walk-in';
  budgetCr: number;
  preferredUnitType: string;
  stage: 'New Enquiry' | 'Site Visit Done' | 'Negotiation' | 'Cost Sheet Sent' | 'Booked' | 'Lost';
  assignedRM: string;
  lastContacted: string;
}

export interface CRMFollowup {
  id: string;
  projectId: string;
  leadId: string;
  buyerName: string;
  channel: 'Call' | 'Site Visit' | 'Video Walkthrough' | 'WhatsApp Brochure';
  scheduledDate: string;
  notes: string;
  status: 'Scheduled' | 'Completed';
}

export interface CRMUnit {
  id: string;
  projectId: string;
  unitNumber: string;
  towerWing: string;
  floor: number;
  configuration: string;
  carpetSqFt: number;
  basePrice: number; // INR
  facing: string;
  status: 'Available' | 'On Hold' | 'Booked' | 'Handover';
  buyerName?: string;
}

export interface CRMQuotation {
  id: string;
  projectId: string;
  quoteNo: string;
  buyerName: string;
  unitNumber: string;
  baseAgreementValue: number;
  stampDutyPct: number; // 6% Maharashtra
  registrationFee: number; // 30000
  gstPct: number; // 5%
  discountAmount: number;
  validUntil: string;
  status: 'Sent' | 'Accepted' | 'Revised';
}

export interface CRMBooking {
  id: string;
  projectId: string;
  bookingNo: string;
  unitNumber: string;
  buyerName: string;
  panNo: string;
  agreementValue: number;
  bookingDate: string;
  afsStatus: 'Registered (IGR Mumbai)' | 'Draft AFS Shared' | 'Executed';
  mahaReraRegNo: string;
  kycVerified: boolean;
  aadhaarUploaded: boolean;
  panUploaded: boolean;
  bankLoanSanction: string;
}

export interface CRMCollection {
  id: string;
  projectId: string;
  demandNo: string;
  bookingNo: string;
  buyerName: string;
  unitNumber: string;
  milestoneName: string;
  milestonePct: number;
  demandAmount: number;
  receivedAmount: number;
  paymentMode: 'RTGS' | 'NEFT' | 'IMPS' | 'Cheque';
  bankName: string;
  dueDate: string;
  status: 'Cleared to RERA Escrow' | 'Due' | 'Overdue';
}

export interface CRMHandover {
  id: string;
  projectId: string;
  unitNumber: string;
  buyerName: string;
  ocStatus: 'MCGM OC Received' | 'OC Application Submitted';
  electricMeter: 'Adani/BEST Energized' | 'Application Pending';
  fireNoc: 'Mumbai Fire NOC Cleared' | 'Inspection Scheduled';
  keyHandoverDate: string;
  possessionStatus: 'Handed Over' | 'Snag Rectification' | 'Pre-Handover Ready';
}

export interface CRMTicket {
  id: string;
  projectId: string;
  ticketNo: string;
  unitNumber: string;
  residentName: string;
  category: 'Plumbing & Waterproofing' | 'Facade & Glazing' | 'Electrical / HVAC' | 'Marble Polish';
  description: string;
  reportedDate: string;
  priority: 'Urgent' | 'Normal';
  status: 'Open' | 'Technician Assigned' | 'Closed';
}

export interface ExecutiveProfile {
  name: string;
  role: string;
  location: string;
  empCode: string;
  dinNumber: string;
  reraSignatoryId: string;
  email: string;
  phone: string;
  tenureYears: number;
  signingLimitCr: number;
  bio: string;
  officeHours: string;
}

export type PANRCMStage =
  | 'Pre-IOD / Land'
  | 'Building Proposal'
  | 'Statutory NOCs'
  | 'Demolition'
  | 'Construction'
  | 'Completion & OC';

export type PANRCMDept =
  | 'Legal & Land'
  | 'Society / Rehab'
  | 'BMC Building Proposal'
  | 'Fire Brigade'
  | 'BMC Utilities'
  | 'External Authorities';

export type PANRCMStatus =
  | 'Approved'
  | 'Under Scrutiny'
  | 'Action Needed'
  | 'Not Applicable';

export type PANRCMKanbanCol =
  | 'Draft'
  | 'DocPrep'
  | 'Scrutiny'
  | 'Remarks'
  | 'Approved'
  | 'Active';

export interface PANRCMApproval {
  id: number;
  projectId: string;
  name: string;
  dept: PANRCMDept;
  authority: string;
  stage: PANRCMStage;
  applicable: string;
  status: PANRCMStatus;
  kanbanCol: PANRCMKanbanCol;
  remarks: string;
}

export interface PANRCMChallan {
  id: string;
  projectId: string;
  challanName: string;
  authority: string;
  amount: number;
  paymentDate: string;
  status: 'Verified' | 'Pending Auth Receipt';
}

export interface PANRCMRenewal {
  id: string;
  projectId: string;
  title: string;
  issuedDate: string;
  expiryDate: string;
  daysRemaining: number;
  severity: 'critical' | 'warning' | 'valid';
}

export interface PANRCMRuleConfig {
  projectId: string;
  authority: string;
  category: string;
  heightMeters: number;
  buaSqm: number;
  airportFunnel: 'Yes' | 'No';
  basements: number;
  currentPhase: 'Planning' | 'IOD' | 'Construction' | 'OC Phase';
  treeClearance: 'Yes' | 'No';
}


