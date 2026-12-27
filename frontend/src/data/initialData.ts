import { ERP_ASSETS } from '../assets/images';
import { DEFAULT_INDIAN_COEFFICIENTS } from '../utils/pmoIndianEngine';
import { buildDefaultQTOConfig } from '../utils/estimationIndianEngine';
import {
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
} from '../types/erp';

export const INITIAL_PROJECTS: Project[] = [
  {
    id: 'PRJ-SAMS-GV-001',
    code: 'SAMS-GV-01',
    name: 'SAMS GREEN VALLEY – RESIDENTIAL TOWNSHIP',
    shortName: 'Green Valley (54%)',
    location: 'Hinjewadi-Wakad Masterplan Corridor, Pune, Maharashtra',
    city: 'Pune',
    consultant: 'SAMS Masterplan Studio & TCE (Illustrative)',
    type: 'Residential Colony / Township',
    category: 'Large Residential Township Development',
    clientName: 'Green Valley Township Consortium (Illustrative)',
    projectManager: 'Anil Deshpande (PM)',
    department: 'Executive & PMO',
    priority: 'Critical',
    description:
      'Illustrative Sample Township Masterplan: 6 residential apartment towers (Building A–F, G+10), 12 independent pitched-roof villas, central landscaped garden, playground, jogging track, clubhouse with infinity swimming pool, community hall, internal roads, underground/surface parking, and utility zones.',
    siteAddress: 'Survey 114–128, Hinjewadi-Wakad Masterplan Corridor, Pune 411057',
    configuration: '6 Towers (G+10) + 12 Villas + Clubhouse · 1B',
    buaSqFt: 952606,
    buaSqM: 88500,
    landAreaSqm: 64000,
    constructionAreaSqm: 88500,
    numBuildings: 6,
    numBlocks: 8,
    numApartments: 264,
    numVillas: 12,
    parkingCapacity: 420,
    landscapeAreaSqm: 18500,
    roadInfraDetails: '12m & 9m Internal Concrete Roads, Storm Drainage, Underground HV Ducts, 2.4m Pedestrian Walkway',
    scope: 'Full Township EPC: RCC Towers A–F, 12 Luxury Villas, Clubhouse, Pool, STP, WTP, Substation & Roads',
    specifications: 'IS 456 M45/M50 RCC, Fe 550D TMT, Low-E Double Glazing, Solar Streetlights, Rainwater Harvesting',
    assignedEmployees: ['Rajesh Sharma', 'Anil Deshpande', 'Sandeep Kulkarni', 'CA Neha Chawla'],
    isIllustrative: true,
    isTownship: true,
    baselineBudget: 3450000000,
    actualCost: 1785000000,
    certifiedWork: 1863000000,
    paidAmount: 1680000000,
    retentionAmount: 93150000,
    progress: 54,
    startDate: '2025-05-01',
    targetDate: '2028-04-30',
    durationMonths: 36,
    currentMonth: 19,
    controlMode: 'BENCHMARK',
    contractType: 'Township EPC & Phased Delivery',
    status: 'On Track',
    workforceCount: 640,
    cranesCount: 6,
    pendingApprovalsCount: 5,
    floors: 11,
    basements: 1,
    grade: 'Premium',
    workDaysPerWeek: 6,
    activeSiteFocus:
      'Buildings A–C Superstructure & Glazing (62–88%), Building D PHE/Fire Sleeve Hold, Villas 1–12 Pitched Roof Truss, Clubhouse & Pool Filtration Plant.',
    siteMetrics: {
      primaryLabel: '6 Apartment Towers',
      primaryValue: '264 Units · G+10 Active',
      secondaryLabel: 'Independent Villas',
      secondaryValue: '12 Luxury Villas · 68%Avg',
      tertiaryLabel: 'Landscape & Roads',
      tertiaryValue: '18,500 sq.m Garden + Pool',
      regulatoryNote: 'Illustrative Demonstration Township · PMRDA & MahaRERA Phased Masterplan',
    },
    image: ERP_ASSETS.heroMumbaiSkyline,
    heroImage: ERP_ASSETS.heroMumbaiSkyline,
    siteImage: ERP_ASSETS.towerCraneSite,
    isFlagship: true,
    sCurveMonthly: [
      { month: 'M3', plannedPct: 8, earnedPct: 7, plannedCostCr: 27.6, actualCostCr: 24.5 },
      { month: 'M6', plannedPct: 18, earnedPct: 16, plannedCostCr: 62.1, actualCostCr: 55.2 },
      { month: 'M9', plannedPct: 28, earnedPct: 26, plannedCostCr: 96.6, actualCostCr: 88.4 },
      { month: 'M12', plannedPct: 38, earnedPct: 36, plannedCostCr: 131.1, actualCostCr: 121.0 },
      { month: 'M15', plannedPct: 48, earnedPct: 45, plannedCostCr: 165.6, actualCostCr: 151.2 },
      { month: 'M19', plannedPct: 57, earnedPct: 54, plannedCostCr: 196.65, actualCostCr: 178.5 },
    ],
    costBreakdown: {
      civilStructure: 1650000000,
      mepElevators: 740000000,
      facadeFinishes: 680000000,
      prelimsStatutories: 380000000,
    },
  },
  {
    id: 'PRJ-MUM-WORLI-200',
    code: 'PRJ-WORLI-01',
    name: 'Worli Crest Residence Tower',
    shortName: 'Worli Crest (42%)',
    location: 'Worli Sea Face Road, Lower Parel, Mumbai, Maharashtra',
    city: 'Mumbai',
    consultant: 'Tata Consulting Engineers (TCE)',
    type: 'Luxury High-Rise Residential Tower',
    configuration: 'B+G+20 · 21 Floors · 1 Basement',
    buaSqFt: 350000,
    buaSqM: 32516,
    baselineBudget: 245000000, // ₹24.50 Cr
    actualCost: 86500000, // ₹8.65 Cr
    certifiedWork: 98000000, // ₹9.80 Cr
    paidAmount: 78500000, // ₹7.85 Cr
    retentionAmount: 9800000, // ₹98 L
    progress: 42,
    startDate: '2026-02-01',
    targetDate: '2028-01-31',
    durationMonths: 24,
    currentMonth: 9,
    controlMode: 'BENCHMARK',
    contractType: 'Standard GCC Lump Sum',
    status: 'On Track',
    workforceCount: 220,
    cranesCount: 2,
    pendingApprovalsCount: 4,
    activeSiteFocus:
      'Level 12 RCC Slab Pour 2 (450 m³ M50 Ready-Mix Concrete), 62 MT Fe 550D Steel Rebar, Mivan Aluminium Formwork (4.5-day floor cycle), 220 Site Operatives, 2 Tower Cranes, BMC Night Pour & BEST/MSEDCL Substation Feed Inspection.',
    siteMetrics: {
      primaryLabel: 'M50 Concrete Pour (L12)',
      primaryValue: '450 m³ Ready-Mix',
      secondaryLabel: 'Fe 550D Steel Rebar',
      secondaryValue: '62 MT · 4.5-Day Mivan Cycle',
      tertiaryLabel: 'Tower Cranes Active',
      tertiaryValue: '2 Potain 12T Luffing Cranes',
      regulatoryNote: 'BMC Night Pour Permit & BEST 11kV Substation Inspection',
    },
    image: ERP_ASSETS.worliCrestTower,
    heroImage: ERP_ASSETS.heroMumbaiSkyline,
    siteImage: ERP_ASSETS.towerCraneSite,
    isFlagship: true,
    sCurveMonthly: [
      { month: 'M1 Feb', plannedPct: 3, earnedPct: 3, plannedCostCr: 0.75, actualCostCr: 0.72 },
      { month: 'M2 Mar', plannedPct: 7, earnedPct: 6, plannedCostCr: 1.72, actualCostCr: 1.55 },
      { month: 'M3 Apr', plannedPct: 12, earnedPct: 11, plannedCostCr: 2.94, actualCostCr: 2.7 },
      { month: 'M4 May', plannedPct: 18, earnedPct: 17, plannedCostCr: 4.41, actualCostCr: 4.05 },
      { month: 'M5 Jun', plannedPct: 24, earnedPct: 22, plannedCostCr: 5.88, actualCostCr: 5.2 },
      { month: 'M6 Jul', plannedPct: 29, earnedPct: 26, plannedCostCr: 7.11, actualCostCr: 6.1 },
      { month: 'M7 Aug', plannedPct: 34, earnedPct: 31, plannedCostCr: 8.33, actualCostCr: 7.0 },
      { month: 'M8 Sep', plannedPct: 40, earnedPct: 37, plannedCostCr: 9.8, actualCostCr: 7.85 },
      { month: 'M9 Oct', plannedPct: 45, earnedPct: 42, plannedCostCr: 11.03, actualCostCr: 8.65 },
      { month: 'M10 Nov', plannedPct: 51, earnedPct: 42, plannedCostCr: 12.5, actualCostCr: 8.65 },
      { month: 'M11 Dec', plannedPct: 57, earnedPct: 42, plannedCostCr: 13.97, actualCostCr: 8.65 },
      { month: 'M12 Jan', plannedPct: 64, earnedPct: 42, plannedCostCr: 15.68, actualCostCr: 8.65 },
    ],
    costBreakdown: {
      civilStructure: 118000000,
      mepElevators: 52000000,
      facadeFinishes: 48000000,
      prelimsStatutories: 27000000,
    },
  },
  {
    id: 'PRJ-MUM-BANDRA-01',
    code: 'PRJ-BANDRA-01',
    name: 'Bandra Seafront Luxurious Residence',
    shortName: 'Bandra Seafront (78%)',
    location: 'Bandstand Waterfront Promenade, Bandra West, Mumbai, Maharashtra',
    city: 'Mumbai',
    consultant: 'Dar Al-Handasah / L&T Engineering',
    type: 'Ultra-Luxury Waterfront Skyscraper',
    configuration: '3B+G+48 · 49 Floors · 3 Basements',
    buaSqFt: 620000,
    buaSqM: 57599,
    baselineBudget: 840000000, // ₹84.00 Cr
    actualCost: 520000000, // ₹52.00 Cr
    certifiedWork: 655200000, // ₹65.52 Cr
    paidAmount: 589000000, // ₹58.90 Cr
    retentionAmount: 65520000, // ₹6.55 Cr
    progress: 78,
    startDate: '2025-01-15',
    targetDate: '2026-12-30',
    durationMonths: 24,
    currentMonth: 18,
    controlMode: 'PRIMAVERA',
    contractType: 'Indian Item-Rate & EPC',
    status: 'On Track',
    workforceCount: 486,
    cranesCount: 3,
    pendingApprovalsCount: 3,
    activeSiteFocus:
      'Floor 38 Unitized Double-Glazed Low-E Marine Curtain Wall Glazing (1,420 panels), 4 Otis SkyRise 6 m/s High-Speed Elevators, Chilled Water HVAC 16-Bar Hydrotesting, 486 Site Operatives, 3 Luffing Jib Cranes, MahaRERA Escrow Certification & Mumbai Fire Brigade BCC prep.',
    siteMetrics: {
      primaryLabel: 'Marine Curtain Wall (F38)',
      primaryValue: '1,420 Low-E Panels',
      secondaryLabel: 'Vertical Transport & HVAC',
      secondaryValue: '4 Otis 6 m/s Lifts · 16-Bar Test',
      tertiaryLabel: 'Cranes Deployed',
      tertiaryValue: '3 Luffing Jib Tower Cranes',
      regulatoryNote: 'MahaRERA Escrow Tranche & Mumbai Fire Brigade BCC Prep',
    },
    image: ERP_ASSETS.bandraSeafrontTower,
    heroImage: ERP_ASSETS.bandraSeafrontTower,
    siteImage: ERP_ASSETS.bandraCurtainwallSite,
    isFlagship: true,
    sCurveMonthly: [
      { month: 'M3', plannedPct: 12, earnedPct: 12, plannedCostCr: 10.08, actualCostCr: 8.9 },
      { month: 'M6', plannedPct: 26, earnedPct: 25, plannedCostCr: 21.84, actualCostCr: 18.4 },
      { month: 'M9', plannedPct: 41, earnedPct: 40, plannedCostCr: 34.44, actualCostCr: 28.6 },
      { month: 'M12', plannedPct: 55, earnedPct: 54, plannedCostCr: 46.2, actualCostCr: 37.9 },
      { month: 'M15', plannedPct: 68, earnedPct: 67, plannedCostCr: 57.12, actualCostCr: 45.2 },
      { month: 'M18', plannedPct: 79, earnedPct: 78, plannedCostCr: 66.36, actualCostCr: 52.0 },
      { month: 'M21', plannedPct: 90, earnedPct: 78, plannedCostCr: 75.6, actualCostCr: 52.0 },
      { month: 'M24', plannedPct: 100, earnedPct: 78, plannedCostCr: 84.0, actualCostCr: 52.0 },
    ],
    costBreakdown: {
      civilStructure: 336000000,
      mepElevators: 218000000,
      facadeFinishes: 204000000,
      prelimsStatutories: 82000000,
    },
  },
  {
    id: 'PRJ-DEL-DLF-02',
    code: 'PRJ-GGR-02',
    name: 'CyberHub Commercial Complex',
    shortName: 'CyberHub (65%)',
    location: 'DLF Cyber City Phase III, Gurugram, Haryana',
    city: 'Gurugram',
    consultant: 'AECOM India',
    type: 'Grade-A IT Commercial Tower',
    configuration: '4B+G+26 · LEED Platinum',
    buaSqFt: 480000,
    buaSqM: 44593,
    baselineBudget: 625000000, // ₹62.50 Cr
    actualCost: 390000000,
    certifiedWork: 406250000,
    paidAmount: 365000000,
    retentionAmount: 40625000,
    progress: 65,
    startDate: '2025-04-01',
    targetDate: '2027-03-31',
    durationMonths: 24,
    currentMonth: 14,
    controlMode: 'PRIMAVERA',
    contractType: 'Design-Build Commercial Turnkey',
    status: 'On Track',
    workforceCount: 340,
    cranesCount: 2,
    pendingApprovalsCount: 2,
    activeSiteFocus: 'Double-Skin Structural Steel Atrium & DG Synchronization (4 x 2000 kVA).',
    siteMetrics: {
      primaryLabel: 'Structural Steel Atrium',
      primaryValue: '1,840 MT Erected',
      secondaryLabel: 'Chiller Plant Room',
      secondaryValue: '3,200 TR York Centrifugal',
      tertiaryLabel: 'Cranes Active',
      tertiaryValue: '2 Hammerhead Cranes',
      regulatoryNote: 'DTCP Haryana Fire & Airport Height NOC Compliance',
    },
    image: ERP_ASSETS.cyberhubGurugramTower,
    heroImage: ERP_ASSETS.cyberhubGurugramTower,
    siteImage: ERP_ASSETS.towerCraneSite,
    isFlagship: false,
    sCurveMonthly: [
      { month: 'M4', plannedPct: 18, earnedPct: 17, plannedCostCr: 11.25, actualCostCr: 10.2 },
      { month: 'M8', plannedPct: 38, earnedPct: 37, plannedCostCr: 23.75, actualCostCr: 22.1 },
      { month: 'M12', plannedPct: 58, earnedPct: 56, plannedCostCr: 36.25, actualCostCr: 33.4 },
      { month: 'M14', plannedPct: 66, earnedPct: 65, plannedCostCr: 41.25, actualCostCr: 39.0 },
    ],
    costBreakdown: {
      civilStructure: 250000000,
      mepElevators: 185000000,
      facadeFinishes: 135000000,
      prelimsStatutories: 55000000,
    },
  },
  {
    id: 'PRJ-BLR-WHT-03',
    code: 'PRJ-BLR-03',
    name: 'Whitefield Lakeview Residences',
    shortName: 'Whitefield (82%)',
    location: 'ITPL Main Road, Whitefield, Bengaluru, Karnataka',
    city: 'Bengaluru',
    consultant: 'RSP Design Consultants India',
    type: 'Twin Residential Club Towers',
    configuration: '2B+G+18 · Twin Towers',
    buaSqFt: 290000,
    buaSqM: 26942,
    baselineBudget: 340000000, // ₹34.00 Cr
    actualCost: 265000000,
    certifiedWork: 278800000,
    paidAmount: 258000000,
    retentionAmount: 27880000,
    progress: 82,
    startDate: '2024-11-01',
    targetDate: '2026-10-31',
    durationMonths: 24,
    currentMonth: 19,
    controlMode: 'BENCHMARK',
    contractType: 'Item Rate Civil + Interior',
    status: 'On Track',
    workforceCount: 215,
    cranesCount: 1,
    pendingApprovalsCount: 1,
    activeSiteFocus: 'Clubhouse STP Commissioning & Tower B Teakwood Door/Italian Marble Handover Snagging.',
    siteMetrics: {
      primaryLabel: 'Marble & Joinery',
      primaryValue: '92% Flats Completed',
      secondaryLabel: 'BESCOM & STP',
      secondaryValue: '450 KLD MBBR Commissioning',
      tertiaryLabel: 'Hoist / Crane',
      tertiaryValue: '2 Alimak Passenger Hoists',
      regulatoryNote: 'BBMP Occupancy Certificate & K-RERA Quarterly Update',
    },
    image: ERP_ASSETS.whitefieldLakeviewBengaluru,
    heroImage: ERP_ASSETS.whitefieldLakeviewBengaluru,
    siteImage: ERP_ASSETS.whitefieldLakeviewBengaluru,
    isFlagship: false,
    sCurveMonthly: [
      { month: 'M6', plannedPct: 28, earnedPct: 29, plannedCostCr: 9.52, actualCostCr: 9.2 },
      { month: 'M12', plannedPct: 56, earnedPct: 58, plannedCostCr: 19.04, actualCostCr: 18.1 },
      { month: 'M19', plannedPct: 80, earnedPct: 82, plannedCostCr: 27.2, actualCostCr: 26.5 },
    ],
    costBreakdown: {
      civilStructure: 155000000,
      mepElevators: 74000000,
      facadeFinishes: 78000000,
      prelimsStatutories: 33000000,
    },
  },
  {
    id: 'PRJ-PUN-HIN-04',
    code: 'PRJ-PUN-04',
    name: 'Hinjewadi Commercial & Medical Hub',
    shortName: 'Hinjewadi (40%)',
    location: 'Phase II Infotech Park, Hinjewadi, Pune, Maharashtra',
    city: 'Pune',
    consultant: 'Stantec Consulting India',
    type: 'Mixed-Use Healthcare & Retail Hub',
    configuration: '2B+G+14 · Medical & Retail',
    buaSqFt: 195000,
    buaSqM: 18116,
    baselineBudget: 142000000, // ₹14.20 Cr
    actualCost: 59500000,
    certifiedWork: 56800000,
    paidAmount: 48200000,
    retentionAmount: 5680000,
    progress: 40,
    startDate: '2026-01-10',
    targetDate: '2027-12-20',
    durationMonths: 24,
    currentMonth: 9,
    controlMode: 'BENCHMARK',
    contractType: 'Lump Sum Design & Build',
    status: 'At Risk',
    workforceCount: 158,
    cranesCount: 1,
    pendingApprovalsCount: 3,
    activeSiteFocus: 'Medical Gas Copper Piping Riser & Level 6 Post-Tensioned Transfer Slab.',
    siteMetrics: {
      primaryLabel: 'PT Transfer Slab',
      primaryValue: '310 m³ M45 Concrete',
      secondaryLabel: 'Post-Tension Strands',
      secondaryValue: '18.5 MT Low-Relaxation',
      tertiaryLabel: 'Crane Deployed',
      tertiaryValue: '1 Liebherr 10T Crane',
      regulatoryNote: 'PMRDA Revised Plan Approval & MPCB Consent',
    },
    image: ERP_ASSETS.hinjewadiMedicalPune,
    heroImage: ERP_ASSETS.hinjewadiMedicalPune,
    siteImage: ERP_ASSETS.towerCraneSite,
    isFlagship: false,
    sCurveMonthly: [
      { month: 'M3', plannedPct: 14, earnedPct: 12, plannedCostCr: 1.98, actualCostCr: 1.9 },
      { month: 'M6', plannedPct: 29, earnedPct: 25, plannedCostCr: 4.12, actualCostCr: 3.95 },
      { month: 'M9', plannedPct: 45, earnedPct: 40, plannedCostCr: 6.39, actualCostCr: 5.95 },
    ],
    costBreakdown: {
      civilStructure: 69000000,
      mepElevators: 39000000,
      facadeFinishes: 21000000,
      prelimsStatutories: 13000000,
    },
  },
  {
    id: 'PRJ-TAL-HUB',
    code: 'YARD-MH-05',
    name: 'Taloja Central Logistics, Formwork & Batching Hub',
    shortName: 'Taloja Yard (91%)',
    location: 'Plot G-42, Taloja MIDC Industrial Area, Navi Mumbai',
    city: 'Navi Mumbai',
    consultant: 'In-House Plant & Logistics Cell',
    type: 'Central Fabrication Yard, RMC & Camp',
    configuration: '4.5 Acres · 60 m³/hr Batching + 450-Bed Camp',
    buaSqFt: 110000,
    buaSqM: 10219,
    baselineBudget: 85000000, // ₹8.50 Cr
    actualCost: 76200000,
    certifiedWork: 77350000,
    paidAmount: 76200000,
    retentionAmount: 0,
    progress: 91,
    startDate: '2025-02-01',
    targetDate: '2026-12-01',
    durationMonths: 22,
    currentMonth: 20,
    controlMode: 'BENCHMARK',
    contractType: 'Internal Capex Asset Build',
    status: 'On Track',
    workforceCount: 94,
    cranesCount: 1,
    pendingApprovalsCount: 1,
    activeSiteFocus: 'Mivan Aluminium Formwork Refurbishment Yard & Automated Rebar Cut-and-Bend Line.',
    siteMetrics: {
      primaryLabel: 'Mivan Formwork Stock',
      primaryValue: '14,200 sq.m Ready Panels',
      secondaryLabel: 'Rebar Cut & Bend',
      secondaryValue: '45 MT / Day Capacity',
      tertiaryLabel: 'Gantry Crane',
      tertiaryValue: '1 x 15T EOT Yard Gantry',
      regulatoryNote: 'MIDC Factory License & BOCW Labour Colony Renewal',
    },
    image: ERP_ASSETS.talojaLogisticsYard,
    heroImage: ERP_ASSETS.talojaLogisticsYard,
    siteImage: ERP_ASSETS.talojaLogisticsYard,
    isFlagship: false,
    sCurveMonthly: [
      { month: 'M10', plannedPct: 50, earnedPct: 51, plannedCostCr: 4.25, actualCostCr: 4.18 },
      { month: 'M20', plannedPct: 90, earnedPct: 91, plannedCostCr: 7.65, actualCostCr: 7.62 },
    ],
    costBreakdown: {
      civilStructure: 38000000,
      mepElevators: 16000000,
      facadeFinishes: 12000000,
      prelimsStatutories: 19000000,
    },
  },
];

