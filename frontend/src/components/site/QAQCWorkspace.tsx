import React, { useState, useEffect, useRef, useMemo } from 'react';
import Chart from 'chart.js/auto';
import {
  Plus,
  X,
  CheckCircle2,
  Printer,
  Wand2,
  Trash2,
  BarChart3,
  ClipboardList,
  FolderCheck,
  Droplets,
  Layers,
  IndianRupee,
  Settings,
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { ImportButton } from '../import/ImportButton';
import { formatINR, formatCrores } from '../../utils/formatters';
import { getIndiaProjectStandards } from '../../utils/indiaSiteStandards';

type QATab =
  | 'dashboard'
  | 'checklists'
  | 'inspections'
  | 'rmc'
  | 'steel'
  | 'ipc'
  | 'settings';

interface ChecklistCriterion {
  id: string;
  desc: string;
  status: 'OK' | 'FAIL' | 'NA';
  remarks: string;
}

interface RMCDeliveryRow {
  id: string;
  projectId: string;
  date: string;
  plant: string;
  challan: string;
  truck: string;
  grade: string;
  loc: string;
  qty: number;
  temp: number;
  slump: number;
}

interface ExtraCubeRow {
  id: string;
  projectId: string;
  sampleId: string;
  grade: string;
  pourLocation: string;
  castDate: string;
  lab: string;
  age: '7-Day' | '28-Day';
  crushingLoadKN: number;
  strengthMPa: number;
  status: 'Passed (IS 516)' | 'Pending 28-Day Crush';
}

interface SteelShipmentRow {
  id: string;
  projectId: string;
  date: string;
  challan: string;
  brand: string;
  grade: string;
  dia: string;
  wt: number;
  millCert: string;
  labTest: 'Passed / NABL Certified' | 'Sample Testing';
}

interface SubcontractorIPCRow {
  id: string;
  projectId: string;
  ipcNo: string;
  subcontractor: string;
  scope: string;
  location: string;
  claimedINR: number;
  qaClearance: string;
  certifiedINR: number;
}

const INDIA_TRADE_CHECKLISTS: Record<
  string,
  { label: string; title: string; formNo: string; items: Array<{ desc: string; remarks: string }> }
> = {
  reinforcement: {
    label: 'Reinforcement Steel (IS 1786 Fe 550D)',
    title: 'CONSTRUCTION INSPECTION REPORT — REINFORCEMENT STEEL (IS 1786)',
    formNo: 'QAQC-IND-01',
    items: [
      { desc: 'TMT Rebar Grade verified against specs (Fe 550D / IS 1786:2008 CRS).', remarks: 'Mill MTC verified' },
      { desc: 'Bar diameter, pitch, chair spacing, and curtailment match approved GFC BBS.', remarks: 'Compliant' },
      { desc: 'Heavy-duty concrete cover blocks (M50 grade, 40–50mm) placed at ≤1m grid.', remarks: '50mm cover verified' },
      { desc: 'Lap lengths and staggered splice zones comply with IS 456 / IS 13920 ductile detailing.', remarks: 'Staggered laps' },
      { desc: 'Binding wire double-tied; mechanical couplers torque-checked per spec.', remarks: 'Couplers torque OK' },
      { desc: 'Rebar surface free from loose mill scale, oil, grease, or mud.', remarks: 'Cleaned prior to box-up' },
      { desc: 'Starter bars, shear keys, and MEP sleeve openings secured before pour.', remarks: 'Sleeves verified' },
    ],
  },
  formwork: {
    label: 'Formwork & Shuttering (IS 14687 / Mivan)',
    title: 'CONSTRUCTION INSPECTION REPORT — FORMWORK & SHUTTERING (IS 14687)',
    formNo: 'QAQC-IND-02',
    items: [
      { desc: 'Formwork line, plumb, level, and diagonal squareness verified by Total Station.', remarks: 'Survey OK' },
      { desc: 'Mivan panels / cup-lock staging props and tie-rods locked to resist wet concrete head.', remarks: 'Props braced' },
      { desc: 'Panels cleaned and coated with approved non-staining mould release oil.', remarks: 'Release agent applied' },
      { desc: 'Formwork joints sealed with foam tape to prevent slurry leakage during vibration.', remarks: 'Fully sealed' },
      { desc: 'Clean-out pockets at column/shear wall bases inspected and debris flushed.', remarks: 'Inspected' },
    ],
  },
  pourcard: {
    label: 'Concrete Pour Card (IS 456 / <30°C Pour Temp)',
    title: 'CONCRETE POUR CARD & CASTING PERMIT (IS 456:2000 / IS 7861)',
    formNo: 'QAQC-IND-03',
    items: [
      { desc: 'Formwork & Reinforcement WIR sign-offs cleared by Consultant Resident Engineer.', remarks: 'WIR approved' },
      { desc: 'Design mix (M45/M50/M60) approved; transit mixer dispatch interval scheduled.', remarks: 'Mix verified' },
      { desc: 'Fresh concrete placement temperature strictly below 30°C–32°C (IS 7861 Hot Weather).', remarks: 'Chilled water batched' },
      { desc: 'Slump flow verified at site (150–175mm pumpable mix per IS 1199).', remarks: 'Slump 165mm' },
      { desc: 'Minimum 6 concrete test cubes cast per pour batch as per IS 516 sampling norms.', remarks: '6 Cubes cast' },
      { desc: 'Primary + standby needle vibrators and wet hessian curing arrangements ready.', remarks: '3 vibrators standby' },
    ],
  },
  excavation: {
    label: 'Excavation & Shoring (IS 3764)',
    title: 'FOUNDATION EXCAVATION & SHORING REPORT (IS 3764)',
    formNo: 'QAQC-IND-04',
    items: [
      { desc: 'Municipal excavation & dewatering NOC verified against underground utility drawings.', remarks: 'Utility map checked' },
      { desc: 'Diaphragm / secant pile wall inclinometer deflection & ground anchors tension-tested.', remarks: 'Deflection <3mm' },
      { desc: 'Safe Bearing Capacity (SBC) & founding stratum approved by Geotechnical Consultant.', remarks: 'SBC verified' },
      { desc: 'Hard barricading, edge signage, and dewatering sump pumps operational.', remarks: 'HSE clear' },
    ],
  },
  crane: {
    label: 'Tower Crane & Lifting Safety (Form 11 / BOCW)',
    title: 'TOWER CRANE & LIFTING GEAR CLEARANCE (BOCW / IS 4573)',
    formNo: 'QAQC-IND-05',
    items: [
      { desc: 'Tower crane RCC base / tie-in structural stability calculation approved.', remarks: 'Approved' },
      { desc: 'Valid Third-Party Competent Person Form 11 load test certificate on file.', remarks: 'Form 11 active' },
      { desc: 'Over-sailing / anti-collision zone limits and anemometer (<35 km/h) calibrated.', remarks: 'Calibrated' },
    ],
  },
  blockwork: {
    label: 'AAC Blockwork & Masonry (IS 2185)',
    title: 'AAC BLOCKWORK & MASONRY INSPECTION (IS 2185)',
    formNo: 'QAQC-IND-06',
    items: [
      { desc: 'AAC blocks (IS 2185 Part 3) density & compressive strength NABL report verified.', remarks: '200mm AAC approved' },
      { desc: 'Polymer-modified adhesive mortar joint thickness maintained (3–4mm) & courses plumb.', remarks: 'Line & plumb OK' },
      { desc: 'RCC mullion bands & lintel beams provided at every 1.2m height / >1.5m opening.', remarks: 'Pattli bands cast' },
      { desc: 'Holdfast GI wall ties anchored into RCC columns at every alternate course.', remarks: 'GI ties fixed' },
    ],
  },
  plaster: {
    label: 'Internal & External Plastering (IS 1661)',
    title: 'INTERNAL & EXTERNAL PLASTERING INSPECTION (IS 1661)',
    formNo: 'QAQC-IND-07',
    items: [
      { desc: 'RCC columns/beams hacked (≥70%) and dash-coat / polymer bonding agent applied.', remarks: 'Bonding coat OK' },
      { desc: 'GI chicken mesh (200mm wide) fixed over all RCC-to-AAC junctions & electrical chases.', remarks: 'Chicken mesh fixed' },
      { desc: 'Thiyyas (level pads) checked with aluminium straight edge & right-angle square.', remarks: 'Plumb verified' },
      { desc: 'Continuous water curing scheduled twice daily for minimum 7 days.', remarks: 'Curing active' },
    ],
  },
  waterproofing: {
    label: 'Waterproofing 48-Hr Ponding Test',
    title: 'WATERPROOFING & SUNK SLAB 48-HR PONDING TEST REPORT',
    formNo: 'QAQC-IND-08',
    items: [
      { desc: 'Mother slab cleaned, honeycombs grouted, and 50x50mm cementitious vata fillets formed.', remarks: 'Fillets cured' },
      { desc: '2-coat elastomeric / crystalline waterproofing membrane applied to manufacturer DFT.', remarks: 'DFT verified' },
      { desc: '48-hour continuous water ponding test (min 100mm depth) passed with zero dampness below.', remarks: 'Zero seepage' },
      { desc: 'Protective brick-bat coba / M20 screed laid immediately post ponding sign-off.', remarks: 'Screed cleared' },
    ],
  },
  plumbing: {
    label: 'Plumbing & Drainage (NBC Part 9)',
    title: 'PLUMBING & DRAINAGE HYDROTEST REPORT (NBC INDIA PART 9)',
    formNo: 'QAQC-IND-09',
    items: [
      { desc: 'CPVC / PPR water supply lines pressure-tested at 1.5x working pressure (min 10 kg/cm²).', remarks: 'No pressure drop' },
      { desc: 'SWR uPVC soil & waste lines laid to design slope (1:80–1:100) towards STP/municipal line.', remarks: 'Slope verified' },
      { desc: 'Fire-stop collars & mortar packing completed at all shaft floor sleeves.', remarks: 'Fire-stopped' },
    ],
  },
  firefighting: {
    label: 'Fire Fighting & Wet Riser (NBC Part 4 / CFO)',
    title: 'FIRE FIGHTING & WET RISER INSPECTION (NBC PART 4 / STATE CFO)',
    formNo: 'QAQC-IND-10',
    items: [
      { desc: 'MS Schedule 40 heavy-class ERW pipes & UL/FM valves match approved Fire CFO layout.', remarks: 'CFO spec OK' },
      { desc: 'Hydrostatic test held at 14 kg/cm² (200 PSI) for 2 hours with zero pressure drop.', remarks: 'Zero drop' },
      { desc: 'Sprinkler deflector clearances and hydrant landing valve heights comply with NBC Part 4.', remarks: 'Clearances OK' },
    ],
  },
  mep_coordination: {
    label: 'MEP Sleeve & Ceiling Coordination',
    title: 'MEP SLEEVE & BUILDER WORK COORDINATION REPORT',
    formNo: 'QAQC-IND-11',
    items: [
      { desc: 'Composite Shop Drawing (CSD) signed off across Structural, HVAC, PHE & Electrical teams.', remarks: 'Clash-free' },
      { desc: 'Slab/beam puddle flanges and cut-out dimensions verified before reinforcement box-up.', remarks: 'Verified' },
    ],
  },
};

interface QAQCExtrasState {
  rmcDeliveries: Record<string, RMCDeliveryRow[]>;
  extraCubes: ExtraCubeRow[];
  steelShipments: Record<string, SteelShipmentRow[]>;
  ipcBills: Record<string, SubcontractorIPCRow[]>;
}

export const QAQCWorkspace: React.FC = () => {
  const { activeProject, wirs, mirs, ncrs, cubeTests, addWIR, closeNCR, theme } = useERP();
  const std = useMemo(() => getIndiaProjectStandards(activeProject), [activeProject]);

  const [activeTab, setActiveTab] = useState<QATab>('dashboard');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [qaState, setQaState] = useState<QAQCExtrasState>({
    rmcDeliveries: {},
    extraCubes: [],
    steelShipments: {},
    ipcBills: {},
  });

  useEffect(() => {
    try {
      localStorage.removeItem('sams_india_qaqc_extras_v1');
    } catch {
      // ignore
    }
  }, []);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3200);
  };

  // Checklist Generator State
  const [selectedTrade, setSelectedTrade] = useState<string>('reinforcement');
  const [chkMeta, setChkMeta] = useState({
    repNo: `WIR-${activeProject.code}-088`,
    location: 'Level 12 · Core Wall & Slab Pour 2',
    dwgRef: `DWG-${activeProject.code}-STR-L12-04`,
    date: '2026-11-18',
    temp: 'Sunny · 29°C · IST',
    qaEng: 'Dr. Kavita Joshi',
    pmName: 'Eng. Anil Deshpande',
    consultantEng: activeProject.consultant.split(' ')[0] + ' Resident Eng.',
    witness: `${std.municipalShort} / 3rd Party Witness`,
    comments: 'Work inspected as per approved GFC drawings and IS specifications. Cleared for next stage.',
  });
  const [checklistRows, setChecklistRows] = useState<ChecklistCriterion[]>(() =>
    INDIA_TRADE_CHECKLISTS.reinforcement.items.map((it, i) => ({
      id: `CR-${i}`,
      desc: it.desc,
      status: 'OK',
      remarks: it.remarks,
    }))
  );

  useEffect(() => {
    const tpl = INDIA_TRADE_CHECKLISTS[selectedTrade] || INDIA_TRADE_CHECKLISTS.reinforcement;
    setChecklistRows(
      tpl.items.map((it, i) => ({
        id: `${selectedTrade}-${i}`,
        desc: it.desc,
        status: 'OK',
        remarks: it.remarks,
      }))
    );
  }, [selectedTrade]);

  // Project-filtered datasets
  const projWIRs = wirs.filter((w) => w.projectId === activeProject.id);
  const projMIRs = mirs.filter((m) => m.projectId === activeProject.id);
  const projNCRs = ncrs.filter((n) => n.projectId === activeProject.id);

  const projRMC = useMemo<RMCDeliveryRow[]>(() => {
    if (qaState.rmcDeliveries[activeProject.id]) return qaState.rmcDeliveries[activeProject.id];
    return [
      {
        id: 'RMC-1',
        projectId: activeProject.id,
        date: '2026-11-18 08:30 IST',
        plant: std.rmcSupplier,
        challan: `CH-${activeProject.code}-8812`,
        truck: 'MH-01-CV-4512',
        grade: 'M50 OPC + Fly Ash',
        loc: 'Level 12 Core Wall',
        qty: 8,
        temp: 27,
        slump: 165,
      },
      {
        id: 'RMC-2',
        projectId: activeProject.id,
        date: '2026-11-18 09:20 IST',
        plant: std.rmcSupplier,
        challan: `CH-${activeProject.code}-8813`,
        truck: 'MH-01-CV-4518',
        grade: 'M50 OPC + Fly Ash',
        loc: 'Level 12 Core Wall',
        qty: 8,
        temp: 28,
        slump: 170,
      },
    ];
  }, [qaState.rmcDeliveries, activeProject, std]);

  const projCubes = useMemo<ExtraCubeRow[]>(() => {
    const fromErp: ExtraCubeRow[] = cubeTests
      .filter((c) => c.projectId === activeProject.id)
      .map((c) => ({
        id: c.id,
        projectId: c.projectId,
        sampleId: c.sampleId,
        grade: c.grade,
        pourLocation: c.pourLocation,
        castDate: c.castDate,
        lab: std.nablLab,
        age: c.strength28DayMPa ? '28-Day' : '7-Day',
        crushingLoadKN: Math.round((c.strength28DayMPa || c.strength7DayMPa) * 22.5),
        strengthMPa: c.strength28DayMPa || c.strength7DayMPa,
        status: c.status,
      }));
    const added = qaState.extraCubes.filter((c) => c.projectId === activeProject.id);
    if (fromErp.length + added.length > 0) return [...added, ...fromErp];
    return [
      {
        id: `${activeProject.id}-CUBE-1`,
        projectId: activeProject.id,
        sampleId: `CUBE-${activeProject.code}-01`,
        grade: 'M50',
        pourLocation: activeProject.siteMetrics.primaryLabel,
        castDate: '2026-10-20',
        lab: std.nablLab,
        age: '28-Day',
        crushingLoadKN: 1315,
        strengthMPa: 58.4,
        status: 'Passed (IS 516)',
      },
    ];
  }, [cubeTests, qaState.extraCubes, activeProject, std]);

  const projSteel = useMemo<SteelShipmentRow[]>(() => {
    if (qaState.steelShipments[activeProject.id]) return qaState.steelShipments[activeProject.id];
    return [
      {
        id: 'STL-1',
        projectId: activeProject.id,
        date: '2026-11-12',
        challan: `STL-${activeProject.code}-9012`,
        brand: std.steelBrand,
        grade: 'Fe 550D (IS 1786)',
        dia: '12mm – 32mm',
        wt: 62,
        millCert: 'MTC Verified',
        labTest: 'Passed / NABL Certified',
      },
    ];
  }, [qaState.steelShipments, activeProject, std]);

  const projIPCs = useMemo<SubcontractorIPCRow[]>(() => {
    if (qaState.ipcBills[activeProject.id]) return qaState.ipcBills[activeProject.id];
    return [
      {
        id: 'IPC-1',
        projectId: activeProject.id,
        ipcNo: `IPC-${activeProject.code}-SUB-005`,
        subcontractor: 'Shree Ganesh Rebar & Shuttering Works Pvt Ltd',
        scope: 'TMT Rebar Cutting, Bending & Mivan Fixing',
        location: 'Level 10–12 Core & Slab',
        claimedINR: 2850000,
        qaClearance: 'Cleared 100% (WIR)',
        certifiedINR: 2740000,
      },
    ];
  }, [qaState.ipcBills, activeProject]);

  // Metrics
  const openNCRCount = projNCRs.filter((n) => n.status !== 'Rectified & Closed').length;
  const totalSteelMT = projSteel.reduce((s, x) => s + x.wt, 0);
  const totalCertifiedIPC = projIPCs.reduce((s, x) => s + x.certifiedINR, 0);
  const cubePassRate =
    projCubes.length > 0
      ? ((projCubes.filter((c) => c.status === 'Passed (IS 516)').length / projCubes.length) * 100).toFixed(1)
      : '100.0';

  // Charts
  const itpChartRef = useRef<HTMLCanvasElement>(null);
  const cubePieRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (activeTab !== 'dashboard') return;
    const isDark = theme === 'dark';
    const textCol = isDark ? '#9BB1A7' : '#718078';
    const gridCol = isDark ? '#1C3D34' : '#E8DFD2';

    let itpChart: Chart | null = null;
    let cChart: Chart | null = null;

    if (itpChartRef.current) {
      itpChart = new Chart(itpChartRef.current, {
        type: 'bar',
        data: {
          labels: ['Rebar (IS 1786)', 'Formwork', 'Concrete Pour', 'Waterproofing', 'MEP Riser', 'AAC Blockwork'],
          datasets: [
            { label: 'Passed WIRs', data: [42 + projWIRs.length, 38, 30, 22, 18, 15], backgroundColor: '#27865A', borderRadius: 4 },
            { label: 'Pending / Snag', data: [2, 2, 1, 2, 1, openNCRCount], backgroundColor: '#D69A28', borderRadius: 4 },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { labels: { color: textCol, font: { size: 11 } } } },
          scales: {
            x: { stacked: true, ticks: { color: textCol, font: { size: 10 } }, grid: { display: false } },
            y: { stacked: true, ticks: { color: textCol, font: { size: 10 } }, grid: { color: gridCol } },
          },
        },
      });
    }

    if (cubePieRef.current) {
      const passed28 = projCubes.filter((c) => c.age === '28-Day' && c.status.includes('Passed')).length;
      const passed7 = projCubes.filter((c) => c.age === '7-Day').length;
      const pending = projCubes.filter((c) => c.status.includes('Pending')).length;
      cChart = new Chart(cubePieRef.current, {
        type: 'doughnut',
        data: {
          labels: ['IS 516 28-Day Pass', 'Early 7-Day Pass', 'Awaiting 28-Day Crush'],
          datasets: [
            {
              data: [Math.max(1, passed28 + 12), Math.max(1, passed7 + 3), pending + 1],
              backgroundColor: ['#27865A', '#062B23', '#D69A28'],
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
      itpChart?.destroy();
      cChart?.destroy();
    };
  }, [activeTab, projWIRs.length, openNCRCount, projCubes, theme]);

  // Modals
  const [showAddWIR, setShowAddWIR] = useState(false);
  const [wirForm, setWirForm] = useState({ location: 'Level 12 Pour 2', activity: '', inspector: 'Dr. Kavita Joshi' });

  const [showAddRMC, setShowAddRMC] = useState(false);
  const [rmcForm, setRmcForm] = useState({
    plant: std.rmcSupplier,
    challan: `CH-${activeProject.code}-8819`,
    truck: 'MH-01-CV-7820',
    grade: 'M50 OPC + Fly Ash',
    loc: 'Level 12 Slab Zone A',
    qty: 8,
    temp: 28,
    slump: 165,
  });

  const [showAddCube, setShowAddCube] = useState(false);
  const [cubeForm, setCubeForm] = useState({
    sampleId: `CUBE-${activeProject.code}-09`,
    grade: 'M50',
    pourLocation: 'Level 12 Core Wall',
    lab: std.nablLab,
    age: '28-Day' as '7-Day' | '28-Day',
    strengthMPa: 57.6,
  });

  const [showAddSteel, setShowAddSteel] = useState(false);
  const [steelForm, setSteelForm] = useState({
    challan: `STL-${activeProject.code}-9044`,
    brand: std.steelBrand,
    grade: 'Fe 550D (IS 1786)',
    dia: '10mm – 25mm',
    wt: 28,
    labTest: 'Passed / NABL Certified' as SteelShipmentRow['labTest'],
  });

  const [showAddIPC, setShowAddIPC] = useState(false);
  const [ipcForm, setIpcForm] = useState({
    ipcNo: `IPC-${activeProject.code}-SUB-006`,
    subcontractor: 'Navbharat MEP & Fire Engineers Pvt Ltd',
    scope: 'Fire Wet Riser & Hydrant Piping (NBC Part 4)',
    location: 'Basement 1 to Level 10',
    claimedINR: 1850000,
    certifiedINR: 1790000,
  });

  const TABS: Array<{ id: QATab; label: string; icon: React.ReactNode }> = [
    { id: 'dashboard', label: '1. QA/QC Statutory Dashboard', icon: <BarChart3 className="w-3.5 h-3.5" /> },
    { id: 'checklists', label: '2. 11-Trade Checklist Generator', icon: <ClipboardList className="w-3.5 h-3.5" /> },
    { id: 'inspections', label: '3. WIR / MIR / NCR Register', icon: <FolderCheck className="w-3.5 h-3.5" /> },
    { id: 'rmc', label: '4. RMC & IS 516 Cubes', icon: <Droplets className="w-3.5 h-3.5" /> },
    { id: 'steel', label: '5. Fe 550D Steel & NABL', icon: <Layers className="w-3.5 h-3.5" /> },
    { id: 'ipc', label: '6. Subcontractor IPC Bills', icon: <IndianRupee className="w-3.5 h-3.5" /> },
    { id: 'settings', label: '7. Indian Authorities Config', icon: <Settings className="w-3.5 h-3.5" /> },
  ];

  const cardCls = 'bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl';
  const inputCls =
    'w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs text-[#26352F] dark:text-[#F0ECE3] outline-none focus:border-[#27865A]';

  const currentTpl = INDIA_TRADE_CHECKLISTS[selectedTrade] || INDIA_TRADE_CHECKLISTS.reinforcement;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-[#26352F] dark:text-[#F0ECE3]">
            Quality Control (QAQC) — {activeProject.name}
          </h1>
          <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
            {std.municipalShort} · IS 456 Concrete · IS 516 Cubes · IS 1786 Fe 550D Rebar · {std.nablLab}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ImportButton
            defaultEntityKey="qaqc_records"
            entityOptions={['qaqc_records']}
            label="Import QA/QC Records"
            moduleTitle="Quality Control (QA/QC)"
            rbacModuleKey="qaqc"
            variant="compact"
          />
          <button
            onClick={() => setShowAddWIR(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold hover:bg-[#0E3A32]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Raise WIR</span>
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

      {/* 1. EXECUTIVE DASHBOARD */}
      {activeTab === 'dashboard' && (
        <div className="space-y-5">
          {/* Indian Legal Banner */}
          <div className="p-4 rounded-xl bg-[#062B23] text-[#F0ECE3] flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-[11px] font-mono uppercase tracking-wider text-[#D69A28] font-bold">
                INDIAN STATUTORY QUALITY &amp; COMPLIANCE MATRIX
              </div>
              <div className="font-display text-sm font-bold">
                {activeProject.name} · Permit {std.permitNumber}
              </div>
              <div className="text-xs text-[#9BB1A7]">
                Consultant: {activeProject.consultant} · {std.reraAuthority}
              </div>
            </div>
            <div className="flex flex-wrap gap-3 text-xs font-semibold">
              <span className="text-[#27865A]">● {std.municipalShort} Permit Active</span>
              <span className="text-[#27865A]">● {std.fireAuthority.split('(')[0].trim()} NOC</span>
              <span className="text-[#D69A28]">● {std.powerUtility.split('(')[0].trim()} NOC</span>
            </div>
          </div>

          {/* 6 KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
            <div className={`${cardCls} p-4`}>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">Active ITP Checks</div>
              <div className="font-mono text-2xl font-bold mt-1 tabular-nums">{24 + projWIRs.length}</div>
              <div className="text-[11px] text-[#27865A] mt-0.5">Hold Points Active</div>
            </div>
            <div className={`${cardCls} p-4`}>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">Open Quality NCRs</div>
              <div className="font-mono text-2xl font-bold text-[#DC5555] mt-1 tabular-nums">{openNCRCount}</div>
              <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-0.5">CAPA Active</div>
            </div>
            <div className={`${cardCls} p-4`}>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">IS 516 Cubes Pass</div>
              <div className="font-mono text-2xl font-bold text-[#27865A] mt-1 tabular-nums">{cubePassRate}%</div>
              <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-0.5">NABL Certified</div>
            </div>
            <div className={`${cardCls} p-4`}>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">Steel Received</div>
              <div className="font-mono text-2xl font-bold text-[#B99A65] mt-1 tabular-nums">{totalSteelMT} MT</div>
              <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-0.5">Fe 550D / IS 1786</div>
            </div>
            <div className={`${cardCls} p-4`}>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">RMC Pour Temp</div>
              <div className="font-mono text-2xl font-bold text-[#27865A] mt-1 tabular-nums">&lt;30°C</div>
              <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-0.5">IS 456 / IS 7861 OK</div>
            </div>
            <div className={`${cardCls} p-4`}>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">Subcontractor IPC</div>
              <div className="font-mono text-2xl font-bold text-[#062B23] dark:text-[#F0ECE3] mt-1 tabular-nums">
                {formatCrores(totalCertifiedIPC)}
              </div>
              <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-0.5">QA Verified INR</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className={`lg:col-span-2 ${cardCls} p-5`}>
              <div className="flex justify-between items-center mb-3">
                <h3 className="font-display text-sm font-bold">Inspection Test Plan (ITP) Status by Trade</h3>
                <span className="font-mono text-[11px] text-[#B99A65]">IS / BIS Norms</span>
              </div>
              <div className="h-64">
                <canvas ref={itpChartRef} />
              </div>
            </div>
            <div className={`${cardCls} p-5`}>
              <div className="flex justify-between items-center mb-3">
                <h3 className="font-display text-sm font-bold">Concrete Cube Strength Distribution</h3>
                <span className="font-mono text-[11px] text-[#27865A]">IS 516 Standard</span>
              </div>
              <div className="h-64">
                <canvas ref={cubePieRef} />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. 11-TRADE CHECKLIST GENERATOR */}
      {activeTab === 'checklists' && (
        <div className={`${cardCls} p-5 space-y-5`}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-3">
            <div>
              <h3 className="font-display text-base font-bold">
                11-Trade Indian QA/QC Checklist Generator &amp; Official WIR Sheet
              </h3>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                BIS / IS Codes · NBC India 2016 · Standard Specifications · Quadruple Sign-Off
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  const newNo = `WIR-${activeProject.code}-${Math.floor(100 + Math.random() * 800)}`;
                  setChkMeta((prev) => ({
                    ...prev,
                    repNo: newNo,
                    location: activeProject.siteMetrics.primaryLabel,
                    dwgRef: `DWG-${activeProject.code}-GFC-04`,
                  }));
                  showToast(`Auto-populated checklist ${newNo} with ${activeProject.name} metadata`);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F]"
              >
                <Wand2 className="w-3.5 h-3.5 text-[#D69A28]" />
                <span>Auto-Fill Project</span>
              </button>
              <button
                onClick={() => window.print()}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Official Report</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs bg-[#F8F5EF]/60 dark:bg-[#133A2F] p-3.5 rounded-xl border border-[#E8DFD2] dark:border-[#1C3D34]">
            <div>
              <label className="block font-semibold text-[#718078] mb-1">Select Indian Trade Checklist</label>
              <select value={selectedTrade} onChange={(e) => setSelectedTrade(e.target.value)} className={inputCls}>
                {Object.entries(INDIA_TRADE_CHECKLISTS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#718078] mb-1">WIR Report Ref</label>
              <input value={chkMeta.repNo} onChange={(e) => setChkMeta({ ...chkMeta, repNo: e.target.value })} className={`${inputCls} font-mono`} />
            </div>
            <div>
              <label className="block font-semibold text-[#718078] mb-1">Location / Zone</label>
              <input value={chkMeta.location} onChange={(e) => setChkMeta({ ...chkMeta, location: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block font-semibold text-[#718078] mb-1">Inspection Date</label>
              <input type="date" value={chkMeta.date} onChange={(e) => setChkMeta({ ...chkMeta, date: e.target.value })} className={inputCls} />
            </div>
          </div>

          {/* Printable Sheet */}
          <div className="border-2 border-[#062B23] dark:border-[#27865A] rounded-xl p-5 space-y-4 text-xs">
            <div className="flex flex-wrap justify-between items-center gap-2 border-b-2 border-[#062B23] dark:border-[#27865A] pb-3">
              <div>
                <h4 className="font-display text-sm font-extrabold uppercase">{currentTpl.title}</h4>
                <p className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                  Municipal Permit: <span className="font-mono font-bold">{std.permitNumber}</span> · {std.municipalBody}
                </p>
              </div>
              <div className="text-right">
                <span className="border border-[#062B23] dark:border-[#27865A] px-2.5 py-1 font-mono font-bold">
                  FORM: {currentTpl.formNo}
                </span>
                <div className="text-[10px] text-[#718078] mt-1">ISO 9001:2015 &amp; BIS Compliant</div>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 bg-[#F8F5EF]/60 dark:bg-[#133A2F] p-3 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34]">
              <div><strong>Project:</strong> {activeProject.name}</div>
              <div><strong>Contractor:</strong> {std.contractor}</div>
              <div><strong>Consultant:</strong> {activeProject.consultant}</div>
              <div><strong>WIR Ref:</strong> <span className="font-mono">{chkMeta.repNo}</span></div>
              <div><strong>Location:</strong> {chkMeta.location}</div>
              <div>
                <strong>GFC Dwg:</strong>{' '}
                <input
                  value={chkMeta.dwgRef}
                  onChange={(e) => setChkMeta({ ...chkMeta, dwgRef: e.target.value })}
                  className="bg-transparent border-b border-dashed border-[#B99A65] font-mono w-32 outline-none"
                />
              </div>
              <div><strong>Date:</strong> {chkMeta.date}</div>
              <div>
                <strong>Weather:</strong>{' '}
                <input
                  value={chkMeta.temp}
                  onChange={(e) => setChkMeta({ ...chkMeta, temp: e.target.value })}
                  className="bg-transparent border-b border-dashed border-[#B99A65] w-28 outline-none"
                />
              </div>
            </div>

            <div className="flex justify-between items-center">
              <span className="font-bold uppercase text-[11px]">Inspection Criteria &amp; Verification</span>
              <button
                onClick={() =>
                  setChecklistRows((prev) => [
                    ...prev,
                    { id: `CR-${Date.now()}`, desc: 'Additional IS / BIS site check item...', status: 'OK', remarks: 'Verified' },
                  ])
                }
                className="px-2.5 py-1 rounded bg-[#062B23] text-white text-[11px] font-semibold"
              >
                + Add Item Row
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse border border-[#E8DFD2] dark:border-[#1C3D34]">
                <thead>
                  <tr className="bg-[#062B23] text-white text-[11px]">
                    <th className="p-2 w-10 text-center">#</th>
                    <th className="p-2">Quality Inspection Clause &amp; IS Specification</th>
                    <th className="p-2 w-36 text-center">Verification</th>
                    <th className="p-2 w-48">Remarks</th>
                    <th className="p-2 w-10 text-center">Del</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                  {checklistRows.map((row, idx) => (
                    <tr key={row.id}>
                      <td className="p-2 text-center font-mono font-bold">{idx + 1}</td>
                      <td className="p-2">
                        <input
                          value={row.desc}
                          onChange={(e) =>
                            setChecklistRows((prev) =>
                              prev.map((r) => (r.id === row.id ? { ...r, desc: e.target.value } : r))
                            )
                          }
                          className="w-full bg-transparent outline-none"
                        />
                      </td>
                      <td className="p-2 text-center">
                        <select
                          value={row.status}
                          onChange={(e) =>
                            setChecklistRows((prev) =>
                              prev.map((r) => (r.id === row.id ? { ...r, status: e.target.value as ChecklistCriterion['status'] } : r))
                            )
                          }
                          className={`px-2 py-1 rounded text-[11px] font-bold border ${
                            row.status === 'OK'
                              ? 'bg-[#27865A]/15 border-[#27865A]/40 text-[#27865A]'
                              : row.status === 'FAIL'
                              ? 'bg-[#DC5555]/15 border-[#DC5555]/40 text-[#DC5555]'
                              : 'bg-[#F8F5EF] dark:bg-[#133A2F] text-[#718078]'
                          }`}
                        >
                          <option value="OK">VERIFIED OK</option>
                          <option value="FAIL">REJECTED</option>
                          <option value="NA">N/A</option>
                        </select>
                      </td>
                      <td className="p-2">
                        <input
                          value={row.remarks}
                          onChange={(e) =>
                            setChecklistRows((prev) =>
                              prev.map((r) => (r.id === row.id ? { ...r, remarks: e.target.value } : r))
                            )
                          }
                          className="w-full bg-transparent border-b border-dashed border-[#E8DFD2] dark:border-[#1C3D34] outline-none"
                        />
                      </td>
                      <td className="p-2 text-center">
                        <button
                          onClick={() => setChecklistRows((prev) => prev.filter((r) => r.id !== row.id))}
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

            <div>
              <label className="block font-bold uppercase text-[10px] text-[#718078] mb-1">
                Consultant / QAQC Engineer Overall Comments
              </label>
              <textarea
                rows={2}
                value={chkMeta.comments}
                onChange={(e) => setChkMeta({ ...chkMeta, comments: e.target.value })}
                className={inputCls}
              />
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-3 border-t border-[#E8DFD2] dark:border-[#1C3D34] text-center">
              {[
                { role: 'Contractor QA/QC Eng.', val: chkMeta.qaEng, key: 'qaEng' as const },
                { role: 'Project Manager', val: chkMeta.pmName, key: 'pmName' as const },
                { role: 'Consultant Resident Eng.', val: chkMeta.consultantEng, key: 'consultantEng' as const },
                { role: 'Statutory / 3rd Party', val: chkMeta.witness, key: 'witness' as const },
              ].map((s) => (
                <div key={s.role} className="p-2.5 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] space-y-2">
                  <div className="text-[10px] font-bold uppercase text-[#718078]">{s.role}</div>
                  <input
                    value={s.val}
                    onChange={(e) => setChkMeta({ ...chkMeta, [s.key]: e.target.value })}
                    className="w-full text-center font-bold bg-transparent border-b border-[#B99A65] outline-none pb-1"
                  />
                  <div className="text-[10px] text-[#718078]">Sign &amp; Stamp (IST)</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 3. WIR / MIR / NCR REGISTER */}
      {activeTab === 'inspections' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className={`${cardCls} p-5 space-y-3`}>
            <div className="flex justify-between items-center">
              <h3 className="font-display text-sm font-bold">Work &amp; Material Inspection Requests (WIR / MIR)</h3>
              <button
                onClick={() => setShowAddWIR(true)}
                className="px-2.5 py-1 rounded bg-[#062B23] text-white text-xs font-semibold"
              >
                + Raise WIR
              </button>
            </div>
            <div className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
              {projWIRs.map((w) => (
                <div key={w.id} className="py-2.5 flex justify-between items-start gap-2">
                  <div>
                    <div className="font-mono text-xs text-[#B99A65]">{w.wirNo} · {w.location}</div>
                    <div className="text-sm font-medium">{w.activity}</div>
                    <div className="text-xs text-[#718078]">Inspector: {w.inspector} ({w.inspectionDate})</div>
                  </div>
                  <span className="text-xs font-semibold text-[#27865A] shrink-0">{w.result}</span>
                </div>
              ))}
              {projMIRs.map((m) => (
                <div key={m.id} className="py-2.5 flex justify-between items-start gap-2">
                  <div>
                    <div className="font-mono text-xs text-[#B99A65]">{m.mirNo} · {m.supplier}</div>
                    <div className="text-sm font-medium">{m.material} ({m.batchQty})</div>
                  </div>
                  <span className={`text-xs font-semibold shrink-0 ${m.status === 'Accepted' ? 'text-[#27865A]' : 'text-[#D69A28]'}`}>
                    {m.status}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className={`${cardCls} p-5 space-y-3`}>
            <h3 className="font-display text-sm font-bold">Non-Conformance Reports (NCR) &amp; CAPA</h3>
            <div className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
              {projNCRs.map((n) => (
                <div key={n.id} className="py-3 flex justify-between items-start gap-3">
                  <div>
                    <div className="font-mono text-xs font-semibold text-[#DC5555]">
                      {n.ncrNo} · {n.severity} · {n.location}
                    </div>
                    <div className="text-sm font-medium mt-0.5">{n.issueDescription}</div>
                    <div className="text-xs text-[#718078] mt-1">CAPA: {n.rootCauseAction}</div>
                  </div>
                  <div className="shrink-0">
                    {n.status === 'Rectified & Closed' ? (
                      <span className="text-xs font-semibold text-[#27865A] flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Closed
                      </span>
                    ) : (
                      <button
                        onClick={() => {
                          closeNCR(n.id);
                          showToast(`Verified & closed ${n.ncrNo}`);
                        }}
                        className="px-2.5 py-1 rounded bg-[#27865A] text-white text-xs font-medium"
                      >
                        Verify &amp; Close
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 4. RMC CONCRETE & IS 516 CUBE TESTS */}
      {activeTab === 'rmc' && (
        <div className="space-y-5">
          {/* RMC Deliveries */}
          <div className={`${cardCls} overflow-hidden`}>
            <div className="px-5 py-3.5 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-bold">
                  Ready-Mix Concrete (RMC) Delivery &amp; Slump Control (IS 456 / IS 7861)
                </h3>
                <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                  Monitors transit mixer challans, pour temperature (&lt;30°C Indian hot-weather limit), and slump.
                </p>
              </div>
              <button
                onClick={() => setShowAddRMC(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Log RMC Delivery</span>
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] text-[#718078]">
                    <th className="py-2.5 px-4">Date / Time</th>
                    <th className="py-2.5 px-4">Batching Plant</th>
                    <th className="py-2.5 px-4">Challan No</th>
                    <th className="py-2.5 px-4">Transit Mixer</th>
                    <th className="py-2.5 px-4">Grade</th>
                    <th className="py-2.5 px-4">Location</th>
                    <th className="py-2.5 px-4 text-right">Qty (m³)</th>
                    <th className="py-2.5 px-4 text-right">Temp (°C)</th>
                    <th className="py-2.5 px-4 text-right">Slump (mm)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                  {projRMC.map((r) => (
                    <tr key={r.id}>
                      <td className="py-3 px-4 font-mono text-[#718078]">{r.date}</td>
                      <td className="py-3 px-4 font-semibold">{r.plant}</td>
                      <td className="py-3 px-4 font-mono text-[#B99A65]">{r.challan}</td>
                      <td className="py-3 px-4 font-mono">{r.truck}</td>
                      <td className="py-3 px-4 font-bold text-[#27865A]">{r.grade}</td>
                      <td className="py-3 px-4">{r.loc}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold tabular-nums">{r.qty} m³</td>
                      <td className={`py-3 px-4 text-right font-mono font-bold tabular-nums ${r.temp <= 30 ? 'text-[#27865A]' : 'text-[#DC5555]'}`}>
                        {r.temp}°C
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{r.slump} mm</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Cube Test Register */}
          <div className={`${cardCls} overflow-hidden`}>
            <div className="px-5 py-3.5 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-bold">IS 516 Concrete Cube Compressive Strength Register</h3>
                <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                  7-day &amp; 28-day third-party NABL accredited lab crushing reports ({std.nablLab}).
                </p>
              </div>
              <button
                onClick={() => setShowAddCube(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Log Cube Test</span>
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] text-[#718078]">
                    <th className="py-2.5 px-4">Sample ID</th>
                    <th className="py-2.5 px-4">Grade &amp; Pour Location</th>
                    <th className="py-2.5 px-4">NABL Lab</th>
                    <th className="py-2.5 px-4">Cast Date</th>
                    <th className="py-2.5 px-4">Age</th>
                    <th className="py-2.5 px-4 text-right">Load (kN)</th>
                    <th className="py-2.5 px-4 text-right">Strength (MPa)</th>
                    <th className="py-2.5 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                  {projCubes.map((c) => (
                    <tr key={c.id}>
                      <td className="py-3 px-4 font-mono font-bold text-[#B99A65]">{c.sampleId}</td>
                      <td className="py-3 px-4">
                        <span className="font-mono font-bold mr-2">{c.grade}</span>
                        <span>{c.pourLocation}</span>
                      </td>
                      <td className="py-3 px-4 text-[#718078] dark:text-[#9BB1A7]">{c.lab}</td>
                      <td className="py-3 px-4 font-mono">{c.castDate}</td>
                      <td className="py-3 px-4 font-semibold">{c.age}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{c.crushingLoadKN} kN</td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-[#27865A] tabular-nums">{c.strengthMPa.toFixed(1)}</td>
                      <td className="py-3 px-4 font-semibold text-[#27865A]">{c.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 5. STEEL RECEIVED & TENSILE TESTS */}
      {activeTab === 'steel' && (
        <div className={`${cardCls} overflow-hidden`}>
          <div className="px-5 py-3.5 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold">Steel Rebar Received &amp; NABL Tensile/Bend Register (IS 1786)</h3>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                Fe 550D / Fe 500D TMT shipments, Mill Test Certificates (MTC), and third-party NABL bend/re-bend tests.
              </p>
            </div>
            <button
              onClick={() => setShowAddSteel(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Log Steel Shipment</span>
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] text-[#718078]">
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-4">Challan Ref</th>
                  <th className="py-2.5 px-4">Manufacturer / Brand</th>
                  <th className="py-2.5 px-4">Grade</th>
                  <th className="py-2.5 px-4">Diameter</th>
                  <th className="py-2.5 px-4 text-right">Weight (MT)</th>
                  <th className="py-2.5 px-4">Mill Cert</th>
                  <th className="py-2.5 px-4">NABL 3rd Party Test</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                {projSteel.map((s) => (
                  <tr key={s.id}>
                    <td className="py-3 px-4 font-mono">{s.date}</td>
                    <td className="py-3 px-4 font-mono font-bold text-[#B99A65]">{s.challan}</td>
                    <td className="py-3 px-4 font-semibold">{s.brand}</td>
                    <td className="py-3 px-4 font-mono">{s.grade}</td>
                    <td className="py-3 px-4 font-mono">{s.dia}</td>
                    <td className="py-3 px-4 text-right font-mono font-bold tabular-nums">{s.wt} MT</td>
                    <td className="py-3 px-4 font-semibold text-[#27865A]">{s.millCert}</td>
                    <td className="py-3 px-4 font-semibold text-[#27865A]">{s.labTest}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 6. SUBCONTRACTOR IPC BILLS (INR) */}
      {activeTab === 'ipc' && (
        <div className={`${cardCls} overflow-hidden`}>
          <div className="px-5 py-3.5 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold">Subcontractor Work Payment Certificates (IPC — INR ₹)</h3>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                Cross-references site WIR QA/QC clearance against claimed subcontractor bills prior to RA certification.
              </p>
            </div>
            <button
              onClick={() => setShowAddIPC(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Subcontractor IPC</span>
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] text-[#718078]">
                  <th className="py-2.5 px-4">IPC Ref</th>
                  <th className="py-2.5 px-4">Subcontractor</th>
                  <th className="py-2.5 px-4">Work Trade Scope</th>
                  <th className="py-2.5 px-4">Location</th>
                  <th className="py-2.5 px-4 text-right">Claimed (₹)</th>
                  <th className="py-2.5 px-4">QA/QC Clearance</th>
                  <th className="py-2.5 px-4 text-right">Certified (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                {projIPCs.map((b) => (
                  <tr key={b.id}>
                    <td className="py-3 px-4 font-mono font-bold text-[#B99A65]">{b.ipcNo}</td>
                    <td className="py-3 px-4 font-semibold">{b.subcontractor}</td>
                    <td className="py-3 px-4">{b.scope}</td>
                    <td className="py-3 px-4 text-[#718078]">{b.location}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{formatINR(b.claimedINR)}</td>
                    <td className="py-3 px-4 font-semibold text-[#27865A]">{b.qaClearance}</td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-[#27865A] tabular-nums">
                      {formatINR(b.certifiedINR)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 7. INDIAN AUTHORITIES CONFIG */}
      {activeTab === 'settings' && (
        <div className={`${cardCls} p-5 space-y-4`}>
          <div className="flex flex-wrap justify-between items-center gap-2 border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-3">
            <div>
              <h3 className="font-display text-base font-bold">Indian QA/QC &amp; Municipal Authority Configuration</h3>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                {std.municipalBody} · NABL Accredited Testing · IS 456 / IS 516 / IS 1786
              </p>
            </div>
            <span className="font-mono text-xs font-bold text-[#27865A]">{std.municipalShort} Framework Active</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div><label className="block font-semibold text-[#718078] mb-1">Active Project</label><input readOnly value={activeProject.name} className={inputCls} /></div>
            <div><label className="block font-semibold text-[#718078] mb-1">Municipal Permit #</label><input readOnly value={std.permitNumber} className={`${inputCls} font-mono`} /></div>
            <div><label className="block font-semibold text-[#718078] mb-1">NABL Accredited Lab</label><input readOnly value={std.nablLab} className={inputCls} /></div>
            <div><label className="block font-semibold text-[#718078] mb-1">Supervising Consultant</label><input readOnly value={activeProject.consultant} className={inputCls} /></div>
            <div><label className="block font-semibold text-[#718078] mb-1">Currency &amp; Tax</label><input readOnly value="INR (₹) · GST 18% / TDS 194C" className={inputCls} /></div>
            <div><label className="block font-semibold text-[#718078] mb-1">Testing Standards</label><input readOnly value="IS 456 · IS 516 · IS 1786 · NBC 2016" className={inputCls} /></div>
          </div>
        </div>
      )}

      {/* MODAL: Add WIR */}
      {showAddWIR && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addWIR({
                ...wirForm,
                projectId: activeProject.id,
                wirNo: `WIR-${activeProject.code}-${Math.floor(300 + Math.random() * 699)}`,
                inspectionDate: '2026-11-18',
                result: 'Approved',
              });
              setShowAddWIR(false);
              showToast('Raised Work Inspection Request (WIR)');
            }}
            className="w-full max-w-md bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3"
          >
            <div className="flex justify-between items-center">
              <h4 className="font-display font-bold text-sm">Raise Work Inspection Request (WIR)</h4>
              <button type="button" onClick={() => setShowAddWIR(false)}><X className="w-4 h-4" /></button>
            </div>
            <input required placeholder="Zone / Floor" value={wirForm.location} onChange={(e) => setWirForm({ ...wirForm, location: e.target.value })} className={inputCls} />
            <input required placeholder="Inspection Activity" value={wirForm.activity} onChange={(e) => setWirForm({ ...wirForm, activity: e.target.value })} className={inputCls} />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAddWIR(false)} className="px-3 py-1.5 text-xs border rounded-lg">Cancel</button>
              <button type="submit" className="px-4 py-1.5 text-xs bg-[#062B23] text-white rounded-lg font-semibold">Submit WIR</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: Add RMC */}
      {showAddRMC && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setQaState((prev) => ({
                ...prev,
                rmcDeliveries: {
                  ...prev.rmcDeliveries,
                  [activeProject.id]: [
                    { ...rmcForm, id: `RMC-${Date.now()}`, projectId: activeProject.id, date: '2026-11-18 11:15 IST' },
                    ...projRMC,
                  ],
                },
              }));
              setShowAddRMC(false);
              showToast(`Logged RMC delivery ${rmcForm.challan}`);
            }}
            className="w-full max-w-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3"
          >
            <div className="flex justify-between items-center">
              <h4 className="font-display font-bold text-sm">Log RMC Transit Mixer Delivery</h4>
              <button type="button" onClick={() => setShowAddRMC(false)}><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="Batching Plant" value={rmcForm.plant} onChange={(e) => setRmcForm({ ...rmcForm, plant: e.target.value })} className={inputCls} />
              <input required placeholder="Challan No" value={rmcForm.challan} onChange={(e) => setRmcForm({ ...rmcForm, challan: e.target.value })} className={inputCls} />
              <input required placeholder="Truck No" value={rmcForm.truck} onChange={(e) => setRmcForm({ ...rmcForm, truck: e.target.value })} className={inputCls} />
              <input required placeholder="Concrete Grade" value={rmcForm.grade} onChange={(e) => setRmcForm({ ...rmcForm, grade: e.target.value })} className={inputCls} />
              <input required placeholder="Pour Location" value={rmcForm.loc} onChange={(e) => setRmcForm({ ...rmcForm, loc: e.target.value })} className={`${inputCls} col-span-2`} />
              <div><label className="text-[10px]">Qty (m³)</label><input type="number" value={rmcForm.qty} onChange={(e) => setRmcForm({ ...rmcForm, qty: Number(e.target.value) })} className={inputCls} /></div>
              <div><label className="text-[10px]">Arrival Temp (°C)</label><input type="number" value={rmcForm.temp} onChange={(e) => setRmcForm({ ...rmcForm, temp: Number(e.target.value) })} className={inputCls} /></div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAddRMC(false)} className="px-3 py-1.5 text-xs border rounded-lg">Cancel</button>
              <button type="submit" className="px-4 py-1.5 text-xs bg-[#062B23] text-white rounded-lg font-semibold">Save Delivery</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: Add Cube */}
      {showAddCube && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setQaState((prev) => ({
                ...prev,
                extraCubes: [
                  {
                    ...cubeForm,
                    id: `CUBE-${Date.now()}`,
                    projectId: activeProject.id,
                    castDate: '2026-10-21',
                    crushingLoadKN: Math.round(cubeForm.strengthMPa * 22.5),
                    status: 'Passed (IS 516)',
                  },
                  ...prev.extraCubes,
                ],
              }));
              setShowAddCube(false);
              showToast(`Logged IS 516 cube result ${cubeForm.sampleId}`);
            }}
            className="w-full max-w-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3"
          >
            <div className="flex justify-between items-center">
              <h4 className="font-display font-bold text-sm">Log IS 516 Concrete Cube Test</h4>
              <button type="button" onClick={() => setShowAddCube(false)}><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="Sample ID" value={cubeForm.sampleId} onChange={(e) => setCubeForm({ ...cubeForm, sampleId: e.target.value })} className={inputCls} />
              <input required placeholder="Grade (M50)" value={cubeForm.grade} onChange={(e) => setCubeForm({ ...cubeForm, grade: e.target.value })} className={inputCls} />
              <input required placeholder="Pour Location" value={cubeForm.pourLocation} onChange={(e) => setCubeForm({ ...cubeForm, pourLocation: e.target.value })} className={`${inputCls} col-span-2`} />
              <select value={cubeForm.age} onChange={(e) => setCubeForm({ ...cubeForm, age: e.target.value as '7-Day' | '28-Day' })} className={inputCls}>
                <option value="7-Day">7-Day</option>
                <option value="28-Day">28-Day</option>
              </select>
              <input type="number" step="0.1" placeholder="Strength (MPa)" value={cubeForm.strengthMPa} onChange={(e) => setCubeForm({ ...cubeForm, strengthMPa: Number(e.target.value) })} className={inputCls} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAddCube(false)} className="px-3 py-1.5 text-xs border rounded-lg">Cancel</button>
              <button type="submit" className="px-4 py-1.5 text-xs bg-[#062B23] text-white rounded-lg font-semibold">Save Cube Result</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: Add Steel */}
      {showAddSteel && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setQaState((prev) => ({
                ...prev,
                steelShipments: {
                  ...prev.steelShipments,
                  [activeProject.id]: [
                    {
                      ...steelForm,
                      id: `STL-${Date.now()}`,
                      projectId: activeProject.id,
                      date: '2026-11-18',
                      millCert: 'MTC Verified',
                    },
                    ...projSteel,
                  ],
                },
              }));
              setShowAddSteel(false);
              showToast(`Logged Fe 550D steel shipment ${steelForm.challan}`);
            }}
            className="w-full max-w-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3"
          >
            <div className="flex justify-between items-center">
              <h4 className="font-display font-bold text-sm">Log Steel Rebar Shipment (IS 1786)</h4>
              <button type="button" onClick={() => setShowAddSteel(false)}><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="Challan Ref" value={steelForm.challan} onChange={(e) => setSteelForm({ ...steelForm, challan: e.target.value })} className={inputCls} />
              <input required placeholder="Brand" value={steelForm.brand} onChange={(e) => setSteelForm({ ...steelForm, brand: e.target.value })} className={inputCls} />
              <input required placeholder="Diameter Range" value={steelForm.dia} onChange={(e) => setSteelForm({ ...steelForm, dia: e.target.value })} className={inputCls} />
              <input type="number" placeholder="Weight (MT)" value={steelForm.wt} onChange={(e) => setSteelForm({ ...steelForm, wt: Number(e.target.value) })} className={inputCls} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAddSteel(false)} className="px-3 py-1.5 text-xs border rounded-lg">Cancel</button>
              <button type="submit" className="px-4 py-1.5 text-xs bg-[#062B23] text-white rounded-lg font-semibold">Save Shipment</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: Add IPC */}
      {showAddIPC && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setQaState((prev) => ({
                ...prev,
                ipcBills: {
                  ...prev.ipcBills,
                  [activeProject.id]: [
                    { ...ipcForm, id: `IPC-${Date.now()}`, projectId: activeProject.id, qaClearance: 'Cleared 100% (WIR)' },
                    ...projIPCs,
                  ],
                },
              }));
              setShowAddIPC(false);
              showToast(`Created Subcontractor IPC ${ipcForm.ipcNo}`);
            }}
            className="w-full max-w-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3"
          >
            <div className="flex justify-between items-center">
              <h4 className="font-display font-bold text-sm">Create Subcontractor IPC Record (INR ₹)</h4>
              <button type="button" onClick={() => setShowAddIPC(false)}><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="IPC Ref #" value={ipcForm.ipcNo} onChange={(e) => setIpcForm({ ...ipcForm, ipcNo: e.target.value })} className={inputCls} />
              <input required placeholder="Subcontractor Name" value={ipcForm.subcontractor} onChange={(e) => setIpcForm({ ...ipcForm, subcontractor: e.target.value })} className={inputCls} />
              <input required placeholder="Work Scope" value={ipcForm.scope} onChange={(e) => setIpcForm({ ...ipcForm, scope: e.target.value })} className={inputCls} />
              <input required placeholder="Location" value={ipcForm.location} onChange={(e) => setIpcForm({ ...ipcForm, location: e.target.value })} className={inputCls} />
              <div><label className="text-[10px]">Claimed Amount (₹)</label><input type="number" value={ipcForm.claimedINR} onChange={(e) => setIpcForm({ ...ipcForm, claimedINR: Number(e.target.value) })} className={inputCls} /></div>
              <div><label className="text-[10px]">Certified Amount (₹)</label><input type="number" value={ipcForm.certifiedINR} onChange={(e) => setIpcForm({ ...ipcForm, certifiedINR: Number(e.target.value) })} className={inputCls} /></div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAddIPC(false)} className="px-3 py-1.5 text-xs border rounded-lg">Cancel</button>
              <button type="submit" className="px-4 py-1.5 text-xs bg-[#062B23] text-white rounded-lg font-semibold">Save IPC</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
