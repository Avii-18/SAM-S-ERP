import {
  PANRCMApproval,
  PANRCMChallan,
  PANRCMDept,
  PANRCMKanbanCol,
  PANRCMRenewal,
  PANRCMRuleConfig,
  PANRCMStage,
  PANRCMStatus,
} from '../types/erp';

interface RawMasterApproval {
  id: number;
  name: string;
  dept: PANRCMDept;
  authority: string;
  stage: PANRCMStage;
  applicable: string;
  status: PANRCMStatus;
  remarks: string;
}

// Complete 47-item Master Statutory Approvals Library (Mumbai DCPR 2034 & Pan-India Norms)
const RAW_MASTER_APPROVALS: RawMasterApproval[] = [
  // Stage 1: Legal & Society
  { id: 1, name: 'Society General Body Resolution for Redevelopment', dept: 'Society / Rehab', authority: 'Cooperative Housing Society', stage: 'Pre-IOD / Land', applicable: 'Mandatory Core', status: 'Approved', remarks: '100% SGM Consent obtained as per 79A' },
  { id: 2, name: 'Society Member Individual Consent & Agreements', dept: 'Society / Rehab', authority: 'CHS / Members', stage: 'Pre-IOD / Land', applicable: 'Mandatory Core', status: 'Approved', remarks: 'All registered member consents verified' },
  { id: 3, name: 'Development Agreement (Registered)', dept: 'Legal & Land', authority: 'Sub-Registrar Kandivali / Worli', stage: 'Pre-IOD / Land', applicable: 'Mandatory Core', status: 'Approved', remarks: 'Stamp Duty paid & registered' },
  { id: 4, name: 'Power of Attorney (Registered)', dept: 'Legal & Land', authority: 'Sub-Registrar', stage: 'Pre-IOD / Land', applicable: 'Mandatory Core', status: 'Approved', remarks: 'Executed in favor of Developer' },
  { id: 5, name: 'Property Card & CTS Plan', dept: 'Legal & Land', authority: 'City Survey Office', stage: 'Pre-IOD / Land', applicable: 'Mandatory Core', status: 'Approved', remarks: 'Updated CTS extract verified' },
  { id: 6, name: 'Title Certificate & 30-Year Search Report', dept: 'Legal & Land', authority: 'High Court Advocate', stage: 'Pre-IOD / Land', applicable: 'Mandatory Core', status: 'Approved', remarks: 'Clear & marketable title verified' },
  { id: 7, name: 'Conveyance / Deemed Conveyance Order', dept: 'Legal & Land', authority: 'Competent Authority / DDR', stage: 'Pre-IOD / Land', applicable: 'Mandatory Core', status: 'Approved', remarks: 'Land transferred to CHS / SPV' },
  { id: 8, name: 'Landowner / Lessor NOC (MHADA / Collector)', dept: 'Legal & Land', authority: 'MHADA / Collector', stage: 'Pre-IOD / Land', applicable: 'Conditional (Plot)', status: 'Not Applicable', remarks: 'Freehold / Private plot, no lessor NOC needed' },
  { id: 9, name: 'Existing Building Structural Audit Report', dept: 'Society / Rehab', authority: 'Licensed Structural Engineer', stage: 'Pre-IOD / Land', applicable: 'Mandatory Core', status: 'Approved', remarks: 'C-1 Category (Dilapidated) certified' },
  { id: 10, name: 'Occupants Eligibility List & Area Statement', dept: 'Society / Rehab', authority: 'Society / Architect', stage: 'Pre-IOD / Land', applicable: 'Mandatory Core', status: 'Approved', remarks: 'Annexure-A signed by members' },

  // Stage 2: Planning & Building Proposal
  { id: 11, name: 'Zoning & DP Remarks (DCPR 2034)', dept: 'BMC Building Proposal', authority: 'BMC DP Department', stage: 'Building Proposal', applicable: 'Mandatory Core', status: 'Approved', remarks: 'Residential R-Zone confirmed' },
  { id: 12, name: 'Road Line & Setback Remarks', dept: 'BMC Building Proposal', authority: 'BMC Roads Department', stage: 'Building Proposal', applicable: 'Mandatory Core', status: 'Approved', remarks: '18.3m Road setback marked' },
  { id: 13, name: 'DP Reservation Clearance (if applicable)', dept: 'BMC Building Proposal', authority: 'BMC / DP', stage: 'Building Proposal', applicable: 'Conditional (Plot)', status: 'Not Applicable', remarks: 'No DP reservation on plot' },
  { id: 14, name: 'FSI / TDR / Fungible Compensatory Approval', dept: 'BMC Building Proposal', authority: 'BMC Building Proposal', stage: 'Building Proposal', applicable: 'Mandatory Core', status: 'Approved', remarks: 'FSI 2.5 + TDR Loaded' },
  { id: 15, name: 'Intimation of Disapproval (IOD)', dept: 'BMC Building Proposal', authority: 'BMC EEBP', stage: 'Building Proposal', applicable: 'Mandatory Core', status: 'Approved', remarks: 'IOD issued with 58 conditions' },
  { id: 16, name: 'Initial Commencement Certificate (CC to Plinth)', dept: 'BMC Building Proposal', authority: 'BMC Building Proposal', stage: 'Building Proposal', applicable: 'Mandatory Core', status: 'Approved', remarks: 'Granted up to Plinth level' },
  { id: 17, name: 'Amended Building Plan Approval', dept: 'BMC Building Proposal', authority: 'BMC Building Proposal', stage: 'Building Proposal', applicable: 'Conditional (Height/Plot)', status: 'Under Scrutiny', remarks: 'Revision for additional 2 floors submitted' },

  // Stage 3: Technical & Statutory NOCs
  { id: 18, name: 'Provisional Fire NOC / Height Scrutiny', dept: 'Fire Brigade', authority: 'Mumbai Fire Brigade', stage: 'Statutory NOCs', applicable: 'Mandatory Core', status: 'Approved', remarks: 'Provisional Fire NOC for high-rise height' },
  { id: 19, name: 'Water Supply Remarks & Hydraulic Approval', dept: 'BMC Utilities', authority: 'BMC Hydraulic Engineer', stage: 'Statutory NOCs', applicable: 'Mandatory Core', status: 'Approved', remarks: 'Connection feasibility approved' },
  { id: 20, name: 'Sewerage / Drainage Scrutiny Remarks', dept: 'BMC Utilities', authority: 'BMC Sewerage Department', stage: 'Statutory NOCs', applicable: 'Mandatory Core', status: 'Approved', remarks: 'Main sewer line connection approved' },
  { id: 21, name: 'Storm Water Drain (SWD) Clearance', dept: 'BMC Utilities', authority: 'BMC SWD Department', stage: 'Statutory NOCs', applicable: 'Mandatory Core', status: 'Approved', remarks: 'Nallah/SWD setback verified' },
  { id: 22, name: 'Tree Authority Permission (Cut/Replant)', dept: 'BMC Utilities', authority: 'BMC Tree Authority', stage: 'Statutory NOCs', applicable: 'Mandatory Core', status: 'Approved', remarks: 'Permission to transplant 3 trees' },
  { id: 23, name: 'Environmental Clearance (SEIAA / EC)', dept: 'External Authorities', authority: 'SEIAA Maharashtra', stage: 'Statutory NOCs', applicable: 'Conditional (Height/Plot)', status: 'Not Applicable', remarks: 'BUA 19,500 sqm < 20,000 sqm threshold' },
  { id: 24, name: 'Airport Height NOC (AAI)', dept: 'External Authorities', authority: 'Airports Authority of India', stage: 'Statutory NOCs', applicable: 'Conditional (Height/Plot)', status: 'Approved', remarks: 'AAI clearance granted up to 75m AMSL' },
  { id: 25, name: 'Traffic & Parking Layout Remarks', dept: 'BMC Utilities', authority: 'BMC Traffic Department', stage: 'Statutory NOCs', applicable: 'Mandatory Core', status: 'Approved', remarks: 'Puzzle / Basement parking layout approved' },
  { id: 26, name: 'Lift Installation Permission & Layout', dept: 'BMC Utilities', authority: 'Electrical Inspectorate', stage: 'Statutory NOCs', applicable: 'Mandatory Core', status: 'Approved', remarks: 'High-speed passenger lift plan approved' },
  { id: 27, name: 'Electric Sub-Station / Power Supply NOC', dept: 'External Authorities', authority: 'BEST / Adani Electricity', stage: 'Statutory NOCs', applicable: 'Mandatory Core', status: 'Approved', remarks: 'Substation space allocated on ground' },
  { id: 28, name: 'Solid Waste Management (SWM) NOC', dept: 'BMC Utilities', authority: 'BMC SWM Department', stage: 'Statutory NOCs', applicable: 'Mandatory Core', status: 'Approved', remarks: 'Organic waste converter proposed' },
  { id: 29, name: 'Rainwater Harvesting & STP Compliance', dept: 'BMC Utilities', authority: 'BMC Environment / HE', stage: 'Statutory NOCs', applicable: 'Mandatory Core', status: 'Approved', remarks: 'Dual piping & RWH pit sanctioned' },

  // Stage 4: Demolition & Site Clearance
  { id: 30, name: 'Demolition Permission / Intimation', dept: 'BMC Building Proposal', authority: 'BMC Building Proposal', stage: 'Demolition', applicable: 'Mandatory Core', status: 'Approved', remarks: 'Demolition of existing structure completed' },
  { id: 31, name: 'Disconnection of Existing Electricity', dept: 'External Authorities', authority: 'Adani / BEST Electricity', stage: 'Demolition', applicable: 'Mandatory Core', status: 'Approved', remarks: 'All old meters disconnected' },
  { id: 32, name: 'Disconnection of Water & Sewerage', dept: 'BMC Utilities', authority: 'BMC Water / Sewerage', stage: 'Demolition', applicable: 'Mandatory Core', status: 'Approved', remarks: 'Old service lines plugged' },
  { id: 33, name: 'C&D Waste Disposal Plan Authorization', dept: 'BMC Utilities', authority: 'BMC SWM / Approved Recycler', stage: 'Demolition', applicable: 'Mandatory Core', status: 'Approved', remarks: 'Challan paid for 1,200 MT debris' },
  { id: 34, name: 'Excavation & Shoring Design Approval', dept: 'BMC Building Proposal', authority: 'Structural Consultant', stage: 'Demolition', applicable: 'Mandatory Core', status: 'Approved', remarks: 'Secant pile shoring design certified' },
  { id: 35, name: 'Road Cutting & Access Permission', dept: 'BMC Utilities', authority: 'BMC Roads / Traffic Police', stage: 'Demolition', applicable: 'Mandatory Core', status: 'Approved', remarks: 'Temporary site gate permission' },
  { id: 36, name: 'Labour Registration & BOCW Compliance', dept: 'Legal & Land', authority: 'MH Labour Dept', stage: 'Demolition', applicable: 'Mandatory Core', status: 'Approved', remarks: 'BOCW cess paid & registered' },
  { id: 37, name: 'MahaRERA Project Registration', dept: 'Legal & Land', authority: 'MahaRERA', stage: 'Demolition', applicable: 'Mandatory Core', status: 'Approved', remarks: 'MahaRERA Reg No: P51900048120' },

  // Stage 5: Construction & Stage Permissions
  { id: 38, name: 'Plinth Completion Certificate & Checking', dept: 'BMC Building Proposal', authority: 'BMC Survey / EEBP', stage: 'Construction', applicable: 'Mandatory Core', status: 'Approved', remarks: 'Plinth checked at +0.6m level' },
  { id: 39, name: 'Further CC up to 12th Floor', dept: 'BMC Building Proposal', authority: 'BMC Building Proposal', stage: 'Construction', applicable: 'Mandatory Core', status: 'Approved', remarks: 'CC extended for mid-rise floors' },
  { id: 40, name: 'Further CC for Upper Floors (13 to 20)', dept: 'BMC Building Proposal', authority: 'BMC Building Proposal', stage: 'Construction', applicable: 'Mandatory Core', status: 'Action Needed', remarks: 'Pending submission of compliance for Condition 34' },
  { id: 41, name: 'Structural Design Stability Certificate (Stage-wise)', dept: 'BMC Building Proposal', authority: 'Licensed Structural Engineer', stage: 'Construction', applicable: 'Mandatory Core', status: 'Under Scrutiny', remarks: 'Level 12–14 slab stability check' },

  // Stage 6: Completion & OC
  { id: 42, name: 'Final Fire NOC / Completion Clearance', dept: 'Fire Brigade', authority: 'Chief Fire Officer (CFO)', stage: 'Completion & OC', applicable: 'Mandatory Core', status: 'Action Needed', remarks: 'To be applied post fire pump installation' },
  { id: 43, name: 'Lift Operating License', dept: 'BMC Utilities', authority: 'Electrical Inspectorate', stage: 'Completion & OC', applicable: 'Mandatory Core', status: 'Action Needed', remarks: 'Inspection pending post lift erection' },
  { id: 44, name: 'Permanent Water Connection Approval', dept: 'BMC Utilities', authority: 'BMC Hydraulic Engineer', stage: 'Completion & OC', applicable: 'Mandatory Core', status: 'Action Needed', remarks: 'Final meter connection pending' },
  { id: 45, name: 'Permanent Sewer Connection Completion', dept: 'BMC Utilities', authority: 'BMC Sewerage Department', stage: 'Completion & OC', applicable: 'Mandatory Core', status: 'Action Needed', remarks: 'Chamber connection pending' },
  { id: 46, name: 'Building Completion Certificate (BCC)', dept: 'BMC Building Proposal', authority: 'Licensed Architect / Engineer', stage: 'Completion & OC', applicable: 'Mandatory Core', status: 'Action Needed', remarks: 'Prerequisite for OC application' },
  { id: 47, name: 'Occupation Certificate (Full OC / Part OC)', dept: 'BMC Building Proposal', authority: 'BMC Building Proposal', stage: 'Completion & OC', applicable: 'Mandatory Core', status: 'Action Needed', remarks: 'Target Gate: Pre-Possession Handover' },
];