export const INITIAL_PLANNING_COEFFICIENTS: PlanningCoefficients = DEFAULT_INDIAN_COEFFICIENTS;

export const INITIAL_WBS_PHASES: WBSPhase[] = [
  // Worli Crest (PRJ-MUM-WORLI-200, 24 months, currentMonth: 9, progress 42%)
  { id: 'WBS-W1', projectId: 'PRJ-MUM-WORLI-200', wbsCode: '1.0', name: 'Mobilisation & BMC IOD / CC NOC', startMonth: 1, durationMonths: 2, progress: 100, weightPct: 5, isCritical: true, predecessorIds: [], owner: 'Col. Vikram Rathore', status: 'Completed' },
  { id: 'WBS-W2', projectId: 'PRJ-MUM-WORLI-200', wbsCode: '2.0', name: 'Diaphragm Wall, Shoring & Deep Excavation', startMonth: 2, durationMonths: 3, progress: 100, weightPct: 10, isCritical: true, predecessorIds: ['WBS-W1'], owner: 'Sandeep Kulkarni', status: 'Completed' },
  { id: 'WBS-W3', projectId: 'PRJ-MUM-WORLI-200', wbsCode: '3.0', name: 'Bored Cast-in-Situ Piling & M60 Raft', startMonth: 4, durationMonths: 2.5, progress: 100, weightPct: 12, isCritical: true, predecessorIds: ['WBS-W2'], owner: 'Sandeep Kulkarni', status: 'Completed' },
  { id: 'WBS-W4', projectId: 'PRJ-MUM-WORLI-200', wbsCode: '4.0', name: 'Basement & Podium RCC Structure', startMonth: 6, durationMonths: 2.5, progress: 100, weightPct: 11, isCritical: true, predecessorIds: ['WBS-W3'], owner: 'Anil Deshpande', status: 'Completed' },
  { id: 'WBS-W5', projectId: 'PRJ-MUM-WORLI-200', wbsCode: '5.0', name: 'Superstructure RCC (Mivan L1–L20)', startMonth: 8, durationMonths: 7, progress: 54, weightPct: 24, isCritical: true, predecessorIds: ['WBS-W4'], owner: 'Anil Deshpande', status: 'In Progress' },
  { id: 'WBS-W6', projectId: 'PRJ-MUM-WORLI-200', wbsCode: '6.0', name: 'Facade Glazing & External Cladding', startMonth: 12, durationMonths: 5, progress: 10, weightPct: 12, isCritical: false, predecessorIds: ['WBS-W5'], owner: 'Meenakshi Iyer', status: 'In Progress' },
  { id: 'WBS-W7', projectId: 'PRJ-MUM-WORLI-200', wbsCode: '7.0', name: 'MEP Risers, HVAC & Otis Elevators', startMonth: 13, durationMonths: 6, progress: 5, weightPct: 10, isCritical: true, predecessorIds: ['WBS-W5'], owner: 'Raghavendra Rao', status: 'Planned' },
  { id: 'WBS-W8', projectId: 'PRJ-MUM-WORLI-200', wbsCode: '8.0', name: 'Internal Italian Marble & Joinery Finishes', startMonth: 16, durationMonths: 5, progress: 0, weightPct: 8, isCritical: false, predecessorIds: ['WBS-W6'], owner: 'Meenakshi Iyer', status: 'Planned' },
  { id: 'WBS-W9', projectId: 'PRJ-MUM-WORLI-200', wbsCode: '9.0', name: 'BEST Substation & Utility Energisation', startMonth: 19, durationMonths: 3, progress: 0, weightPct: 4, isCritical: true, predecessorIds: ['WBS-W7'], owner: 'Raghavendra Rao', status: 'Planned' },
  { id: 'WBS-W10', projectId: 'PRJ-MUM-WORLI-200', wbsCode: '10.0', name: 'Mumbai Fire NOC & MCGM OC Handover', startMonth: 21, durationMonths: 3, progress: 0, weightPct: 4, isCritical: true, predecessorIds: ['WBS-W8', 'WBS-W9'], owner: 'Rajesh Sharma', status: 'Planned' },

  // Bandra Seafront (PRJ-MUM-BANDRA-01, 24 months, currentMonth: 18, progress 78%)
  { id: 'WBS-B1', projectId: 'PRJ-MUM-BANDRA-01', wbsCode: '1.0', name: 'Mobilisation & Coastal Regulation / BMC NOC', startMonth: 1, durationMonths: 2, progress: 100, weightPct: 4, isCritical: true, predecessorIds: [], owner: 'Col. Vikram Rathore', status: 'Completed' },
  { id: 'WBS-B2', projectId: 'PRJ-MUM-BANDRA-01', wbsCode: '2.0', name: '3-Basement Secant Piling & Rock Anchors', startMonth: 2, durationMonths: 3, progress: 100, weightPct: 10, isCritical: true, predecessorIds: ['WBS-B1'], owner: 'Sandeep Kulkarni', status: 'Completed' },
  { id: 'WBS-B3', projectId: 'PRJ-MUM-BANDRA-01', wbsCode: '3.0', name: 'M60 Raft Foundation (3,200 m³)', startMonth: 4, durationMonths: 2, progress: 100, weightPct: 10, isCritical: true, predecessorIds: ['WBS-B2'], owner: 'Sandeep Kulkarni', status: 'Completed' },
  { id: 'WBS-B4', projectId: 'PRJ-MUM-BANDRA-01', wbsCode: '4.0', name: '3B + Transfer Girder Podium', startMonth: 6, durationMonths: 3, progress: 100, weightPct: 12, isCritical: true, predecessorIds: ['WBS-B3'], owner: 'Anil Deshpande', status: 'Completed' },
  { id: 'WBS-B5', projectId: 'PRJ-MUM-BANDRA-01', wbsCode: '5.0', name: 'Superstructure Core & 48-Floor RCC', startMonth: 8, durationMonths: 9, progress: 100, weightPct: 24, isCritical: true, predecessorIds: ['WBS-B4'], owner: 'Anil Deshpande', status: 'Completed' },
  { id: 'WBS-B6', projectId: 'PRJ-MUM-BANDRA-01', wbsCode: '6.0', name: 'Unitized Marine Curtain Wall (F1–F48)', startMonth: 13, durationMonths: 7, progress: 78, weightPct: 14, isCritical: true, predecessorIds: ['WBS-B5'], owner: 'Meenakshi Iyer', status: 'In Progress' },
  { id: 'WBS-B7', projectId: 'PRJ-MUM-BANDRA-01', wbsCode: '7.0', name: 'Otis SkyRise 6 m/s Lifts & Chilled Water HVAC', startMonth: 14, durationMonths: 6, progress: 72, weightPct: 11, isCritical: true, predecessorIds: ['WBS-B5'], owner: 'Raghavendra Rao', status: 'In Progress' },
  { id: 'WBS-B8', projectId: 'PRJ-MUM-BANDRA-01', wbsCode: '8.0', name: 'Penthouse Marble & Smart Home Fitout', startMonth: 17, durationMonths: 5, progress: 44, weightPct: 8, isCritical: false, predecessorIds: ['WBS-B6'], owner: 'Meenakshi Iyer', status: 'In Progress' },
  { id: 'WBS-B9', projectId: 'PRJ-MUM-BANDRA-01', wbsCode: '9.0', name: '33kV Adani/BEST Substation & Hydrotesting', startMonth: 19, durationMonths: 3, progress: 15, weightPct: 4, isCritical: true, predecessorIds: ['WBS-B7'], owner: 'Raghavendra Rao', status: 'At Risk' },
  { id: 'WBS-B10', projectId: 'PRJ-MUM-BANDRA-01', wbsCode: '10.0', name: 'Mumbai Fire Brigade BCC & MCGM OC', startMonth: 21, durationMonths: 3, progress: 0, weightPct: 3, isCritical: true, predecessorIds: ['WBS-B8', 'WBS-B9'], owner: 'Rajesh Sharma', status: 'Planned' },
];

