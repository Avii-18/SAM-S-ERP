import * as XLSX from 'xlsx';
import {
  AssetRecord,
  BOQItem,
  CampAuditRecord,
  CommercialBudgetConfig,
  ContractCommercialTerms,
  EmployeeRecord,
  ExtraItemAnalysis,
  GSTReturnRecord,
  HRCandidate,
  HRCredentialRecord,
  MeasurementBookEntry,
  MilestoneGate,
  PlanningCoefficients,
  PreBidQuery,
  Project,
  QTOProjectConfig,
  RABill,
  SubcontractWorkOrder,
  SupplierAPInvoice,
  TenderBid,
  VariationOrder,
  WBSPhase,
} from '../types/erp';
import {
  buildDynamicSCurve,
  computeIndianProjectBAC,
  dateToMonthCoord,
  hydratePlanningCoefficients,
  isoMonthDate,
  syncMilestoneDates,
  syncWBSPhaseDates,
} from './pmoIndianEngine';

export interface ExcelSheetInput {
  name: string;
  rows: Record<string, unknown>[];
}

const MONTH_MAP: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

function ensureXlsxExt(filename: string): string {
  const base = filename.replace(/\.(json|csv|xlsx|xls)$/i, '');
  return `${base}.xlsx`;
}

function sanitizeSheetName(name: string): string {
  return name.replace(/[:\\/?*[\]]/g, '_').slice(0, 31) || 'Sheet1';
}

export function parseExcelDateToISO(val: unknown): string | undefined {
  if (val === null || val === undefined || val === '') return undefined;

  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  if (typeof val === 'number' && Number.isFinite(val) && val > 1000) {
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return `${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
    }
  }

  const str = String(val).trim();
  if (!str) return undefined;

  // YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const dmyNum = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmyNum) {
    const day = Number(dmyNum[1]);
    const month = Number(dmyNum[2]);
    const year = Number(dmyNum[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  // DD MMM YYYY or DD-MMM-YYYY
  const dmyText = str.match(/^(\d{1,2})[\s-]+([A-Za-z]{3,})[\s-]+(\d{4})$/);
  if (dmyText) {
    const day = Number(dmyText[1]);
    const mo = MONTH_MAP[dmyText[2].slice(0, 3).toLowerCase()];
    const year = Number(dmyText[3]);
    if (mo && day >= 1 && day <= 31) {
      return `${year}-${String(mo).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  const parsedTs = Date.parse(str);
  if (!Number.isNaN(parsedTs)) {
    const d = new Date(parsedTs);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  return undefined;
}

function strVal(v: unknown, fallback = ''): string {
  if (v === null || v === undefined) return fallback;
  return String(v).trim();
}

function numVal(v: unknown, fallback = 0): number {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  const cleaned = String(v ?? '').replace(/[₹,\s%]/g, '').trim();
  if (!cleaned) return fallback;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : fallback;
}

function boolVal(v: unknown, fallback = false): boolean {
  if (typeof v === 'boolean') return v;
  const s = String(v ?? '').trim().toLowerCase();
  if (!s) return fallback;
  return s === 'true' || s === 'yes' || s === '1' || s === 'y';
}

function normalizeHeaderToken(key: string): string {
  return key.toLowerCase().replace(/[\s_().:/\-%]+/g, '');
}

function pick(row: Record<string, unknown>, ...keys: string[]): unknown {
  const rowKeys = Object.keys(row);
  // Pass 1: exact or case-insensitive trimmed match
  for (const k of keys) {
    if (row[k] !== undefined && row[k] !== '') return row[k];
    const kLower = k.trim().toLowerCase();
    const match = rowKeys.find((rk) => rk.trim().toLowerCase() === kLower);
    if (match && row[match] !== undefined && row[match] !== '') return row[match];
  }
  // Pass 2: punctuation/whitespace-normalized match (handles 'Progress %' vs 'Progress (%)', 'BUA sq.m', etc.)
  for (const k of keys) {
    const kNorm = normalizeHeaderToken(k);
    if (!kNorm) continue;
    const match = rowKeys.find((rk) => normalizeHeaderToken(rk) === kNorm);
    if (match && row[match] !== undefined && row[match] !== '') return row[match];
  }
  return undefined;
}

export function downloadExcelWorkbook(filename: string, sheets: ExcelSheetInput[]) {
  const wb = XLSX.utils.book_new();
  sheets.forEach((sheet) => {
    const safeRows = sheet.rows.length > 0 ? sheet.rows : [{ Info: 'No records' }];
    const ws = XLSX.utils.json_to_sheet(safeRows);
    const colKeys = Object.keys(safeRows[0] || {});
    ws['!cols'] = colKeys.map((key) => {
      const maxCell = safeRows.reduce(
        (mx, r) => Math.max(mx, String(r[key] ?? '').length),
        key.length
      );
      return { wch: Math.min(48, Math.max(12, maxCell + 3)) };
    });
    XLSX.utils.book_append_sheet(wb, ws, sanitizeSheetName(sheet.name));
  });
  XLSX.writeFile(wb, ensureXlsxExt(filename));
}

export function exportRowsToExcel(
  filename: string,
  sheetName: string,
  headers: string[],
  rows: Array<Array<string | number>>
) {
  const formatted = rows.map((row) => {
    const obj: Record<string, string | number> = {};
    headers.forEach((h, idx) => {
      obj[h] = row[idx] ?? '';
    });
    return obj;
  });
  downloadExcelWorkbook(filename, [{ name: sheetName, rows: formatted }]);
}

const HEADER_SIGNAL_WORDS = [
  'wbs',
  'activity',
  'phase',
  'task',
  'project',
  'code',
  'name',
  'title',
  'milestone',
  'gate',
  'start',
  'finish',
  'end',
  'duration',
  'progress',
  'completion',
  'weight',
  'status',
  'owner',
  'budget',
  'bua',
  'floors',
  'city',
  'location',
];

function scoreHeaderRow(cells: unknown[]): number {
  let nonEmpty = 0;
  let signalHits = 0;
  for (const c of cells) {
    const text = String(c ?? '').trim();
    if (!text) continue;
    nonEmpty++;
    const lower = text.toLowerCase();
    if (HEADER_SIGNAL_WORDS.some((w) => lower.includes(w))) {
      signalHits++;
    }
  }
  if (nonEmpty < 2) return 0;
  return signalHits * 10 + nonEmpty;
}

export async function readExcelWorkbook(
  file: File
): Promise<Record<string, Record<string, unknown>[]>> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array', cellDates: true });
  const result: Record<string, Record<string, unknown>[]> = {};
  wb.SheetNames.forEach((sheetName) => {
    const ws = wb.Sheets[sheetName];
    if (!ws) return;
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });
    if (!matrix || matrix.length === 0) {
      result[sheetName] = [];
      return;
    }
    let headerIdx = 0;
    let bestScore = scoreHeaderRow(matrix[0] || []);
    const scanLimit = Math.min(8, matrix.length);
    for (let r = 1; r < scanLimit; r++) {
      const sc = scoreHeaderRow(matrix[r] || []);
      if (sc > bestScore && sc >= 12) {
        bestScore = sc;
        headerIdx = r;
      }
    }
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, {
      defval: '',
      range: headerIdx,
    });
    result[sheetName] = rows.filter((row) =>
      Object.entries(row).some(
        ([k, v]) => !k.startsWith('__EMPTY') && String(v ?? '').trim() !== ''
      )
    );
  });
  return result;
}

function findSheet(
  sheets: Record<string, Record<string, unknown>[]>,
  ...candidates: string[]
): Record<string, unknown>[] {
  const names = Object.keys(sheets);
  for (const c of candidates) {
    const exact = names.find((n) => n.trim().toLowerCase() === c.toLowerCase());
    if (exact) return sheets[exact];
  }
  for (const c of candidates) {
    const partial = names.find((n) => n.trim().toLowerCase().includes(c.toLowerCase()));
    if (partial) return sheets[partial];
  }
  return [];
}

function projectToExcelRow(p: Project): Record<string, unknown> {
  return {
    id: p.id,
    code: p.code,
    name: p.name,
    shortName: p.shortName,
    location: p.location,
    city: p.city,
    region: p.region || p.city,
    consultant: p.consultant,
    type: p.type,
    configuration: p.configuration,
    buaSqM: p.buaSqM,
    buaSqFt: p.buaSqFt,
    floors: p.floors ?? '',
    basements: p.basements ?? '',
    grade: p.grade || 'Standard',
    workDaysPerWeek: p.workDaysPerWeek ?? 6,
    startDate: p.startDate,
    targetDate: p.targetDate,
    durationMonths: p.durationMonths,
    currentMonth: p.currentMonth,
    autoDuration: p.autoDuration !== false,
    controlMode: p.controlMode,
    baselineBudget: p.baselineBudget,
    actualCost: p.actualCost,
    certifiedWork: p.certifiedWork,
    paidAmount: p.paidAmount,
    retentionAmount: p.retentionAmount,
    progress: p.progress,
    status: p.status,
    contractType: p.contractType,
    workforceCount: p.workforceCount,
    cranesCount: p.cranesCount,
    pendingApprovalsCount: p.pendingApprovalsCount,
    estMode: p.estMode || 'DETAILED',
    finishTier: p.finishTier || 'Standard',
    currencySymbol: p.currencySymbol || '₹ ',
    activeSiteFocus: p.activeSiteFocus,
    costBreakdown_civil: p.costBreakdown?.civilStructure ?? 0,
    costBreakdown_mep: p.costBreakdown?.mepElevators ?? 0,
    costBreakdown_facade: p.costBreakdown?.facadeFinishes ?? 0,
    costBreakdown_prelims: p.costBreakdown?.prelimsStatutories ?? 0,
  };
}