export function statusToKanban(status: PANRCMStatus): PANRCMKanbanCol {
  if (status === 'Approved') return 'Approved';
  if (status === 'Under Scrutiny') return 'Scrutiny';
  if (status === 'Action Needed') return 'Remarks';
  return 'Draft';
}

const PROJECT_IDS = [
  'PRJ-SAMS-GV-001',
  'PRJ-MUM-WORLI-200',
  'PRJ-MUM-BANDRA-01',
  'PRJ-DEL-DLF-02',
  'PRJ-BLR-WHT-03',
  'PRJ-PUN-HIN-04',
  'PRJ-TAL-HUB',
];

export function buildInitialPANRCMApprovals(): PANRCMApproval[] {
  const all: PANRCMApproval[] = [];

  PROJECT_IDS.forEach((projectId) => {
    RAW_MASTER_APPROVALS.forEach((item) => {
      let status: PANRCMStatus = item.status;
      let applicable = item.applicable;
      let remarks = item.remarks;
      let authority = item.authority;

      // Project-specific realistic calibration
      if (projectId === 'PRJ-MUM-BANDRA-01') {
        if (item.id === 23) {
          status = 'Approved';
          applicable = 'Mandatory Core (Triggered)';
          remarks = 'BUA 57,599 sqm >= 20,000 sqm — SEIAA EC & CRZ-II Cleared';
        }
        if (item.id === 40) {
          status = 'Approved';
          remarks = 'Full CC up to 48th Floor active';
        }
        if (item.id === 42 || item.id === 46) {
          status = 'Under Scrutiny';
          remarks = 'CFO Final Fire & BCC pre-inspection scheduled';
        }
      } else if (projectId === 'PRJ-DEL-DLF-02') {
        authority = authority.replace('BMC', 'DTCP / GMDA').replace('Mumbai Fire Brigade', 'Haryana Fire Service');
        if (item.id === 23) {
          status = 'Approved';
          applicable = 'Mandatory Core (Triggered)';
          remarks = 'LEED Platinum & SEIAA Haryana EC active';
        }
        if (item.id === 40) {
          status = 'Under Scrutiny';
          remarks = 'Atrium structural steel clearance under review';
        }
      } else if (projectId === 'PRJ-BLR-WHT-03') {
        authority = authority.replace('BMC', 'BBMP').replace('MahaRERA', 'K-RERA');
        if (item.id >= 40 && item.id <= 45) {
          status = 'Approved';
          remarks = 'Cleared ahead of Tower B possession';
        }
        if (item.id === 46 || item.id === 47) {
          status = 'Under Scrutiny';
          remarks = 'BBMP Occupancy Certificate application filed';
        }
      } else if (projectId === 'PRJ-PUN-HIN-04') {
        authority = authority.replace('BMC', 'PMRDA');
        if (item.id === 17) {
          status = 'Action Needed';
          remarks = 'PMRDA revised hospital wing plan approval pending';
        }
      } else if (projectId === 'PRJ-TAL-HUB') {
        authority = authority.replace('BMC', 'MIDC');
        if (item.id >= 38 && item.id <= 46) {
          status = 'Approved';
          remarks = 'MIDC Factory & Batching Plant commissioning cleared';
        }
      }

      all.push({
        id: item.id,
        projectId,
        name: item.name,
        dept: item.dept,
        authority,
        stage: item.stage,
        applicable,
        status,
        kanbanCol: status === 'Approved' && item.id <= 16 ? 'Active' : statusToKanban(status),
        remarks,
      });
    });
  });

  return all;
}