export const INITIAL_MILESTONES: MilestoneGate[] = [
  // Worli Crest
  { id: 'MS-W1', projectId: 'PRJ-MUM-WORLI-200', code: 'G1', title: 'BMC Plinth CC & Raft Pour', baselineMonth: 5, forecastMonth: 5, status: 'Completed', phaseId: 'WBS-W3' },
  { id: 'MS-W2', projectId: 'PRJ-MUM-WORLI-200', code: 'G2', title: 'Level 10 RCC & Mivan Cycle Lock', baselineMonth: 8, forecastMonth: 8.5, status: 'Completed', phaseId: 'WBS-W5' },
  { id: 'MS-W3', projectId: 'PRJ-MUM-WORLI-200', code: 'G3', title: 'Level 15 RCC & Glazing Mockup', baselineMonth: 12, forecastMonth: 12.5, status: 'On-Track', phaseId: 'WBS-W5' },
  { id: 'MS-W4', projectId: 'PRJ-MUM-WORLI-200', code: 'G4', title: 'Top-Out Slab (Level 20)', baselineMonth: 15, forecastMonth: 15.8, status: 'At-Risk', contractPenaltyNote: 'Monsoon wind stoppage allowance check', phaseId: 'WBS-W5' },
  { id: 'MS-W5', projectId: 'PRJ-MUM-WORLI-200', code: 'G5', title: 'BEST 11kV Energisation', baselineMonth: 21, forecastMonth: 21.5, status: 'On-Track', phaseId: 'WBS-W9' },
  { id: 'MS-W6', projectId: 'PRJ-MUM-WORLI-200', code: 'G6', title: 'MCGM Occupation Certificate (OC)', baselineMonth: 24, forecastMonth: 24, status: 'On-Track', phaseId: 'WBS-W10' },

  // Bandra Seafront
  { id: 'MS-B1', projectId: 'PRJ-MUM-BANDRA-01', code: 'G1', title: 'M60 Raft & 3B Completion', baselineMonth: 6, forecastMonth: 6, status: 'Completed', phaseId: 'WBS-B3' },
  { id: 'MS-B2', projectId: 'PRJ-MUM-BANDRA-01', code: 'G2', title: '48th Floor Structural Top-Out', baselineMonth: 16, forecastMonth: 16.5, status: 'Completed', phaseId: 'WBS-B5' },
  { id: 'MS-B3', projectId: 'PRJ-MUM-BANDRA-01', code: 'G3', title: 'Curtain Wall Weather-Tight (F38)', baselineMonth: 18, forecastMonth: 18.5, status: 'On-Track', phaseId: 'WBS-B6' },
  { id: 'MS-B4', projectId: 'PRJ-MUM-BANDRA-01', code: 'G4', title: 'Otis SkyRise Lift Safety Cert', baselineMonth: 20, forecastMonth: 20.8, status: 'At-Risk', contractPenaltyNote: 'PWD Lift Inspector date pending', phaseId: 'WBS-B7' },
  { id: 'MS-B5', projectId: 'PRJ-MUM-BANDRA-01', code: 'G5', title: 'Mumbai Fire Brigade BCC', baselineMonth: 22, forecastMonth: 22.5, status: 'Delayed', contractPenaltyNote: '16-bar hydrotest witness schedule', phaseId: 'WBS-B10' },
  { id: 'MS-B6', projectId: 'PRJ-MUM-BANDRA-01', code: 'G6', title: 'MahaRERA Final OC Handover', baselineMonth: 24, forecastMonth: 24, status: 'On-Track', phaseId: 'WBS-B10' },
];

export const INITIAL_TASKS: TaskItem[] = [
  { id: 'TSK-W1', projectId: 'PRJ-MUM-WORLI-200', title: 'Approve BMC Night Pour Traffic & Noise Permit (Level 12 M50 Slab)', category: 'Statutory', dueDate: '2026-11-20', priority: 'High', assignee: 'Anil Deshpande', status: 'Pending' },
  { id: 'TSK-W2', projectId: 'PRJ-MUM-WORLI-200', title: 'Release 28-Day Cube Test Result for M50 Batch #204 (IS 516)', category: 'QA/QC', dueDate: '2026-11-21', priority: 'High', assignee: 'Dr. Kavita Joshi', status: 'Pending' },
  { id: 'TSK-W3', projectId: 'PRJ-MUM-WORLI-200', title: 'Sign RA Bill #04 IPC Certification (₹2.45 Cr + 18% GST)', category: 'Commercial', dueDate: '2026-11-22', priority: 'Medium', assignee: 'Suresh Menon', status: 'In Review' },
  { id: 'TSK-W4', projectId: 'PRJ-MUM-WORLI-200', title: 'BEST 11kV Substation Transformer Plinth Inspection', category: 'Site Ops', dueDate: '2026-11-24', priority: 'Medium', assignee: 'Raghavendra Rao', status: 'Pending' },

  { id: 'TSK-B1', projectId: 'PRJ-MUM-BANDRA-01', title: 'Submit MahaRERA Q4 Form-1/2/3 Escrow Certification (₹65.52 Cr)', category: 'Statutory', dueDate: '2026-11-19', priority: 'High', assignee: 'CA Neha Chawla', status: 'Pending' },
  { id: 'TSK-B2', projectId: 'PRJ-MUM-BANDRA-01', title: 'Schedule Mumbai Fire Brigade BCC Pre-Inspection & 16-Bar Witness', category: 'Statutory', dueDate: '2026-11-21', priority: 'High', assignee: 'Col. Vikram Rathore', status: 'In Review' },
  { id: 'TSK-B3', projectId: 'PRJ-MUM-BANDRA-01', title: 'Clear Floor 38 Schüco Marine Glass Wind-Load Anchor Checklist', category: 'QA/QC', dueDate: '2026-11-22', priority: 'High', assignee: 'Meenakshi Iyer', status: 'Pending' },
  { id: 'TSK-B4', projectId: 'PRJ-MUM-BANDRA-01', title: 'Authorize Otis SkyRise Car-2 & Car-3 Shaft Commissioning Payment', category: 'Commercial', dueDate: '2026-11-25', priority: 'Medium', assignee: 'Suresh Menon', status: 'Pending' },
];

export const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  { id: 'NOT-1', projectId: 'PRJ-MUM-WORLI-200', title: 'GRN Lab Result Hold', message: 'GRN-WOR-089 (450 m³ M50 RMC Batch) awaiting 28-day IS 516 cube strength sign-off.', category: 'Lab Result', severity: 'warning', timestamp: '18 mins ago', read: false },
  { id: 'NOT-2', projectId: 'PRJ-MUM-WORLI-200', title: 'BOCW Cess & Camp Audit Due', message: 'Taloja Labour Colony Block A monthly sanitation & medical audit due in 48 hours.', category: 'BOCW', severity: 'info', timestamp: '2 hours ago', read: false },
  { id: 'NOT-3', projectId: 'PRJ-MUM-BANDRA-01', title: 'MahaRERA 70% Escrow Threshold', message: 'RERA Escrow Form-3 Chartered Accountant certificate required before releasing ₹4.80 Cr tranche.', category: 'MahaRERA', severity: 'critical', timestamp: '35 mins ago', read: false },
  { id: 'NOT-4', projectId: 'PRJ-MUM-BANDRA-01', title: 'Cradle Wind Speed Advisory', message: 'Coastal gust 42 km/h recorded at Bandra Bandstand — Floor 38 glazing PTW paused.', category: 'Compliance', severity: 'warning', timestamp: '1 hour ago', read: false },
];

export const INITIAL_BOQ_ITEMS: BOQItem[] = [
  { id: 'BOQ-W1', projectId: 'PRJ-MUM-WORLI-200', boqCode: 'CIV-101', isCode: 'IS 1200 Pt-1', discipline: 'Civil & Structural', description: 'Deep Excavation in Hard Basalt Rock incl. Shoring & Dewatering', category: 'Earthwork', unit: 'm³', boqQty: 14500, executedQty: 14500, rate: 1650, actualRate: 1650, drawingRef: 'STR-01' },
  { id: 'BOQ-W2', projectId: 'PRJ-MUM-WORLI-200', boqCode: 'CIV-204', isCode: 'IS 456:2000', discipline: 'Civil & Structural', description: 'M50 / M60 Sulphate Resistant RMC Concrete Pump Pour (Raft & Columns)', category: 'Concrete Works', unit: 'm³', boqQty: 11200, executedQty: 5400, rate: 8450, actualRate: 8620, drawingRef: 'STR-05' },
  { id: 'BOQ-W3', projectId: 'PRJ-MUM-WORLI-200', boqCode: 'CIV-209', isCode: 'IS 1786', discipline: 'Civil & Structural', description: 'Fe 550D CRS TMT Steel Reinforcement Cut, Bend & Tie', category: 'Steel Structure', unit: 'MT', boqQty: 1650, executedQty: 790, rate: 74500, actualRate: 73800, drawingRef: 'STR-06' },
  { id: 'BOQ-W4', projectId: 'PRJ-MUM-WORLI-200', boqCode: 'CIV-302', isCode: 'IS 14687', discipline: 'Civil & Structural', description: 'Mivan Aluminium System Formwork (4.5-Day Typical Floor Cycle)', category: 'Concrete Works', unit: 'sq.m', boqQty: 54000, executedQty: 24800, rate: 620, actualRate: 620, drawingRef: 'STR-07' },
  { id: 'BOQ-W5', projectId: 'PRJ-MUM-WORLI-200', boqCode: 'MAS-401', isCode: 'IS 2185', discipline: 'Architectural Finishes', description: '200mm Autoclaved Aerated Concrete (AAC) Block Masonry w/ Polymer Mortar', category: 'Masonry', unit: 'sq.m', boqQty: 18500, executedQty: 4100, rate: 1380, actualRate: 1380, drawingRef: 'ARC-02' },
  { id: 'BOQ-W6', projectId: 'PRJ-MUM-WORLI-200', boqCode: 'FIN-601', isCode: 'IS 1130', discipline: 'Architectural Finishes', description: 'Italian Statuario Marble Flooring w/ Epoxy Grout & Mirror Polish', category: 'Finishes', unit: 'sq.m', boqQty: 14200, executedQty: 0, rate: 6850, actualRate: 6850, drawingRef: 'ARC-05' },

  { id: 'BOQ-B1', projectId: 'PRJ-MUM-BANDRA-01', boqCode: 'CIV-210', isCode: 'IS 456:2000', discipline: 'Civil & Structural', description: 'M60 High-Performance Marine Grade Concrete (Core & Columns)', category: 'Concrete Works', unit: 'm³', boqQty: 28400, executedQty: 28400, rate: 9200, actualRate: 9150, drawingRef: 'STR-05' },
  { id: 'BOQ-B2', projectId: 'PRJ-MUM-BANDRA-01', boqCode: 'FAC-501', isCode: 'ASTM E330', discipline: 'Architectural Finishes', description: 'Unitized Double-Glazed Low-E Marine Curtain Wall Glazing (Schüco)', category: 'Openings', unit: 'sq.m', boqQty: 26800, executedQty: 20900, rate: 14200, actualRate: 14350, drawingRef: 'ARC-04' },
  { id: 'BOQ-B3', projectId: 'PRJ-MUM-BANDRA-01', boqCode: 'MEP-701', isCode: 'NBC 2016 Pt-4', discipline: 'MEP Services', description: 'Chilled Water HVAC Piping 16-Bar Rated + AHUs & Automation', category: 'MEP', unit: 'TR', boqQty: 1450, executedQty: 1080, rate: 82000, actualRate: 81500, drawingRef: 'MEP-12' },
  { id: 'BOQ-B4', projectId: 'PRJ-MUM-BANDRA-01', boqCode: 'MEP-708', isCode: 'IS 14665', discipline: 'MEP Services', description: 'Otis SkyRise 6 m/s High-Speed Gearless Passenger Elevators (4 Cars)', category: 'Vertical Transport', unit: 'Nos', boqQty: 4, executedQty: 3, rate: 18500000, actualRate: 18500000, drawingRef: 'MEP-15' },
  { id: 'BOQ-B5', projectId: 'PRJ-MUM-BANDRA-01', boqCode: 'FIR-802', isCode: 'NBC 2016', discipline: 'MEP Services', description: 'Automated Sprinkler, Wet Riser & Pressurization System', category: 'MEP', unit: 'Floor', boqQty: 52, executedQty: 46, rate: 640000, actualRate: 640000, drawingRef: 'MEP-08' },
];

export const INITIAL_TENDERS: TenderBid[] = [
  { id: 'TND-1', projectId: 'PRJ-MUM-WORLI-200', tenderNo: 'TND-2026-MUM-01', packageTitle: 'Worli Crest Tower Superstructure & MEP Package', issuingAuthority: "SAM'S Infrastructure Procurement Cell", estimatedValue: 245000000, emdAmount: 11200000, submissionDate: '2026-01-12', status: 'Awarded', winProbPct: 85, clientBudget: 260000000, commercialLead: 'Suresh Menon, Lead QS' },
  { id: 'TND-2', projectId: 'PRJ-MUM-BANDRA-01', tenderNo: 'TND-2026-BND-88', packageTitle: 'Bandra Waterfront Skyscraper Facade & SkyRise Fitout', issuingAuthority: "SAM'S Structural & Facade Division", estimatedValue: 840000000, emdAmount: 25000000, submissionDate: '2024-12-04', status: 'Awarded', winProbPct: 92, clientBudget: 875000000, commercialLead: 'Suresh Menon, Lead QS' },
  { id: 'TND-3', projectId: 'PRJ-MUM-WORLI-200', tenderNo: 'TND-2026-MUM-19', packageTitle: 'Worli Crest Podium Landscape & Infinity Pool Works', issuingAuthority: "SAM'S Landscape & Amenities Cell", estimatedValue: 38500000, emdAmount: 1500000, submissionDate: '2026-11-28', status: 'Under Evaluation', winProbPct: 68, clientBudget: 41000000, commercialLead: 'Anil Deshpande' },
];

export const INITIAL_PREBID_QUERIES: PreBidQuery[] = [
  { id: 'PBQ-W1', projectId: 'PRJ-MUM-WORLI-200', clauseRef: 'Standard DSR / IS 456 Cl. 15', query: 'Confirm whether third-party NABL 28-day concrete cube crushing & MCGM stormwater connection deposits are in contractor preliminaries.', response: 'Confirmed: NABL lab testing is within contractor preliminaries; BMC statutory deposits reimbursed at actuals.', status: 'Closed' },
  { id: 'PBQ-W2', projectId: 'PRJ-MUM-WORLI-200', clauseRef: 'GCC Cl. 13.8 Escalation', query: 'Clarify base RBI WPI index month for Fe 550D CRS rebar and OPC 53 cement price variation clause.', response: 'Base index locked at Jan 2026 RBI WPI; +/- 5% deadband applies.', status: 'Clarified' },
  { id: 'PBQ-B1', projectId: 'PRJ-MUM-BANDRA-01', clauseRef: 'Schüco ASTM E330 Marine', query: 'Confirm cyclic wind pressure design load (2.8 kPa vs 3.2 kPa) above Floor 35 for Bandstand coastal frontage.', response: '3.2 kPa test mockup mandatory per Dar Al-Handasah facade spec.', status: 'Closed' },
];

export const INITIAL_COMMERCIAL_BUDGETS: Record<string, CommercialBudgetConfig> = {
  'PRJ-MUM-WORLI-200': { contractVal: 245000000, marginPct: 14.5, contingency: 12000000, overhead: 8500000 },
  'PRJ-MUM-BANDRA-01': { contractVal: 840000000, marginPct: 16.0, contingency: 35000000, overhead: 22000000 },
  'PRJ-DEL-DLF-02': { contractVal: 625000000, marginPct: 15.0, contingency: 25000000, overhead: 18000000 },
  'PRJ-BLR-WHT-03': { contractVal: 340000000, marginPct: 13.5, contingency: 15000000, overhead: 9500000 },
  'PRJ-PUN-HIN-04': { contractVal: 142000000, marginPct: 12.0, contingency: 6500000, overhead: 4200000 },
  'PRJ-TAL-HUB': { contractVal: 85000000, marginPct: 10.0, contingency: 3500000, overhead: 2400000 },
};

export const INITIAL_CONTRACT_TERMS: Record<string, ContractCommercialTerms> = {
  'PRJ-MUM-WORLI-200': { startDate: '2026-02-01', retentionPct: 10, advanceRec: 24500000, dlpMonths: 12, gstPct: 18, tdsPct: 2, bocwCessPct: 1, mosCreditPct: 75 },
  'PRJ-MUM-BANDRA-01': { startDate: '2025-01-15', retentionPct: 10, advanceRec: 84000000, dlpMonths: 24, gstPct: 18, tdsPct: 2, bocwCessPct: 1, mosCreditPct: 75 },
  'PRJ-DEL-DLF-02': { startDate: '2025-04-01', retentionPct: 10, advanceRec: 62500000, dlpMonths: 12, gstPct: 18, tdsPct: 2, bocwCessPct: 1, mosCreditPct: 75 },
  'PRJ-BLR-WHT-03': { startDate: '2024-11-01', retentionPct: 10, advanceRec: 34000000, dlpMonths: 12, gstPct: 18, tdsPct: 2, bocwCessPct: 1, mosCreditPct: 75 },
  'PRJ-PUN-HIN-04': { startDate: '2026-01-10', retentionPct: 10, advanceRec: 14200000, dlpMonths: 12, gstPct: 18, tdsPct: 2, bocwCessPct: 1, mosCreditPct: 75 },
  'PRJ-TAL-HUB': { startDate: '2025-02-01', retentionPct: 5, advanceRec: 0, dlpMonths: 12, gstPct: 18, tdsPct: 2, bocwCessPct: 1, mosCreditPct: 75 },
};

