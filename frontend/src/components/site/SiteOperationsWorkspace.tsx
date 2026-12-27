import React, { useState, useEffect, useRef, useMemo } from 'react';
import Chart from 'chart.js/auto';
import {
  Plus,
  X,
  AlertTriangle,
  CheckCircle2,
  Download,
  Printer,
  FolderOpen,
  FileText,
  Zap,
  HardHat,
  Sliders,
  CalendarDays,
  ClipboardCheck,
  Truck,
  Boxes,
  Ruler,
  GitBranch,
  FolderTree,
  BarChart3,
  Trash2,
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { ImportButton } from '../import/ImportButton';
import { SyncedDbLedgerSection } from '../import/SyncedDbLedgerSection';
import { formatINR, formatCrores, formatNumberIN, exportToExcel } from '../../utils/formatters';
import { getIndiaProjectStandards } from '../../utils/indiaSiteStandards';

type SiteOpsTab =
  | 'dashboard'
  | 'setup'
  | 'lookahead'
  | 'readiness'
  | 'dpr'
  | 'equipment'
  | 'materials'
  | 'measurements'
  | 'crossdept'
  | 'folders';

interface ExtraEquipmentRow {
  id: string;
  projectId: string;
  code: string;
  equipmentName: string;
  location: string;
  operator: string;
  operatingHrs: number;
  downtimeHrs: number;
  dieselLiters: number;
  status: 'Active / Operational' | 'Breakdown / Repair' | 'Idle / Standby';
  remarks: string;
}

interface ExtraMaterialRow {
  id: string;
  projectId: string;
  material: string;
  category: string;
  requestedQty: string;
  receivedQty: string;
  consumedQty: string;
  wastagePct: number;
  qaCheck: 'Accepted / Cube Passed' | 'Testing Pending' | 'Rejected';
}

interface ExtraJMRRow {
  id: string;
  projectId: string;
  jmrNo: string;
  boqCode: string;
  workPackage: string;
  locationZone: string;
  measuredQty: number;
  unit: string;
  rate: number;
  date: string;
  status: 'Handed Over to QS (RA Bill)' | 'Pending QA/QC Signature' | 'Draft / Site Verification';
}

interface SiteExtrasState {
  equipment: ExtraEquipmentRow[];
  materials: ExtraMaterialRow[];
  jmrs: ExtraJMRRow[];
  blockersByActivity: Record<string, { category: string; note: string }>;
  configsByProject: Record<string, { shiftPattern: string; supervisorLead: string; peakLabour: number; buaSqFt: number }>;
}

export const SiteOperationsWorkspace: React.FC = () => {
  const {
    activeProject,
    lookahead,
    dprs,
    equipmentLogs,
    wasteRecords,
    jmrs,
    rfis,
    ncrs,
    ptws,
    toggleLookaheadConstraint,
    addLookaheadItem,
    addDPR,
    theme,
  } = useERP();

  const std = useMemo(() => getIndiaProjectStandards(activeProject), [activeProject]);

  const [activeTab, setActiveTab] = useState<SiteOpsTab>('dashboard');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [extras, setExtras] = useState<SiteExtrasState>({
    equipment: [],
    materials: [],
    jmrs: [],
    blockersByActivity: {},
    configsByProject: {},
  });

  useEffect(() => {
    try {
      localStorage.removeItem('sams_india_site_ops_extras_v1');
    } catch {
      // ignore
    }
  }, []);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  // Modals
  const [showLookaheadModal, setShowLookaheadModal] = useState(false);
  const [showDPRModal, setShowDPRModal] = useState(false);
  const [showEqModal, setShowEqModal] = useState(false);
  const [showMatModal, setShowMatModal] = useState(false);
  const [showJMRModal, setShowJMRModal] = useState(false);

  const [lookaheadForm, setLookaheadForm] = useState({
    activityCode: 'W46-ACT-112',
    wbsZone: 'Level 13 · Zone A Core',
    description: 'Mivan Shuttering & Fe 550D Column Cage Erection',
    drawingRef: 'DWG-IND-STR-L13-02',
    boqRef: 'BOQ-3.04',
    targetStart: '2026-11-20',
    targetEnd: '2026-11-25',
    plannedQty: 320,
    unit: 'm²',
  });

  const [dprForm, setDprForm] = useState({
    shift: 'Day Shift (08:00-20:00)' as 'Day Shift (08:00-20:00)' | 'Night Pour Shift (20:00-06:00)',
    weather: 'Clear · 31°C · Humidity 64% (IST)',
    masons: 38,
    barBenders: 66,
    carpenters: 48,
    helpers: 54,
    mepTechs: 22,
    activitySummary: '',
    achievedQty: '',
    delayNote: 'None',
  });

  const [eqForm, setEqForm] = useState({
    code: 'EQ-TC-03',
    equipmentName: 'Potain MCT 205 Tower Crane (10T)',
    location: 'Core Sector A',
    operator: 'Ramesh Yadav',
    operatingHrs: 10.5,
    downtimeHrs: 0,
    dieselLiters: 165,
    status: 'Active / Operational' as ExtraEquipmentRow['status'],
    remarks: 'Normal cycle lift operations',
  });

  const [matForm, setMatForm] = useState({
    material: 'Ready-Mix Concrete M50 (IS 456)',
    category: 'Concrete & Aggregates',
    requestedQty: '450 m³',
    receivedQty: '435 m³',
    consumedQty: '428 m³',
    wastagePct: 1.6,
    qaCheck: 'Accepted / Cube Passed' as ExtraMaterialRow['qaCheck'],
  });

  const [jmrForm, setJmrForm] = useState({
    jmrNo: `JMR-IND-${Math.floor(1045 + Math.random() * 50)}`,
    boqCode: 'BOQ-3.02',
    workPackage: 'Level 12 M50 RCC Slab & Core Pour',
    locationZone: 'Level 12 · Zone A & B',
    measuredQty: 420,
    unit: 'm³',
    rate: 8450,
    status: 'Handed Over to QS (RA Bill)' as ExtraJMRRow['status'],
  });

  // Project-filtered datasets (with intelligent India baseline if a secondary project lacks seed entries)
  const projLookahead = useMemo(() => {
    const existing = lookahead.filter((l) => l.projectId === activeProject.id);
    if (existing.length > 0) return existing;
    return [
      {
        id: `${activeProject.id}-LK-1`,
        projectId: activeProject.id,
        activityCode: 'W46-ACT-101',
        wbsZone: 'Core & Tower Zone A',
        description: `${activeProject.siteMetrics.primaryLabel} Execution`,
        drawingRef: `DWG-${activeProject.code}-STR-04 (GFC)`,
        boqRef: 'BOQ-3.01',
        targetStart: '2026-11-18',
        targetEnd: '2026-11-23',
        plannedQty: 380,
        unit: 'm³',
        constraints: {
          drawingIFC: true,
          materialsStock: true,
          manpowerReady: true,
          equipmentCleared: true,
          prevZoneHandover: true,
          hsePermit: true,
        },
      },
      {
        id: `${activeProject.id}-LK-2`,
        projectId: activeProject.id,
        activityCode: 'W46-ACT-102',
        wbsZone: 'MEP Shaft & Utility Riser',
        description: `${activeProject.siteMetrics.secondaryLabel} Coordination`,
        drawingRef: `DWG-${activeProject.code}-MEP-11 (Rev B)`,
        boqRef: 'BOQ-5.04',
        targetStart: '2026-11-21',
        targetEnd: '2026-11-27',
        plannedQty: 145,
        unit: 'RM',
        constraints: {
          drawingIFC: true,
          materialsStock: false,
          manpowerReady: true,
          equipmentCleared: true,
          prevZoneHandover: true,
          hsePermit: true,
        },
        blockerNote: 'Awaiting NABL test clearance for GI fire pipes',
      },
    ];
  }, [lookahead, activeProject]);

  const projDPRs = useMemo(() => {
    const existing = dprs.filter((d) => d.projectId === activeProject.id);
    if (existing.length > 0) return existing;
    return [
      {
        id: `${activeProject.id}-DPR-1`,
        projectId: activeProject.id,
        date: '2026-11-17',
        shift: 'Day Shift (08:00-20:00)' as const,
        weather: 'Clear · 29°C · IST',
        masons: Math.round(activeProject.workforceCount * 0.16),
        barBenders: Math.round(activeProject.workforceCount * 0.28),
        carpenters: Math.round(activeProject.workforceCount * 0.22),
        helpers: Math.round(activeProject.workforceCount * 0.24),
        mepTechs: Math.round(activeProject.workforceCount * 0.1),
        activitySummary: activeProject.activeSiteFocus,
        achievedQty: activeProject.siteMetrics.primaryValue,
        delayNote: 'None · Full shift productivity achieved',
      },
    ];
  }, [dprs, activeProject]);

  const projEquipment = useMemo(() => {
    const base: ExtraEquipmentRow[] = equipmentLogs
      .filter((e) => e.projectId === activeProject.id)
      .map((e, i) => ({
        id: e.id,
        projectId: e.projectId,
        code: `EQ-${String(i + 1).padStart(2, '0')}`,
        equipmentName: e.equipmentName,
        location: activeProject.city,
        operator: e.operator,
        operatingHrs: e.operatingHrs,
        downtimeHrs: e.downtimeHrs,
        dieselLiters: e.dieselLiters,
        status: e.downtimeHrs > 1 ? 'Breakdown / Repair' : 'Active / Operational',
        remarks: e.remarks,
      }));
    const added = extras.equipment.filter((e) => e.projectId === activeProject.id);
    if (base.length + added.length > 0) return [...added, ...base];
    return [
      {
        id: `${activeProject.id}-EQ-1`,
        projectId: activeProject.id,
        code: 'EQ-TC-01',
        equipmentName: activeProject.siteMetrics.tertiaryValue,
        location: `${activeProject.city} Tower Core`,
        operator: 'Mahesh Tiwari',
        operatingHrs: 10.5,
        downtimeHrs: 0.5,
        dieselLiters: 145,
        status: 'Active / Operational',
        remarks: 'Load limiter & wind anemometer verified',
      },
      {
        id: `${activeProject.id}-EQ-2`,
        projectId: activeProject.id,
        code: 'EQ-BP-02',
        equipmentName: 'Schwing Stetter Boom Pump 36m',
        location: 'Podium Ramp Gate 2',
        operator: 'Sukhdev Singh',
        operatingHrs: 8.0,
        downtimeHrs: 0,
        dieselLiters: 190,
        status: 'Active / Operational',
        remarks: 'Continuous RMC discharge',
      },
    ];
  }, [equipmentLogs, extras.equipment, activeProject]);

  const projMaterials = useMemo(() => {
    const base: ExtraMaterialRow[] = wasteRecords
      .filter((w) => w.projectId === activeProject.id)
      .map((w) => {
        const wastePct =
          w.theoreticalQty > 0
            ? Number((((w.actualIssuedQty - w.theoreticalQty) / w.theoreticalQty) * 100).toFixed(2))
            : 0;
        return {
          id: w.id,
          projectId: w.projectId,
          material: w.material,
          category: w.material.toLowerCase().includes('steel') ? 'Steel Rebar (IS 1786)' : 'Concrete & Civil',
          requestedQty: `${w.theoreticalQty} ${w.unit}`,
          receivedQty: `${w.actualIssuedQty} ${w.unit}`,
          consumedQty: `${w.theoreticalQty} ${w.unit}`,
          wastagePct: Math.max(0, wastePct),
          qaCheck: w.qaCubeOrTestStatus.toLowerCase().includes('pass') || w.qaCubeOrTestStatus.toLowerCase().includes('verified')
            ? 'Accepted / Cube Passed'
            : 'Testing Pending',
        };
      });
    const added = extras.materials.filter((m) => m.projectId === activeProject.id);
    if (base.length + added.length > 0) return [...added, ...base];
    return [
      {
        id: `${activeProject.id}-MAT-1`,
        projectId: activeProject.id,
        material: `${std.rmcSupplier} M50 RMC`,
        category: 'Concrete & Aggregates',
        requestedQty: '450 m³',
        receivedQty: '454 m³',
        consumedQty: '450 m³',
        wastagePct: 0.89,
        qaCheck: 'Accepted / Cube Passed',
      },
      {
        id: `${activeProject.id}-MAT-2`,
        projectId: activeProject.id,
        material: `${std.steelBrand} (12–32mm)`,
        category: 'Steel Rebar (IS 1786)',
        requestedQty: '62 MT',
        receivedQty: '63.1 MT',
        consumedQty: '62 MT',
        wastagePct: 1.77,
        qaCheck: 'Accepted / Cube Passed',
      },
    ];
  }, [wasteRecords, extras.materials, activeProject.id, std]);

  const projJMRs = useMemo(() => {
    const base: ExtraJMRRow[] = jmrs
      .filter((j) => j.projectId === activeProject.id)
      .map((j) => ({
        id: j.id,
        projectId: j.projectId,
        jmrNo: j.jmrNo,
        boqCode: 'BOQ-3.02',
        workPackage: j.workPackage,
        locationZone: j.locationZone,
        measuredQty: j.measuredQty,
        unit: j.unit,
        rate: j.rate,
        date: j.date,
        status: j.status === 'Ready for QS RA Bill' ? 'Handed Over to QS (RA Bill)' : 'Pending QA/QC Signature',
      }));
    const added = extras.jmrs.filter((j) => j.projectId === activeProject.id);
    if (base.length + added.length > 0) return [...added, ...base];
    return [
      {
        id: `${activeProject.id}-JMR-1`,
        projectId: activeProject.id,
        jmrNo: `JMR-${activeProject.code}-1042`,
        boqCode: 'BOQ-3.02',
        workPackage: activeProject.siteMetrics.primaryLabel,
        locationZone: `${activeProject.city} Site Tower`,
        measuredQty: 420,
        unit: 'm³',
        rate: 8450,
        date: '2026-11-16',
        status: 'Handed Over to QS (RA Bill)',
      },
    ];
  }, [jmrs, extras.jmrs, activeProject]);

  // Readiness calculations
  const readinessStats = useMemo(() => {
    let readyCount = 0;
    let blockedCount = 0;
    projLookahead.forEach((item) => {
      const checks = Object.values(item.constraints).filter(Boolean).length;
      if (checks === 6) readyCount++;
      else blockedCount++;
    });
    return { readyCount, blockedCount };
  }, [projLookahead]);

  const totalDowntime = projEquipment.reduce((s, e) => s + e.downtimeHrs, 0);
  const totalJMRValue = projJMRs.reduce((s, j) => s + j.measuredQty * j.rate, 0);
  const openRFIsAndNCRs =
    rfis.filter((r) => r.projectId === activeProject.id && r.status !== 'Closed').length +
    ncrs.filter((n) => n.projectId === activeProject.id && n.status !== 'Rectified & Closed').length;

  const activeConfig = extras.configsByProject[activeProject.id] || {
    shiftPattern: 'Mon–Sat (6 Days) · Day 08:00–20:00 / Night Pour 20:00–06:00 IST',
    supervisorLead: 'Eng. Anil Deshpande (Sr. Construction Manager)',
    peakLabour: activeProject.workforceCount,
    buaSqFt: activeProject.buaSqFt,
  };

  // Charts
  const sCurveRef = useRef<HTMLCanvasElement>(null);
  const readinessPieRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (activeTab !== 'dashboard') return;
    const isDark = theme === 'dark';
    const textCol = isDark ? '#9BB1A7' : '#718078';
    const gridCol = isDark ? '#1C3D34' : '#E8DFD2';

    let sChart: Chart | null = null;
    let pChart: Chart | null = null;

    if (sCurveRef.current) {
      const labels = activeProject.sCurveMonthly.map((m) => m.month);
      sChart = new Chart(sCurveRef.current, {
        type: 'line',
        data: {
          labels,
          datasets: [
            {
              label: 'Planned Cumulative %',
              data: activeProject.sCurveMonthly.map((m) => m.plannedPct),
              borderColor: '#B99A65',
              backgroundColor: 'rgba(130, 107, 82, 0.12)',
              borderDash: [5, 5],
              tension: 0.35,
              fill: true,
            },
            {
              label: 'Actual Physical %',
              data: activeProject.sCurveMonthly.map((m) => m.earnedPct),
              borderColor: '#27865A',
              backgroundColor: 'rgba(67, 133, 107, 0.16)',
              tension: 0.35,
              fill: true,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { labels: { color: textCol, font: { size: 11 } } } },
          scales: {
            x: { ticks: { color: textCol, font: { size: 10 } }, grid: { display: false } },
            y: {
              min: 0,
              max: 100,
              ticks: { color: textCol, font: { size: 10 }, callback: (v) => `${v}%` },
              grid: { color: gridCol },
            },
          },
        },
      });
    }

    if (readinessPieRef.current) {
      pChart = new Chart(readinessPieRef.current, {
        type: 'doughnut',
        data: {
          labels: ['Ready (6/6 Gates Clear)', 'Blocked (Missing IFC / Material / Permit)'],
          datasets: [
            {
              data: [Math.max(1, readinessStats.readyCount), readinessStats.blockedCount],
              backgroundColor: ['#27865A', '#D69A28'],
              borderWidth: 0,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '64%',
          plugins: { legend: { position: 'bottom', labels: { color: textCol, font: { size: 11 } } } },
        },
      });
    }

    return () => {
      sChart?.destroy();
      pChart?.destroy();
    };
  }, [activeTab, activeProject, readinessStats, theme]);

  const TABS: Array<{ id: SiteOpsTab; label: string; icon: React.ReactNode }> = [
    { id: 'dashboard', label: '1. Site Dashboard', icon: <BarChart3 className="w-3.5 h-3.5" /> },
    { id: 'setup', label: '2. Indian Project Settings', icon: <Sliders className="w-3.5 h-3.5" /> },
    { id: 'lookahead', label: '3. 3-Week Look-Ahead', icon: <CalendarDays className="w-3.5 h-3.5" /> },
    { id: 'readiness', label: '4. 6/6 Readiness Gate', icon: <ClipboardCheck className="w-3.5 h-3.5" /> },
    { id: 'dpr', label: '5. DPR & Labour Log', icon: <HardHat className="w-3.5 h-3.5" /> },
    { id: 'equipment', label: '6. Equipment & Diesel', icon: <Truck className="w-3.5 h-3.5" /> },
    { id: 'materials', label: '7. Materials & Wastage', icon: <Boxes className="w-3.5 h-3.5" /> },
    { id: 'measurements', label: '8. JMR & RA Billing', icon: <Ruler className="w-3.5 h-3.5" /> },
    { id: 'crossdept', label: '9. Cross-Dept Sync', icon: <GitBranch className="w-3.5 h-3.5" /> },
    { id: 'folders', label: '10. Virtual Directory', icon: <FolderTree className="w-3.5 h-3.5" /> },
  ];

  const cardCls = 'bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl';
  const inputCls =
    'w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs text-[#26352F] dark:text-[#F0ECE3] outline-none focus:border-[#27865A]';

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          <img
            key={`site-hdr-${activeProject.id}`}
            src={activeProject.siteImage || activeProject.image}
            alt={`${activeProject.name} Site`}
            referrerPolicy="no-referrer"
            className="w-12 h-12 rounded-xl object-cover border border-[#E8DFD2] dark:border-[#1C3D34] shrink-0"
          />
          <div className="min-w-0">
            <h1 className="font-display text-xl font-bold text-[#26352F] dark:text-[#F0ECE3]">
              Site Operations — {activeProject.name}
            </h1>
            <p className="text-xs text-[#718078] dark:text-[#9BB1A7] truncate">
              {activeProject.location} · IST (+05:30) · INR (₹) · {std.municipalShort} &amp; BOCW Compliant
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ImportButton
            entityOptions={[
              'site_dprs',
              'workforce_labour',
              'subcontractors',
              'site_expenses',
              'material_consumption',
              'equipment_maintenance',
            ]}
            label="Import Site Data"
            moduleTitle="Site Management"
            rbacModuleKey="site_operations"
            variant="compact"
          />
          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-white dark:bg-[#0D2620] text-xs font-semibold hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F]"
          >
            <Printer className="w-3.5 h-3.5 text-[#B99A65]" />
            <span>Print Site Report</span>
          </button>
          <button
            onClick={() => setShowDPRModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold hover:bg-[#0E3A32]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Log Shift DPR</span>
          </button>
        </div>
      </div>

      {/* Toast Notification */}
      {toastMsg && (
        <div className="px-4 py-2.5 rounded-lg bg-[#062B23] text-[#F0ECE3] text-xs font-medium flex items-center justify-between border border-[#27865A]">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#27865A]" />
            {toastMsg}
          </span>
          <button onClick={() => setToastMsg(null)}><X className="w-3.5 h-3.5" /></button>
        </div>
      )}

      {/* Sub-Module Navigation Bar */}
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

      {/* 1. SITE DASHBOARD */}
      {activeTab === 'dashboard' && (
        <div className="space-y-5">
          {readinessStats.blockedCount > 0 && (
            <div className="p-4 rounded-xl bg-[#D69A28]/10 border-l-4 border-[#D69A28] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <AlertTriangle className="w-5 h-5 text-[#D69A28] shrink-0" />
                <div>
                  <div className="text-xs font-bold text-[#26352F] dark:text-[#F0ECE3]">
                    Attention: {readinessStats.blockedCount} Site Readiness Blocker(s) Detected
                  </div>
                  <div className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                    Activities blocked due to missing GFC drawings, NABL stock result, or safety PTW pending.
                  </div>
                </div>
              </div>
              <button
                onClick={() => setActiveTab('readiness')}
                className="px-3 py-1.5 rounded-lg bg-[#D69A28] text-white text-xs font-semibold"
              >
                Resolve Blockers
              </button>
            </div>
          )}

          {/* 6 KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
            <div className={`${cardCls} p-4`}>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">
                Physical Progress
              </div>
              <div className="font-mono text-2xl font-bold text-[#062B23] dark:text-[#F0ECE3] mt-1 tabular-nums">
                {activeProject.progress}%
              </div>
              <div className="text-[11px] text-[#27865A] mt-0.5">{activeProject.status}</div>
            </div>

            <div className={`${cardCls} p-4`}>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">
                Blocked Activities
              </div>
              <div className="font-mono text-2xl font-bold text-[#DC5555] mt-1 tabular-nums">
                {readinessStats.blockedCount}
              </div>
              <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-0.5">6/6 Readiness Gate</div>
            </div>

            <div className={`${cardCls} p-4`}>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">
                Active Site Workforce
              </div>
              <div className="font-mono text-2xl font-bold text-[#27865A] mt-1 tabular-nums">
                {formatNumberIN(activeProject.workforceCount)}
              </div>
              <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-0.5">
                {activeProject.cranesCount} Tower Cranes
              </div>
            </div>

            <div className={`${cardCls} p-4`}>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">
                Plant Downtime
              </div>
              <div className="font-mono text-2xl font-bold text-[#D69A28] mt-1 tabular-nums">
                {totalDowntime.toFixed(1)} Hrs
              </div>
              <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-0.5">
                {projEquipment.length} Assets Logged
              </div>
            </div>

            <div className={`${cardCls} p-4`}>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">
                Open RFIs &amp; NCRs
              </div>
              <div className="font-mono text-2xl font-bold text-[#B99A65] mt-1 tabular-nums">
                {openRFIsAndNCRs}
              </div>
              <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-0.5">Consultant / QA Due</div>
            </div>

            <div className={`${cardCls} p-4`}>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">
                Verified JMR Billing
              </div>
              <div className="font-mono text-2xl font-bold text-[#27865A] mt-1 tabular-nums">
                {formatCrores(totalJMRValue)}
              </div>
              <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-0.5">Ready for RA Bill</div>
            </div>
          </div>

          {/* 2 Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className={`lg:col-span-2 ${cardCls} p-5`}>
              <div className="flex justify-between items-center mb-3">
                <h3 className="font-display text-sm font-bold">
                  Weekly Cumulative Physical Progress (Planned vs Actual S-Curve)
                </h3>
                <span className="font-mono text-[11px] text-[#B99A65]">{activeProject.code}</span>
              </div>
              <div className="h-64">
                <canvas ref={sCurveRef} />
              </div>
            </div>

            <div className={`${cardCls} p-5`}>
              <div className="flex justify-between items-center mb-3">
                <h3 className="font-display text-sm font-bold">Look-Ahead Readiness Breakdown</h3>
                <span className="font-mono text-[11px] text-[#27865A]">6/6 Gates</span>
              </div>
              <div className="h-64">
                <canvas ref={readinessPieRef} />
              </div>
            </div>
          </div>

          {/* 7-Step End-to-End Execution Cycle */}
          <div className={`${cardCls} p-5 space-y-3`}>
            <div className="flex flex-wrap justify-between items-center gap-2 border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-2.5">
              <h3 className="font-display text-sm font-bold">
                End-to-End Site Execution Cycle Tracker (IS 456 / IS 1200)
              </h3>
              <span className="font-mono text-xs text-[#27865A] font-semibold">
                Active Focus: {activeProject.siteMetrics.primaryLabel}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 text-center text-xs">
              {[
                { step: '1. Approved GFC', ref: `DWG-${activeProject.code}-STR`, tag: 'GFC ISSUED', ok: true },
                { step: '2. 3-Wk Look-Ahead', ref: projLookahead[0]?.activityCode || 'W46-ACT-101', tag: 'SCHEDULED', ok: true },
                { step: '3. 6/6 Readiness', ref: `${readinessStats.readyCount} Ready Gates`, tag: readinessStats.blockedCount === 0 ? '6/6 CLEAR' : 'MONITOR', ok: readinessStats.blockedCount === 0 },
                { step: '4. Daily DPR', ref: `${projDPRs[0]?.date || '2026-11-18'}`, tag: 'LOGGED', ok: true },
                { step: '5. WIR Inspection', ref: `${activeProject.consultant.split(' ')[0]} Sign-off`, tag: 'VERIFIED', ok: true },
                { step: '6. JMR Measured', ref: activeProject.siteMetrics.primaryValue, tag: 'ACCEPTED', ok: true },
                { step: '7. RA Bill Handover', ref: `${formatCrores(totalJMRValue)}`, tag: 'QS BILLED', ok: true },
              ].map((s) => (
                <div
                  key={s.step}
                  className={`p-3 rounded-lg border ${
                    s.ok
                      ? 'bg-[#27865A]/10 border-[#27865A]/30'
                      : 'bg-[#D69A28]/10 border-[#D69A28]/30'
                  }`}
                >
                  <div className="text-[11px] font-bold text-[#26352F] dark:text-[#F0ECE3]">{s.step}</div>
                  <div className="font-mono text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-1 truncate">{s.ref}</div>
                  <div className={`text-[10px] font-bold mt-1.5 ${s.ok ? 'text-[#27865A]' : 'text-[#D69A28]'}`}>
                    {s.tag}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 2. INDIAN PROJECT SETTINGS */}
      {activeTab === 'setup' && (
        <div className={`${cardCls} p-5 space-y-5`}>
          <div className="flex flex-wrap justify-between items-center gap-3 border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-3">
            <div>
              <h2 className="font-display text-base font-bold">
                Indian Site Configuration &amp; Master Standards Register
              </h2>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                IST (+05:30), INR (₹), BIS/IS Specifications, BOCW Act 1996 Welfare &amp; 3-Tier Approval Hierarchy.
              </p>
            </div>
            <button
              onClick={() => showToast(`Saved Indian site configuration for ${activeProject.name}`)}
              className="px-3.5 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold"
            >
              Save Configuration
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">Project Name</label>
              <input readOnly value={activeProject.name} className={inputCls} />
            </div>
            <div>
              <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">Project Code &amp; City</label>
              <input readOnly value={`${activeProject.code} · ${activeProject.city}`} className={`${inputCls} font-mono`} />
            </div>
            <div>
              <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">Municipal Authority</label>
              <input readOnly value={std.municipalBody} className={inputCls} />
            </div>
            <div>
              <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">Currency &amp; Measurement</label>
              <input readOnly value="INR (₹ Crores / Lakhs) | Metric & Sq.Ft (IS 1200)" className={`${inputCls} font-semibold text-[#27865A]`} />
            </div>
            <div>
              <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">Timezone</label>
              <input readOnly value="Asia/Kolkata (IST +05:30)" className={inputCls} />
            </div>
            <div>
              <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">Shift Schedule</label>
              <select
                value={activeConfig.shiftPattern}
                onChange={(e) =>
                  setExtras((prev) => ({
                    ...prev,
                    configsByProject: {
                      ...prev.configsByProject,
                      [activeProject.id]: { ...activeConfig, shiftPattern: e.target.value },
                    },
                  }))
                }
                className={inputCls}
              >
                <option>Mon–Sat (6 Days) · Day 08:00–20:00 / Night Pour 20:00–06:00 IST</option>
                <option>Mon–Sat (6 Days) · Single Day Shift (08:00–18:00 IST)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                BOCW Heat &amp; Monsoon Protocol
              </label>
              <input readOnly value={std.weatherAdvisory} className={`${inputCls} text-[#D69A28] font-semibold`} />
            </div>
            <div>
              <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">Built-Up Area (Sq.Ft / Sq.m)</label>
              <input
                type="number"
                value={activeConfig.buaSqFt}
                onChange={(e) =>
                  setExtras((prev) => ({
                    ...prev,
                    configsByProject: {
                      ...prev.configsByProject,
                      [activeProject.id]: { ...activeConfig, buaSqFt: Number(e.target.value) },
                    },
                  }))
                }
                className={`${inputCls} font-mono font-bold`}
              />
            </div>
            <div>
              <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">Peak Workforce Scale</label>
              <input
                type="number"
                value={activeConfig.peakLabour}
                onChange={(e) =>
                  setExtras((prev) => ({
                    ...prev,
                    configsByProject: {
                      ...prev.configsByProject,
                      [activeProject.id]: { ...activeConfig, peakLabour: Number(e.target.value) },
                    },
                  }))
                }
                className={`${inputCls} font-mono font-bold`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-[#E8DFD2] dark:border-[#1C3D34]">
            <div className="p-4 rounded-xl bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
              <h4 className="font-display text-xs font-bold mb-2">WBS Site Hierarchy Structure</h4>
              <div className="font-mono text-[11px] space-y-1 text-[#26352F] dark:text-[#F0ECE3]">
                <div>Company: SAM&apos;S Infrastructure India Pvt Ltd</div>
                <div className="pl-3">└── Project: {activeProject.name} ({activeProject.code})</div>
                <div className="pl-6">└── Config: {activeProject.configuration}</div>
                <div className="pl-9">└── Consultant: {activeProject.consultant}</div>
                <div className="pl-9">└── Statutory: {std.permitNumber}</div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] space-y-2">
              <h4 className="font-display text-xs font-bold">3-Tier Indian Site Approval Matrix</h4>
              {[
                { lvl: 'Level 1: Site Engineer', desc: 'DPR Logging, 6/6 Check & WIR Raising', role: 'INITIATOR', col: 'text-[#B99A65]' },
                { lvl: 'Level 2: Construction Manager', desc: 'Readiness Gate Release & JMR Sign-off', role: 'REVIEWER', col: 'text-[#D69A28]' },
                { lvl: 'Level 3: Project Director (Rajesh Sharma)', desc: 'RA Bill / Subcontract IPC Certification', role: 'APPROVER', col: 'text-[#27865A]' },
              ].map((m) => (
                <div key={m.lvl} className="p-2 rounded-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] flex justify-between items-center text-xs">
                  <div>
                    <div className="font-semibold">{m.lvl}</div>
                    <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">{m.desc}</div>
                  </div>
                  <span className={`font-mono text-[10px] font-bold ${m.col}`}>{m.role}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 3. 3-WEEK LOOK-AHEAD */}
      {activeTab === 'lookahead' && (
        <div className={`${cardCls} overflow-hidden`}>
          <div className="px-5 py-3.5 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold">3-Week Rolling Look-Ahead Construction Plan</h3>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                Map site activities to WBS zones, BOQ items (IS 1200), target dates, and GFC drawing references.
              </p>
            </div>
            <button
              onClick={() => setShowLookaheadModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Look-Ahead Activity</span>
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] text-[#718078]">
                  <th className="py-2.5 px-4">Activity Code</th>
                  <th className="py-2.5 px-4">WBS Zone</th>
                  <th className="py-2.5 px-4">Description</th>
                  <th className="py-2.5 px-4">GFC Drawing Ref</th>
                  <th className="py-2.5 px-4">BOQ Ref</th>
                  <th className="py-2.5 px-4">Target Window</th>
                  <th className="py-2.5 px-4 text-right">Planned Qty</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                {projLookahead.map((l) => (
                  <tr key={l.id}>
                    <td className="py-3 px-4 font-mono font-semibold text-[#B99A65]">{l.activityCode}</td>
                    <td className="py-3 px-4">{l.wbsZone}</td>
                    <td className="py-3 px-4 font-medium">{l.description}</td>
                    <td className="py-3 px-4 font-mono text-[#27865A]">{l.drawingRef}</td>
                    <td className="py-3 px-4 font-mono">{l.boqRef}</td>
                    <td className="py-3 px-4 font-mono text-[#718078]">{l.targetStart} → {l.targetEnd}</td>
                    <td className="py-3 px-4 text-right font-mono font-bold tabular-nums">{l.plannedQty} {l.unit}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. 6/6 READINESS GATE & CONSTRAINTS */}
      {activeTab === 'readiness' && (
        <div className={`${cardCls} overflow-hidden`}>
          <div className="px-5 py-3.5 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold">Activity Readiness Check Register (6-Point Gate)</h3>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                Click any gate to toggle: GFC Drawing · Material Stock · Workforce Ready · Equipment · Prev Zone Handover · HSE PTW
              </p>
            </div>
            <span className="font-mono text-xs font-semibold text-[#27865A]">
              {readinessStats.readyCount} Ready / {readinessStats.blockedCount} Blocked
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] text-[#718078]">
                  <th className="py-2.5 px-4">Activity</th>
                  <th className="py-2.5 px-4">6-Point Gates (Click to Toggle)</th>
                  <th className="py-2.5 px-4">Gate Score</th>
                  <th className="py-2.5 px-4">Primary Blocker Category</th>
                  <th className="py-2.5 px-4">Constraint Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                {projLookahead.map((l) => {
                  const keys: Array<{ k: keyof typeof l.constraints; lbl: string }> = [
                    { k: 'drawingIFC', lbl: 'GFC Dwg' },
                    { k: 'materialsStock', lbl: 'Stock' },
                    { k: 'manpowerReady', lbl: 'Workforce' },
                    { k: 'equipmentCleared', lbl: 'Plant' },
                    { k: 'prevZoneHandover', lbl: 'Handover' },
                    { k: 'hsePermit', lbl: 'HSE PTW' },
                  ];
                  const passed = keys.filter((g) => l.constraints[g.k]).length;
                  const blockerMeta = extras.blockersByActivity[l.id] || {
                    category: passed === 6 ? 'None' : 'Material / GFC Pending',
                    note: l.blockerNote || 'All 6 gates verified for execution.',
                  };
                  return (
                    <tr key={l.id}>
                      <td className="py-3 px-4">
                        <div className="font-mono font-semibold text-[#B99A65]">{l.activityCode}</div>
                        <div className="font-medium mt-0.5">{l.description}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1.5">
                          {keys.map((g) => {
                            const ok = l.constraints[g.k];
                            return (
                              <button
                                key={g.k}
                                onClick={() => toggleLookaheadConstraint(l.id, g.k)}
                                className={`px-2 py-1 rounded text-[11px] font-semibold border transition-colors ${
                                  ok
                                    ? 'bg-[#27865A]/15 border-[#27865A]/40 text-[#27865A]'
                                    : 'bg-[#DC5555]/15 border-[#DC5555]/40 text-[#DC5555]'
                                }`}
                              >
                                {ok ? '✓' : '✕'} {g.lbl}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono font-bold">
                        <span className={passed === 6 ? 'text-[#27865A]' : 'text-[#D69A28]'}>
                          {passed}/6 {passed === 6 ? 'READY' : 'BLOCKED'}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={blockerMeta.category}
                          onChange={(e) =>
                            setExtras((prev) => ({
                              ...prev,
                              blockersByActivity: {
                                ...prev.blockersByActivity,
                                [l.id]: { ...blockerMeta, category: e.target.value },
                              },
                            }))
                          }
                          className="px-2 py-1 rounded bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                        >
                          <option>None</option>
                          <option>Missing GFC Drawings</option>
                          <option>Material Shortages / Lab Hold</option>
                          <option>Pending Consultant WIR</option>
                          <option>Safety PTW Pending</option>
                          <option>Access / Crane Allocation</option>
                        </select>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#718078] dark:text-[#9BB1A7]">
                        {blockerMeta.note}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. DPR & LABOUR LOG */}
      {activeTab === 'dpr' && (
        <div className={`${cardCls} overflow-hidden`}>
          <div className="px-5 py-3.5 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold">Daily Progress Reports (DPR) &amp; Trade Manpower</h3>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                Shift output, trade deployment (Masons, Bar-Benders, Carpenters, Helpers, MEP), and bottlenecks.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() =>
                  exportToExcel(
                    `DPR_${activeProject.code}.xlsx`,
                    ['Date', 'Shift', 'Weather', 'Total Workforce', 'Masons', 'Bar-Benders', 'Carpenters', 'Helpers', 'MEP', 'Summary', 'Achieved', 'Delays'],
                    projDPRs.map((d) => [
                      d.date,
                      d.shift,
                      d.weather,
                      d.masons + d.barBenders + d.carpenters + d.helpers + d.mepTechs,
                      d.masons,
                      d.barBenders,
                      d.carpenters,
                      d.helpers,
                      d.mepTechs,
                      d.activitySummary,
                      d.achievedQty,
                      d.delayNote,
                    ]),
                    'DPR_Log'
                  )
                }
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F]"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Excel</span>
              </button>
              <button
                onClick={() => setShowDPRModal(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Log Shift DPR</span>
              </button>
            </div>
          </div>
          <div className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
            {projDPRs.map((d) => {
              const totalWorkforce = d.masons + d.barBenders + d.carpenters + d.helpers + d.mepTechs;
              return (
                <div key={d.id} className="p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-mono text-xs font-semibold text-[#B99A65]">
                      {d.date} · {d.shift}
                    </div>
                    <div className="text-xs text-[#718078] dark:text-[#9BB1A7]">{d.weather}</div>
                  </div>
                  <p className="text-sm font-medium">{d.activitySummary}</p>
                  <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-[#718078] dark:text-[#9BB1A7] tabular-nums">
                    <span className="text-[#27865A] font-semibold">Total Workforce: {totalWorkforce}</span>
                    <span>Masons: {d.masons}</span>
                    <span>Bar-Benders: {d.barBenders}</span>
                    <span>Carpenters: {d.carpenters}</span>
                    <span>Helpers: {d.helpers}</span>
                    <span>MEP: {d.mepTechs}</span>
                  </div>
                  <div className="text-xs">
                    <span className="font-semibold text-[#27865A]">Achieved:</span> {d.achievedQty} ·{' '}
                    <span className="text-[#B99A65]">Delays: {d.delayNote}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 6. EQUIPMENT & DIESEL */}
      {activeTab === 'equipment' && (
        <div className={`${cardCls} overflow-hidden`}>
          <div className="px-5 py-3.5 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold">Daily Plant, Tower Cranes &amp; Diesel Fuel Log</h3>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                Operating hours, breakdown downtime, diesel liters, and live operational status.
              </p>
            </div>
            <button
              onClick={() => setShowEqModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Register Machinery Log</span>
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] text-[#718078]">
                  <th className="py-2.5 px-4">Code &amp; Equipment</th>
                  <th className="py-2.5 px-4">Location</th>
                  <th className="py-2.5 px-4">Operator</th>
                  <th className="py-2.5 px-4 text-right">Run Hrs</th>
                  <th className="py-2.5 px-4 text-right">Downtime</th>
                  <th className="py-2.5 px-4 text-right">Diesel (L)</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-center">Del</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                {projEquipment.map((e) => (
                  <tr key={e.id}>
                    <td className="py-3 px-4">
                      <div className="font-semibold">{e.equipmentName}</div>
                      <div className="font-mono text-[11px] text-[#B99A65]">{e.code}</div>
                    </td>
                    <td className="py-3 px-4">{e.location}</td>
                    <td className="py-3 px-4">{e.operator}</td>
                    <td className="py-3 px-4 text-right font-mono text-[#27865A] font-semibold tabular-nums">{e.operatingHrs} h</td>
                    <td className="py-3 px-4 text-right font-mono text-[#D69A28] tabular-nums">{e.downtimeHrs} h</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{e.dieselLiters} L</td>
                    <td className="py-3 px-4">
                      <span
                        className={`font-semibold ${
                          e.status.includes('Active')
                            ? 'text-[#27865A]'
                            : e.status.includes('Breakdown')
                            ? 'text-[#DC5555]'
                            : 'text-[#D69A28]'
                        }`}
                      >
                        {e.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      {extras.equipment.some((x) => x.id === e.id) && (
                        <button
                          onClick={() =>
                            setExtras((prev) => ({
                              ...prev,
                              equipment: prev.equipment.filter((x) => x.id !== e.id),
                            }))
                          }
                          className="text-[#DC5555] hover:opacity-80"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 7. MATERIALS & WASTAGE */}
      {activeTab === 'materials' && (
        <div className={`${cardCls} overflow-hidden`}>
          <div className="px-5 py-3.5 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold">Site Material Requisitions &amp; Wastage Reconciliation</h3>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                RMC concrete, Fe 550D rebar, AAC blocks, wastage tolerance (&lt;2.5% standard norm), and NABL QA batch clearance.
              </p>
            </div>
            <button
              onClick={() => setShowMatModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Material Requisition</span>
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] text-[#718078]">
                  <th className="py-2.5 px-4">Material Description</th>
                  <th className="py-2.5 px-4">Category</th>
                  <th className="py-2.5 px-4">Requested</th>
                  <th className="py-2.5 px-4">Received</th>
                  <th className="py-2.5 px-4">Consumed</th>
                  <th className="py-2.5 px-4 text-right">Wastage %</th>
                  <th className="py-2.5 px-4">QA/QC Batch Check</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                {projMaterials.map((m) => (
                  <tr key={m.id}>
                    <td className="py-3 px-4 font-semibold">{m.material}</td>
                    <td className="py-3 px-4 text-[#718078] dark:text-[#9BB1A7]">{m.category}</td>
                    <td className="py-3 px-4 font-mono">{m.requestedQty}</td>
                    <td className="py-3 px-4 font-mono text-[#27865A] font-semibold">{m.receivedQty}</td>
                    <td className="py-3 px-4 font-mono">{m.consumedQty}</td>
                    <td className="py-3 px-4 text-right font-mono font-bold tabular-nums">
                      <span className={m.wastagePct > 2.5 ? 'text-[#DC5555]' : 'text-[#27865A]'}>
                        {m.wastagePct.toFixed(2)}%
                      </span>
                    </td>
                    <td className="py-3 px-4 font-semibold text-[#27865A]">{m.qaCheck}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 8. JMR & RA BILLING HANDOVER */}
      {activeTab === 'measurements' && (
        <div className={`${cardCls} overflow-hidden`}>
          <div className="px-5 py-3.5 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold">
                Joint Measurement Records (JMR — IS 1200) &amp; RA Bill Handover
              </h3>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                Verified site quantities in INR (₹) certified by QA/QC and handed over to QS for monthly RA Billing.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() =>
                  exportToExcel(
                    `JMR_Sheet_${activeProject.code}.xlsx`,
                    ['JMR Ref', 'BOQ Code', 'Work Package', 'Location', 'Qty', 'Unit', 'Rate INR', 'Total INR', 'Status'],
                    projJMRs.map((j) => [
                      j.jmrNo,
                      j.boqCode,
                      j.workPackage,
                      j.locationZone,
                      j.measuredQty,
                      j.unit,
                      j.rate,
                      j.measuredQty * j.rate,
                      j.status,
                    ]),
                    'JMR_Sheet'
                  )
                }
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F]"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export JMR Excel</span>
              </button>
              <button
                onClick={() => setShowJMRModal(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add JMR Record</span>
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] text-[#718078]">
                  <th className="py-2.5 px-4">JMR Ref</th>
                  <th className="py-2.5 px-4">BOQ Code</th>
                  <th className="py-2.5 px-4">Work Description</th>
                  <th className="py-2.5 px-4">Location / Zone</th>
                  <th className="py-2.5 px-4 text-right">Accepted Qty</th>
                  <th className="py-2.5 px-4 text-right">Rate (₹)</th>
                  <th className="py-2.5 px-4 text-right">Total Value (₹)</th>
                  <th className="py-2.5 px-4">QS Handover Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                {projJMRs.map((j) => (
                  <tr key={j.id}>
                    <td className="py-3 px-4 font-mono font-semibold text-[#B99A65]">{j.jmrNo}</td>
                    <td className="py-3 px-4 font-mono">{j.boqCode}</td>
                    <td className="py-3 px-4 font-medium">{j.workPackage}</td>
                    <td className="py-3 px-4 text-[#718078] dark:text-[#9BB1A7]">{j.locationZone}</td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">{j.measuredQty} {j.unit}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{formatINR(j.rate)}</td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-[#27865A] tabular-nums">
                      {formatINR(j.measuredQty * j.rate)}
                    </td>
                    <td className="py-3 px-4 font-semibold text-[#27865A]">{j.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 9. CROSS-DEPT TRIGGERS */}
      {activeTab === 'crossdept' && (
        <div className={`${cardCls} p-5 space-y-4`}>
          <div className="flex flex-wrap justify-between items-center gap-2 border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-3">
            <div>
              <h3 className="font-display text-base font-bold">Cross-Departmental Operational Triggers</h3>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                Live touchpoints linking Site Execution with Engineering, QA/QC, HSE, and QS / Commercial RA Billing.
              </p>
            </div>
            <button
              onClick={() =>
                showToast(`Synced Site Ops triggers across Engineering, QA/QC, HSE & QS Billing for ${activeProject.code}`)
              }
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold"
            >
              <Zap className="w-3.5 h-3.5 text-[#D69A28]" />
              <span>Sync Cross-Dept Status</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] space-y-2">
              <div className="font-bold text-[#26352F] dark:text-[#F0ECE3]">1. Site Operations ↔ Engineering &amp; Technical</div>
              <div className="p-3 rounded-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] flex justify-between items-center">
                <div>
                  <div className="font-semibold">GFC Revision Released: DWG-{activeProject.code}-STR-L12 (Rev B)</div>
                  <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                    Consultant ({activeProject.consultant}) structural bar spacing verified
                  </div>
                </div>
                <span className="font-mono text-[11px] font-bold text-[#27865A]">SYNCED</span>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] space-y-2">
              <div className="font-bold text-[#26352F] dark:text-[#F0ECE3]">2. Site Operations ↔ QA/QC Inspection</div>
              <div className="p-3 rounded-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] flex justify-between items-center">
                <div>
                  <div className="font-semibold">Pre-Pour WIR Cleared ({std.nablLab})</div>
                  <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                    IS 456 Slump &amp; IS 516 28-Day Cube sampling scheduled
                  </div>
                </div>
                <span className="font-mono text-[11px] font-bold text-[#27865A]">VERIFIED</span>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] space-y-2">
              <div className="font-bold text-[#26352F] dark:text-[#F0ECE3]">3. Site Operations ↔ HSE Safety Controls</div>
              <div className="p-3 rounded-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] flex justify-between items-center">
                <div>
                  <div className="font-semibold">
                    {ptws.filter((p) => p.projectId === activeProject.id && p.status === 'Active').length} Active Work Permits (BOCW / Fire)
                  </div>
                  <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                    {std.fireAuthority} · Height &amp; Hot Work PTWs active
                  </div>
                </div>
                <span className="font-mono text-[11px] font-bold text-[#D69A28]">ACTIVE</span>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] space-y-2">
              <div className="font-bold text-[#26352F] dark:text-[#F0ECE3]">4. Site Operations ↔ QS &amp; RA Billing</div>
              <div className="p-3 rounded-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] flex justify-between items-center">
                <div>
                  <div className="font-semibold">
                    JMR Handover: {projJMRs[0]?.jmrNo || 'JMR-IND-1042'} ({formatCrores(totalJMRValue)})
                  </div>
                  <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                    Transferred to QS Measurement Book (IS 1200) for GST RA Bill
                  </div>
                </div>
                <span className="font-mono text-[11px] font-bold text-[#27865A]">BILLED</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 10. VIRTUAL SITE DIRECTORY */}
      {activeTab === 'folders' && (
        <div className={`${cardCls} p-5 space-y-4`}>
          <div className="flex flex-wrap justify-between items-center gap-2 border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-3">
            <div>
              <h3 className="font-display text-base font-bold">Virtual Site Operations Document Directory</h3>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                Standard lifecycle for {activeProject.name}: Draft → Submitted → Under Review → Approved → Closed.
              </p>
            </div>
            <button
              onClick={() => window.print()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Directory Summary</span>
            </button>
          </div>

          <div className="p-4 rounded-xl bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono text-xs space-y-3">
            <div className="flex items-center gap-2 font-bold text-sm text-[#062B23] dark:text-[#F0ECE3]">
              <FolderOpen className="w-4 h-4 text-[#D69A28]" />
              <span>/{activeProject.code}_Site_Operations_{activeProject.city.replace(/\s+/g, '_')}</span>
            </div>
            <div className="pl-5 border-l-2 border-[#E8DFD2] dark:border-[#1C3D34] space-y-3">
              {[
                {
                  folder: '01_Lookahead_Plans_and_WBS',
                  files: [
                    `3_Week_Rolling_Lookahead_${activeProject.code}.pdf [APPROVED]`,
                    'Baseline_MSP_Primavera_Schedule_Rev3.xer [APPROVED]',
                  ],
                },
                {
                  folder: '02_Readiness_6_Point_Gates',
                  files: [
                    'Activity_Readiness_Gate_Register.csv [ACTIVE]',
                    `Blocker_Resolution_Log_${activeProject.city}.pdf [TRACKED]`,
                  ],
                },
                {
                  folder: '03_Daily_Progress_Reports_DPR',
                  files: [
                    `Shift_DPR_Manpower_${projDPRs[0]?.date || '2026-11-18'}.pdf [APPROVED]`,
                    'BOCW_Trade_Attendance_Summary.csv [VERIFIED]',
                  ],
                },
                {
                  folder: '04_Plant_Cranes_and_Diesel_Logs',
                  files: [
                    'Tower_Crane_Load_Test_Cert_Form11.pdf [VALID]',
                    'HSD_Diesel_Consumption_Reconciliation.csv [APPROVED]',
                  ],
                },
                {
                  folder: '05_JMR_IS1200_and_RA_Bill_Handover',
                  files: [
                    `${projJMRs[0]?.jmrNo || 'JMR-IND-1042'}_Signed.pdf [APPROVED]`,
                    'QS_RA_Billing_Handover_GST_Summary.csv [SUBMITTED]',
                  ],
                },
              ].map((dir) => (
                <div key={dir.folder} className="space-y-1">
                  <div className="font-bold text-[#26352F] dark:text-[#F0ECE3] flex items-center gap-1.5">
                    <FolderOpen className="w-3.5 h-3.5 text-[#B99A65]" />
                    <span>{dir.folder}</span>
                  </div>
                  <div className="pl-5 space-y-0.5 text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                    {dir.files.map((f) => (
                      <div key={f} className="flex items-center gap-1.5">
                        <FileText className="w-3 h-3 text-[#27865A]" />
                        <span>{f}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Add Lookahead */}
      {showLookaheadModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addLookaheadItem({
                ...lookaheadForm,
                projectId: activeProject.id,
                constraints: {
                  drawingIFC: true,
                  materialsStock: true,
                  manpowerReady: true,
                  equipmentCleared: true,
                  prevZoneHandover: true,
                  hsePermit: false,
                },
                blockerNote: 'Awaiting HSE height PTW sign-off',
              });
              setShowLookaheadModal(false);
              showToast(`Added look-ahead activity ${lookaheadForm.activityCode}`);
            }}
            className="w-full max-w-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3"
          >
            <div className="flex justify-between items-center">
              <h4 className="font-display font-bold text-sm">Add 3-Week Look-Ahead Activity</h4>
              <button type="button" onClick={() => setShowLookaheadModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="Activity Code" value={lookaheadForm.activityCode} onChange={(e) => setLookaheadForm({ ...lookaheadForm, activityCode: e.target.value })} className={inputCls} />
              <input required placeholder="WBS Zone" value={lookaheadForm.wbsZone} onChange={(e) => setLookaheadForm({ ...lookaheadForm, wbsZone: e.target.value })} className={inputCls} />
              <input required placeholder="Description" value={lookaheadForm.description} onChange={(e) => setLookaheadForm({ ...lookaheadForm, description: e.target.value })} className={`${inputCls} col-span-2`} />
              <input required placeholder="GFC Drawing Ref" value={lookaheadForm.drawingRef} onChange={(e) => setLookaheadForm({ ...lookaheadForm, drawingRef: e.target.value })} className={inputCls} />
              <input required placeholder="BOQ Ref" value={lookaheadForm.boqRef} onChange={(e) => setLookaheadForm({ ...lookaheadForm, boqRef: e.target.value })} className={inputCls} />
              <input type="number" required placeholder="Planned Qty" value={lookaheadForm.plannedQty} onChange={(e) => setLookaheadForm({ ...lookaheadForm, plannedQty: Number(e.target.value) })} className={inputCls} />
              <input required placeholder="Unit (m³, m², MT)" value={lookaheadForm.unit} onChange={(e) => setLookaheadForm({ ...lookaheadForm, unit: e.target.value })} className={inputCls} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowLookaheadModal(false)} className="px-3 py-1.5 text-xs border rounded-lg">Cancel</button>
              <button type="submit" className="px-4 py-1.5 text-xs bg-[#062B23] text-white rounded-lg font-semibold">Save Activity</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: Log DPR */}
      {showDPRModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addDPR({ ...dprForm, projectId: activeProject.id, date: '2026-11-18' });
              setShowDPRModal(false);
              showToast('Shift DPR submitted & synced with Executive Dashboard');
            }}
            className="w-full max-w-md bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3"
          >
            <div className="flex justify-between items-center">
              <h4 className="font-display font-bold text-sm">Submit Daily Progress Report (DPR)</h4>
              <button type="button" onClick={() => setShowDPRModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <select value={dprForm.shift} onChange={(e) => setDprForm({ ...dprForm, shift: e.target.value as typeof dprForm.shift })} className={inputCls}>
              <option>Day Shift (08:00-20:00)</option>
              <option>Night Pour Shift (20:00-06:00)</option>
            </select>
            <textarea required rows={2} placeholder="Activity Summary" value={dprForm.activitySummary} onChange={(e) => setDprForm({ ...dprForm, activitySummary: e.target.value })} className={inputCls} />
            <input required placeholder="Achieved Qty (e.g., 210 m³ M50)" value={dprForm.achievedQty} onChange={(e) => setDprForm({ ...dprForm, achievedQty: e.target.value })} className={inputCls} />
            <div className="grid grid-cols-3 gap-2">
              <div><label className="text-[10px]">Masons</label><input type="number" value={dprForm.masons} onChange={(e) => setDprForm({ ...dprForm, masons: Number(e.target.value) })} className={inputCls} /></div>
              <div><label className="text-[10px]">Bar-Benders</label><input type="number" value={dprForm.barBenders} onChange={(e) => setDprForm({ ...dprForm, barBenders: Number(e.target.value) })} className={inputCls} /></div>
              <div><label className="text-[10px]">Helpers</label><input type="number" value={dprForm.helpers} onChange={(e) => setDprForm({ ...dprForm, helpers: Number(e.target.value) })} className={inputCls} /></div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowDPRModal(false)} className="px-3 py-1.5 text-xs border rounded-lg">Cancel</button>
              <button type="submit" className="px-4 py-1.5 text-xs bg-[#062B23] text-white rounded-lg font-semibold">Submit DPR</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: Equipment */}
      {showEqModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setExtras((prev) => ({
                ...prev,
                equipment: [{ ...eqForm, id: `EQ-${Date.now()}`, projectId: activeProject.id }, ...prev.equipment],
              }));
              setShowEqModal(false);
              showToast(`Logged plant utilization for ${eqForm.code}`);
            }}
            className="w-full max-w-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3"
          >
            <div className="flex justify-between items-center">
              <h4 className="font-display font-bold text-sm">Register Plant &amp; Diesel Log</h4>
              <button type="button" onClick={() => setShowEqModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="Equipment Code" value={eqForm.code} onChange={(e) => setEqForm({ ...eqForm, code: e.target.value })} className={inputCls} />
              <input required placeholder="Machinery Description" value={eqForm.equipmentName} onChange={(e) => setEqForm({ ...eqForm, equipmentName: e.target.value })} className={inputCls} />
              <input required placeholder="Location" value={eqForm.location} onChange={(e) => setEqForm({ ...eqForm, location: e.target.value })} className={inputCls} />
              <input required placeholder="Operator" value={eqForm.operator} onChange={(e) => setEqForm({ ...eqForm, operator: e.target.value })} className={inputCls} />
              <div><label className="text-[10px]">Run Hrs</label><input type="number" step="0.5" value={eqForm.operatingHrs} onChange={(e) => setEqForm({ ...eqForm, operatingHrs: Number(e.target.value) })} className={inputCls} /></div>
              <div><label className="text-[10px]">Downtime Hrs</label><input type="number" step="0.5" value={eqForm.downtimeHrs} onChange={(e) => setEqForm({ ...eqForm, downtimeHrs: Number(e.target.value) })} className={inputCls} /></div>
              <div><label className="text-[10px]">Diesel (Liters)</label><input type="number" value={eqForm.dieselLiters} onChange={(e) => setEqForm({ ...eqForm, dieselLiters: Number(e.target.value) })} className={inputCls} /></div>
              <div>
                <label className="text-[10px]">Status</label>
                <select value={eqForm.status} onChange={(e) => setEqForm({ ...eqForm, status: e.target.value as ExtraEquipmentRow['status'] })} className={inputCls}>
                  <option>Active / Operational</option>
                  <option>Breakdown / Repair</option>
                  <option>Idle / Standby</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowEqModal(false)} className="px-3 py-1.5 text-xs border rounded-lg">Cancel</button>
              <button type="submit" className="px-4 py-1.5 text-xs bg-[#062B23] text-white rounded-lg font-semibold">Save Equipment Log</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: Material */}
      {showMatModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setExtras((prev) => ({
                ...prev,
                materials: [{ ...matForm, id: `MAT-${Date.now()}`, projectId: activeProject.id }, ...prev.materials],
              }));
              setShowMatModal(false);
              showToast(`Added material requisition: ${matForm.material}`);
            }}
            className="w-full max-w-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3"
          >
            <div className="flex justify-between items-center">
              <h4 className="font-display font-bold text-sm">Add Material Requisition &amp; Wastage Entry</h4>
              <button type="button" onClick={() => setShowMatModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="Material Description" value={matForm.material} onChange={(e) => setMatForm({ ...matForm, material: e.target.value })} className={inputCls} />
              <select value={matForm.category} onChange={(e) => setMatForm({ ...matForm, category: e.target.value })} className={inputCls}>
                <option>Concrete &amp; Aggregates</option>
                <option>Steel Rebar (IS 1786)</option>
                <option>AAC Blockwork &amp; Mortar</option>
                <option>MEP Piping &amp; Fittings</option>
              </select>
              <input required placeholder="Requested Qty" value={matForm.requestedQty} onChange={(e) => setMatForm({ ...matForm, requestedQty: e.target.value })} className={inputCls} />
              <input required placeholder="Received Qty" value={matForm.receivedQty} onChange={(e) => setMatForm({ ...matForm, receivedQty: e.target.value })} className={inputCls} />
              <input required placeholder="Consumed Qty" value={matForm.consumedQty} onChange={(e) => setMatForm({ ...matForm, consumedQty: e.target.value })} className={inputCls} />
              <input type="number" step="0.1" placeholder="Wastage %" value={matForm.wastagePct} onChange={(e) => setMatForm({ ...matForm, wastagePct: Number(e.target.value) })} className={inputCls} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowMatModal(false)} className="px-3 py-1.5 text-xs border rounded-lg">Cancel</button>
              <button type="submit" className="px-4 py-1.5 text-xs bg-[#062B23] text-white rounded-lg font-semibold">Save Requisition</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: JMR */}
      {showJMRModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setExtras((prev) => ({
                ...prev,
                jmrs: [
                  {
                    ...jmrForm,
                    id: `JMR-${Date.now()}`,
                    projectId: activeProject.id,
                    date: '2026-11-18',
                  },
                  ...prev.jmrs,
                ],
              }));
              setShowJMRModal(false);
              showToast(`Recorded ${jmrForm.jmrNo} (${formatINR(jmrForm.measuredQty * jmrForm.rate)})`);
            }}
            className="w-full max-w-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3"
          >
            <div className="flex justify-between items-center">
              <h4 className="font-display font-bold text-sm">Add Joint Measurement Record (JMR — IS 1200)</h4>
              <button type="button" onClick={() => setShowJMRModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="JMR Ref" value={jmrForm.jmrNo} onChange={(e) => setJmrForm({ ...jmrForm, jmrNo: e.target.value })} className={inputCls} />
              <input required placeholder="BOQ Code" value={jmrForm.boqCode} onChange={(e) => setJmrForm({ ...jmrForm, boqCode: e.target.value })} className={inputCls} />
              <input required placeholder="Work Package Description" value={jmrForm.workPackage} onChange={(e) => setJmrForm({ ...jmrForm, workPackage: e.target.value })} className={`${inputCls} col-span-2`} />
              <input required placeholder="Location / Zone" value={jmrForm.locationZone} onChange={(e) => setJmrForm({ ...jmrForm, locationZone: e.target.value })} className={inputCls} />
              <input required placeholder="Unit (m³, m², MT)" value={jmrForm.unit} onChange={(e) => setJmrForm({ ...jmrForm, unit: e.target.value })} className={inputCls} />
              <div><label className="text-[10px]">Accepted Qty</label><input type="number" value={jmrForm.measuredQty} onChange={(e) => setJmrForm({ ...jmrForm, measuredQty: Number(e.target.value) })} className={inputCls} /></div>
              <div><label className="text-[10px]">Rate (INR ₹)</label><input type="number" value={jmrForm.rate} onChange={(e) => setJmrForm({ ...jmrForm, rate: Number(e.target.value) })} className={inputCls} /></div>
            </div>
            <div className="p-2.5 rounded-lg bg-[#27865A]/10 text-xs font-mono font-bold text-[#27865A] flex justify-between">
              <span>Certified Value (INR):</span>
              <span>{formatINR(jmrForm.measuredQty * jmrForm.rate)}</span>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowJMRModal(false)} className="px-3 py-1.5 text-xs border rounded-lg">Cancel</button>
              <button type="submit" className="px-4 py-1.5 text-xs bg-[#062B23] text-white rounded-lg font-semibold">Save JMR</button>
            </div>
          </form>
        </div>
      )}
      <SyncedDbLedgerSection group="site" />
    </div>
  );
};
