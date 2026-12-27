import React, { useState, useEffect, useRef, useMemo } from 'react';
import Chart from 'chart.js/auto';
import {
  Plus,
  X,
  Download,
  CheckCircle2,
  FolderTree,
  Ruler,
  HelpCircle,
  Package,
  Stamp,
  Settings,
  BarChart3,
  Trash2,
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { ImportButton } from '../import/ImportButton';
import { exportToExcel } from '../../utils/formatters';
import { getIndiaProjectStandards } from '../../utils/indiaSiteStandards';

type EngTab =
  | 'dashboard'
  | 'drawings'
  | 'shopdrawings'
  | 'rfis'
  | 'submittals'
  | 'nocs'
  | 'settings';

interface MasterDrawingRow {
  id: string;
  projectId: string;
  number: string;
  disc: string;
  title: string;
  rev: 'Rev A' | 'Rev B' | 'Rev 0' | 'AFC' | 'GFC' | 'As-Built';
  status: 'Approved (IFC/GFC)' | 'Under Review (S2)' | 'Revision Required' | 'Superseded';
  ref: string;
  date: string;
}

interface BBSRow {
  id: string;
  projectId: string;
  code: string;
  elem: string;
  bbs: string;
  prep: string;
  internalReview: 'Checked & Verified' | 'Pending Review';
  consultantCode: 'Code A - Approved' | 'Code B - Approved as Noted' | 'Code C - Revise & Resubmit';
}

interface AuthorityNOCRow {
  id: string;
  projectId: string;
  authority: string;
  desc: string;
  refNo: string;
  issueDate: string;
  expiryDate: string;
  status: 'Active / Cleared' | 'Renewal Due' | 'Under Scrutiny';
}

interface ExtraSubmittalRow {
  id: string;
  projectId: string;
  submittalNo: string;
  material: string;
  brandManufacturer: string;
  isStandard: string;
  submittedDate: string;
  consultantCode: 'Code A - Approved' | 'Code B - Approved as Noted' | 'Code C - Revise & Resubmit' | 'Pending Review';
}

interface EngExtrasState {
  drawings: Record<string, MasterDrawingRow[]>;
  bbsRows: Record<string, BBSRow[]>;
  nocs: Record<string, AuthorityNOCRow[]>;
  extraSubmittals: ExtraSubmittalRow[];
  rfiStatusOverrides: Record<string, 'Open - Critical' | 'Responded' | 'Closed'>;
}

export const EngineeringTechnicalWorkspace: React.FC = () => {
  const { activeProject, shopDrawings, rfis, submittals, addRFI, theme } = useERP();
  const std = useMemo(() => getIndiaProjectStandards(activeProject), [activeProject]);

  const [activeTab, setActiveTab] = useState<EngTab>('dashboard');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [engState, setEngState] = useState<EngExtrasState>({
    drawings: {},
    bbsRows: {},
    nocs: {},
    extraSubmittals: [],
    rfiStatusOverrides: {},
  });

  useEffect(() => {
    try {
      localStorage.removeItem('sams_india_eng_tech_v1');
    } catch {
      // ignore
    }
  }, []);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3200);
  };

  // Seed Indian Master Drawings per project
  const projMasterDrawings = useMemo<MasterDrawingRow[]>(() => {
    if (engState.drawings[activeProject.id]) return engState.drawings[activeProject.id];
    const consShort = activeProject.consultant.split(' ')[0].toUpperCase();
    return [
      { id: 'D1', projectId: activeProject.id, number: 'A-00-01', disc: 'Architectural (A)', title: 'Cover Sheet, Drawing Index & Site Key Plan', rev: 'GFC', status: 'Approved (IFC/GFC)', ref: `${consShort}-ARCH-01`, date: '2026-01-12' },
      { id: 'D2', projectId: activeProject.id, number: 'A-01-02', disc: 'Architectural (A)', title: 'Ground & Podium General Arrangement Layout', rev: 'GFC', status: 'Approved (IFC/GFC)', ref: `${consShort}-ARCH-02`, date: '2026-01-22' },
      { id: 'D3', projectId: activeProject.id, number: 'S-00-01', disc: 'Structural (S)', title: 'IS 456 Structural Design Basis & General Notes', rev: 'GFC', status: 'Approved (IFC/GFC)', ref: `${consShort}-STR-01`, date: '2026-01-18' },
      { id: 'D4', projectId: activeProject.id, number: 'S-01-05', disc: 'Structural (S)', title: 'Raft Foundation & Pile Cap Rebar Detailing', rev: 'GFC', status: 'Approved (IFC/GFC)', ref: `${consShort}-STR-05`, date: '2026-02-04' },
      { id: 'D5', projectId: activeProject.id, number: 'S-12-01', disc: 'Structural (S)', title: 'Level 12 Core Wall, Beams & Slab Framing Plan', rev: 'Rev 0', status: 'Under Review (S2)', ref: `${consShort}-STR-12`, date: '2026-10-18' },
      { id: 'D6', projectId: activeProject.id, number: 'P-01-01', disc: 'Plumbing (P)', title: 'NBC Part 9 Domestic Water & Drainage Riser Schematic', rev: 'Rev B', status: 'Under Review (S2)', ref: `${consShort}-PLU-01`, date: '2026-10-24' },
      { id: 'D7', projectId: activeProject.id, number: 'M-01-01', disc: 'Mechanical/HVAC (M)', title: 'Chilled Water Pipe Routing & AHU Schedule', rev: 'GFC', status: 'Approved (IFC/GFC)', ref: `${consShort}-HVAC-01`, date: '2026-03-14' },
      { id: 'D8', projectId: activeProject.id, number: 'E-01-01', disc: 'Electrical (E)', title: `${std.powerUtility.split(' ')[0]} HT Single-Line Diagram & Substation`, rev: 'GFC', status: 'Approved (IFC/GFC)', ref: `${consShort}-ELC-01`, date: '2026-03-20' },
      { id: 'D9', projectId: activeProject.id, number: 'F-01-01', disc: 'Fire & Life Safety (F)', title: 'NBC Part 4 Fire Pump Room & Wet Riser Layout', rev: 'GFC', status: 'Approved (IFC/GFC)', ref: `${consShort}-FIRE-01`, date: '2026-03-25' },
      { id: 'D10', projectId: activeProject.id, number: 'MEP-CC-01', disc: 'MEP Coordination', title: 'Basement Coordinated Clash-Free Services Layout', rev: 'GFC', status: 'Approved (IFC/GFC)', ref: `${consShort}-MEP-01`, date: '2026-04-08' },
    ];
  }, [engState.drawings, activeProject, std]);

  const projBBSRows = useMemo<BBSRow[]>(() => {
    if (engState.bbsRows[activeProject.id]) return engState.bbsRows[activeProject.id];
    const fromErp: BBSRow[] = shopDrawings
      .filter((s) => s.projectId === activeProject.id)
      .map((s) => ({
        id: s.id,
        projectId: s.projectId,
        code: s.drawingNo,
        elem: s.title,
        bbs: `BBS-${s.drawingNo.slice(-5)} (${s.discipline})`,
        prep: "SAM'S Technical Cell",
        internalReview: 'Checked & Verified',
        consultantCode:
          s.status === 'Code A - Approved'
            ? 'Code A - Approved'
            : s.status === 'Code B - Approved w/ Comments'
            ? 'Code B - Approved as Noted'
            : 'Code C - Revise & Resubmit',
      }));
    if (fromErp.length > 0) return fromErp;
    return [
      {
        id: `${activeProject.id}-BBS-1`,
        projectId: activeProject.id,
        code: `SD-${activeProject.code}-RCC-01`,
        elem: `${activeProject.siteMetrics.primaryLabel} Rebar & Couplers`,
        bbs: 'BBS-RCC-L12-01 (Fe 550D)',
        prep: "SAM'S Structural Cell",
        internalReview: 'Checked & Verified',
        consultantCode: 'Code A - Approved',
      },
      {
        id: `${activeProject.id}-BBS-2`,
        projectId: activeProject.id,
        code: `SD-${activeProject.code}-MEP-02`,
        elem: 'Core Slab Fire & Plumbing Sleeves',
        bbs: 'MEP-SLEEVE-PKG-02',
        prep: 'MEP Engineering Cell',
        internalReview: 'Checked & Verified',
        consultantCode: 'Code B - Approved as Noted',
      },
    ];
  }, [engState.bbsRows, shopDrawings, activeProject]);

  const projRFIs = useMemo(() => {
    const existing = rfis.filter((r) => r.projectId === activeProject.id);
    const list =
      existing.length > 0
        ? existing
        : [
            {
              id: `${activeProject.id}-RFI-1`,
              projectId: activeProject.id,
              rfiNo: `RFI-${activeProject.code}-STR-045`,
              subject: 'Beam-column shear link spacing at Grid B-4 transfer zone (IS 13920)',
              discipline: 'Structural',
              raisedBy: 'Eng. Anil Deshpande',
              assignedTo: activeProject.consultant,
              dueDate: '2026-11-24',
              status: 'Open - Critical' as const,
            },
            {
              id: `${activeProject.id}-RFI-2`,
              projectId: activeProject.id,
              rfiNo: `RFI-${activeProject.code}-MEP-018`,
              subject: 'Chilled water header clearance at Basement 1 drop beam',
              discipline: 'MEP',
              raisedBy: 'Eng. Raghavendra Rao',
              assignedTo: activeProject.consultant,
              dueDate: '2026-11-15',
              status: 'Closed' as const,
            },
          ];
    return list.map((r) => ({
      ...r,
      status: engState.rfiStatusOverrides[r.id] || r.status,
    }));
  }, [rfis, activeProject, engState.rfiStatusOverrides]);

  const projSubmittals = useMemo<ExtraSubmittalRow[]>(() => {
    const fromErp: ExtraSubmittalRow[] = submittals
      .filter((s) => s.projectId === activeProject.id)
      .map((s) => ({
        id: s.id,
        projectId: s.projectId,
        submittalNo: s.submittalNo,
        material: s.material,
        brandManufacturer: s.brandManufacturer,
        isStandard: s.isStandard,
        submittedDate: '2026-10-12',
        consultantCode: s.status === 'Approved' ? 'Code A - Approved' : 'Pending Review',
      }));
    const added = engState.extraSubmittals.filter((s) => s.projectId === activeProject.id);
    if (fromErp.length + added.length > 0) return [...added, ...fromErp];
    return [
      {
        id: `${activeProject.id}-SUB-1`,
        projectId: activeProject.id,
        submittalNo: `MAT-SUB-${activeProject.code}-01`,
        material: 'TMT Reinforcement Steel Bars Grade Fe 550D',
        brandManufacturer: std.steelBrand,
        isStandard: 'IS 1786:2008',
        submittedDate: '2026-09-15',
        consultantCode: 'Code A - Approved',
      },
      {
        id: `${activeProject.id}-SUB-2`,
        projectId: activeProject.id,
        submittalNo: `MAT-SUB-${activeProject.code}-02`,
        material: 'M50 / M60 Ready-Mix Concrete w/ Fly Ash & Microsilica',
        brandManufacturer: std.rmcSupplier,
        isStandard: 'IS 456:2000 & IS 10262',
        submittedDate: '2026-09-28',
        consultantCode: 'Code A - Approved',
      },
      {
        id: `${activeProject.id}-SUB-3`,
        projectId: activeProject.id,
        submittalNo: `MAT-SUB-${activeProject.code}-03`,
        material: 'Fire Pump Set (Main Electrical + Diesel + Jockey)',
        brandManufacturer: 'Kirloskar / Mather+Platt India',
        isStandard: 'NBC India 2016 Part 4',
        submittedDate: '2026-11-02',
        consultantCode: 'Pending Review',
      },
    ];
  }, [submittals, engState.extraSubmittals, activeProject, std]);

  const projNOCs = useMemo<AuthorityNOCRow[]>(() => {
    if (engState.nocs[activeProject.id]) return engState.nocs[activeProject.id];
    return [
      {
        id: 'N1',
        projectId: activeProject.id,
        authority: std.municipalBody,
        desc: 'Intimation of Disapproval (IOD) & Commencement Certificate (CC)',
        refNo: std.permitNumber,
        issueDate: '2025-11-14',
        expiryDate: '2027-11-14',
        status: 'Active / Cleared',
      },
      {
        id: 'N2',
        projectId: activeProject.id,
        authority: std.fireAuthority,
        desc: 'Provisional Fire & Life Safety NOC (High-Rise NBC Part 4)',
        refNo: std.fireNocNumber,
        issueDate: '2026-02-02',
        expiryDate: '2027-02-01',
        status: 'Active / Cleared',
      },
      {
        id: 'N3',
        projectId: activeProject.id,
        authority: std.powerUtility,
        desc: 'HT Substation & Transformer Bay Technical Feasibility NOC',
        refNo: std.utilityNocNumber,
        issueDate: '2026-03-18',
        expiryDate: '2027-03-18',
        status: 'Active / Cleared',
      },
      {
        id: 'N4',
        projectId: activeProject.id,
        authority: std.pollutionBoard,
        desc: 'Consent to Establish (CTE) & C&D Waste Dust Mitigation Plan',
        refNo: `PCB-CTE-${activeProject.code}-402`,
        issueDate: '2026-01-08',
        expiryDate: '2026-12-31',
        status: 'Renewal Due',
      },
    ];
  }, [engState.nocs, activeProject, std]);

  // KPI metrics
  const approvedDwgs = projMasterDrawings.filter((d) => d.status === 'Approved (IFC/GFC)').length;
  const reviewDwgs = projMasterDrawings.filter((d) => d.status !== 'Approved (IFC/GFC)').length;
  const openRFIsCount = projRFIs.filter((r) => r.status !== 'Closed').length;
  const pendingSubsCount = projSubmittals.filter((s) => s.consultantCode === 'Pending Review' || s.consultantCode.includes('Code C')).length;
  const clearedNocsPct = projNOCs.length > 0 ? Math.round((projNOCs.filter((n) => n.status === 'Active / Cleared').length / projNOCs.length) * 100) : 100;

  // Charts
  const discChartRef = useRef<HTMLCanvasElement>(null);
  const statusChartRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (activeTab !== 'dashboard') return;
    const isDark = theme === 'dark';
    const textCol = isDark ? '#9BB1A7' : '#718078';
    const gridCol = isDark ? '#1C3D34' : '#E8DFD2';

    let dChart: Chart | null = null;
    let sChart: Chart | null = null;

    if (discChartRef.current) {
      const discMap: Record<string, number> = {};
      projMasterDrawings.forEach((d) => {
        const key = d.disc.split(' ')[0];
        discMap[key] = (discMap[key] || 0) + 1;
      });
      dChart = new Chart(discChartRef.current, {
        type: 'bar',
        data: {
          labels: Object.keys(discMap),
          datasets: [
            {
              label: 'Drawings Count',
              data: Object.values(discMap),
              backgroundColor: '#062B23',
              borderRadius: 6,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { ticks: { color: textCol, font: { size: 10 } }, grid: { display: false } },
            y: { beginAtZero: true, ticks: { color: textCol, stepSize: 1 }, grid: { color: gridCol } },
          },
        },
      });
    }

    if (statusChartRef.current) {
      const counts = {
        'Approved (IFC/GFC)': projMasterDrawings.filter((d) => d.status === 'Approved (IFC/GFC)').length,
        'Under Review (S2)': projMasterDrawings.filter((d) => d.status === 'Under Review (S2)').length,
        'Revision Required': projMasterDrawings.filter((d) => d.status === 'Revision Required').length,
        Superseded: projMasterDrawings.filter((d) => d.status === 'Superseded').length,
      };
      sChart = new Chart(statusChartRef.current, {
        type: 'doughnut',
        data: {
          labels: Object.keys(counts),
          datasets: [
            {
              data: Object.values(counts),
              backgroundColor: ['#27865A', '#D69A28', '#DC5555', '#B99A65'],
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

    return () => {
      dChart?.destroy();
      sChart?.destroy();
    };
  }, [activeTab, projMasterDrawings, theme]);

  // Modals state
  const [showDwgModal, setShowDwgModal] = useState(false);
  const [dwgForm, setDwgForm] = useState<Omit<MasterDrawingRow, 'id' | 'projectId'>>({
    number: 'S-14-02',
    disc: 'Structural (S)',
    title: 'Level 14 Shear Wall & Coupling Beam Schedule',
    rev: 'Rev 0',
    status: 'Under Review (S2)',
    ref: `${activeProject.consultant.split(' ')[0].toUpperCase()}-STR-14`,
    date: '2026-11-18',
  });

  const [showBBSModal, setShowBBSModal] = useState(false);
  const [bbsForm, setBbsForm] = useState<Omit<BBSRow, 'id' | 'projectId'>>({
    code: 'SD-RCC-L13-02',
    elem: 'Level 13 Columns & Core Shear Walls',
    bbs: 'BBS-L13-COL-02 (Fe 550D)',
    prep: "SAM'S Technical Cell",
    internalReview: 'Checked & Verified',
    consultantCode: 'Code A - Approved',
  });

  const [showRFIModal, setShowRFIModal] = useState(false);
  const [rfiForm, setRfiForm] = useState({
    subject: '',
    discipline: `Structural (${activeProject.consultant.split(' ')[0]})`,
    raisedBy: 'Eng. Anil Deshpande',
    assignedTo: activeProject.consultant,
    dueDate: '2026-11-28',
  });

  const [showSubModal, setShowSubModal] = useState(false);
  const [subForm, setSubForm] = useState<Omit<ExtraSubmittalRow, 'id' | 'projectId'>>({
    submittalNo: 'MAT-SUB-IND-018',
    material: 'AAC Autoclaved Aerated Concrete Blocks (600x200x200mm)',
    brandManufacturer: 'Ultratech Xtralite / Siporex India',
    isStandard: 'IS 2185 (Part 3)',
    submittedDate: '2026-11-18',
    consultantCode: 'Code A - Approved',
  });

  const [showNOCModal, setShowNOCModal] = useState(false);
  const [nocForm, setNocForm] = useState<Omit<AuthorityNOCRow, 'id' | 'projectId'>>({
    authority: std.municipalBody,
    desc: 'Night Concrete Pouring & Transit Mixer Entry Permission',
    refNo: `${std.municipalShort.replace(/\s+/g, '')}-NP-2026-119`,
    issueDate: '2026-11-01',
    expiryDate: '2027-04-30',
    status: 'Active / Cleared',
  });

  const updateProjectDrawings = (updater: (rows: MasterDrawingRow[]) => MasterDrawingRow[]) => {
    setEngState((prev) => ({
      ...prev,
      drawings: {
        ...prev.drawings,
        [activeProject.id]: updater(projMasterDrawings),
      },
    }));
  };

  const TABS: Array<{ id: EngTab; label: string; icon: React.ReactNode }> = [
    { id: 'dashboard', label: '1. Eng. Dashboard', icon: <BarChart3 className="w-3.5 h-3.5" /> },
    { id: 'drawings', label: '2. Master Drawing Register', icon: <FolderTree className="w-3.5 h-3.5" /> },
    { id: 'shopdrawings', label: '3. Shop Drawings & BBS', icon: <Ruler className="w-3.5 h-3.5" /> },
    { id: 'rfis', label: '4. Technical RFIs', icon: <HelpCircle className="w-3.5 h-3.5" /> },
    { id: 'submittals', label: '5. Material Submittals', icon: <Package className="w-3.5 h-3.5" /> },
    { id: 'nocs', label: '6. Indian Authority NOCs', icon: <Stamp className="w-3.5 h-3.5" /> },
    { id: 'settings', label: '7. Engineering Standards', icon: <Settings className="w-3.5 h-3.5" /> },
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
            Engineering &amp; Technical Control — {activeProject.name}
          </h1>
          <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
            Master Drawings (GFC/IFC) · Rebar BBS · RFIs ({activeProject.consultant}) · IS Code Submittals · {std.municipalShort} NOCs
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ImportButton
            entityOptions={['engineering_documents']}
            label="Import Drawings / Docs"
            moduleTitle="Engineering & Technical"
            rbacModuleKey="engineering"
            variant="compact"
          />
          <button
            onClick={() => setShowRFIModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold hover:bg-[#0E3A32]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Raise Technical RFI</span>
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

      {/* 1. ENG DASHBOARD */}
      {activeTab === 'dashboard' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
            <div className={`${cardCls} p-4`}>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">Total Drawings</div>
              <div className="font-mono text-2xl font-bold mt-1 tabular-nums">{projMasterDrawings.length}</div>
              <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-0.5">All Disciplines</div>
            </div>
            <div className={`${cardCls} p-4`}>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">Approved GFC/IFC</div>
              <div className="font-mono text-2xl font-bold text-[#27865A] mt-1 tabular-nums">{approvedDwgs}</div>
              <div className="text-[11px] text-[#27865A] mt-0.5">Site Release Ready</div>
            </div>
            <div className={`${cardCls} p-4`}>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">Pending Consultant</div>
              <div className="font-mono text-2xl font-bold text-[#D69A28] mt-1 tabular-nums">{reviewDwgs}</div>
              <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-0.5">Under Review (S2)</div>
            </div>
            <div className={`${cardCls} p-4`}>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">Open RFIs</div>
              <div className="font-mono text-2xl font-bold text-[#DC5555] mt-1 tabular-nums">{openRFIsCount}</div>
              <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-0.5">Technical Queries</div>
            </div>
            <div className={`${cardCls} p-4`}>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">Pending Submittals</div>
              <div className="font-mono text-2xl font-bold text-[#B99A65] mt-1 tabular-nums">{pendingSubsCount}</div>
              <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-0.5">IS Datasheets</div>
            </div>
            <div className={`${cardCls} p-4`}>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">Authority NOCs</div>
              <div className="font-mono text-2xl font-bold text-[#27865A] mt-1 tabular-nums">{clearedNocsPct}%</div>
              <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-0.5">{std.municipalShort} Cleared</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className={`lg:col-span-2 ${cardCls} p-5`}>
              <div className="flex justify-between items-center mb-3">
                <h3 className="font-display text-sm font-bold">Drawing Package Breakdown by Discipline</h3>
                <span className="font-mono text-[11px] text-[#B99A65]">Master Register</span>
              </div>
              <div className="h-64">
                <canvas ref={discChartRef} />
              </div>
            </div>
            <div className={`${cardCls} p-5`}>
              <div className="flex justify-between items-center mb-3">
                <h3 className="font-display text-sm font-bold">Drawing Status Distribution</h3>
                <span className="font-mono text-[11px] text-[#27865A]">GFC / Review</span>
              </div>
              <div className="h-64">
                <canvas ref={statusChartRef} />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. MASTER DRAWING REGISTER */}
      {activeTab === 'drawings' && (
        <div className={`${cardCls} overflow-hidden`}>
          <div className="px-5 py-3.5 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold">Master Drawing &amp; Revision Register (Live Editable)</h3>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                Architectural, Structural (IS 456), MEP, and Fire Safety packages with inline revision &amp; approval status.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() =>
                  exportToExcel(
                    `Master_Drawings_${activeProject.code}.xlsx`,
                    ['Drawing No', 'Discipline', 'Title', 'Revision', 'Status', 'Consultant Ref', 'Date'],
                    projMasterDrawings.map((d) => [d.number, d.disc, d.title, d.rev, d.status, d.ref, d.date]),
                    'Master_Drawings'
                  )
                }
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F]"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Excel</span>
              </button>
              <button
                onClick={() => setShowDwgModal(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Register Drawing</span>
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] text-[#718078]">
                  <th className="py-2.5 px-4">Drawing No</th>
                  <th className="py-2.5 px-4">Discipline</th>
                  <th className="py-2.5 px-4">Title</th>
                  <th className="py-2.5 px-4">Revision</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Consultant Ref</th>
                  <th className="py-2.5 px-4">Updated</th>
                  <th className="py-2.5 px-4 text-center">Del</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                {projMasterDrawings.map((d) => (
                  <tr key={d.id}>
                    <td className="py-3 px-4 font-mono font-bold text-[#B99A65]">{d.number}</td>
                    <td className="py-3 px-4">{d.disc}</td>
                    <td className="py-3 px-4 font-medium">{d.title}</td>
                    <td className="py-3 px-4">
                      <select
                        value={d.rev}
                        onChange={(e) =>
                          updateProjectDrawings((rows) =>
                            rows.map((r) => (r.id === d.id ? { ...r, rev: e.target.value as MasterDrawingRow['rev'] } : r))
                          )
                        }
                        className="px-2 py-1 rounded bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono text-xs font-semibold"
                      >
                        <option value="Rev A">Rev A</option>
                        <option value="Rev B">Rev B</option>
                        <option value="Rev 0">Rev 0</option>
                        <option value="AFC">AFC</option>
                        <option value="GFC">GFC</option>
                        <option value="As-Built">As-Built</option>
                      </select>
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={d.status}
                        onChange={(e) =>
                          updateProjectDrawings((rows) =>
                            rows.map((r) =>
                              r.id === d.id ? { ...r, status: e.target.value as MasterDrawingRow['status'] } : r
                            )
                          )
                        }
                        className={`px-2 py-1 rounded border text-xs font-semibold ${
                          d.status.includes('Approved')
                            ? 'bg-[#27865A]/10 border-[#27865A]/30 text-[#27865A]'
                            : d.status.includes('Revision')
                            ? 'bg-[#DC5555]/10 border-[#DC5555]/30 text-[#DC5555]'
                            : 'bg-[#D69A28]/10 border-[#D69A28]/30 text-[#D69A28]'
                        }`}
                      >
                        <option value="Approved (IFC/GFC)">Approved (IFC/GFC)</option>
                        <option value="Under Review (S2)">Under Review (S2)</option>
                        <option value="Revision Required">Revision Required</option>
                        <option value="Superseded">Superseded</option>
                      </select>
                    </td>
                    <td className="py-3 px-4 font-mono">{d.ref}</td>
                    <td className="py-3 px-4 font-mono text-[#718078]">{d.date}</td>
                    <td className="py-3 px-4 text-center">
                      <button
                        onClick={() => updateProjectDrawings((rows) => rows.filter((r) => r.id !== d.id))}
                        className="text-[#DC5555] hover:opacity-80"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. SHOP DRAWINGS & BBS */}
      {activeTab === 'shopdrawings' && (
        <div className={`${cardCls} overflow-hidden`}>
          <div className="px-5 py-3.5 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold">Shop Drawings &amp; Bar Bending Schedule (BBS — IS 2502)</h3>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                Rebar BBS packages (Fe 550D), formwork layouts, pour strips, and MEP slab sleeve coordination.
              </p>
            </div>
            <button
              onClick={() => setShowBBSModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Shop Drawing / BBS</span>
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] text-[#718078]">
                  <th className="py-2.5 px-4">Shop DWG Code</th>
                  <th className="py-2.5 px-4">Element / Zone</th>
                  <th className="py-2.5 px-4">BBS Package</th>
                  <th className="py-2.5 px-4">Prepared By</th>
                  <th className="py-2.5 px-4">Internal Review</th>
                  <th className="py-2.5 px-4">Consultant Approval</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                {projBBSRows.map((b) => (
                  <tr key={b.id}>
                    <td className="py-3 px-4 font-mono font-bold text-[#B99A65]">{b.code}</td>
                    <td className="py-3 px-4 font-medium">{b.elem}</td>
                    <td className="py-3 px-4 font-mono">{b.bbs}</td>
                    <td className="py-3 px-4">{b.prep}</td>
                    <td className="py-3 px-4 font-semibold text-[#27865A]">{b.internalReview}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`font-semibold ${
                          b.consultantCode.includes('Code A')
                            ? 'text-[#27865A]'
                            : b.consultantCode.includes('Code B')
                            ? 'text-[#D69A28]'
                            : 'text-[#DC5555]'
                        }`}
                      >
                        {b.consultantCode}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. TECHNICAL RFIs */}
      {activeTab === 'rfis' && (
        <div className={`${cardCls} overflow-hidden`}>
          <div className="px-5 py-3.5 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold">Technical RFI Register ({activeProject.consultant})</h3>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                Clarifications on structural reinforcement, MEP clashes, and site execution tolerances.
              </p>
            </div>
            <button
              onClick={() => setShowRFIModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Raise New RFI</span>
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] text-[#718078]">
                  <th className="py-2.5 px-4">RFI #</th>
                  <th className="py-2.5 px-4">Subject / Query</th>
                  <th className="py-2.5 px-4">Discipline</th>
                  <th className="py-2.5 px-4">Assigned To</th>
                  <th className="py-2.5 px-4">Due Date</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                {projRFIs.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 px-4 font-mono font-bold text-[#B99A65]">{r.rfiNo}</td>
                    <td className="py-3 px-4 font-medium">{r.subject}</td>
                    <td className="py-3 px-4">{r.discipline}</td>
                    <td className="py-3 px-4 text-[#718078] dark:text-[#9BB1A7]">{r.assignedTo}</td>
                    <td className="py-3 px-4 font-mono">{r.dueDate}</td>
                    <td className="py-3 px-4 font-semibold">
                      <span className={r.status === 'Closed' ? 'text-[#27865A]' : r.status.includes('Open') ? 'text-[#DC5555]' : 'text-[#D69A28]'}>
                        {r.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        onClick={() =>
                          setEngState((prev) => ({
                            ...prev,
                            rfiStatusOverrides: {
                              ...prev.rfiStatusOverrides,
                              [r.id]: r.status === 'Closed' ? 'Open - Critical' : 'Closed',
                            },
                          }))
                        }
                        className="px-2.5 py-1 rounded border border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] font-semibold hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F]"
                      >
                        {r.status === 'Closed' ? 'Re-Open' : 'Mark Closed'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. MATERIAL SUBMITTALS */}
      {activeTab === 'submittals' && (
        <div className={`${cardCls} overflow-hidden`}>
          <div className="px-5 py-3.5 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold">Material Submittals &amp; BIS / IS Code Approvals</h3>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                Technical datasheets, NABL test certificates, and Consultant disposition codes (Code A, B, C).
              </p>
            </div>
            <button
              onClick={() => setShowSubModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Material Submittal</span>
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] text-[#718078]">
                  <th className="py-2.5 px-4">Submittal Ref</th>
                  <th className="py-2.5 px-4">Material Description</th>
                  <th className="py-2.5 px-4">Brand / Supplier</th>
                  <th className="py-2.5 px-4">IS / BIS Standard</th>
                  <th className="py-2.5 px-4">Submitted Date</th>
                  <th className="py-2.5 px-4">Consultant Code</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                {projSubmittals.map((s) => (
                  <tr key={s.id}>
                    <td className="py-3 px-4 font-mono font-bold text-[#B99A65]">{s.submittalNo}</td>
                    <td className="py-3 px-4 font-medium">{s.material}</td>
                    <td className="py-3 px-4">{s.brandManufacturer}</td>
                    <td className="py-3 px-4 font-mono">{s.isStandard}</td>
                    <td className="py-3 px-4 font-mono text-[#718078]">{s.submittedDate}</td>
                    <td className="py-3 px-4 font-semibold">
                      <span className={s.consultantCode.includes('Code A') ? 'text-[#27865A]' : 'text-[#D69A28]'}>
                        {s.consultantCode}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 6. INDIAN AUTHORITY NOCs */}
      {activeTab === 'nocs' && (
        <div className={`${cardCls} overflow-hidden`}>
          <div className="px-5 py-3.5 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold">
                Indian Statutory Authority NOCs &amp; Technical Permits ({activeProject.city})
              </h3>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                {std.municipalBody} · {std.fireAuthority} · {std.powerUtility} · {std.pollutionBoard}
              </p>
            </div>
            <button
              onClick={() => setShowNOCModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Authority NOC</span>
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] text-[#718078]">
                  <th className="py-2.5 px-4">Authority</th>
                  <th className="py-2.5 px-4">Permit / NOC Description</th>
                  <th className="py-2.5 px-4">Reference #</th>
                  <th className="py-2.5 px-4">Issue Date</th>
                  <th className="py-2.5 px-4">Expiry Date</th>
                  <th className="py-2.5 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                {projNOCs.map((n) => (
                  <tr key={n.id}>
                    <td className="py-3 px-4 font-semibold">{n.authority}</td>
                    <td className="py-3 px-4">{n.desc}</td>
                    <td className="py-3 px-4 font-mono text-[#B99A65]">{n.refNo}</td>
                    <td className="py-3 px-4 font-mono">{n.issueDate}</td>
                    <td className="py-3 px-4 font-mono font-semibold">{n.expiryDate}</td>
                    <td className="py-3 px-4 font-semibold">
                      <span className={n.status === 'Active / Cleared' ? 'text-[#27865A]' : 'text-[#D69A28]'}>
                        {n.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 7. INDIAN ENGINEERING STANDARDS SETTINGS */}
      {activeTab === 'settings' && (
        <div className={`${cardCls} p-5 space-y-5`}>
          <div className="flex flex-wrap justify-between items-center gap-2 border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-3">
            <div>
              <h3 className="font-display text-base font-bold">Indian Engineering Codes &amp; Project Settings</h3>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                Active Framework: BIS / IS Codes · NBC India 2016 · Standard Specifications · {std.municipalShort}
              </p>
            </div>
            <span className="font-mono text-xs font-bold text-[#27865A]">{std.reraAuthority}</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-[#718078] mb-1">Project Name</label>
              <input readOnly value={activeProject.name} className={inputCls} />
            </div>
            <div>
              <label className="block font-semibold text-[#718078] mb-1">Project Code</label>
              <input readOnly value={activeProject.code} className={`${inputCls} font-mono`} />
            </div>
            <div>
              <label className="block font-semibold text-[#718078] mb-1">Timezone &amp; Currency</label>
              <input readOnly value="Asia/Kolkata (IST +05:30) | INR (₹)" className={inputCls} />
            </div>
            <div>
              <label className="block font-semibold text-[#718078] mb-1">Design &amp; Execution Codes</label>
              <input readOnly value="IS 456:2000 · IS 1786 · IS 13920 · NBC 2016" className={inputCls} />
            </div>
            <div>
              <label className="block font-semibold text-[#718078] mb-1">Lead Consultant</label>
              <input readOnly value={activeProject.consultant} className={inputCls} />
            </div>
            <div>
              <label className="block font-semibold text-[#718078] mb-1">Main Contractor</label>
              <input readOnly value={std.contractor} className={inputCls} />
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Register Drawing */}
      {showDwgModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateProjectDrawings((rows) => [
                { ...dwgForm, id: `DWG-${Date.now()}`, projectId: activeProject.id },
                ...rows,
              ]);
              setShowDwgModal(false);
              showToast(`Registered drawing ${dwgForm.number} (${dwgForm.rev})`);
            }}
            className="w-full max-w-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3"
          >
            <div className="flex justify-between items-center">
              <h4 className="font-display font-bold text-sm">Register Master Drawing / Revision</h4>
              <button type="button" onClick={() => setShowDwgModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="Drawing Number" value={dwgForm.number} onChange={(e) => setDwgForm({ ...dwgForm, number: e.target.value })} className={inputCls} />
              <select value={dwgForm.disc} onChange={(e) => setDwgForm({ ...dwgForm, disc: e.target.value })} className={inputCls}>
                <option>Architectural (A)</option>
                <option>Structural (S)</option>
                <option>Plumbing (P)</option>
                <option>Mechanical/HVAC (M)</option>
                <option>Electrical (E)</option>
                <option>Fire &amp; Life Safety (F)</option>
                <option>MEP Coordination</option>
              </select>
              <input required placeholder="Drawing Title" value={dwgForm.title} onChange={(e) => setDwgForm({ ...dwgForm, title: e.target.value })} className={`${inputCls} col-span-2`} />
              <select value={dwgForm.rev} onChange={(e) => setDwgForm({ ...dwgForm, rev: e.target.value as MasterDrawingRow['rev'] })} className={inputCls}>
                <option value="Rev A">Rev A</option>
                <option value="Rev B">Rev B</option>
                <option value="Rev 0">Rev 0</option>
                <option value="GFC">GFC (Good for Construction)</option>
                <option value="AFC">AFC</option>
              </select>
              <select value={dwgForm.status} onChange={(e) => setDwgForm({ ...dwgForm, status: e.target.value as MasterDrawingRow['status'] })} className={inputCls}>
                <option value="Approved (IFC/GFC)">Approved (IFC/GFC)</option>
                <option value="Under Review (S2)">Under Review (S2)</option>
                <option value="Revision Required">Revision Required</option>
              </select>
              <input required placeholder="Consultant Ref" value={dwgForm.ref} onChange={(e) => setDwgForm({ ...dwgForm, ref: e.target.value })} className={inputCls} />
              <input type="date" value={dwgForm.date} onChange={(e) => setDwgForm({ ...dwgForm, date: e.target.value })} className={inputCls} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowDwgModal(false)} className="px-3 py-1.5 text-xs border rounded-lg">Cancel</button>
              <button type="submit" className="px-4 py-1.5 text-xs bg-[#062B23] text-white rounded-lg font-semibold">Save Drawing</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: Shop Drawing / BBS */}
      {showBBSModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setEngState((prev) => ({
                ...prev,
                bbsRows: {
                  ...prev.bbsRows,
                  [activeProject.id]: [
                    { ...bbsForm, id: `BBS-${Date.now()}`, projectId: activeProject.id },
                    ...projBBSRows,
                  ],
                },
              }));
              setShowBBSModal(false);
              showToast(`Added Shop Drawing / BBS ${bbsForm.code}`);
            }}
            className="w-full max-w-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3"
          >
            <div className="flex justify-between items-center">
              <h4 className="font-display font-bold text-sm">Add Shop Drawing / Bar Bending Schedule</h4>
              <button type="button" onClick={() => setShowBBSModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="Shop DWG Code" value={bbsForm.code} onChange={(e) => setBbsForm({ ...bbsForm, code: e.target.value })} className={inputCls} />
              <input required placeholder="BBS Package Ref" value={bbsForm.bbs} onChange={(e) => setBbsForm({ ...bbsForm, bbs: e.target.value })} className={inputCls} />
              <input required placeholder="Element / Location" value={bbsForm.elem} onChange={(e) => setBbsForm({ ...bbsForm, elem: e.target.value })} className={`${inputCls} col-span-2`} />
              <input required placeholder="Prepared By" value={bbsForm.prep} onChange={(e) => setBbsForm({ ...bbsForm, prep: e.target.value })} className={inputCls} />
              <select value={bbsForm.consultantCode} onChange={(e) => setBbsForm({ ...bbsForm, consultantCode: e.target.value as BBSRow['consultantCode'] })} className={inputCls}>
                <option>Code A - Approved</option>
                <option>Code B - Approved as Noted</option>
                <option>Code C - Revise &amp; Resubmit</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowBBSModal(false)} className="px-3 py-1.5 text-xs border rounded-lg">Cancel</button>
              <button type="submit" className="px-4 py-1.5 text-xs bg-[#062B23] text-white rounded-lg font-semibold">Save BBS</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: RFI */}
      {showRFIModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addRFI({
                ...rfiForm,
                projectId: activeProject.id,
                rfiNo: `RFI-${activeProject.code}-${Math.floor(200 + Math.random() * 799)}`,
                status: 'Open - Critical',
              });
              setShowRFIModal(false);
              showToast('Raised Technical RFI to Consultant');
            }}
            className="w-full max-w-md bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3"
          >
            <div className="flex justify-between items-center">
              <h4 className="font-display font-bold text-sm">Raise Consultant Technical RFI</h4>
              <button type="button" onClick={() => setShowRFIModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <input required placeholder="RFI Subject / Technical Query" value={rfiForm.subject} onChange={(e) => setRfiForm({ ...rfiForm, subject: e.target.value })} className={inputCls} />
            <input required placeholder="Discipline" value={rfiForm.discipline} onChange={(e) => setRfiForm({ ...rfiForm, discipline: e.target.value })} className={inputCls} />
            <input type="date" value={rfiForm.dueDate} onChange={(e) => setRfiForm({ ...rfiForm, dueDate: e.target.value })} className={inputCls} />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowRFIModal(false)} className="px-3 py-1.5 text-xs border rounded-lg">Cancel</button>
              <button type="submit" className="px-4 py-1.5 text-xs bg-[#062B23] text-white rounded-lg font-semibold">Submit RFI</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: Material Submittal */}
      {showSubModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setEngState((prev) => ({
                ...prev,
                extraSubmittals: [{ ...subForm, id: `SUB-${Date.now()}`, projectId: activeProject.id }, ...prev.extraSubmittals],
              }));
              setShowSubModal(false);
              showToast(`Saved material submittal ${subForm.submittalNo}`);
            }}
            className="w-full max-w-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3"
          >
            <div className="flex justify-between items-center">
              <h4 className="font-display font-bold text-sm">Add Indian Material Submittal (BIS / IS)</h4>
              <button type="button" onClick={() => setShowSubModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="Submittal Ref" value={subForm.submittalNo} onChange={(e) => setSubForm({ ...subForm, submittalNo: e.target.value })} className={inputCls} />
              <input required placeholder="IS / BIS Standard" value={subForm.isStandard} onChange={(e) => setSubForm({ ...subForm, isStandard: e.target.value })} className={inputCls} />
              <input required placeholder="Material Description" value={subForm.material} onChange={(e) => setSubForm({ ...subForm, material: e.target.value })} className={`${inputCls} col-span-2`} />
              <input required placeholder="Manufacturer / Brand" value={subForm.brandManufacturer} onChange={(e) => setSubForm({ ...subForm, brandManufacturer: e.target.value })} className={inputCls} />
              <select value={subForm.consultantCode} onChange={(e) => setSubForm({ ...subForm, consultantCode: e.target.value as ExtraSubmittalRow['consultantCode'] })} className={inputCls}>
                <option>Code A - Approved</option>
                <option>Code B - Approved as Noted</option>
                <option>Code C - Revise &amp; Resubmit</option>
                <option>Pending Review</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowSubModal(false)} className="px-3 py-1.5 text-xs border rounded-lg">Cancel</button>
              <button type="submit" className="px-4 py-1.5 text-xs bg-[#062B23] text-white rounded-lg font-semibold">Save Submittal</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: Authority NOC */}
      {showNOCModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setEngState((prev) => ({
                ...prev,
                nocs: {
                  ...prev.nocs,
                  [activeProject.id]: [{ ...nocForm, id: `NOC-${Date.now()}`, projectId: activeProject.id }, ...projNOCs],
                },
              }));
              setShowNOCModal(false);
              showToast(`Logged statutory NOC ${nocForm.refNo}`);
            }}
            className="w-full max-w-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3"
          >
            <div className="flex justify-between items-center">
              <h4 className="font-display font-bold text-sm">Add Indian Authority NOC / Permit</h4>
              <button type="button" onClick={() => setShowNOCModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="Authority" value={nocForm.authority} onChange={(e) => setNocForm({ ...nocForm, authority: e.target.value })} className={inputCls} />
              <input required placeholder="Reference #" value={nocForm.refNo} onChange={(e) => setNocForm({ ...nocForm, refNo: e.target.value })} className={inputCls} />
              <input required placeholder="Permit / NOC Description" value={nocForm.desc} onChange={(e) => setNocForm({ ...nocForm, desc: e.target.value })} className={`${inputCls} col-span-2`} />
              <input type="date" value={nocForm.issueDate} onChange={(e) => setNocForm({ ...nocForm, issueDate: e.target.value })} className={inputCls} />
              <input type="date" value={nocForm.expiryDate} onChange={(e) => setNocForm({ ...nocForm, expiryDate: e.target.value })} className={inputCls} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowNOCModal(false)} className="px-3 py-1.5 text-xs border rounded-lg">Cancel</button>
              <button type="submit" className="px-4 py-1.5 text-xs bg-[#062B23] text-white rounded-lg font-semibold">Save NOC</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