export const INITIAL_QTO_CONFIGS: Record<string, QTOProjectConfig> = INITIAL_PROJECTS.reduce(
  (acc, proj) => {
    acc[proj.id] = buildDefaultQTOConfig(proj);
    return acc;
  },
  {} as Record<string, QTOProjectConfig>
);

export const INITIAL_VARIATION_ORDERS: VariationOrder[] = [
  { id: 'VO-W1', projectId: 'PRJ-MUM-WORLI-200', voNumber: 'VO-WOR-01', title: 'Upgradation of Podium Slab Steel from Fe 500 to Fe 550D CRS', reason: 'Coastal corrosion protection per TCE structural addendum', amount: 4850000, claimedAmount: 5200000, impactDays: 4, status: 'Approved' },
  { id: 'VO-W2', projectId: 'PRJ-MUM-WORLI-200', voNumber: 'VO-WOR-02', title: 'Additional Acoustic Laminated Glass in Sea-Facing Bedrooms', reason: 'Acoustic luxury specification upgrade', amount: 0, claimedAmount: 6200000, impactDays: 0, status: 'Submitted' },
  { id: 'VO-B1', projectId: 'PRJ-MUM-BANDRA-01', voNumber: 'VO-BND-04', title: '48th Floor Helipad-Grade Structural Steel Cantilever Canopy', reason: 'Executive Penthouse design revision', amount: 18400000, claimedAmount: 19800000, impactDays: 12, status: 'Approved' },
];

export const INITIAL_RA_BILLS: RABill[] = [
  { id: 'RA-W1', projectId: 'PRJ-MUM-WORLI-200', billNumber: 'RA-01', contractorName: 'Shapoorji & Associate Formwork Services', gstin: '27AAACS9912K1Z3', periodEnd: '2026-04-30', grossValue: 22000000, retentionPct: 10, mobAdvanceRecovery: 1100000, gstPct: 18, tdsPct: 2, utrNumber: 'UTR-HDFC-2604-8821', bankName: 'HDFC RERA Escrow A/c', approvalStep: 8, status: 'Certified & Paid' },
  { id: 'RA-W2', projectId: 'PRJ-MUM-WORLI-200', billNumber: 'RA-02', contractorName: 'Shapoorji & Associate Formwork Services', gstin: '27AAACS9912K1Z3', periodEnd: '2026-06-30', grossValue: 25500000, retentionPct: 10, mobAdvanceRecovery: 1250000, gstPct: 18, tdsPct: 2, utrNumber: 'UTR-HDFC-2606-9104', bankName: 'HDFC RERA Escrow A/c', approvalStep: 8, status: 'Certified & Paid' },
  { id: 'RA-W3', projectId: 'PRJ-MUM-WORLI-200', billNumber: 'RA-03', contractorName: 'Sterling MEP & Fire Engineers Pvt Ltd', gstin: '27AABCS4410R1Z7', periodEnd: '2026-08-31', grossValue: 26000000, retentionPct: 10, mobAdvanceRecovery: 1300000, gstPct: 18, tdsPct: 2, utrNumber: 'UTR-ICICI-2609-4412', bankName: 'ICICI Project A/c', approvalStep: 8, status: 'Certified & Paid' },
  { id: 'RA-W4', projectId: 'PRJ-MUM-WORLI-200', billNumber: 'RA-04', contractorName: 'Shapoorji & Associate Formwork Services', gstin: '27AAACS9912K1Z3', periodEnd: '2026-10-31', grossValue: 24500000, retentionPct: 10, mobAdvanceRecovery: 1200000, gstPct: 18, tdsPct: 2, utrNumber: 'UTR-PEND-2611-0041', bankName: 'HDFC RERA Escrow A/c', approvalStep: 6, status: 'Certified - Awaiting Payment' },

  { id: 'RA-B6', projectId: 'PRJ-MUM-BANDRA-01', billNumber: 'RA-BND-06', contractorName: 'Aluplex Facade Engineering India', gstin: '27AAACA5519P1Z1', periodEnd: '2026-06-30', grossValue: 185000000, retentionPct: 10, mobAdvanceRecovery: 9000000, gstPct: 18, tdsPct: 2, utrNumber: 'UTR-SBI-2607-7740', bankName: 'SBI Corporate Escrow', approvalStep: 8, status: 'Certified & Paid' },
  { id: 'RA-B7', projectId: 'PRJ-MUM-BANDRA-01', billNumber: 'RA-BND-07', contractorName: 'Aluplex Facade Engineering India', gstin: '27AAACA5519P1Z1', periodEnd: '2026-08-31', grossValue: 210000000, retentionPct: 10, mobAdvanceRecovery: 10500000, gstPct: 18, tdsPct: 2, utrNumber: 'UTR-SBI-2609-8192', bankName: 'SBI Corporate Escrow', approvalStep: 8, status: 'Certified & Paid' },
  { id: 'RA-B8', projectId: 'PRJ-MUM-BANDRA-01', billNumber: 'RA-BND-08', contractorName: 'Otis Elevator Company India', gstin: '27AAACO1052D1Z9', periodEnd: '2026-10-31', grossValue: 142000000, retentionPct: 10, mobAdvanceRecovery: 7100000, gstPct: 18, tdsPct: 2, utrNumber: 'UTR-PEND-2611-0118', bankName: 'SBI Corporate Escrow', approvalStep: 5, status: 'Certified - Awaiting Payment' },
];

export const INITIAL_MRS: MaterialRequisition[] = [
  { id: 'MR-W1', projectId: 'PRJ-MUM-WORLI-200', mrNumber: 'MR-WOR-114', mainCategory: 'Civil & Structural', subCategory: 'C-02 Concrete (IS 456:2000)', wbsCode: 'WBS-CONC-001', targetSite: 'Worli Crest Tower (Site 01)', createdDate: '2026-11-12', materialName: 'Ready-Mix Concrete M50 (Pumpable)', spec: 'IS 456 / 180mm Slump · Coastal SRC', qty: 450, unit: 'm³', requiredBy: '2026-11-20', requestedBy: 'Anil Deshpande', status: 'PO Issued' },
  { id: 'MR-W2', projectId: 'PRJ-MUM-WORLI-200', mrNumber: 'MR-WOR-115', mainCategory: 'Civil & Structural', subCategory: 'C-05 Reinforcement Steel (IS 1786)', wbsCode: 'WBS-STEL-002', targetSite: 'Worli Crest Tower (Site 01)', createdDate: '2026-11-14', materialName: 'Fe 550D CRS TMT Rebar 16mm / 20mm', spec: 'IS 1786 Tata Tiscon Cut & Bend', qty: 62, unit: 'MT', requiredBy: '2026-11-22', requestedBy: 'Anil Deshpande', status: 'Approved' },
  { id: 'MR-W3', projectId: 'PRJ-MUM-WORLI-200', mrNumber: 'MR-WOR-116', mainCategory: 'Aluminium Formwork (Mivan)', subCategory: 'Formwork Hardware', wbsCode: 'WBS-FORM-004', targetSite: 'Worli Crest Tower (Site 01)', createdDate: '2026-11-16', materialName: 'High-Tensile Wall Tie Rods & PVC Cones', spec: '15mm Alloy Steel · IS 14687', qty: 1800, unit: 'Pcs', requiredBy: '2026-11-25', requestedBy: 'Kiran Patil', status: 'Pending Approval' },
  { id: 'MR-W4', projectId: 'PRJ-MUM-WORLI-200', mrNumber: 'MR-WOR-117', mainCategory: 'Waterproofing Systems', subCategory: 'WP-01 Basement & Raft Tanking', wbsCode: 'WBS-WPRF-001', targetSite: 'Worli Crest Tower (Site 01)', createdDate: '2026-11-17', materialName: '4mm Torch-On APP Bituminous Membrane (IS 7193)', spec: 'Polyester reinforced raft tanking', qty: 1200, unit: 'sq.m', requiredBy: '2026-11-28', requestedBy: 'Anil Deshpande', status: 'Approved' },

  { id: 'MR-B1', projectId: 'PRJ-MUM-BANDRA-01', mrNumber: 'MR-BND-402', mainCategory: 'Doors, Windows & Glazing', subCategory: 'Facade & Glazing', wbsCode: 'WBS-FAC-008', targetSite: 'Bandra Seafront (Site 02)', createdDate: '2026-11-10', materialName: 'Unitized Double-Glazed Low-E Marine Glass', spec: 'Schüco 32mm Coastal Spec', qty: 240, unit: 'Panels', requiredBy: '2026-11-21', requestedBy: 'Meenakshi Iyer', status: 'PO Issued' },
  { id: 'MR-B2', projectId: 'PRJ-MUM-BANDRA-01', mrNumber: 'MR-BND-403', mainCategory: 'HVAC & Ventilation', subCategory: 'Chillers & VRV', wbsCode: 'WBS-MEP-012', targetSite: 'Bandra Seafront (Site 02)', createdDate: '2026-11-15', materialName: 'PICV Motorized Balancing Valves (HVAC)', spec: 'Honeywell 16-Bar PN25', qty: 84, unit: 'Nos', requiredBy: '2026-11-24', requestedBy: 'Raghavendra Rao', status: 'Approved' },
];

export const INITIAL_POS: PurchaseOrder[] = [
  {
    id: 'PO-W1',
    projectId: 'PRJ-MUM-WORLI-200',
    poNumber: 'PO-2026-WOR-312',
    vendorName: 'Ultratech Ready Mix Mumbai',
    gstin: '27AAACU1234F1Z5',
    materialSummary: '450 m³ M50 Pumpable RMC Concrete (IS 456)',
    baseAmount: 3690000,
    cgstPct: 9,
    sgstPct: 9,
    deliveryDate: '2026-11-20',
    poDate: '2026-11-12',
    qty: 450,
    unit: 'm³',
    unitRate: 8200,
    siteAllocations: [
      { siteName: 'Worli Crest Tower (Site 01)', orderedQty: 320, deliveredQty: 210, unit: 'm³' },
      { siteName: 'Podium & Ramp Pour', orderedQty: 130, deliveredQty: 95, unit: 'm³' },
      { siteName: 'Taloja MIDC Central Yard', orderedQty: 0, deliveredQty: 0, unit: 'm³' },
    ],
    status: 'Dispatched',
  },
  {
    id: 'PO-W2',
    projectId: 'PRJ-MUM-WORLI-200',
    poNumber: 'PO-2026-WOR-315',
    vendorName: 'Tata Steel Downstream Ltd',
    gstin: '27AAACT2727Q1ZW',
    materialSummary: '62 MT Fe 550D CRS TMT Rebar (Cut & Bent)',
    baseAmount: 4526000,
    cgstPct: 9,
    sgstPct: 9,
    deliveryDate: '2026-11-22',
    poDate: '2026-11-15',
    qty: 62,
    unit: 'MT',
    unitRate: 73000,
    siteAllocations: [
      { siteName: 'Worli Crest Tower (Site 01)', orderedQty: 48, deliveredQty: 48, unit: 'MT' },
      { siteName: 'Taloja MIDC Central Yard', orderedQty: 14, deliveredQty: 0, unit: 'MT' },
    ],
    status: 'Issued',
  },
  {
    id: 'PO-B1',
    projectId: 'PRJ-MUM-BANDRA-01',
    poNumber: 'PO-2026-BND-809',
    vendorName: 'Schüco India Pvt Ltd',
    gstin: '27AABCS8821M1Z2',
    materialSummary: '240 Unitized Low-E Marine Glazing Modules',
    baseAmount: 21400000,
    cgstPct: 9,
    sgstPct: 9,
    deliveryDate: '2026-11-21',
    poDate: '2026-11-04',
    qty: 240,
    unit: 'Panels',
    unitRate: 89167,
    siteAllocations: [
      { siteName: 'Bandra Seafront (Site 02)', orderedQty: 180, deliveredQty: 120, unit: 'Panels' },
      { siteName: 'Taloja Fabrication Staging Bay', orderedQty: 60, deliveredQty: 60, unit: 'Panels' },
    ],
    status: 'Partially Delivered',
  },
  {
    id: 'PO-B2',
    projectId: 'PRJ-MUM-BANDRA-01',
    poNumber: 'PO-2026-BND-811',
    vendorName: 'Otis Elevator Company India',
    gstin: '27AAACO1052D1Z9',
    materialSummary: 'SkyRise 6 m/s Traction Controllers & Cabins',
    baseAmount: 34500000,
    cgstPct: 9,
    sgstPct: 9,
    deliveryDate: '2026-11-26',
    poDate: '2026-11-08',
    qty: 4,
    unit: 'Cars',
    unitRate: 8625000,
    siteAllocations: [
      { siteName: 'Bandra Seafront Core Shaft', orderedQty: 4, deliveredQty: 3, unit: 'Cars' },
    ],
    status: 'Dispatched',
  },
];

export const INITIAL_GRNS: GRNRecord[] = [
  { id: 'GRN-W1', projectId: 'PRJ-MUM-WORLI-200', grnNumber: 'GRN-WOR-089', lotCode: 'LOT-RMC-IND-904', poNumber: 'PO-2026-WOR-312', supplierName: 'Ultratech Ready Mix Mumbai', siteLocation: 'Worli Crest Site Store', material: 'M50 RMC Concrete Batch #204', qtyReceived: 210, unit: 'm³', shortageNote: '0 m³', testStandard: 'IS 516 Cube Test (NABL)', labResult: '7-Day: 41.2 MPa (Target 36.5) · 28-Day NABL Cube Crush Pending', status: 'Result - Awaiting 7/28d Lab', receivedDate: '2026-11-16' },
  { id: 'GRN-W2', projectId: 'PRJ-MUM-WORLI-200', grnNumber: 'GRN-WOR-088', lotCode: 'LOT-STEL-IND-881', poNumber: 'PO-2026-WOR-301', supplierName: 'Tata Steel Downstream Ltd', siteLocation: 'Worli Crest Site Store', material: 'Tata Tiscon Fe 550D 25mm Lot #88', qtyReceived: 48, unit: 'MT', shortageNote: '0 MT', testStandard: 'IS 1608 Tensile', labResult: 'YS 578 MPa / Elongation 16.4% (NABL Pass)', status: 'Released to Stock', receivedDate: '2026-11-12' },
  { id: 'GRN-W3', projectId: 'PRJ-MUM-WORLI-200', grnNumber: 'GRN-WOR-085', lotCode: 'LOT-BLK-IND-412', poNumber: 'PO-2026-WOR-294', supplierName: 'Ultratech Xtralite AAC', siteLocation: 'Taloja MIDC Central Yard', material: '200mm AAC Masonry Blocks', qtyReceived: 8000, unit: 'Pcs', shortageNote: '120 Broken (Debit Note Issued)', testStandard: 'IS 2185 Compression', labResult: '4.1 N/mm² Pass · Debit note issued for transit breakage', status: 'Released to Stock', receivedDate: '2026-11-09' },
  { id: 'GRN-B1', projectId: 'PRJ-MUM-BANDRA-01', grnNumber: 'GRN-BND-512', lotCode: 'LOT-GLZ-IND-114', poNumber: 'PO-2026-BND-809', supplierName: 'Schüco India Pvt Ltd', siteLocation: 'Bandra Seafront Staging Bay', material: 'Low-E Marine Curtain Wall Lot #14', qtyReceived: 180, unit: 'Panels', shortageNote: '0 Panels', testStandard: 'ASTM E1105 Water', labResult: 'Zero leakage at 480 Pa static pressure · Final QA Signoff Pending', status: 'Result - Awaiting 7/28d Lab', receivedDate: '2026-11-17' },
];

