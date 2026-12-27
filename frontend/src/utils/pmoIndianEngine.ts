import {
  IndianProjectTypeCoeff,
  IndianRegionFactor,
  MilestoneGate,
  PlanningCoefficients,
  Project,
  WBSPhase,
} from '../types/erp';

export const DEFAULT_INDIAN_PROJECT_TYPES: Record<string, IndianProjectTypeCoeff> = {
  'Luxury High-Rise Residential Tower': {
    base: 10,
    perFloor: 0.55,
    perBasement: 2.2,
    perK: 0.12,
    min: 16,
    max: 60,
    costPerSqmINR: 48500,
    weights: [5, 10, 12, 11, 24, 12, 10, 8, 4, 4],
  },
  'Ultra-Luxury Waterfront Skyscraper': {
    base: 12,
    perFloor: 0.6,
    perBasement: 2.5,
    perK: 0.11,
    min: 18,
    max: 66,
    costPerSqmINR: 78000,
    weights: [4, 10, 10, 12, 24, 14, 11, 8, 4, 3],
  },
  'Commercial / IT Park Tower': {
    base: 10,
    perFloor: 0.58,
    perBasement: 2.2,
    perK: 0.1,
    min: 14,
    max: 60,
    costPerSqmINR: 54000,
    weights: [4, 6, 10, 7, 25, 12, 17, 11, 4, 4],
  },
  'Mixed-Use Urban Development': {
    base: 11,
    perFloor: 0.6,
    perBasement: 2.2,
    perK: 0.1,
    min: 16,
    max: 66,
    costPerSqmINR: 52000,
    weights: [4, 6, 10, 7, 25, 11, 16, 12, 4, 5],
  },
  'Villa / Plotted Township': {
    base: 6,
    perFloor: 1.0,
    perBasement: 1.0,
    perK: 0.2,
    min: 8,
    max: 40,
    costPerSqmINR: 34000,
    weights: [5, 3, 7, 2, 29, 5, 13, 21, 10, 5],
  },
  'Industrial Warehouse / MIDC Logistics Hub': {
    base: 5,
    perFloor: 1.0,
    perBasement: 1.0,
    perK: 0.1,
    min: 6,
    max: 30,
    costPerSqmINR: 22000,
    weights: [5, 4, 14, 2, 37, 6, 12, 6, 10, 4],
  },
  'Hospital / Medical Hub': {
    base: 14,
    perFloor: 0.68,
    perBasement: 2.4,
    perK: 0.09,
    min: 20,
    max: 72,
    costPerSqmINR: 88000,
    weights: [4, 5, 8, 6, 22, 8, 25, 13, 4, 5],
  },
  'Institutional / University Campus': {
    base: 8,
    perFloor: 0.75,
    perBasement: 1.5,
    perK: 0.15,
    min: 10,
    max: 40,
    costPerSqmINR: 42000,
    weights: [4, 4, 10, 4, 28, 8, 15, 15, 8, 4],
  },
  'Hotel / Hospitality': {
    base: 12,
    perFloor: 0.65,
    perBasement: 2.2,
    perK: 0.1,
    min: 18,
    max: 66,
    costPerSqmINR: 68000,
    weights: [4, 5, 9, 6, 23, 9, 17, 18, 5, 4],
  },
  'Infrastructure / Metro & Roads': {
    base: 6,
    perFloor: 0,
    perBasement: 0,
    perK: 0.08,
    min: 8,
    max: 48,
    costPerSqmINR: 14500,
    weights: [5, 9, 14, 0, 32, 0, 8, 0, 27, 5],
  },
};

export const DEFAULT_INDIAN_REGION_FACTORS: Record<string, IndianRegionFactor> = {
  Mumbai: { factor: 1.05, permitMonths: 3.0, authority: 'BMC / MCGM & MahaRERA' },
  'Navi Mumbai': { factor: 1.0, permitMonths: 2.2, authority: 'CIDCO / NMMC & MahaRERA' },
  Gurugram: { factor: 1.02, permitMonths: 2.5, authority: 'DTCP / GMDA & HRERA' },
  Bengaluru: { factor: 1.01, permitMonths: 2.0, authority: 'BBMP / BDA & KRERA' },
  Pune: { factor: 1.0, permitMonths: 2.2, authority: 'PMC / PMRDA & MahaRERA' },
  Hyderabad: { factor: 0.98, permitMonths: 1.8, authority: 'GHMC / HMDA & TSRERA' },
  Chennai: { factor: 1.01, permitMonths: 2.2, authority: 'CMDA / GCC & TNRERA' },
  Ahmedabad: { factor: 0.97, permitMonths: 1.5, authority: 'AMC / AUDA & GujRERA' },
};

