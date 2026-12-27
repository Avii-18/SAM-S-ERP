import React, { useState, useEffect, useRef, useMemo } from 'react';
import Chart from 'chart.js/auto';
import {
  Plus,
  X,
  CheckCircle2,
  Flame,
  Sun,
  Printer,
  Download,
  BarChart3,
  Sliders,
  ShieldAlert,
  UserCheck,
  AlertTriangle,
  Leaf,
  FileText,
  Trash2,
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { ImportButton } from '../import/ImportButton';
import { PTWRecord } from '../../types/erp';
import { formatNumberIN, exportToExcel } from '../../utils/formatters';
import { getIndiaProjectStandards } from '../../utils/indiaSiteStandards';

type HSETab =
  | 'dashboard'
  | 'config'
  | 'hira'
  | 'induction'
  | 'incidents'
  | 'env'
  | 'transmittal';

interface HIRARow {
  id: string;
  projectId: string;
  zone: string;
  hazard: string;
  sev: number;
  like: number;
  ptw: string;
  ctrl: string;
}

interface InductionRow {
  id: string;
  projectId: string;
  badge: string;
  name: string;
  trade: string;
  idStatus: string;
  medical: string;
  date: string;
}

interface ExtraTBTRow {
  id: string;
  projectId: string;
  date: string;
  topic: string;
  conductor: string;
  attendeesCount: number;
  language: string;
}

interface IncidentRow {
  id: string;
  projectId: string;
  incNo: string;
  date: string;
  sev: 'Near Miss' | 'First Aid' | 'Medical Treatment' | 'Lost Time Injury (LTI)' | 'Fatal';
  desc: string;
  rca: string;
  capa: string;
  bocwStatus: 'Closed' | 'Not Required (Near Miss)' | 'Form XIV Filed (BOCW)' | 'Internal CAPA Open';
}

interface HSEExtrasState {
  hira: Record<string, HIRARow[]>;
  inductions: Record<string, InductionRow[]>;
  extraTBTs: ExtraTBTRow[];
  incidents: Record<string, IncidentRow[]>;
  paramOverrides: Record<string, { manpower: number; duration: number; costCr: number; buaSqM: number }>;
}

export const HSEWorkspace: React.FC = () => {
  const { activeProject, ptws, toolboxTalks, safetyAudits, addPTW, togglePTWStatus, theme } = useERP();
  const std = useMemo(() => getIndiaProjectStandards(activeProject), [activeProject]);

  const [activeTab, setActiveTab] = useState<HSETab>('dashboard');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [hseState, setHseState] = useState<HSEExtrasState>({
    hira: {},
    inductions: {},
    extraTBTs: [],
    incidents: {},
    paramOverrides: {},
  });

  useEffect(() => {
    try {
      localStorage.removeItem('sams_india_hse_extras_v1');
    } catch {
      // ignore
    }
  }, []);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3200);
  };

  // Active Project Parametrics
  const params = hseState.paramOverrides[activeProject.id] || {
    manpower: activeProject.workforceCount,
    duration: activeProject.durationMonths,
    costCr: Number((activeProject.baselineBudget / 1_00_00_000).toFixed(2)),
    buaSqM: activeProject.buaSqM,
  };

  const requiredSafetyOfficers = Math.max(1, Math.ceil(params.manpower / 500));
  const targetSafeManHours = params.manpower * 26 * 8 * params.duration;
  const accumulatedSafeHours = Math.round(targetSafeManHours * (activeProject.progress / 100));
  const hseBudgetCr = (params.costCr * 0.012).toFixed(2);
  const hydrationKits = Math.max(4, Math.ceil(params.manpower * 0.15));

  // Project-filtered lists
  const projPTWs = ptws.filter((p) => p.projectId === activeProject.id);
  const projAudits = safetyAudits.filter((a) => a.projectId === activeProject.id);

  const projTBTs = useMemo(() => {
    const base = toolboxTalks.filter((t) => t.projectId === activeProject.id);
    const added = hseState.extraTBTs.filter((t) => t.projectId === activeProject.id);
    if (base.length + added.length > 0) return [...added, ...base];
    return [
      {
        id: `${activeProject.id}-TBT-1`,
        projectId: activeProject.id,
        date: '2026-11-18',
        topic: 'BOCW Height Safety, Double-Lanyard Harness & Wind Limit (35 km/h)',
        conductor: 'Prashant Sawant (HSE Manager)',
        attendeesCount: Math.round(params.manpower * 0.65),
        language: 'Hindi / Marathi',
      },
      {
        id: `${activeProject.id}-TBT-2`,
        projectId: activeProject.id,
        date: '2026-11-17',
        topic: 'Hot Work Fire Watch & IS 3764 Excavation Shoring Briefing',
        conductor: 'R. K. Sharma (Safety Officer)',
        attendeesCount: Math.round(params.manpower * 0.45),
        language: 'Hindi / English',
      },
    ];
  }, [toolboxTalks, hseState.extraTBTs, activeProject.id, params.manpower]);

  const projHIRA = useMemo<HIRARow[]>(() => {
    if (hseState.hira[activeProject.id]) return hseState.hira[activeProject.id];
    return [
      {
        id: `IND-HIRA-01`,
        projectId: activeProject.id,
        zone: `${activeProject.city} Tower Core · Upper Levels`,
        hazard: 'Unprotected slab edge & work-at-height fall risk',
        sev: 4,
        like: 3,
        ptw: 'Height Work PTW',
        ctrl: 'Full-body double-lanyard harness, catch nets & edge toe-boards',
      },
      {
        id: `IND-HIRA-02`,
        projectId: activeProject.id,
        zone: 'Basement & Substructure Sump',
        hazard: 'Excavation wall slip & monsoon dewatering shock risk (IS 3764)',
        sev: 4,
        like: 2,
        ptw: 'Excavation PTW',
        ctrl: 'Sheet-pile shoring, 30mA ELCB pumps & 1m setback barricade',
      },
      {
        id: `IND-HIRA-03`,
        projectId: activeProject.id,
        zone: 'Rebar Yard & Substation Bay',
        hazard: 'Gas cutting / welding spark fire & electrical flash',
        sev: 3,
        like: 3,
        ptw: 'Fire / Hot Work PTW',
        ctrl: 'ABC extinguisher, fire blanket, LOTO tagout & trained fire watch',
      },
    ];
  }, [hseState.hira, activeProject]);

  const projInductions = useMemo<InductionRow[]>(() => {
    if (hseState.inductions[activeProject.id]) return hseState.inductions[activeProject.id];
    return [
      {
        id: 'IND-1',
        projectId: activeProject.id,
        badge: `IND-${activeProject.code}-1001`,
        name: 'Mahendra Chauhan',
        trade: 'Bar-Bender / Steel Fixer',
        idStatus: 'Aadhaar & BOCW Verified',
        medical: 'Fit for Height Work',
        date: '2026-10-12',
      },
      {
        id: 'IND-2',
        projectId: activeProject.id,
        badge: `IND-${activeProject.code}-1002`,
        name: 'Suresh Vishwakarma',
        trade: 'Scaffolder / Mivan Erector',
        idStatus: 'Aadhaar & e-Shram Verified',
        medical: 'Fit for Height Work',
        date: '2026-10-14',
      },
      {
        id: 'IND-3',
        projectId: activeProject.id,
        badge: `IND-${activeProject.code}-1003`,
        name: 'Imran Ansari',
        trade: 'MEP & HT Electrician',
        idStatus: 'Aadhaar & Wireman License',
        medical: 'Fit for General & Electrical',
        date: '2026-10-19',
      },
    ];
  }, [hseState.inductions, activeProject]);

  const projIncidents = useMemo<IncidentRow[]>(() => {
    if (hseState.incidents[activeProject.id]) return hseState.incidents[activeProject.id];
    return [
      {
        id: 'INC-1',
        projectId: activeProject.id,
        incNo: `INC-${activeProject.code}-01`,
        date: '2026-09-18',
        sev: 'Near Miss',
        desc: 'Unsecured Mivan pin slipped from Level 8 perimeter deck into catch net',
        rca: 'Missing tool lanyard & gap in perimeter toe-board',
        capa: 'Installed double catch-net overlap & mandatory tool lanyards',
        bocwStatus: 'Closed',
      },
      {
        id: 'INC-2',
        projectId: activeProject.id,
        incNo: `INC-${activeProject.code}-02`,
        date: '2026-10-22',
        sev: 'First Aid',
        desc: 'Minor abrasion on forearm while shifting Fe 550D stirrup bundle',
        rca: 'Worn Kevlar cuff glove not replaced before shift',
        capa: 'Issued fresh cut-resistant gloves & conducted shift TBT',
        bocwStatus: 'Closed',
      },
    ];
  }, [hseState.incidents, activeProject]);

  // Computed KPIs
  const ltiCount = projIncidents.filter((i) => i.sev.includes('LTI') || i.sev.includes('Fatal')).length;
  const ltifr =
    accumulatedSafeHours > 0 ? ((ltiCount * 1_000_000) / accumulatedSafeHours).toFixed(2) : '0.00';
  const activePTWCount =
    projPTWs.filter((p) => p.status === 'Active').length +
    projHIRA.filter((h) => h.sev * h.like >= 12).length;
  const pendingCAPACount = projIncidents.filter((i) => i.bocwStatus !== 'Closed').length;
  const inductedPercent = Math.min(100, Math.max(92, Math.round(((params.manpower - 8 + projInductions.length) / Math.max(1, params.manpower)) * 100)));

  // Charts
  const incidentChartRef = useRef<HTMLCanvasElement>(null);
  const inductionChartRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (activeTab !== 'dashboard') return;
    const isDark = theme === 'dark';
    const textCol = isDark ? '#9BB1A7' : '#718078';
    const gridCol = isDark ? '#1C3D34' : '#E8DFD2';

    let iChart: Chart | null = null;
    let indChart: Chart | null = null;

    if (incidentChartRef.current) {
      const counts = {
        'Near Miss': projIncidents.filter((i) => i.sev === 'Near Miss').length,
        'First Aid': projIncidents.filter((i) => i.sev === 'First Aid').length,
        'Medical Treatment': projIncidents.filter((i) => i.sev === 'Medical Treatment').length,
        'LTI / Fatal': projIncidents.filter((i) => i.sev.includes('LTI') || i.sev === 'Fatal').length,
      };
      iChart = new Chart(incidentChartRef.current, {
        type: 'doughnut',
        data: {
          labels: Object.keys(counts),
          datasets: [
            {
              data: Object.values(counts),
              backgroundColor: ['#27865A', '#062B23', '#D69A28', '#DC5555'],
              borderWidth: 0,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '62%',
          plugins: { legend: { position: 'bottom', labels: { color: textCol, font: { size: 11 } } } },
        },
      });
    }

    if (inductionChartRef.current) {
      const w = params.manpower;
      indChart = new Chart(inductionChartRef.current, {
        type: 'bar',
        data: {
          labels: ['M-4', 'M-3', 'M-2', 'M-1', 'Current'],
          datasets: [
            {
              label: 'Target Workforce',
              data: [Math.round(w * 0.45), Math.round(w * 0.65), Math.round(w * 0.8), Math.round(w * 0.92), w],
              backgroundColor: '#B99A65',
              borderRadius: 4,
            },
            {
              label: 'Aadhaar/BOCW Inducted',
              data: [Math.round(w * 0.44), Math.round(w * 0.64), Math.round(w * 0.78), Math.round(w * 0.9), Math.round((w * inductedPercent) / 100)],
              backgroundColor: '#27865A',
              borderRadius: 4,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { position: 'bottom', labels: { color: textCol, font: { size: 11 } } } },
          scales: {
            x: { ticks: { color: textCol, font: { size: 10 } }, grid: { display: false } },
            y: { ticks: { color: textCol, font: { size: 10 } }, grid: { color: gridCol } },
          },
        },
      });
    }

    return () => {
      iChart?.destroy();
      indChart?.destroy();
    };
  }, [activeTab, projIncidents, params.manpower, inductedPercent, theme]);

  // Modals
  const [showAddPTW, setShowAddPTW] = useState(false);
  const [ptwForm, setPtwForm] = useState({
    workType: 'Hot Work / Welding' as PTWRecord['workType'],
    zone: 'Level 12 Core',
    windLimitNote: 'Max 35 km/h · Verified Safe',
    safetyOfficer: 'Prashant Sawant',
  });

  const [showAddHIRA, setShowAddHIRA] = useState(false);
  const [hiraForm, setHiraForm] = useState({
    zone: 'Level 12 Perimeter Slab',
    hazard: 'Unprotected slab edge / rebar protrusion',
    sev: 4,
    like: 3,
    ptw: 'Height Work PTW',
    ctrl: 'Double-lanyard safety harness & rebar safety caps',
  });

  const [showAddInduction, setShowAddInduction] = useState(false);
  const [indForm, setIndForm] = useState({
    badge: `IND-${activeProject.code}-${Math.floor(1010 + Math.random() * 80)}`,
    name: '',
    trade: 'Bar-Bender / Steel Fixer',
    idStatus: 'Aadhaar & BOCW Verified',
    medical: 'Fit for Height Work',
  });

  const [showAddTBT, setShowAddTBT] = useState(false);
  const [tbtForm, setTbtForm] = useState({
    topic: 'BOCW Height Safety & Double-Lanyard Harness Check',
    conductor: 'Prashant Sawant (HSE Manager)',
    attendeesCount: 48,
    language: 'Hindi / Marathi',
  });

  const [showAddIncident, setShowAddIncident] = useState(false);
  const [incForm, setIncForm] = useState({
    date: '2026-11-18',
    sev: 'Near Miss' as IncidentRow['sev'],
    desc: '',
    rca: '',
    capa: '',
    bocwStatus: 'Internal CAPA Open' as IncidentRow['bocwStatus'],
  });

  const TABS: Array<{ id: HSETab; label: string; icon: React.ReactNode }> = [
    { id: 'dashboard', label: '1. Executive Safety Dashboard', icon: <BarChart3 className="w-3.5 h-3.5" /> },
    { id: 'config', label: '2. Indian HSE Parametrics', icon: <Sliders className="w-3.5 h-3.5" /> },
    { id: 'hira', label: '3. HIRA & Digital PTW', icon: <ShieldAlert className="w-3.5 h-3.5" /> },
    { id: 'induction', label: '4. Aadhaar/BOCW Inductions & TBT', icon: <UserCheck className="w-3.5 h-3.5" /> },
    { id: 'incidents', label: '5. Incidents & BOCW Form XIV', icon: <AlertTriangle className="w-3.5 h-3.5" /> },
    { id: 'env', label: '6. MPCB Env & Statutory NOCs', icon: <Leaf className="w-3.5 h-3.5" /> },
    { id: 'transmittal', label: '7. Monthly HSE Transmittal', icon: <FileText className="w-3.5 h-3.5" /> },
  ];

  const cardCls = 'bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl';
  const inputCls =
    'w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs text-[#26352F] dark:text-[#F0ECE3] outline-none focus:border-[#27865A]';

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-[#26352F] dark:text-[#F0ECE3]">
            HSE (Health, Safety, Envt) — {activeProject.name}
          </h1>
          <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
            BOCW Act 1996 · {std.fireAuthority} · {std.pollutionBoard} · NBC India Part 4
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ImportButton
            defaultEntityKey="hse_records"
            entityOptions={['hse_records']}
            label="Import HSE Records"
            moduleTitle="HSE & Safety Records"
            rbacModuleKey="hse"
            variant="compact"
          />
          <button
            onClick={() => setShowAddPTW(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold hover:bg-[#0E3A32]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Issue Work Permit (PTW)</span>
          </button>
        </div>
      </div>

      {toastMsg && (
        <div className="px-4 py-2.5 rounded-lg bg-[#062B23] text-[#F0ECE3] text-xs font-medium flex items-center justify-between border border-[#27865A]">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#27865A]" />
            {toastMsg}
          </span>
          <button onClick={() => setToastMsg(null)}><X className="w-3.5 h-3.5" /></button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="border-b border-[#E8DFD2] dark:border-[#1C3D34] overflow-x-auto">
        <div className="flex space-x-5 min-w-max">
          {TABS.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`py-2.5 px-1 text-xs flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap ${
                  active
                    ? 'border-[#062B23] dark:border-[#27865A] text-[#062B23] dark:text-[#F0ECE3] font-bold'
                    : 'border-transparent text-[#718078] dark:text-[#9BB1A7] hover:text-[#26352F] dark:hover:text-[#F0ECE3]'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. EXECUTIVE SAFETY DASHBOARD */}
      {activeTab === 'dashboard' && (
        <div className="space-y-5">
          {/* Heat / Monsoon Advisory */}
          <div className="p-4 rounded-xl bg-[#D69A28]/10 border-l-4 border-[#D69A28] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Sun className="w-5 h-5 text-[#D69A28] shrink-0" />
              <div>
                <div className="text-xs font-bold text-[#26352F] dark:text-[#F0ECE3]">
                  BOCW &amp; IMD Site Welfare Protocol: {std.weatherAdvisory}
                </div>
                <div className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                  Mandatory ORS/hydration stations, shaded rest shelters, and crane wind speed cutoff (&gt;35 km/h).
                </div>
              </div>
            </div>
            <span className="font-mono text-xs font-bold text-[#D69A28]">IST ACTIVE</span>
          </div>

          {/* 5 KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5">
            <div className={`${cardCls} p-4`}>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">Safe Man-Hours</div>
              <div className="font-mono text-2xl font-bold text-[#27865A] mt-1 tabular-nums">
                {formatNumberIN(accumulatedSafeHours)}
              </div>
              <div className="text-[11px] text-[#718078] mt-0.5">Zero LTI Target</div>
            </div>

            <div className={`${cardCls} p-4`}>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">LTIFR Score</div>
              <div className="font-mono text-2xl font-bold text-[#27865A] mt-1 tabular-nums">{ltifr}</div>
              <div className="text-[11px] text-[#718078] mt-0.5">Per 1M Man-Hours</div>
            </div>

            <div className={`${cardCls} p-4`}>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">Active Risk PTWs</div>
              <div className="font-mono text-2xl font-bold text-[#D69A28] mt-1 tabular-nums">{activePTWCount}</div>
              <div className="text-[11px] text-[#718078] mt-0.5">High-Risk Clearances</div>
            </div>

            <div className={`${cardCls} p-4`}>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">Pending CAPAs</div>
              <div className="font-mono text-2xl font-bold text-[#DC5555] mt-1 tabular-nums">{pendingCAPACount}</div>
              <div className="text-[11px] text-[#718078] mt-0.5">Open Investigations</div>
            </div>

            <div className={`${cardCls} p-4`}>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">Induction Rate</div>
              <div className="font-mono text-2xl font-bold text-[#062B23] dark:text-[#F0ECE3] mt-1 tabular-nums">
                {inductedPercent}%
              </div>
              <div className="text-[11px] text-[#718078] mt-0.5">Aadhaar / BOCW Card</div>
            </div>
          </div>

          {/* 2 Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className={`${cardCls} p-5`}>
              <h3 className="font-display text-sm font-bold mb-3">
                Incident Severity Breakdown (BOCW / IS 3786)
              </h3>
              <div className="h-64">
                <canvas ref={incidentChartRef} />
              </div>
            </div>
            <div className={`${cardCls} p-5`}>
              <h3 className="font-display text-sm font-bold mb-3">
                Worker Safety Inductions (Target vs Actual Workforce)
              </h3>
              <div className="h-64">
                <canvas ref={inductionChartRef} />
              </div>
            </div>
          </div>

          {/* Mandatory Indian Statutory Matrix */}
          <div className={`${cardCls} p-5 space-y-3`}>
            <h3 className="font-display text-sm font-bold">Mandatory Indian Statutory HSE Compliance Matrix</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="p-3.5 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] flex justify-between items-center">
                <div>
                  <div className="font-bold">BOCW Safety Officer Staffing</div>
                  <div className="text-[#718078] dark:text-[#9BB1A7] mt-0.5">
                    BOCW Rules: {requiredSafetyOfficers} Officer(s) for {params.manpower} workers (1 per 500)
                  </div>
                </div>
                <span className="font-mono font-bold text-[#27865A]">COMPLIANT</span>
              </div>
              <div className="p-3.5 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] flex justify-between items-center">
                <div>
                  <div className="font-bold">{std.municipalShort} Building Permit</div>
                  <div className="font-mono text-[#718078] dark:text-[#9BB1A7] mt-0.5">{std.permitNumber}</div>
                </div>
                <span className="font-mono font-bold text-[#27865A]">ACTIVE</span>
              </div>
              <div className="p-3.5 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] flex justify-between items-center">
                <div>
                  <div className="font-bold">{std.fireAuthority.split('(')[0].trim()}</div>
                  <div className="font-mono text-[#718078] dark:text-[#9BB1A7] mt-0.5">{std.fireNocNumber}</div>
                </div>
                <span className="font-mono font-bold text-[#27865A]">APPROVED</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. INDIAN HSE PARAMETRICS */}
      {activeTab === 'config' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className={`lg:col-span-5 ${cardCls} p-5 space-y-4`}>
            <h3 className="font-display text-sm font-bold border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-2">
              Indian Project HSE Parameters (INR ₹ Cr)
            </h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-[#718078] mb-1">Active Site &amp; Authority</label>
                <input readOnly value={`${activeProject.name} (${std.municipalShort})`} className={inputCls} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#718078] mb-1">BUA (Sq.m)</label>
                  <input
                    type="number"
                    value={params.buaSqM}
                    onChange={(e) =>
                      setHseState((prev) => ({
                        ...prev,
                        paramOverrides: {
                          ...prev.paramOverrides,
                          [activeProject.id]: { ...params, buaSqM: Number(e.target.value) },
                        },
                      }))
                    }
                    className={`${inputCls} font-mono font-bold`}
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#718078] mb-1">Peak Workforce</label>
                  <input
                    type="number"
                    value={params.manpower}
                    onChange={(e) =>
                      setHseState((prev) => ({
                        ...prev,
                        paramOverrides: {
                          ...prev.paramOverrides,
                          [activeProject.id]: { ...params, manpower: Number(e.target.value) },
                        },
                      }))
                    }
                    className={`${inputCls} font-mono font-bold`}
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#718078] mb-1">Duration (Months)</label>
                  <input
                    type="number"
                    value={params.duration}
                    onChange={(e) =>
                      setHseState((prev) => ({
                        ...prev,
                        paramOverrides: {
                          ...prev.paramOverrides,
                          [activeProject.id]: { ...params, duration: Number(e.target.value) },
                        },
                      }))
                    }
                    className={`${inputCls} font-mono font-bold`}
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#718078] mb-1">Contract Value (₹ Cr)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={params.costCr}
                    onChange={(e) =>
                      setHseState((prev) => ({
                        ...prev,
                        paramOverrides: {
                          ...prev.paramOverrides,
                          [activeProject.id]: { ...params, costCr: Number(e.target.value) },
                        },
                      }))
                    }
                    className={`${inputCls} font-mono font-bold`}
                  />
                </div>
              </div>
              <button
                onClick={() => showToast(`Saved Indian BOCW HSE parametrics for ${activeProject.code}`)}
                className="w-full py-2 rounded-lg bg-[#062B23] text-white font-semibold"
              >
                Save HSE Parametrics
              </button>
            </div>
          </div>

          <div className={`lg:col-span-7 ${cardCls} p-5 space-y-4`}>
            <h3 className="font-display text-sm font-bold border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-2">
              Indian Statutory HSE Benchmark Estimator (BOCW Central Rules 1998)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
                <div className="text-xs font-semibold text-[#718078]">Safety Officers Required</div>
                <div className="font-mono text-2xl font-bold text-[#D69A28] mt-1">{requiredSafetyOfficers} Officer(s)</div>
                <div className="text-[11px] text-[#718078] mt-1">BOCW Rule 209: Min 1 per 500 workers</div>
              </div>
              <div className="p-4 rounded-xl bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
                <div className="text-xs font-semibold text-[#718078]">Target Safe Man-Hours</div>
                <div className="font-mono text-2xl font-bold text-[#27865A] mt-1">{formatNumberIN(targetSafeManHours)} Hrs</div>
                <div className="text-[11px] text-[#718078] mt-1">26 working days/mo × 8 hrs × {params.duration} mos</div>
              </div>
              <div className="p-4 rounded-xl bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
                <div className="text-xs font-semibold text-[#718078]">HSE Budget Allocation (1.2%)</div>
                <div className="font-mono text-2xl font-bold text-[#062B23] dark:text-[#F0ECE3] mt-1">₹{hseBudgetCr} Cr</div>
                <div className="text-[11px] text-[#718078] mt-1">PPE, Nets, Scaffolding, First Aid &amp; Welfare</div>
              </div>
              <div className="p-4 rounded-xl bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
                <div className="text-xs font-semibold text-[#718078]">ORS &amp; First-Aid Welfare Kits</div>
                <div className="font-mono text-2xl font-bold text-[#B99A65] mt-1">{hydrationKits} Stations</div>
                <div className="text-[11px] text-[#718078] mt-1">BOCW Drinking Water &amp; Heat Rest Norms</div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs space-y-1.5">
              <div className="font-bold uppercase text-[11px] text-[#B99A65]">Applicable Indian Legal &amp; BIS Standards</div>
              <ul className="list-disc list-inside space-y-1 text-[#718078] dark:text-[#9BB1A7]">
                <li><strong>BOCW Act, 1996 &amp; Central Rules, 1998:</strong> Safety Committee, Safety Officer ratios, Form XIV reporting &amp; 1% Labour Cess.</li>
                <li><strong>IS 3764:1992 &amp; IS 3696:</strong> Safety code for deep excavation, shoring, and steel scaffolding.</li>
                <li><strong>NBC India 2016 Part 4:</strong> High-rise fire safety, temporary wet risers &amp; hot work fire watch.</li>
                <li><strong>{std.pollutionBoard}:</strong> Anti-smog fog cannons, acoustic barricades (&lt;75 dB(A)), and C&amp;D waste manifests.</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* 3. HIRA & DIGITAL PTW */}
      {activeTab === 'hira' && (
        <div className="space-y-5">
          {/* Active PTWs from ERPContext */}
          <div className={`${cardCls} overflow-hidden`}>
            <div className="px-5 py-3.5 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-[#D69A28]" />
                <h3 className="font-display text-sm font-bold">Active Permit to Work (PTW) Register</h3>
              </div>
              <button
                onClick={() => setShowAddPTW(true)}
                className="px-3 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold"
              >
                + Issue Work Permit (PTW)
              </button>
            </div>
            <div className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
              {projPTWs.map((p) => (
                <div key={p.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="font-mono text-xs font-semibold text-[#B99A65]">
                      {p.permitNo} · {p.workType} · Valid {p.validDate}
                    </div>
                    <div className="font-semibold text-sm mt-0.5">{p.zone}</div>
                    <div className="text-xs text-[#718078] mt-0.5">
                      {p.windLimitNote} · HSE Officer: {p.safetyOfficer}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs font-bold ${
                        p.status === 'Active'
                          ? 'text-[#27865A]'
                          : p.status.includes('Suspended')
                          ? 'text-[#DC5555]'
                          : 'text-[#718078]'
                      }`}
                    >
                      {p.status}
                    </span>
                    <button
                      onClick={() =>
                        togglePTWStatus(p.id, p.status === 'Active' ? 'Suspended (High Wind)' : 'Active')
                      }
                      className="px-2.5 py-1 rounded border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-medium hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F]"
                    >
                      {p.status === 'Active' ? 'Suspend Permit' : 'Re-Activate'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* HIRA Matrix */}
          <div className={`${cardCls} overflow-hidden`}>
            <div className="px-5 py-3.5 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-bold">
                  Hazard Identification &amp; Risk Assessment (HIRA) Matrix
                </h3>
                <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                  Risk Score = Severity (1–5) × Likelihood (1–5) linked to mandatory Digital PTW controls.
                </p>
              </div>
              <button
                onClick={() => setShowAddHIRA(true)}
                className="px-3 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold"
              >
                + Add HIRA Entry
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] text-[#718078]">
                    <th className="py-2.5 px-4">Ref ID</th>
                    <th className="py-2.5 px-4">Activity / Zone</th>
                    <th className="py-2.5 px-4">Identified Hazard</th>
                    <th className="py-2.5 px-4">Risk (S × L)</th>
                    <th className="py-2.5 px-4">Risk Level</th>
                    <th className="py-2.5 px-4">PTW Required</th>
                    <th className="py-2.5 px-4">Control Measures</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                  {projHIRA.map((h) => {
                    const score = h.sev * h.like;
                    const level = score >= 12 ? 'High Risk' : score >= 6 ? 'Medium Risk' : 'Low Risk';
                    return (
                      <tr key={h.id}>
                        <td className="py-3 px-4 font-mono text-[#B99A65]">{h.id}</td>
                        <td className="py-3 px-4 font-semibold">{h.zone}</td>
                        <td className="py-3 px-4">{h.hazard}</td>
                        <td className="py-3 px-4 font-mono font-bold tabular-nums">
                          {h.sev} × {h.like} = {score}
                        </td>
                        <td className="py-3 px-4 font-bold">
                          <span className={score >= 12 ? 'text-[#DC5555]' : score >= 6 ? 'text-[#D69A28]' : 'text-[#27865A]'}>
                            {level}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono font-semibold">{h.ptw}</td>
                        <td className="py-3 px-4 text-[#718078] dark:text-[#9BB1A7]">{h.ctrl}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 4. WORKER INDUCTIONS (AADHAAR/BOCW) & DAILY TBT */}
      {activeTab === 'induction' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className={`${cardCls} p-5 space-y-3`}>
            <div className="flex justify-between items-center border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-2">
              <h3 className="font-display text-sm font-bold">Worker Safety Inductions (Aadhaar / BOCW Card)</h3>
              <button
                onClick={() => setShowAddInduction(true)}
                className="px-2.5 py-1 rounded bg-[#062B23] text-white text-xs font-semibold"
              >
                + Register Worker
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] text-[11px] text-[#718078]">
                    <th className="py-2 px-3">Gate Pass</th>
                    <th className="py-2 px-3">Worker Name</th>
                    <th className="py-2 px-3">Trade</th>
                    <th className="py-2 px-3">ID &amp; Medical</th>
                    <th className="py-2 px-3">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                  {projInductions.map((i) => (
                    <tr key={i.id}>
                      <td className="py-2.5 px-3 font-mono text-[#B99A65]">{i.badge}</td>
                      <td className="py-2.5 px-3 font-semibold">{i.name}</td>
                      <td className="py-2.5 px-3">{i.trade}</td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-[#27865A]">{i.idStatus}</div>
                        <div className="text-[11px] text-[#718078]">{i.medical}</div>
                      </td>
                      <td className="py-2.5 px-3 font-mono">{i.date}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className={`${cardCls} p-5 space-y-3`}>
            <div className="flex justify-between items-center border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-2">
              <h3 className="font-display text-sm font-bold">Daily Toolbox Talks (TBT) Log</h3>
              <button
                onClick={() => setShowAddTBT(true)}
                className="px-2.5 py-1 rounded bg-[#062B23] text-white text-xs font-semibold"
              >
                + Log TBT Session
              </button>
            </div>
            <div className="space-y-2.5">
              {projTBTs.map((t) => (
                <div key={t.id} className="p-3 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
                  <div className="font-mono text-xs text-[#B99A65]">
                    {t.date} · {t.attendeesCount} Operatives
                  </div>
                  <div className="text-sm font-medium mt-0.5">{t.topic}</div>
                  <div className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-1">
                    Conductor: {t.conductor} · {t.language}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 5. INCIDENTS, RCA, CAPA & BOCW FORM XIV */}
      {activeTab === 'incidents' && (
        <div className={`${cardCls} overflow-hidden`}>
          <div className="px-5 py-3.5 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold">
                Incident, Near-Miss, RCA &amp; BOCW Form XIV Register
              </h3>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                Root Cause Analysis (RCA), Corrective &amp; Preventive Action (CAPA), and mandatory BOCW Inspector notification.
              </p>
            </div>
            <button
              onClick={() => setShowAddIncident(true)}
              className="px-3 py-1.5 rounded-lg bg-[#DC5555] text-white text-xs font-semibold"
            >
              + Report Incident / Near-Miss
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] text-[#718078]">
                  <th className="py-2.5 px-4">Inc. ID</th>
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-4">Severity</th>
                  <th className="py-2.5 px-4">Description</th>
                  <th className="py-2.5 px-4">Root Cause (RCA)</th>
                  <th className="py-2.5 px-4">CAPA Action</th>
                  <th className="py-2.5 px-4">BOCW Status</th>
                  <th className="py-2.5 px-4 text-center">Del</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                {projIncidents.map((inc) => (
                  <tr key={inc.id}>
                    <td className="py-3 px-4 font-mono text-[#B99A65]">{inc.incNo}</td>
                    <td className="py-3 px-4 font-mono">{inc.date}</td>
                    <td className="py-3 px-4 font-bold">
                      <span className={inc.sev.includes('LTI') || inc.sev === 'Fatal' ? 'text-[#DC5555]' : inc.sev === 'Near Miss' ? 'text-[#27865A]' : 'text-[#D69A28]'}>
                        {inc.sev}
                      </span>
                    </td>
                    <td className="py-3 px-4">{inc.desc}</td>
                    <td className="py-3 px-4 text-[#718078] dark:text-[#9BB1A7]">{inc.rca}</td>
                    <td className="py-3 px-4 text-[#718078] dark:text-[#9BB1A7]">{inc.capa}</td>
                    <td className="py-3 px-4 font-semibold text-[#27865A]">{inc.bocwStatus}</td>
                    <td className="py-3 px-4 text-center">
                      <button
                        onClick={() =>
                          setHseState((prev) => ({
                            ...prev,
                            incidents: {
                              ...prev.incidents,
                              [activeProject.id]: projIncidents.filter((x) => x.id !== inc.id),
                            },
                          }))
                        }
                        className="text-[#DC5555] hover:opacity-80"
                      >
                        <Trash2 className="w-3.5 h-3.5 inline" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 6. ENVIRONMENTAL & STATUTORY NOCs */}
      {activeTab === 'env' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className={`${cardCls} p-4 space-y-1.5`}>
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-[#718078]">Ambient Noise (CPCB)</span>
                <span className="text-[#27865A]">Within Limit (&lt;75 dB)</span>
              </div>
              <div className="font-mono text-2xl font-bold tabular-nums">66.4 dB(A)</div>
              <div className="text-[11px] text-[#718078]">{std.pollutionBoard} Daytime Limit</div>
            </div>
            <div className={`${cardCls} p-4 space-y-1.5`}>
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-[#718078]">Anti-Smog Mist Guns</span>
                <span className="text-[#27865A]">Active</span>
              </div>
              <div className="font-mono text-2xl font-bold tabular-nums">6 Fog Cannons</div>
              <div className="text-[11px] text-[#718078]">Perimeter PM2.5/PM10 Water Misting &amp; Tyre Wash</div>
            </div>
            <div className={`${cardCls} p-4 space-y-1.5`}>
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-[#718078]">C&amp;D Waste Manifest</span>
                <span className="text-[#B99A65]">{std.municipalShort} Authorized</span>
              </div>
              <div className="font-mono text-2xl font-bold tabular-nums">310 MT Recycled</div>
              <div className="text-[11px] text-[#718078]">Disposed at Municipal C&amp;D Recycling Plant</div>
            </div>
          </div>

          <div className={`${cardCls} p-5 space-y-3`}>
            <h3 className="font-display text-sm font-bold">
              {std.fireAuthority.split('(')[0].trim()}, {std.municipalShort} &amp; BOCW Safety Audits
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {projAudits.map((a) => (
                <div key={a.id} className="p-3.5 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] flex justify-between items-center">
                  <div>
                    <div className="font-mono text-xs text-[#B99A65]">{a.auditRef} · {a.date}</div>
                    <div className="text-sm font-semibold">{a.authority}</div>
                    <div className="text-xs text-[#718078]">Open Observations: {a.openObservations}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-lg font-bold text-[#27865A]">{a.scorePct}%</div>
                    <div className="text-xs font-medium">{a.status}</div>
                  </div>
                </div>
              ))}
              <div className="p-3.5 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] flex justify-between items-center">
                <div>
                  <div className="font-mono text-xs text-[#B99A65]">{std.fireNocNumber}</div>
                  <div className="text-sm font-semibold">{std.fireAuthority}</div>
                  <div className="text-xs text-[#718078]">{std.powerUtility} · {std.permitNumber}</div>
                </div>
                <span className="font-mono text-xs font-bold text-[#27865A]">ACTIVE</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 7. MONTHLY HSE TRANSMITTAL */}
      {activeTab === 'transmittal' && (
        <div className="space-y-4">
          <div className="flex flex-wrap justify-between items-center gap-2">
            <div>
              <h3 className="font-display text-base font-bold">Monthly Indian HSE Statutory Compliance Transmittal</h3>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                Consultant ({activeProject.consultant}) &amp; BOCW Inspector Ready Format.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() =>
                  exportToExcel(
                    `HSE_Summary_${activeProject.code}.xlsx`,
                    ['Type', 'Ref', 'Description', 'Risk/Severity', 'Status'],
                    [
                      ...projHIRA.map((h) => ['HIRA', h.id, `${h.zone}: ${h.hazard}`, `Score ${h.sev * h.like}`, h.ptw]),
                      ...projIncidents.map((i) => ['Incident', i.incNo, i.desc, i.sev, i.bocwStatus]),
                    ],
                    'HSE_Summary'
                  )
                }
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F]"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Excel</span>
              </button>
              <button
                onClick={() => window.print()}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Transmittal</span>
              </button>
            </div>
          </div>

          <div className={`${cardCls} p-6 space-y-5 text-xs`}>
            <div className="border-b-2 border-[#062B23] dark:border-[#27865A] pb-4 flex flex-wrap justify-between items-start gap-3">
              <div>
                <h2 className="font-display text-lg font-extrabold uppercase">
                  Site HSE Management &amp; BOCW Statutory Transmittal
                </h2>
                <p className="text-[#B99A65] font-semibold mt-1">
                  Conforming to BOCW Act 1996, IS 3764, NBC India 2016 Part 4 &amp; {std.municipalBody}
                </p>
              </div>
              <div className="font-mono text-right">
                <div><strong>Date:</strong> 18 Nov 2026 (IST)</div>
                <div><strong>Ref:</strong> IND-HSE-{activeProject.code}-2026-11</div>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-[#F8F5EF]/60 dark:bg-[#133A2F] p-4 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34]">
              <div><span className="text-[#718078] block">Project</span><strong>{activeProject.name}</strong></div>
              <div><span className="text-[#718078] block">Location</span><strong>{activeProject.city}, India</strong></div>
              <div><span className="text-[#718078] block">Peak Workforce</span><strong>{params.manpower} Operatives</strong></div>
              <div><span className="text-[#718078] block">Req. Safety Officers</span><strong>{requiredSafetyOfficers} (BOCW)</strong></div>
            </div>

            <table className="w-full text-left border-collapse border border-[#E8DFD2] dark:border-[#1C3D34]">
              <thead>
                <tr className="bg-[#062B23] text-white">
                  <th className="p-2.5">HSE KPI Indicator</th>
                  <th className="p-2.5">Current Value</th>
                  <th className="p-2.5">Indian Statutory Benchmark</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                <tr>
                  <td className="p-2.5 font-semibold">Accumulated Safe Man-Hours</td>
                  <td className="p-2.5 font-mono font-bold text-[#27865A]">{formatNumberIN(accumulatedSafeHours)} Hrs</td>
                  <td className="p-2.5 text-[#718078]">Zero LTI Target</td>
                </tr>
                <tr>
                  <td className="p-2.5 font-semibold">Lost Time Injury Frequency Rate (LTIFR)</td>
                  <td className="p-2.5 font-mono font-bold text-[#27865A]">{ltifr}</td>
                  <td className="p-2.5 text-[#718078]">&lt; 0.50 per 1M man-hours</td>
                </tr>
                <tr>
                  <td className="p-2.5 font-semibold">Worker Safety Induction Compliance</td>
                  <td className="p-2.5 font-mono font-bold">{inductedPercent}%</td>
                  <td className="p-2.5 text-[#718078]">100% Aadhaar &amp; BOCW Card Verified</td>
                </tr>
                <tr>
                  <td className="p-2.5 font-semibold">Active High-Risk Permits (PTW)</td>
                  <td className="p-2.5 font-mono font-bold text-[#D69A28]">{activePTWCount} Active PTWs</td>
                  <td className="p-2.5 text-[#718078]">{std.fireAuthority.split('(')[0].trim()} &amp; BOCW Clearances</td>
                </tr>
              </tbody>
            </table>

            <div className="grid grid-cols-2 gap-8 pt-6 text-center">
              <div className="border-t border-[#E8DFD2] dark:border-[#1C3D34] pt-2">
                <div className="font-bold">Prepared By: Prashant Sawant (HSE Manager)</div>
                <div className="text-[#718078]">Signature &amp; Stamp</div>
              </div>
              <div className="border-t border-[#E8DFD2] dark:border-[#1C3D34] pt-2">
                <div className="font-bold">Approved By: Rajesh Sharma (Project Director)</div>
                <div className="text-[#718078]">Signature &amp; Stamp</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Add PTW */}
      {showAddPTW && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addPTW({
                ...ptwForm,
                projectId: activeProject.id,
                permitNo: `PTW-${activeProject.code}-${Math.floor(500 + Math.random() * 499)}`,
                validDate: '2026-11-18',
                status: 'Active',
              });
              setShowAddPTW(false);
              showToast('Issued Work Permit (PTW)');
            }}
            className="w-full max-w-md bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3"
          >
            <div className="flex justify-between items-center">
              <h4 className="font-display font-bold text-sm">Issue Permit to Work (PTW)</h4>
              <button type="button" onClick={() => setShowAddPTW(false)}><X className="w-4 h-4" /></button>
            </div>
            <select value={ptwForm.workType} onChange={(e) => setPtwForm({ ...ptwForm, workType: e.target.value as PTWRecord['workType'] })} className={inputCls}>
              <option>Hot Work / Welding</option>
              <option>Work at Height / Cradle</option>
              <option>Confined Space / Sump</option>
              <option>Night Crane Lift</option>
            </select>
            <input required placeholder="Zone / Floor" value={ptwForm.zone} onChange={(e) => setPtwForm({ ...ptwForm, zone: e.target.value })} className={inputCls} />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAddPTW(false)} className="px-3 py-1.5 text-xs border rounded-lg">Cancel</button>
              <button type="submit" className="px-4 py-1.5 text-xs bg-[#062B23] text-white rounded-lg font-semibold">Issue Permit</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: Add HIRA */}
      {showAddHIRA && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setHseState((prev) => ({
                ...prev,
                hira: {
                  ...prev.hira,
                  [activeProject.id]: [
                    { ...hiraForm, id: `IND-HIRA-${Math.floor(10 + Math.random() * 89)}`, projectId: activeProject.id },
                    ...projHIRA,
                  ],
                },
              }));
              setShowAddHIRA(false);
              showToast('Added HIRA risk entry');
            }}
            className="w-full max-w-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3"
          >
            <div className="flex justify-between items-center">
              <h4 className="font-display font-bold text-sm">Add HIRA &amp; PTW Control</h4>
              <button type="button" onClick={() => setShowAddHIRA(false)}><X className="w-4 h-4" /></button>
            </div>
            <input required placeholder="Activity Zone" value={hiraForm.zone} onChange={(e) => setHiraForm({ ...hiraForm, zone: e.target.value })} className={inputCls} />
            <input required placeholder="Identified Hazard" value={hiraForm.hazard} onChange={(e) => setHiraForm({ ...hiraForm, hazard: e.target.value })} className={inputCls} />
            <div className="grid grid-cols-2 gap-3">
              <div><label className="text-[10px]">Severity (1–5)</label><input type="number" min={1} max={5} value={hiraForm.sev} onChange={(e) => setHiraForm({ ...hiraForm, sev: Number(e.target.value) })} className={inputCls} /></div>
              <div><label className="text-[10px]">Likelihood (1–5)</label><input type="number" min={1} max={5} value={hiraForm.like} onChange={(e) => setHiraForm({ ...hiraForm, like: Number(e.target.value) })} className={inputCls} /></div>
            </div>
            <input required placeholder="Control Measure" value={hiraForm.ctrl} onChange={(e) => setHiraForm({ ...hiraForm, ctrl: e.target.value })} className={inputCls} />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAddHIRA(false)} className="px-3 py-1.5 text-xs border rounded-lg">Cancel</button>
              <button type="submit" className="px-4 py-1.5 text-xs bg-[#062B23] text-white rounded-lg font-semibold">Save Entry</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: Add Worker Induction */}
      {showAddInduction && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setHseState((prev) => ({
                ...prev,
                inductions: {
                  ...prev.inductions,
                  [activeProject.id]: [
                    { ...indForm, id: `IND-${Date.now()}`, projectId: activeProject.id, date: '2026-11-18' },
                    ...projInductions,
                  ],
                },
              }));
              setShowAddInduction(false);
              showToast(`Inducted worker ${indForm.name} (${indForm.badge})`);
            }}
            className="w-full max-w-md bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3"
          >
            <div className="flex justify-between items-center">
              <h4 className="font-display font-bold text-sm">Register Worker Safety Induction (Aadhaar / BOCW)</h4>
              <button type="button" onClick={() => setShowAddInduction(false)}><X className="w-4 h-4" /></button>
            </div>
            <input required placeholder="Worker Full Name" value={indForm.name} onChange={(e) => setIndForm({ ...indForm, name: e.target.value })} className={inputCls} />
            <input required placeholder="Gate Pass / Badge #" value={indForm.badge} onChange={(e) => setIndForm({ ...indForm, badge: e.target.value })} className={inputCls} />
            <select value={indForm.trade} onChange={(e) => setIndForm({ ...indForm, trade: e.target.value })} className={inputCls}>
              <option>Bar-Bender / Steel Fixer</option>
              <option>Scaffolder / Mivan Erector</option>
              <option>Mason / Plasterer</option>
              <option>MEP &amp; HT Electrician</option>
              <option>Rigger / Crane Operator</option>
            </select>
            <input required placeholder="Aadhaar / BOCW Verification" value={indForm.idStatus} onChange={(e) => setIndForm({ ...indForm, idStatus: e.target.value })} className={inputCls} />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAddInduction(false)} className="px-3 py-1.5 text-xs border rounded-lg">Cancel</button>
              <button type="submit" className="px-4 py-1.5 text-xs bg-[#062B23] text-white rounded-lg font-semibold">Register Worker</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: Add TBT */}
      {showAddTBT && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setHseState((prev) => ({
                ...prev,
                extraTBTs: [
                  { ...tbtForm, id: `TBT-${Date.now()}`, projectId: activeProject.id, date: '2026-11-18' },
                  ...prev.extraTBTs,
                ],
              }));
              setShowAddTBT(false);
              showToast('Logged Daily Toolbox Talk (TBT)');
            }}
            className="w-full max-w-md bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3"
          >
            <div className="flex justify-between items-center">
              <h4 className="font-display font-bold text-sm">Log Daily Toolbox Talk (TBT)</h4>
              <button type="button" onClick={() => setShowAddTBT(false)}><X className="w-4 h-4" /></button>
            </div>
            <input required placeholder="Topic" value={tbtForm.topic} onChange={(e) => setTbtForm({ ...tbtForm, topic: e.target.value })} className={inputCls} />
            <input required placeholder="Conducting Officer" value={tbtForm.conductor} onChange={(e) => setTbtForm({ ...tbtForm, conductor: e.target.value })} className={inputCls} />
            <div className="grid grid-cols-2 gap-3">
              <div><label className="text-[10px]">Attendees</label><input type="number" value={tbtForm.attendeesCount} onChange={(e) => setTbtForm({ ...tbtForm, attendeesCount: Number(e.target.value) })} className={inputCls} /></div>
              <div><label className="text-[10px]">Language</label><input value={tbtForm.language} onChange={(e) => setTbtForm({ ...tbtForm, language: e.target.value })} className={inputCls} /></div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAddTBT(false)} className="px-3 py-1.5 text-xs border rounded-lg">Cancel</button>
              <button type="submit" className="px-4 py-1.5 text-xs bg-[#062B23] text-white rounded-lg font-semibold">Log TBT</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: Report Incident */}
      {showAddIncident && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setHseState((prev) => ({
                ...prev,
                incidents: {
                  ...prev.incidents,
                  [activeProject.id]: [
                    {
                      ...incForm,
                      id: `INC-${Date.now()}`,
                      projectId: activeProject.id,
                      incNo: `INC-${activeProject.code}-${String(projIncidents.length + 1).padStart(2, '0')}`,
                    },
                    ...projIncidents,
                  ],
                },
              }));
              setShowAddIncident(false);
              showToast('Logged HSE Incident & RCA/CAPA record');
            }}
            className="w-full max-w-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3"
          >
            <div className="flex justify-between items-center">
              <h4 className="font-display font-bold text-sm">Report Incident / Near-Miss (BOCW Form XIV)</h4>
              <button type="button" onClick={() => setShowAddIncident(false)}><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input type="date" value={incForm.date} onChange={(e) => setIncForm({ ...incForm, date: e.target.value })} className={inputCls} />
              <select value={incForm.sev} onChange={(e) => setIncForm({ ...incForm, sev: e.target.value as IncidentRow['sev'] })} className={inputCls}>
                <option value="Near Miss">Near Miss</option>
                <option value="First Aid">First Aid</option>
                <option value="Medical Treatment">Medical Treatment</option>
                <option value="Lost Time Injury (LTI)">Lost Time Injury (LTI)</option>
                <option value="Fatal">Fatal</option>
              </select>
            </div>
            <textarea required rows={2} placeholder="Incident Description" value={incForm.desc} onChange={(e) => setIncForm({ ...incForm, desc: e.target.value })} className={inputCls} />
            <input required placeholder="Root Cause Analysis (RCA)" value={incForm.rca} onChange={(e) => setIncForm({ ...incForm, rca: e.target.value })} className={inputCls} />
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="CAPA Action" value={incForm.capa} onChange={(e) => setIncForm({ ...incForm, capa: e.target.value })} className={inputCls} />
              <select value={incForm.bocwStatus} onChange={(e) => setIncForm({ ...incForm, bocwStatus: e.target.value as IncidentRow['bocwStatus'] })} className={inputCls}>
                <option value="Internal CAPA Open">Internal CAPA Open</option>
                <option value="Not Required (Near Miss)">Not Required (Near Miss)</option>
                <option value="Form XIV Filed (BOCW)">Form XIV Filed (BOCW)</option>
                <option value="Closed">Closed</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAddIncident(false)} className="px-3 py-1.5 text-xs border rounded-lg">Cancel</button>
              <button type="submit" className="px-4 py-1.5 text-xs bg-[#DC5555] text-white rounded-lg font-semibold">Submit Incident</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