export const INITIAL_YARD_STOCK: YardStockItem[] = [
  { id: 'STK-REBAR', itemCode: 'MAT-STEL-550D', itemName: 'Fe 550D CRS TMT Rebar (16mm / 20mm)', spec: 'IS 1786 Standard High-Yield Ductile Steel', category: 'Civil & Structural', unit: 'MT', centralYardQty: 145, siteAQty: 48, siteBQty: 26, reorderThreshold: 20 },
  { id: 'STK-BLOCKS', itemCode: 'MAT-MAS-AAC200', itemName: '200mm AAC Lightweight Blocks', spec: 'IS 2185 Grade 1 · 600x200x200mm (4.0 N/mm²)', category: 'Civil & Structural', unit: 'Pcs', centralYardQty: 42000, siteAQty: 2500, siteBQty: 8400, reorderThreshold: 3000 },
  { id: 'STK-MIVAN', itemCode: 'MAT-FRM-MIVAN', itemName: 'Mivan Wall Tie Rods & PVC Cones', spec: 'IS 14687 Formwork Hardware Kit', category: 'Aluminium Formwork', unit: 'Pcs', centralYardQty: 12500, siteAQty: 4200, siteBQty: 1800, reorderThreshold: 1500 },
  { id: 'STK-CPVC', itemCode: 'MAT-PLB-CPVC25', itemName: 'CPVC Class 1 Pipes 25mm (SDR-11)', spec: 'IS 15778 Hot/Cold Pressurized Piping', category: 'Plumbing & Water', unit: 'Lengths', centralYardQty: 850, siteAQty: 120, siteBQty: 300, reorderThreshold: 100 },
];

export const INITIAL_WORK_REQUISITIONS: WorkRequisition[] = [
  { id: 'WR-W1', projectId: 'PRJ-MUM-WORLI-200', wrNumber: 'WR-WOR-2026-012', title: 'Mivan Formwork Cycle & Shear Wall RCC Labour Package (L13–L38)', scopeDesc: 'Typical floor 4.5-day shuttering, tie-rod fixing, concrete pour & curing', targetSite: 'Worli Crest Residence Tower', estimatedBudgetINR: 28500000, requiredStart: '2026-12-01', status: 'Approved for RFQ' },
  { id: 'WR-W2', projectId: 'PRJ-MUM-WORLI-200', wrNumber: 'WR-WOR-2026-015', title: 'Podium Terrace APP Waterproofing & Heat Insulation Screed', scopeDesc: '4mm SBS torch-on membrane + geotextile + 75mm sloped protection screed', targetSite: 'Worli Crest Residence Tower', estimatedBudgetINR: 6400000, requiredStart: '2026-12-10', status: 'Under Review' },
  { id: 'WR-B1', projectId: 'PRJ-MUM-BANDRA-01', wrNumber: 'WR-BND-2026-029', title: 'Skyline Penthouse Pergola Structural Steel & Marine Glazing', scopeDesc: 'SS 316 wind-breaker canopy & acoustic laminated sky-bridge glazing', targetSite: 'Bandra Seafront Skyscraper', estimatedBudgetINR: 19200000, requiredStart: '2026-11-28', status: 'Approved for RFQ' },
];

export const INITIAL_WORK_ORDERS: SubcontractWorkOrder[] = [
  { id: 'WO-W1', projectId: 'PRJ-MUM-WORLI-200', woNumber: 'WO-IND-WOR-018', contractorName: 'Shapoorji & Associate Formwork Services', gstin: '27AAACS9912K1Z3', scope: 'Mivan Aluminium Formwork Erection & RCC Pour Labour (L1–L20)', supplySplit: 'Main Cont: M50 RMC & Fe 550D Rebar | Subcon: Labour, Mivan Rigging & Tools', measurementStandard: 'IS 1200 / Standard GCC Specs', retentionPct: 10, mobAdvancePct: 10, contractValue: 34500000, certifiedToDate: 15800000, status: 'Active' },
  { id: 'WO-W2', projectId: 'PRJ-MUM-WORLI-200', woNumber: 'WO-IND-WOR-021', contractorName: 'Sterling MEP & Fire Engineers Pvt Ltd', gstin: '27AABCS4410R1Z7', scope: 'Electrical Risers, Plumbing & NBC Fire Piping', supplySplit: 'Main Cont: Major Switchgear & Chillers | Subcon: Piping, Cabling & Testing', measurementStandard: 'IS 1200 / NBC Pt-4', retentionPct: 10, mobAdvancePct: 10, contractValue: 28000000, certifiedToDate: 6200000, status: 'Active' },
  { id: 'WO-B1', projectId: 'PRJ-MUM-BANDRA-01', woNumber: 'WO-IND-BND-044', contractorName: 'Aluplex Facade Engineering India', gstin: '27AAACA5519P1Z1', scope: 'Floor 1–48 Unitized Curtain Wall Installation & Sealant', supplySplit: 'Main Cont: Schüco Glass Modules | Subcon: Spider Brackets, Hoisting & Glazing Crew', measurementStandard: 'IS 1200 / POMI Facade Norms', retentionPct: 10, mobAdvancePct: 10, contractValue: 64000000, certifiedToDate: 49800000, status: 'Active' },
];

export const INITIAL_JMS: JointMeasurementSheet[] = [
  { id: 'JMS-W1', projectId: 'PRJ-MUM-WORLI-200', jmsNumber: 'JMS-WOR-034', woNumber: 'WO-IND-WOR-018', contractor: 'Shapoorji & Associate Formwork Services', locationGrid: 'Tower A · Slab Level 11 (Grid A1–F6)', trade: 'Mivan Shuttering L11 Slab', measuredQty: 2650, unit: 'sq.m', amount: 1643000, signedOffBy: 'Anil Deshpande (PM) & TCE QS', date: '2026-11-15', status: 'Verified for Billing' },
  { id: 'JMS-B1', projectId: 'PRJ-MUM-BANDRA-01', jmsNumber: 'JMS-BND-112', woNumber: 'WO-IND-BND-044', contractor: 'Aluplex Facade Engineering India', locationGrid: 'East Elevation · Floors 36–37', trade: 'Unitized Glazing F36–F37', measuredQty: 940, unit: 'sq.m', amount: 2444000, signedOffBy: 'Meenakshi Iyer (Facade Lead)', date: '2026-11-17', status: 'Pending Signoff' },
];

export const INITIAL_SUBCONTRACTOR_COPS: SubcontractorCOPCertificate[] = [
  {
    id: 'COP-W1',
    projectId: 'PRJ-MUM-WORLI-200',
    certNumber: 'COP-2026-WOR-009',
    woNumber: 'WO-IND-WOR-018',
    contractorName: 'Shapoorji & Associate Formwork Services',
    raBillLabel: 'Subcontract RA Bill #05',
    certDate: '2026-11-16',
    cumulativeWorkINR: 15800000,
    previousCertifiedINR: 12100000,
    materialsOnSiteINR: 420000,
    retentionPct: 10,
    mobAdvancePct: 10,
    backchargeINR: 115000,
    gstPct: 18,
    tdsPct: 2,
    status: 'Commercial Director Approved',
  },
  {
    id: 'COP-B1',
    projectId: 'PRJ-MUM-BANDRA-01',
    certNumber: 'COP-2026-BND-014',
    woNumber: 'WO-IND-BND-044',
    contractorName: 'Aluplex Facade Engineering India',
    raBillLabel: 'Subcontract RA Bill #08',
    certDate: '2026-11-17',
    cumulativeWorkINR: 49800000,
    previousCertifiedINR: 43200000,
    materialsOnSiteINR: 1250000,
    retentionPct: 10,
    mobAdvancePct: 10,
    backchargeINR: 240000,
    gstPct: 18,
    tdsPct: 2,
    status: 'Commercial Director Approved',
  },
];

export const INITIAL_MB_ENTRIES: MeasurementBookEntry[] = [
  { id: 'MB-W1', projectId: 'PRJ-MUM-WORLI-200', mbNumber: 'MB-04 / Pg 18', boqCode: 'CIV-204', wirRef: 'WIR-WOR-214', locationGrid: 'Tower A · Level 11 Core (Axis B2–D5)', description: 'Level 11 Shear Wall & Core M50 Concrete Pour', nos: 4, length: 12.5, width: 0.45, height: 3.35, unit: 'm³', recordedDate: '2026-11-11' },
  { id: 'MB-W2', projectId: 'PRJ-MUM-WORLI-200', mbNumber: 'MB-04 / Pg 21', boqCode: 'CIV-302', wirRef: 'WIR-WOR-218', locationGrid: 'Tower A · Level 12 Slab (Grid A1–F6)', description: 'Level 12 Mivan Slab Deck Area (Grid A–F)', nos: 1, length: 34.2, width: 22.8, height: 1, unit: 'sq.m', recordedDate: '2026-11-15' },
  { id: 'MB-B1', projectId: 'PRJ-MUM-BANDRA-01', mbNumber: 'MB-19 / Pg 07', boqCode: 'FAC-501', wirRef: 'WIR-BND-802', locationGrid: 'Bandra Tower · Floor 37 East Facade', description: 'Floor 37 East Elevation Unitized Panels', nos: 64, length: 1.5, width: 3.4, height: 1, unit: 'sq.m', recordedDate: '2026-11-14' },
];

export const INITIAL_EXTRA_ITEMS: ExtraItemAnalysis[] = [
  { id: 'EI-W1', projectId: 'PRJ-MUM-WORLI-200', itemCode: 'EI-IND-04', description: 'Epoxy Coated Anchors for Cantilever Balcony Finishes', unit: 'Nos', materialCost: 420, labourCost: 165, plantCost: 45, overheadProfitPct: 15, status: 'Approved' },
  { id: 'EI-B1', projectId: 'PRJ-MUM-BANDRA-01', itemCode: 'EI-IND-11', description: 'SS 316 Marine Grade Wind-Breaker Louver Assembly (F40)', unit: 'sq.m', materialCost: 8400, labourCost: 1950, plantCost: 650, overheadProfitPct: 15, status: 'Pending Engineer Rate Analysis' },
];

export const INITIAL_SUPPLIER_AP_INVOICES: SupplierAPInvoice[] = [
  { id: 'AP-W1', projectId: 'PRJ-MUM-WORLI-200', grnNumber: 'GRN-WOR-088', supplierName: 'Tata Steel Downstream Ltd', itemDescription: 'Tata Tiscon Fe 550D 25mm Lot #88 (IS 1786)', acceptedQty: 48, unit: 'MT', invoiceGrossInclGST: 4134720, gstPct: 18, postingStatus: 'Posted to Accounts Payable', invoiceDate: '2026-11-13' },
  { id: 'AP-W2', projectId: 'PRJ-MUM-WORLI-200', grnNumber: 'GRN-WOR-089', supplierName: 'Ultratech Ready Mix Mumbai', itemDescription: 'M50 RMC Concrete Batch #204 (Pumped)', acceptedQty: 210, unit: 'm³', invoiceGrossInclGST: 2031960, gstPct: 18, postingStatus: 'Pending Audit', invoiceDate: '2026-11-16' },
  { id: 'AP-B1', projectId: 'PRJ-MUM-BANDRA-01', grnNumber: 'GRN-BND-512', supplierName: 'Schüco India Pvt Ltd', itemDescription: 'Low-E Marine Curtain Wall Lot #14', acceptedQty: 180, unit: 'Panels', invoiceGrossInclGST: 18939000, gstPct: 18, postingStatus: 'Pending Audit', invoiceDate: '2026-11-17' },
];

export const INITIAL_GST_RETURNS: GSTReturnRecord[] = [
  { id: 'GST-W1', projectId: 'PRJ-MUM-WORLI-200', period: 'Q3 FY26-27 (Oct)', returnType: 'GSTR-1 & GSTR-3B', outputTaxOrLiability: 4410000, itcClaimed: 2890000, netPayable: 1520000, challanRef: 'PMT06-2726109941', filingDate: '2026-11-20', status: 'Ready to File' },
  { id: 'GST-W2', projectId: 'PRJ-MUM-WORLI-200', period: 'Oct 2026', returnType: 'TDS 26Q (Sec 194C/194J)', outputTaxOrLiability: 490000, itcClaimed: 0, netPayable: 490000, challanRef: 'ITNS-281-004921', filingDate: '2026-11-07', status: 'Filed' },
  { id: 'GST-W3', projectId: 'PRJ-MUM-WORLI-200', period: 'Q3 FY26-27 (Oct)', returnType: 'BOCW Labour Cess 1%', outputTaxOrLiability: 245000, itcClaimed: 0, netPayable: 245000, challanRef: 'MH-BOCW-2610-811', filingDate: '2026-11-15', status: 'Filed' },
  { id: 'GST-B1', projectId: 'PRJ-MUM-BANDRA-01', period: 'Q3 FY26-27 (Oct)', returnType: 'GSTR-1 & GSTR-3B', outputTaxOrLiability: 25560000, itcClaimed: 16840000, netPayable: 8720000, challanRef: 'PMT06-2726109988', filingDate: '2026-11-20', status: 'Ready to File' },
];

export const INITIAL_EMPLOYEES: EmployeeRecord[] = [
  { id: 'EMP-1', projectId: 'PRJ-MUM-WORLI-200', empCode: 'SAM-IN-104', name: 'Anil Deshpande', designation: 'Senior Project Manager', department: 'Site Engineering', pan: 'ABCDE1234F', aadhaarMasked: 'XXXX-XXXX-8412', uan: '100984122390', esicNo: 'N/A (Above Ceiling)', bocwReg: 'MH-BOCW-44109', monthlyBasic: 145000, monthlyAllowances: 65000, overtimePay: 0, yearsOfService: 5.7, joiningDate: '2021-03-15', status: 'Active' },
  { id: 'EMP-2', projectId: 'PRJ-MUM-WORLI-200', empCode: 'SAM-IN-118', name: 'Suresh Menon', designation: 'Lead Quantity Surveyor', department: 'QS & Commercial', pan: 'BMQPM7721K', aadhaarMasked: 'XXXX-XXXX-2290', uan: '100823411902', esicNo: 'N/A (Above Ceiling)', bocwReg: 'MH-BOCW-44112', monthlyBasic: 112000, monthlyAllowances: 48000, overtimePay: 0, yearsOfService: 4.4, joiningDate: '2022-07-01', status: 'Active' },
  { id: 'EMP-3', projectId: 'PRJ-MUM-WORLI-200', empCode: 'SAM-IN-142', name: 'Dr. Kavita Joshi', designation: 'Head QA/QC & Concrete Lab', department: 'HSE & QA', pan: 'DJKPJ3190L', aadhaarMasked: 'XXXX-XXXX-6714', uan: '101120984421', esicNo: 'N/A (Above Ceiling)', bocwReg: 'MH-BOCW-44198', monthlyBasic: 98000, monthlyAllowances: 42000, overtimePay: 0, yearsOfService: 3.8, joiningDate: '2023-02-10', status: 'On Site Rotation' },
  { id: 'EMP-4', projectId: 'PRJ-MUM-WORLI-200', empCode: 'SAM-IN-188', name: 'Prashant Sawant', designation: 'DISH Safety & IR Officer', department: 'HSE & QA', pan: 'BGLPS4109M', aadhaarMasked: 'XXXX-XXXX-9014', uan: '101290441102', esicNo: 'N/A', bocwReg: 'MH-BOCW-44221', monthlyBasic: 64000, monthlyAllowances: 28000, overtimePay: 4500, yearsOfService: 2.9, joiningDate: '2024-01-08', status: 'Active' },
  { id: 'EMP-5', projectId: 'PRJ-MUM-WORLI-200', empCode: 'SAM-TRD-210', name: 'Mivan & Bar Bender Crew (180 Workers)', designation: 'Skilled RCC & Formwork Trades', department: 'Skilled Trades', pan: 'CLRA-BATCH', aadhaarMasked: 'e-KYC Verified', uan: '101400229000', esicNo: '31-00-491820-001', bocwReg: 'MH-BOCW-BATCH-01', monthlyBasic: 15500, monthlyAllowances: 4200, overtimePay: 2800, yearsOfService: 2.5, joiningDate: '2024-05-01', status: 'Active' },
  { id: 'EMP-6', projectId: 'PRJ-MUM-BANDRA-01', empCode: 'SAM-IN-089', name: 'Meenakshi Iyer', designation: 'AVP Facade & Interiors', department: 'Site Engineering', pan: 'AAAPI8821M', aadhaarMasked: 'XXXX-XXXX-5519', uan: '100741298810', esicNo: 'N/A', bocwReg: 'MH-BOCW-39012', monthlyBasic: 165000, monthlyAllowances: 75000, overtimePay: 0, yearsOfService: 6.2, joiningDate: '2020-08-18', status: 'Active' },
  { id: 'EMP-7', projectId: 'PRJ-MUM-BANDRA-01', empCode: 'SAM-IN-164', name: 'Raghavendra Rao', designation: 'MEP & Vertical Transport Head', department: 'Site Engineering', pan: 'AEGPR5510C', aadhaarMasked: 'XXXX-XXXX-3109', uan: '101044892103', esicNo: 'N/A', bocwReg: 'MH-BOCW-39054', monthlyBasic: 138000, monthlyAllowances: 58000, overtimePay: 0, yearsOfService: 4.9, joiningDate: '2022-01-12', status: 'Active' },
];