export const INITIAL_PANRCM_CONFIGS: PANRCMRuleConfig[] = [
  {
    projectId: 'PRJ-SAMS-GV-001',
    authority: 'PMRDA (Pune)',
    category: 'Integrated Residential Township',
    heightMeters: 36,
    buaSqm: 88500,
    airportFunnel: 'No',
    basements: 1,
    currentPhase: 'Construction',
    treeClearance: 'Yes',
  },
  {
    projectId: 'PRJ-MUM-WORLI-200',
    authority: 'BMC / MCGM (Mumbai)',
    category: 'Private CHS Redevelopment',
    heightMeters: 68,
    buaSqm: 19500,
    airportFunnel: 'Yes',
    basements: 1,
    currentPhase: 'Construction',
    treeClearance: 'Yes',
  },
  {
    projectId: 'PRJ-MUM-BANDRA-01',
    authority: 'BMC / MCGM (Mumbai)',
    category: 'Greenfield High-Rise',
    heightMeters: 162,
    buaSqm: 57599,
    airportFunnel: 'Yes',
    basements: 3,
    currentPhase: 'Construction',
    treeClearance: 'Yes',
  },
  {
    projectId: 'PRJ-DEL-DLF-02',
    authority: 'DTCP / GMDA (Gurugram)',
    category: 'Grade-A IT Commercial',
    heightMeters: 108,
    buaSqm: 44593,
    airportFunnel: 'Yes',
    basements: 4,
    currentPhase: 'Construction',
    treeClearance: 'Yes',
  },
  {
    projectId: 'PRJ-BLR-WHT-03',
    authority: 'BBMP (Bengaluru)',
    category: 'Residential Twin Towers',
    heightMeters: 62,
    buaSqm: 26942,
    airportFunnel: 'No',
    basements: 2,
    currentPhase: 'OC Phase',
    treeClearance: 'Yes',
  },
  {
    projectId: 'PRJ-PUN-HIN-04',
    authority: 'PMRDA (Pune)',
    category: 'Mixed-Use Healthcare',
    heightMeters: 54,
    buaSqm: 18116,
    airportFunnel: 'No',
    basements: 2,
    currentPhase: 'Construction',
    treeClearance: 'No',
  },
  {
    projectId: 'PRJ-TAL-HUB',
    authority: 'MIDC (Navi Mumbai)',
    category: 'Industrial Fabrication & Yard',
    heightMeters: 18,
    buaSqm: 10219,
    airportFunnel: 'No',
    basements: 0,
    currentPhase: 'OC Phase',
    treeClearance: 'No',
  },
];