export const DEFAULT_INDIAN_GRADES: Record<'Standard' | 'Premium' | 'Luxury', number> = {
  Standard: 1.0,
  Premium: 1.1,
  Luxury: 1.2,
};

export const DEFAULT_INDIAN_COEFFICIENTS: PlanningCoefficients = {
  monsoonSlowdownPct: 14,
  festiveMigrationPct: 11,
  monsoonMonths: 4,
  festiveMonths: 1,
  workDaysPerWeek: 6,
  grades: { ...DEFAULT_INDIAN_GRADES },
  regionFactors: { ...DEFAULT_INDIAN_REGION_FACTORS },
  projectTypes: JSON.parse(JSON.stringify(DEFAULT_INDIAN_PROJECT_TYPES)),
  permitLeadTimes: [
    { city: 'Mumbai (BMC / MCGM)', authority: 'Brihanmumbai Municipal Corp', leadMonths: 3.0 },
    { city: 'Gurugram (DTCP / GMDA)', authority: 'Dept of Town & Country Planning', leadMonths: 2.5 },
    { city: 'Bengaluru (BBMP / BDA)', authority: 'Bruhat Bengaluru Mahanagara Palike', leadMonths: 2.0 },
    { city: 'Pune (PMC / PMRDA)', authority: 'Pune Metropolitan Region Dev Auth', leadMonths: 2.2 },
    { city: 'Navi Mumbai (CIDCO)', authority: 'City & Industrial Dev Corp', leadMonths: 2.2 },
  ],
};

export interface IndianWBSPhaseTemplate {
  wbsCode: string;
  name: string;
  startPct: number;
  finishPct: number;
  predecessorCodes: string[];
  owner: string;
  isCritical: boolean;
}

export const INDIAN_WBS_PHASES_TEMPLATE: IndianWBSPhaseTemplate[] = [
  {
    wbsCode: '1.0',
    name: 'Design, BMC/Municipal IOD-CC Approvals & Mobilisation',
    startPct: 0,
    finishPct: 10,
    predecessorCodes: [],
    owner: 'PMO & Liasoning',
    isCritical: true,
  },
  {
    wbsCode: '2.0',
    name: 'Diaphragm Wall, Shoring & Deep Excavation',
    startPct: 8,
    finishPct: 20,
    predecessorCodes: ['1.0'],
    owner: 'Geotech & Site Civil',
    isCritical: true,
  },
  {
    wbsCode: '3.0',
    name: 'Bored Cast-in-Situ Piling & M50/M60 Raft Foundation',
    startPct: 14,
    finishPct: 30,
    predecessorCodes: ['2.0'],
    owner: 'Structural Lead',
    isCritical: true,
  },
  {
    wbsCode: '4.0',
    name: 'Basement, Podium & Plinth CC Substructure',
    startPct: 26,
    finishPct: 40,
    predecessorCodes: ['3.0'],
    owner: 'Site Civil Lead',
    isCritical: true,
  },
  {
    wbsCode: '5.0',
    name: 'Superstructure RCC (Mivan / Core & Slab Cycle)',
    startPct: 34,
    finishPct: 70,
    predecessorCodes: ['4.0', '3.0'],
    owner: 'Project Manager',
    isCritical: true,
  },
  {
    wbsCode: '6.0',
    name: 'Unitized Facade, Glazing & Terrace Waterproofing',
    startPct: 56,
    finishPct: 84,
    predecessorCodes: ['5.0'],
    owner: 'Facade Package Lead',
    isCritical: false,
  },
  {
    wbsCode: '7.0',
    name: 'MEP – HVAC, Fire Fighting (NBC), Lifts & ELV Risers',
    startPct: 40,
    finishPct: 90,
    predecessorCodes: ['5.0'],
    owner: 'MEP Chief Engineer',
    isCritical: true,
  },
  {
    wbsCode: '8.0',
    name: 'Internal Blockwork, Marble Flooring & Joinery Fit-out',
    startPct: 58,
    finishPct: 94,
    predecessorCodes: ['5.0'],
    owner: 'Finishing Manager',
    isCritical: false,
  },
  {
    wbsCode: '9.0',
    name: 'External Infra, STP & State DISCOM (BEST/MSEDCL/BESCOM)',
    startPct: 78,
    finishPct: 96,
    predecessorCodes: ['6.0'],
    owner: 'Utilities Lead',
    isCritical: true,
  },
  {
    wbsCode: '10.0',
    name: 'CFO Final Fire NOC, Municipal OC & RERA Handover',
    startPct: 90,
    finishPct: 100,
    predecessorCodes: ['7.0', '8.0', '9.0'],
    owner: 'Project Director',
    isCritical: true,
  },
];