function excelRowToProject(
  row: Record<string, unknown>,
  fallbackContext?: { activeProject: Project; existingProjects: Project[]; singleRowFallback?: boolean }
): Partial<Project> | null {
  let id = strVal(pick(row, 'id', 'projectId', 'Project ID'));
  let code = strVal(pick(row, 'code', 'projectCode', 'Project Code', 'Code'));
  const name = strVal(pick(row, 'name', 'Project Name', 'Title'));
  if (!id && !code && !name) return null;

  if (!id && !code && name && fallbackContext) {
    const matched = fallbackContext.existingProjects.find(
      (p) => p.name.trim().toLowerCase() === name.trim().toLowerCase()
    );
    if (matched) {
      id = matched.id;
      code = matched.code;
    } else if (fallbackContext.singleRowFallback) {
      id = fallbackContext.activeProject.id;
      code = fallbackContext.activeProject.code;
    }
  }

  const startDate = parseExcelDateToISO(pick(row, 'startDate', 'Start Date', 'Project Start Date', 'start_date'));
  const targetDate = parseExcelDateToISO(pick(row, 'targetDate', 'Target Date', 'Completion Date', 'target_date'));
  const buaSqM = numVal(pick(row, 'buaSqM', 'BUA (sq.m)', 'BUA (SQ.M)', 'Built-Up Area (BUA, sq.m)', 'Built-Up Area', 'BUA', 'bua_sqm'), 0);
  const buaSqFt = numVal(pick(row, 'buaSqFt', 'BUA (sq.ft)'), buaSqM ? Math.round(buaSqM * 10.7639) : 0);
  const floorsRaw = pick(row, 'floors', 'Floors', 'Total Floors');
  const basementsRaw = pick(row, 'basements', 'Basements', 'Basement Levels');
  const durRaw = pick(row, 'durationMonths', 'Duration (Months)', 'Duration', 'Baseline Duration', 'duration_months');
  const currMonthRaw = pick(row, 'currentMonth', 'Current Month', 'Current Progress Month', 'current_month');
  const workDaysRaw = pick(row, 'workDaysPerWeek', 'Site Work-Days / Week', 'Work Days/Week', 'work_days_per_week');
  const baselineBudgetRaw = pick(row, 'baselineBudget', 'Baseline Budget', 'Baseline Budget (INR)', 'Budget', 'BAC', 'baseline_budget');
  const actualCostRaw = pick(row, 'actualCost', 'Actual Cost', 'Actual Cost to Date', 'Actual Cost to Date (INR)', 'actual_cost');
  const progressRaw = pick(row, 'progress', 'Progress (%)', 'Progress', 'Completion (%)', 'Physical Progress %');
  const workforceRaw = pick(row, 'workforceCount', 'Workforce', 'Workforce Count', 'Site Workforce Count', 'workforce_count');

  const partial: Partial<Project> = {
    ...(id ? { id } : {}),
    ...(code ? { code } : {}),
    ...(name ? { name } : {}),
    ...(strVal(pick(row, 'shortName', 'Site Name', 'site_name')) ? { shortName: strVal(pick(row, 'shortName', 'Site Name', 'site_name')) } : {}),
    ...(strVal(pick(row, 'location', 'Location', 'Site Location', 'Full Site Address', 'Address')) ? { location: strVal(pick(row, 'location', 'Location', 'Site Location', 'Full Site Address', 'Address')) } : {}),
    ...(strVal(pick(row, 'city', 'City')) ? { city: strVal(pick(row, 'city', 'City')) } : {}),
    ...(strVal(pick(row, 'region', 'Region', 'City / Municipal Authority')) ? { region: strVal(pick(row, 'region', 'Region', 'City / Municipal Authority')) } : {}),
    ...(strVal(pick(row, 'consultant', 'Consultant')) ? { consultant: strVal(pick(row, 'consultant', 'Consultant')) } : {}),
    ...(strVal(pick(row, 'type', 'Project Type')) ? { type: strVal(pick(row, 'type', 'Project Type')) } : {}),
    ...(strVal(pick(row, 'configuration', 'Configuration')) ? { configuration: strVal(pick(row, 'configuration', 'Configuration')) } : {}),
    ...(buaSqM > 0 ? { buaSqM } : {}),
    ...(buaSqFt > 0 ? { buaSqFt } : {}),
    ...(floorsRaw !== undefined ? { floors: numVal(floorsRaw, 15) } : {}),
    ...(basementsRaw !== undefined ? { basements: numVal(basementsRaw, 0) } : {}),
    ...(strVal(pick(row, 'grade', 'Finish Grade', 'Grade')) ? { grade: strVal(pick(row, 'grade', 'Finish Grade', 'Grade')) as Project['grade'] } : {}),
    ...(workDaysRaw !== undefined ? { workDaysPerWeek: numVal(workDaysRaw, 6) } : {}),
    ...(startDate ? { startDate } : {}),
    ...(targetDate ? { targetDate } : {}),
    ...(durRaw !== undefined ? { durationMonths: Math.max(1, numVal(durRaw, 24)) } : {}),
    ...(currMonthRaw !== undefined ? { currentMonth: Math.max(1, numVal(currMonthRaw, 1)) } : {}),
    ...(pick(row, 'autoDuration') !== undefined ? { autoDuration: boolVal(pick(row, 'autoDuration'), true) } : {}),
    ...(strVal(pick(row, 'controlMode', 'Control Mode', 'control_mode')) ? { controlMode: strVal(pick(row, 'controlMode', 'Control Mode', 'control_mode')) as Project['controlMode'] } : {}),
    ...(baselineBudgetRaw !== undefined ? { baselineBudget: numVal(baselineBudgetRaw, 0) } : {}),
    ...(actualCostRaw !== undefined ? { actualCost: numVal(actualCostRaw, 0) } : {}),
    ...(pick(row, 'certifiedWork') !== undefined ? { certifiedWork: numVal(pick(row, 'certifiedWork'), 0) } : {}),
    ...(pick(row, 'paidAmount') !== undefined ? { paidAmount: numVal(pick(row, 'paidAmount'), 0) } : {}),
    ...(pick(row, 'retentionAmount') !== undefined ? { retentionAmount: numVal(pick(row, 'retentionAmount'), 0) } : {}),
    ...(progressRaw !== undefined ? { progress: numVal(progressRaw, 0) } : {}),
    ...(strVal(pick(row, 'status', 'Status')) ? { status: strVal(pick(row, 'status', 'Status')) as Project['status'] } : {}),
    ...(strVal(pick(row, 'contractType')) ? { contractType: strVal(pick(row, 'contractType')) } : {}),
    ...(workforceRaw !== undefined ? { workforceCount: numVal(workforceRaw, 0) } : {}),
    ...(pick(row, 'cranesCount') !== undefined ? { cranesCount: numVal(pick(row, 'cranesCount'), 0) } : {}),
    ...(pick(row, 'pendingApprovalsCount') !== undefined ? { pendingApprovalsCount: numVal(pick(row, 'pendingApprovalsCount'), 0) } : {}),
    ...(strVal(pick(row, 'estMode')) ? { estMode: strVal(pick(row, 'estMode')) as Project['estMode'] } : {}),
    ...(strVal(pick(row, 'finishTier')) ? { finishTier: strVal(pick(row, 'finishTier')) as Project['finishTier'] } : {}),
    ...(strVal(pick(row, 'currencySymbol')) ? { currencySymbol: strVal(pick(row, 'currencySymbol')) } : {}),
    ...(strVal(pick(row, 'activeSiteFocus')) ? { activeSiteFocus: strVal(pick(row, 'activeSiteFocus')) } : {}),
  };

  const civil = pick(row, 'costBreakdown_civil');
  const mep = pick(row, 'costBreakdown_mep');
  const facade = pick(row, 'costBreakdown_facade');
  const prelims = pick(row, 'costBreakdown_prelims');
  if (civil !== undefined || mep !== undefined || facade !== undefined || prelims !== undefined) {
    partial.costBreakdown = {
      civilStructure: numVal(civil, 0),
      mepElevators: numVal(mep, 0),
      facadeFinishes: numVal(facade, 0),
      prelimsStatutories: numVal(prelims, 0),
    };
  }

  return partial;
}

// ============================================================================
// 1. PMO CONTROLS & SCHEDULE EXCEL EXPORT / IMPORT (DATES LINKED TO GRAPHS)
// ============================================================================

