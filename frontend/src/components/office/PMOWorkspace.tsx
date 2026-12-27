import React, { useState, useEffect, useRef, useMemo } from 'react';
import Chart from 'chart.js/auto';
import {
  Sliders,
  Calendar,
  Flag,
  CloudRain,
  Shield,
  Upload,
  Printer,
  Plus,
  FolderOpen,
  Sparkles,
  Trash2,
  Pencil,
  X,
  RotateCcw,
  FileSpreadsheet,
  AlertTriangle,
  CheckCircle2,
  Calculator,
  LayoutDashboard,
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { PMOMilestoneTimeline } from './PMOMilestoneTimeline';
import { ImportButton } from '../import/ImportButton';
import { formatCrores } from '../../utils/formatters';
import { MilestoneGate, WBSPhase } from '../../types/erp';
import {
  buildDynamicSCurve,
  buildIndianExecutiveNarrative,
  computeActualCumulativePct,
  computeIndianDuration,
  computeIndianProjectBAC,
  computePlannedPctAtMonth,
  computeScheduleSlipDays,
  dateToMonthCoord,
  formatDisplayDate,
  hydratePlanningCoefficients,
  inferFloorsAndBasements,
  isoMonthDate,
  resolveProjectTypeCoeff,
} from '../../utils/pmoIndianEngine';
import {
  exportPMOExcelWorkbook,
  exportRowsToExcel,
  parsePMOExcelWorkbook,
} from '../../utils/excelWorkbook';

type PMOTab = 'executive' | 'wbs' | 'milestones' | 'coefficients' | 'controls';
type SCurveMode = 'progress' | 'financial';

const VIRTUAL_FOLDERS: Array<{ id: PMOTab; name: string; label: string }> = [
  { id: 'controls', name: '01_Project_Controls_Setup', label: 'Project Controls Setup' },
  { id: 'wbs', name: '02_Schedule_and_Gantt_Baselines', label: 'WBS Schedule & Gantt' },
  { id: 'milestones', name: '03_Milestone_and_Key_Events', label: 'Milestones & Gates' },
  { id: 'executive', name: '04_Executive_PMO_Reports', label: 'Executive PMO Reports' },
  { id: 'coefficients', name: '05_Planning_Coefficients_Library', label: 'Planning Coefficients Library' },
];

export const PMOWorkspace: React.FC = () => {
  const {
    activeProject,
    projects,
    setActiveProjectId,
    wbsPhases,
    milestones,
    coefficients: rawCoefficients,
    updateWBSPhaseProgress,
    addWBSPhase,
    updateWBSPhase,
    deleteWBSPhase,
    updateMilestoneGate,
    addMilestoneGate,
    deleteMilestoneGate,
    updateProjectControls,
    regenerateProjectBenchmark,
    createPMOProject,
    importPMOData,
    updatePlanningCoefficients,
    resetPlanningCoefficients,
    theme,
  } = useERP();

  const coefficients = useMemo(() => hydratePlanningCoefficients(rawCoefficients), [rawCoefficients]);

  const [tab, setTab] = useState<PMOTab>('executive');
  const [sCurveMode, setSCurveMode] = useState<SCurveMode>('progress');
  const [statusToast, setStatusToast] = useState<{ kind: 'ok' | 'warn'; msg: string } | null>(null);
  const [confirmAction, setConfirmAction] = useState<'regenWBS' | 'resetCoeff' | null>(null);

  const sCurveRef = useRef<HTMLCanvasElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string, kind: 'ok' | 'warn' = 'ok') => {
    setStatusToast({ msg, kind });
    setTimeout(() => setStatusToast(null), 4000);
  };

  const projectPhases = useMemo(
    () =>
      wbsPhases
        .filter((p) => p.projectId === activeProject.id)
        .slice()
        .sort((a, b) => a.wbsCode.localeCompare(b.wbsCode, undefined, { numeric: true })),
    [wbsPhases, activeProject.id]
  );

  const projectMilestones = useMemo(
    () =>
      milestones
        .filter((m) => m.projectId === activeProject.id)
        .slice()
        .sort((a, b) => a.baselineMonth - b.baselineMonth),
    [milestones, activeProject.id]
  );

  // Live Indian EVM & Schedule Metrics
  const bacINR = useMemo(() => {
    const computed = computeIndianProjectBAC(activeProject.buaSqM, activeProject.type, coefficients);
    return activeProject.baselineBudget > 0 ? activeProject.baselineBudget : computed;
  }, [activeProject.buaSqM, activeProject.type, activeProject.baselineBudget, coefficients]);

  const actualPct = useMemo(
    () => computeActualCumulativePct(projectPhases, activeProject.progress),
    [projectPhases, activeProject.progress]
  );

  const plannedPctNow = useMemo(() => {
    if (projectPhases.length > 0) {
      return computePlannedPctAtMonth(projectPhases, activeProject.currentMonth);
    }
    return Math.min(
      100,
      Math.max(1, Number(((activeProject.currentMonth / Math.max(1, activeProject.durationMonths)) * 100).toFixed(1)))
    );
  }, [projectPhases, activeProject.currentMonth, activeProject.durationMonths]);

  const spi = plannedPctNow > 0 ? Number((actualPct / plannedPctNow).toFixed(2)) : 1.0;
  const evmEarnedValue = (actualPct / 100) * bacINR;
  const evmPlannedValue = (plannedPctNow / 100) * bacINR;
  const hasActualCost = (activeProject.actualCost || 0) > 0;
  const cpi = hasActualCost ? Number((evmEarnedValue / activeProject.actualCost).toFixed(2)) : null;

  const slipDays = useMemo(
    () => computeScheduleSlipDays(projectPhases, activeProject.currentMonth, actualPct),
    [projectPhases, activeProject.currentMonth, actualPct]
  );

  const achievedGates = projectMilestones.filter((m) => m.status === 'Completed').length;
  const criticalRiskLabel = spi < 0.9 ? 'High Risk' : spi < 0.98 ? 'Medium Risk' : 'Low Risk';

  const inferredDims = useMemo(() => inferFloorsAndBasements(activeProject), [activeProject]);

  const executiveNarrative = useMemo(
    () =>
      buildIndianExecutiveNarrative(activeProject, {
        actualPct,
        plannedPct: plannedPctNow,
        spi,
        bacINR,
        riskLabel: criticalRiskLabel,
      }),
    [activeProject, actualPct, plannedPctNow, spi, bacINR, criticalRiskLabel]
  );

  const dynamicSCurve = useMemo(
    () => buildDynamicSCurve(activeProject, projectPhases, bacINR),
    [activeProject, projectPhases, bacINR]
  );

  // Render Baseline Progress / Financial S-Curve Chart
  useEffect(() => {
    if (tab !== 'executive' || !sCurveRef.current) return;
    const isDark = theme === 'dark';
    const textColor = isDark ? '#C4D2CB' : '#718078';
    const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(39,51,47,0.08)';

    const labels = dynamicSCurve.map((r) => r.monthLabel);
    const datasets =
      sCurveMode === 'progress'
        ? [
            {
              label: 'Planned Early S-Curve (%)',
              data: dynamicSCurve.map((r) => r.plannedPct),
              borderColor: '#B99A65',
              backgroundColor: 'rgba(130, 107, 82, 0.08)',
              borderDash: [5, 4],
              fill: true,
              tension: 0.3,
              pointRadius: 2,
            },
            {
              label: 'Actual Earned Progress (%)',
              data: dynamicSCurve.map((r) => r.actualPct),
              borderColor: '#27865A',
              backgroundColor: 'rgba(67, 133, 107, 0.16)',
              fill: true,
              tension: 0.25,
              pointRadius: 3,
              spanGaps: false,
            },
          ]
        : [
            {
              label: 'Planned Value (₹ Cr)',
              data: dynamicSCurve.map((r) => r.plannedCostCr),
              borderColor: '#B99A65',
              borderDash: [5, 4],
              fill: false,
              tension: 0.3,
              pointRadius: 2,
            },
            {
              label: 'Actual Spend (₹ Cr)',
              data: dynamicSCurve.map((r) => r.actualCostCr),
              borderColor: '#27865A',
              backgroundColor: 'rgba(67, 133, 107, 0.16)',
              fill: true,
              tension: 0.25,
              pointRadius: 3,
              spanGaps: false,
            },
          ];

    const chart = new Chart(sCurveRef.current, {
      type: 'line',
      data: { labels, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { labels: { color: textColor, font: { size: 11 } } },
          tooltip: {
            callbacks: {
              title: (items) => {
                const idx = items[0]?.dataIndex ?? 0;
                const pt = dynamicSCurve[idx];
                if (!pt) return '';
                return pt.periodDate
                  ? `${pt.monthLabel} (${formatDisplayDate(pt.periodDate)})`
                  : pt.monthLabel;
              },
            },
          },
        },
        scales: {
          x: {
            ticks: { color: textColor, maxRotation: 45, autoSkip: true, maxTicksLimit: 12 },
            grid: { display: false },
          },
          y: {
            min: 0,
            max: sCurveMode === 'progress' ? 100 : undefined,
            ticks: {
              color: textColor,
              callback: (v) => (sCurveMode === 'progress' ? `${v}%` : `₹${v} Cr`),
            },
            grid: { color: gridColor },
          },
        },
      },
    });
    return () => chart.destroy();
  }, [tab, sCurveMode, dynamicSCurve, theme]);

  // --- WBS Activity Form State ---
  const [editingPhaseId, setEditingPhaseId] = useState<string | null>(null);
  const [actWbs, setActWbs] = useState('');
  const [actName, setActName] = useState('');
  const [actStart, setActStart] = useState(1);
  const [actFinish, setActFinish] = useState(3);
  const [actStartDate, setActStartDate] = useState(
    activeProject.startDate ? isoMonthDate(activeProject.startDate, 0, false) : ''
  );
  const [actFinishDate, setActFinishDate] = useState(
    activeProject.startDate ? isoMonthDate(activeProject.startDate, 2, true) : ''
  );
  const [actWeight, setActWeight] = useState(10);
  const [actProgress, setActProgress] = useState(0);
  const [actPred, setActPred] = useState('');
  const [actOwner, setActOwner] = useState('Project Manager');
  const [actCritical, setActCritical] = useState(false);

  const resetActivityForm = () => {
    setEditingPhaseId(null);
    setActWbs('');
    setActName('');
    setActStart(1);
    setActFinish(3);
    setActStartDate(activeProject.startDate ? isoMonthDate(activeProject.startDate, 0, false) : '');
    setActFinishDate(activeProject.startDate ? isoMonthDate(activeProject.startDate, 2, true) : '');
    setActWeight(10);
    setActProgress(0);
    setActPred('');
    setActOwner('Project Manager');
    setActCritical(false);
  };

  const handleEditActivity = (ph: WBSPhase) => {
    setEditingPhaseId(ph.id);
    setActWbs(ph.wbsCode);
    setActName(ph.name);
    setActStart(ph.startMonth);
    setActFinish(Number((ph.startMonth + Math.max(0.5, ph.durationMonths)).toFixed(2)));
    setActStartDate(
      ph.startDate || (activeProject.startDate ? isoMonthDate(activeProject.startDate, ph.startMonth - 1, false) : '')
    );
    setActFinishDate(
      ph.finishDate ||
        (activeProject.startDate
          ? isoMonthDate(activeProject.startDate, ph.startMonth + Math.max(0.5, ph.durationMonths) - 1, true)
          : '')
    );
    setActWeight(ph.weightPct);
    setActProgress(ph.progress);
    const predCodes = ph.predecessorIds
      .map((pid) => projectPhases.find((p) => p.id === pid)?.wbsCode || pid)
      .join(', ');
    setActPred(predCodes);
    setActOwner(ph.owner);
    setActCritical(ph.isCritical);
  };

  const handleSaveActivity = (e: React.FormEvent) => {
    e.preventDefault();
    let s = Math.max(1, Number(actStart) || 1);
    let f = Math.max(s + 0.5, Number(actFinish) || s + 2);
    if (activeProject.startDate && actStartDate) {
      s = dateToMonthCoord(activeProject.startDate, actStartDate, false);
      if (actFinishDate) {
        f = Math.max(s + 0.5, dateToMonthCoord(activeProject.startDate, actFinishDate, true));
      }
    }
    const dur = Math.max(0.5, Number((f - s).toFixed(2)));
    const wk = activeProject.workDaysPerWeek || coefficients.workDaysPerWeek || 6;

    const predTokens = actPred
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const predecessorIds = predTokens
      .map((tok) => projectPhases.find((p) => p.wbsCode === tok || p.id === tok)?.id)
      .filter((x): x is string => Boolean(x));

    const payload: Omit<WBSPhase, 'id'> = {
      projectId: activeProject.id,
      wbsCode: actWbs.trim() || `${projectPhases.length + 1}.0`,
      name: actName.trim(),
      startMonth: s,
      durationMonths: dur,
      progress: Math.max(0, Math.min(100, actProgress)),
      weightPct: Math.max(0.1, actWeight),
      isCritical: actCritical,
      predecessorIds,
      owner: actOwner.trim() || 'PMO Cell',
      status: actProgress >= 100 ? 'Completed' : actProgress > 0 ? 'In Progress' : 'Planned',
      startDate: actStartDate || (activeProject.startDate ? isoMonthDate(activeProject.startDate, s - 1) : undefined),
      finishDate:
        actFinishDate || (activeProject.startDate ? isoMonthDate(activeProject.startDate, f - 1, true) : undefined),
      workingDays: Math.max(1, Math.round(dur * wk * 4.345)),
    };

    if (editingPhaseId) {
      updateWBSPhase(editingPhaseId, payload);
      showToast(`Updated WBS activity ${payload.wbsCode}`);
    } else {
      addWBSPhase(payload);
      showToast(`Added WBS activity ${payload.wbsCode}`);
    }
    resetActivityForm();
  };

  // --- Milestone Modal State ---
  const [msModalOpen, setMsModalOpen] = useState(false);
  const [editingMsId, setEditingMsId] = useState<string | null>(null);
  const [msCode, setMsCode] = useState('');
  const [msTitle, setMsTitle] = useState('');
  const [msBaseline, setMsBaseline] = useState(12);
  const [msForecast, setMsForecast] = useState(12);
  const [msTargetDate, setMsTargetDate] = useState('');
  const [msForecastDate, setMsForecastDate] = useState('');
  const [msStatus, setMsStatus] = useState<MilestoneGate['status']>('On-Track');
  const [msNote, setMsNote] = useState('');

  const openNewMilestoneModal = () => {
    const defMonth = Math.min(activeProject.durationMonths, activeProject.currentMonth + 2);
    const defDate = activeProject.startDate ? isoMonthDate(activeProject.startDate, Math.max(0, defMonth - 1), true) : '';
    setEditingMsId(null);
    setMsCode(`G${projectMilestones.length + 1}`);
    setMsTitle('');
    setMsBaseline(defMonth);
    setMsForecast(defMonth);
    setMsTargetDate(defDate);
    setMsForecastDate(defDate);
    setMsStatus('On-Track');
    setMsNote('');
    setMsModalOpen(true);
  };

  const openEditMilestoneModal = (m: MilestoneGate) => {
    setEditingMsId(m.id);
    setMsCode(m.code);
    setMsTitle(m.title);
    setMsBaseline(m.baselineMonth);
    setMsForecast(m.forecastMonth);
    setMsTargetDate(
      m.targetDate ||
        (activeProject.startDate ? isoMonthDate(activeProject.startDate, Math.max(0, m.baselineMonth - 1), true) : '')
    );
    setMsForecastDate(
      m.forecastDate ||
        (activeProject.startDate ? isoMonthDate(activeProject.startDate, Math.max(0, m.forecastMonth - 1), true) : '')
    );
    setMsStatus(m.status);
    setMsNote(m.contractPenaltyNote || '');
    setMsModalOpen(true);
  };

  const handleSaveMilestone = (e: React.FormEvent) => {
    e.preventDefault();
    const targetDate =
      msTargetDate ||
      (activeProject.startDate ? isoMonthDate(activeProject.startDate, Math.max(0, msBaseline - 1), true) : undefined);
    const forecastDate =
      msForecastDate ||
      (activeProject.startDate ? isoMonthDate(activeProject.startDate, Math.max(0, msForecast - 1), true) : undefined);
    if (editingMsId) {
      updateMilestoneGate(editingMsId, {
        code: msCode.trim() || 'G1',
        title: msTitle.trim(),
        baselineMonth: msBaseline,
        forecastMonth: msForecast,
        status: msStatus,
        contractPenaltyNote: msNote.trim() || undefined,
        targetDate,
        forecastDate,
      });
      showToast(`Updated milestone ${msCode}`);
    } else {
      addMilestoneGate({
        projectId: activeProject.id,
        code: msCode.trim() || `G${projectMilestones.length + 1}`,
        title: msTitle.trim(),
        baselineMonth: msBaseline,
        forecastMonth: msForecast,
        status: msStatus,
        contractPenaltyNote: msNote.trim() || undefined,
        phaseId: projectPhases[0]?.id || '',
        targetDate,
        forecastDate,
      });
      showToast(`Added milestone gate ${msCode}`);
    }
    setMsModalOpen(false);
  };

  // --- New PMO Project Modal State ---
  const [newProjModalOpen, setNewProjModalOpen] = useState(false);
  const [npName, setNpName] = useState('');
  const [npCode, setNpCode] = useState('');
  const [npLocation, setNpLocation] = useState('Mumbai, Maharashtra');
  const [npRegion, setNpRegion] = useState('Mumbai');
  const [npType, setNpType] = useState('Luxury High-Rise Residential Tower');
  const [npBua, setNpBua] = useState(32000);
  const [npFloors, setNpFloors] = useState(20);
  const [npBasements, setNpBasements] = useState(1);
  const [npDuration, setNpDuration] = useState('');
  const [npStartDate, setNpStartDate] = useState(`${new Date().toISOString().slice(0, 7)}-01`);
  const [npGrade, setNpGrade] = useState<'Standard' | 'Premium' | 'Luxury'>('Standard');

  const handleCreateNewPMOProject = (e: React.FormEvent) => {
    e.preventDefault();
    createPMOProject({
      name: npName.trim(),
      code: npCode.trim(),
      location: npLocation.trim(),
      region: npRegion,
      type: npType,
      buaSqM: Math.max(500, npBua),
      floors: Math.max(1, npFloors),
      basements: Math.max(0, npBasements),
      durationMonths: npDuration ? Number(npDuration) : undefined,
      startDate: npStartDate,
      grade: npGrade,
      workDaysPerWeek: coefficients.workDaysPerWeek || 6,
    });
    setNewProjModalOpen(false);
    setNpName('');
    setNpCode('');
    setNpDuration('');
    showToast('Initialized new Indian PMO Controls project');
  };

  // --- Controls Setup Form State ---
  const [cfgName, setCfgName] = useState(activeProject.name);
  const [cfgCode, setCfgCode] = useState(activeProject.code);
  const [cfgLocation, setCfgLocation] = useState(activeProject.location);
  const [cfgRegion, setCfgRegion] = useState(activeProject.region || activeProject.city || 'Mumbai');
  const [cfgType, setCfgType] = useState(activeProject.type);
  const [cfgBua, setCfgBua] = useState(activeProject.buaSqM);
  const [cfgFloors, setCfgFloors] = useState(inferredDims.floors);
  const [cfgBasements, setCfgBasements] = useState(inferredDims.basements);
  const [cfgDuration, setCfgDuration] = useState(
    activeProject.autoDuration === false ? String(activeProject.durationMonths) : ''
  );
  const [cfgCurrentMonth, setCfgCurrentMonth] = useState(activeProject.currentMonth);
  const [cfgStartDate, setCfgStartDate] = useState(activeProject.startDate || '');
  const [cfgGrade, setCfgGrade] = useState<'Standard' | 'Premium' | 'Luxury'>(
    activeProject.grade || 'Standard'
  );
  const [cfgWorkDays, setCfgWorkDays] = useState(
    activeProject.workDaysPerWeek || coefficients.workDaysPerWeek || 6
  );
  const [cfgActualCost, setCfgActualCost] = useState(activeProject.actualCost || 0);
  const [cfgMode, setCfgMode] = useState<'BENCHMARK' | 'PRIMAVERA'>(activeProject.controlMode);

  useEffect(() => {
    const dims = inferFloorsAndBasements(activeProject);
    setCfgName(activeProject.name);
    setCfgCode(activeProject.code);
    setCfgLocation(activeProject.location);
    setCfgRegion(activeProject.region || activeProject.city || 'Mumbai');
    setCfgType(activeProject.type);
    setCfgBua(activeProject.buaSqM);
    setCfgFloors(dims.floors);
    setCfgBasements(dims.basements);
    setCfgDuration(activeProject.autoDuration === false ? String(activeProject.durationMonths) : '');
    setCfgCurrentMonth(activeProject.currentMonth);
    setCfgStartDate(activeProject.startDate || '');
    setCfgGrade(activeProject.grade || 'Standard');
    setCfgWorkDays(activeProject.workDaysPerWeek || coefficients.workDaysPerWeek || 6);
    setCfgActualCost(activeProject.actualCost || 0);
    setCfgMode(activeProject.controlMode);
  }, [activeProject, coefficients.workDaysPerWeek]);

  const previewDuration = useMemo(
    () =>
      computeIndianDuration(
        {
          type: cfgType,
          region: cfgRegion,
          buaSqM: cfgBua,
          floors: cfgFloors,
          basements: cfgBasements,
          grade: cfgGrade,
          workDaysPerWeek: cfgWorkDays,
        },
        coefficients
      ),
    [cfgType, cfgRegion, cfgBua, cfgFloors, cfgBasements, cfgGrade, cfgWorkDays, coefficients]
  );

  const previewBAC = useMemo(
    () => computeIndianProjectBAC(cfgBua, cfgType, coefficients),
    [cfgBua, cfgType, coefficients]
  );

  const previewTypeCoeff = useMemo(
    () => resolveProjectTypeCoeff(cfgType, coefficients),
    [cfgType, coefficients]
  );

  const commitControlsChanges = () => {
    const parsedDur = Number(cfgDuration);
    const autoDuration = !cfgDuration || Number.isNaN(parsedDur) || parsedDur <= 0;
    const finalDuration = autoDuration ? previewDuration : Math.max(6, Math.round(parsedDur));
    const configSummary = `${cfgBasements > 0 ? `${cfgBasements}B+` : ''}G+${Math.max(
      0,
      cfgFloors - 1
    )} · ${cfgFloors} Floors · ${cfgBasements} Basements`;

    updateProjectControls(activeProject.id, {
      name: cfgName.trim() || activeProject.name,
      code: cfgCode.trim() || activeProject.code,
      location: cfgLocation.trim() || activeProject.location,
      city: cfgRegion,
      region: cfgRegion,
      type: cfgType,
      configuration: configSummary,
      buaSqM: Math.max(500, cfgBua),
      floors: Math.max(1, cfgFloors),
      basements: Math.max(0, cfgBasements),
      autoDuration,
      durationMonths: finalDuration,
      currentMonth: Math.max(1, Math.min(finalDuration, cfgCurrentMonth)),
      startDate: cfgStartDate || activeProject.startDate,
      grade: cfgGrade,
      workDaysPerWeek: Math.max(5, Math.min(7, cfgWorkDays)),
      actualCost: Math.max(0, cfgActualCost),
      baselineBudget: previewBAC > 0 ? previewBAC : activeProject.baselineBudget,
      controlMode: cfgMode,
    });
  };

  const handleSaveControls = (e: React.FormEvent) => {
    e.preventDefault();
    commitControlsChanges();
    showToast('Saved Indian PMO Controls configuration');
  };

  const handleRegenerateFromControls = () => {
    commitControlsChanges();
    setTimeout(() => {
      regenerateProjectBenchmark(activeProject.id, false);
      showToast('Regenerated WBS Schedule & Milestones from Indian coefficients');
    }, 30);
  };

  // --- Export / Import Excel (Full Workbook & Schedule) ---
  const handleExportExcel = () => {
    exportPMOExcelWorkbook({
      projects,
      wbsPhases,
      milestones,
      coefficients,
    });
    showToast('Exported PMO Excel workbook (.xlsx) with linked schedule dates & S-Curve');
  };

  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parsePMOExcelWorkbook(file, {
        activeProject,
        existingProjects: projects,
      });
      await importPMOData(parsed);
      const summaryParts: string[] = [];
      if (parsed.projects?.length) summaryParts.push(`${parsed.projects.length} project(s)`);
      if (parsed.wbsPhases?.length) summaryParts.push(`${parsed.wbsPhases.length} WBS activities`);
      if (parsed.milestones?.length) summaryParts.push(`${parsed.milestones.length} milestones`);
      if (parsed.coefficients) summaryParts.push('planning coefficients');
      showToast(
        `Imported ${summaryParts.join(', ')} from Excel — PMO Controls, Gantt & S-Curve synced to database`
      );
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : 'Unable to parse uploaded Excel workbook',
        'warn'
      );
    } finally {
      e.target.value = '';
    }
  };

  const handleExportScheduleExcel = () => {
    exportRowsToExcel(
      `${activeProject.code}_Indian_PMO_Schedule.xlsx`,
      'WBS_Schedule',
      [
        'WBS',
        'Activity Name',
        'Owner',
        'Critical',
        'Start Date',
        'Finish Date',
        'Start Month',
        'Finish Month',
        'Working Days',
        'Weight (%)',
        'Progress (%)',
        'Status',
        'Predecessors',
      ],
      projectPhases.map((ph) => {
        const startD =
          ph.startDate ||
          (activeProject.startDate ? isoMonthDate(activeProject.startDate, ph.startMonth - 1) : '');
        const finishD =
          ph.finishDate ||
          (activeProject.startDate
            ? isoMonthDate(activeProject.startDate, ph.startMonth + ph.durationMonths - 1, true)
            : '');
        const finishM = Number((ph.startMonth + Math.max(0.5, ph.durationMonths)).toFixed(2));
        const predCodes = ph.predecessorIds
          .map((pid) => projectPhases.find((p) => p.id === pid)?.wbsCode || pid)
          .join(', ');
        return [
          ph.wbsCode,
          ph.name,
          ph.owner,
          ph.isCritical ? 'Yes' : 'No',
          startD,
          finishD,
          ph.startMonth,
          finishM,
          ph.workingDays || '',
          ph.weightPct,
          ph.progress,
          ph.status,
          predCodes,
        ];
      })
    );
    showToast(`Exported ${activeProject.code} WBS Schedule Excel (.xlsx)`);
  };

  // --- Coefficient Handlers ---
  const projectTypesMap = coefficients.projectTypes || {};
  const regionFactorsMap = coefficients.regionFactors || {};
  const gradesMap = coefficients.grades || { Standard: 1.0, Premium: 1.1, Luxury: 1.2 };

  const updateProjectTypeField = (
    typeName: string,
    field: 'base' | 'perFloor' | 'perBasement' | 'perK' | 'min' | 'max' | 'costPerSqmINR' | 'weights',
    rawVal: string
  ) => {
    const existing = projectTypesMap[typeName];
    if (!existing) return;
    const updated =
      field === 'weights'
        ? { ...existing, weights: rawVal.split(',').map((x) => parseFloat(x.trim()) || 0) }
        : { ...existing, [field]: parseFloat(rawVal) || 0 };
    updatePlanningCoefficients({
      projectTypes: { ...projectTypesMap, [typeName]: updated },
    });
  };

  const updateRegionField = (cityKey: string, field: 'factor' | 'permitMonths', rawVal: string) => {
    const existing = regionFactorsMap[cityKey];
    if (!existing) return;
    updatePlanningCoefficients({
      regionFactors: {
        ...regionFactorsMap,
        [cityKey]: { ...existing, [field]: parseFloat(rawVal) || 0 },
      },
    });
  };

  const totalWBSWeight = Number(projectPhases.reduce((s, p) => s + p.weightPct, 0).toFixed(1));
  const forecastCompletionDisplay = activeProject.startDate
    ? formatDisplayDate(isoMonthDate(activeProject.startDate, activeProject.durationMonths - 1, true))
    : activeProject.targetDate;

  return (
    <div className="space-y-5">
      {/* Inline Status Notification */}
      {statusToast && (
        <div
          className={`no-print flex items-center justify-between px-4 py-2.5 rounded-lg border text-xs font-medium ${
            statusToast.kind === 'warn'
              ? 'bg-[#DC5555]/10 border-[#DC5555]/40 text-[#DC5555]'
              : 'bg-[#27865A]/10 border-[#27865A]/40 text-[#27865A]'
          }`}
        >
          <div className="flex items-center gap-2">
            {statusToast.kind === 'warn' ? (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{statusToast.msg}</span>
          </div>
          <button onClick={() => setStatusToast(null)} className="opacity-70 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* PMO Header & Single Unified Navigation Bar */}
      <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden no-print">
        <div className="p-4 space-y-3">
          {/* Top Row: Clean Full-Width Title + Project Selector */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <div className="min-w-0">
              <h1 className="font-display text-lg font-bold text-[#26352F] dark:text-[#F0ECE3] leading-tight truncate">
                PMO Controls &amp; Scheduling — {activeProject.name}
              </h1>
            </div>

            <select
              value={activeProject.id}
              onChange={(e) => setActiveProjectId(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold text-[#26352F] dark:text-[#F0ECE3] sm:max-w-[280px] w-full sm:w-auto shrink-0"
              aria-label="Active PMO Project"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  [{p.code}] {p.name}
                </option>
              ))}
            </select>
          </div>

          {/* Second Row: Project Metadata + Action Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs text-[#718078] dark:text-[#9BB1A7] font-mono">
              {activeProject.code} · {activeProject.city} · {activeProject.durationMonths} Months · {activeProject.controlMode} Mode · EVM (INR ₹ Cr)
            </p>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                onClick={() => setNewProjModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#B99A65]/50 bg-[#F4EEE4] dark:bg-[#133A2F] text-xs font-semibold text-[#26352F] dark:text-[#F0ECE3] hover:border-[#B99A65] whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5 text-[#B99A65]" />
                <span>New PMO Project</span>
              </button>

              <button
                onClick={handleExportExcel}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-medium hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F] whitespace-nowrap"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-[#27865A]" />
                <span>Export Excel</span>
              </button>

              <button
                onClick={() => importInputRef.current?.click()}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-medium hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F] whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5 text-[#B99A65]" />
                <span>Import Excel</span>
              </button>
              <input
                ref={importInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleImportExcel}
                className="hidden"
              />

              <ImportButton
                entityOptions={['projects', 'project_milestones', 'project_progress_updates']}
                label="Bulk Import (DB)"
                moduleTitle="PMO & Schedule Controls"
                rbacModuleKey="pmo"
                variant="compact"
                onImportSuccess={(res) => {
                  if (
                    res.entityKey === 'projects' &&
                    (res.insertedRows > 0 || res.updatedRows === 1) &&
                    Array.isArray(res.erpData?.projectsRegistry) &&
                    res.erpData.projectsRegistry.length > 0
                  ) {
                    const sorted = [...res.erpData.projectsRegistry].sort((a: any, b: any) =>
                      String(b.updated_at || '').localeCompare(String(a.updated_at || ''))
                    );
                    const target = sorted[0];
                    if (target?.id && target.id !== activeProject.id) {
                      setActiveProjectId(target.id);
                    }
                  }
                  showToast(
                    `Imported ${res.insertedRows} new, ${res.updatedRows} updated row(s) into ${res.entityLabel} — PMO Controls refreshed`
                  );
                }}
              />

              <button
                onClick={() => window.print()}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold hover:bg-[#0d3b33] whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Executive Print</span>
              </button>
            </div>
          </div>
        </div>

        {/* Single Unified PMO Navigation Bar */}
        <div className="px-4 py-2.5 bg-[#F8F5EF]/60 dark:bg-[#133A2F]/80 border-t border-[#E8DFD2] dark:border-[#1C3D34] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'executive' as PMOTab, label: 'Executive PMO Dashboard', icon: <LayoutDashboard className="w-3.5 h-3.5" /> },
              { id: 'wbs' as PMOTab, label: 'WBS Schedule & Gantt', icon: <Calendar className="w-3.5 h-3.5" /> },
              { id: 'milestones' as PMOTab, label: 'Milestones & Watchlist', icon: <Flag className="w-3.5 h-3.5" /> },
              { id: 'coefficients' as PMOTab, label: 'Planning Coefficients & Rules', icon: <Calculator className="w-3.5 h-3.5" /> },
              { id: 'controls' as PMOTab, label: 'Project Controls Setup', icon: <Sliders className="w-3.5 h-3.5" /> },
            ].map((t) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#062B23] text-white shadow-xs'
                      : 'text-[#718078] dark:text-[#9BB1A7] hover:bg-white/80 dark:hover:bg-[#0D2620] hover:text-[#26352F] dark:hover:text-white'
                  }`}
                >
                  {t.icon}
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="hidden xl:flex items-center gap-1.5 text-[11px] font-mono text-[#718078] dark:text-[#9BB1A7]">
            <FolderOpen className="w-3.5 h-3.5 text-[#B99A65]" />
            <span>{VIRTUAL_FOLDERS.find((f) => f.id === tab)?.name}</span>
          </div>
        </div>
      </div>

      {/* Benchmark Notice Banner (Clean hairline border — no thick left accent border) */}
      {activeProject.controlMode === 'BENCHMARK' && tab === 'executive' && (
        <div className="no-print bg-[#D69A28]/10 border border-[#D69A28]/40 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#26352F] dark:text-[#F0ECE3]">
              Coefficient Benchmark Schedule Applied
            </h3>
            <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
              Planning coefficients (project type, BUA, floors, basements, municipal city, monsoon &amp; festive productivity, finish grade) generated this schedule, S-curve and milestone set. Switch to Primavera P6 mode in Setup before contractual lock.
            </p>
          </div>
          <button
            onClick={() => setTab('controls')}
            className="px-3 py-1.5 rounded-lg border border-[#D69A28]/50 bg-white dark:bg-[#0D2620] text-xs font-semibold text-[#26352F] dark:text-[#F0ECE3] whitespace-nowrap"
          >
            Configure Baseline
          </button>
        </div>
      )}

      {/* 5-Card Executive KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-[#718078] dark:text-[#9BB1A7]">
            Schedule Perf (SPI)
          </div>
          <div
            className={`font-mono text-2xl font-bold tabular-nums mt-1 ${
              spi >= 0.98 ? 'text-[#27865A]' : spi >= 0.9 ? 'text-[#D69A28]' : 'text-[#DC5555]'
            }`}
          >
            {spi.toFixed(2)}
          </div>
          <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-0.5">
            {spi >= 0.98 ? 'On Schedule' : 'Schedule Lag'}
          </div>
        </div>

        <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-[#718078] dark:text-[#9BB1A7]">
            Overall Progress (%)
          </div>
          <div className="font-mono text-2xl font-bold text-[#26352F] dark:text-[#F0ECE3] tabular-nums mt-1">
            {actualPct.toFixed(1)}%
          </div>
          <div className="text-[11px] text-[#B99A65] dark:text-[#E8C58C] mt-0.5">
            Target Baseline: {plannedPctNow.toFixed(1)}%
          </div>
        </div>

        <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-[#718078] dark:text-[#9BB1A7]">
            Schedule Variance
          </div>
          <div
            className={`font-mono text-2xl font-bold tabular-nums mt-1 ${
              slipDays > 14 ? 'text-[#DC5555]' : slipDays < -3 ? 'text-[#27865A]' : 'text-[#26352F] dark:text-[#F0ECE3]'
            }`}
          >
            {Math.abs(slipDays) < 3
              ? '0 Days'
              : `${Math.abs(slipDays)}d ${slipDays > 0 ? 'Behind' : 'Ahead'}`}
          </div>
          <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-0.5">
            Vs Month {activeProject.currentMonth} Plan
          </div>
        </div>

        <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-[#718078] dark:text-[#9BB1A7]">
            Milestone Completion
          </div>
          <div className="font-mono text-2xl font-bold text-[#26352F] dark:text-[#F0ECE3] tabular-nums mt-1">
            {achievedGates} / {projectMilestones.length}
          </div>
          <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-0.5">
            {projectMilestones.length > 0
              ? `${Math.round((achievedGates / projectMilestones.length) * 100)}% Critical Events`
              : '0% Critical Events'}
          </div>
        </div>

        <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-[#718078] dark:text-[#9BB1A7]">
            Cost Perf (CPI)
          </div>
          <div
            className={`font-mono text-2xl font-bold tabular-nums mt-1 ${
              cpi === null
                ? 'text-[#718078] dark:text-[#9BB1A7]'
                : cpi >= 0.98
                ? 'text-[#27865A]'
                : 'text-[#DC5555]'
            }`}
          >
            {cpi === null ? 'n/a' : cpi.toFixed(2)}
          </div>
          <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-0.5">
            {cpi === null
              ? 'Enter actual cost in Setup'
              : cpi >= 0.98
              ? 'Within Budget'
              : 'Cost Overrun'}
          </div>
        </div>
      </div>

      {/* TAB 1: EXECUTIVE PMO DASHBOARD */}
      {tab === 'executive' && (
        <div className="space-y-5">
          {/* Baseline S-Curve Chart Card */}
          <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-bold text-[#26352F] dark:text-[#F0ECE3]">
                  {sCurveMode === 'progress'
                    ? 'Baseline Progress S-Curve (Cumulative %)'
                    : 'Financial Earned Value S-Curve (Planned vs Actual ₹ Cr)'}
                </h3>
                <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                  Live WBS-weighted S-curve across {activeProject.durationMonths} months ({activeProject.city} calendar)
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] no-print">
                <button
                  onClick={() => setSCurveMode('progress')}
                  className={`px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap ${
                    sCurveMode === 'progress'
                      ? 'bg-[#062B23] text-white'
                      : 'text-[#718078] dark:text-[#9BB1A7]'
                  }`}
                >
                  Progress (%)
                </button>
                <button
                  onClick={() => setSCurveMode('financial')}
                  className={`px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap ${
                    sCurveMode === 'financial'
                      ? 'bg-[#062B23] text-white'
                      : 'text-[#718078] dark:text-[#9BB1A7]'
                  }`}
                >
                  Cost (₹ Cr)
                </button>
              </div>
            </div>
            <div className="h-[270px] relative">
              <canvas ref={sCurveRef} />
            </div>
          </div>

          <PMOMilestoneTimeline />

          {/* Printable Executive PMO Status Report & Action Plan */}
          <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 bg-[#062B23] text-white flex items-center justify-between no-print">
              <h3 className="font-display text-xs font-bold uppercase tracking-wider">
                Executive PMO Status Report &amp; Action Plan
              </h3>
              <button
                onClick={() => window.print()}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#27865A] hover:bg-[#27865A] text-white text-xs font-semibold"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Executive PDF</span>
              </button>
            </div>

            <div className="p-5 space-y-5 text-xs">
              <div className="print-only border-b border-[#E8DFD2] pb-3">
                <h1 className="text-xl font-bold text-[#26352F]">
                  {activeProject.name.toUpperCase()} — PMO EXECUTIVE STATUS
                </h1>
                <p className="text-xs text-[#718078] mt-0.5">
                  Location: {activeProject.location} · Code: {activeProject.code} · Type: {activeProject.type}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2.5">
                  <h4 className="font-display text-xs font-bold uppercase tracking-wider border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-1.5 text-[#26352F] dark:text-[#F0ECE3]">
                    Key Controls Summary
                  </h4>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-[#718078] dark:text-[#9BB1A7]">Primary Project Baseline:</span>
                      <span className="font-semibold">
                        {activeProject.controlMode === 'PRIMAVERA'
                          ? 'Primavera P6 Active'
                          : 'Indian Historical Benchmark'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#718078] dark:text-[#9BB1A7]">Target Contract Duration:</span>
                      <span className="font-mono font-semibold tabular-nums">
                        {activeProject.durationMonths} Months · Ends {forecastCompletionDisplay}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#718078] dark:text-[#9BB1A7]">Current Project Month:</span>
                      <span className="font-mono font-semibold tabular-nums">
                        Month {activeProject.currentMonth}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#718078] dark:text-[#9BB1A7]">Critical Path Delay Risk:</span>
                      <span
                        className={`font-semibold ${
                          criticalRiskLabel === 'High Risk'
                            ? 'text-[#DC5555]'
                            : criticalRiskLabel === 'Medium Risk'
                            ? 'text-[#D69A28]'
                            : 'text-[#27865A]'
                        }`}
                      >
                        {criticalRiskLabel}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <h4 className="font-display text-xs font-bold uppercase tracking-wider border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-1.5 text-[#26352F] dark:text-[#F0ECE3]">
                    PMO Area &amp; Scale Profile
                  </h4>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-[#718078] dark:text-[#9BB1A7]">Built-Up Area (BUA):</span>
                      <span className="font-mono font-semibold tabular-nums">
                        {activeProject.buaSqM.toLocaleString('en-IN')} sq.m ({activeProject.buaSqFt.toLocaleString('en-IN')} sq.ft)
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#718078] dark:text-[#9BB1A7]">Floor Configuration:</span>
                      <span className="font-semibold">
                        {inferredDims.floors} Floors{inferredDims.basements > 0 ? ` + ${inferredDims.basements} Basement` : ''}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#718078] dark:text-[#9BB1A7]">Budget at Completion (BAC):</span>
                      <span className="font-mono font-semibold tabular-nums">{formatCrores(bacINR)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#718078] dark:text-[#9BB1A7]">Earned / Planned Value:</span>
                      <span className="font-mono font-semibold tabular-nums">
                        {formatCrores(evmEarnedValue)} / {formatCrores(evmPlannedValue)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="font-display text-xs font-bold uppercase tracking-wider border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-1.5 text-[#26352F] dark:text-[#F0ECE3]">
                  Executive PMO Observation &amp; Recommended Recovery Plan
                </h4>
                <p className="p-3.5 rounded-lg bg-[#F4EEE4] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-[#26352F] dark:text-[#F0ECE3] leading-relaxed">
                  {executiveNarrative}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: WBS SCHEDULE & GANTT */}
      {tab === 'wbs' && (
        <div className="space-y-5">
          {/* Add / Edit WBS Activity Form */}
          <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-4 no-print">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E8DFD2] dark:border-[#1C3D34]">
              <h3 className="font-display text-sm font-bold text-[#26352F] dark:text-[#F0ECE3]">
                {editingPhaseId ? `Edit WBS Activity (${actWbs})` : 'Add Activity to WBS Schedule'}
              </h3>
              <div className="flex items-center gap-2">
                {editingPhaseId && (
                  <button
                    type="button"
                    onClick={resetActivityForm}
                    className="px-2.5 py-1 rounded border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-medium"
                  >
                    Cancel Edit
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setConfirmAction('regenWBS')}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold hover:bg-[#0d3b33] whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#E8C58C]" />
                  <span>Auto-Generate Indian Benchmark WBS</span>
                </button>
              </div>
            </div>

            {confirmAction === 'regenWBS' && (
              <div className="p-3 rounded-lg bg-[#D69A28]/10 border border-[#D69A28]/40 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span>
                  Replace {activeProject.code}&apos;s current WBS activities and milestones with the 10-phase Indian benchmark schedule?
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmAction(null)}
                    className="px-2.5 py-1 rounded border border-[#E8DFD2] dark:border-[#1C3D34]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      regenerateProjectBenchmark(activeProject.id, false);
                      setConfirmAction(null);
                      showToast('Generated 10-phase Indian Benchmark WBS & Milestones');
                    }}
                    className="px-3 py-1 rounded bg-[#062B23] text-white font-semibold"
                  >
                    Confirm Regenerate
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={handleSaveActivity} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  WBS Code *
                </label>
                <input
                  type="text"
                  required
                  value={actWbs}
                  onChange={(e) => setActWbs(e.target.value)}
                  placeholder="e.g. 5.1"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Activity Description *
                </label>
                <input
                  type="text"
                  required
                  value={actName}
                  onChange={(e) => setActName(e.target.value)}
                  placeholder="e.g. M50 Raft Foundation Concrete Pour"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Start Month *
                </label>
                <input
                  type="number"
                  step={0.5}
                  min={1}
                  required
                  value={actStart}
                  onChange={(e) => {
                    const nextM = Math.max(1, Number(e.target.value));
                    setActStart(nextM);
                    if (activeProject.startDate) {
                      setActStartDate(isoMonthDate(activeProject.startDate, nextM - 1, false));
                    }
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Finish Month *
                </label>
                <input
                  type="number"
                  step={0.5}
                  min={1.5}
                  required
                  value={actFinish}
                  onChange={(e) => {
                    const nextM = Math.max(actStart + 0.5, Number(e.target.value));
                    setActFinish(nextM);
                    if (activeProject.startDate) {
                      setActFinishDate(isoMonthDate(activeProject.startDate, nextM - 1, true));
                    }
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Start Date (Graph Linked)
                </label>
                <input
                  type="date"
                  value={actStartDate}
                  onChange={(e) => {
                    const d = e.target.value;
                    setActStartDate(d);
                    if (activeProject.startDate && d) {
                      setActStart(dateToMonthCoord(activeProject.startDate, d, false));
                    }
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Finish Date (Graph Linked)
                </label>
                <input
                  type="date"
                  value={actFinishDate}
                  onChange={(e) => {
                    const d = e.target.value;
                    setActFinishDate(d);
                    if (activeProject.startDate && d) {
                      setActFinish(dateToMonthCoord(activeProject.startDate, d, true));
                    }
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Weight (%) *
                </label>
                <input
                  type="number"
                  step={0.1}
                  min={0.1}
                  required
                  value={actWeight}
                  onChange={(e) => setActWeight(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Progress (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={actProgress}
                  onChange={(e) => setActProgress(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Owner
                </label>
                <input
                  type="text"
                  value={actOwner}
                  onChange={(e) => setActOwner(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Predecessor WBS (comma separated)
                </label>
                <input
                  type="text"
                  value={actPred}
                  onChange={(e) => setActPred(e.target.value)}
                  placeholder="e.g. 1.0, 2.0"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>

              <div className="flex items-end pb-1">
                <label className="flex items-center gap-2 cursor-pointer font-medium">
                  <input
                    type="checkbox"
                    checked={actCritical}
                    onChange={(e) => setActCritical(e.target.checked)}
                    className="accent-[#DC5555]"
                  />
                  <span>Critical Path</span>
                </label>
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  className="w-full px-3 py-2 rounded-lg bg-[#27865A] hover:bg-[#366e58] text-white font-semibold"
                >
                  {editingPhaseId ? 'Update Activity' : 'Save Activity'}
                </button>
              </div>
            </form>
          </div>

          <PMOMilestoneTimeline />

          {/* WBS Activity Grid */}
          <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-bold">
                  Work Breakdown Structure (WBS) Live Activity Grid
                </h3>
                <p className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                  Drag slider to update EVM &amp; Executive Dashboard · Total Weightage:{' '}
                  <span className={`font-mono font-bold ${Math.abs(totalWBSWeight - 100) <= 0.5 ? 'text-[#27865A]' : 'text-[#D69A28]'}`}>
                    {totalWBSWeight}%
                  </span>
                </p>
              </div>
              <button
                onClick={handleExportScheduleExcel}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#27865A] hover:bg-[#366e58] text-white text-xs font-semibold no-print"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Export Schedule Excel</span>
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                    <th className="py-2.5 px-4">WBS</th>
                    <th className="py-2.5 px-4">Phase &amp; Calendar Span</th>
                    <th className="py-2.5 px-4">Owner</th>
                    <th className="py-2.5 px-4 font-mono">Window</th>
                    <th className="py-2.5 px-4 text-right font-mono">Weight</th>
                    <th className="py-2.5 px-4 w-52">Live Progress</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4 text-right no-print">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                  {projectPhases.map((ph) => {
                    const startD =
                      ph.startDate ||
                      (activeProject.startDate
                        ? isoMonthDate(activeProject.startDate, ph.startMonth - 1)
                        : '');
                    const finishD =
                      ph.finishDate ||
                      (activeProject.startDate
                        ? isoMonthDate(activeProject.startDate, ph.startMonth + ph.durationMonths - 1, true)
                        : '');
                    const wd =
                      ph.workingDays ||
                      Math.round(
                        ph.durationMonths *
                          (activeProject.workDaysPerWeek || coefficients.workDaysPerWeek || 6) *
                          4.345
                      );
                    return (
                      <tr key={ph.id} className="hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F]">
                        <td className="py-2.5 px-4 font-mono font-semibold text-[#B99A65]">
                          {ph.wbsCode}
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="font-medium text-[#26352F] dark:text-[#F0ECE3]">
                            {ph.name}
                            {ph.isCritical && (
                              <span className="text-[11px] font-semibold text-[#DC5555] ml-1.5">
                                Critical
                              </span>
                            )}
                          </div>
                          {startD && (
                            <div className="text-[11px] font-mono text-[#718078] dark:text-[#9BB1A7] mt-0.5">
                              {formatDisplayDate(startD)} → {formatDisplayDate(finishD)} · {wd} wd
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-xs">{ph.owner}</td>
                        <td className="py-2.5 px-4 font-mono text-xs whitespace-nowrap">
                          M{ph.startMonth}–M{ph.startMonth + ph.durationMonths}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums">{ph.weightPct}%</td>
                        <td className="py-2.5 px-4">
                          <div className="flex items-center gap-2">
                            <input
                              type="range"
                              min={0}
                              max={100}
                              value={ph.progress}
                              onChange={(e) => updateWBSPhaseProgress(ph.id, Number(e.target.value))}
                              className="flex-1 accent-[#27865A]"
                            />
                            <span className="font-mono text-xs w-9 text-right tabular-nums">
                              {ph.progress}%
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 px-4 text-xs font-semibold whitespace-nowrap">
                          <span
                            className={
                              ph.status === 'Completed'
                                ? 'text-[#27865A]'
                                : ph.status === 'At Risk'
                                ? 'text-[#DC5555]'
                                : 'text-[#B99A65] dark:text-[#E8C58C]'
                            }
                          >
                            {ph.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap no-print">
                          <button
                            onClick={() => handleEditActivity(ph)}
                            className="p-1 text-[#B99A65] hover:text-[#26352F] dark:hover:text-white mr-1"
                            title="Edit Activity"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              deleteWBSPhase(ph.id);
                              showToast(`Removed WBS ${ph.wbsCode}`);
                            }}
                            className="p-1 text-[#DC5555] hover:opacity-80"
                            title="Delete Activity"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: MILESTONES & WATCHLIST */}
      {tab === 'milestones' && (
        <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Flag className="w-4 h-4 text-[#B99A65]" />
              <div>
                <h3 className="font-display text-sm font-bold">
                  Contractual Milestone Gates &amp; Slippage Watchlist
                </h3>
                <p className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                  Track statutory approvals, RCC top-out, utility substation energisation, and RERA handover variance.
                </p>
              </div>
            </div>
            <button
              onClick={openNewMilestoneModal}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold hover:bg-[#0d3b33] no-print"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Milestone</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                  <th className="py-2.5 px-4">Gate</th>
                  <th className="py-2.5 px-4">Milestone Description</th>
                  <th className="py-2.5 px-4 font-mono">Baseline</th>
                  <th className="py-2.5 px-4 font-mono">Forecast</th>
                  <th className="py-2.5 px-4 font-mono">Variance</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Contract Note</th>
                  <th className="py-2.5 px-4 text-right no-print">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                {projectMilestones.map((m) => {
                  const variance = Number((m.forecastMonth - m.baselineMonth).toFixed(1));
                  const tDate =
                    m.targetDate ||
                    (activeProject.startDate
                      ? isoMonthDate(activeProject.startDate, Math.max(0, m.baselineMonth - 1), true)
                      : '');
                  return (
                    <tr key={m.id} className="hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F]">
                      <td className="py-3 px-4 font-mono font-bold text-[#B99A65]">{m.code}</td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#26352F] dark:text-[#F0ECE3]">{m.title}</div>
                        {tDate && (
                          <div className="text-[11px] font-mono text-[#718078] dark:text-[#9BB1A7]">
                            Target: {formatDisplayDate(tDate)}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums">M{m.baselineMonth}</td>
                      <td className="py-3 px-4">
                        <input
                          type="number"
                          step={0.5}
                          value={m.forecastMonth}
                          onChange={(e) =>
                            updateMilestoneGate(m.id, { forecastMonth: Number(e.target.value) })
                          }
                          className="w-20 px-2 py-1 rounded bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono text-xs tabular-nums"
                        />
                      </td>
                      <td
                        className={`py-3 px-4 font-mono text-xs font-bold tabular-nums whitespace-nowrap ${
                          variance > 0 ? 'text-[#DC5555]' : 'text-[#27865A]'
                        }`}
                      >
                        {variance > 0 ? `+${variance} Mo` : variance < 0 ? `${variance} Mo` : 'On Time'}
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={m.status}
                          onChange={(e) =>
                            updateMilestoneGate(m.id, { status: e.target.value as MilestoneGate['status'] })
                          }
                          className="px-2 py-1 rounded bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-medium"
                        >
                          <option value="Completed">Completed</option>
                          <option value="On-Track">On-Track</option>
                          <option value="At-Risk">At-Risk</option>
                          <option value="Delayed">Delayed</option>
                        </select>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#718078] dark:text-[#9BB1A7]">
                        {m.contractPenaltyNote || 'On baseline schedule'}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap no-print">
                        <button
                          onClick={() => openEditMilestoneModal(m)}
                          className="p-1 text-[#B99A65] hover:text-[#26352F] dark:hover:text-white mr-1"
                          title="Edit Milestone"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            deleteMilestoneGate(m.id);
                            showToast(`Deleted milestone ${m.code}`);
                          }}
                          className="p-1 text-[#DC5555] hover:opacity-80"
                          title="Delete Milestone"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: INDIAN COEFFICIENTS & RULES */}
      {tab === 'coefficients' && (
        <div className="space-y-5">
          {/* Project-Type Coefficients Table */}
          <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-3">
              <div>
                <h3 className="font-display text-sm font-bold flex items-center gap-2">
                  <Calculator className="w-4 h-4 text-[#B99A65]" />
                  <span>Indian Construction Project-Type Coefficients</span>
                </h3>
                <p className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-1">
                  Duration (months) = (Base + Floors×/Floor + Basements×/Basement + BUA(000 m²)×/000 m²) × City Factor × Climate/Festive × Grade × (6 ÷ Work-Days) + Permit. Cost in INR (₹) per sq.m BUA. Weights = 10 WBS phases (1 Approvals, 2 Shoring/Excav, 3 Foundations, 4 Basement, 5 RCC Structure, 6 Facade, 7 MEP, 8 Finishes, 9 External/DISCOM, 10 OC/Handover).
                </p>
              </div>
              <button
                onClick={() => setConfirmAction('resetCoeff')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold hover:bg-[#0d3b33] whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset to Indian Defaults</span>
              </button>
            </div>

            {confirmAction === 'resetCoeff' && (
              <div className="p-3 rounded-lg bg-[#D69A28]/10 border border-[#D69A28]/40 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span>Reset all Indian project-type rates, city factors, monsoon, and festive rules to standard benchmarks?</span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setConfirmAction(null)}
                    className="px-2.5 py-1 rounded border border-[#E8DFD2] dark:border-[#1C3D34]"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => {
                      resetPlanningCoefficients();
                      setConfirmAction(null);
                      showToast('Reset coefficients to Indian standard defaults');
                    }}
                    className="px-3 py-1 rounded bg-[#062B23] text-white font-semibold"
                  >
                    Confirm Reset
                  </button>
                </div>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[10px] uppercase text-[#718078] dark:text-[#9BB1A7]">
                    <th className="py-2 px-2">Project Type</th>
                    <th className="py-2 px-1">Base</th>
                    <th className="py-2 px-1">/Floor</th>
                    <th className="py-2 px-1">/Base</th>
                    <th className="py-2 px-1">/000 m²</th>
                    <th className="py-2 px-1">Min</th>
                    <th className="py-2 px-1">Max</th>
                    <th className="py-2 px-1">₹/sq.m</th>
                    <th className="py-2 px-1">10-Phase WBS Weights (%)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                  {Object.entries(projectTypesMap).map(([typeName, t]) => (
                    <tr key={typeName} className="hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F]">
                      <td className="py-2 px-2 font-semibold whitespace-nowrap">{typeName}</td>
                      {(['base', 'perFloor', 'perBasement', 'perK', 'min', 'max', 'costPerSqmINR'] as const).map(
                        (f) => (
                          <td key={f} className="py-1.5 px-1">
                            <input
                              type="number"
                              step={f === 'perFloor' || f === 'perK' || f === 'perBasement' ? '0.01' : '1'}
                              value={t[f]}
                              onChange={(e) => updateProjectTypeField(typeName, f, e.target.value)}
                              className={`${
                                f === 'costPerSqmINR' ? 'w-20' : 'w-14'
                              } px-1.5 py-1 rounded bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono text-xs tabular-nums`}
                            />
                          </td>
                        )
                      )}
                      <td className="py-1.5 px-1">
                        <input
                          type="text"
                          value={t.weights.join(',')}
                          onChange={(e) => updateProjectTypeField(typeName, 'weights', e.target.value)}
                          className="w-44 px-1.5 py-1 rounded bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono text-xs"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-[11px] text-[#B99A65] dark:text-[#E8C58C] bg-[#F4EEE4] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-lg p-2.5">
              Planning-grade Indian construction benchmarks for feasibility and early PMO baseline setup. Calibrate INR/sq.m rates and phase weights against tender BOQs before contractual lock.
            </p>
          </div>

          {/* City/Authority Factors + Monsoon & Grade Factors */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#B99A65]" />
                <h3 className="font-display text-sm font-bold">
                  Indian City / Authority Factors &amp; Permit Lead-Time
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[10px] uppercase text-[#718078] dark:text-[#9BB1A7]">
                      <th className="py-2 px-2">City / Region</th>
                      <th className="py-2 px-2">Authority</th>
                      <th className="py-2 px-2">Factor</th>
                      <th className="py-2 px-2">Permit (Mo)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                    {Object.entries(regionFactorsMap).map(([cityKey, r]) => (
                      <tr key={cityKey}>
                        <td className="py-2 px-2 font-semibold">{cityKey}</td>
                        <td className="py-2 px-2 text-[#718078] dark:text-[#9BB1A7]">{r.authority}</td>
                        <td className="py-1.5 px-2">
                          <input
                            type="number"
                            step={0.01}
                            value={r.factor}
                            onChange={(e) => updateRegionField(cityKey, 'factor', e.target.value)}
                            className="w-16 px-1.5 py-1 rounded bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums"
                          />
                        </td>
                        <td className="py-1.5 px-2">
                          <input
                            type="number"
                            step={0.1}
                            value={r.permitMonths}
                            onChange={(e) => updateRegionField(cityKey, 'permitMonths', e.target.value)}
                            className="w-16 px-1.5 py-1 rounded bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3 text-xs">
              <div className="flex items-center gap-2">
                <CloudRain className="w-4 h-4 text-[#27865A]" />
                <h3 className="font-display text-sm font-bold">
                  Monsoon, Festive Migration &amp; Finish Grade Factors
                </h3>
              </div>

              <div className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                <label className="flex items-center justify-between gap-3 py-2">
                  <span>Southwest Monsoon Months Affected (Jun–Sep)</span>
                  <input
                    type="number"
                    min={0}
                    max={6}
                    value={coefficients.monsoonMonths ?? 4}
                    onChange={(e) =>
                      updatePlanningCoefficients({ monsoonMonths: Number(e.target.value) })
                    }
                    className="w-20 px-2 py-1 rounded bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums"
                  />
                </label>
                <label className="flex items-center justify-between gap-3 py-2">
                  <span>Monsoon Outdoor Productivity Loss (%)</span>
                  <input
                    type="number"
                    min={0}
                    max={40}
                    value={coefficients.monsoonSlowdownPct}
                    onChange={(e) =>
                      updatePlanningCoefficients({ monsoonSlowdownPct: Number(e.target.value) })
                    }
                    className="w-20 px-2 py-1 rounded bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums"
                  />
                </label>
                <label className="flex items-center justify-between gap-3 py-2">
                  <span>Festive Labour Migration Months (Diwali / Chhath)</span>
                  <input
                    type="number"
                    min={0}
                    max={4}
                    value={coefficients.festiveMonths ?? 1}
                    onChange={(e) =>
                      updatePlanningCoefficients({ festiveMonths: Number(e.target.value) })
                    }
                    className="w-20 px-2 py-1 rounded bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums"
                  />
                </label>
                <label className="flex items-center justify-between gap-3 py-2">
                  <span>Festive Migration Productivity Loss (%)</span>
                  <input
                    type="number"
                    min={0}
                    max={35}
                    value={coefficients.festiveMigrationPct}
                    onChange={(e) =>
                      updatePlanningCoefficients({ festiveMigrationPct: Number(e.target.value) })
                    }
                    className="w-20 px-2 py-1 rounded bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums"
                  />
                </label>
                <label className="flex items-center justify-between gap-3 py-2">
                  <span>Default Site Working Days / Week</span>
                  <input
                    type="number"
                    min={5}
                    max={7}
                    value={coefficients.workDaysPerWeek ?? 6}
                    onChange={(e) =>
                      updatePlanningCoefficients({ workDaysPerWeek: Number(e.target.value) })
                    }
                    className="w-20 px-2 py-1 rounded bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums"
                  />
                </label>
                {(['Standard', 'Premium', 'Luxury'] as const).map((gradeKey) => (
                  <label key={gradeKey} className="flex items-center justify-between gap-3 py-2">
                    <span>Finish Grade Multiplier — {gradeKey}</span>
                    <input
                      type="number"
                      step={0.05}
                      min={0.8}
                      max={2}
                      value={gradesMap[gradeKey]}
                      onChange={(e) =>
                        updatePlanningCoefficients({
                          grades: { ...gradesMap, [gradeKey]: Number(e.target.value) || 1 },
                        })
                      }
                      className="w-20 px-2 py-1 rounded bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums"
                    />
                  </label>
                ))}
              </div>
            </div>
          </div>

          {/* Indian Statutory Sequence & Calendar Rules */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs leading-relaxed">
            <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-2">
              <h3 className="font-display text-sm font-bold border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-2">
                Indian Municipal &amp; RERA Approval Sequence (Modelled in WBS 1.0 / 10.0)
              </h3>
              <ul className="list-disc pl-4 space-y-1.5 text-[#718078] dark:text-[#9BB1A7]">
                <li>
                  <strong className="text-[#26352F] dark:text-[#F0ECE3]">Municipal IOD / CC &amp; Plinth NOC:</strong>{' '}
                  BMC / MCGM, BBMP, DTCP, PMC, or CIDCO building plan sanction, plinth verification, and final Occupation Certificate (OC).
                </li>
                <li>
                  <strong className="text-[#26352F] dark:text-[#F0ECE3]">Chief Fire Officer (CFO) NOC:</strong>{' '}
                  Provisional Fire NOC before CC, NBC 2016 Pt-4 high-rise refuge scrutiny (&gt;70m), and final 16-bar hydrotest before OC.
                </li>
                <li>
                  <strong className="text-[#26352F] dark:text-[#F0ECE3]">State DISCOM HT Feed &amp; STP Consent:</strong>{' '}
                  BEST / MSEDCL / BESCOM / DHBVN substation energisation and State PCB Consent to Operate (WBS 7.0 / 9.0).
                </li>
                <li>
                  <strong className="text-[#26352F] dark:text-[#F0ECE3]">RERA QPR &amp; SEIAA / AAI Clearances:</strong>{' '}
                  Environment Clearance mandatory above 20,000 sq.m BUA, AAI aviation height funnel NOC, and MahaRERA / State RERA Form-1/2/3/4 escrow filings.
                </li>
              </ul>
            </div>

            <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-2">
              <h3 className="font-display text-sm font-bold border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-2">
                Indian Construction Working Calendar Rules
              </h3>
              <ul className="list-disc pl-4 space-y-1.5 text-[#718078] dark:text-[#9BB1A7]">
                <li>
                  <strong className="text-[#26352F] dark:text-[#F0ECE3]">Southwest Monsoon (1 Jun – 30 Sep):</strong>{' '}
                  Coastal and peninsular excavation, crane operations (&gt;45 km/h wind cutoff), and exterior plastering carry 12%–18% slowdown buffers.
                </li>
                <li>
                  <strong className="text-[#26352F] dark:text-[#F0ECE3]">Festive Workforce Migration (Oct–Nov &amp; Mar):</strong>{' '}
                  Diwali, Chhath Puja, and Holi drives seasonal skilled gang mobilisation lag; buffers are embedded inside structure cycles.
                </li>
                <li>
                  <strong className="text-[#26352F] dark:text-[#F0ECE3]">IS 456:2000 Peak Summer Concreting (Apr–May):</strong>{' '}
                  Night M50/M60 RMC pours with chilled batching water and retarders when ambient temperatures exceed 40°C.
                </li>
                <li>
                  <strong className="text-[#26352F] dark:text-[#F0ECE3]">Site vs Authority Week:</strong>{' '}
                  Construction sites operate Mon–Sat (6 days), while Municipal / RERA / PWD Lift Inspector offices follow a 5-day calendar with Gazetted National &amp; State holidays (26 Jan, 15 Aug, 2 Oct).
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: PROJECT CONTROLS SETUP */}
      {tab === 'controls' && (
        <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-5">
          <div className="flex items-center gap-2 border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-3">
            <Sliders className="w-4 h-4 text-[#B99A65]" />
            <div>
              <h3 className="font-display text-sm font-bold">
                Project Controls Configuration &amp; Indian Baseline Setup
              </h3>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                Define project metadata, floors/basements, Indian municipal city, actual spend (INR), and baseline schedule mode.
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveControls} className="space-y-5 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-bold uppercase text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Project Name *
                </label>
                <input
                  type="text"
                  required
                  value={cfgName}
                  onChange={(e) => setCfgName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-semibold"
                />
              </div>
              <div>
                <label className="block font-bold uppercase text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Project Code *
                </label>
                <input
                  type="text"
                  required
                  value={cfgCode}
                  onChange={(e) => setCfgCode(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block font-bold uppercase text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Site Location *
                </label>
                <input
                  type="text"
                  required
                  value={cfgLocation}
                  onChange={(e) => setCfgLocation(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                />
              </div>
              <div>
                <label className="block font-bold uppercase text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Project Type *
                </label>
                <select
                  value={cfgType}
                  onChange={(e) => setCfgType(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-semibold"
                >
                  {!projectTypesMap[cfgType] && <option value={cfgType}>{cfgType}</option>}
                  {Object.keys(projectTypesMap).map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold uppercase text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Built-Up Area (BUA, sq.m) *
                </label>
                <input
                  type="number"
                  min={100}
                  required
                  value={cfgBua}
                  onChange={(e) => setCfgBua(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono font-bold tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block font-bold uppercase text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Floor Count *
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={cfgFloors}
                  onChange={(e) => setCfgFloors(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block font-bold uppercase text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Target Duration (Months · blank = auto)
                </label>
                <input
                  type="number"
                  min={6}
                  placeholder={`Auto (${previewDuration} mo)`}
                  value={cfgDuration}
                  onChange={(e) => setCfgDuration(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block font-bold uppercase text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Current Progress Month *
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={cfgCurrentMonth}
                  onChange={(e) => setCfgCurrentMonth(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block font-bold uppercase text-[#718078] dark:text-[#9BB1A7] mb-1">
                  City / Municipal Authority
                </label>
                <select
                  value={cfgRegion}
                  onChange={(e) => setCfgRegion(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-semibold"
                >
                  {Object.keys(regionFactorsMap).map((k) => (
                    <option key={k} value={k}>
                      {k} ({regionFactorsMap[k].authority})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold uppercase text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Basement Levels
                </label>
                <input
                  type="number"
                  min={0}
                  value={cfgBasements}
                  onChange={(e) => setCfgBasements(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block font-bold uppercase text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Project Start Date
                </label>
                <input
                  type="date"
                  value={cfgStartDate}
                  onChange={(e) => setCfgStartDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
              <div>
                <label className="block font-bold uppercase text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Finish Grade
                </label>
                <select
                  value={cfgGrade}
                  onChange={(e) => setCfgGrade(e.target.value as 'Standard' | 'Premium' | 'Luxury')}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-semibold"
                >
                  <option value="Standard">Standard</option>
                  <option value="Premium">Premium</option>
                  <option value="Luxury">Luxury</option>
                </select>
              </div>
              <div>
                <label className="block font-bold uppercase text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Site Work-Days / Week
                </label>
                <input
                  type="number"
                  min={5}
                  max={7}
                  value={cfgWorkDays}
                  onChange={(e) => setCfgWorkDays(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block font-bold uppercase text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Actual Cost to Date (INR ₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={cfgActualCost}
                  onChange={(e) => setCfgActualCost(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums"
                />
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#F4EEE4] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono text-[11px] text-[#26352F] dark:text-[#F0ECE3]">
              Indian coefficient benchmark for current inputs: <strong>{previewDuration} months</strong> · Estimated Budget{' '}
              <strong>{formatCrores(previewBAC)}</strong> ({previewTypeCoeff.costPerSqmINR.toLocaleString('en-IN')} ₹/sq.m)
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(['BENCHMARK', 'PRIMAVERA'] as const).map((mode) => {
                const selected = cfgMode === mode;
                return (
                  <button
                    type="button"
                    key={mode}
                    onClick={() => setCfgMode(mode)}
                    className={`p-4 rounded-xl border text-left transition-colors ${
                      selected
                        ? 'bg-[#F4EEE4] dark:bg-[#133A2F] border-[#27865A]'
                        : 'border-[#E8DFD2] dark:border-[#1C3D34]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-sm">
                        {mode === 'BENCHMARK'
                          ? 'INDIAN COEFFICIENT BENCHMARK MODE'
                          : 'PRIMAVERA P6 / MS PROJECT MODE'}
                      </span>
                      {selected && <Shield className="w-4 h-4 text-[#27865A]" />}
                    </div>
                    <p className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-1.5">
                      {mode === 'BENCHMARK'
                        ? 'Auto-generates S-curve baseline, 10-phase WBS, and RERA/Municipal gates from Indian coefficients.'
                        : 'Uses Primavera P6 / CPM critical path logic with manual WBS activities and float tracking.'}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={handleRegenerateFromControls}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#B99A65] text-[#26352F] dark:text-[#F0ECE3] font-semibold hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F]"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#B99A65]" />
                <span>Regenerate WBS &amp; Milestones</span>
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-[#062B23] hover:bg-[#0d3b33] text-white font-semibold"
              >
                Save PMO Configuration
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: Create New PMO Controls Project */}
      {newProjModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 no-print">
          <div className="w-full max-w-md bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-2">
              <h3 className="font-display text-base font-bold">Create New Indian PMO Project</h3>
              <button onClick={() => setNewProjModalOpen(false)} className="p-1 text-[#718078]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateNewPMOProject} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Project Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Powai Lakefront Tower Phase II"
                  value={npName}
                  onChange={(e) => setNpName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold mb-1">Project Code *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. PRJ-POW-26"
                    value={npCode}
                    onChange={(e) => setNpCode(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Duration (Mo, blank=auto)</label>
                  <input
                    type="number"
                    min={6}
                    placeholder="Auto"
                    value={npDuration}
                    onChange={(e) => setNpDuration(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Project Type *</label>
                <select
                  value={npType}
                  onChange={(e) => setNpType(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                >
                  {Object.keys(projectTypesMap).map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold mb-1">City / Authority</label>
                  <select
                    value={npRegion}
                    onChange={(e) => setNpRegion(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                  >
                    {Object.keys(regionFactorsMap).map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Start Date</label>
                  <input
                    type="date"
                    value={npStartDate}
                    onChange={(e) => setNpStartDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Site Location *</label>
                <input
                  type="text"
                  required
                  value={npLocation}
                  onChange={(e) => setNpLocation(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-semibold mb-1">BUA (sq.m)</label>
                  <input
                    type="number"
                    min={500}
                    value={npBua}
                    onChange={(e) => setNpBua(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Floors</label>
                  <input
                    type="number"
                    min={1}
                    value={npFloors}
                    onChange={(e) => setNpFloors(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Basements</label>
                  <input
                    type="number"
                    min={0}
                    value={npBasements}
                    onChange={(e) => setNpBasements(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Finish Grade</label>
                <select
                  value={npGrade}
                  onChange={(e) => setNpGrade(e.target.value as 'Standard' | 'Premium' | 'Luxury')}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                >
                  <option value="Standard">Standard</option>
                  <option value="Premium">Premium</option>
                  <option value="Luxury">Luxury</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#E8DFD2] dark:border-[#1C3D34]">
                <button
                  type="button"
                  onClick={() => setNewProjModalOpen(false)}
                  className="px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-[#062B23] text-white font-semibold"
                >
                  Initialize Project
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Add / Edit Contractual Milestone */}
      {msModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 no-print">
          <div className="w-full max-w-md bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-2">
              <h3 className="font-display text-base font-bold">Contractual Milestone Event</h3>
              <button onClick={() => setMsModalOpen(false)} className="p-1 text-[#718078]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveMilestone} className="space-y-3 text-xs">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-semibold mb-1">Gate Code *</label>
                  <input
                    type="text"
                    required
                    value={msCode}
                    onChange={(e) => setMsCode(e.target.value)}
                    placeholder="G7"
                    className="w-full px-2.5 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block font-semibold mb-1">Milestone Description *</label>
                  <input
                    type="text"
                    required
                    value={msTitle}
                    onChange={(e) => setMsTitle(e.target.value)}
                    placeholder="e.g. Chief Fire Officer Final NOC"
                    className="w-full px-2.5 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold mb-1">Target Baseline Month *</label>
                  <input
                    type="number"
                    step={0.5}
                    min={1}
                    required
                    value={msBaseline}
                    onChange={(e) => {
                      const bm = Number(e.target.value);
                      setMsBaseline(bm);
                      if (activeProject.startDate) {
                        setMsTargetDate(isoMonthDate(activeProject.startDate, Math.max(0, bm - 1), true));
                      }
                    }}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Actual / Forecast Month</label>
                  <input
                    type="number"
                    step={0.5}
                    min={1}
                    value={msForecast}
                    onChange={(e) => {
                      const fm = Number(e.target.value);
                      setMsForecast(fm);
                      if (activeProject.startDate) {
                        setMsForecastDate(isoMonthDate(activeProject.startDate, Math.max(0, fm - 1), true));
                      }
                    }}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold mb-1">Target Date (Graph Linked)</label>
                  <input
                    type="date"
                    value={msTargetDate}
                    onChange={(e) => {
                      const td = e.target.value;
                      setMsTargetDate(td);
                      if (activeProject.startDate && td) {
                        setMsBaseline(Number(dateToMonthCoord(activeProject.startDate, td, true).toFixed(1)));
                      }
                    }}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Forecast Date (Graph Linked)</label>
                  <input
                    type="date"
                    value={msForecastDate}
                    onChange={(e) => {
                      const fd = e.target.value;
                      setMsForecastDate(fd);
                      if (activeProject.startDate && fd) {
                        setMsForecast(Number(dateToMonthCoord(activeProject.startDate, fd, true).toFixed(1)));
                      }
                    }}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Milestone Status *</label>
                <select
                  value={msStatus}
                  onChange={(e) => setMsStatus(e.target.value as MilestoneGate['status'])}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-semibold"
                >
                  <option value="On-Track">On-Track</option>
                  <option value="At-Risk">At-Risk</option>
                  <option value="Delayed">Delayed</option>
                  <option value="Completed">Completed</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Contract / Regulatory Note</label>
                <input
                  type="text"
                  value={msNote}
                  onChange={(e) => setMsNote(e.target.value)}
                  placeholder="e.g. MahaRERA Form-4 Engineer Cert & OC"
                  className="w-full px-2.5 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#E8DFD2] dark:border-[#1C3D34]">
                <button
                  type="button"
                  onClick={() => setMsModalOpen(false)}
                  className="px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-[#062B23] text-white font-semibold"
                >
                  Save Milestone
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