export const INITIAL_HR_CANDIDATES: HRCandidate[] = [
  { id: 'HRC-W1', projectId: 'PRJ-MUM-WORLI-200', name: 'Vikramaditya Deshmukh', role: 'Senior Mivan Shuttering Engineer', department: 'Site Engineering', originAndExp: 'Pune, MH (11 Yrs)', grossPayINR: 118000, stage: 'Onboarded' },
  { id: 'HRC-W2', projectId: 'PRJ-MUM-WORLI-200', name: 'Nilesh Chaudhari', role: 'DISH Certified Safety Steward', department: 'HSE & QA', originAndExp: 'Nashik, MH (7 Yrs)', grossPayINR: 68000, stage: 'CLRA Quota Approved' },
  { id: 'HRC-W3', projectId: 'PRJ-MUM-WORLI-200', name: 'Rameshwar Paswan Batch (45 Workers)', role: 'Certified Bar Benders & Masons', department: 'Skilled Trades', originAndExp: 'Jharkhand / Bihar (ISMWA)', grossPayINR: 22500, stage: 'CLRA Quota Approved' },
  { id: 'HRC-B1', projectId: 'PRJ-MUM-BANDRA-01', name: 'Arjun Subramanian', role: 'Senior Facade QA/QC Lead', department: 'HSE & QA', originAndExp: 'Chennai, TN (9 Yrs)', grossPayINR: 112000, stage: 'Offer Issued' },
];

export const INITIAL_HR_CREDENTIALS: HRCredentialRecord[] = [
  { id: 'CRD-W1', projectId: 'PRJ-MUM-WORLI-200', empName: 'Anil Deshpande', panOrAadhaar: 'ABCDE1234F', credentialType: 'EPFO UAN e-KYC', refNumber: '100984122390', issueDate: '2024-03-15', expDate: '2027-06-30' },
  { id: 'CRD-W2', projectId: 'PRJ-MUM-WORLI-200', empName: 'Shapoorji Mivan Crew (CLRA)', panOrAadhaar: '27AAACS9912K1Z3', credentialType: 'CLRA Labour License', refNumber: 'MH-CLRA-2026-0881', issueDate: '2025-12-01', expDate: '2026-12-18' },
  { id: 'CRD-W3', projectId: 'PRJ-MUM-WORLI-200', empName: 'Prashant Sawant', panOrAadhaar: 'BGLPS4109M', credentialType: 'Site Safety Gate Pass', refNumber: 'MCGM-GP-WOR-412', issueDate: '2026-01-10', expDate: '2026-12-10' },
  { id: 'CRD-W4', projectId: 'PRJ-MUM-WORLI-200', empName: 'Rameshwar Paswan (Subcon Lead)', panOrAadhaar: 'XXXX-XXXX-3110', credentialType: 'BOCW Worker ID', refNumber: 'MH-BOCW-882910', issueDate: '2024-11-01', expDate: '2026-11-12' },
  { id: 'CRD-B1', projectId: 'PRJ-MUM-BANDRA-01', empName: 'Meenakshi Iyer', panOrAadhaar: 'AAAPI8821M', credentialType: 'Site Safety Gate Pass', refNumber: 'MCGM-GP-BND-109', issueDate: '2026-02-01', expDate: '2027-02-01' },
];

export const INITIAL_CAMP_AUDITS: CampAuditRecord[] = [
  { id: 'CMP-1', projectId: 'PRJ-MUM-WORLI-200', campName: 'Taloja Labour Colony Block A (Worli Crew)', locationZone: 'Taloja MIDC Sector 4, Navi Mumbai', capacityBeds: 250, occupants: 195, drinkingWaterScore: 96, sanitationScore: 92, medicalAidReady: true, lastAuditDate: '2026-11-10', transportAllocation: '4x 52-Seater Staff Buses (Worli Route)', remarks: 'RO Plant UV filter serviced; dengue fogging & ISMWA muster completed.', status: 'Compliant' },
  { id: 'CMP-2', projectId: 'PRJ-MUM-BANDRA-01', campName: 'Engineers Hostel Block B & Bandra Transit Camp', locationZone: 'Bandra East / Kurla Transit Zone', capacityBeds: 380, occupants: 340, drinkingWaterScore: 94, sanitationScore: 84, medicalAidReady: true, lastAuditDate: '2026-11-14', transportAllocation: '6x Crew Shuttles + Creche Van', remarks: 'Additional solar water heater & creche ventilation fan upgrade scheduled.', status: 'Action Required' },
];

export const INITIAL_CONTRACTS: ContractClause[] = [
  { id: 'CNT-1', projectId: 'PRJ-MUM-WORLI-200', clauseRef: 'GCC Cl. 13.8 / Escalation 10CC', framework: 'Standard GCC', title: 'Steel & Cement Price Escalation Indexation', summary: 'Base index locked at RBI WPI Jan 2026; triggers adjustment beyond +/- 5% variance on Fe 550D & OPC 53.', riskExposure: 'Medium', claimStatus: 'Protected' },
  { id: 'CNT-2', projectId: 'PRJ-MUM-WORLI-200', clauseRef: 'GCC Cl. 8.4(c)', framework: 'Indian EPC & Item-Rate', title: 'Mumbai Monsoon Exceptionally Adverse Climatic Delay', summary: 'EOT entitlement when IMD Colaba/Santacruz rainfall exceeds 65mm/day halting tower crane lifts.', riskExposure: 'High', claimStatus: 'Active Claim' },
  { id: 'CNT-3', projectId: 'PRJ-MUM-BANDRA-01', clauseRef: 'MahaRERA Sec 18 & Cl. 14', framework: 'MahaRERA Standard AFS', title: 'Possession Timeline & Liquidated Damages Cap', summary: 'Grace buffer of 6 months under force majeure; 0.5% per week contractor LD capped at 10% of contract value.', riskExposure: 'High', claimStatus: 'Watchlist' },
];

export const INITIAL_VENDORS: VendorRecord[] = [
  { id: 'VND-1', projectId: 'PRJ-MUM-WORLI-200', name: 'Ultratech Ready Mix Mumbai', category: 'Ready-Mix Concrete Supplier', gstin: '27AAACU1234F1Z5', pan: 'AAACU1234F', city: 'Mumbai', tradeLicense: 'MCGM-RMC-88291', msmeUdyam: 'UDYAM-MH-19-0041201', bankVerified: true, contactPerson: 'Eng. Ramesh Kulkarni', phone: '+91 22 6691 1122', qualityScore: 96, onTimeDeliveryPct: 94, activePOValue: 18500000, status: 'Approved Tier-1' },
  { id: 'VND-2', projectId: 'PRJ-MUM-WORLI-200', name: 'Tata Steel Downstream Ltd', category: 'TMT Rebar & Structural Steel', gstin: '27AAACT2727Q1ZW', pan: 'AAACT2727Q', city: 'Navi Mumbai', tradeLicense: 'MIDC-STL-44120', msmeUdyam: 'Large Enterprise', bankVerified: true, contactPerson: 'Vikramjit Bose', phone: '+91 22 6780 9911', qualityScore: 98, onTimeDeliveryPct: 97, activePOValue: 26400000, status: 'Approved Tier-1' },
  { id: 'VND-3', projectId: 'PRJ-MUM-WORLI-200', name: 'Shapoorji & Associate Formwork Services', category: 'RCC & Mivan Subcontractor', gstin: '27AAACS9912K1Z3', pan: 'AAACS9912K', city: 'Mumbai', tradeLicense: 'MH-PWD-CLS-A1', msmeUdyam: 'UDYAM-MH-18-0119023', bankVerified: true, contactPerson: 'Zaid Contractor', phone: '+91 98204 82119', qualityScore: 94, onTimeDeliveryPct: 91, activePOValue: 34500000, status: 'Approved Tier-1' },
  { id: 'VND-4', projectId: 'PRJ-MUM-BANDRA-01', name: 'Schüco India Pvt Ltd', category: 'Unitized Marine Glazing', gstin: '27AABCS8821M1Z2', pan: 'AABCS8821M', city: 'Mumbai / Pune', tradeLicense: 'PMC-IND-77102', msmeUdyam: 'Large Enterprise', bankVerified: true, contactPerson: 'Siddharth Deshmukh', phone: '+91 22 4012 8820', qualityScore: 95, onTimeDeliveryPct: 89, activePOValue: 84200000, status: 'Approved Tier-1' },
  { id: 'VND-5', projectId: 'PRJ-MUM-BANDRA-01', name: 'Otis Elevator Company India', category: 'High-Speed Elevators', gstin: '27AAACO1052D1Z9', pan: 'AAACO1052D', city: 'Bengaluru / Mumbai', tradeLicense: 'PWD-ELV-22910', msmeUdyam: 'Large Enterprise', bankVerified: true, contactPerson: 'Prakash Nair', phone: '+91 80 4112 7700', qualityScore: 97, onTimeDeliveryPct: 92, activePOValue: 74000000, status: 'Approved Tier-1' },
];

export const INITIAL_DOCUMENTS: DocumentRecord[] = [
  { id: 'DOC-1', projectId: 'PRJ-MUM-WORLI-200', docNumber: 'IFC-STR-L12-R2', title: 'Level 12 Typical Floor RCC Slab & Shear Wall Reinforcement', category: 'IFC Drawing', revision: 'Rev 02', issuedBy: 'Tata Consulting Engineers', issueDate: '2026-11-04', status: 'Approved / IFC' },
  { id: 'DOC-2', projectId: 'PRJ-MUM-WORLI-200', docNumber: 'BMC-CC-2026-882', title: 'MCGM Full Commencement Certificate up to 21st Habitable Floor', category: 'Municipal / BMC', revision: 'Rev 01', issuedBy: 'BMC Building Proposals (G/South)', issueDate: '2026-06-18', status: 'Approved / IFC' },
  { id: 'DOC-3', projectId: 'PRJ-MUM-BANDRA-01', docNumber: 'RERA-P51800049210', title: 'MahaRERA Project Registration & Q4 Escrow Certificate', category: 'RERA NOC', revision: 'Q4-2026', issuedBy: 'MahaRERA Authority Mumbai', issueDate: '2026-10-15', status: 'Approved / IFC' },
  { id: 'DOC-4', projectId: 'PRJ-MUM-BANDRA-01', docNumber: 'MFB-NOC-2026-19', title: 'Mumbai Fire Brigade Final Inspection & BCC Dossier', category: 'Fire & Aviation', revision: 'Draft R1', issuedBy: 'CFO Mumbai Fire Brigade', issueDate: '2026-11-12', status: 'Under Authority Review' },
];

export const INITIAL_ASSETS: AssetRecord[] = [
  { id: 'AST-1', projectId: 'PRJ-MUM-WORLI-200', assetCode: 'EQ-CRN-01', name: 'Potain MC 205 B 12T Tower Crane #1', category: 'Heavy Crane', makeModel: 'Potain 12T Luffing Jib (60m)', assignedStaff: 'Anil Deshpande', dailyRateINR: 28500, utilizationPct: 91, nextServiceDate: '2026-12-05', status: 'Operational' },
  { id: 'AST-2', projectId: 'PRJ-MUM-WORLI-200', assetCode: 'EQ-SRV-04', name: 'Leica TS07 1" Robotic Total Station', category: 'Survey & Lab', makeModel: 'Leica Geosystems TS07', assignedStaff: 'Survey & QA Team', dailyRateINR: 4200, utilizationPct: 88, nextServiceDate: '2026-12-18', status: 'Operational' },
  { id: 'AST-3', projectId: 'PRJ-MUM-WORLI-200', assetCode: 'EQ-PWR-02', name: 'Kirloskar 250 kVA Acoustic DG Set', category: 'Power & Batching', makeModel: 'Kirloskar Green CPCB-IV+', assignedStaff: 'Site MEP Electrical Cell', dailyRateINR: 9500, utilizationPct: 76, nextServiceDate: '2026-11-29', status: 'Operational' },
  { id: 'AST-4', projectId: 'PRJ-MUM-BANDRA-01', assetCode: 'EQ-CRN-08', name: 'Liebherr 280 HC-L Luffing Crane #3', category: 'Heavy Crane', makeModel: 'Liebherr 24T High-Rise', assignedStaff: 'Raghavendra Rao', dailyRateINR: 42000, utilizationPct: 86, nextServiceDate: '2026-11-28', status: 'Operational' },
  { id: 'AST-5', projectId: 'PRJ-MUM-BANDRA-01', assetCode: 'EQ-FLT-12', name: 'Tata Xenon Site Crew Pickups (Fleet of 3) & CAD Workstations', category: 'Fleet & IT', makeModel: 'Tata Xenon Crew / Dell Precision', assignedStaff: 'Meenakshi Iyer / Admin', dailyRateINR: 6800, utilizationPct: 94, nextServiceDate: '2026-12-10', status: 'Operational' },
];

// SITE MANAGEMENT DATA
export const INITIAL_LOOKAHEAD: LookaheadItem[] = [
  {
    id: 'LK-W1', projectId: 'PRJ-MUM-WORLI-200', activityCode: 'STR-L12-P2', wbsZone: 'Level 12 East Wing',
    description: 'M50 Ready-Mix Concrete Slab Pour 2 (450 m³) + Post-Pour Curing', drawingRef: 'IFC-STR-L12-R2', boqRef: 'CIV-204',
    targetStart: '2026-11-20', targetEnd: '2026-11-21', plannedQty: 450, unit: 'm³',
    constraints: { drawingIFC: true, materialsStock: true, manpowerReady: true, equipmentCleared: true, prevZoneHandover: true, hsePermit: true },
  },
  {
    id: 'LK-W2', projectId: 'PRJ-MUM-WORLI-200', activityCode: 'STR-L13-COL', wbsZone: 'Level 13 Core & Shear Walls',
    description: 'Fe 550D Rebar Tying (62 MT) & Mivan Aluminium Wall Panel Lock', drawingRef: 'IFC-STR-L13-R1', boqRef: 'CIV-209',
    targetStart: '2026-11-23', targetEnd: '2026-11-27', plannedQty: 62, unit: 'MT',
    constraints: { drawingIFC: false, materialsStock: true, manpowerReady: true, equipmentCleared: true, prevZoneHandover: true, hsePermit: true },
    blockerNote: 'Awaiting TCE IFC Rev B coupler splice detail for Core Wall W4.',
  },
  {
    id: 'LK-W3', projectId: 'PRJ-MUM-WORLI-200', activityCode: 'MEP-B1-SUB', wbsZone: 'Ground / BEST Substation Room',
    description: '11kV Ring Main Unit Plinth & Earthing Pit Continuity Testing', drawingRef: 'MEP-EL-014-R2', boqRef: 'MEP-704',
    targetStart: '2026-11-25', targetEnd: '2026-11-30', plannedQty: 4, unit: 'Bays',
    constraints: { drawingIFC: true, materialsStock: true, manpowerReady: true, equipmentCleared: false, prevZoneHandover: true, hsePermit: true },
    blockerNote: 'Pending BEST Inspector witness date for earth pit resistance (<1 Ohm).',
  },
  {
    id: 'LK-B1', projectId: 'PRJ-MUM-BANDRA-01', activityCode: 'FAC-F38-GLZ', wbsZone: 'Floor 38 North-West Promenade',
    description: 'Unitized Double-Glazed Low-E Marine Curtain Wall Installation (180 Panels)', drawingRef: 'FAC-SCH-F38-R3', boqRef: 'FAC-501',
    targetStart: '2026-11-19', targetEnd: '2026-11-25', plannedQty: 180, unit: 'Panels',
    constraints: { drawingIFC: true, materialsStock: true, manpowerReady: true, equipmentCleared: true, prevZoneHandover: true, hsePermit: false },
    blockerNote: 'Anemometer gust >40 km/h on West Face — Height/Cradle PTW requires calm window.',
  },
  {
    id: 'LK-B2', projectId: 'PRJ-MUM-BANDRA-01', activityCode: 'MEP-HYD-16B', wbsZone: 'Riser Shafts F1–F48',
    description: 'Chilled Water HVAC & Fire Wet Riser 16-Bar Hydrotesting', drawingRef: 'MEP-HVAC-R4', boqRef: 'MEP-701',
    targetStart: '2026-11-21', targetEnd: '2026-11-26', plannedQty: 48, unit: 'Floors',
    constraints: { drawingIFC: true, materialsStock: true, manpowerReady: true, equipmentCleared: true, prevZoneHandover: true, hsePermit: true },
  },
];