export function exportPMOExcelWorkbook(params: {
  projects: Project[];
  wbsPhases: WBSPhase[];
  milestones: MilestoneGate[];
  coefficients: PlanningCoefficients;
}) {
  const coeff = hydratePlanningCoefficients(params.coefficients);
  const projectMap = new Map(params.projects.map((p) => [p.id, p]));

  const wbsRows = params.wbsPhases.map((ph) => {
    const proj = projectMap.get(ph.projectId);
    const synced = syncWBSPhaseDates(
      ph,
      proj?.startDate,
      proj?.workDaysPerWeek || coeff.workDaysPerWeek || 6,
      false
    );
    const projPhases = params.wbsPhases.filter((x) => x.projectId === ph.projectId);
    const predCodes = synced.predecessorIds
      .map((pid) => projPhases.find((x) => x.id === pid)?.wbsCode || pid)
      .join(', ');
    return {
      id: synced.id,
      projectId: synced.projectId,
      projectCode: proj?.code || '',
      wbsCode: synced.wbsCode,
      name: synced.name,
      owner: synced.owner,
      startDate: synced.startDate || '',
      finishDate: synced.finishDate || '',
      startMonth: synced.startMonth,
      durationMonths: synced.durationMonths,
      finishMonth: Number((synced.startMonth + synced.durationMonths).toFixed(2)),
      workingDays: synced.workingDays || 0,
      weightPct: synced.weightPct,
      progress: synced.progress,
      status: synced.status,
      isCritical: synced.isCritical ? 'Yes' : 'No',
      predecessorCodes: predCodes,
      predecessorIds: synced.predecessorIds.join(', '),
    };
  });

  const milestoneRows = params.milestones.map((ms) => {
    const proj = projectMap.get(ms.projectId);
    const synced = syncMilestoneDates(ms, proj?.startDate, false);
    return {
      id: synced.id,
      projectId: synced.projectId,
      projectCode: proj?.code || '',
      code: synced.code,
      title: synced.title,
      targetDate: synced.targetDate || '',
      forecastDate: synced.forecastDate || '',
      baselineMonth: synced.baselineMonth,
      forecastMonth: synced.forecastMonth,
      status: synced.status,
      phaseId: synced.phaseId,
      contractPenaltyNote: synced.contractPenaltyNote || '',
    };
  });

  const sCurveRows: Record<string, unknown>[] = [];
  params.projects.forEach((proj) => {
    const phases = params.wbsPhases.filter((p) => p.projectId === proj.id);
    const bac =
      proj.baselineBudget > 0
        ? proj.baselineBudget
        : computeIndianProjectBAC(proj.buaSqM, proj.type, coeff);
    const curve = buildDynamicSCurve(proj, phases, bac);
    curve.forEach((pt) => {
      sCurveRows.push({
        projectId: proj.id,
        projectCode: proj.code,
        monthIndex: pt.monthIndex,
        periodDate: pt.periodDate,
        monthLabel: pt.monthLabel,
        plannedPct: pt.plannedPct,
        actualPct: pt.actualPct ?? '',
        plannedCostCr: pt.plannedCostCr,
        actualCostCr: pt.actualCostCr ?? '',
      });
    });
  });

  const typeRows = Object.entries(coeff.projectTypes || {}).map(([typeName, t]) => ({
    typeName,
    base: t.base,
    perFloor: t.perFloor,
    perBasement: t.perBasement,
    perK: t.perK,
    min: t.min,
    max: t.max,
    costPerSqmINR: t.costPerSqmINR,
    weights: (t.weights || []).join(','),
  }));

  const regionRows = Object.entries(coeff.regionFactors || {}).map(([city, r]) => ({
    city,
    factor: r.factor,
    permitMonths: r.permitMonths,
    authority: r.authority,
  }));

  const globalRulesRows = [
    { ruleKey: 'monsoonSlowdownPct', value: coeff.monsoonSlowdownPct },
    { ruleKey: 'festiveMigrationPct', value: coeff.festiveMigrationPct },
    { ruleKey: 'monsoonMonths', value: coeff.monsoonMonths ?? 4 },
    { ruleKey: 'festiveMonths', value: coeff.festiveMonths ?? 1 },
    { ruleKey: 'workDaysPerWeek', value: coeff.workDaysPerWeek ?? 6 },
    { ruleKey: 'grade_Standard', value: coeff.grades?.Standard ?? 1.0 },
    { ruleKey: 'grade_Premium', value: coeff.grades?.Premium ?? 1.1 },
    { ruleKey: 'grade_Luxury', value: coeff.grades?.Luxury ?? 1.2 },
  ];

  const permitRows = (coeff.permitLeadTimes || []).map((p) => ({
    city: p.city,
    authority: p.authority,
    leadMonths: p.leadMonths,
  }));

  downloadExcelWorkbook(`SAMS_India_PMO_Controls_${new Date().toISOString().slice(0, 10)}.xlsx`, [
    { name: 'Projects', rows: params.projects.map(projectToExcelRow) },
    { name: 'WBS_Schedule', rows: wbsRows },
    { name: 'Milestones', rows: milestoneRows },
    { name: 'SCurve_Timeline', rows: sCurveRows },
    { name: 'Project_Type_Coeff', rows: typeRows },
    { name: 'Region_Factors', rows: regionRows },
    { name: 'Global_Rules', rows: globalRulesRows },
    { name: 'Permit_Lead_Times', rows: permitRows },
  ]);
}