export const INITIAL_PANRCM_CHALLANS: PANRCMChallan[] = [
  {
    id: 'CHL-WOR-01',
    projectId: 'PRJ-MUM-WORLI-200',
    challanName: 'IOD Scrutiny Fee & Debris Deposit',
    authority: 'BMC Building Proposal G-South',
    amount: 1450000,
    paymentDate: '2026-02-12',
    status: 'Verified',
  },
  {
    id: 'CHL-WOR-02',
    projectId: 'PRJ-MUM-WORLI-200',
    challanName: 'Tree Authority Security Deposit',
    authority: 'BMC Tree Authority',
    amount: 320000,
    paymentDate: '2026-03-04',
    status: 'Verified',
  },
  {
    id: 'CHL-WOR-03',
    projectId: 'PRJ-MUM-WORLI-200',
    challanName: 'Development Cess & Fungible FSI Premium',
    authority: 'BMC Treasury',
    amount: 21850000,
    paymentDate: '2026-04-18',
    status: 'Verified',
  },
  {
    id: 'CHL-WOR-04',
    projectId: 'PRJ-MUM-WORLI-200',
    challanName: 'Fire Scrutiny Charge & Water Connection Fee',
    authority: 'Mumbai Fire Brigade / HE',
    amount: 875000,
    paymentDate: '2026-06-10',
    status: 'Pending Auth Receipt',
  },
  {
    id: 'CHL-BND-01',
    projectId: 'PRJ-MUM-BANDRA-01',
    challanName: 'CRZ-II & High-Rise FSI Premium Tranche',
    authority: 'BMC Treasury / MCZMA',
    amount: 46500000,
    paymentDate: '2025-03-14',
    status: 'Verified',
  },
  {
    id: 'CHL-BND-02',
    projectId: 'PRJ-MUM-BANDRA-01',
    challanName: 'CFO Final Fire Pump Inspection Fee',
    authority: 'Mumbai Fire Brigade',
    amount: 1240000,
    paymentDate: '2026-10-02',
    status: 'Pending Auth Receipt',
  },
];