export const INITIAL_DPRS: DPRRecord[] = [
  { id: 'DPR-W1', projectId: 'PRJ-MUM-WORLI-200', date: '2026-11-17', shift: 'Day Shift (08:00-20:00)', weather: 'Clear Coastal · 31°C · Wind 14 km/h', masons: 34, barBenders: 68, carpenters: 52, helpers: 48, mepTechs: 18, activitySummary: 'L12 Pour 1 cured; Pour 2 reinforcement & conduit sleeves 88% complete.', achievedQty: '28 MT Rebar Tied / 740 m² Mivan Erected', delayNote: 'None' },
  { id: 'DPR-W2', projectId: 'PRJ-MUM-WORLI-200', date: '2026-11-16', shift: 'Night Pour Shift (20:00-06:00)', weather: 'Humid · 26°C', masons: 22, barBenders: 24, carpenters: 18, helpers: 44, mepTechs: 8, activitySummary: 'Level 12 Pour 1 M50 concrete pumped via Putzmeister stationary boom.', achievedQty: '225 m³ M50 Poured', delayNote: '35-min RMC transit mixer traffic delay near Lower Parel.' },
  { id: 'DPR-B1', projectId: 'PRJ-MUM-BANDRA-01', date: '2026-11-17', shift: 'Day Shift (08:00-20:00)', weather: 'Gusty Sea Breeze · 29°C · Wind 38 km/h', masons: 64, barBenders: 18, carpenters: 82, helpers: 164, mepTechs: 158, activitySummary: 'F38 Curtain wall anchor brackets torqued; Otis Car-2 rail alignment & F28–F34 marble laying.', achievedQty: '58 Glazing Panels / 420 m² Marble', delayNote: '2 hrs wind hold on external monorail hoist (38 km/h gusts).' },
];

export const INITIAL_EQUIPMENT_LOGS: EquipmentLog[] = [
  { id: 'EQL-W1', projectId: 'PRJ-MUM-WORLI-200', date: '2026-11-17', equipmentName: 'Potain MC 205 B 12T Tower Crane #1', operator: 'Ramesh Yadav', operatingHrs: 11.5, downtimeHrs: 0.5, dieselLiters: 0, remarks: 'Grid powered · Lifted 42 rebar bundles & Mivan decks.' },
  { id: 'EQL-W2', projectId: 'PRJ-MUM-WORLI-200', date: '2026-11-17', equipmentName: 'Kirloskar 250 kVA DG Set', operator: 'Manoj Shinde', operatingHrs: 4.5, downtimeHrs: 0, dieselLiters: 145, remarks: 'Backup during BEST feeder maintenance.' },
  { id: 'EQL-B1', projectId: 'PRJ-MUM-BANDRA-01', date: '2026-11-17', equipmentName: 'Liebherr 280 HC-L Luffing Crane #3', operator: 'Harish Verma', operatingHrs: 9.0, downtimeHrs: 2.0, dieselLiters: 0, remarks: '2 hrs wind-speed interlock standby at F38.' },
];

export const INITIAL_WASTE_RECORDS: MaterialWasteRecord[] = [
  { id: 'WST-W1', projectId: 'PRJ-MUM-WORLI-200', material: 'M50 Ready-Mix Concrete', unit: 'm³', theoreticalQty: 5280, actualIssuedQty: 5400, allowedWastePct: 2.5, qaCubeOrTestStatus: 'IS 516 Avg 56.4 MPa (Pass)' },
  { id: 'WST-W2', projectId: 'PRJ-MUM-WORLI-200', material: 'Fe 550D CRS TMT Rebar', unit: 'MT', theoreticalQty: 774, actualIssuedQty: 790, allowedWastePct: 2.0, qaCubeOrTestStatus: 'IS 1786 Mill TC Verified' },
  { id: 'WST-B1', projectId: 'PRJ-MUM-BANDRA-01', material: 'Italian Statuario Marble Slabs', unit: 'sq.m', theoreticalQty: 9400, actualIssuedQty: 9880, allowedWastePct: 5.5, qaCubeOrTestStatus: 'Dry-Lay Shade Matched' },
];

export const INITIAL_JMRS: JMRRecord[] = [
  { id: 'JMR-W1', projectId: 'PRJ-MUM-WORLI-200', jmrNo: 'JMR-WOR-091', subcontractor: 'Shapoorji & Associate Formwork Services', workPackage: 'Mivan Shuttering & Pour L11', locationZone: 'Level 11 Full Floor', measuredQty: 2650, unit: 'sq.m', rate: 620, date: '2026-11-15', status: 'Ready for QS RA Bill' },
  { id: 'JMR-B1', projectId: 'PRJ-MUM-BANDRA-01', jmrNo: 'JMR-BND-244', subcontractor: 'Aluplex Facade Engineering India', workPackage: 'Unitized Low-E Curtain Wall', locationZone: 'Floor 37 All Faces', measuredQty: 680, unit: 'sq.m', rate: 2600, date: '2026-11-16', status: 'Ready for QS RA Bill' },
];

export const INITIAL_SHOP_DRAWINGS: ShopDrawingRecord[] = [
  { id: 'SD-W1', projectId: 'PRJ-MUM-WORLI-200', drawingNo: 'SD-STR-L12-09', title: 'Level 12 Post-Pour MEP Sleeve & Core Opening Coordination', discipline: 'Structural', rev: 'R2', submittedDate: '2026-11-08', status: 'Code A - Approved' },
  { id: 'SD-W2', projectId: 'PRJ-MUM-WORLI-200', drawingNo: 'SD-MEP-EL-21', title: 'BEST 11kV Substation Cable Trench & Busbar Routing', discipline: 'MEP', rev: 'R1', submittedDate: '2026-11-14', status: 'Code B - Approved w/ Comments' },
  { id: 'SD-B1', projectId: 'PRJ-MUM-BANDRA-01', drawingNo: 'SD-FAC-F38-14', title: 'Floor 38 Corner Mullion Wind-Deflection Anchor Detail', discipline: 'Facade', rev: 'R3', submittedDate: '2026-11-10', status: 'Code A - Approved' },
];

export const INITIAL_RFIS: RFIRecord[] = [
  { id: 'RFI-W1', projectId: 'PRJ-MUM-WORLI-200', rfiNo: 'RFI-WOR-047', subject: 'Core Shear Wall W4 Coupler Lap Zone at Level 13', discipline: 'Structural (TCE)', raisedBy: 'Anil Deshpande', assignedTo: 'Tata Consulting Engineers', dueDate: '2026-11-21', status: 'Open - Critical' },
  { id: 'RFI-B1', projectId: 'PRJ-MUM-BANDRA-01', rfiNo: 'RFI-BND-189', subject: 'Penthouse F48 Acoustic Louver Clearance w/ Fire Smoke Exhaust', discipline: 'MEP / Fire', raisedBy: 'Raghavendra Rao', assignedTo: 'Dar Al-Handasah', dueDate: '2026-11-20', status: 'Responded' },
];

export const INITIAL_SUBMITTALS: MaterialSubmittal[] = [
  { id: 'SUB-W1', projectId: 'PRJ-MUM-WORLI-200', submittalNo: 'MAT-WOR-031', material: 'APP 4mm Polymer Modified Waterproofing Membrane', brandManufacturer: 'Pidilite Dr. Fixit / Fosroc', isStandard: 'IS 7193', status: 'Approved' },
  { id: 'SUB-B1', projectId: 'PRJ-MUM-BANDRA-01', submittalNo: 'MAT-BND-092', material: 'Marine Grade Silicone Weather Sealant', brandManufacturer: 'DowSil 991', isStandard: 'ASTM C920', status: 'Approved' },
];

export const INITIAL_WIRS: WIRRecord[] = [
  { id: 'WIR-W1', projectId: 'PRJ-MUM-WORLI-200', wirNo: 'WIR-WOR-218', location: 'Level 12 Pour 2', activity: 'Pre-Pour Rebar, Cover Blocks & MEP Sleeve Check', inspectionDate: '2026-11-17', inspector: 'Dr. Kavita Joshi', result: 'Approved' },
  { id: 'WIR-B1', projectId: 'PRJ-MUM-BANDRA-01', wirNo: 'WIR-BND-805', location: 'Floor 37–38', activity: 'Curtain Wall Bracket Torque & Thermal Break Check', inspectionDate: '2026-11-16', inspector: 'Dar Al-Handasah QA', result: 'Approved w/ Snags' },
];

export const INITIAL_MIRS: MIRRecord[] = [
  { id: 'MIR-W1', projectId: 'PRJ-MUM-WORLI-200', mirNo: 'MIR-WOR-102', material: 'Tata Tiscon Fe 550D 16mm & 25mm', supplier: 'Tata Steel Downstream', batchQty: '48 MT', tcVerified: true, status: 'Accepted' },
  { id: 'MIR-B1', projectId: 'PRJ-MUM-BANDRA-01', mirNo: 'MIR-BND-411', material: 'Schüco Low-E Glass Units Lot #14', supplier: 'Schüco India', batchQty: '180 Panels', tcVerified: true, status: 'Result' },
];

export const INITIAL_NCRS: NCRRecord[] = [
  { id: 'NCR-W1', projectId: 'PRJ-MUM-WORLI-200', ncrNo: 'NCR-WOR-014', location: 'Level 10 Column C4', issueDescription: 'Minor surface honeycombing (150x90mm) due to vibrator choke.', severity: 'Minor', rootCauseAction: 'Chipped to sound concrete & repaired with Fosroc Renderoc S2.', status: 'Rectified & Closed' },
  { id: 'NCR-B1', projectId: 'PRJ-MUM-BANDRA-01', ncrNo: 'NCR-BND-039', location: 'Floor 34 HVAC Shaft', issueDescription: 'Chilled water flange bolt torque below 16-bar hydrotest spec.', severity: 'Major', rootCauseAction: 'Re-torqued with calibrated wrench & gasket replaced prior to MFB witness.', status: 'Open' },
];

export const INITIAL_CUBE_TESTS: CubeTestRecord[] = [
  { id: 'CUB-W1', projectId: 'PRJ-MUM-WORLI-200', sampleId: 'CT-WOR-L11-201', grade: 'M50', pourLocation: 'Level 11 Slab Pour 2', castDate: '2026-10-19', strength7DayMPa: 42.6, strength28DayMPa: 57.8, status: 'Passed (IS 516)' },
  { id: 'CUB-W2', projectId: 'PRJ-MUM-WORLI-200', sampleId: 'CT-WOR-L12-204', grade: 'M50', pourLocation: 'Level 12 Pour 1', castDate: '2026-11-09', strength7DayMPa: 41.2, strength28DayMPa: null, status: 'Pending 28-Day Crush' },
  { id: 'CUB-B1', projectId: 'PRJ-MUM-BANDRA-01', sampleId: 'CT-BND-F48-492', grade: 'M60', pourLocation: 'Floor 48 Penthouse Core', castDate: '2026-10-12', strength7DayMPa: 49.5, strength28DayMPa: 68.4, status: 'Passed (IS 516)' },
];

export const INITIAL_PTWS: PTWRecord[] = [
  { id: 'PTW-W1', projectId: 'PRJ-MUM-WORLI-200', permitNo: 'PTW-WOR-412', workType: 'Night Crane Lift', zone: 'Tower Crane #1 / Level 12', windLimitNote: 'Max 36 km/h · Live Anemometer 14 km/h', validDate: '2026-11-20', safetyOfficer: 'Prashant Sawant', status: 'Active' },
  { id: 'PTW-B1', projectId: 'PRJ-MUM-BANDRA-01', permitNo: 'PTW-BND-908', workType: 'Work at Height / Cradle', zone: 'Floor 38 West Facade', windLimitNote: 'Max 35 km/h · Gust 42 km/h detected', validDate: '2026-11-18', safetyOfficer: 'Vikram Nair', status: 'Suspended (High Wind)' },
];

export const INITIAL_TOOLBOX_TALKS: ToolboxTalkRecord[] = [
  { id: 'TBT-W1', projectId: 'PRJ-MUM-WORLI-200', date: '2026-11-17', topic: 'Night Pour Illumination, Pump Line Whip Arrestors & Concrete Burn PPE', conductor: 'Prashant Sawant (HSE)', attendeesCount: 112, language: 'Hindi / Marathi' },
  { id: 'TBT-B1', projectId: 'PRJ-MUM-BANDRA-01', date: '2026-11-17', topic: 'Double-Lanyard Harness Lock & High-Altitude Coastal Wind Stop-Work Protocol', conductor: 'Vikram Nair (HSE)', attendeesCount: 184, language: 'Hindi / Marathi / Bengali' },
];

export const INITIAL_SAFETY_AUDITS: SafetyAuditRecord[] = [
  { id: 'AUD-W1', projectId: 'PRJ-MUM-WORLI-200', auditRef: 'BOCW-MUM-2026-14', authority: 'BOCW Safety Inspector', date: '2026-11-08', scorePct: 94, openObservations: 2, status: 'Compliant' },
  { id: 'AUD-B1', projectId: 'PRJ-MUM-BANDRA-01', auditRef: 'MFB-PRE-2026-88', authority: 'Mumbai Fire Brigade', date: '2026-11-13', scorePct: 91, openObservations: 3, status: 'Follow-up Due' },
];

// REAL ESTATE CRM DATA
export const INITIAL_CRM_LEADS: CRMLead[] = [
  { id: 'LD-W1', projectId: 'PRJ-MUM-WORLI-200', leadCode: 'CRM-W-101', buyerName: 'Rohan Deshmukh', phone: '+91 98201 44120', email: 'rohan.deshmukh@example.in', isNRI: false, source: 'MagicBricks', budgetCr: 3.45, preferredUnitType: '3 BHK Sea-Facing (1,680 sq.ft)', stage: 'Negotiation', assignedRM: 'Priya Kulkarni', lastContacted: '2026-11-17' },
  { id: 'LD-W2', projectId: 'PRJ-MUM-WORLI-200', leadCode: 'CRM-W-102', buyerName: 'Meera Nair', phone: '+971 50 482 1190', email: 'meera.nair@dubai-ventures.ae', isNRI: true, source: 'Channel Partner', budgetCr: 4.5, preferredUnitType: '4 BHK Sky Villa (2,240 sq.ft)', stage: 'Cost Sheet Sent', assignedRM: 'Siddharth Rao', lastContacted: '2026-11-16' },
  { id: 'LD-W3', projectId: 'PRJ-MUM-WORLI-200', leadCode: 'CRM-W-103', buyerName: 'Arjun Malhotra', phone: '+91 98190 77412', email: 'arjun.m@malhotracap.in', isNRI: false, source: '99acres', budgetCr: 2.25, preferredUnitType: '2 BHK Luxury (1,140 sq.ft)', stage: 'Site Visit Done', assignedRM: 'Priya Kulkarni', lastContacted: '2026-11-15' },
  { id: 'LD-B1', projectId: 'PRJ-MUM-BANDRA-01', leadCode: 'CRM-B-201', buyerName: 'Vikramaditya Singhania', phone: '+91 98200 11009', email: 'v.singhania@singhaniagroup.in', isNRI: false, source: 'Channel Partner', budgetCr: 26.5, preferredUnitType: 'Floor 48 Seafront Penthouse', stage: 'Booked', assignedRM: 'Siddharth Rao', lastContacted: '2026-11-14' },
  { id: 'LD-B2', projectId: 'PRJ-MUM-BANDRA-01', leadCode: 'CRM-B-202', buyerName: 'Ananya Kapoor', phone: '+44 7700 900412', email: 'ananya.kapoor@london-am.co.uk', isNRI: true, source: 'Housing.com', budgetCr: 12.8, preferredUnitType: '4 BHK Waterfront Deck (3,450 sq.ft)', stage: 'Negotiation', assignedRM: 'Priya Kulkarni', lastContacted: '2026-11-17' },
];