export async function parsePMOExcelWorkbook(
  file: File,
  context: {
    activeProject: Project;
    existingProjects: Project[];
  }
): Promise<{
  projects?: Partial<Project>[];
  wbsPhases?: WBSPhase[];
  milestones?: MilestoneGate[];
  coefficients?: Partial<PlanningCoefficients>;
  replaceOnlyProjectId?: string;
}> {
  const sheets = await readExcelWorkbook(file);
  const sheetNames = Object.keys(sheets);
  if (sheetNames.length === 0) {
    throw new Error('Uploaded Excel workbook contains no readable worksheets.');
  }

  let projectRows = findSheet(sheets, 'Projects', 'Project', 'Project_Controls', 'Controls');
  let wbsRows = findSheet(sheets, 'WBS_Schedule', 'WBS', 'Schedule', 'Activities', 'Tasks');
  let milestoneRows = findSheet(sheets, 'Milestones', 'Milestone', 'Gates');
  const typeRows = findSheet(sheets, 'Project_Type_Coeff', 'Project_Types');
  const regionRows = findSheet(sheets, 'Region_Factors', 'Regions');
  const ruleRows = findSheet(sheets, 'Global_Rules', 'Rules');
  const permitRows = findSheet(sheets, 'Permit_Lead_Times', 'Permits');

  // Auto-detect sheets by column headers when uploaded from custom workbooks (e.g. Sheet1, Import_Template)
  let singleSheetWbsOnly = false;
  const knownLower = new Set([
    'projects',
    'project',
    'project_controls',
    'controls',
    'wbs_schedule',
    'wbs',
    'schedule',
    'activities',
    'tasks',
    'milestones',
    'milestone',
    'gates',
    'project_type_coeff',
    'project_types',
    'region_factors',
    'regions',
    'global_rules',
    'rules',
    'permit_lead_times',
    'permits',
    'field_guide',
    'scurve_timeline',
  ]);

  for (const sName of sheetNames) {
    if (knownLower.has(sName.trim().toLowerCase())) continue;
    const rows = sheets[sName] || [];
    if (rows.length === 0) continue;
    const sample = rows[0];
    const hasWbsCols =
      pick(sample, 'wbsCode', 'WBS', 'WBS Code') !== undefined ||
      pick(sample, 'Activity Name', 'Phase / Activity Name', 'Phase Name', 'Task Name', 'Activity', 'Phase', 'Task') !== undefined;
    const hasMilestoneCols =
      pick(sample, 'Milestone Code', 'Milestone Title', 'Milestone Description', 'Gate', 'Baseline Month', 'Forecast Month') !== undefined;
    const hasProjectCols =
      pick(sample, 'Project Code', 'projectCode', 'Project Name', 'BUA (sq.m)', 'BUA', 'Built-Up Area', 'Baseline Budget', 'Floors', 'Basements') !== undefined;

    if (milestoneRows.length === 0 && hasMilestoneCols && !hasWbsCols) {
      milestoneRows = rows;
    } else if (projectRows.length === 0 && hasProjectCols && !hasWbsCols) {
      projectRows = rows;
    } else if (wbsRows.length === 0 && hasWbsCols) {
      wbsRows = rows;
      singleSheetWbsOnly = projectRows.length === 0;
    } else if (projectRows.length === 0 && pick(sample, 'name', 'Name') !== undefined && pick(sample, 'code', 'Code') !== undefined) {
      projectRows = rows;
    }
  }

  const parsedProjects = projectRows
    .map((r) =>
      excelRowToProject(r, {
        activeProject: context.activeProject,
        existingProjects: context.existingProjects,
        singleRowFallback: projectRows.length === 1,
      })
    )
    .filter((p): p is Partial<Project> => Boolean(p));

  const projectById = new Map<string, Partial<Project>>();
  context.existingProjects.forEach((p) => projectById.set(p.id, p));
  parsedProjects.forEach((p) => {
    if (p.id) {
      projectById.set(p.id, { ...(projectById.get(p.id) || {}), ...p });
    }
  });

  const codeToProjId = new Map<string, string>();
  const nameToProjId = new Map<string, string>();
  context.existingProjects.forEach((p) => {
    codeToProjId.set(p.code.toUpperCase(), p.id);
    nameToProjId.set(p.name.trim().toLowerCase(), p.id);
  });
  parsedProjects.forEach((p) => {
    if (p.code && p.id) codeToProjId.set(p.code.toUpperCase(), p.id);
    if (p.name && p.id) nameToProjId.set(p.name.trim().toLowerCase(), p.id);
  });

  const parsedPhases: WBSPhase[] = [];
  const rawPredRefs: Array<{ idx: number; codes: string; ids: string }> = [];

  wbsRows.forEach((row, idx) => {
    const wbsCode = strVal(pick(row, 'wbsCode', 'WBS', 'WBS Code', 'WBS No', 'Code', 'Sr No'));
    const name = strVal(
      pick(
        row,
        'name',
        'Activity Name',
        'Phase / Activity Name',
        'Activity Description',
        'Phase Name',
        'Phase',
        'Task Name',
        'Task',
        'Activity',
        'Description'
      )
    );
    if (!wbsCode && !name) return;

    const rawProjId = strVal(pick(row, 'projectId', 'Project ID'));
    const rawProjCode = strVal(pick(row, 'projectCode', 'Project Code', 'Project')).toUpperCase();
    const rawProjName = strVal(pick(row, 'projectName', 'Project Name', 'Project')).toLowerCase();
    const projectId =
      rawProjId ||
      (rawProjCode ? codeToProjId.get(rawProjCode) : '') ||
      (rawProjName ? nameToProjId.get(rawProjName) : '') ||
      context.activeProject.id;

    const projMeta = projectById.get(projectId) || context.activeProject;
    const projStart = projMeta.startDate || context.activeProject.startDate;
    const wk = projMeta.workDaysPerWeek || 6;

    const startDate = parseExcelDateToISO(pick(row, 'startDate', 'Start Date', 'Start', 'start_date'));
    const finishDate = parseExcelDateToISO(pick(row, 'finishDate', 'Finish Date', 'End Date', 'Finish', 'End', 'finish_date'));

    let startMonth = numVal(pick(row, 'startMonth', 'Start Month', 'start_month'), 0);
    let durationMonths = numVal(pick(row, 'durationMonths', 'Duration (Months)', 'Duration', 'Months', 'duration_months'), 0);
    const finishMonthCol = numVal(pick(row, 'finishMonth', 'Finish Month', 'End Month'), 0);

    if (durationMonths <= 0 && finishMonthCol > 0 && startMonth > 0) {
      durationMonths = Math.max(0.5, Number((finishMonthCol - startMonth).toFixed(2)));
    }

    // Always link Excel calendar dates directly to graph timeline coordinates
    if (projStart && startDate) {
      startMonth = dateToMonthCoord(projStart, startDate, false);
      if (finishDate) {
        const finCoord = dateToMonthCoord(projStart, finishDate, true);
        durationMonths = Math.max(0.5, Number((finCoord - startMonth).toFixed(2)));
      } else if (durationMonths <= 0) {
        durationMonths = 2;
      }
    } else {
      startMonth = Math.max(1, startMonth || 1);
      durationMonths = Math.max(0.5, durationMonths || 2);
    }

    const progress = Math.max(
      0,
      Math.min(100, numVal(pick(row, 'progress', 'Progress (%)', 'Physical Progress %', 'Progress', 'Completion %', '% Complete'), 0))
    );
    const rawStatus = strVal(pick(row, 'status', 'Status'));
    const status: WBSPhase['status'] =
      rawStatus === 'Completed' || rawStatus === 'In Progress' || rawStatus === 'Planned' || rawStatus === 'At Risk'
        ? rawStatus
        : progress >= 100
        ? 'Completed'
        : progress > 0
        ? 'In Progress'
        : 'Planned';

    const basePhase: WBSPhase = {
      id: strVal(pick(row, 'id')) || `WBS-XLS-${Date.now()}-${idx}`,
      projectId,
      wbsCode: wbsCode || `${idx + 1}.0`,
      name: name || `Phase ${idx + 1}`,
      startMonth,
      durationMonths,
      progress,
      weightPct: Math.max(0.1, numVal(pick(row, 'weightPct', 'Weight (%)', 'Weightage %', 'Weightage', 'Weight', 'weight_pct'), 10)),
      isCritical: boolVal(pick(row, 'isCritical', 'Critical', 'is_critical'), false),
      predecessorIds: [],
      owner: strVal(pick(row, 'owner', 'Owner', 'Phase Owner', 'Lead', 'Responsible'), 'PMO Cell'),
      status,
      startDate: startDate || (projStart ? isoMonthDate(projStart, startMonth - 1, false) : undefined),
      finishDate:
        finishDate || (projStart ? isoMonthDate(projStart, startMonth + durationMonths - 1, true) : undefined),
      workingDays:
        numVal(pick(row, 'workingDays', 'Working Days'), 0) ||
        Math.max(1, Math.round(durationMonths * wk * 4.345)),
    };

    parsedPhases.push(basePhase);
    rawPredRefs.push({
      idx: parsedPhases.length - 1,
      codes: strVal(pick(row, 'predecessorCodes', 'Predecessors')),
      ids: strVal(pick(row, 'predecessorIds')),
    });
  });

  // Resolve predecessors by code or ID within same project
  rawPredRefs.forEach((ref) => {
    const target = parsedPhases[ref.idx];
    if (!target) return;
    const sameProj = parsedPhases.filter((p) => p.projectId === target.projectId);
    const resolved = new Set<string>();
    if (ref.ids) {
      ref.ids
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((id) => resolved.add(id));
    }
    if (ref.codes) {
      ref.codes
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((code) => {
          const found = sameProj.find((p) => p.wbsCode === code);
          if (found) resolved.add(found.id);
        });
    }
    target.predecessorIds = Array.from(resolved);
  });

  const parsedMilestones: MilestoneGate[] = [];
  milestoneRows.forEach((row, idx) => {
    const code = strVal(pick(row, 'code', 'Milestone Code', 'Gate'));
    const title = strVal(pick(row, 'title', 'Milestone Title', 'Milestone Description', 'Title'));
    if (!code && !title) return;

    const rawProjId = strVal(pick(row, 'projectId', 'Project ID'));
    const rawProjCode = strVal(pick(row, 'projectCode', 'Project Code', 'Project')).toUpperCase();
    const rawProjName = strVal(pick(row, 'projectName', 'Project Name', 'Project')).toLowerCase();
    const projectId =
      rawProjId ||
      (rawProjCode ? codeToProjId.get(rawProjCode) : '') ||
      (rawProjName ? nameToProjId.get(rawProjName) : '') ||
      context.activeProject.id;

    const projMeta = projectById.get(projectId) || context.activeProject;
    const projStart = projMeta.startDate || context.activeProject.startDate;
    const targetDate = parseExcelDateToISO(pick(row, 'targetDate', 'Target Date', 'target_date'));
    const forecastDate = parseExcelDateToISO(pick(row, 'forecastDate', 'Forecast Date', 'forecast_date'));

    const gate = syncMilestoneDates(
      {
        id: strVal(pick(row, 'id')) || `MS-XLS-${Date.now()}-${idx}`,
        projectId,
        code: code || `G${idx + 1}`,
        title: title || `Milestone ${idx + 1}`,
        baselineMonth: numVal(pick(row, 'baselineMonth', 'Baseline Month', 'Baseline', 'baseline_month'), 12),
        forecastMonth: numVal(
          pick(row, 'forecastMonth', 'Forecast Month', 'Forecast', 'forecast_month'),
          numVal(pick(row, 'baselineMonth', 'Baseline Month', 'Baseline'), 12)
        ),
        status: (strVal(pick(row, 'status', 'Status'), 'On-Track') as MilestoneGate['status']),
        phaseId: strVal(pick(row, 'phaseId', 'phase_id')),
        contractPenaltyNote:
          strVal(pick(row, 'contractPenaltyNote', 'LD / Contract Note', 'Contract Note', 'Penalty Note', 'contract_penalty_note')) ||
          undefined,
        targetDate,
        forecastDate,
      },
      projStart,
      Boolean(targetDate || forecastDate)
    );
    parsedMilestones.push(gate);
  });

  let coefficients: Partial<PlanningCoefficients> | undefined;
  if (typeRows.length > 0 || regionRows.length > 0 || ruleRows.length > 0 || permitRows.length > 0) {
    coefficients = {};
    if (typeRows.length > 0) {
      coefficients.projectTypes = {};
      typeRows.forEach((r) => {
        const typeName = strVal(pick(r, 'typeName', 'Project Type'));
        if (!typeName) return;
        coefficients!.projectTypes![typeName] = {
          base: numVal(pick(r, 'base'), 10),
          perFloor: numVal(pick(r, 'perFloor'), 0.55),
          perBasement: numVal(pick(r, 'perBasement'), 2),
          perK: numVal(pick(r, 'perK'), 0.1),
          min: numVal(pick(r, 'min'), 12),
          max: numVal(pick(r, 'max'), 60),
          costPerSqmINR: numVal(pick(r, 'costPerSqmINR'), 45000),
          weights: strVal(pick(r, 'weights'), '5,10,12,11,24,12,10,8,4,4')
            .split(',')
            .map((x) => parseFloat(x.trim()) || 0),
        };
      });
    }
    if (regionRows.length > 0) {
      coefficients.regionFactors = {};
      regionRows.forEach((r) => {
        const city = strVal(pick(r, 'city', 'City'));
        if (!city) return;
        coefficients!.regionFactors![city] = {
          factor: numVal(pick(r, 'factor'), 1),
          permitMonths: numVal(pick(r, 'permitMonths'), 2),
          authority: strVal(pick(r, 'authority'), 'Municipal Authority'),
        };
      });
    }
    if (ruleRows.length > 0) {
      const ruleMap = new Map<string, number>();
      ruleRows.forEach((r) => {
        const k = strVal(pick(r, 'ruleKey', 'Rule'));
        if (k) ruleMap.set(k, numVal(pick(r, 'value', 'Value'), 0));
      });
      if (ruleMap.has('monsoonSlowdownPct')) coefficients.monsoonSlowdownPct = ruleMap.get('monsoonSlowdownPct');
      if (ruleMap.has('festiveMigrationPct')) coefficients.festiveMigrationPct = ruleMap.get('festiveMigrationPct');
      if (ruleMap.has('monsoonMonths')) coefficients.monsoonMonths = ruleMap.get('monsoonMonths');
      if (ruleMap.has('festiveMonths')) coefficients.festiveMonths = ruleMap.get('festiveMonths');
      if (ruleMap.has('workDaysPerWeek')) coefficients.workDaysPerWeek = ruleMap.get('workDaysPerWeek');
      if (ruleMap.has('grade_Standard') || ruleMap.has('grade_Premium') || ruleMap.has('grade_Luxury')) {
        coefficients.grades = {
          Standard: ruleMap.get('grade_Standard') ?? 1.0,
          Premium: ruleMap.get('grade_Premium') ?? 1.1,
          Luxury: ruleMap.get('grade_Luxury') ?? 1.2,
        };
      }
    }
    if (permitRows.length > 0) {
      coefficients.permitLeadTimes = permitRows
        .map((r) => ({
          city: strVal(pick(r, 'city')),
          authority: strVal(pick(r, 'authority')),
          leadMonths: numVal(pick(r, 'leadMonths'), 2),
        }))
        .filter((x) => x.city);
    }
  }

  if (
    parsedProjects.length === 0 &&
    parsedPhases.length === 0 &&
    parsedMilestones.length === 0 &&
    !coefficients
  ) {
    throw new Error(
      `No PMO Projects, WBS Schedule, Milestones, or Coefficients rows could be matched in sheets [${sheetNames.join(
        ', '
      )}]. Please check column headers (e.g. WBS, Activity Name, Start Date, Progress (%), or Project Code / Project Name) or use Bulk Import (DB) for custom column mapping.`
    );
  }

  return {
    projects: parsedProjects.length > 0 ? parsedProjects : undefined,
    wbsPhases: parsedPhases.length > 0 ? parsedPhases : undefined,
    milestones: parsedMilestones.length > 0 ? parsedMilestones : undefined,
    coefficients,
    replaceOnlyProjectId: singleSheetWbsOnly ? context.activeProject.id : undefined,
  };
}