export function hydratePlanningCoefficients(raw?: Partial<PlanningCoefficients> | null): PlanningCoefficients {
  return {
    monsoonSlowdownPct: raw?.monsoonSlowdownPct ?? DEFAULT_INDIAN_COEFFICIENTS.monsoonSlowdownPct,
    festiveMigrationPct: raw?.festiveMigrationPct ?? DEFAULT_INDIAN_COEFFICIENTS.festiveMigrationPct,
    monsoonMonths: raw?.monsoonMonths ?? DEFAULT_INDIAN_COEFFICIENTS.monsoonMonths,
    festiveMonths: raw?.festiveMonths ?? DEFAULT_INDIAN_COEFFICIENTS.festiveMonths,
    workDaysPerWeek: raw?.workDaysPerWeek ?? DEFAULT_INDIAN_COEFFICIENTS.workDaysPerWeek,
    grades: { ...DEFAULT_INDIAN_GRADES, ...(raw?.grades || {}) },
    regionFactors: { ...DEFAULT_INDIAN_REGION_FACTORS, ...(raw?.regionFactors || {}) },
    projectTypes: {
      ...JSON.parse(JSON.stringify(DEFAULT_INDIAN_PROJECT_TYPES)),
      ...(raw?.projectTypes || {}),
    },
    permitLeadTimes:
      raw?.permitLeadTimes && raw.permitLeadTimes.length > 0
        ? raw.permitLeadTimes
        : DEFAULT_INDIAN_COEFFICIENTS.permitLeadTimes,
  };
}

export function resolveProjectTypeCoeff(
  projectType: string,
  coeff: PlanningCoefficients
): IndianProjectTypeCoeff {
  const map = coeff.projectTypes || DEFAULT_INDIAN_PROJECT_TYPES;
  if (map[projectType]) return map[projectType];
  const lower = (projectType || '').toLowerCase();
  if (lower.includes('waterfront') || lower.includes('skyscraper')) {
    return map['Ultra-Luxury Waterfront Skyscraper'] || Object.values(map)[0];
  }
  if (lower.includes('commercial') || lower.includes('it park') || lower.includes('office')) {
    return map['Commercial / IT Park Tower'] || Object.values(map)[0];
  }
  if (lower.includes('hospital') || lower.includes('medical')) {
    return map['Hospital / Medical Hub'] || Object.values(map)[0];
  }
  if (lower.includes('warehouse') || lower.includes('logistics') || lower.includes('yard')) {
    return map['Industrial Warehouse / MIDC Logistics Hub'] || Object.values(map)[0];
  }
  if (lower.includes('mixed')) {
    return map['Mixed-Use Urban Development'] || Object.values(map)[0];
  }
  if (lower.includes('villa') || lower.includes('township')) {
    return map['Villa / Plotted Township'] || Object.values(map)[0];
  }
  if (lower.includes('hotel')) {
    return map['Hotel / Hospitality'] || Object.values(map)[0];
  }
  if (lower.includes('infra') || lower.includes('road')) {
    return map['Infrastructure / Metro & Roads'] || Object.values(map)[0];
  }
  return map['Luxury High-Rise Residential Tower'] || Object.values(map)[0];
}

