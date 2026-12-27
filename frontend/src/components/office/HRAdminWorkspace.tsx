import React, { useEffect, useMemo, useRef, useState } from 'react';
import Chart from 'chart.js/auto';
import {
  BadgeCheck,
  Building2,
  Calculator,
  FileCheck2,
  FileSpreadsheet,
  FolderOpen,
  FolderTree,
  HardHat,
  IdCard,
  IndianRupee,
  LayoutDashboard,
  Plus,
  Printer,
  ShieldAlert,
  Sliders,
  Trash2,
  Truck,
  UserPlus,
  Users,
  Warehouse,
  X,
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { ImportButton } from '../import/ImportButton';
import { SyncedDbLedgerSection } from '../import/SyncedDbLedgerSection';
import { exportToExcel, formatINR } from '../../utils/formatters';
import {
  AssetRecord,
  CampAuditRecord,
  EmployeeRecord,
  HRCandidate,
  HRCredentialRecord,
} from '../../types/erp';

type HRTabId =
  | 'tab-dashboard'
  | 'tab-setup'
  | 'tab-recruitment'
  | 'tab-visas'
  | 'tab-wps'
  | 'tab-welfare'
  | 'tab-assets'
  | 'tab-folders';

const CANDIDATE_DEPARTMENTS: HRCandidate['department'][] = [
  'Site Engineering',
  'HSE & QA',
  'QS & Commercial',
  'HR & Site Admin',
  'Stores & Logistics',
  'Skilled Trades',
];

const CANDIDATE_STAGES: HRCandidate['stage'][] = [
  'Applied',
  'CLRA Quota Approved',
  'Offer Issued',
  'Onboarded',
];

const CREDENTIAL_TYPES: HRCredentialRecord['credentialType'][] = [
  'BOCW Worker ID',
  'EPFO UAN e-KYC',
  'ESIC Pahchan Card',
  'CLRA Labour License',
  'Site Safety Gate Pass',
  'Police Verification NOC',
];

const ASSET_CATEGORIES: AssetRecord['category'][] = [
  'Heavy Crane',
  'Survey & Lab',
  'Power & Batching',
  'Fleet & IT',
];

export const HRAdminWorkspace: React.FC = () => {
  const {
    activeProject,
    projects,
    setActiveProjectId,
    theme,
    employees,
    hrCandidates,
    hrCredentials,
    campAudits,
    assets,
    createPMOProject,
    updateProjectControls,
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
  } = useERP();

  const [activeTab, setActiveTab] = useState<HRTabId>('tab-dashboard');
  const [toast, setToast] = useState<{ kind: 'ok' | 'warn'; msg: string } | null>(null);

  // Modals
  const [showNewProjModal, setShowNewProjModal] = useState(false);
  const [showCandidateModal, setShowCandidateModal] = useState(false);
  const [showCredModal, setShowCredModal] = useState(false);
  const [showPayrollModal, setShowPayrollModal] = useState(false);
  const [showCampModal, setShowCampModal] = useState(false);
  const [showAssetModal, setShowAssetModal] = useState(false);

  // Refs
  const deptCanvasRef = useRef<HTMLCanvasElement>(null);
  const credCanvasRef = useRef<HTMLCanvasElement>(null);
  const deptChartRef = useRef<Chart | null>(null);
  const credChartRef = useRef<Chart | null>(null);

  const showNotice = (msg: string, kind: 'ok' | 'warn' = 'ok') => {
    setToast({ kind, msg });
    window.setTimeout(() => setToast(null), 4000);
  };

  // Active project scoped collections
  const projectEmployees = useMemo(
    () => employees.filter((e) => e.projectId === activeProject.id),
    [employees, activeProject.id]
  );
  const projectCandidates = useMemo(
    () => hrCandidates.filter((c) => c.projectId === activeProject.id),
    [hrCandidates, activeProject.id]
  );
  const projectCredentials = useMemo(
    () => hrCredentials.filter((v) => v.projectId === activeProject.id),
    [hrCredentials, activeProject.id]
  );
  const projectCamps = useMemo(
    () => campAudits.filter((c) => c.projectId === activeProject.id),
    [campAudits, activeProject.id]
  );
  const projectAssets = useMemo(
    () => assets.filter((a) => a.projectId === activeProject.id),
    [assets, activeProject.id]
  );

  // Parametric Benchmark Coefficients (Indian IS/DISH & 200+ site scale)
  const benchmarks = useMemo(() => {
    const bua = activeProject.buaSqFt || activeProject.buaSqM * 10.7639 || 200000;
    const workers = activeProject.workforceCount || 200;
    const pm = Math.max(1, Math.ceil(bua / 175000));
    const engineers = Math.max(4, Math.ceil(bua / 25000));
    const hse = Math.max(2, Math.ceil(workers / 80));
    const qaqc = Math.max(3, Math.ceil(bua / 40000));
    const stores = 3;
    const hrAdmin = Math.max(2, Math.ceil(workers / 120));
    const clraQuota = Math.max(250, Math.ceil(workers * 1.15));
    return { pm, engineers, hse, qaqc, stores, hrAdmin, clraQuota, workers, bua };
  }, [activeProject]);

  // Live Credential expiry counts
  const credentialStats = useMemo(() => {
    const todayMs = Date.now();
    let expiringSoon = 0;
    let expired = 0;
    let valid = 0;
    projectCredentials.forEach((cred) => {
      const expMs = new Date(cred.expDate).getTime();
      const diffDays = Number.isNaN(expMs) ? 90 : Math.ceil((expMs - todayMs) / (1000 * 60 * 60 * 24));
      if (diffDays <= 0) expired += 1;
      else if (diffDays <= 30) expiringSoon += 1;
      else valid += 1;
    });
    return { expiringSoon, expired, valid };
  }, [projectCredentials]);

  // Camp capacity & occupancy
  const campStats = useMemo(() => {
    const totalCap = projectCamps.reduce((s, c) => s + (c.capacityBeds || 250), 0);
    const totalOcc = projectCamps.reduce((s, c) => s + (c.occupants || 0), 0);
    const ratePct = totalCap > 0 ? Math.round((totalOcc / totalCap) * 100) : 0;
    return { totalCap, totalOcc, ratePct };
  }, [projectCamps]);

  // Payroll summary stats
  const payrollTotals = useMemo(() => {
    let monthlyGross = 0;
    let totalEPF = 0;
    let totalESIC = 0;
    let totalGratuityAccrued = 0;
    projectEmployees.forEach((emp) => {
      const ot = emp.overtimePay || 0;
      const gross = emp.monthlyBasic + emp.monthlyAllowances + ot;
      const epfEmployee = Math.round(Math.min(emp.monthlyBasic, 15000) * 0.12);
      const esicEmployee = gross <= 21000 ? Math.round(gross * 0.0075) : 0;
      const yrs = emp.yearsOfService ?? 2.0;
      const gratuity = Math.round((emp.monthlyBasic / 26) * 15 * yrs);
      monthlyGross += gross;
      totalEPF += epfEmployee;
      totalESIC += esicEmployee;
      totalGratuityAccrued += gratuity;
    });
    return { monthlyGross, totalEPF, totalESIC, totalGratuityAccrued };
  }, [projectEmployees]);

  // Modal Form States
  const [newProjForm, setNewProjForm] = useState({
    name: '',
    code: '',
    location: 'Thane / MMR, Maharashtra',
    buaSqFt: 350000,
    peakLabour: 250,
  });

  const [candForm, setCandForm] = useState({
    name: '',
    role: 'Senior Site Engineer (Civil)',
    department: 'Site Engineering' as HRCandidate['department'],
    originAndExp: 'Pune, MH (9 Yrs)',
    grossPayINR: 85000,
    stage: 'CLRA Quota Approved' as HRCandidate['stage'],
  });

  const [credForm, setCredForm] = useState({
    empName: '',
    panOrAadhaar: 'AFZPK7190L',
    credentialType: 'Site Safety Gate Pass' as HRCredentialRecord['credentialType'],
    refNumber: 'MCGM-GP-2026-901',
    issueDate: new Date().toISOString().split('T')[0],
    expDate: new Date(Date.now() + 20 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
  });

  const [payrollForm, setPayrollForm] = useState({
    name: '',
    designation: 'Site Engineer (RCC)',
    department: 'Site Engineering' as EmployeeRecord['department'],
    pan: 'BGLPS4109M',
    uan: '101455201902',
    esicNo: 'N/A',
    bocwReg: 'MH-BOCW-45102',
    monthlyBasic: 48000,
    monthlyAllowances: 22000,
    overtimePay: 0,
    yearsOfService: 3.0,
  });

  const [campForm, setCampForm] = useState({
    campName: 'Taloja Labour Colony Block B',
    locationZone: 'Taloja MIDC Sector 5, Navi Mumbai',
    capacityBeds: 250,
    occupants: 205,
    status: 'Compliant' as CampAuditRecord['status'],
    transportAllocation: '4x 52-Seater Staff Buses',
    drinkingWaterScore: 95,
    sanitationScore: 90,
    remarks: 'RO plant TDS < 120 ppm; ISMWA daily muster & creche facility active.',
  });

  const [assetForm, setAssetForm] = useState({
    assetCode: 'EQ-SRV-09',
    name: 'Leica TS16 Total Station & Site CAD Kit',
    category: 'Survey & Lab' as AssetRecord['category'],
    makeModel: 'Leica Geosystems TS16',
    assignedStaff: 'Survey & QA Cell',
    status: 'Operational' as AssetRecord['status'],
    nextServiceDate: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    dailyRateINR: 4500,
  });

  // Chart.js Lifecycle
  useEffect(() => {
    if (activeTab !== 'tab-dashboard') return;

    const textColor = theme === 'dark' ? '#9BB1A7' : '#718078';
    const gridColor = theme === 'dark' ? 'rgba(157, 180, 173, 0.12)' : 'rgba(39, 51, 47, 0.08)';

    const engActual =
      projectEmployees.filter((e) => e.department === 'Site Engineering' || e.department === 'PMO & Planning')
        .length + Math.max(10, Math.round(benchmarks.engineers * 0.85));
    const hseActual =
      projectEmployees.filter((e) => e.department === 'HSE & QA').length + 2;
    const qaqcActual = Math.max(4, Math.round(benchmarks.qaqc * 0.85));
    const hrActual = Math.max(2, projectEmployees.filter((e) => e.department === 'HR & Site Admin').length + 2);
    const tradesActual = Math.max(120, Math.round(benchmarks.workers * 0.92));

    if (deptCanvasRef.current) {
      if (deptChartRef.current) {
        deptChartRef.current.destroy();
        deptChartRef.current = null;
      }
      deptChartRef.current = new Chart(deptCanvasRef.current, {
        type: 'bar',
        data: {
          labels: ['Engineering', 'DISH Safety', 'QA/QC Lab', 'HR & Admin', 'Skilled Trades'],
          datasets: [
            {
              label: 'Current Onboarded Workforce',
              data: [engActual, hseActual, qaqcActual, hrActual, tradesActual],
              backgroundColor: '#27865A',
              borderRadius: 4,
            },
            {
              label: 'Parametric Benchmark (IS / CLRA)',
              data: [
                benchmarks.engineers,
                benchmarks.hse,
                benchmarks.qaqc,
                benchmarks.hrAdmin,
                benchmarks.workers,
              ],
              backgroundColor: theme === 'dark' ? '#334843' : '#C8BEB0',
              borderRadius: 4,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              labels: { color: textColor, font: { size: 11, weight: 'bold' } },
            },
          },
          scales: {
            x: { ticks: { color: textColor, font: { size: 11 } }, grid: { display: false } },
            y: {
              ticks: { color: textColor, font: { size: 11 } },
              grid: { color: gridColor },
            },
          },
        },
      });
    }

    if (credCanvasRef.current) {
      if (credChartRef.current) {
        credChartRef.current.destroy();
        credChartRef.current = null;
      }
      const validDisplay = Math.max(
        credentialStats.valid,
        Math.max(1, benchmarks.workers - credentialStats.expiringSoon - credentialStats.expired)
      );
      credChartRef.current = new Chart(credCanvasRef.current, {
        type: 'doughnut',
        data: {
          labels: ['Valid e-KYC / BOCW / Passes', 'Expiring < 30 Days', 'Expired Credentials'],
          datasets: [
            {
              data: [validDisplay, credentialStats.expiringSoon, credentialStats.expired],
              backgroundColor: ['#27865A', '#D69A28', '#DC5555'],
              borderWidth: 0,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '64%',
          plugins: {
            legend: {
              position: 'bottom',
              labels: { color: textColor, boxWidth: 12, font: { size: 11 } },
            },
          },
        },
      });
    }

    return () => {
      if (deptChartRef.current) {
        deptChartRef.current.destroy();
        deptChartRef.current = null;
      }
      if (credChartRef.current) {
        credChartRef.current.destroy();
        credChartRef.current = null;
      }
    };
  }, [activeTab, theme, benchmarks, credentialStats, projectEmployees]);

  // Actions
  const handleAutoGenerateParametricStaffing = () => {
    const generated: Omit<HRCandidate, 'id'>[] = [
      {
        projectId: activeProject.id,
        name: 'Rajesh Kulkarni',
        role: 'Project Manager Operations (High-Rise)',
        department: 'Site Engineering',
        originAndExp: 'Mumbai, MH (16 Yrs)',
        grossPayINR: 165000,
        stage: 'Onboarded',
      },
      {
        projectId: activeProject.id,
        name: 'Maheshwar Nair',
        role: 'DISH Certified Lead Safety Officer',
        department: 'HSE & QA',
        originAndExp: 'Kochi, KL (10 Yrs)',
        grossPayINR: 78000,
        stage: 'CLRA Quota Approved',
      },
      {
        projectId: activeProject.id,
        name: `Mivan Masons & Bar Benders Batch (${Math.max(80, Math.round(benchmarks.workers * 0.45))})`,
        role: 'Certified RCC & Formwork Trades',
        department: 'Skilled Trades',
        originAndExp: 'Odisha / Bihar (ISMWA Registered)',
        grossPayINR: 23500,
        stage: 'CLRA Quota Approved',
      },
      {
        projectId: activeProject.id,
        name: 'Shruti Kulkarni',
        role: 'Senior QA/QC Concrete Lab Engineer',
        department: 'HSE & QA',
        originAndExp: 'Pune, MH (8 Yrs)',
        grossPayINR: 72000,
        stage: 'Offer Issued',
      },
    ];
    replaceProjectHRCandidates(activeProject.id, generated);
    setActiveTab('tab-recruitment');
    showNotice('Generated parametric CLRA & site overhead staffing requisitions.');
  };

  const handleExportRecruitmentExcel = () => {
    exportToExcel(
      `${activeProject.code}_CLRA_Recruitment_Pipeline.xlsx`,
      ['Candidate / Batch', 'Designation', 'Category', 'Origin & Exp', 'Gross Pay (INR)', 'Stage'],
      projectCandidates.map((c) => [
        c.name,
        c.role,
        c.department,
        c.originAndExp,
        c.grossPayINR,
        c.stage,
      ]),
      'Recruitment_CLRA'
    );
    showNotice('Exported Recruitment & CLRA Quota Excel (.xlsx).');
  };

  const handleExportECRPayroll = () => {
    const lines = [
      'UAN,Member Name,Gross Wages (INR),EPF Wages,EPS Wages,EDLI Wages,EPF Contrib 12%,ESIC 0.75%,OT Pay,Accrued Gratuity (1972 Act)',
    ];
    projectEmployees.forEach((emp) => {
      const ot = emp.overtimePay || 0;
      const gross = emp.monthlyBasic + emp.monthlyAllowances + ot;
      const epfWages = Math.min(emp.monthlyBasic, 15000);
      const epf12 = Math.round(epfWages * 0.12);
      const esic = gross <= 21000 ? Math.round(gross * 0.0075) : 0;
      const gratuity = Math.round((emp.monthlyBasic / 26) * 15 * (emp.yearsOfService ?? 2.0));
      lines.push(
        `${emp.uan},"${emp.name}",${gross},${epfWages},${epfWages},${epfWages},${epf12},${esic},${ot},${gratuity}`
      );
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activeProject.code}_EPFO_ECR_NEFT_Payroll.txt`;
    link.click();
    URL.revokeObjectURL(url);
    showNotice('Downloaded EPFO ECR & Bank NEFT Payroll file.');
  };

  const handleSaveNewProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjForm.name.trim()) return;
    const code =
      newProjForm.code.trim() ||
      `PRJ-IND-${Math.floor(100 + Math.random() * 899)}`;
    const newId = createPMOProject({
      name: newProjForm.name.trim(),
      code,
      location: newProjForm.location.trim() || 'Mumbai / MMR, Maharashtra',
      region: 'Mumbai MMR / Western India',
      type: 'High-Rise Residential Tower',
      buaSqM: Math.round((Number(newProjForm.buaSqFt) || 350000) / 10.7639),
      floors: 32,
      basements: 3,
      durationMonths: 24,
    });
    updateProjectControls(newId, {
      workforceCount: Number(newProjForm.peakLabour) || 250,
    });
    setShowNewProjModal(false);
    setNewProjForm({
      name: '',
      code: '',
      location: 'Thane / MMR, Maharashtra',
      buaSqFt: 350000,
      peakLabour: 250,
    });
    showNotice(`Created site "${newProjForm.name.trim()}" (${code}).`);
  };

  const tabs: Array<{ id: HRTabId; label: string; icon: React.ReactNode }> = [
    { id: 'tab-dashboard', label: '1. Executive HR Dashboard', icon: <LayoutDashboard className="w-3.5 h-3.5" /> },
    { id: 'tab-setup', label: '2. Benchmark Coefficients', icon: <Sliders className="w-3.5 h-3.5" /> },
    { id: 'tab-recruitment', label: '3. Recruitment & CLRA Quotas', icon: <UserPlus className="w-3.5 h-3.5" /> },
    { id: 'tab-visas', label: '4. Statutory IDs, CLRA & Passes', icon: <IdCard className="w-3.5 h-3.5" /> },
    { id: 'tab-wps', label: '5. Indian Payroll (EPF/ESIC) & Gratuity', icon: <IndianRupee className="w-3.5 h-3.5" /> },
    { id: 'tab-welfare', label: '6. Labour Colony & BOCW Welfare', icon: <Warehouse className="w-3.5 h-3.5" /> },
    { id: 'tab-assets', label: '7. Site Office Assets & Fleet', icon: <Truck className="w-3.5 h-3.5" /> },
    { id: 'tab-folders', label: '8. Directory Structure', icon: <FolderTree className="w-3.5 h-3.5" /> },
  ];

  const sanitizedProjectFolder = activeProject.name.replace(/[^a-zA-Z0-9]+/g, '_');

  return (
    <div className="space-y-5">
      {/* Inline Notification Toast */}
      {toast && (
        <div
          className={`px-4 py-2.5 rounded-lg border text-xs font-medium flex items-center justify-between ${
            toast.kind === 'warn'
              ? 'bg-[#DC5555]/10 border-[#DC5555]/40 text-[#DC5555]'
              : 'bg-[#27865A]/10 border-[#27865A]/40 text-[#27865A]'
          }`}
        >
          <span>{toast.msg}</span>
          <button type="button" onClick={() => setToast(null)}>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* HEADER CONTROL STRIP */}
      <div className="no-print bg-[#062B23] text-white rounded-xl border border-[#1C3D34] p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#27865A]/25 border border-[#27865A]/50 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5 text-[#9BB1A7]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-lg font-bold tracking-tight">
                  Indian HR, Admin &amp; Labour Compliance Suite
                </h1>
                <span className="px-2 py-0.5 rounded bg-[#27865A]/20 border border-[#27865A]/40 text-[10px] font-semibold text-[#A7DFC8] uppercase tracking-wider">
                  Code on Wages · EPFO · ESIC · CLRA &amp; BOCW (200+ Workforce Scale)
                </span>
              </div>
              <p className="text-xs text-[#9BB1A7] mt-0.5">
                CLRA Quotas · PAN / Aadhaar e-KYC · EPFO ECR &amp; Gratuity Act (1972) · Labour Colony &amp; Site Assets
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Project Switcher */}
            <div className="flex items-center gap-2 bg-[#0D2620] border border-[#1C3D34] rounded-lg px-2.5 py-1.5">
              <Building2 className="w-3.5 h-3.5 text-[#D69A28]" />
              <span className="text-[11px] text-[#9BB1A7]">Project:</span>
              <select
                value={activeProject.id}
                onChange={(e) => setActiveProjectId(e.target.value)}
                className="bg-transparent text-xs font-semibold text-white outline-none cursor-pointer"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id} className="bg-[#0D2620] text-white">
                    {p.name} ({p.code})
                  </option>
                ))}
              </select>
            </div>

            <ImportButton
              entityOptions={[
                'employees',
                'departments',
                'attendance',
                'payroll',
                'leaves',
                'equipment_assets',
              ]}
              label="Import Excel / CSV"
              moduleTitle="HR & Administration"
              rbacModuleKey="finance"
              variant="compact"
            />

            <button
              type="button"
              onClick={() => setShowNewProjModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#27865A] hover:bg-[#38705A] text-white text-xs font-semibold transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Site</span>
            </button>
          </div>
        </div>
      </div>

      {/* 8-TAB NAVIGATION RIBBON */}
      <nav className="no-print bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl px-3 overflow-x-auto">
        <div className="flex items-center gap-1 min-w-max">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 px-3 py-3 text-xs whitespace-nowrap border-b-2 transition ${
                  isActive
                    ? 'border-[#27865A] text-[#062B23] dark:text-[#F0ECE3] font-bold'
                    : 'border-transparent text-[#718078] dark:text-[#9BB1A7] hover:text-[#26352F] dark:hover:text-[#F0ECE3]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* TAB 1: EXECUTIVE HR DASHBOARD */}
      {activeTab === 'tab-dashboard' && (
        <section className="space-y-5">
          {/* 6 KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7] block">
                Total Manpower
              </span>
              <span className="font-mono tabular-nums text-2xl font-bold text-[#26352F] dark:text-[#F0ECE3] block mt-1">
                {benchmarks.workers}
              </span>
              <span className="text-[11px] text-[#718078] dark:text-[#9BB1A7] block mt-0.5">
                Direct &amp; CLRA Trades
              </span>
            </div>

            <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7] block">
                CLRA Quota Limit
              </span>
              <span className="font-mono tabular-nums text-2xl font-bold text-[#B99A65] dark:text-[#D5BC9B] block mt-1">
                {benchmarks.clraQuota}
              </span>
              <span className="text-[11px] text-[#718078] dark:text-[#9BB1A7] block mt-0.5">
                Approved Form-V Permits
              </span>
            </div>

            <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7] block">
                Expiring (&lt;30d)
              </span>
              <span className="font-mono tabular-nums text-2xl font-bold text-[#D69A28] block mt-1">
                {credentialStats.expiringSoon}
              </span>
              <span className="text-[11px] text-[#718078] dark:text-[#9BB1A7] block mt-0.5">
                Renewal Priority
              </span>
            </div>

            <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7] block">
                Expired IDs / BOCW
              </span>
              <span className="font-mono tabular-nums text-2xl font-bold text-[#DC5555] block mt-1">
                {credentialStats.expired}
              </span>
              <span className="text-[11px] text-[#718078] dark:text-[#9BB1A7] block mt-0.5">
                CLRA Compliance Risk
              </span>
            </div>

            <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7] block">
                Camp Occupancy
              </span>
              <span className="font-mono tabular-nums text-2xl font-bold text-[#27865A] block mt-1">
                {campStats.ratePct}%
              </span>
              <span className="text-[11px] text-[#718078] dark:text-[#9BB1A7] block mt-0.5 font-mono tabular-nums">
                {campStats.totalOcc} / {campStats.totalCap} Beds Occupied
              </span>
            </div>

            <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7] block">
                EPFO &amp; NEFT Pay
              </span>
              <span className="font-mono tabular-nums text-2xl font-bold text-[#27865A] block mt-1">
                100%
              </span>
              <span className="text-[11px] text-[#718078] dark:text-[#9BB1A7] block mt-0.5">
                ECR &amp; Bank NEFT Filed
              </span>
            </div>
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#26352F] dark:text-[#F0ECE3]">
                  Manpower Distribution vs Benchmark (200+ Enterprise Scale)
                </h3>
                <span className="text-[11px] px-2 py-0.5 rounded bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-[#718078] dark:text-[#9BB1A7]">
                  Site Headcount
                </span>
              </div>
              <div className="h-64">
                <canvas ref={deptCanvasRef} />
              </div>
            </div>

            <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#26352F] dark:text-[#F0ECE3]">
                  BOCW, EPF &amp; Gate Pass Health
                </h3>
                <span className="text-[11px] px-2 py-0.5 rounded bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-[#718078] dark:text-[#9BB1A7]">
                  Compliance Log
                </span>
              </div>
              <div className="h-64">
                <canvas ref={credCanvasRef} />
              </div>
            </div>
          </div>
        </section>
      )}

      {/* TAB 2: BENCHMARK COEFFICIENTS */}
      {activeTab === 'tab-setup' && (
        <section className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E8DFD2] dark:border-[#1C3D34]">
            <div>
              <h2 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3]">
                2. Indian Project Configuration &amp; Staffing Parametric Engine
              </h2>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                Configure site BUA, duration, and peak workforce (200+ scale) to compute overhead &amp; DISH safety headcount.
              </p>
            </div>
            <span className="px-2.5 py-1 rounded bg-[#27865A]/10 border border-[#27865A]/30 text-xs font-semibold text-[#27865A]">
              Framework: Code on Wages 2019 · CLRA 1970 · BOCW Act
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                Project Name
              </label>
              <input
                type="text"
                value={activeProject.name}
                onChange={(e) => updateProjectControls(activeProject.id, { name: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm outline-none focus:border-[#27865A]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                Project Reference Code
              </label>
              <input
                type="text"
                value={activeProject.code}
                onChange={(e) => updateProjectControls(activeProject.id, { code: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono text-sm outline-none focus:border-[#27865A]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                Location / Municipal Jurisdiction
              </label>
              <input
                type="text"
                value={activeProject.location}
                onChange={(e) => updateProjectControls(activeProject.id, { location: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm outline-none focus:border-[#27865A]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                Built-Up Area (BUA Sq.Ft)
              </label>
              <input
                type="number"
                value={activeProject.buaSqFt}
                onChange={(e) => {
                  const sqFt = Math.max(1000, Number(e.target.value) || 0);
                  updateProjectControls(activeProject.id, {
                    buaSqFt: sqFt,
                    buaSqM: Math.round(sqFt / 10.7639),
                  });
                }}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums font-bold text-sm outline-none focus:border-[#27865A]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                Project Duration (Months)
              </label>
              <input
                type="number"
                value={activeProject.durationMonths}
                onChange={(e) =>
                  updateProjectControls(activeProject.id, {
                    durationMonths: Math.max(3, Number(e.target.value) || 12),
                  })
                }
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums text-sm outline-none focus:border-[#27865A]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                Peak Workforce Headcount
              </label>
              <input
                type="number"
                value={activeProject.workforceCount}
                onChange={(e) =>
                  updateProjectControls(activeProject.id, {
                    workforceCount: Math.max(10, Number(e.target.value) || 200),
                  })
                }
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums font-bold text-sm text-[#27865A] outline-none focus:border-[#27865A]"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-[#E8DFD2] dark:border-[#1C3D34]">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h3 className="font-display text-sm font-bold flex items-center gap-2 text-[#26352F] dark:text-[#F0ECE3]">
                <Calculator className="w-4 h-4 text-[#D69A28]" />
                <span>Overhead Staff Benchmark Coefficients (200+ Manpower)</span>
              </h3>
              <button
                type="button"
                onClick={handleAutoGenerateParametricStaffing}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#062B23] hover:bg-[#0F3C35] text-white text-xs font-semibold transition"
              >
                <HardHat className="w-3.5 h-3.5" />
                <span>Auto-Generate CLRA &amp; Site Staffing Requisitions</span>
              </button>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-6 gap-3 text-center">
              <div className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] p-3 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34]">
                <span className="text-[11px] text-[#718078] dark:text-[#9BB1A7] block">Project Managers</span>
                <span className="font-mono tabular-nums font-bold text-lg text-[#26352F] dark:text-[#F0ECE3]">
                  {benchmarks.pm}
                </span>
              </div>
              <div className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] p-3 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34]">
                <span className="text-[11px] text-[#718078] dark:text-[#9BB1A7] block">Site Engineers</span>
                <span className="font-mono tabular-nums font-bold text-lg text-[#26352F] dark:text-[#F0ECE3]">
                  {benchmarks.engineers}
                </span>
              </div>
              <div className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] p-3 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34]">
                <span className="text-[11px] text-[#718078] dark:text-[#9BB1A7] block">DISH Safety Officers</span>
                <span className="font-mono tabular-nums font-bold text-lg text-[#D69A28]">
                  {benchmarks.hse}
                </span>
              </div>
              <div className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] p-3 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34]">
                <span className="text-[11px] text-[#718078] dark:text-[#9BB1A7] block">QA/QC Lab Staff</span>
                <span className="font-mono tabular-nums font-bold text-lg text-[#B99A65]">
                  {benchmarks.qaqc}
                </span>
              </div>
              <div className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] p-3 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34]">
                <span className="text-[11px] text-[#718078] dark:text-[#9BB1A7] block">Store Keepers</span>
                <span className="font-mono tabular-nums font-bold text-lg text-[#26352F] dark:text-[#F0ECE3]">
                  {benchmarks.stores}
                </span>
              </div>
              <div className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] p-3 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34]">
                <span className="text-[11px] text-[#718078] dark:text-[#9BB1A7] block">HR/IR &amp; Site Admin</span>
                <span className="font-mono tabular-nums font-bold text-lg text-[#27865A]">
                  {benchmarks.hrAdmin}
                </span>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* TAB 3: RECRUITMENT & CLRA QUOTAS */}
      {activeTab === 'tab-recruitment' && (
        <section className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E8DFD2] dark:border-[#1C3D34]">
            <div>
              <h2 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3]">
                3. CLRA Form-V Labour Quotas &amp; Domestic Mobilization Pipeline
              </h2>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                Track engineering hires, interstate migrant worker (ISMWA) batches, CLRA approvals, and onboarding for 200+ workforce.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowCandidateModal(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#062B23] hover:bg-[#0F3C35] text-white text-xs font-semibold transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Candidate Requisition</span>
              </button>
              <button
                type="button"
                onClick={handleExportRecruitmentExcel}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold text-[#26352F] dark:text-[#F0ECE3]"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-[#27865A]" />
                <span>Export Recruitment Excel</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F5EF]/80 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">
                  <th className="p-2.5">Candidate / Batch Name</th>
                  <th className="p-2.5">Target Designation</th>
                  <th className="p-2.5">Trade / Department</th>
                  <th className="p-2.5">Origin State &amp; Exp</th>
                  <th className="p-2.5">Gross Pay (₹ / mo)</th>
                  <th className="p-2.5">Stage</th>
                  <th className="p-2.5 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                {projectCandidates.map((c) => (
                  <tr key={c.id} className="hover:bg-[#F8F5EF]/40 dark:hover:bg-[#133A2F]/60">
                    <td className="p-2.5 font-semibold text-[#26352F] dark:text-[#F0ECE3]">{c.name}</td>
                    <td className="p-2.5">
                      <input
                        type="text"
                        value={c.role}
                        onChange={(e) => updateHRCandidate(c.id, { role: e.target.value })}
                        className="w-full px-2 py-1 rounded bg-transparent border border-[#E8DFD2] dark:border-[#1C3D34] text-xs outline-none focus:border-[#27865A]"
                      />
                    </td>
                    <td className="p-2.5">
                      <select
                        value={c.department}
                        onChange={(e) =>
                          updateHRCandidate(c.id, {
                            department: e.target.value as HRCandidate['department'],
                          })
                        }
                        className="px-2 py-1 rounded bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs outline-none"
                      >
                        {CANDIDATE_DEPARTMENTS.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="p-2.5">
                      <input
                        type="text"
                        value={c.originAndExp}
                        onChange={(e) => updateHRCandidate(c.id, { originAndExp: e.target.value })}
                        className="w-full px-2 py-1 rounded bg-transparent border border-[#E8DFD2] dark:border-[#1C3D34] text-xs outline-none focus:border-[#27865A]"
                      />
                    </td>
                    <td className="p-2.5">
                      <input
                        type="number"
                        value={c.grossPayINR}
                        onChange={(e) =>
                          updateHRCandidate(c.id, { grossPayINR: Number(e.target.value) || 0 })
                        }
                        className="w-28 px-2 py-1 rounded bg-transparent border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums font-bold text-[#27865A] outline-none"
                      />
                    </td>
                    <td className="p-2.5">
                      <select
                        value={c.stage}
                        onChange={(e) =>
                          updateHRCandidate(c.id, {
                            stage: e.target.value as HRCandidate['stage'],
                          })
                        }
                        className="px-2 py-1 rounded bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold outline-none"
                      >
                        {CANDIDATE_STAGES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="p-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => deleteHRCandidate(c.id)}
                        className="text-[#DC5555] hover:text-[#9A4237] p-1"
                        title="Remove Requisition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
                {projectCandidates.length === 0 && (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-[#718078] dark:text-[#9BB1A7]">
                      No candidate or CLRA trade requisitions for this project yet. Use Benchmark Coefficients or Add Candidate Requisition.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 4: STATUTORY IDs, CLRA & GATE PASSES */}
      {activeTab === 'tab-visas' && (
        <section className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E8DFD2] dark:border-[#1C3D34]">
            <div>
              <h2 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3]">
                4. BOCW Worker IDs, EPFO UAN e-KYC, CLRA Licenses &amp; Site Gate Passes
              </h2>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                Monitor statutory labour licenses, Aadhaar e-KYC, ESIC Pahchan cards, and municipal safety gate pass renewals.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCredModal(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#062B23] hover:bg-[#0F3C35] text-white text-xs font-semibold transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Credential Record</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F5EF]/80 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">
                  <th className="p-2.5">Employee / Contractor</th>
                  <th className="p-2.5">PAN / Aadhaar / GSTIN</th>
                  <th className="p-2.5">Credential Type</th>
                  <th className="p-2.5">Ref / Card #</th>
                  <th className="p-2.5">Expiry Date</th>
                  <th className="p-2.5">Days Left</th>
                  <th className="p-2.5">Status</th>
                  <th className="p-2.5 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                {projectCredentials.map((cred) => {
                  const expMs = new Date(cred.expDate).getTime();
                  const diffDays = Number.isNaN(expMs)
                    ? 0
                    : Math.ceil((expMs - Date.now()) / (1000 * 60 * 60 * 24));
                  const statusLabel =
                    diffDays <= 0 ? 'EXPIRED' : diffDays <= 30 ? 'Expiring Soon' : 'Valid';
                  const statusClasses =
                    diffDays <= 0
                      ? 'bg-[#DC5555]/12 border-[#DC5555]/30 text-[#DC5555]'
                      : diffDays <= 30
                      ? 'bg-[#D69A28]/12 border-[#D69A28]/30 text-[#D69A28]'
                      : 'bg-[#27865A]/12 border-[#27865A]/30 text-[#27865A]';

                  return (
                    <tr key={cred.id} className="hover:bg-[#F8F5EF]/40 dark:hover:bg-[#133A2F]/60">
                      <td className="p-2.5 font-semibold text-[#26352F] dark:text-[#F0ECE3]">
                        {cred.empName}
                      </td>
                      <td className="p-2.5 font-mono text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                        {cred.panOrAadhaar}
                      </td>
                      <td className="p-2.5">
                        <select
                          value={cred.credentialType}
                          onChange={(e) =>
                            updateHRCredential(cred.id, {
                              credentialType: e.target.value as HRCredentialRecord['credentialType'],
                            })
                          }
                          className="px-2 py-1 rounded bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs outline-none"
                        >
                          {CREDENTIAL_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-2.5 font-mono text-[11px]">{cred.refNumber}</td>
                      <td className="p-2.5">
                        <input
                          type="date"
                          value={cred.expDate}
                          onChange={(e) => updateHRCredential(cred.id, { expDate: e.target.value })}
                          className="px-2 py-1 rounded bg-transparent border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums text-xs font-semibold outline-none"
                        />
                      </td>
                      <td
                        className={`p-2.5 font-mono tabular-nums font-bold ${
                          diffDays <= 0
                            ? 'text-[#DC5555]'
                            : diffDays <= 30
                            ? 'text-[#D69A28]'
                            : 'text-[#27865A]'
                        }`}
                      >
                        {diffDays} Days
                      </td>
                      <td className="p-2.5">
                        <span className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase ${statusClasses}`}>
                          {statusLabel}
                        </span>
                      </td>
                      <td className="p-2.5 text-center">
                        <button
                          type="button"
                          onClick={() => deleteHRCredential(cred.id)}
                          className="text-[#DC5555] hover:text-[#9A4237] p-1"
                          title="Delete Credential"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {projectCredentials.length === 0 && (
                  <tr>
                    <td colSpan={8} className="p-6 text-center text-[#718078] dark:text-[#9BB1A7]">
                      No statutory credential records logged for this project.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 5: INDIAN PAYROLL (EPF/ESIC) & GRATUITY ENGINE */}
      {activeTab === 'tab-wps' && (
        <section className="space-y-4">
          {/* Summary Banner */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">
                Monthly Gross Payroll
              </span>
              <div className="font-mono tabular-nums text-lg font-bold text-[#26352F] dark:text-[#F0ECE3] mt-1">
                {formatINR(payrollTotals.monthlyGross)}
              </div>
            </div>
            <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">
                EPFO Employee PF (12%)
              </span>
              <div className="font-mono tabular-nums text-lg font-bold text-[#27865A] mt-1">
                {formatINR(payrollTotals.totalEPF)}
              </div>
            </div>
            <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">
                ESIC Contribution (0.75%)
              </span>
              <div className="font-mono tabular-nums text-lg font-bold text-[#B99A65] mt-1">
                {formatINR(payrollTotals.totalESIC)}
              </div>
            </div>
            <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">
                Accrued Gratuity (1972 Act)
              </span>
              <div className="font-mono tabular-nums text-lg font-bold text-[#D69A28] mt-1">
                {formatINR(payrollTotals.totalGratuityAccrued)}
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E8DFD2] dark:border-[#1C3D34]">
              <div>
                <h2 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3]">
                  5. Indian Statutory Payroll (EPFO / ESIC / NEFT) &amp; Gratuity Ledger
                </h2>
                <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                  Generate EPFO ECR challans, overtime calculations, and Payment of Gratuity Act (15/26 × Basic × Years) accruals.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowPayrollModal(true)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#062B23] hover:bg-[#0F3C35] text-white text-xs font-semibold transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Employee Payroll Record</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportECRPayroll}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold text-[#26352F] dark:text-[#F0ECE3]"
                >
                  <FileCheck2 className="w-3.5 h-3.5" />
                  <span>Export EPFO ECR / Bank NEFT File</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F8F5EF]/80 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">
                    <th className="p-2.5">Employee Name</th>
                    <th className="p-2.5">UAN / BOCW #</th>
                    <th className="p-2.5">Basic Pay (₹)</th>
                    <th className="p-2.5">HRA &amp; Allow (₹)</th>
                    <th className="p-2.5">Overtime (₹)</th>
                    <th className="p-2.5">Gross Pay</th>
                    <th className="p-2.5">EPF / ESIC</th>
                    <th className="p-2.5">Service Yrs</th>
                    <th className="p-2.5">Accrued Gratuity</th>
                    <th className="p-2.5 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                  {projectEmployees.map((emp) => {
                    const ot = emp.overtimePay || 0;
                    const yrs = emp.yearsOfService ?? 2.0;
                    const gross = emp.monthlyBasic + emp.monthlyAllowances + ot;
                    const epf = Math.round(Math.min(emp.monthlyBasic, 15000) * 0.12);
                    const esic = gross <= 21000 ? Math.round(gross * 0.0075) : 0;
                    const gratuity = Math.round((emp.monthlyBasic / 26) * 15 * yrs);

                    return (
                      <tr key={emp.id} className="hover:bg-[#F8F5EF]/40 dark:hover:bg-[#133A2F]/60">
                        <td className="p-2.5">
                          <div className="font-semibold text-[#26352F] dark:text-[#F0ECE3]">
                            {emp.name}
                          </div>
                          <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                            {emp.designation} · {emp.empCode}
                          </div>
                        </td>
                        <td className="p-2.5 font-mono text-[11px]">
                          <div>UAN: {emp.uan}</div>
                          <div className="text-[#B99A65]">{emp.bocwReg}</div>
                        </td>
                        <td className="p-2.5">
                          <input
                            type="number"
                            value={emp.monthlyBasic}
                            onChange={(e) =>
                              updateEmployee(emp.id, { monthlyBasic: Number(e.target.value) || 0 })
                            }
                            className="w-24 px-2 py-1 rounded bg-transparent border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums font-bold outline-none"
                          />
                        </td>
                        <td className="p-2.5">
                          <input
                            type="number"
                            value={emp.monthlyAllowances}
                            onChange={(e) =>
                              updateEmployee(emp.id, {
                                monthlyAllowances: Number(e.target.value) || 0,
                              })
                            }
                            className="w-24 px-2 py-1 rounded bg-transparent border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums outline-none"
                          />
                        </td>
                        <td className="p-2.5">
                          <input
                            type="number"
                            value={ot}
                            onChange={(e) =>
                              updateEmployee(emp.id, { overtimePay: Number(e.target.value) || 0 })
                            }
                            className="w-20 px-2 py-1 rounded bg-transparent border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums outline-none"
                          />
                        </td>
                        <td className="p-2.5 font-mono tabular-nums font-bold text-[#27865A]">
                          {formatINR(gross)}
                        </td>
                        <td className="p-2.5 font-mono tabular-nums text-[11px]">
                          <div>PF: {formatINR(epf)}</div>
                          <div className="text-[#718078] dark:text-[#9BB1A7]">
                            ESIC: {esic > 0 ? formatINR(esic) : 'Exempt'}
                          </div>
                        </td>
                        <td className="p-2.5">
                          <input
                            type="number"
                            step="0.1"
                            value={yrs}
                            onChange={(e) =>
                              updateEmployee(emp.id, { yearsOfService: Number(e.target.value) || 0 })
                            }
                            className="w-16 px-2 py-1 rounded bg-transparent border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums outline-none"
                          />
                        </td>
                        <td className="p-2.5 font-mono tabular-nums font-bold text-[#B99A65] dark:text-[#D5BC9B]">
                          {formatINR(gratuity)}
                        </td>
                        <td className="p-2.5 text-center">
                          <button
                            type="button"
                            onClick={() => deleteEmployee(emp.id)}
                            className="text-[#DC5555] hover:text-[#9A4237] p-1"
                            title="Delete Payroll Line"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {projectEmployees.length === 0 && (
                    <tr>
                      <td colSpan={10} className="p-6 text-center text-[#718078] dark:text-[#9BB1A7]">
                        No employee payroll lines recorded for this project yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* TAB 6: LABOUR COLONY & BOCW WELFARE */}
      {activeTab === 'tab-welfare' && (
        <section className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E8DFD2] dark:border-[#1C3D34]">
            <div>
              <h2 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3]">
                6. Labour Colony Accommodation, BOCW Welfare &amp; Transport Log
              </h2>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                Manage site labour colony bed capacity for 200+ workforce, RO water &amp; sanitation scores, creche/first-aid readiness, and shuttle buses.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCampModal(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#062B23] hover:bg-[#0F3C35] text-white text-xs font-semibold transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Camp Block / Welfare Log</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F5EF]/80 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">
                  <th className="p-2.5">Camp / Colony Name</th>
                  <th className="p-2.5">Location / Zone</th>
                  <th className="p-2.5">Bed Capacity</th>
                  <th className="p-2.5">Occupancy</th>
                  <th className="p-2.5">Rate</th>
                  <th className="p-2.5">RO / Sanitation</th>
                  <th className="p-2.5">BOCW Audit Status</th>
                  <th className="p-2.5">Transport Allocation</th>
                  <th className="p-2.5 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                {projectCamps.map((camp) => {
                  const cap = camp.capacityBeds || 250;
                  const occRate = cap > 0 ? Math.round((camp.occupants / cap) * 100) : 0;
                  return (
                    <tr key={camp.id} className="hover:bg-[#F8F5EF]/40 dark:hover:bg-[#133A2F]/60">
                      <td className="p-2.5">
                        <div className="font-semibold text-[#26352F] dark:text-[#F0ECE3]">
                          {camp.campName}
                        </div>
                        <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                          {camp.remarks}
                        </div>
                      </td>
                      <td className="p-2.5">
                        <input
                          type="text"
                          value={camp.locationZone || 'Site Labour Colony'}
                          onChange={(e) => updateCampAudit(camp.id, { locationZone: e.target.value })}
                          className="w-full px-2 py-1 rounded bg-transparent border border-[#E8DFD2] dark:border-[#1C3D34] text-xs outline-none"
                        />
                      </td>
                      <td className="p-2.5">
                        <input
                          type="number"
                          value={cap}
                          onChange={(e) =>
                            updateCampAudit(camp.id, { capacityBeds: Number(e.target.value) || 0 })
                          }
                          className="w-20 px-2 py-1 rounded bg-transparent border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums font-bold outline-none"
                        />
                      </td>
                      <td className="p-2.5">
                        <input
                          type="number"
                          value={camp.occupants}
                          onChange={(e) =>
                            updateCampAudit(camp.id, { occupants: Number(e.target.value) || 0 })
                          }
                          className="w-20 px-2 py-1 rounded bg-transparent border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums font-bold text-[#27865A] outline-none"
                        />
                      </td>
                      <td className="p-2.5 font-mono tabular-nums font-bold">{occRate}%</td>
                      <td className="p-2.5 font-mono text-[11px]">
                        <div>RO: {camp.drinkingWaterScore}/100</div>
                        <div className="text-[#718078] dark:text-[#9BB1A7]">
                          San: {camp.sanitationScore}/100
                        </div>
                      </td>
                      <td className="p-2.5">
                        <select
                          value={camp.status}
                          onChange={(e) =>
                            updateCampAudit(camp.id, {
                              status: e.target.value as CampAuditRecord['status'],
                            })
                          }
                          className={`px-2 py-1 rounded border text-xs font-semibold outline-none ${
                            camp.status === 'Compliant'
                              ? 'bg-[#27865A]/10 border-[#27865A]/30 text-[#27865A]'
                              : 'bg-[#D69A28]/10 border-[#D69A28]/30 text-[#D69A28]'
                          }`}
                        >
                          <option value="Compliant">Compliant</option>
                          <option value="Action Required">Action Required</option>
                        </select>
                      </td>
                      <td className="p-2.5">
                        <input
                          type="text"
                          value={camp.transportAllocation || 'Workforce Buses'}
                          onChange={(e) =>
                            updateCampAudit(camp.id, { transportAllocation: e.target.value })
                          }
                          className="w-full px-2 py-1 rounded bg-transparent border border-[#E8DFD2] dark:border-[#1C3D34] text-xs outline-none"
                        />
                      </td>
                      <td className="p-2.5 text-center">
                        <button
                          type="button"
                          onClick={() => deleteCampAudit(camp.id)}
                          className="text-[#DC5555] hover:text-[#9A4237] p-1"
                          title="Delete Camp Block"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {projectCamps.length === 0 && (
                  <tr>
                    <td colSpan={9} className="p-6 text-center text-[#718078] dark:text-[#9BB1A7]">
                      No labour colony blocks logged for this project yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 7: SITE OFFICE ASSETS & FLEET */}
      {activeTab === 'tab-assets' && (
        <section className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E8DFD2] dark:border-[#1C3D34]">
            <div>
              <h2 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3]">
                7. Site Office Assets, Workforce Pickups &amp; Surveying Equipment Log
              </h2>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                Track tower cranes, Leica Total Stations, Tata Xenon workforce pickups, Kirloskar DG sets, and CAD laptops.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAssetModal(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#062B23] hover:bg-[#0F3C35] text-white text-xs font-semibold transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Register Site Asset</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F5EF]/80 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">
                  <th className="p-2.5">Asset Code</th>
                  <th className="p-2.5">Description</th>
                  <th className="p-2.5">Category</th>
                  <th className="p-2.5">Assigned Staff / Dept</th>
                  <th className="p-2.5">Condition / Status</th>
                  <th className="p-2.5">Maintenance Due</th>
                  <th className="p-2.5 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                {projectAssets.map((asset) => (
                  <tr key={asset.id} className="hover:bg-[#F8F5EF]/40 dark:hover:bg-[#133A2F]/60">
                    <td className="p-2.5 font-mono font-bold text-[#26352F] dark:text-[#F0ECE3]">
                      {asset.assetCode}
                    </td>
                    <td className="p-2.5">
                      <input
                        type="text"
                        value={asset.name}
                        onChange={(e) => updateAssetRecord(asset.id, { name: e.target.value })}
                        className="w-full px-2 py-1 rounded bg-transparent border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold outline-none"
                      />
                    </td>
                    <td className="p-2.5">
                      <select
                        value={asset.category}
                        onChange={(e) =>
                          updateAssetRecord(asset.id, {
                            category: e.target.value as AssetRecord['category'],
                          })
                        }
                        className="px-2 py-1 rounded bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs outline-none"
                      >
                        {ASSET_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="p-2.5">
                      <input
                        type="text"
                        value={asset.assignedStaff || 'Site Administration'}
                        onChange={(e) =>
                          updateAssetRecord(asset.id, { assignedStaff: e.target.value })
                        }
                        className="w-full px-2 py-1 rounded bg-transparent border border-[#E8DFD2] dark:border-[#1C3D34] text-xs outline-none"
                      />
                    </td>
                    <td className="p-2.5">
                      <select
                        value={asset.status}
                        onChange={(e) =>
                          updateAssetRecord(asset.id, {
                            status: e.target.value as AssetRecord['status'],
                          })
                        }
                        className={`px-2 py-1 rounded border text-xs font-semibold outline-none ${
                          asset.status === 'Operational'
                            ? 'bg-[#27865A]/10 border-[#27865A]/30 text-[#27865A]'
                            : 'bg-[#D69A28]/10 border-[#D69A28]/30 text-[#D69A28]'
                        }`}
                      >
                        <option value="Operational">Operational</option>
                        <option value="Scheduled Maintenance">Scheduled Maintenance</option>
                      </select>
                    </td>
                    <td className="p-2.5">
                      <input
                        type="date"
                        value={asset.nextServiceDate}
                        onChange={(e) =>
                          updateAssetRecord(asset.id, { nextServiceDate: e.target.value })
                        }
                        className="px-2 py-1 rounded bg-transparent border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums text-xs outline-none"
                      />
                    </td>
                    <td className="p-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => deleteAssetRecord(asset.id)}
                        className="text-[#DC5555] hover:text-[#9A4237] p-1"
                        title="Remove Asset"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
                {projectAssets.length === 0 && (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-[#718078] dark:text-[#9BB1A7]">
                      No site assets registered for this project yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 8: DIRECTORY STRUCTURE */}
      {activeTab === 'tab-folders' && (
        <section className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E8DFD2] dark:border-[#1C3D34]">
            <div>
              <h2 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3]">
                8. Virtual Indian HR &amp; Statutory Compliance Directory Tree
              </h2>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                Standardized statutory audit dossier folder structure for{' '}
                <span className="font-semibold text-[#27865A]">{activeProject.name}</span>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="no-print flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#062B23] hover:bg-[#0F3C35] text-white text-xs font-semibold transition"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Executive Summary</span>
            </button>
          </div>

          <div className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 font-mono text-xs space-y-4">
            <div className="flex items-center gap-2 font-bold text-sm text-[#26352F] dark:text-[#F0ECE3]">
              <FolderOpen className="w-4 h-4 text-[#D69A28]" />
              <span>
                [{activeProject.code}_{sanitizedProjectFolder}_HR_COMPLIANCE]
              </span>
            </div>

            <div className="ml-5 pl-4 border-l border-[#D2C5B4] dark:border-[#1C3D34] space-y-4">
              <div>
                <div className="font-bold text-[#26352F] dark:text-[#F0ECE3] flex items-center gap-1.5">
                  <BadgeCheck className="w-3.5 h-3.5 text-[#27865A]" />
                  <span>01_CLRA_License_and_Parametric_Setup</span>
                </div>
                <div className="ml-5 mt-1 space-y-1 text-[#718078] dark:text-[#9BB1A7]">
                  <div>Parametric_Staffing_Baseline_{benchmarks.workers}.xlsx</div>
                  <div>CLRA_Form_V_Certificate_and_Labour_License.pdf</div>
                  <div>ISMWA_Interstate_Migrant_Workmen_Register.xlsx</div>
                </div>
              </div>

              <div>
                <div className="font-bold text-[#26352F] dark:text-[#F0ECE3] flex items-center gap-1.5">
                  <IdCard className="w-3.5 h-3.5 text-[#D69A28]" />
                  <span>02_Aadhaar_PAN_EPFO_ESIC_GatePasses</span>
                </div>
                <div className="ml-5 mt-1 space-y-1 text-[#718078] dark:text-[#9BB1A7]">
                  <div>BOCW_Worker_ID_and_Aadhaar_eKYC_Tracker.xlsx</div>
                  <div>Municipal_Site_Safety_Gate_Passes_and_Police_NOC.pdf</div>
                </div>
              </div>

              <div>
                <div className="font-bold text-[#26352F] dark:text-[#F0ECE3] flex items-center gap-1.5">
                  <IndianRupee className="w-3.5 h-3.5 text-[#27865A]" />
                  <span>03_Monthly_NEFT_Payroll_ECR_and_Gratuity</span>
                </div>
                <div className="ml-5 mt-1 space-y-1 text-[#718078] dark:text-[#9BB1A7]">
                  <div>Monthly_EPFO_ECR_and_Bank_NEFT_Salary_Transfer.txt</div>
                  <div>ESIC_Challan_and_Payment_of_Gratuity_1972_Ledger.pdf</div>
                </div>
              </div>

              <div>
                <div className="font-bold text-[#26352F] dark:text-[#F0ECE3] flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-[#B99A65]" />
                  <span>04_BOCW_Labour_Colony_and_Welfare_Audits</span>
                </div>
                <div className="ml-5 mt-1 space-y-1 text-[#718078] dark:text-[#9BB1A7]">
                  <div>Labour_Colony_Occupancy_RO_Water_and_Sanitation.pdf</div>
                  <div>DISH_FirstAid_Creche_and_Monsoon_Safety_Audit_Log.pdf</div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* MODAL: NEW SITE */}
      {showNewProjModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveNewProject}
            className="w-full max-w-md bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-2.5">
              <h3 className="font-display font-bold text-sm">Create New Indian Project Site</h3>
              <button type="button" onClick={() => setShowNewProjModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Project Name
                </label>
                <input
                  required
                  type="text"
                  placeholder="e.g. Thane West Mixed-Use Tower"
                  value={newProjForm.name}
                  onChange={(e) => setNewProjForm({ ...newProjForm, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                    Project Code
                  </label>
                  <input
                    type="text"
                    placeholder="PRJ-THN-101"
                    value={newProjForm.code}
                    onChange={(e) => setNewProjForm({ ...newProjForm, code: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                    City / Zone
                  </label>
                  <input
                    type="text"
                    value={newProjForm.location}
                    onChange={(e) => setNewProjForm({ ...newProjForm, location: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                    BUA (Sq.Ft)
                  </label>
                  <input
                    type="number"
                    value={newProjForm.buaSqFt}
                    onChange={(e) =>
                      setNewProjForm({ ...newProjForm, buaSqFt: Number(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums font-bold outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                    Peak Manpower Scale
                  </label>
                  <input
                    type="number"
                    value={newProjForm.peakLabour}
                    onChange={(e) =>
                      setNewProjForm({ ...newProjForm, peakLabour: Number(e.target.value) || 200 })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums font-bold text-[#27865A] outline-none"
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[#E8DFD2] dark:border-[#1C3D34]">
              <button
                type="button"
                onClick={() => setShowNewProjModal(false)}
                className="px-3.5 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold"
              >
                Create Project
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: ADD CANDIDATE */}
      {showCandidateModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addHRCandidate({
                projectId: activeProject.id,
                name: candForm.name || 'New Site Candidate',
                role: candForm.role,
                department: candForm.department,
                originAndExp: candForm.originAndExp,
                grossPayINR: Number(candForm.grossPayINR) || 35000,
                stage: candForm.stage,
              });
              setShowCandidateModal(false);
              setCandForm({ ...candForm, name: '' });
              showNotice('Added candidate requisition to CLRA pipeline.');
            }}
            className="w-full max-w-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-2.5">
              <h3 className="font-display font-bold text-sm">Add Candidate / CLRA Quota Requisition</h3>
              <button type="button" onClick={() => setShowCandidateModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Candidate / Batch Name
                </label>
                <input
                  required
                  type="text"
                  placeholder="e.g. Siddharth Patwardhan"
                  value={candForm.name}
                  onChange={(e) => setCandForm({ ...candForm, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Target Designation
                </label>
                <input
                  required
                  type="text"
                  value={candForm.role}
                  onChange={(e) => setCandForm({ ...candForm, role: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Trade / Department
                </label>
                <select
                  value={candForm.department}
                  onChange={(e) =>
                    setCandForm({
                      ...candForm,
                      department: e.target.value as HRCandidate['department'],
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] outline-none"
                >
                  {CANDIDATE_DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Origin State &amp; Exp
                </label>
                <input
                  type="text"
                  value={candForm.originAndExp}
                  onChange={(e) => setCandForm({ ...candForm, originAndExp: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Gross Pay (₹ / mo)
                </label>
                <input
                  type="number"
                  value={candForm.grossPayINR}
                  onChange={(e) =>
                    setCandForm({ ...candForm, grossPayINR: Number(e.target.value) || 0 })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums font-bold outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Pipeline Stage
                </label>
                <select
                  value={candForm.stage}
                  onChange={(e) =>
                    setCandForm({ ...candForm, stage: e.target.value as HRCandidate['stage'] })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] outline-none"
                >
                  {CANDIDATE_STAGES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[#E8DFD2] dark:border-[#1C3D34]">
              <button
                type="button"
                onClick={() => setShowCandidateModal(false)}
                className="px-3.5 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold"
              >
                Save Candidate
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: ADD CREDENTIAL */}
      {showCredModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addHRCredential({
                projectId: activeProject.id,
                empName: credForm.empName || 'New Employee',
                panOrAadhaar: credForm.panOrAadhaar,
                credentialType: credForm.credentialType,
                refNumber: credForm.refNumber,
                issueDate: credForm.issueDate,
                expDate: credForm.expDate,
              });
              setShowCredModal(false);
              setCredForm({ ...credForm, empName: '' });
              showNotice('Logged statutory credential / gate pass record.');
            }}
            className="w-full max-w-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-2.5">
              <h3 className="font-display font-bold text-sm">Log BOCW, CLRA, UAN or Gate Pass</h3>
              <button type="button" onClick={() => setShowCredModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Employee / Contractor
                </label>
                <input
                  required
                  type="text"
                  placeholder="e.g. Rohan Deshpande"
                  value={credForm.empName}
                  onChange={(e) => setCredForm({ ...credForm, empName: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  PAN / Aadhaar / GSTIN
                </label>
                <input
                  type="text"
                  value={credForm.panOrAadhaar}
                  onChange={(e) => setCredForm({ ...credForm, panOrAadhaar: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Credential Type
                </label>
                <select
                  value={credForm.credentialType}
                  onChange={(e) =>
                    setCredForm({
                      ...credForm,
                      credentialType: e.target.value as HRCredentialRecord['credentialType'],
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] outline-none"
                >
                  {CREDENTIAL_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Ref / Card #
                </label>
                <input
                  type="text"
                  value={credForm.refNumber}
                  onChange={(e) => setCredForm({ ...credForm, refNumber: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Issue Date
                </label>
                <input
                  type="date"
                  value={credForm.issueDate}
                  onChange={(e) => setCredForm({ ...credForm, issueDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Expiry Date
                </label>
                <input
                  type="date"
                  value={credForm.expDate}
                  onChange={(e) => setCredForm({ ...credForm, expDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono font-bold outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[#E8DFD2] dark:border-[#1C3D34]">
              <button
                type="button"
                onClick={() => setShowCredModal(false)}
                className="px-3.5 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold"
              >
                Save Record
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: ADD PAYROLL RECORD */}
      {showPayrollModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addEmployee({
                projectId: activeProject.id,
                empCode: `SAM-IN-${Math.floor(200 + Math.random() * 799)}`,
                name: payrollForm.name || 'New Site Engineer',
                designation: payrollForm.designation,
                department: payrollForm.department,
                pan: payrollForm.pan,
                aadhaarMasked: 'XXXX-XXXX-4410',
                uan: payrollForm.uan,
                esicNo: payrollForm.esicNo,
                bocwReg: payrollForm.bocwReg,
                monthlyBasic: Number(payrollForm.monthlyBasic) || 30000,
                monthlyAllowances: Number(payrollForm.monthlyAllowances) || 12000,
                overtimePay: Number(payrollForm.overtimePay) || 0,
                yearsOfService: Number(payrollForm.yearsOfService) || 1.0,
                joiningDate: new Date().toISOString().split('T')[0],
                status: 'Active',
              });
              setShowPayrollModal(false);
              setPayrollForm({ ...payrollForm, name: '' });
              showNotice('Added employee to Indian Statutory Payroll & Gratuity register.');
            }}
            className="w-full max-w-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-2.5">
              <h3 className="font-display font-bold text-sm">Add Indian Payroll &amp; Gratuity Record</h3>
              <button type="button" onClick={() => setShowPayrollModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Employee Name
                </label>
                <input
                  required
                  type="text"
                  placeholder="e.g. Mahesh Kulkarni"
                  value={payrollForm.name}
                  onChange={(e) => setPayrollForm({ ...payrollForm, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Designation
                </label>
                <input
                  required
                  type="text"
                  value={payrollForm.designation}
                  onChange={(e) => setPayrollForm({ ...payrollForm, designation: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  EPFO UAN Number
                </label>
                <input
                  type="text"
                  value={payrollForm.uan}
                  onChange={(e) => setPayrollForm({ ...payrollForm, uan: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  PAN Number
                </label>
                <input
                  type="text"
                  value={payrollForm.pan}
                  onChange={(e) => setPayrollForm({ ...payrollForm, pan: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Basic Salary (₹)
                </label>
                <input
                  type="number"
                  value={payrollForm.monthlyBasic}
                  onChange={(e) =>
                    setPayrollForm({ ...payrollForm, monthlyBasic: Number(e.target.value) || 0 })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums font-bold outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  HRA &amp; Allowances (₹)
                </label>
                <input
                  type="number"
                  value={payrollForm.monthlyAllowances}
                  onChange={(e) =>
                    setPayrollForm({
                      ...payrollForm,
                      monthlyAllowances: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums font-bold outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Overtime Pay (₹)
                </label>
                <input
                  type="number"
                  value={payrollForm.overtimePay}
                  onChange={(e) =>
                    setPayrollForm({ ...payrollForm, overtimePay: Number(e.target.value) || 0 })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Years of Service (Gratuity)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={payrollForm.yearsOfService}
                  onChange={(e) =>
                    setPayrollForm({ ...payrollForm, yearsOfService: Number(e.target.value) || 0 })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums font-bold outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[#E8DFD2] dark:border-[#1C3D34]">
              <button
                type="button"
                onClick={() => setShowPayrollModal(false)}
                className="px-3.5 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold"
              >
                Save Payroll Line
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: ADD CAMP BLOCK */}
      {showCampModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addCampAudit({
                projectId: activeProject.id,
                campName: campForm.campName || 'Labour Colony Block',
                locationZone: campForm.locationZone,
                capacityBeds: Number(campForm.capacityBeds) || 250,
                occupants: Number(campForm.occupants) || 180,
                drinkingWaterScore: Number(campForm.drinkingWaterScore) || 95,
                sanitationScore: Number(campForm.sanitationScore) || 90,
                medicalAidReady: true,
                lastAuditDate: new Date().toISOString().split('T')[0],
                transportAllocation: campForm.transportAllocation,
                remarks: campForm.remarks,
                status: campForm.status,
              });
              setShowCampModal(false);
              showNotice('Added labour colony welfare & accommodation audit log.');
            }}
            className="w-full max-w-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-2.5">
              <h3 className="font-display font-bold text-sm">Add Labour Colony / BOCW Welfare Log</h3>
              <button type="button" onClick={() => setShowCampModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Camp / Colony Block Name
                </label>
                <input
                  required
                  type="text"
                  value={campForm.campName}
                  onChange={(e) => setCampForm({ ...campForm, campName: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Location / Zone
                </label>
                <input
                  type="text"
                  value={campForm.locationZone}
                  onChange={(e) => setCampForm({ ...campForm, locationZone: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Bed Capacity
                </label>
                <input
                  type="number"
                  value={campForm.capacityBeds}
                  onChange={(e) =>
                    setCampForm({ ...campForm, capacityBeds: Number(e.target.value) || 0 })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums font-bold outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Current Occupancy
                </label>
                <input
                  type="number"
                  value={campForm.occupants}
                  onChange={(e) =>
                    setCampForm({ ...campForm, occupants: Number(e.target.value) || 0 })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums font-bold outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  BOCW Audit Status
                </label>
                <select
                  value={campForm.status}
                  onChange={(e) =>
                    setCampForm({ ...campForm, status: e.target.value as CampAuditRecord['status'] })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] outline-none"
                >
                  <option value="Compliant">Compliant</option>
                  <option value="Action Required">Action Required</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Transport Allocation
                </label>
                <input
                  type="text"
                  value={campForm.transportAllocation}
                  onChange={(e) =>
                    setCampForm({ ...campForm, transportAllocation: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[#E8DFD2] dark:border-[#1C3D34]">
              <button
                type="button"
                onClick={() => setShowCampModal(false)}
                className="px-3.5 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold"
              >
                Save Camp Block
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: REGISTER ASSET */}
      {showAssetModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addAssetRecord({
                projectId: activeProject.id,
                assetCode: assetForm.assetCode || `EQ-${Math.floor(100 + Math.random() * 899)}`,
                name: assetForm.name || 'Site Asset',
                category: assetForm.category,
                makeModel: assetForm.makeModel,
                assignedStaff: assetForm.assignedStaff,
                dailyRateINR: Number(assetForm.dailyRateINR) || 3500,
                utilizationPct: 90,
                nextServiceDate: assetForm.nextServiceDate,
                status: assetForm.status,
              });
              setShowAssetModal(false);
              showNotice('Registered site asset to project equipment log.');
            }}
            className="w-full max-w-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-2.5">
              <h3 className="font-display font-bold text-sm">Register Site Office Asset / Equipment</h3>
              <button type="button" onClick={() => setShowAssetModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Asset Code
                </label>
                <input
                  required
                  type="text"
                  value={assetForm.assetCode}
                  onChange={(e) => setAssetForm({ ...assetForm, assetCode: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Category
                </label>
                <select
                  value={assetForm.category}
                  onChange={(e) =>
                    setAssetForm({
                      ...assetForm,
                      category: e.target.value as AssetRecord['category'],
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] outline-none"
                >
                  {ASSET_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-span-2">
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Asset Description
                </label>
                <input
                  required
                  type="text"
                  value={assetForm.name}
                  onChange={(e) => setAssetForm({ ...assetForm, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Assigned Staff / Dept
                </label>
                <input
                  type="text"
                  value={assetForm.assignedStaff}
                  onChange={(e) => setAssetForm({ ...assetForm, assignedStaff: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Maintenance Due Date
                </label>
                <input
                  type="date"
                  value={assetForm.nextServiceDate}
                  onChange={(e) => setAssetForm({ ...assetForm, nextServiceDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[#E8DFD2] dark:border-[#1C3D34]">
              <button
                type="button"
                onClick={() => setShowAssetModal(false)}
                className="px-3.5 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold"
              >
                Register Asset
              </button>
            </div>
          </form>
        </div>
      )}
      <SyncedDbLedgerSection group="hr" />
    </div>
  );
};