// ============================================================================
// 2. ESTIMATION & COMMERCIAL EXCEL EXPORT / IMPORT
// ============================================================================

export function exportEstimationExcelWorkbook(params: {
  projects: Project[];
  boqItems: BOQItem[];
  tenders: TenderBid[];
  preBidQueries: PreBidQuery[];
  commercialBudgets: Record<string, CommercialBudgetConfig>;
  contractCommercialTerms: Record<string, ContractCommercialTerms>;
  raBills: RABill[];
  variationOrders: VariationOrder[];
  qtoConfigs: Record<string, QTOProjectConfig>;
}) {
  const budgetRows = Object.entries(params.commercialBudgets).map(([projectId, b]) => ({
    projectId,
    contractVal: b.contractVal,
    marginPct: b.marginPct,
    contingency: b.contingency,
    overhead: b.overhead,
  }));

  const termsRows = Object.entries(params.contractCommercialTerms).map(([projectId, t]) => ({
    projectId,
    startDate: t.startDate,
    retentionPct: t.retentionPct,
    advanceRec: t.advanceRec,
    dlpMonths: t.dlpMonths,
    gstPct: t.gstPct,
    tdsPct: t.tdsPct,
    bocwCessPct: t.bocwCessPct ?? 1,
    mosCreditPct: t.mosCreditPct ?? 75,
  }));

  const qtoRows = Object.values(params.qtoConfigs).map((q) => ({
    projectId: q.projectId,
    name: q.name,
    buildingType: q.buildingType,
    city: q.city,
    basements: q.basements,
    gstPct: q.gstPct,
    builtArea: q.builtArea,
    areaUnit: q.areaUnit,
    floors: q.floors,
    structSystem: q.structSystem,
    finishLevel: q.finishLevel,
    contingencyPercent: q.contingencyPercent,
    currencySymbol: q.currencySymbol,
  }));

  const qtoDrawingRows: Record<string, unknown>[] = [];
  Object.values(params.qtoConfigs).forEach((q) => {
    (q.drawings || []).forEach((d) => {
      qtoDrawingRows.push({
        projectId: q.projectId,
        drawingName: d.name,
        checked: d.checked ? 'Yes' : 'No',
      });
    });
  });

  downloadExcelWorkbook(`SAMS_India_Commercial_QS_Backup_${new Date().toISOString().slice(0, 10)}.xlsx`, [
    { name: 'Projects', rows: params.projects.map(projectToExcelRow) },
    { name: 'BOQ_Items', rows: params.boqItems as unknown as Record<string, unknown>[] },
    { name: 'Tenders', rows: params.tenders as unknown as Record<string, unknown>[] },
    { name: 'PreBid_Queries', rows: params.preBidQueries as unknown as Record<string, unknown>[] },
    { name: 'Commercial_Budgets', rows: budgetRows },
    { name: 'Contract_Terms', rows: termsRows },
    { name: 'RA_Bills', rows: params.raBills as unknown as Record<string, unknown>[] },
    { name: 'Variation_Orders', rows: params.variationOrders as unknown as Record<string, unknown>[] },
    { name: 'QTO_Configs', rows: qtoRows },
    { name: 'QTO_Drawings', rows: qtoDrawingRows },
  ]);
}