export const INITIAL_PANRCM_RENEWALS: PANRCMRenewal[] = [
  {
    id: 'REN-WOR-01',
    projectId: 'PRJ-MUM-WORLI-200',
    title: 'Commencement Certificate (CC) Extension',
    issuedDate: '2025-12-15',
    expiryDate: '2026-12-14',
    daysRemaining: 26,
    severity: 'critical',
  },
  {
    id: 'REN-WOR-02',
    projectId: 'PRJ-MUM-WORLI-200',
    title: 'Fire Provisional NOC (68m Tower)',
    issuedDate: '2025-11-20',
    expiryDate: '2027-01-22',
    daysRemaining: 65,
    severity: 'warning',
  },
  {
    id: 'REN-WOR-03',
    projectId: 'PRJ-MUM-WORLI-200',
    title: 'BOCW Labour Registration & Cess Cert',
    issuedDate: '2026-01-01',
    expiryDate: '2027-09-25',
    daysRemaining: 310,
    severity: 'valid',
  },
  {
    id: 'REN-BND-01',
    projectId: 'PRJ-MUM-BANDRA-01',
    title: 'Mumbai Fire Brigade BCC Pre-Witness',
    issuedDate: '2026-01-10',
    expiryDate: '2026-12-18',
    daysRemaining: 30,
    severity: 'critical',
  },
  {
    id: 'REN-BND-02',
    projectId: 'PRJ-MUM-BANDRA-01',
    title: 'MahaRERA Quarterly Escrow Form-3',
    issuedDate: '2026-07-01',
    expiryDate: '2027-01-15',
    daysRemaining: 58,
    severity: 'warning',
  },
];