export function inferFloorsAndBasements(project: Project): { floors: number; basements: number } {
  if (typeof project.floors === 'number' && typeof project.basements === 'number') {
    return { floors: project.floors, basements: project.basements };
  }
  const cfg = project.configuration || '';
  const baseMatch = cfg.match(/(\d+)\s*B/i);
  const gPlusMatch = cfg.match(/G\s*\+\s*(\d+)/i);
  const floorsMatch = cfg.match(/(\d+)\s*Floors?/i);
  const basements =
    typeof project.basements === 'number'
      ? project.basements
      : baseMatch
      ? Number(baseMatch[1])
      : /\bB\+/i.test(cfg)
      ? 1
      : 0;
  const floors =
    typeof project.floors === 'number'
      ? project.floors
      : floorsMatch
      ? Number(floorsMatch[1])
      : gPlusMatch
      ? Number(gPlusMatch[1]) + 1
      : 15;
  return { floors, basements };
}

export function computeIndianDuration(
  params: {
    type: string;
    region?: string;
    city?: string;
    buaSqM: number;
    floors: number;
    basements: number;
    grade?: 'Standard' | 'Premium' | 'Luxury';
    workDaysPerWeek?: number;
  },
  rawCoeff: PlanningCoefficients
): number {
  const coeff = hydratePlanningCoefficients(rawCoeff);
  const t = resolveProjectTypeCoeff(params.type, coeff);
  const regions = coeff.regionFactors || DEFAULT_INDIAN_REGION_FACTORS;
  const regKey = params.region || params.city || 'Mumbai';
  const r = regions[regKey] || regions.Mumbai;
  const monsoonMonths = coeff.monsoonMonths ?? 4;
  const festiveMonths = coeff.festiveMonths ?? 1;
  const uplift =
    1 +
    ((monsoonMonths * coeff.monsoonSlowdownPct) / 100 +
      (festiveMonths * coeff.festiveMigrationPct) / 100) /
      12;
  const gradeMult = (coeff.grades || DEFAULT_INDIAN_GRADES)[params.grade || 'Standard'] || 1;
  const wd = params.workDaysPerWeek || coeff.workDaysPerWeek || 6;
  const raw =
    t.base +
    t.perFloor * (params.floors || 0) +
    t.perBasement * (params.basements || 0) +
    t.perK * ((params.buaSqM || 0) / 1000);
  const dur = raw * r.factor * uplift * (1 + (gradeMult - 1) * 0.4) * (6 / Math.max(5, wd)) + r.permitMonths;
  return Math.round(Math.min(t.max, Math.max(t.min, dur)));
}

export function computeIndianProjectBAC(
  buaSqM: number,
  projectType: string,
  rawCoeff: PlanningCoefficients
): number {
  const coeff = hydratePlanningCoefficients(rawCoeff);
  const t = resolveProjectTypeCoeff(projectType, coeff);
  return Math.round((buaSqM || 0) * t.costPerSqmINR);
}