export async function parseEstimationExcelWorkbook(file: File): Promise<{
  projects?: Partial<Project>[];
  boqItems?: BOQItem[];
  tenders?: TenderBid[];
  preBidQueries?: PreBidQuery[];
  commercialBudgets?: Record<string, CommercialBudgetConfig>;
  contractCommercialTerms?: Record<string, ContractCommercialTerms>;
  raBills?: RABill[];
  variationOrders?: VariationOrder[];
  qtoConfigs?: Record<string, QTOProjectConfig>;
}> {
  const sheets = await readExcelWorkbook(file);
  const projectRows = findSheet(sheets, 'Projects');
  const boqRows = findSheet(sheets, 'BOQ_Items', 'BOQ');
  const tenderRows = findSheet(sheets, 'Tenders');
  const queryRows = findSheet(sheets, 'PreBid_Queries', 'PreBid');
  const budgetRows = findSheet(sheets, 'Commercial_Budgets', 'Budgets');
  const termRows = findSheet(sheets, 'Contract_Terms', 'Terms');
  const raRows = findSheet(sheets, 'RA_Bills', 'RABills');
  const voRows = findSheet(sheets, 'Variation_Orders', 'Variations');
  const qtoRows = findSheet(sheets, 'QTO_Configs', 'QTO');
  const qtoDrawRows = findSheet(sheets, 'QTO_Drawings');

  const projects = projectRows
    .map((r) => excelRowToProject(r))
    .filter((p): p is Partial<Project> => Boolean(p));

  const boqItems: BOQItem[] = boqRows
    .filter((r) => strVal(pick(r, 'boqCode', 'description')))
    .map((r, i) => ({
      id: strVal(pick(r, 'id')) || `BOQ-XLS-${Date.now()}-${i}`,
      projectId: strVal(pick(r, 'projectId'), 'PRJ-MUM-01'),
      boqCode: strVal(pick(r, 'boqCode'), `BOQ-${i + 1}`),
      isCode: strVal(pick(r, 'isCode'), 'IS 1200'),
      description: strVal(pick(r, 'description')),
      category: strVal(pick(r, 'category'), 'Civil & Structural'),
      discipline: strVal(pick(r, 'discipline')) || undefined,
      unit: strVal(pick(r, 'unit'), 'LS'),
      boqQty: numVal(pick(r, 'boqQty'), 0),
      executedQty: numVal(pick(r, 'executedQty'), 0),
      rate: numVal(pick(r, 'rate'), 0),
      actualRate: pick(r, 'actualRate') !== undefined ? numVal(pick(r, 'actualRate'), 0) : undefined,
      drawingRef: strVal(pick(r, 'drawingRef')) || undefined,
    }));

  const tenders: TenderBid[] = tenderRows
    .filter((r) => strVal(pick(r, 'tenderNo', 'packageTitle')))
    .map((r, i) => ({
      id: strVal(pick(r, 'id')) || `TND-XLS-${Date.now()}-${i}`,
      projectId: strVal(pick(r, 'projectId'), 'PRJ-MUM-01'),
      tenderNo: strVal(pick(r, 'tenderNo'), `TND-${i + 1}`),
      packageTitle: strVal(pick(r, 'packageTitle')),
      issuingAuthority: strVal(pick(r, 'issuingAuthority')),
      estimatedValue: numVal(pick(r, 'estimatedValue'), 0),
      emdAmount: numVal(pick(r, 'emdAmount'), 0),
      submissionDate: parseExcelDateToISO(pick(r, 'submissionDate')) || strVal(pick(r, 'submissionDate')),
      status: strVal(pick(r, 'status'), 'Submitted') as TenderBid['status'],
      winProbPct: pick(r, 'winProbPct') !== undefined ? numVal(pick(r, 'winProbPct'), 50) : undefined,
      clientBudget: pick(r, 'clientBudget') !== undefined ? numVal(pick(r, 'clientBudget'), 0) : undefined,
      commercialLead: strVal(pick(r, 'commercialLead')) || undefined,
    }));

  const preBidQueries: PreBidQuery[] = queryRows
    .filter((r) => strVal(pick(r, 'clauseRef', 'query')))
    .map((r, i) => ({
      id: strVal(pick(r, 'id')) || `PBQ-XLS-${Date.now()}-${i}`,
      projectId: strVal(pick(r, 'projectId'), 'PRJ-MUM-01'),
      clauseRef: strVal(pick(r, 'clauseRef')),
      query: strVal(pick(r, 'query')),
      response: strVal(pick(r, 'response')),
      status: strVal(pick(r, 'status'), 'Open') as PreBidQuery['status'],
    }));

  const commercialBudgets: Record<string, CommercialBudgetConfig> = {};
  budgetRows.forEach((r) => {
    const pid = strVal(pick(r, 'projectId'));
    if (!pid) return;
    commercialBudgets[pid] = {
      contractVal: numVal(pick(r, 'contractVal'), 0),
      marginPct: numVal(pick(r, 'marginPct'), 12),
      contingency: numVal(pick(r, 'contingency'), 5),
      overhead: numVal(pick(r, 'overhead'), 8),
    };
  });

  const contractCommercialTerms: Record<string, ContractCommercialTerms> = {};
  termRows.forEach((r) => {
    const pid = strVal(pick(r, 'projectId'));
    if (!pid) return;
    contractCommercialTerms[pid] = {
      startDate: parseExcelDateToISO(pick(r, 'startDate')) || strVal(pick(r, 'startDate'), '2025-04-01'),
      retentionPct: numVal(pick(r, 'retentionPct'), 10),
      advanceRec: numVal(pick(r, 'advanceRec'), 10),
      dlpMonths: numVal(pick(r, 'dlpMonths'), 12),
      gstPct: numVal(pick(r, 'gstPct'), 18),
      tdsPct: numVal(pick(r, 'tdsPct'), 2),
      bocwCessPct: numVal(pick(r, 'bocwCessPct'), 1),
      mosCreditPct: numVal(pick(r, 'mosCreditPct'), 75),
    };
  });

  const raBills: RABill[] = raRows
    .filter((r) => strVal(pick(r, 'billNumber')))
    .map((r, i) => ({
      id: strVal(pick(r, 'id')) || `RA-XLS-${Date.now()}-${i}`,
      projectId: strVal(pick(r, 'projectId'), 'PRJ-MUM-01'),
      billNumber: strVal(pick(r, 'billNumber')),
      contractorName: strVal(pick(r, 'contractorName')) || undefined,
      gstin: strVal(pick(r, 'gstin')) || undefined,
      periodEnd: parseExcelDateToISO(pick(r, 'periodEnd')) || strVal(pick(r, 'periodEnd')),
      grossValue: numVal(pick(r, 'grossValue'), 0),
      retentionPct: numVal(pick(r, 'retentionPct'), 10),
      mobAdvanceRecovery: numVal(pick(r, 'mobAdvanceRecovery'), 0),
      gstPct: numVal(pick(r, 'gstPct'), 18),
      tdsPct: numVal(pick(r, 'tdsPct'), 2),
      utrNumber: strVal(pick(r, 'utrNumber')) || undefined,
      bankName: strVal(pick(r, 'bankName')) || undefined,
      approvalStep: pick(r, 'approvalStep') !== undefined ? numVal(pick(r, 'approvalStep'), 1) : undefined,
      status: strVal(pick(r, 'status'), 'Under QS Verification') as RABill['status'],
    }));

  const variationOrders: VariationOrder[] = voRows
    .filter((r) => strVal(pick(r, 'voNumber', 'title')))
    .map((r, i) => ({
      id: strVal(pick(r, 'id')) || `VO-XLS-${Date.now()}-${i}`,
      projectId: strVal(pick(r, 'projectId'), 'PRJ-MUM-01'),
      voNumber: strVal(pick(r, 'voNumber'), `VO-${i + 1}`),
      title: strVal(pick(r, 'title')),
      reason: strVal(pick(r, 'reason')),
      amount: numVal(pick(r, 'amount'), 0),
      claimedAmount: pick(r, 'claimedAmount') !== undefined ? numVal(pick(r, 'claimedAmount'), 0) : undefined,
      impactDays: numVal(pick(r, 'impactDays'), 0),
      status: strVal(pick(r, 'status'), 'Submitted') as VariationOrder['status'],
    }));

  const drawingsByProj = new Map<string, Array<{ name: string; checked: boolean }>>();
  qtoDrawRows.forEach((r) => {
    const pid = strVal(pick(r, 'projectId'));
    const name = strVal(pick(r, 'drawingName'));
    if (!pid || !name) return;
    if (!drawingsByProj.has(pid)) drawingsByProj.set(pid, []);
    drawingsByProj.get(pid)!.push({ name, checked: boolVal(pick(r, 'checked'), false) });
  });

  const qtoConfigs: Record<string, QTOProjectConfig> = {};
  qtoRows.forEach((r) => {
    const pid = strVal(pick(r, 'projectId'));
    if (!pid) return;
    qtoConfigs[pid] = {
      projectId: pid,
      name: strVal(pick(r, 'name')),
      buildingType: strVal(pick(r, 'buildingType'), 'High-Rise Residential'),
      city: strVal(pick(r, 'city'), 'Mumbai'),
      basements: numVal(pick(r, 'basements'), 1),
      gstPct: numVal(pick(r, 'gstPct'), 18),
      builtArea: numVal(pick(r, 'builtArea'), 30000),
      areaUnit: strVal(pick(r, 'areaUnit'), 'sq.m') as QTOProjectConfig['areaUnit'],
      floors: numVal(pick(r, 'floors'), 20),
      structSystem: strVal(pick(r, 'structSystem'), 'RCC Frame') as QTOProjectConfig['structSystem'],
      finishLevel: strVal(pick(r, 'finishLevel'), 'Standard') as QTOProjectConfig['finishLevel'],
      contingencyPercent: numVal(pick(r, 'contingencyPercent'), 5),
      currencySymbol: strVal(pick(r, 'currencySymbol'), '₹ '),
      drawings: drawingsByProj.get(pid) || [],
    };
  });

  return {
    ...(projects.length ? { projects } : {}),
    ...(boqItems.length ? { boqItems } : {}),
    ...(tenders.length ? { tenders } : {}),
    ...(preBidQueries.length ? { preBidQueries } : {}),
    ...(Object.keys(commercialBudgets).length ? { commercialBudgets } : {}),
    ...(Object.keys(contractCommercialTerms).length ? { contractCommercialTerms } : {}),
    ...(raBills.length ? { raBills } : {}),
    ...(variationOrders.length ? { variationOrders } : {}),
    ...(Object.keys(qtoConfigs).length ? { qtoConfigs } : {}),
  };
}

// ============================================================================
// 3. FINANCE & ACCOUNTS EXCEL EXPORT / IMPORT
// ============================================================================

export function exportFinanceExcelWorkbook(params: {
  activeProjectCode: string;
  projects: Project[];
  raBills: RABill[];
  mbEntries: MeasurementBookEntry[];
  boqItems: BOQItem[];
  workOrders: SubcontractWorkOrder[];
  extraItems: ExtraItemAnalysis[];
  supplierAPInvoices: SupplierAPInvoice[];
  gstReturns: GSTReturnRecord[];
  contractCommercialTerms: Record<string, ContractCommercialTerms>;
}) {
  const termsRows = Object.entries(params.contractCommercialTerms).map(([projectId, t]) => ({
    projectId,
    startDate: t.startDate,
    retentionPct: t.retentionPct,
    advanceRec: t.advanceRec,
    dlpMonths: t.dlpMonths,
    gstPct: t.gstPct,
    tdsPct: t.tdsPct,
    bocwCessPct: t.bocwCessPct ?? 1,
    mosCreditPct: t.mosCreditPct ?? 75,
  }));

  downloadExcelWorkbook(
    `SAMS_Finance_Backup_${params.activeProjectCode}_${new Date().toISOString().slice(0, 10)}.xlsx`,
    [
      { name: 'Projects', rows: params.projects.map(projectToExcelRow) },
      { name: 'RA_Bills', rows: params.raBills as unknown as Record<string, unknown>[] },
      { name: 'MB_Entries', rows: params.mbEntries as unknown as Record<string, unknown>[] },
      { name: 'BOQ_Items', rows: params.boqItems as unknown as Record<string, unknown>[] },
      { name: 'Work_Orders', rows: params.workOrders as unknown as Record<string, unknown>[] },
      { name: 'Extra_Items', rows: params.extraItems as unknown as Record<string, unknown>[] },
      { name: 'Supplier_AP_Invoices', rows: params.supplierAPInvoices as unknown as Record<string, unknown>[] },
      { name: 'GST_Returns', rows: params.gstReturns as unknown as Record<string, unknown>[] },
      { name: 'Contract_Terms', rows: termsRows },
    ]
  );
}