export const INITIAL_CRM_FOLLOWUPS: CRMFollowup[] = [
  { id: 'FU-W1', projectId: 'PRJ-MUM-WORLI-200', leadId: 'LD-W1', buyerName: 'Rohan Deshmukh', channel: 'Site Visit', scheduledDate: '2026-11-20 11:00', notes: 'Show sample Italian marble flat & discuss 6% stamp duty schedule.', status: 'Scheduled' },
  { id: 'FU-W2', projectId: 'PRJ-MUM-WORLI-200', leadId: 'LD-W2', buyerName: 'Meera Nair', channel: 'Video Walkthrough', scheduledDate: '2026-11-21 16:30', notes: 'NRI FCNR remittance guide + Worli Sea Link view drone feed.', status: 'Scheduled' },
  { id: 'FU-B1', projectId: 'PRJ-MUM-BANDRA-01', leadId: 'LD-B2', buyerName: 'Ananya Kapoor', channel: 'Call', scheduledDate: '2026-11-19 15:00', notes: 'Confirm 5% GST & MahaRERA escrow payment schedule for Unit 3401.', status: 'Scheduled' },
];

export const INITIAL_CRM_UNITS: CRMUnit[] = [
  // Worli Crest Tower A (₹1.18 Cr – ₹4.48 Cr)
  { id: 'U-W101', projectId: 'PRJ-MUM-WORLI-200', unitNumber: 'A-101', towerWing: 'Worli Crest Tower A', floor: 1, configuration: '2 BHK Podium', carpetSqFt: 890, basePrice: 11800000, facing: 'Garden / Sea Link', status: 'Booked', buyerName: 'Karan Shah' },
  { id: 'U-W102', projectId: 'PRJ-MUM-WORLI-200', unitNumber: 'A-102', towerWing: 'Worli Crest Tower A', floor: 1, configuration: '2 BHK Podium', carpetSqFt: 940, basePrice: 14200000, facing: 'East City', status: 'Available' },
  { id: 'U-W103', projectId: 'PRJ-MUM-WORLI-200', unitNumber: 'A-103', towerWing: 'Worli Crest Tower A', floor: 1, configuration: '3 BHK Deck', carpetSqFt: 1320, basePrice: 21500000, facing: 'Arabian Sea', status: 'On Hold', buyerName: 'Arjun Malhotra' },
  { id: 'U-W201', projectId: 'PRJ-MUM-WORLI-200', unitNumber: 'A-201', towerWing: 'Worli Crest Tower A', floor: 2, configuration: '3 BHK Sea-Facing', carpetSqFt: 1640, basePrice: 28500000, facing: 'Arabian Sea', status: 'Booked', buyerName: 'Dr. Vivek Gokhale' },
  { id: 'U-W202', projectId: 'PRJ-MUM-WORLI-200', unitNumber: 'A-202', towerWing: 'Worli Crest Tower A', floor: 2, configuration: '3 BHK Sea-Facing', carpetSqFt: 1680, basePrice: 31200000, facing: 'Worli Sea Face', status: 'On Hold', buyerName: 'Rohan Deshmukh' },
  { id: 'U-W203', projectId: 'PRJ-MUM-WORLI-200', unitNumber: 'A-203', towerWing: 'Worli Crest Tower A', floor: 2, configuration: '3 BHK Corner', carpetSqFt: 1580, basePrice: 27400000, facing: 'South-East', status: 'Available' },
  { id: 'U-W301', projectId: 'PRJ-MUM-WORLI-200', unitNumber: 'A-301', towerWing: 'Worli Crest Tower A', floor: 3, configuration: '4 BHK Sky Villa', carpetSqFt: 2240, basePrice: 44800000, facing: 'Unobstructed Sea', status: 'Available' },
  { id: 'U-W302', projectId: 'PRJ-MUM-WORLI-200', unitNumber: 'A-302', towerWing: 'Worli Crest Tower A', floor: 3, configuration: '4 BHK Villa', carpetSqFt: 2120, basePrice: 41600000, facing: 'Sea Link Horizon', status: 'Booked', buyerName: 'Nikhil Jindal' },

  // Bandra Seafront Tower (Floors 12, 18, 22, 34, 48 Sky Villas & Penthouses: ₹4.06 Cr – ₹27.30 Cr)
  { id: 'U-B1201', projectId: 'PRJ-MUM-BANDRA-01', unitNumber: 'B-1201', towerWing: 'Bandra Waterfront Tower', floor: 12, configuration: '3 BHK Promenade', carpetSqFt: 1480, basePrice: 40600000, facing: 'Bandstand Walk', status: 'Booked', buyerName: 'Devika Oberoi' },
  { id: 'U-B1202', projectId: 'PRJ-MUM-BANDRA-01', unitNumber: 'B-1202', towerWing: 'Bandra Waterfront Tower', floor: 12, configuration: '3 BHK Promenade', carpetSqFt: 1520, basePrice: 43800000, facing: 'Arabian Sea', status: 'Handover', buyerName: 'Rishi Khanna' },
  { id: 'U-B1801', projectId: 'PRJ-MUM-BANDRA-01', unitNumber: 'B-1801', towerWing: 'Bandra Waterfront Tower', floor: 18, configuration: '4 BHK Sea Deck', carpetSqFt: 2380, basePrice: 78500000, facing: 'Arabian Sea', status: 'Booked', buyerName: 'Siddharth Agarwal' },
  { id: 'U-B1802', projectId: 'PRJ-MUM-BANDRA-01', unitNumber: 'B-1802', towerWing: 'Bandra Waterfront Tower', floor: 18, configuration: '4 BHK Sea Deck', carpetSqFt: 2420, basePrice: 82000000, facing: 'Sea Link Sunset', status: 'Available' },
  { id: 'U-B2201', projectId: 'PRJ-MUM-BANDRA-01', unitNumber: 'B-2201', towerWing: 'Bandra Waterfront Tower', floor: 22, configuration: '4 BHK Sky Residence', carpetSqFt: 2850, basePrice: 104000000, facing: '360° Waterfront', status: 'Booked', buyerName: 'Aarav Parekh' },
  { id: 'U-B3401', projectId: 'PRJ-MUM-BANDRA-01', unitNumber: 'B-3401', towerWing: 'Bandra Waterfront Tower', floor: 34, configuration: '4 BHK Ultra Deck', carpetSqFt: 3450, basePrice: 138000000, facing: 'Arabian Sea', status: 'On Hold', buyerName: 'Ananya Kapoor' },
  { id: 'U-B4801', projectId: 'PRJ-MUM-BANDRA-01', unitNumber: 'B-4801', towerWing: 'Bandra Waterfront Tower', floor: 48, configuration: 'Sky Penthouse Duplex', carpetSqFt: 5800, basePrice: 273000000, facing: 'Private Pool / Sea', status: 'Booked', buyerName: 'Vikramaditya Singhania' },
];

export const INITIAL_CRM_QUOTATIONS: CRMQuotation[] = [
  { id: 'QT-W1', projectId: 'PRJ-MUM-WORLI-200', quoteNo: 'QT-WOR-2026-44', buyerName: 'Meera Nair', unitNumber: 'A-301', baseAgreementValue: 44800000, stampDutyPct: 6, registrationFee: 30000, gstPct: 5, discountAmount: 800000, validUntil: '2026-11-30', status: 'Sent' },
  { id: 'QT-W2', projectId: 'PRJ-MUM-WORLI-200', quoteNo: 'QT-WOR-2026-45', buyerName: 'Rohan Deshmukh', unitNumber: 'A-202', baseAgreementValue: 31200000, stampDutyPct: 6, registrationFee: 30000, gstPct: 5, discountAmount: 500000, validUntil: '2026-11-28', status: 'Revised' },
  { id: 'QT-B1', projectId: 'PRJ-MUM-BANDRA-01', quoteNo: 'QT-BND-2026-91', buyerName: 'Ananya Kapoor', unitNumber: 'B-3401', baseAgreementValue: 138000000, stampDutyPct: 6, registrationFee: 30000, gstPct: 5, discountAmount: 2000000, validUntil: '2026-11-29', status: 'Sent' },
];

export const INITIAL_CRM_BOOKINGS: CRMBooking[] = [
  { id: 'BK-W1', projectId: 'PRJ-MUM-WORLI-200', bookingNo: 'ALLOT-WOR-012', unitNumber: 'A-201', buyerName: 'Dr. Vivek Gokhale', panNo: 'ABCPG4421R', agreementValue: 28500000, bookingDate: '2026-07-14', afsStatus: 'Registered (IGR Mumbai)', mahaReraRegNo: 'P51900051120', kycVerified: true, aadhaarUploaded: true, panUploaded: true, bankLoanSanction: 'HDFC Ltd (₹1.80 Cr Sanctioned)' },
  { id: 'BK-W2', projectId: 'PRJ-MUM-WORLI-200', bookingNo: 'ALLOT-WOR-015', unitNumber: 'A-302', buyerName: 'Nikhil Jindal', panNo: 'AAAPJ8912K', agreementValue: 41600000, bookingDate: '2026-09-22', afsStatus: 'Draft AFS Shared', mahaReraRegNo: 'P51900051120', kycVerified: false, aadhaarUploaded: true, panUploaded: true, bankLoanSanction: 'Self-Funded / ICICI Wealth' },
  { id: 'BK-B1', projectId: 'PRJ-MUM-BANDRA-01', bookingNo: 'ALLOT-BND-001', unitNumber: 'B-4801', buyerName: 'Vikramaditya Singhania', panNo: 'AAAPS1109D', agreementValue: 273000000, bookingDate: '2025-08-10', afsStatus: 'Registered (IGR Mumbai)', mahaReraRegNo: 'P51800049210', kycVerified: true, aadhaarUploaded: true, panUploaded: true, bankLoanSanction: 'Kotak Private Wealth (Self)' },
  { id: 'BK-B2', projectId: 'PRJ-MUM-BANDRA-01', bookingNo: 'ALLOT-BND-019', unitNumber: 'B-1801', buyerName: 'Siddharth Agarwal', panNo: 'ABCPA7731M', agreementValue: 78500000, bookingDate: '2025-11-18', afsStatus: 'Registered (IGR Mumbai)', mahaReraRegNo: 'P51800049210', kycVerified: true, aadhaarUploaded: true, panUploaded: true, bankLoanSanction: 'SBI HNI Home Loan (₹4.50 Cr)' },
];

export const INITIAL_CRM_COLLECTIONS: CRMCollection[] = [
  { id: 'COL-W1', projectId: 'PRJ-MUM-WORLI-200', demandNo: 'DEM-WOR-041', bookingNo: 'ALLOT-WOR-012', buyerName: 'Dr. Vivek Gokhale', unitNumber: 'A-201', milestoneName: 'Slab Milestone (Level 10 RCC)', milestonePct: 10, demandAmount: 2850000, receivedAmount: 2850000, paymentMode: 'RTGS', bankName: 'HDFC Bank Worli', dueDate: '2026-10-30', status: 'Cleared to RERA Escrow' },
  { id: 'COL-W2', projectId: 'PRJ-MUM-WORLI-200', demandNo: 'DEM-WOR-044', bookingNo: 'ALLOT-WOR-015', buyerName: 'Nikhil Jindal', unitNumber: 'A-302', milestoneName: 'Plinth & Foundation (10%)', milestonePct: 10, demandAmount: 4160000, receivedAmount: 2000000, paymentMode: 'NEFT', bankName: 'ICICI Bank Nariman Point', dueDate: '2026-11-22', status: 'Due' },
  { id: 'COL-B1', projectId: 'PRJ-MUM-BANDRA-01', demandNo: 'DEM-BND-118', bookingNo: 'ALLOT-BND-001', buyerName: 'Vikramaditya Singhania', unitNumber: 'B-4801', milestoneName: 'Curtain Wall & MEP Riser (15%)', milestonePct: 15, demandAmount: 40950000, receivedAmount: 40950000, paymentMode: 'RTGS', bankName: 'Kotak Mahindra BKC', dueDate: '2026-11-10', status: 'Cleared to RERA Escrow' },
  { id: 'COL-B2', projectId: 'PRJ-MUM-BANDRA-01', demandNo: 'DEM-BND-122', bookingNo: 'ALLOT-BND-019', buyerName: 'Siddharth Agarwal', unitNumber: 'B-1801', milestoneName: 'Internal Flooring & Possession Prep (10%)', milestonePct: 10, demandAmount: 7850000, receivedAmount: 0, paymentMode: 'IMPS', bankName: 'SBI Bandra West', dueDate: '2026-11-05', status: 'Overdue' },
];

export const INITIAL_CRM_HANDOVERS: CRMHandover[] = [
  { id: 'HO-W1', projectId: 'PRJ-MUM-WORLI-200', unitNumber: 'A-201', buyerName: 'Dr. Vivek Gokhale', ocStatus: 'OC Application Submitted', electricMeter: 'Application Pending', fireNoc: 'Inspection Scheduled', keyHandoverDate: 'Target Jan 2028', possessionStatus: 'Pre-Handover Ready' },
  { id: 'HO-B1', projectId: 'PRJ-MUM-BANDRA-01', unitNumber: 'B-1202', buyerName: 'Rishi Khanna', ocStatus: 'MCGM OC Received', electricMeter: 'Adani/BEST Energized', fireNoc: 'Mumbai Fire NOC Cleared', keyHandoverDate: '2026-11-25', possessionStatus: 'Handed Over' },
  { id: 'HO-B2', projectId: 'PRJ-MUM-BANDRA-01', unitNumber: 'B-1201', buyerName: 'Devika Oberoi', ocStatus: 'MCGM OC Received', electricMeter: 'Adani/BEST Energized', fireNoc: 'Mumbai Fire NOC Cleared', keyHandoverDate: '2026-12-02', possessionStatus: 'Snag Rectification' },
];

export const INITIAL_CRM_TICKETS: CRMTicket[] = [
  { id: 'DLP-W1', projectId: 'PRJ-MUM-WORLI-200', ticketNo: 'SNAG-WOR-004', unitNumber: 'A-101', residentName: 'Karan Shah (Mock-up Inspection)', category: 'Facade & Glazing', description: 'Balcony sliding track alignment adjustment during pre-finish check.', reportedDate: '2026-11-14', priority: 'Normal', status: 'Technician Assigned' },
  { id: 'DLP-B1', projectId: 'PRJ-MUM-BANDRA-01', ticketNo: 'DLP-BND-018', unitNumber: 'B-1202', residentName: 'Rishi Khanna', category: 'Marble Polish', description: 'Master bath Statuario marble mirror-buffing & epoxy touch-up.', reportedDate: '2026-11-16', priority: 'Normal', status: 'Open' },
  { id: 'DLP-B2', projectId: 'PRJ-MUM-BANDRA-01', ticketNo: 'DLP-BND-019', unitNumber: 'B-1201', residentName: 'Devika Oberoi', category: 'Electrical / HVAC', description: 'Bedroom-2 VRF thermostat smart-home scene calibration.', reportedDate: '2026-11-17', priority: 'Urgent', status: 'Technician Assigned' },
];