export function isoMonthDate(startISO: string, monthOffset: number, endOfMonth = false): string {
  if (!startISO) return '';
  const parts = startISO.split('-').map(Number);
  if (parts.length < 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) return '';
  const wholeOffset = Math.trunc(monthOffset);
  const fracOffset = monthOffset - wholeOffset;
  const d = new Date(parts[0], parts[1] - 1 + wholeOffset + (endOfMonth ? 1 : 0), endOfMonth ? 0 : 1);
  if (Math.abs(fracOffset) > 0.02) {
    d.setDate(d.getDate() + Math.round(fracOffset * 30));
  }
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function dateToMonthCoord(projectStartISO: string, dateISO: string, isFinish = false): number {
  if (!projectStartISO || !dateISO) return 1;
  const s = projectStartISO.split('-').map(Number);
  const t = dateISO.split('-').map(Number);
  if (s.length < 2 || t.length < 2 || s.some(Number.isNaN) || t.some(Number.isNaN)) return 1;
  const sy = s[0];
  const sm = s[1];
  const sd = s[2] || 1;
  const ty = t[0];
  const tm = t[1];
  const td = t[2] || 1;
  const daysInTargetMonth = new Date(ty, tm, 0).getDate() || 30;
  const monthDiff = (ty - sy) * 12 + (tm - sm);

  if (!isFinish) {
    const dayFrac = (td - sd) / daysInTargetMonth;
    return Math.max(1, Number((1 + monthDiff + dayFrac).toFixed(2)));
  }

  // Inverse of isoMonthDate(projStart, finishAxis - 1, true) when date is end of month
  if (td >= daysInTargetMonth - 1) {
    return Math.max(1.5, Number((1 + monthDiff).toFixed(2)));
  }
  const dayFrac = td / daysInTargetMonth;
  return Math.max(1.5, Number((1 + monthDiff + dayFrac).toFixed(2)));
}

export function syncWBSPhaseDates(
  phase: WBSPhase,
  projectStartISO?: string,
  workDaysPerWeek = 6,
  preferDates = false
): WBSPhase {
  let startMonth = Math.max(1, Number(phase.startMonth) || 1);
  let durationMonths = Math.max(0.5, Number(phase.durationMonths) || 1);
  let startDate = phase.startDate;
  let finishDate = phase.finishDate;

  if (preferDates && projectStartISO && startDate) {
    startMonth = dateToMonthCoord(projectStartISO, startDate, false);
    if (finishDate) {
      const finCoord = dateToMonthCoord(projectStartISO, finishDate, true);
      durationMonths = Math.max(0.5, Number((finCoord - startMonth).toFixed(2)));
    }
  } else if (projectStartISO) {
    startDate = isoMonthDate(projectStartISO, startMonth - 1, false);
    finishDate = isoMonthDate(projectStartISO, startMonth + durationMonths - 1, true);
  }

  const workingDays = Math.max(1, Math.round(durationMonths * workDaysPerWeek * 4.345));
  return {
    ...phase,
    startMonth,
    durationMonths,
    startDate,
    finishDate,
    workingDays,
  };
}

export function syncMilestoneDates(
  gate: MilestoneGate,
  projectStartISO?: string,
  preferDates = false
): MilestoneGate {
  let baselineMonth = Math.max(1, Number(gate.baselineMonth) || 1);
  let forecastMonth = Math.max(1, Number(gate.forecastMonth) || baselineMonth);
  let targetDate = gate.targetDate;
  let forecastDate = gate.forecastDate;

  if (preferDates && projectStartISO) {
    if (targetDate) {
      baselineMonth = Math.max(1, Number(dateToMonthCoord(projectStartISO, targetDate, true).toFixed(1)));
    } else {
      targetDate = isoMonthDate(projectStartISO, Math.max(0, baselineMonth - 1), true);
    }
    if (forecastDate) {
      forecastMonth = Math.max(1, Number(dateToMonthCoord(projectStartISO, forecastDate, true).toFixed(1)));
    } else {
      forecastDate = isoMonthDate(projectStartISO, Math.max(0, forecastMonth - 1), true);
    }
  } else if (projectStartISO) {
    targetDate = isoMonthDate(projectStartISO, Math.max(0, baselineMonth - 1), true);
    forecastDate = isoMonthDate(projectStartISO, Math.max(0, forecastMonth - 1), true);
  }

  return {
    ...gate,
    baselineMonth,
    forecastMonth,
    targetDate,
    forecastDate,
  };
}

export function formatDisplayDate(isoDate?: string): string {
  if (!isoDate) return '';
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function monthLabelShort(m: number, startDate?: string): string {
  if (!startDate) return `M${m}`;
  const [y, mo] = startDate.split('-').map(Number);
  if (!y || !mo) return `M${m}`;
  const label = new Date(y, mo - 1 + (m - 1), 1).toLocaleString('en-IN', {
    month: 'short',
    year: '2-digit',
  });
  return `M${m} · ${label}`;
}

export function buildIndianBenchmarkWBS(
  project: Project,
  rawCoeff: PlanningCoefficients,
  preserveZeroProgress = false
): WBSPhase[] {
  const coeff = hydratePlanningCoefficients(rawCoeff);
  const t = resolveProjectTypeCoeff(project.type, coeff);
  const { basements } = inferFloorsAndBasements(project);
  const D = Math.max(6, project.durationMonths || 24);
  const wk = project.workDaysPerWeek || coeff.workDaysPerWeek || 6;

  const weights = t.weights.slice(0, 10);
  while (weights.length < 10) weights.push(5);
  if (basements <= 0) weights[3] = 0;

  const weightSum = weights.reduce((a, b) => a + b, 0) || 1;
  const presentCodes = INDIAN_WBS_PHASES_TEMPLATE.filter((_, idx) => weights[idx] > 0).map(
    (tpl) => tpl.wbsCode
  );
  const codeToId = new Map<string, string>();
  INDIAN_WBS_PHASES_TEMPLATE.forEach((tpl, idx) => {
    codeToId.set(tpl.wbsCode, `WBS-${project.id}-${idx + 1}`);
  });

  const cm = project.currentMonth || 1;
  const phases: WBSPhase[] = [];

  INDIAN_WBS_PHASES_TEMPLATE.forEach((tpl, idx) => {
    if (weights[idx] <= 0) return;
    const finishMonth = Math.min(D, Math.max(2, Math.ceil((tpl.finishPct / 100) * D)));
    const startMonth = Math.max(1, Math.min(Math.floor((tpl.startPct / 100) * D) || 1, finishMonth - 1));
    const durationMonths = Math.max(1, finishMonth - startMonth);
    const weightPct = Number(((weights[idx] / weightSum) * 100).toFixed(1));

    let progress = 0;
    if (!preserveZeroProgress) {
      if (cm >= finishMonth) progress = 100;
      else if (cm > startMonth) {
        progress = Math.min(95, Math.max(5, Math.round(((cm - startMonth) / durationMonths) * 100)));
      }
    }

    const status: WBSPhase['status'] =
      progress === 100 ? 'Completed' : progress > 0 ? 'In Progress' : 'Planned';

    const predIds = tpl.predecessorCodes
      .filter((code) => presentCodes.includes(code))
      .map((code) => codeToId.get(code)!)
      .filter(Boolean);

    phases.push({
      id: codeToId.get(tpl.wbsCode)!,
      projectId: project.id,
      wbsCode: tpl.wbsCode,
      name: tpl.name,
      startMonth,
      durationMonths,
      progress,
      weightPct,
      isCritical: tpl.isCritical,
      predecessorIds: predIds,
      owner: tpl.owner,
      status,
      startDate: project.startDate ? isoMonthDate(project.startDate, startMonth - 1) : undefined,
      finishDate: project.startDate ? isoMonthDate(project.startDate, finishMonth - 1, true) : undefined,
      workingDays: Math.round(durationMonths * wk * 4.345),
    });
  });

  if (phases.length > 0) {
    const sumW = phases.reduce((s, p) => s + p.weightPct, 0);
    const drift = Number((100 - sumW).toFixed(1));
    phases[phases.length - 1].weightPct = Number((phases[phases.length - 1].weightPct + drift).toFixed(1));
  }

  return phases;
}

export function buildIndianMilestones(project: Project, phases: WBSPhase[]): MilestoneGate[] {
  const D = Math.max(6, project.durationMonths || 24);
  const cm = project.currentMonth || 1;
  const defs: Array<{ code: string; title: string; wbsCode: string; offset: number; note?: string }> = [
    {
      code: 'G1',
      title: 'Municipal IOD/CC Permit & Provisional Fire NOC',
      wbsCode: '1.0',
      offset: 0,
      note: 'Statutory pre-commencement clearance',
    },
    {
      code: 'G2',
      title: 'Shoring, Diaphragm Wall & Excavation Complete',
      wbsCode: '2.0',
      offset: 0,
    },
    {
      code: 'G3',
      title: 'Piling & M50/M60 Raft Foundation Pour Complete',
      wbsCode: '3.0',
      offset: 0,
      note: 'IS 456:2000 28-day cube sign-off',
    },
    {
      code: 'G4',
      title: 'Basement & Plinth CC Certificate',
      wbsCode: '4.0',
      offset: 0,
      note: 'Municipal Plinth Checking NOC',
    },
    {
      code: 'G5',
      title: 'Superstructure RCC Top-Out Complete',
      wbsCode: '5.0',
      offset: 0,
      note: 'MahaRERA Escrow Tranche Gate',
    },
    {
      code: 'G6',
      title: 'Facade Glazing & Building Envelope Weather-Tight',
      wbsCode: '6.0',
      offset: 0,
    },
    {
      code: 'G7',
      title: 'MEP Risers & State Utility Substation Energised',
      wbsCode: '7.0',
      offset: 0,
      note: 'BEST / MSEDCL / BESCOM / DHBVN HT Feed',
    },
    {
      code: 'G8',
      title: 'Internal Finishes & PWD Lift Safety Inspection',
      wbsCode: '8.0',
      offset: 0,
    },
    {
      code: 'G9',
      title: 'Chief Fire Officer (CFO) Final Fire NOC Passed',
      wbsCode: '10.0',
      offset: -1,
      note: '16-bar hydrotest witness & smoke extraction',
    },
    {
      code: 'G10',
      title: 'Municipal Occupation Certificate (OC) & RERA Handover',
      wbsCode: '10.0',
      offset: 0,
      note: 'Final OC + RERA Form-4 Engineer Cert',
    },
  ];

  const gates: MilestoneGate[] = [];
  defs.forEach((d, idx) => {
    const phase = phases.find((ph) => ph.wbsCode === d.wbsCode);
    if (!phase) return;
    const phaseEnd = Math.min(D, phase.startMonth + phase.durationMonths);
    const baselineMonth = Math.max(1, Math.min(D, phaseEnd + d.offset));
    gates.push({
      id: `MS-${project.id}-${idx + 1}`,
      projectId: project.id,
      code: d.code,
      title: d.title,
      baselineMonth,
      forecastMonth: baselineMonth,
      status: baselineMonth < cm ? 'Completed' : 'On-Track',
      contractPenaltyNote: d.note,
      phaseId: phase.id,
      targetDate: project.startDate ? isoMonthDate(project.startDate, baselineMonth - 1, true) : undefined,
    });
  });

  return gates;
}

export function computePlannedPctAtMonth(phases: WBSPhase[], month: number): number {
  if (phases.length === 0) return 0;
  let acc = 0;
  const totalWeight = phases.reduce((s, p) => s + p.weightPct, 0) || 100;
  phases.forEach((p) => {
    const finish = p.startMonth + Math.max(1, p.durationMonths);
    if (month >= finish) {
      acc += p.weightPct;
    } else if (month > p.startMonth) {
      acc += p.weightPct * ((month - p.startMonth) / Math.max(1, p.durationMonths));
    }
  });
  return Math.min(100, Number(((acc / totalWeight) * 100).toFixed(1)));
}

export function computeActualCumulativePct(phases: WBSPhase[], fallbackProgress = 0): number {
  if (phases.length === 0) return fallbackProgress;
  const totalWeight = phases.reduce((s, p) => s + p.weightPct, 0);
  if (totalWeight <= 0) return fallbackProgress;
  const sum = phases.reduce((s, p) => s + (p.progress * p.weightPct) / totalWeight, 0);
  return Math.min(100, Number(sum.toFixed(1)));
}

export function computeScheduleSlipDays(
  phases: WBSPhase[],
  currentMonth: number,
  actualPct: number
): number {
  if (phases.length === 0) return 0;
  let mAt = 0;
  while (mAt < currentMonth && computePlannedPctAtMonth(phases, mAt + 0.1) < actualPct) {
    mAt += 0.1;
  }
  return Math.round((currentMonth - mAt) * 30.4);
}

export function buildDynamicSCurve(
  project: Project,
  phases: WBSPhase[],
  bacINR: number
): Array<{
  monthIndex: number;
  periodDate: string;
  monthLabel: string;
  plannedPct: number;
  actualPct: number | null;
  plannedCostCr: number;
  actualCostCr: number | null;
}> {
  const maxPhaseEnd = phases.reduce(
    (mx, p) => Math.max(mx, Math.ceil((Number(p.startMonth) || 1) + Math.max(0.5, Number(p.durationMonths) || 1))),
    0
  );
  const totalMonths = Math.max(6, project.durationMonths || 24, maxPhaseEnd);
  const cm = Math.max(1, Math.min(totalMonths, project.currentMonth || 1));
  const actualNow = computeActualCumulativePct(phases, project.progress);
  const bacCr = bacINR / 1e7;
  const actualCostCrNow = (project.actualCost || 0) / 1e7;
  const rows: Array<{
    monthIndex: number;
    periodDate: string;
    monthLabel: string;
    plannedPct: number;
    actualPct: number | null;
    plannedCostCr: number;
    actualCostCr: number | null;
  }> = [];

  for (let m = 1; m <= totalMonths; m++) {
    const plannedPct = Math.round(computePlannedPctAtMonth(phases, m));
    const plannedCostCr = Number(((plannedPct / 100) * bacCr).toFixed(2));
    let actualPct: number | null = null;
    let actualCostCr: number | null = null;

    if (m <= cm) {
      if (m === cm) {
        actualPct = Math.round(actualNow);
        actualCostCr = Number(actualCostCrNow.toFixed(2));
      } else {
        // Interpolate earned progress smoothly along actual curve up to currentMonth
        const plannedAtM = computePlannedPctAtMonth(phases, m);
        const plannedAtNow = Math.max(1, computePlannedPctAtMonth(phases, cm));
        const ratio = actualNow / plannedAtNow;
        actualPct = Math.min(100, Math.round(plannedAtM * ratio));
        actualCostCr = Number(((m / cm) * actualCostCrNow).toFixed(2));
      }
    }

    rows.push({
      monthIndex: m,
      periodDate: project.startDate ? isoMonthDate(project.startDate, m - 1, true) : '',
      monthLabel: monthLabelShort(m, project.startDate),
      plannedPct,
      actualPct,
      plannedCostCr,
      actualCostCr,
    });
  }
  return rows;
}

export function buildIndianExecutiveNarrative(
  project: Project,
  metrics: {
    actualPct: number;
    plannedPct: number;
    spi: number;
    bacINR: number;
    riskLabel: string;
  }
): string {
  const { floors, basements } = inferFloorsAndBasements(project);
  const region = project.region || project.city || 'Mumbai';
  const forecastEnd = project.startDate
    ? formatDisplayDate(isoMonthDate(project.startDate, project.durationMonths - 1, true))
    : project.targetDate;

  let seasonalNote = '';
  if (project.startDate) {
    const parts = project.startDate.split('-').map(Number);
    if (parts[1]) {
      const calMonth = ((parts[1] - 1 + (project.currentMonth - 1)) % 12) + 1;
      if (calMonth >= 6 && calMonth <= 9) {
        seasonalNote =
          ' Southwest Monsoon window (Jun–Sep) is active: enforce pit dewatering pumps, crane anemometer cutoffs (>45 km/h), and waterproofed curing schedules.';
      } else if (calMonth === 10 || calMonth === 11) {
        seasonalNote =
          ' Festive labour migration window (Diwali / Chhath) is active: lock gang retention incentives and pre-stock Fe 550D rebar / AAC blocks on yard.';
      } else if (calMonth === 4 || calMonth === 5) {
        seasonalNote =
          ' Peak summer heat (>40°C) window is active: schedule M50/M60 RMC slab pours at night with chilled water/retarder admixtures per IS 456:2000.';
      }
    }
  }

  const bacCr = `₹${(metrics.bacINR / 1e7).toFixed(2)} Cr`;
  return (
    `${project.name} (${region}) — ${project.type} (${floors} Floors${
      basements > 0 ? ` + ${basements} Basement` : ''
    }), ${project.buaSqM.toLocaleString('en-IN')} sq.m BUA. Target duration ${
      project.durationMonths
    } months` +
    `${project.startDate ? `, start ${formatDisplayDate(project.startDate)}, forecast completion ${forecastEnd}` : ''}. ` +
    `As of Month ${project.currentMonth}: actual ${metrics.actualPct.toFixed(
      1
    )}% vs planned ${metrics.plannedPct.toFixed(1)}% (SPI ${metrics.spi.toFixed(
      2
    )}, ${metrics.riskLabel.toLowerCase()}). BAC ${bacCr}.${seasonalNote} ` +
    `Critical statutory gates: Municipal IOD/CC & Plinth verification, Chief Fire Officer (CFO) NOC, State DISCOM HT Substation energisation, RERA QPR escrow certification, and final Occupation Certificate (OC).`
  );
}