export async function parseFinanceExcelWorkbook(file: File): Promise<{
  projects?: Partial<Project>[];
  raBills?: RABill[];
  mbEntries?: MeasurementBookEntry[];
  boqItems?: BOQItem[];
  workOrders?: SubcontractWorkOrder[];
  extraItems?: ExtraItemAnalysis[];
  supplierAPInvoices?: SupplierAPInvoice[];
  gstReturns?: GSTReturnRecord[];
  contractCommercialTerms?: Record<string, ContractCommercialTerms>;
}> {
  const sheets = await readExcelWorkbook(file);
  const projectRows = findSheet(sheets, 'Projects');
  const raRows = findSheet(sheets, 'RA_Bills', 'RABills');
  const mbRows = findSheet(sheets, 'MB_Entries', 'MB');
  const boqRows = findSheet(sheets, 'BOQ_Items', 'BOQ');
  const woRows = findSheet(sheets, 'Work_Orders', 'WorkOrders');
  const eiRows = findSheet(sheets, 'Extra_Items', 'ExtraItems');
  const apRows = findSheet(sheets, 'Supplier_AP_Invoices', 'AP_Invoices');
  const gstRows = findSheet(sheets, 'GST_Returns', 'GSTReturns');
  const termRows = findSheet(sheets, 'Contract_Terms', 'Terms');

  const projects = projectRows
    .map((r) => excelRowToProject(r))
    .filter((p): p is Partial<Project> => Boolean(p));

  const raBills: RABill[] = raRows
    .filter((r) => strVal(pick(r, 'billNumber')))
    .map((r, i) => ({
      id: strVal(pick(r, 'id')) || `RA-XLS-${Date.now()}-${i}`,
      projectId: strVal(pick(r, 'projectId'), 'PRJ-MUM-01'),
      billNumber: strVal(pick(r, 'billNumber')),
      contractorName: strVal(pick(r, 'contractorName')) || undefined,
      gstin: strVal(pick(r, 'gstin')) || undefined,
      periodEnd: parseExcelDateToISO(pick(r, 'periodEnd')) || strVal(pick(r, 'periodEnd')),
      grossValue: numVal(pick(r, 'grossValue'), 0),
      retentionPct: numVal(pick(r, 'retentionPct'), 10),
      mobAdvanceRecovery: numVal(pick(r, 'mobAdvanceRecovery'), 0),
      gstPct: numVal(pick(r, 'gstPct'), 18),
      tdsPct: numVal(pick(r, 'tdsPct'), 2),
      utrNumber: strVal(pick(r, 'utrNumber')) || undefined,
      bankName: strVal(pick(r, 'bankName')) || undefined,
      approvalStep: pick(r, 'approvalStep') !== undefined ? numVal(pick(r, 'approvalStep'), 1) : undefined,
      status: strVal(pick(r, 'status'), 'Under QS Verification') as RABill['status'],
    }));

  const mbEntries: MeasurementBookEntry[] = mbRows
    .filter((r) => strVal(pick(r, 'mbNumber', 'description')))
    .map((r, i) => ({
      id: strVal(pick(r, 'id')) || `MB-XLS-${Date.now()}-${i}`,
      projectId: strVal(pick(r, 'projectId'), 'PRJ-MUM-01'),
      mbNumber: strVal(pick(r, 'mbNumber'), `MB-${i + 1}`),
      boqCode: strVal(pick(r, 'boqCode')),
      wirRef: strVal(pick(r, 'wirRef')),
      locationGrid: strVal(pick(r, 'locationGrid')) || undefined,
      description: strVal(pick(r, 'description')),
      nos: numVal(pick(r, 'nos'), 1),
      length: numVal(pick(r, 'length'), 0),
      width: numVal(pick(r, 'width'), 0),
      height: numVal(pick(r, 'height'), 0),
      unit: strVal(pick(r, 'unit'), 'cum'),
      recordedDate: parseExcelDateToISO(pick(r, 'recordedDate')) || strVal(pick(r, 'recordedDate')),
    }));

  const boqItems: BOQItem[] = boqRows
    .filter((r) => strVal(pick(r, 'boqCode', 'description')))
    .map((r, i) => ({
      id: strVal(pick(r, 'id')) || `BOQ-XLS-${Date.now()}-${i}`,
      projectId: strVal(pick(r, 'projectId'), 'PRJ-MUM-01'),
      boqCode: strVal(pick(r, 'boqCode'), `BOQ-${i + 1}`),
      isCode: strVal(pick(r, 'isCode'), 'IS 1200'),
      description: strVal(pick(r, 'description')),
      category: strVal(pick(r, 'category'), 'Civil & Structural'),
      discipline: strVal(pick(r, 'discipline')) || undefined,
      unit: strVal(pick(r, 'unit'), 'LS'),
      boqQty: numVal(pick(r, 'boqQty'), 0),
      executedQty: numVal(pick(r, 'executedQty'), 0),
      rate: numVal(pick(r, 'rate'), 0),
      actualRate: pick(r, 'actualRate') !== undefined ? numVal(pick(r, 'actualRate'), 0) : undefined,
      drawingRef: strVal(pick(r, 'drawingRef')) || undefined,
    }));

  const workOrders: SubcontractWorkOrder[] = woRows
    .filter((r) => strVal(pick(r, 'woNumber', 'contractorName')))
    .map((r, i) => ({
      id: strVal(pick(r, 'id')) || `WO-XLS-${Date.now()}-${i}`,
      projectId: strVal(pick(r, 'projectId'), 'PRJ-MUM-01'),
      woNumber: strVal(pick(r, 'woNumber'), `WO-${i + 1}`),
      contractorName: strVal(pick(r, 'contractorName')),
      gstin: strVal(pick(r, 'gstin')),
      scope: strVal(pick(r, 'scope')),
      supplySplit: strVal(pick(r, 'supplySplit')) || undefined,
      measurementStandard: strVal(pick(r, 'measurementStandard')) || undefined,
      retentionPct: pick(r, 'retentionPct') !== undefined ? numVal(pick(r, 'retentionPct'), 10) : undefined,
      mobAdvancePct: pick(r, 'mobAdvancePct') !== undefined ? numVal(pick(r, 'mobAdvancePct'), 10) : undefined,
      contractValue: numVal(pick(r, 'contractValue'), 0),
      certifiedToDate: numVal(pick(r, 'certifiedToDate'), 0),
      status: strVal(pick(r, 'status'), 'Active') as SubcontractWorkOrder['status'],
    }));

  const extraItems: ExtraItemAnalysis[] = eiRows
    .filter((r) => strVal(pick(r, 'itemCode', 'description')))
    .map((r, i) => ({
      id: strVal(pick(r, 'id')) || `EI-XLS-${Date.now()}-${i}`,
      projectId: strVal(pick(r, 'projectId'), 'PRJ-MUM-01'),
      itemCode: strVal(pick(r, 'itemCode'), `EI-${i + 1}`),
      description: strVal(pick(r, 'description')),
      unit: strVal(pick(r, 'unit'), 'LS'),
      materialCost: numVal(pick(r, 'materialCost'), 0),
      labourCost: numVal(pick(r, 'labourCost'), 0),
      plantCost: numVal(pick(r, 'plantCost'), 0),
      overheadProfitPct: numVal(pick(r, 'overheadProfitPct'), 15),
      notes: strVal(pick(r, 'notes')) || undefined,
      status: strVal(pick(r, 'status'), 'Pending Engineer Rate Analysis') as ExtraItemAnalysis['status'],
    }));

  const supplierAPInvoices: SupplierAPInvoice[] = apRows
    .filter((r) => strVal(pick(r, 'grnNumber', 'supplierName')))
    .map((r, i) => ({
      id: strVal(pick(r, 'id')) || `AP-XLS-${Date.now()}-${i}`,
      projectId: strVal(pick(r, 'projectId'), 'PRJ-MUM-01'),
      grnNumber: strVal(pick(r, 'grnNumber')),
      supplierName: strVal(pick(r, 'supplierName')),
      itemDescription: strVal(pick(r, 'itemDescription')),
      acceptedQty: numVal(pick(r, 'acceptedQty'), 0),
      unit: strVal(pick(r, 'unit')) || undefined,
      invoiceGrossInclGST: numVal(pick(r, 'invoiceGrossInclGST'), 0),
      gstPct: numVal(pick(r, 'gstPct'), 18),
      postingStatus: strVal(pick(r, 'postingStatus'), 'Posted to Accounts Payable') as SupplierAPInvoice['postingStatus'],
      invoiceDate: parseExcelDateToISO(pick(r, 'invoiceDate')) || strVal(pick(r, 'invoiceDate')),
    }));

  const gstReturns: GSTReturnRecord[] = gstRows
    .filter((r) => strVal(pick(r, 'period', 'returnType')))
    .map((r, i) => ({
      id: strVal(pick(r, 'id')) || `GST-XLS-${Date.now()}-${i}`,
      projectId: strVal(pick(r, 'projectId'), 'PRJ-MUM-01'),
      period: strVal(pick(r, 'period')),
      returnType: strVal(pick(r, 'returnType'), 'GSTR-1 & GSTR-3B') as GSTReturnRecord['returnType'],
      outputTaxOrLiability: numVal(pick(r, 'outputTaxOrLiability'), 0),
      itcClaimed: numVal(pick(r, 'itcClaimed'), 0),
      netPayable: numVal(pick(r, 'netPayable'), 0),
      challanRef: strVal(pick(r, 'challanRef')),
      filingDate: parseExcelDateToISO(pick(r, 'filingDate')) || strVal(pick(r, 'filingDate')),
      status: strVal(pick(r, 'status'), 'Ready to File') as GSTReturnRecord['status'],
    }));

  const contractCommercialTerms: Record<string, ContractCommercialTerms> = {};
  termRows.forEach((r) => {
    const pid = strVal(pick(r, 'projectId'));
    if (!pid) return;
    contractCommercialTerms[pid] = {
      startDate: parseExcelDateToISO(pick(r, 'startDate')) || strVal(pick(r, 'startDate'), '2025-04-01'),
      retentionPct: numVal(pick(r, 'retentionPct'), 10),
      advanceRec: numVal(pick(r, 'advanceRec'), 10),
      dlpMonths: numVal(pick(r, 'dlpMonths'), 12),
      gstPct: numVal(pick(r, 'gstPct'), 18),
      tdsPct: numVal(pick(r, 'tdsPct'), 2),
      bocwCessPct: numVal(pick(r, 'bocwCessPct'), 1),
      mosCreditPct: numVal(pick(r, 'mosCreditPct'), 75),
    };
  });

  return {
    ...(projects.length ? { projects } : {}),
    ...(raBills.length ? { raBills } : {}),
    ...(mbEntries.length ? { mbEntries } : {}),
    ...(boqItems.length ? { boqItems } : {}),
    ...(workOrders.length ? { workOrders } : {}),
    ...(extraItems.length ? { extraItems } : {}),
    ...(supplierAPInvoices.length ? { supplierAPInvoices } : {}),
    ...(gstReturns.length ? { gstReturns } : {}),
    ...(Object.keys(contractCommercialTerms).length ? { contractCommercialTerms } : {}),
  };
}

// ============================================================================
// 4. HR & ADMINISTRATION EXCEL EXPORT / IMPORT
// ============================================================================

export function exportHRExcelWorkbook(params: {
  activeProjectCode: string;
  projects: Project[];
  employees: EmployeeRecord[];
  hrCandidates: HRCandidate[];
  hrCredentials: HRCredentialRecord[];
  campAudits: CampAuditRecord[];
  assets: AssetRecord[];
}) {
  downloadExcelWorkbook(`${params.activeProjectCode}_Indian_HR_Compliance_Backup.xlsx`, [
    { name: 'Projects', rows: params.projects.map(projectToExcelRow) },
    { name: 'Employees', rows: params.employees as unknown as Record<string, unknown>[] },
    { name: 'HR_Candidates', rows: params.hrCandidates as unknown as Record<string, unknown>[] },
    { name: 'HR_Credentials', rows: params.hrCredentials as unknown as Record<string, unknown>[] },
    { name: 'Camp_Audits', rows: params.campAudits as unknown as Record<string, unknown>[] },
    { name: 'Assets', rows: params.assets as unknown as Record<string, unknown>[] },
  ]);
}

export async function parseHRExcelWorkbook(file: File): Promise<{
  projects?: Partial<Project>[];
  employees?: EmployeeRecord[];
  hrCandidates?: HRCandidate[];
  hrCredentials?: HRCredentialRecord[];
  campAudits?: CampAuditRecord[];
  assets?: AssetRecord[];
}> {
  const sheets = await readExcelWorkbook(file);
  const projectRows = findSheet(sheets, 'Projects');
  const empRows = findSheet(sheets, 'Employees');
  const candRows = findSheet(sheets, 'HR_Candidates', 'Candidates');
  const credRows = findSheet(sheets, 'HR_Credentials', 'Credentials');
  const auditRows = findSheet(sheets, 'Camp_Audits', 'Audits');
  const assetRows = findSheet(sheets, 'Assets');

  const projects = projectRows
    .map((r) => excelRowToProject(r))
    .filter((p): p is Partial<Project> => Boolean(p));

  const employees: EmployeeRecord[] = empRows
    .filter((r) => strVal(pick(r, 'name', 'empCode')))
    .map((r, i) => ({
      id: strVal(pick(r, 'id')) || `EMP-XLS-${Date.now()}-${i}`,
      projectId: strVal(pick(r, 'projectId'), 'PRJ-MUM-01'),
      empCode: strVal(pick(r, 'empCode'), `EMP-${i + 1}`),
      name: strVal(pick(r, 'name')),
      designation: strVal(pick(r, 'designation')),
      department: strVal(pick(r, 'department'), 'Site Engineering') as EmployeeRecord['department'],
      pan: strVal(pick(r, 'pan')),
      aadhaarMasked: strVal(pick(r, 'aadhaarMasked')),
      uan: strVal(pick(r, 'uan')),
      esicNo: strVal(pick(r, 'esicNo')),
      bocwReg: strVal(pick(r, 'bocwReg')),
      monthlyBasic: numVal(pick(r, 'monthlyBasic'), 0),
      monthlyAllowances: numVal(pick(r, 'monthlyAllowances'), 0),
      overtimePay: pick(r, 'overtimePay') !== undefined ? numVal(pick(r, 'overtimePay'), 0) : undefined,
      yearsOfService: pick(r, 'yearsOfService') !== undefined ? numVal(pick(r, 'yearsOfService'), 1) : undefined,
      joiningDate: parseExcelDateToISO(pick(r, 'joiningDate')) || strVal(pick(r, 'joiningDate')),
      status: strVal(pick(r, 'status'), 'Active') as EmployeeRecord['status'],
    }));

  const hrCandidates: HRCandidate[] = candRows
    .filter((r) => strVal(pick(r, 'name', 'role')))
    .map((r, i) => ({
      id: strVal(pick(r, 'id')) || `CAN-XLS-${Date.now()}-${i}`,
      projectId: strVal(pick(r, 'projectId'), 'PRJ-MUM-01'),
      name: strVal(pick(r, 'name')),
      role: strVal(pick(r, 'role')),
      department: strVal(pick(r, 'department'), 'Site Engineering') as HRCandidate['department'],
      originAndExp: strVal(pick(r, 'originAndExp')),
      grossPayINR: numVal(pick(r, 'grossPayINR'), 0),
      stage: strVal(pick(r, 'stage'), 'Applied') as HRCandidate['stage'],
    }));

  const hrCredentials: HRCredentialRecord[] = credRows
    .filter((r) => strVal(pick(r, 'empName', 'refNumber')))
    .map((r, i) => ({
      id: strVal(pick(r, 'id')) || `CRD-XLS-${Date.now()}-${i}`,
      projectId: strVal(pick(r, 'projectId'), 'PRJ-MUM-01'),
      empName: strVal(pick(r, 'empName')),
      panOrAadhaar: strVal(pick(r, 'panOrAadhaar')),
      credentialType: strVal(pick(r, 'credentialType'), 'BOCW Worker ID') as HRCredentialRecord['credentialType'],
      refNumber: strVal(pick(r, 'refNumber')),
      issueDate: parseExcelDateToISO(pick(r, 'issueDate')) || strVal(pick(r, 'issueDate')),
      expDate: parseExcelDateToISO(pick(r, 'expDate')) || strVal(pick(r, 'expDate')),
    }));

  const campAudits: CampAuditRecord[] = auditRows
    .filter((r) => strVal(pick(r, 'campName')))
    .map((r, i) => ({
      id: strVal(pick(r, 'id')) || `CMP-XLS-${Date.now()}-${i}`,
      projectId: strVal(pick(r, 'projectId'), 'PRJ-MUM-01'),
      campName: strVal(pick(r, 'campName')),
      locationZone: strVal(pick(r, 'locationZone')) || undefined,
      capacityBeds: pick(r, 'capacityBeds') !== undefined ? numVal(pick(r, 'capacityBeds'), 0) : undefined,
      occupants: numVal(pick(r, 'occupants'), 0),
      drinkingWaterScore: numVal(pick(r, 'drinkingWaterScore'), 90),
      sanitationScore: numVal(pick(r, 'sanitationScore'), 90),
      medicalAidReady: boolVal(pick(r, 'medicalAidReady'), true),
      lastAuditDate: parseExcelDateToISO(pick(r, 'lastAuditDate')) || strVal(pick(r, 'lastAuditDate')),
      transportAllocation: strVal(pick(r, 'transportAllocation')) || undefined,
      remarks: strVal(pick(r, 'remarks')),
      status: strVal(pick(r, 'status'), 'Compliant') as CampAuditRecord['status'],
    }));

  const assets: AssetRecord[] = assetRows
    .filter((r) => strVal(pick(r, 'assetCode', 'name')))
    .map((r, i) => ({
      id: strVal(pick(r, 'id')) || `AST-XLS-${Date.now()}-${i}`,
      projectId: strVal(pick(r, 'projectId'), 'PRJ-MUM-01'),
      assetCode: strVal(pick(r, 'assetCode')),
      name: strVal(pick(r, 'name')),
      category: strVal(pick(r, 'category'), 'Fleet & IT') as AssetRecord['category'],
      makeModel: strVal(pick(r, 'makeModel')),
      assignedStaff: strVal(pick(r, 'assignedStaff')) || undefined,
      dailyRateINR: numVal(pick(r, 'dailyRateINR'), 0),
      utilizationPct: numVal(pick(r, 'utilizationPct'), 0),
      nextServiceDate: parseExcelDateToISO(pick(r, 'nextServiceDate')) || strVal(pick(r, 'nextServiceDate')),
      status: strVal(pick(r, 'status'), 'Operational') as AssetRecord['status'],
    }));

  return {
    ...(projects.length ? { projects } : {}),
    ...(employees.length ? { employees } : {}),
    ...(hrCandidates.length ? { hrCandidates } : {}),
    ...(hrCredentials.length ? { hrCredentials } : {}),
    ...(campAudits.length ? { campAudits } : {}),
    ...(assets.length ? { assets } : {}),
  };
}
