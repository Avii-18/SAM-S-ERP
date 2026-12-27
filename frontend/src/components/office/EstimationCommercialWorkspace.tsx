import React, { useState, useEffect, useRef, useMemo } from 'react';
import Chart from 'chart.js/auto';
import {
  Briefcase,
  Boxes,
  Printer,
  Plus,
  FolderOpen,
  Sliders,
  BarChart3,
  Gavel,
  ListOrdered,
  Scale,
  FileSignature,
  GitCompare,
  Sparkles,
  Pencil,
  Trash2,
  CheckCircle2,
  X,
  RotateCw,
  Search,
  Calculator,
  ClipboardCheck,
  TrendingUp,
  FileSpreadsheet,
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { ImportButton } from '../import/ImportButton';
import { formatINR, formatCrores, exportToExcel } from '../../utils/formatters';
import {
  BOQItem,
  CommercialBudgetConfig,
  ContractCommercialTerms,
  QTOProjectConfig,
  TenderBid,
  VariationOrder,
} from '../../types/erp';
import {
  COMMERCIAL_BUILDING_TYPES,
  INDIAN_QS_COEFF,
  buildDefaultQTOConfig,
  generateIndianParametricBOQ,
  inferProjectFloorsAndBasements,
  resolveIndianCityFactor,
} from '../../utils/estimationIndianEngine';

type SuiteModule = 'comm' | 'qto';
type CommTab =
  | 'comm-dashboard'
  | 'comm-tendering'
  | 'comm-boq'
  | 'comm-budget'
  | 'comm-contract'
  | 'comm-variations'
  | 'comm-config';
type QTOTab = 'qto-setup' | 'qto-boq' | 'qto-tracker' | 'qto-analytics';
type AnySubTab = CommTab | QTOTab;

const COMM_FOLDERS: Array<{ id: CommTab; name: string; label: string }> = [
  { id: 'comm-dashboard', name: '01_Executive_Dashboard', label: 'Executive Dashboard' },
  { id: 'comm-tendering', name: '02_Tender_&_Bidding_Docs', label: 'Tendering' },
  { id: 'comm-boq', name: '03_QS_&_Master_BOQ', label: 'QS & Master BOQ' },
  { id: 'comm-budget', name: '04_Budget_&_Margin_Controls', label: 'Budget Control' },
  { id: 'comm-contract', name: '05_Contracts_&_IPC_Billing', label: 'Contracts & RA Billing' },
  { id: 'comm-variations', name: '06_Variation_Orders_Register', label: 'Variation Orders' },
  { id: 'comm-config', name: '07_Project_Controls_Setup', label: 'Project Controls Setup' },
];

const QTO_FOLDERS: Array<{ id: QTOTab; name: string; label: string }> = [
  { id: 'qto-setup', name: '01_Building_Config_&_Specs', label: '1. Building Config & Specs' },
  { id: 'qto-boq', name: '02_Quantity_Takeoff_BOQ', label: '2. Quantity Takeoff (BOQ)' },
  { id: 'qto-tracker', name: '03_Cost_&_Site_Tracker', label: '3. Cost & Site Tracker' },
  { id: 'qto-analytics', name: '04_Budget_KPI_Dashboard', label: '4. QTO Budget KPI Dashboard' },
];

const QTO_CATEGORIES = [
  'Earthwork',
  'Concrete Works',
  'Steel Structure',
  'Masonry',
  'Finishes',
  'MEP',
  'Openings',
  'Waterproofing',
  'Vertical Transport',
  'External Works',
  'Preliminaries',
  'Other',
];

const COMM_DISCIPLINES = [
  'Civil & Structural',
  'MEP Services',
  'Architectural Finishes',
  'Misc & External',
];

export const EstimationCommercialWorkspace: React.FC = () => {
  const {
    activeProject,
    projects,
    setActiveProjectId,
    boqItems,
    tenders,
    preBidQueries,
    commercialBudgets,
    contractCommercialTerms,
    qtoConfigs,
    variationOrders,
    raBills,
    addBOQItem,
    updateBOQItem,
    deleteBOQItem,
    replaceProjectBOQItems,
    updateBOQExecuted,
    saveTenderBid,
    addPreBidQuery,
    updatePreBidQuery,
    deletePreBidQuery,
    updateCommercialBudget,
    updateContractCommercialTerms,
    addRABill,
    certifyRABill,
    deleteRABill,
    addVariationOrder,
    updateVariationOrder,
    deleteVariationOrder,
    updateQTOConfig,
    updateProjectControls,
    createPMOProject,
    theme,
  } = useERP();

  const [activeModule, setActiveModule] = useState<SuiteModule>('comm');
  const [activeSubTab, setActiveSubTab] = useState<AnySubTab>('comm-dashboard');
  const [statusToast, setStatusToast] = useState<{ kind: 'ok' | 'warn'; msg: string } | null>(null);

  // Modals
  const [showNewProjModal, setShowNewProjModal] = useState(false);
  const [showPreBidModal, setShowPreBidModal] = useState(false);
  const [showRAModal, setShowRAModal] = useState(false);
  const [showVOModal, setShowVOModal] = useState(false);
  const [showQTOCustomModal, setShowQTOCustomModal] = useState(false);

  // Filters
  const [qtoSearch, setQtoSearch] = useState('');
  const [qtoCategoryFilter, setQtoCategoryFilter] = useState('ALL');

  // Charts
  const disciplineChartRef = useRef<HTMLCanvasElement>(null);
  const budgetVarChartRef = useRef<HTMLCanvasElement>(null);
  const qtoCatChartRef = useRef<HTMLCanvasElement>(null);
  const qtoCompChartRef = useRef<HTMLCanvasElement>(null);

  const showToast = (msg: string, kind: 'ok' | 'warn' = 'ok') => {
    setStatusToast({ msg, kind });
    setTimeout(() => setStatusToast(null), 4000);
  };

  // Active Project Derived Collections
  const projectBOQ = useMemo(
    () => boqItems.filter((b) => b.projectId === activeProject.id),
    [boqItems, activeProject.id]
  );
  const projectTenders = useMemo(
    () => tenders.filter((t) => t.projectId === activeProject.id),
    [tenders, activeProject.id]
  );
  const projectPreBids = useMemo(
    () => preBidQueries.filter((q) => q.projectId === activeProject.id),
    [preBidQueries, activeProject.id]
  );
  const projectVOs = useMemo(
    () => variationOrders.filter((v) => v.projectId === activeProject.id),
    [variationOrders, activeProject.id]
  );
  const projectRAs = useMemo(
    () => raBills.filter((r) => r.projectId === activeProject.id),
    [raBills, activeProject.id]
  );

  const activeBudget: CommercialBudgetConfig = useMemo(() => {
    const existing = commercialBudgets[activeProject.id];
    if (existing) return existing;
    return {
      contractVal: activeProject.baselineBudget || 120000000,
      marginPct: 14.0,
      contingency: Math.round((activeProject.baselineBudget || 120000000) * 0.05),
      overhead: Math.round((activeProject.baselineBudget || 120000000) * 0.03),
    };
  }, [commercialBudgets, activeProject.id, activeProject.baselineBudget]);

  const activeTerms: ContractCommercialTerms = useMemo(() => {
    const existing = contractCommercialTerms[activeProject.id];
    if (existing) return existing;
    return {
      startDate: activeProject.startDate || '2026-01-15',
      retentionPct: 10,
      advanceRec: Math.round((activeProject.baselineBudget || 100000000) * 0.1),
      dlpMonths: 12,
      gstPct: 18,
      tdsPct: 2,
    };
  }, [contractCommercialTerms, activeProject.id, activeProject.startDate, activeProject.baselineBudget]);

  const activeQTOConfig: QTOProjectConfig = useMemo(() => {
    return qtoConfigs[activeProject.id] || buildDefaultQTOConfig(activeProject);
  }, [qtoConfigs, activeProject]);

  const estMode = activeProject.estMode || (activeProject.controlMode === 'BENCHMARK' ? 'BENCHMARK' : 'DETAILED');
  const finishTier: 'Economy' | 'Standard' | 'Luxury' =
    activeProject.finishTier ||
    (activeProject.grade === 'Luxury' ? 'Luxury' : 'Standard');
  const { floors: inferredFloors, basements: inferredBasements } = useMemo(
    () => inferProjectFloorsAndBasements(activeProject),
    [activeProject]
  );

  // Commercial Aggregates
  const totalBOQValue = useMemo(
    () => projectBOQ.reduce((sum, item) => sum + item.boqQty * item.rate, 0),
    [projectBOQ]
  );
  const totalActualSpent = useMemo(
    () =>
      projectBOQ.reduce(
        (sum, item) => sum + (item.executedQty || 0) * (item.actualRate ?? item.rate),
        0
      ),
    [projectBOQ]
  );
  const totalExecutedPlannedValue = useMemo(
    () => projectBOQ.reduce((sum, item) => sum + (item.executedQty || 0) * item.rate, 0),
    [projectBOQ]
  );
  const approvedVars = useMemo(
    () => projectVOs.filter((v) => v.status === 'Approved').reduce((s, v) => s + v.amount, 0),
    [projectVOs]
  );
  const pendingVars = useMemo(
    () =>
      projectVOs
        .filter((v) => v.status === 'Submitted' || v.status === 'Draft')
        .reduce((s, v) => s + (v.claimedAmount ?? v.amount), 0),
    [projectVOs]
  );
  const grossBilled = useMemo(
    () => projectRAs.reduce((s, r) => s + r.grossValue, 0),
    [projectRAs]
  );
  const totalRetentionHeld = useMemo(
    () => projectRAs.reduce((s, r) => s + (r.grossValue * r.retentionPct) / 100, 0),
    [projectRAs]
  );

  const contractVal = activeBudget.contractVal || totalBOQValue || activeProject.baselineBudget;
  const marginVal = contractVal * (activeBudget.marginPct / 100);
  const allowableCost = contractVal - marginVal;
  const commercialVariance = allowableCost - totalBOQValue;
  const costPerSqFt = activeProject.buaSqFt > 0 ? totalBOQValue / activeProject.buaSqFt : 0;

  // QTO Aggregates
  const qtoSubtotal = totalBOQValue;
  const qtoContingencyAmt = qtoSubtotal * ((activeQTOConfig.contingencyPercent || 0) / 100);
  const qtoGrandTotalExclGST = qtoSubtotal + qtoContingencyAmt;
  const qtoGstAmt = qtoGrandTotalExclGST * ((activeQTOConfig.gstPct ?? 18) / 100);
  const qtoTotalInclGST = qtoGrandTotalExclGST + qtoGstAmt;
  const qtoUnitCost = activeQTOConfig.builtArea > 0 ? qtoGrandTotalExclGST / activeQTOConfig.builtArea : 0;
  const qtoSpentPct = qtoSubtotal > 0 ? (totalActualSpent / qtoSubtotal) * 100 : 0;
  const qtoNetVariance = totalActualSpent - qtoSubtotal;
  const qtoPhysicalProgressPct =
    qtoSubtotal > 0 ? (totalExecutedPlannedValue / qtoSubtotal) * 100 : activeProject.progress;

  // Editable local form states synced to activeProject
  const primaryTender = projectTenders[0];
  const [tenderForm, setTenderForm] = useState({
    id: primaryTender?.id || '',
    tenderNo: primaryTender?.tenderNo || `TND-2026-${activeProject.code}`,
    packageTitle: primaryTender?.packageTitle || `${activeProject.name} Main Works Package`,
    issuingAuthority: primaryTender?.issuingAuthority || "SAM'S Infrastructure Procurement Cell",
    submissionDate: primaryTender?.submissionDate || activeProject.startDate,
    emdAmount: primaryTender?.emdAmount || Math.round((activeProject.baselineBudget || 100000000) * 0.025),
    winProbPct: primaryTender?.winProbPct ?? 70,
    clientBudget: primaryTender?.clientBudget ?? Math.round((activeProject.baselineBudget || 100000000) * 1.05),
    estimatedValue: primaryTender?.estimatedValue ?? (activeProject.baselineBudget || 100000000),
    status: (primaryTender?.status || 'In Progress') as TenderBid['status'],
    commercialLead: primaryTender?.commercialLead || 'Suresh Menon, Lead QS',
  });

  useEffect(() => {
    const t = projectTenders[0];
    setTenderForm({
      id: t?.id || '',
      tenderNo: t?.tenderNo || `TND-2026-${activeProject.code}`,
      packageTitle: t?.packageTitle || `${activeProject.name} Main Works Package`,
      issuingAuthority: t?.issuingAuthority || "SAM'S Infrastructure Procurement Cell",
      submissionDate: t?.submissionDate || activeProject.startDate,
      emdAmount: t?.emdAmount ?? Math.round((activeProject.baselineBudget || 100000000) * 0.025),
      winProbPct: t?.winProbPct ?? 70,
      clientBudget: t?.clientBudget ?? Math.round((activeProject.baselineBudget || 100000000) * 1.05),
      estimatedValue: t?.estimatedValue ?? (activeProject.baselineBudget || 100000000),
      status: t?.status || 'In Progress',
      commercialLead: t?.commercialLead || 'Suresh Menon, Lead QS',
    });
  }, [activeProject.id, projectTenders, activeProject.code, activeProject.name, activeProject.startDate, activeProject.baselineBudget]);

  // Inline BOQ Form (Comm tab 1.3)
  const [boqEditId, setBoqEditId] = useState<string>('');
  const [boqForm, setBoqForm] = useState({
    discipline: 'Civil & Structural',
    category: 'Concrete Works',
    boqCode: 'CIV-310',
    isCode: 'IS 456:2000',
    description: '',
    unit: 'm³',
    boqQty: 500,
    rate: 8200,
    drawingRef: 'STR-DRW-102',
  });

  // Budget Control form state
  const [budgetForm, setBudgetForm] = useState<CommercialBudgetConfig>(activeBudget);
  useEffect(() => {
    setBudgetForm(activeBudget);
  }, [activeBudget]);

  // Contract Terms form state
  const [termsForm, setTermsForm] = useState<ContractCommercialTerms>(activeTerms);
  useEffect(() => {
    setTermsForm(activeTerms);
  }, [activeTerms]);

  // Commercial Project Controls Setup form
  const [cfgForm, setCfgForm] = useState({
    name: activeProject.name,
    code: activeProject.code,
    location: activeProject.location,
    type: activeProject.type,
    buaSqFt: activeProject.buaSqFt,
    contractType: activeProject.contractType,
    currencySymbol: activeProject.currencySymbol || '₹ ',
    floors: inferredFloors,
    basements: inferredBasements,
    finishTier,
    estMode: estMode as 'DETAILED' | 'BENCHMARK',
  });

  useEffect(() => {
    setCfgForm({
      name: activeProject.name,
      code: activeProject.code,
      location: activeProject.location,
      type: activeProject.type,
      buaSqFt: activeProject.buaSqFt,
      contractType: activeProject.contractType,
      currencySymbol: activeProject.currencySymbol || '₹ ',
      floors: inferredFloors,
      basements: inferredBasements,
      finishTier,
      estMode: estMode as 'DETAILED' | 'BENCHMARK',
    });
  }, [activeProject, inferredFloors, inferredBasements, finishTier, estMode]);

  // QTO Setup Form state
  const [qtoForm, setQtoForm] = useState<QTOProjectConfig>(activeQTOConfig);
  useEffect(() => {
    setQtoForm(activeQTOConfig);
  }, [activeQTOConfig]);

  // Modal Form states
  const [newProjForm, setNewProjForm] = useState({
    name: '',
    code: `PRJ-IN-${projects.length + 1}`,
    location: 'BKC, Mumbai, Maharashtra',
    buaSqFt: 150000,
    floors: 18,
    basements: 2,
    type: COMMERCIAL_BUILDING_TYPES[0],
  });

  const [preBidForm, setPreBidForm] = useState({
    clauseRef: 'IS 456:2000 Cl. 15 / Standard DSR',
    query: '',
  });

  const [raForm, setRaForm] = useState({
    billNumber: `RA-${String(projectRAs.length + 1).padStart(2, '0')}`,
    periodEnd: new Date().toISOString().slice(0, 10),
    grossValue: 25000000,
    mobAdvanceRecovery: 1250000,
  });

  useEffect(() => {
    setRaForm((prev) => ({
      ...prev,
      billNumber: `RA-${String(projectRAs.length + 1).padStart(2, '0')}`,
    }));
  }, [projectRAs.length, activeProject.id]);

  const [voEditId, setVoEditId] = useState('');
  const [voForm, setVoForm] = useState({
    voNumber: `VO-${String(projectVOs.length + 1).padStart(2, '0')}`,
    title: '',
    reason: 'Consultant structural / facade specification revision',
    claimedAmount: 1500000,
    amount: 1200000,
    impactDays: 5,
    status: 'Submitted' as VariationOrder['status'],
  });

  const [qtoCustomForm, setQtoCustomForm] = useState({
    description: '',
    category: 'Waterproofing',
    unit: 'sq.m',
    boqQty: 250,
    rate: 620,
  });

  // Switch suite module cleanly
  const handleSwitchModule = (mod: SuiteModule) => {
    setActiveModule(mod);
    setActiveSubTab(mod === 'comm' ? 'comm-dashboard' : 'qto-setup');
  };

  // Switch tab cleanly (auto-switches suite if triggered from folder tree)
  const handleSwitchTab = (tabId: AnySubTab) => {
    if (tabId.startsWith('comm-')) {
      setActiveModule('comm');
    } else {
      setActiveModule('qto');
    }
    setActiveSubTab(tabId);
  };

  // Chart.js Effects — Commercial Dashboard
  useEffect(() => {
    if (activeModule !== 'comm' || activeSubTab !== 'comm-dashboard') return;

    const isDark = theme === 'dark';
    const textColor = isDark ? '#9BB1A7' : '#718078';
    const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';

    let discChart: Chart | null = null;
    let varChart: Chart | null = null;

    if (disciplineChartRef.current) {
      const discMap: Record<string, number> = {};
      projectBOQ.forEach((item) => {
        const key = item.discipline || item.category || 'General Works';
        discMap[key] = (discMap[key] || 0) + item.boqQty * item.rate;
      });
      const labels = Object.keys(discMap).length > 0 ? Object.keys(discMap) : ['Civil & Structural', 'MEP Services', 'Architectural Finishes'];
      const data = Object.values(discMap).length > 0 ? Object.values(discMap) : [118000000, 52000000, 48000000];

      discChart = new Chart(disciplineChartRef.current, {
        type: 'doughnut',
        data: {
          labels,
          datasets: [
            {
              data: data.map((v) => Number((v / 1e7).toFixed(2))),
              backgroundColor: ['#062B23', '#27865A', '#B99A65', '#2E6F95', '#DC5555', '#64748B'],
              borderWidth: 1,
              borderColor: isDark ? '#0D2620' : '#FFFFFF',
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: 'right',
              labels: { color: textColor, font: { size: 11 } },
            },
            tooltip: {
              callbacks: {
                label: (ctx) => `${ctx.label}: ₹${ctx.raw} Cr`,
              },
            },
          },
        },
      });
    }

    if (budgetVarChartRef.current) {
      varChart = new Chart(budgetVarChartRef.current, {
        type: 'bar',
        data: {
          labels: ['Contract Value', 'QS BOQ Estimate', 'Approved VOs', 'Revised Contract'],
          datasets: [
            {
              label: 'Value (₹ Crores)',
              data: [
                Number((contractVal / 1e7).toFixed(2)),
                Number((totalBOQValue / 1e7).toFixed(2)),
                Number((approvedVars / 1e7).toFixed(2)),
                Number(((contractVal + approvedVars) / 1e7).toFixed(2)),
              ],
              backgroundColor: ['#062B23', '#27865A', '#B99A65', '#2E6F95'],
              borderRadius: 6,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { labels: { color: textColor, font: { size: 11 } } },
          },
          scales: {
            x: { ticks: { color: textColor, font: { size: 11 } }, grid: { display: false } },
            y: {
              beginAtZero: true,
              ticks: {
                color: textColor,
                font: { size: 11 },
                callback: (v) => `₹${v} Cr`,
              },
              grid: { color: gridColor },
            },
          },
        },
      });
    }

    return () => {
      if (discChart) discChart.destroy();
      if (varChart) varChart.destroy();
    };
  }, [activeModule, activeSubTab, projectBOQ, contractVal, totalBOQValue, approvedVars, theme]);

  // Chart.js Effects — QTO Analytics Dashboard
  useEffect(() => {
    if (activeModule !== 'qto' || activeSubTab !== 'qto-analytics') return;

    const isDark = theme === 'dark';
    const textColor = isDark ? '#9BB1A7' : '#718078';
    const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';

    let catChart: Chart | null = null;
    let compChart: Chart | null = null;

    if (qtoCatChartRef.current) {
      const catMap: Record<string, number> = {};
      projectBOQ.forEach((item) => {
        const key = item.category || item.discipline || 'Other';
        catMap[key] = (catMap[key] || 0) + item.boqQty * item.rate;
      });
      const labels = Object.keys(catMap).length > 0 ? Object.keys(catMap) : ['Concrete Works', 'MEP', 'Finishes'];
      const data = Object.values(catMap).length > 0 ? Object.values(catMap) : [10000000, 6000000, 4000000];

      catChart = new Chart(qtoCatChartRef.current, {
        type: 'doughnut',
        data: {
          labels,
          datasets: [
            {
              data: data.map((v) => Number((v / 1e7).toFixed(2))),
              backgroundColor: [
                '#27865A',
                '#2E6F95',
                '#B99A65',
                '#DC5555',
                '#062B23',
                '#5B8291',
                '#64748B',
              ],
              borderWidth: 1,
              borderColor: isDark ? '#0D2620' : '#FFFFFF',
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'right', labels: { color: textColor, font: { size: 11 } } },
            tooltip: {
              callbacks: {
                label: (ctx) => `${ctx.label}: ₹${ctx.raw} Cr`,
              },
            },
          },
        },
      });
    }

    if (qtoCompChartRef.current) {
      compChart = new Chart(qtoCompChartRef.current, {
        type: 'bar',
        data: {
          labels: ['BOQ Budget vs. Site Execution'],
          datasets: [
            {
              label: 'Planned BOQ Budget (₹ Cr)',
              data: [Number((qtoSubtotal / 1e7).toFixed(2))],
              backgroundColor: '#27865A',
              borderRadius: 6,
            },
            {
              label: 'Actual Executed Spend (₹ Cr)',
              data: [Number((totalActualSpent / 1e7).toFixed(2))],
              backgroundColor: '#2E6F95',
              borderRadius: 6,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { labels: { color: textColor, font: { size: 11 } } } },
          scales: {
            x: { ticks: { color: textColor, font: { size: 11 } }, grid: { display: false } },
            y: {
              beginAtZero: true,
              ticks: { color: textColor, font: { size: 11 }, callback: (v) => `₹${v} Cr` },
              grid: { color: gridColor },
            },
          },
        },
      });
    }

    return () => {
      if (catChart) catChart.destroy();
      if (compChart) compChart.destroy();
    };
  }, [activeModule, activeSubTab, projectBOQ, qtoSubtotal, totalActualSpent, theme]);

  // Handlers
  const handleSaveTender = (e: React.FormEvent) => {
    e.preventDefault();
    saveTenderBid({
      id: tenderForm.id || undefined,
      projectId: activeProject.id,
      tenderNo: tenderForm.tenderNo,
      packageTitle: tenderForm.packageTitle,
      issuingAuthority: tenderForm.issuingAuthority,
      submissionDate: tenderForm.submissionDate,
      emdAmount: Number(tenderForm.emdAmount) || 0,
      winProbPct: Number(tenderForm.winProbPct) || 0,
      clientBudget: Number(tenderForm.clientBudget) || 0,
      estimatedValue: Number(tenderForm.estimatedValue) || 0,
      status: tenderForm.status,
      commercialLead: tenderForm.commercialLead,
    });
    showToast(`Tender strategy ${tenderForm.tenderNo} saved to Commercial Register.`);
  };

  const handleSaveBOQLine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!boqForm.description.trim()) return;
    if (boqEditId) {
      updateBOQItem(boqEditId, {
        discipline: boqForm.discipline,
        category: boqForm.category || boqForm.discipline,
        boqCode: boqForm.boqCode,
        isCode: boqForm.isCode,
        description: boqForm.description,
        unit: boqForm.unit,
        boqQty: Number(boqForm.boqQty) || 0,
        rate: Number(boqForm.rate) || 0,
        drawingRef: boqForm.drawingRef || 'GEN-01',
      });
      setBoqEditId('');
      showToast('Master BOQ line item updated.');
    } else {
      addBOQItem({
        projectId: activeProject.id,
        discipline: boqForm.discipline,
        category: boqForm.category || boqForm.discipline,
        boqCode: boqForm.boqCode || `IND-${projectBOQ.length + 101}`,
        isCode: boqForm.isCode || 'IS 1200',
        description: boqForm.description,
        unit: boqForm.unit || 'm³',
        boqQty: Number(boqForm.boqQty) || 0,
        executedQty: 0,
        rate: Number(boqForm.rate) || 0,
        actualRate: Number(boqForm.rate) || 0,
        drawingRef: boqForm.drawingRef || 'GEN-01',
      });
      showToast('Added new IS-code BOQ line item.');
    }
    setBoqForm({
      discipline: 'Civil & Structural',
      category: 'Concrete Works',
      boqCode: `CIV-${310 + projectBOQ.length}`,
      isCode: 'IS 456:2000',
      description: '',
      unit: 'm³',
      boqQty: 250,
      rate: 8200,
      drawingRef: 'STR-DRW-102',
    });
  };

  const handleEditBOQRow = (item: BOQItem) => {
    setBoqEditId(item.id);
    setBoqForm({
      discipline: item.discipline || 'Civil & Structural',
      category: item.category,
      boqCode: item.boqCode,
      isCode: item.isCode,
      description: item.description,
      unit: item.unit,
      boqQty: item.boqQty,
      rate: item.rate,
      drawingRef: item.drawingRef || 'GEN-01',
    });
  };

  const handleAutoGenerateParametricBOQ = (source: 'comm' | 'qto', customQto?: QTOProjectConfig) => {
    const qto = customQto || qtoForm;
    const generated =
      source === 'qto'
        ? generateIndianParametricBOQ({
            projectId: activeProject.id,
            buildingType: qto.buildingType,
            builtArea: qto.builtArea,
            areaUnit: qto.areaUnit,
            floors: qto.floors,
            basements: qto.basements,
            cityOrLocation: qto.city,
            finishLevel: qto.finishLevel,
            structSystem: qto.structSystem,
          })
        : generateIndianParametricBOQ({
            projectId: activeProject.id,
            buildingType: cfgForm.type,
            builtArea: cfgForm.buaSqFt,
            areaUnit: 'sq.ft',
            floors: cfgForm.floors,
            basements: cfgForm.basements,
            cityOrLocation: cfgForm.location,
            finishLevel: cfgForm.finishTier,
            structSystem: qtoForm.structSystem,
          });
    replaceProjectBOQItems(activeProject.id, generated);
    showToast(
      `Generated ${generated.length} Indian parametric BOQ lines (IS 1200 / Standard DSR rates) for ${activeProject.name}.`
    );
  };

  const handleExportBOQExcel = () => {
    exportToExcel(
      `${activeProject.code}_Indian_Master_BOQ.xlsx`,
      [
        'BOQ Code',
        'Discipline',
        'Category',
        'IS Standard',
        'Description',
        'Unit',
        'BOQ Qty',
        'Executed Qty',
        'Rate (INR)',
        'Total Value (INR)',
        'Drawing Ref',
      ],
      projectBOQ.map((b) => [
        b.boqCode,
        b.discipline || b.category,
        b.category,
        b.isCode,
        b.description,
        b.unit,
        b.boqQty,
        b.executedQty,
        b.rate,
        b.boqQty * b.rate,
        b.drawingRef || 'GEN-01',
      ]),
      'BOQ_Master'
    );
    showToast('Exported Master BOQ Excel workbook (.xlsx).');
  };

  const handleSaveCommercialConfig = (e: React.FormEvent) => {
    e.preventDefault();
    const buaSqM = Math.round(cfgForm.buaSqFt / INDIAN_QS_COEFF.sqftPerSqm);
    const { city } = resolveIndianCityFactor(cfgForm.location);
    updateProjectControls(activeProject.id, {
      name: cfgForm.name,
      code: cfgForm.code,
      location: cfgForm.location,
      city,
      type: cfgForm.type,
      buaSqFt: cfgForm.buaSqFt,
      buaSqM,
      contractType: cfgForm.contractType,
      currencySymbol: cfgForm.currencySymbol,
      floors: cfgForm.floors,
      basements: cfgForm.basements,
      finishTier: cfgForm.finishTier,
      estMode: cfgForm.estMode,
      controlMode: cfgForm.estMode === 'BENCHMARK' ? 'BENCHMARK' : 'PRIMAVERA',
      configuration: `${cfgForm.basements > 0 ? `${cfgForm.basements}B+` : ''}G+${Math.max(
        0,
        cfgForm.floors - 1
      )} · ${cfgForm.floors} Floors`,
    });
    showToast('Project Commercial Controls saved.');
    setActiveSubTab('comm-dashboard');
  };

  const handleGenerateQTOBOQ = (e: React.FormEvent) => {
    e.preventDefault();
    updateQTOConfig(activeProject.id, qtoForm);
    handleAutoGenerateParametricBOQ('qto', qtoForm);
    setActiveSubTab('qto-boq');
  };

  const handleToggleDrawingCheck = (idx: number) => {
    const nextDrawings = qtoForm.drawings.map((d, i) =>
      i === idx ? { ...d, checked: !d.checked } : d
    );
    const updated = { ...qtoForm, drawings: nextDrawings };
    setQtoForm(updated);
    updateQTOConfig(activeProject.id, updated);
  };

  const drawingReadinessPct = useMemo(() => {
    if (!qtoForm.drawings || qtoForm.drawings.length === 0) return 0;
    const checked = qtoForm.drawings.filter((d) => d.checked).length;
    return Math.round((checked / qtoForm.drawings.length) * 100);
  }, [qtoForm.drawings]);

  const filteredQTOItems = useMemo(() => {
    const q = qtoSearch.trim().toLowerCase();
    return projectBOQ.filter((item) => {
      const cat = item.category || item.discipline || '';
      const matchesCat = qtoCategoryFilter === 'ALL' || cat === qtoCategoryFilter;
      const matchesSearch =
        !q ||
        item.description.toLowerCase().includes(q) ||
        item.boqCode.toLowerCase().includes(q) ||
        cat.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [projectBOQ, qtoSearch, qtoCategoryFilter]);

  const currSym = activeProject.currencySymbol || '₹ ';
  const folders = activeModule === 'comm' ? COMM_FOLDERS : QTO_FOLDERS;

  return (
    <div className="space-y-5">
      {/* Unified Suite Top Bar */}
      <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#062B23] text-white flex items-center justify-center shrink-0">
            <Calculator className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display text-lg font-bold text-[#26352F] dark:text-[#F0ECE3] leading-tight">
              Indian Commercial &amp; Quantity Surveying Unified Suite
            </h1>
            <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
              IS 1200 Specifications · Standard DSR Parametric Engine · 18% GST · 10% Retention · 2% Sec 194C TDS
            </p>
          </div>
        </div>

        {/* Suite Switcher */}
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
          <button
            type="button"
            onClick={() => handleSwitchModule('comm')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap flex items-center gap-1.5 transition ${
              activeModule === 'comm'
                ? 'bg-[#062B23] text-white'
                : 'text-[#718078] dark:text-[#9BB1A7] hover:text-[#26352F] dark:hover:text-white'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5 text-[#D4A373]" />
            <span>1. Commercial &amp; Estimation</span>
          </button>
          <button
            type="button"
            onClick={() => handleSwitchModule('qto')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap flex items-center gap-1.5 transition ${
              activeModule === 'qto'
                ? 'bg-[#062B23] text-white'
                : 'text-[#718078] dark:text-[#9BB1A7] hover:text-[#26352F] dark:hover:text-white'
            }`}
          >
            <Boxes className="w-3.5 h-3.5 text-[#5FB892]" />
            <span>2. Quantity Takeoff (QTO) &amp; Tracker</span>
          </button>
        </div>

        {/* Universal Toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          <ImportButton
            entityOptions={['estimation_boq', 'estimation_tenders', 'estimation_variations']}
            label="Import BOQ / Tenders"
            moduleTitle="Estimation & Commercial"
            rbacModuleKey="estimation"
            variant="compact"
          />
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3 py-1.5 rounded-lg bg-[#062B23] hover:bg-[#0D3831] text-white text-xs font-semibold whitespace-nowrap flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* Inline Toast Banner */}
      {statusToast && (
        <div
          className={`rounded-lg px-4 py-2.5 text-xs font-medium border flex items-center justify-between print:hidden ${
            statusToast.kind === 'ok'
              ? 'bg-[#EAF4EE] dark:bg-[#142921] border-[#27865A]/40 text-[#062B23] dark:text-[#A3E4C6]'
              : 'bg-[#FDF1EE] dark:bg-[#2B1B18] border-[#DC5555]/40 text-[#7A2D23] dark:text-[#F4B4AA]'
          }`}
        >
          <span>{statusToast.msg}</span>
          <button type="button" onClick={() => setStatusToast(null)} className="opacity-70 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Split Workspace: Left Control Rail + Right Active View */}
      <div className="flex flex-col lg:flex-row gap-5">
        {/* Left Unified Sidebar Rail */}
        <aside className="w-full lg:w-64 shrink-0 space-y-4 print:hidden">
          {/* Active Commercial Project Selector */}
          <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">
                Active Commercial Project
              </span>
              <button
                type="button"
                onClick={() => setShowNewProjModal(true)}
                className="text-xs font-semibold text-[#27865A] hover:underline flex items-center gap-1 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" /> New
              </button>
            </div>
            <select
              value={activeProject.id}
              onChange={(e) => setActiveProjectId(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold text-[#26352F] dark:text-[#F0ECE3]"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  [{p.code}] {p.name}
                </option>
              ))}
            </select>
            <div className="p-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] space-y-1">
              <div className="font-semibold text-[#26352F] dark:text-[#F0ECE3] truncate">{activeProject.name}</div>
              <div className="text-[#718078] dark:text-[#9BB1A7] truncate">{activeProject.location}</div>
              <div className="font-mono text-[#27865A] font-semibold tabular-nums">
                {activeProject.buaSqFt.toLocaleString('en-IN')} sq.ft | {activeProject.contractType}
              </div>
            </div>
          </div>

          {/* Virtual Folder Directory Tree */}
          <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
            <div className="px-3.5 py-2.5 bg-[#062B23] text-white flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5">
                <FolderOpen className="w-3.5 h-3.5 text-[#D4A373]" />
                Directory Navigation
              </span>
              <button
                type="button"
                onClick={() => handleSwitchTab('comm-config')}
                className="text-[11px] px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-white whitespace-nowrap"
              >
                Config
              </button>
            </div>
            <div className="p-2 space-y-1">
              {folders.map((f) => {
                const isActive = activeSubTab === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => handleSwitchTab(f.id)}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-mono transition flex items-center gap-2 ${
                      isActive
                        ? 'bg-[#EAF4EE] dark:bg-[#1E332B] text-[#062B23] dark:text-[#A3E4C6] font-bold'
                        : 'text-[#718078] dark:text-[#9BB1A7] hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F]'
                    }`}
                  >
                    <FolderOpen className="w-3.5 h-3.5 shrink-0 text-[#B99A65]" />
                    <span className="truncate">{f.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Estimation / Takeoff Mode Card */}
          <div
            className={`p-3.5 rounded-xl border text-xs ${
              estMode === 'DETAILED'
                ? 'bg-[#EAF4EE] dark:bg-[#142921] border-[#27865A]/30 text-[#062B23] dark:text-[#A3E4C6]'
                : 'bg-[#FDF6EB] dark:bg-[#2A2215] border-[#D4A373]/40 text-[#5C4424] dark:text-[#F0D5A8]'
            }`}
          >
            <div className="font-bold flex items-center gap-1.5">
              {estMode === 'DETAILED' ? (
                <>
                  <ClipboardCheck className="w-4 h-4 text-[#27865A]" />
                  <span>Detailed Drawing Takeoff</span>
                </>
              ) : (
                <>
                  <Calculator className="w-4 h-4 text-[#B99A65]" />
                  <span>Benchmark Engine Active</span>
                </>
              )}
            </div>
            <p className="text-[11px] opacity-85 mt-1">
              {estMode === 'DETAILED'
                ? 'Derived from IS 1200 IFC shop drawing quantities & MB measurements.'
                : 'Parametric Indian DSR rate coefficients applied per sq.ft BUA.'}
            </p>
          </div>
        </aside>

        {/* Right Main Display Workspace */}
        <main className="flex-1 min-w-0 space-y-5">
          {/* ================= MODULE 1: COMMERCIAL & ESTIMATION ================= */}
          {activeModule === 'comm' && (
            <>
              {/* Commercial Sub-Tabs */}
              <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden print:hidden">
                <div className="flex overflow-x-auto border-b border-[#E8DFD2] dark:border-[#1C3D34]">
                  {[
                    { id: 'comm-dashboard' as CommTab, label: 'Executive Dashboard', icon: BarChart3 },
                    { id: 'comm-tendering' as CommTab, label: 'Tendering', icon: Gavel },
                    { id: 'comm-boq' as CommTab, label: 'QS & Master BOQ', icon: ListOrdered },
                    { id: 'comm-budget' as CommTab, label: 'Budget Control', icon: Scale },
                    { id: 'comm-contract' as CommTab, label: 'Contracts & RA Billing', icon: FileSignature },
                    { id: 'comm-variations' as CommTab, label: 'Variation Orders', icon: GitCompare },
                    { id: 'comm-config' as CommTab, label: 'Project Controls Setup', icon: Sliders },
                  ].map((t) => {
                    const Icon = t.icon;
                    const active = activeSubTab === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => handleSwitchTab(t.id)}
                        className={`px-3.5 py-3 text-xs font-semibold whitespace-nowrap border-b-2 flex items-center gap-1.5 transition ${
                          active
                            ? 'border-[#062B23] dark:border-[#5FB892] text-[#062B23] dark:text-[#F0ECE3] bg-[#F8F5EF] dark:bg-[#133A2F]'
                            : 'border-transparent text-[#718078] dark:text-[#9BB1A7] hover:text-[#26352F] dark:hover:text-white'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{t.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 1.1 Executive Commercial Dashboard */}
              {activeSubTab === 'comm-dashboard' && (
                <div className="space-y-5">
                  {estMode === 'BENCHMARK' && (
                    <div className="bg-[#FDF6EB] dark:bg-[#2A2215] border border-[#D4A373]/40 rounded-xl p-4 flex items-start gap-3">
                      <Calculator className="w-5 h-5 text-[#B99A65] shrink-0 mt-0.5" />
                      <div>
                        <h3 className="text-xs font-bold uppercase tracking-wider text-[#5C4424] dark:text-[#F0D5A8]">
                          Parametric Benchmark Engine Active
                        </h3>
                        <p className="text-xs text-[#6E5637] dark:text-[#DEC295] mt-0.5">
                          Detailed drawing quantities omitted. Master BOQ and budget totals derived using standard Indian IS-code coefficients per sq.ft BUA.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* 5 KPI Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
                    <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4 space-y-1">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">
                        Contract Value
                      </span>
                      <div className="font-mono text-xl font-bold text-[#26352F] dark:text-[#F0ECE3] tabular-nums">
                        {formatCrores(contractVal)}
                      </div>
                      <span className="text-[11px] text-[#718078] dark:text-[#9BB1A7] block truncate">
                        {activeProject.contractType}
                      </span>
                    </div>

                    <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4 space-y-1">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">
                        Estimated Total Cost
                      </span>
                      <div className="font-mono text-xl font-bold text-[#27865A] tabular-nums">
                        {formatCrores(totalBOQValue)}
                      </div>
                      <span className="font-mono text-[11px] text-[#718078] dark:text-[#9BB1A7] block tabular-nums">
                        {formatINR(Math.round(costPerSqFt))} / sq.ft BUA
                      </span>
                    </div>

                    <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4 space-y-1">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">
                        Approved Variations
                      </span>
                      <div className="font-mono text-xl font-bold text-[#27865A] tabular-nums">
                        {formatCrores(approvedVars)}
                      </div>
                      <span className="font-mono text-[11px] text-[#B99A65] block tabular-nums">
                        {formatCrores(pendingVars)} Pending
                      </span>
                    </div>

                    <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4 space-y-1">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">
                        Target Net Margin
                      </span>
                      <div className="font-mono text-xl font-bold text-[#2E6F95] tabular-nums">
                        {activeBudget.marginPct.toFixed(1)}%
                      </div>
                      <span className="font-mono text-[11px] text-[#2E6F95] block tabular-nums">
                        {formatCrores(marginVal)} Margin
                      </span>
                    </div>

                    <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4 space-y-1">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">
                        Billed Progress Claims
                      </span>
                      <div className="font-mono text-xl font-bold text-[#26352F] dark:text-[#F0ECE3] tabular-nums">
                        {formatCrores(grossBilled)}
                      </div>
                      <span className="font-mono text-[11px] text-[#718078] dark:text-[#9BB1A7] block tabular-nums">
                        {formatCrores(totalRetentionHeld)} Retained ({activeTerms.retentionPct}%)
                      </span>
                    </div>
                  </div>

                  {/* Charts */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[#26352F] dark:text-[#F0ECE3] flex items-center gap-2">
                        <BarChart3 className="w-4 h-4 text-[#27865A]" />
                        Cost Distribution by Discipline (₹ Crores)
                      </h3>
                      <div className="relative h-64">
                        <canvas ref={disciplineChartRef} />
                      </div>
                    </div>

                    <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[#26352F] dark:text-[#F0ECE3] flex items-center gap-2">
                        <TrendingUp className="w-4 h-4 text-[#27865A]" />
                        Baseline Budget vs. Variations Impact (₹ Crores)
                      </h3>
                      <div className="relative h-64">
                        <canvas ref={budgetVarChartRef} />
                      </div>
                    </div>
                  </div>

                  {/* Printable Executive Commercial Summary Report */}
                  <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
                    <div className="px-5 py-3 bg-[#062B23] text-white flex items-center justify-between print:hidden">
                      <h3 className="text-xs font-bold uppercase tracking-wider">
                        Executive Commercial Summary Report — {activeProject.name}
                      </h3>
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="px-3 py-1 rounded-lg bg-[#27865A] hover:bg-[#366F58] text-white text-xs font-semibold flex items-center gap-1.5"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Print Executive PDF</span>
                      </button>
                    </div>
                    <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
                      <div className="space-y-2">
                        <h4 className="font-bold uppercase tracking-wider text-[#26352F] dark:text-[#F0ECE3] border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-1.5">
                          Commercial Profile
                        </h4>
                        <div className="flex justify-between py-1">
                          <span className="text-[#718078] dark:text-[#9BB1A7]">Contract Delivery Type:</span>
                          <span className="font-semibold">{activeProject.contractType}</span>
                        </div>
                        <div className="flex justify-between py-1">
                          <span className="text-[#718078] dark:text-[#9BB1A7]">Currency &amp; Tax Regime:</span>
                          <span className="font-mono font-semibold">INR (₹) · GST {activeTerms.gstPct}% · TDS {activeTerms.tdsPct}%</span>
                        </div>
                        <div className="flex justify-between py-1">
                          <span className="text-[#718078] dark:text-[#9BB1A7]">Built-Up Area (BUA):</span>
                          <span className="font-mono font-semibold tabular-nums">
                            {activeProject.buaSqFt.toLocaleString('en-IN')} sq.ft ({activeProject.buaSqM.toLocaleString('en-IN')} sq.m)
                          </span>
                        </div>
                        <div className="flex justify-between py-1">
                          <span className="text-[#718078] dark:text-[#9BB1A7]">Cost per Sq.Ft BUA:</span>
                          <span className="font-mono font-bold text-[#27865A] tabular-nums">
                            {formatINR(Math.round(costPerSqFt))} / sq.ft
                          </span>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <h4 className="font-bold uppercase tracking-wider text-[#26352F] dark:text-[#F0ECE3] border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-1.5">
                          Financial Health
                        </h4>
                        <div className="flex justify-between py-1">
                          <span className="text-[#718078] dark:text-[#9BB1A7]">Baseline Contract Budget:</span>
                          <span className="font-mono font-semibold tabular-nums">{formatINR(contractVal)}</span>
                        </div>
                        <div className="flex justify-between py-1">
                          <span className="text-[#718078] dark:text-[#9BB1A7]">Approved Variations:</span>
                          <span className="font-mono font-semibold text-[#27865A] tabular-nums">
                            {formatINR(approvedVars)}
                          </span>
                        </div>
                        <div className="flex justify-between py-1">
                          <span className="text-[#718078] dark:text-[#9BB1A7]">Target Profit Margin:</span>
                          <span className="font-mono font-semibold tabular-nums">{activeBudget.marginPct.toFixed(1)}%</span>
                        </div>
                        <div className="flex justify-between py-1">
                          <span className="text-[#718078] dark:text-[#9BB1A7]">Contingency Reserve:</span>
                          <span className="font-mono font-semibold tabular-nums">
                            {formatINR(activeBudget.contingency)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* 1.2 Tendering & Pre-Bid Register */}
              {activeSubTab === 'comm-tendering' && (
                <div className="space-y-5">
                  <form
                    onSubmit={handleSaveTender}
                    className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-3">
                      <div>
                        <h2 className="text-sm font-bold uppercase tracking-wider flex items-center gap-2">
                          <Gavel className="w-4 h-4 text-[#27865A]" />
                          Tender Overview &amp; Bid Strategy
                        </h2>
                        <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                          Track tender deadlines, EMD / Bank Guarantees, client budgets, and win probabilities.
                        </p>
                      </div>
                      <button
                        type="submit"
                        className="px-3.5 py-1.5 rounded-lg bg-[#062B23] hover:bg-[#0D3831] text-white text-xs font-semibold whitespace-nowrap"
                      >
                        Save Tender Data
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                      <div>
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                          Tender Reference # *
                        </label>
                        <input
                          required
                          value={tenderForm.tenderNo}
                          onChange={(e) => setTenderForm({ ...tenderForm, tenderNo: e.target.value })}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                          Submission Deadline *
                        </label>
                        <input
                          type="date"
                          required
                          value={tenderForm.submissionDate}
                          onChange={(e) => setTenderForm({ ...tenderForm, submissionDate: e.target.value })}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                          EMD / Bid Security Bond (₹) *
                        </label>
                        <input
                          type="number"
                          value={tenderForm.emdAmount}
                          onChange={(e) => setTenderForm({ ...tenderForm, emdAmount: Number(e.target.value) })}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono font-bold tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                          Win Probability (%)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={tenderForm.winProbPct}
                          onChange={(e) => setTenderForm({ ...tenderForm, winProbPct: Number(e.target.value) })}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                          Client Estimated Budget (₹)
                        </label>
                        <input
                          type="number"
                          value={tenderForm.clientBudget}
                          onChange={(e) => setTenderForm({ ...tenderForm, clientBudget: Number(e.target.value) })}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                          Our Bid Proposal Value (₹)
                        </label>
                        <input
                          type="number"
                          value={tenderForm.estimatedValue}
                          onChange={(e) => setTenderForm({ ...tenderForm, estimatedValue: Number(e.target.value) })}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono font-bold text-[#27865A] tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                          Tender Submission Status
                        </label>
                        <select
                          value={tenderForm.status}
                          onChange={(e) => setTenderForm({ ...tenderForm, status: e.target.value as TenderBid['status'] })}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-semibold"
                        >
                          <option value="In Progress">In Progress / Review</option>
                          <option value="Under Evaluation">Under Evaluation</option>
                          <option value="Submitted">Submitted to Client</option>
                          <option value="Awarded">Awarded / Won</option>
                          <option value="Rejected">Rejected / Lost</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                          Commercial Lead / QS
                        </label>
                        <input
                          value={tenderForm.commercialLead}
                          onChange={(e) => setTenderForm({ ...tenderForm, commercialLead: e.target.value })}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                        />
                      </div>
                    </div>
                  </form>

                  {/* Pre-Bid Query Register */}
                  <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
                    <div className="px-5 py-3.5 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex items-center justify-between gap-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider">
                        Pre-Bid Technical / Commercial Query Register
                      </h3>
                      <button
                        type="button"
                        onClick={() => setShowPreBidModal(true)}
                        className="px-3 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Pre-Bid Query</span>
                      </button>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] text-[#718078] dark:text-[#9BB1A7] uppercase">
                            <th className="py-2.5 px-3">Ref #</th>
                            <th className="py-2.5 px-3">Drawing / IS Spec Clause</th>
                            <th className="py-2.5 px-3">Commercial Query</th>
                            <th className="py-2.5 px-3">Client / Consultant Clarification</th>
                            <th className="py-2.5 px-3 text-center">Status</th>
                            <th className="py-2.5 px-3 text-center print:hidden">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                          {projectPreBids.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="py-6 text-center text-[#718078] dark:text-[#9BB1A7]">
                                No pre-bid queries logged for {activeProject.name} yet.
                              </td>
                            </tr>
                          ) : (
                            projectPreBids.map((q, idx) => (
                              <tr key={q.id} className="hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F]">
                                <td className="py-2.5 px-3 font-mono font-bold text-[#B99A65]">
                                  PBQ-{String(idx + 1).padStart(2, '0')}
                                </td>
                                <td className="py-2.5 px-3 font-semibold">{q.clauseRef}</td>
                                <td className="py-2.5 px-3 max-w-xs">{q.query}</td>
                                <td className="py-2.5 px-3">
                                  <input
                                    type="text"
                                    value={q.response}
                                    placeholder="Pending clarification..."
                                    onChange={(e) => updatePreBidQuery(q.id, { response: e.target.value })}
                                    className="w-full px-2 py-1 rounded bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                                  />
                                </td>
                                <td className="py-2.5 px-3 text-center">
                                  <select
                                    value={q.status}
                                    onChange={(e) =>
                                      updatePreBidQuery(q.id, {
                                        status: e.target.value as 'Open' | 'Clarified' | 'Closed',
                                      })
                                    }
                                    className="px-2 py-1 rounded bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] font-semibold"
                                  >
                                    <option value="Open">Open</option>
                                    <option value="Clarified">Clarified</option>
                                    <option value="Closed">Closed</option>
                                  </select>
                                </td>
                                <td className="py-2.5 px-3 text-center print:hidden">
                                  <button
                                    type="button"
                                    onClick={() => deletePreBidQuery(q.id)}
                                    className="text-[#DC5555] hover:opacity-80 p-1"
                                    title="Delete query"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Active Tender Packages Summary */}
                  <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
                    <div className="px-5 py-3 border-b border-[#E8DFD2] dark:border-[#1C3D34]">
                      <h3 className="text-xs font-bold uppercase tracking-wider">
                        Tender Packages &amp; EMD Register (All Active Projects)
                      </h3>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] text-[#718078] dark:text-[#9BB1A7] uppercase">
                            <th className="py-2.5 px-4">Tender No</th>
                            <th className="py-2.5 px-4">Package</th>
                            <th className="py-2.5 px-4">Issuing Authority</th>
                            <th className="py-2.5 px-4 text-right">Bid Value</th>
                            <th className="py-2.5 px-4 text-right">EMD / BG</th>
                            <th className="py-2.5 px-4">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                          {(projectTenders.length > 0 ? projectTenders : tenders).map((t) => (
                            <tr key={t.id}>
                              <td className="py-2.5 px-4 font-mono font-semibold text-[#B99A65]">{t.tenderNo}</td>
                              <td className="py-2.5 px-4 font-medium">{t.packageTitle}</td>
                              <td className="py-2.5 px-4 text-[#718078] dark:text-[#9BB1A7]">{t.issuingAuthority}</td>
                              <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                                {formatCrores(t.estimatedValue)}
                              </td>
                              <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                                {formatCrores(t.emdAmount)}
                              </td>
                              <td className="py-2.5 px-4 font-semibold text-[#27865A]">{t.status}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* 1.3 QS & Master BOQ */}
              {activeSubTab === 'comm-boq' && (
                <div className="space-y-5">
                  <form
                    onSubmit={handleSaveBOQLine}
                    className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3 print:hidden"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-2.5">
                      <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-2">
                        <Plus className="w-4 h-4 text-[#27865A]" />
                        {boqEditId ? 'Edit Master BOQ Item' : 'Add Item to Master BOQ'}
                      </h3>
                      <button
                        type="button"
                        onClick={() => handleAutoGenerateParametricBOQ('comm')}
                        className="px-3 py-1.5 rounded-lg bg-[#062B23] hover:bg-[#0D3831] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-[#D4A373]" />
                        <span>Auto-Generate Indian Parametric BOQ</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
                      <div>
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                          Discipline *
                        </label>
                        <select
                          value={boqForm.discipline}
                          onChange={(e) => setBoqForm({ ...boqForm, discipline: e.target.value })}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-semibold"
                        >
                          {COMM_DISCIPLINES.map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                          Item Description (IS Standard) *
                        </label>
                        <input
                          required
                          placeholder="e.g. M50 Reinforced Concrete Slabs & Shear Walls"
                          value={boqForm.description}
                          onChange={(e) => setBoqForm({ ...boqForm, description: e.target.value })}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                        />
                      </div>

                      <div>
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">Unit *</label>
                        <input
                          required
                          placeholder="m³ / sq.m / MT"
                          value={boqForm.unit}
                          onChange={(e) => setBoqForm({ ...boqForm, unit: e.target.value })}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                        />
                      </div>

                      <div>
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                          Quantity *
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          required
                          value={boqForm.boqQty}
                          onChange={(e) => setBoqForm({ ...boqForm, boqQty: Number(e.target.value) })}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums"
                        />
                      </div>

                      <div>
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                          Unit Rate (₹) *
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          required
                          value={boqForm.rate}
                          onChange={(e) => setBoqForm({ ...boqForm, rate: Number(e.target.value) })}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums"
                        />
                      </div>

                      <div>
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">BOQ Code</label>
                        <input
                          value={boqForm.boqCode}
                          onChange={(e) => setBoqForm({ ...boqForm, boqCode: e.target.value })}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                        />
                      </div>

                      <div>
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">IS Code</label>
                        <input
                          value={boqForm.isCode}
                          onChange={(e) => setBoqForm({ ...boqForm, isCode: e.target.value })}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                        />
                      </div>

                      <div className="sm:col-span-3">
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                          Drawing Reference
                        </label>
                        <input
                          placeholder="STR-DRW-102 Rev C"
                          value={boqForm.drawingRef}
                          onChange={(e) => setBoqForm({ ...boqForm, drawingRef: e.target.value })}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                        />
                      </div>

                      <div className="flex items-end gap-2">
                        {boqEditId && (
                          <button
                            type="button"
                            onClick={() => setBoqEditId('')}
                            className="px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-medium"
                          >
                            Cancel
                          </button>
                        )}
                        <button
                          type="submit"
                          className="w-full px-3 py-1.5 rounded-lg bg-[#27865A] hover:bg-[#366F58] text-white text-xs font-semibold whitespace-nowrap"
                        >
                          {boqEditId ? 'Update BOQ Line' : 'Save BOQ Line'}
                        </button>
                      </div>
                    </div>
                  </form>

                  {/* Master BOQ Table */}
                  <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
                    <div className="px-5 py-3 bg-[#062B23] text-white flex flex-wrap items-center justify-between gap-2 print:hidden">
                      <span className="text-xs font-bold uppercase tracking-wider">
                        Master Bill of Quantities (IS 1200 Standards)
                      </span>
                      <button
                        type="button"
                        onClick={handleExportBOQExcel}
                        className="px-3 py-1 rounded-lg bg-[#27865A] hover:bg-[#366F58] text-white text-xs font-semibold flex items-center gap-1.5"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5" />
                        <span>Export BOQ Excel</span>
                      </button>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] text-[#718078] dark:text-[#9BB1A7] uppercase">
                            <th className="py-2.5 px-3">Code / Discipline</th>
                            <th className="py-2.5 px-4">Work Description</th>
                            <th className="py-2.5 px-3 text-center">Unit</th>
                            <th className="py-2.5 px-3 text-right">Quantity</th>
                            <th className="py-2.5 px-3 text-right">Unit Rate (₹)</th>
                            <th className="py-2.5 px-4 text-right">Total Amount (₹)</th>
                            <th className="py-2.5 px-3">Drawing Ref</th>
                            <th className="py-2.5 px-3 text-center print:hidden">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                          {projectBOQ.length === 0 ? (
                            <tr>
                              <td colSpan={8} className="py-8 text-center text-[#718078] dark:text-[#9BB1A7]">
                                No BOQ lines logged for {activeProject.name}. Add an item or click Auto-Generate Indian Parametric BOQ.
                              </td>
                            </tr>
                          ) : (
                            projectBOQ.map((b) => (
                              <tr key={b.id} className="hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F]">
                                <td className="py-2.5 px-3">
                                  <div className="font-mono font-bold text-[#B99A65]">{b.boqCode}</div>
                                  <div className="text-[11px] font-semibold text-[#27865A]">
                                    {b.discipline || b.category}
                                  </div>
                                </td>
                                <td className="py-2.5 px-4 max-w-md">
                                  <div className="font-medium">{b.description}</div>
                                  <div className="font-mono text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                                    {b.isCode}
                                  </div>
                                </td>
                                <td className="py-2.5 px-3 text-center font-mono">{b.unit}</td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                                  {b.boqQty.toLocaleString('en-IN')}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                                  {formatINR(b.rate)}
                                </td>
                                <td className="py-2.5 px-4 text-right font-mono font-bold tabular-nums">
                                  {formatINR(b.boqQty * b.rate)}
                                </td>
                                <td className="py-2.5 px-3 font-mono text-[#718078] dark:text-[#9BB1A7]">
                                  {b.drawingRef || 'GEN-01'}
                                </td>
                                <td className="py-2.5 px-3 text-center print:hidden">
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => handleEditBOQRow(b)}
                                      className="p-1 text-[#27865A] hover:opacity-80"
                                      title="Edit"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => deleteBOQItem(b.id)}
                                      className="p-1 text-[#DC5555] hover:opacity-80"
                                      title="Delete"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                        <tfoot>
                          <tr className="bg-[#062B23] text-white font-bold text-xs">
                            <td colSpan={5} className="py-3 px-4 text-right uppercase">
                              Master BOQ Total Estimation ({currSym.trim()}):
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-sm tabular-nums text-[#5FB892]">
                              {formatINR(totalBOQValue)}
                            </td>
                            <td colSpan={2} />
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* 1.4 Budget Control */}
              {activeSubTab === 'comm-budget' && (
                <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-3">
                    <div>
                      <h2 className="text-sm font-bold uppercase tracking-wider flex items-center gap-2">
                        <Scale className="w-4 h-4 text-[#27865A]" />
                        Master Budget Allocation &amp; Margin Controls
                      </h2>
                      <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                        Commercial cost baselines, target profitability, and contingency reserves (INR ₹).
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        updateCommercialBudget(activeProject.id, budgetForm);
                        showToast('Master Budget & Margin settings updated.');
                      }}
                      className="px-3.5 py-1.5 rounded-lg bg-[#062B23] hover:bg-[#0D3831] text-white text-xs font-semibold whitespace-nowrap"
                    >
                      Update Budget Settings
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                    <div>
                      <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                        Contract Value (₹) *
                      </label>
                      <input
                        type="number"
                        value={budgetForm.contractVal}
                        onChange={(e) => setBudgetForm({ ...budgetForm, contractVal: Number(e.target.value) })}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono font-bold tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                        Target Net Margin (%) *
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        value={budgetForm.marginPct}
                        onChange={(e) => setBudgetForm({ ...budgetForm, marginPct: Number(e.target.value) })}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono font-bold text-[#27865A] tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                        Contingency Reserve (₹)
                      </label>
                      <input
                        type="number"
                        value={budgetForm.contingency}
                        onChange={(e) => setBudgetForm({ ...budgetForm, contingency: Number(e.target.value) })}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                        Unallocated Overheads (₹)
                      </label>
                      <input
                        type="number"
                        value={budgetForm.overhead}
                        onChange={(e) => setBudgetForm({ ...budgetForm, overhead: Number(e.target.value) })}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums"
                      />
                    </div>
                  </div>

                  {(() => {
                    const liveAllowable = budgetForm.contractVal * (1 - budgetForm.marginPct / 100);
                    const liveVariance = liveAllowable - totalBOQValue;
                    const isWithin = liveVariance >= 0;
                    return (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="p-4 rounded-xl bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
                          <span className="text-[11px] font-semibold uppercase text-[#718078] dark:text-[#9BB1A7]">
                            Allowable Direct Cost Budget
                          </span>
                          <div className="font-mono text-lg font-bold tabular-nums mt-1">
                            {formatINR(liveAllowable)}
                          </div>
                          <p className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                            Contract Value − Target Margin
                          </p>
                        </div>
                        <div className="p-4 rounded-xl bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
                          <span className="text-[11px] font-semibold uppercase text-[#718078] dark:text-[#9BB1A7]">
                            Estimated QS Cost Baseline
                          </span>
                          <div className="font-mono text-lg font-bold text-[#27865A] tabular-nums mt-1">
                            {formatINR(totalBOQValue)}
                          </div>
                          <p className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">Derived from Master BOQ</p>
                        </div>
                        <div className="p-4 rounded-xl bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
                          <span className="text-[11px] font-semibold uppercase text-[#718078] dark:text-[#9BB1A7]">
                            Commercial Cost Variance
                          </span>
                          <div
                            className={`font-mono text-lg font-bold tabular-nums mt-1 ${
                              isWithin ? 'text-[#27865A]' : 'text-[#DC5555]'
                            }`}
                          >
                            {formatINR(liveVariance)}
                          </div>
                          <p
                            className={`text-[11px] font-bold ${
                              isWithin ? 'text-[#27865A]' : 'text-[#DC5555]'
                            }`}
                          >
                            {isWithin ? 'Within Target Budget' : 'Over Budget — Commercial Review Required'}
                          </p>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* 1.5 Contracts & RA / IPC Billing */}
              {activeSubTab === 'comm-contract' && (
                <div className="space-y-5">
                  <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-3">
                      <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-2">
                        <FileSignature className="w-4 h-4 text-[#27865A]" />
                        Main Contract Commercial Terms
                      </h3>
                      <button
                        type="button"
                        onClick={() => {
                          updateContractCommercialTerms(activeProject.id, termsForm);
                          showToast('Contract commercial terms saved.');
                        }}
                        className="px-3.5 py-1.5 rounded-lg bg-[#062B23] hover:bg-[#0D3831] text-white text-xs font-semibold whitespace-nowrap"
                      >
                        Save Terms
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
                      <div>
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                          Contract Start Date
                        </label>
                        <input
                          type="date"
                          value={termsForm.startDate}
                          onChange={(e) => setTermsForm({ ...termsForm, startDate: e.target.value })}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                          Retention (%)
                        </label>
                        <input
                          type="number"
                          step="0.5"
                          value={termsForm.retentionPct}
                          onChange={(e) => setTermsForm({ ...termsForm, retentionPct: Number(e.target.value) })}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums"
                        />
                      </div>
                      <div className="lg:col-span-2">
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                          Mobilization Advance Received (₹)
                        </label>
                        <input
                          type="number"
                          value={termsForm.advanceRec}
                          onChange={(e) => setTermsForm({ ...termsForm, advanceRec: Number(e.target.value) })}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                          DLP (Months)
                        </label>
                        <input
                          type="number"
                          value={termsForm.dlpMonths}
                          onChange={(e) => setTermsForm({ ...termsForm, dlpMonths: Number(e.target.value) })}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                          GST % / TDS % (194C)
                        </label>
                        <div className="flex gap-1.5">
                          <input
                            type="number"
                            value={termsForm.gstPct}
                            onChange={(e) => setTermsForm({ ...termsForm, gstPct: Number(e.target.value) })}
                            className="w-1/2 px-2 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums"
                          />
                          <input
                            type="number"
                            value={termsForm.tdsPct}
                            onChange={(e) => setTermsForm({ ...termsForm, tdsPct: Number(e.target.value) })}
                            className="w-1/2 px-2 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* RA Bill / IPC Register */}
                  <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
                    <div className="px-5 py-3.5 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider">
                        Running Account (RA) Bills &amp; Interim Payment Certificate (IPC) Claims Register
                      </h3>
                      <button
                        type="button"
                        onClick={() => setShowRAModal(true)}
                        className="px-3 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Submit RA Bill / IPC Claim</span>
                      </button>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] text-[#718078] dark:text-[#9BB1A7] uppercase">
                            <th className="py-2.5 px-3">RA Bill #</th>
                            <th className="py-2.5 px-3">Period End</th>
                            <th className="py-2.5 px-3 text-right">Gross Claimed (₹)</th>
                            <th className="py-2.5 px-3 text-right">Retention ({termsForm.retentionPct}%)</th>
                            <th className="py-2.5 px-3 text-right">Mob Recovery</th>
                            <th className="py-2.5 px-3 text-right">GST (+{termsForm.gstPct}%)</th>
                            <th className="py-2.5 px-3 text-right">TDS (-{termsForm.tdsPct}%)</th>
                            <th className="py-2.5 px-3 text-right">Net Payable (₹)</th>
                            <th className="py-2.5 px-3 text-center">Status</th>
                            <th className="py-2.5 px-3 text-center print:hidden">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                          {projectRAs.length === 0 ? (
                            <tr>
                              <td colSpan={10} className="py-6 text-center text-[#718078] dark:text-[#9BB1A7]">
                                No RA Bills / IPC claims raised for {activeProject.name} yet.
                              </td>
                            </tr>
                          ) : (
                            projectRAs.map((r) => {
                              const retPct = r.retentionPct ?? termsForm.retentionPct;
                              const gstPct = r.gstPct ?? termsForm.gstPct;
                              const tdsPct = r.tdsPct ?? termsForm.tdsPct;
                              const retention = (r.grossValue * retPct) / 100;
                              const gst = (r.grossValue * gstPct) / 100;
                              const tds = (r.grossValue * tdsPct) / 100;
                              const netPayable = r.grossValue - retention - r.mobAdvanceRecovery + gst - tds;
                              return (
                                <tr key={r.id} className="hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F]">
                                  <td className="py-2.5 px-3 font-mono font-bold text-[#B99A65]">{r.billNumber}</td>
                                  <td className="py-2.5 px-3 font-mono">{r.periodEnd}</td>
                                  <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums">
                                    {formatINR(r.grossValue)}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#DC5555]">
                                    -{formatINR(retention)}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#DC5555]">
                                    -{formatINR(r.mobAdvanceRecovery)}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#27865A]">
                                    +{formatINR(gst)}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#DC5555]">
                                    -{formatINR(tds)}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums">
                                    {formatINR(netPayable)}
                                  </td>
                                  <td className="py-2.5 px-3 text-center">
                                    {r.status === 'Certified & Paid' ? (
                                      <span className="inline-flex items-center gap-1 font-semibold text-[#27865A]">
                                        <CheckCircle2 className="w-3.5 h-3.5" /> Paid
                                      </span>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => certifyRABill(r.id, 'Certified & Paid')}
                                        className="px-2 py-1 rounded bg-[#27865A] hover:bg-[#366F58] text-white text-[11px] font-semibold whitespace-nowrap"
                                      >
                                        Mark Paid
                                      </button>
                                    )}
                                  </td>
                                  <td className="py-2.5 px-3 text-center print:hidden">
                                    <button
                                      type="button"
                                      onClick={() => deleteRABill(r.id)}
                                      className="p-1 text-[#DC5555] hover:opacity-80"
                                      title="Delete RA Bill"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* 1.6 Variation Orders */}
              {activeSubTab === 'comm-variations' && (
                <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold uppercase tracking-wider flex items-center gap-2">
                        <GitCompare className="w-4 h-4 text-[#27865A]" />
                        Variation Orders &amp; Scope Change Register
                      </h2>
                      <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                        Log client scope variations, extra works, approved settlement amounts, and EOT impact days.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setVoEditId('');
                        setVoForm({
                          voNumber: `VO-${String(projectVOs.length + 1).padStart(2, '0')}`,
                          title: '',
                          reason: 'Consultant design revision',
                          claimedAmount: 1500000,
                          amount: 0,
                          impactDays: 0,
                          status: 'Submitted',
                        });
                        setShowVOModal(true);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>New Variation Claim</span>
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] text-[#718078] dark:text-[#9BB1A7] uppercase">
                          <th className="py-2.5 px-3">VO Ref #</th>
                          <th className="py-2.5 px-4">Scope Variation Description</th>
                          <th className="py-2.5 px-3 text-right">Claimed (₹)</th>
                          <th className="py-2.5 px-3 text-right">Approved (₹)</th>
                          <th className="py-2.5 px-3 text-right">EOT Days</th>
                          <th className="py-2.5 px-3 text-center">Status</th>
                          <th className="py-2.5 px-3 text-center print:hidden">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                        {projectVOs.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-6 text-center text-[#718078] dark:text-[#9BB1A7]">
                              No variation orders logged for {activeProject.name}.
                            </td>
                          </tr>
                        ) : (
                          projectVOs.map((v) => (
                            <tr key={v.id} className="hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F]">
                              <td className="py-2.5 px-3 font-mono font-bold text-[#B99A65]">{v.voNumber}</td>
                              <td className="py-2.5 px-4">
                                <div className="font-semibold">{v.title}</div>
                                <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">{v.reason}</div>
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                                {formatINR(v.claimedAmount ?? v.amount)}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono font-bold text-[#27865A] tabular-nums">
                                {formatINR(v.amount)}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums">+{v.impactDays}d</td>
                              <td className="py-2.5 px-3 text-center">
                                <span
                                  className={`px-2 py-0.5 rounded text-[11px] font-bold uppercase ${
                                    v.status === 'Approved'
                                      ? 'bg-[#EAF4EE] dark:bg-[#142921] text-[#27865A]'
                                      : v.status === 'Rejected'
                                      ? 'bg-[#FDF1EE] dark:bg-[#2B1B18] text-[#DC5555]'
                                      : 'bg-[#FDF6EB] dark:bg-[#2A2215] text-[#B99A65]'
                                  }`}
                                >
                                  {v.status}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-center print:hidden">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setVoEditId(v.id);
                                      setVoForm({
                                        voNumber: v.voNumber,
                                        title: v.title,
                                        reason: v.reason,
                                        claimedAmount: v.claimedAmount ?? v.amount,
                                        amount: v.amount,
                                        impactDays: v.impactDays,
                                        status: v.status,
                                      });
                                      setShowVOModal(true);
                                    }}
                                    className="p-1 text-[#27865A] hover:opacity-80"
                                    title="Edit VO"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => deleteVariationOrder(v.id)}
                                    className="p-1 text-[#DC5555] hover:opacity-80"
                                    title="Delete VO"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* 1.7 Project Controls Setup */}
              {activeSubTab === 'comm-config' && (
                <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-5">
                  <div className="border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-3">
                    <h2 className="text-sm font-bold uppercase tracking-wider flex items-center gap-2">
                      <Sliders className="w-4 h-4 text-[#27865A]" />
                      Project Configuration &amp; Commercial Controls
                    </h2>
                    <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                      Define building metadata, Indian city factor, contract model, BUA specifications, and estimation method.
                    </p>
                  </div>

                  <form onSubmit={handleSaveCommercialConfig} className="space-y-4 text-xs">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] uppercase mb-1">
                          Project Name *
                        </label>
                        <input
                          required
                          value={cfgForm.name}
                          onChange={(e) => setCfgForm({ ...cfgForm, name: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] uppercase mb-1">
                          Project Code *
                        </label>
                        <input
                          required
                          value={cfgForm.code}
                          onChange={(e) => setCfgForm({ ...cfgForm, code: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] uppercase mb-1">
                          Location / City *
                        </label>
                        <input
                          required
                          value={cfgForm.location}
                          onChange={(e) => setCfgForm({ ...cfgForm, location: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] uppercase mb-1">
                          Building Type *
                        </label>
                        <select
                          value={cfgForm.type}
                          onChange={(e) => setCfgForm({ ...cfgForm, type: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-semibold"
                        >
                          {!COMMERCIAL_BUILDING_TYPES.includes(cfgForm.type) && (
                            <option value={cfgForm.type}>{cfgForm.type}</option>
                          )}
                          {COMMERCIAL_BUILDING_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] uppercase mb-1">
                          Built-Up Area (BUA sq.ft) *
                        </label>
                        <input
                          type="number"
                          required
                          value={cfgForm.buaSqFt}
                          onChange={(e) => setCfgForm({ ...cfgForm, buaSqFt: Number(e.target.value) })}
                          className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono font-bold tabular-nums"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] uppercase mb-1">
                          Contract Type *
                        </label>
                        <select
                          value={cfgForm.contractType}
                          onChange={(e) => setCfgForm({ ...cfgForm, contractType: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-semibold"
                        >
                          {![
                            'Standard GCC Lump Sum',
                            'Indian Item-Rate & EPC',
                            'Item Rate Schedule',
                            'Lump Sum Turnkey',
                            'Cost Plus Fee',
                          ].includes(cfgForm.contractType) && (
                            <option value={cfgForm.contractType}>{cfgForm.contractType}</option>
                          )}
                          <option value="Standard GCC Lump Sum">Standard GCC Lump Sum</option>
                          <option value="Indian Item-Rate & EPC">Indian Item-Rate &amp; EPC</option>
                          <option value="Item Rate Schedule">Item Rate Schedule</option>
                          <option value="Lump Sum Turnkey">Lump Sum Turnkey</option>
                          <option value="Cost Plus Fee">Cost Plus Fee</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] uppercase mb-1">
                          Currency Symbol *
                        </label>
                        <input
                          required
                          value={cfgForm.currencySymbol}
                          onChange={(e) => setCfgForm({ ...cfgForm, currencySymbol: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono text-center font-bold"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] uppercase mb-1">
                          Total Floors
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={cfgForm.floors}
                          onChange={(e) => setCfgForm({ ...cfgForm, floors: Number(e.target.value) })}
                          className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] uppercase mb-1">
                          Basement Levels
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={6}
                          value={cfgForm.basements}
                          onChange={(e) => setCfgForm({ ...cfgForm, basements: Number(e.target.value) })}
                          className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] uppercase mb-1">
                          Finish Tier
                        </label>
                        <select
                          value={cfgForm.finishTier}
                          onChange={(e) =>
                            setCfgForm({
                              ...cfgForm,
                              finishTier: e.target.value as 'Economy' | 'Standard' | 'Luxury',
                            })
                          }
                          className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-semibold"
                        >
                          <option value="Economy">Economy</option>
                          <option value="Standard">Standard</option>
                          <option value="Luxury">Luxury / High-End</option>
                        </select>
                      </div>
                      <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] self-end pb-2">
                        Detected Indian city factor:{' '}
                        <span className="font-mono font-bold text-[#27865A]">
                          {resolveIndianCityFactor(cfgForm.location).city} (
                          {resolveIndianCityFactor(cfgForm.location).factor.toFixed(2)}x)
                        </span>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] space-y-3">
                      <span className="block font-bold uppercase text-xs">Estimation &amp; Takeoff Mode *</span>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <label className="flex items-start p-3 bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-lg cursor-pointer hover:border-[#27865A]">
                          <input
                            type="radio"
                            name="estMode"
                            checked={cfgForm.estMode === 'DETAILED'}
                            onChange={() => setCfgForm({ ...cfgForm, estMode: 'DETAILED' })}
                            className="mt-1 accent-[#062B23]"
                          />
                          <div className="ml-3">
                            <span className="block font-bold">Detailed Drawing Takeoff Mode</span>
                            <span className="block text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                              Quantities calculated directly from IFC shop drawings &amp; MB line items.
                            </span>
                          </div>
                        </label>
                        <label className="flex items-start p-3 bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-lg cursor-pointer hover:border-[#27865A]">
                          <input
                            type="radio"
                            name="estMode"
                            checked={cfgForm.estMode === 'BENCHMARK'}
                            onChange={() => setCfgForm({ ...cfgForm, estMode: 'BENCHMARK' })}
                            className="mt-1 accent-[#062B23]"
                          />
                          <div className="ml-3">
                            <span className="block font-bold">Parametric Benchmark / Co-efficient Engine</span>
                            <span className="block text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                              Drawings unavailable; derive rates using standard Indian DSR factors.
                            </span>
                          </div>
                        </label>
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        className="px-5 py-2 rounded-lg bg-[#062B23] hover:bg-[#0D3831] text-white font-semibold"
                      >
                        Save Commercial Setup
                      </button>
                    </div>
                  </form>

                  {/* Indian Parametric Coefficients Matrix */}
                  <div className="border-t border-[#E8DFD2] dark:border-[#1C3D34] pt-4 space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider">
                      Indian Coefficients Applied by Parametric Engine
                    </h3>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-[11px]">
                        <thead>
                          <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[#718078] dark:text-[#9BB1A7] uppercase">
                            <th className="p-2">Building Type</th>
                            <th className="p-2">Conc m³/m²</th>
                            <th className="p-2">Rebar kg/m³</th>
                            <th className="p-2">Formwork m²/m²</th>
                            <th className="p-2">AAC Block m²/m²</th>
                            <th className="p-2">Openings m²/m²</th>
                            <th className="p-2">Electrical ₹/m²</th>
                            <th className="p-2">HVAC ₹/m²</th>
                            <th className="p-2">Fire ₹/m²</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34] font-mono tabular-nums">
                          {Object.entries(INDIAN_QS_COEFF.type).map(([key, t]) => (
                            <tr key={key}>
                              <td className="p-2 font-sans font-bold">{key}</td>
                              <td className="p-2">{t.conc}</td>
                              <td className="p-2">{t.rebar}</td>
                              <td className="p-2">{t.form}</td>
                              <td className="p-2">{t.block}</td>
                              <td className="p-2">{t.open}</td>
                              <td className="p-2">{formatINR(t.elec)}</td>
                              <td className="p-2">{formatINR(t.hvac)}</td>
                              <td className="p-2">{formatINR(t.fire)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="text-[11px] text-[#718078] dark:text-[#9BB1A7] font-mono">
                      Indicative Standard Base Rates (INR): Excavation ₹{INDIAN_QS_COEFF.rate.excavation}/m³ · M40/M50 RMC ₹
                      {INDIAN_QS_COEFF.rate.concrete}/m³ · Fe 550D Rebar ₹{INDIAN_QS_COEFF.rate.rebar}/kg · Works Contract GST{' '}
                      {INDIAN_QS_COEFF.gstPct}% · TDS u/s 194C {INDIAN_QS_COEFF.tdsPct}%.
                    </p>
                  </div>
                </div>
              )}
            </>
          )}

          {/* ================= MODULE 2: QUANTITY TAKEOFF (QTO) & BOQ TRACKER ================= */}
          {activeModule === 'qto' && (
            <>
              {/* QTO Sub-Tabs */}
              <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden print:hidden">
                <div className="flex overflow-x-auto border-b border-[#E8DFD2] dark:border-[#1C3D34]">
                  {[
                    { id: 'qto-setup' as QTOTab, label: '1. Building Config & Specs', icon: Sliders },
                    { id: 'qto-boq' as QTOTab, label: '2. Quantity Takeoff (BOQ)', icon: ListOrdered },
                    { id: 'qto-tracker' as QTOTab, label: '3. Cost & Site Tracker', icon: ClipboardCheck },
                    { id: 'qto-analytics' as QTOTab, label: '4. QTO Budget KPI Dashboard', icon: TrendingUp },
                  ].map((t) => {
                    const Icon = t.icon;
                    const active = activeSubTab === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => handleSwitchTab(t.id)}
                        className={`px-4 py-3 text-xs font-semibold whitespace-nowrap border-b-2 flex items-center gap-1.5 transition ${
                          active
                            ? 'border-[#062B23] dark:border-[#5FB892] text-[#062B23] dark:text-[#F0ECE3] bg-[#F8F5EF] dark:bg-[#133A2F]'
                            : 'border-transparent text-[#718078] dark:text-[#9BB1A7] hover:text-[#26352F] dark:hover:text-white'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{t.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Persistent QTO Active Project Banner */}
              <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">
                    QTO Active Project Context
                  </span>
                  <h2 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3]">
                    {activeQTOConfig.name}
                  </h2>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                  <div className="p-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
                    <span className="text-[11px] text-[#718078] dark:text-[#9BB1A7] block">Total Built-Up Area</span>
                    <span className="font-mono font-bold tabular-nums">
                      {activeQTOConfig.builtArea.toLocaleString('en-IN')} {activeQTOConfig.areaUnit}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
                    <span className="text-[11px] text-[#718078] dark:text-[#9BB1A7] block">Structure / Finish</span>
                    <span className="font-semibold">
                      {activeQTOConfig.structSystem} ({activeQTOConfig.finishLevel})
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
                    <span className="text-[11px] text-[#718078] dark:text-[#9BB1A7] block">
                      Estimated Budget (Excl. GST)
                    </span>
                    <span className="font-mono font-bold text-[#27865A] tabular-nums">
                      {formatCrores(qtoGrandTotalExclGST)}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
                    <span className="text-[11px] text-[#718078] dark:text-[#9BB1A7] block">
                      Est. Cost / Unit Area
                    </span>
                    <span className="font-mono font-bold tabular-nums">
                      {formatINR(Math.round(qtoUnitCost))} / {activeQTOConfig.areaUnit}
                    </span>
                  </div>
                </div>
              </div>

              {/* 2.1 Building Config & Drawing Specs */}
              {activeSubTab === 'qto-setup' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                  <form
                    onSubmit={handleGenerateQTOBOQ}
                    className="lg:col-span-2 bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-4 text-xs"
                  >
                    <h3 className="text-sm font-bold uppercase tracking-wider border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-2.5">
                      Building Parameters &amp; Indian Estimation Factors
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] uppercase mb-1">
                          Project Name
                        </label>
                        <input
                          required
                          value={qtoForm.name}
                          onChange={(e) => setQtoForm({ ...qtoForm, name: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] uppercase mb-1">
                          Building Type
                        </label>
                        <select
                          value={qtoForm.buildingType}
                          onChange={(e) => setQtoForm({ ...qtoForm, buildingType: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-semibold"
                        >
                          <option value="Villa">Villa / Low-Rise Residential</option>
                          <option value="Residential">Residential Apartment Building</option>
                          <option value="Commercial">Commercial Office / IT Park</option>
                          <option value="Industrial">Industrial Warehouse / Yard</option>
                          <option value="Mixed-use">Mixed-Use Multi-Story</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] uppercase mb-1">
                          Built-Up Area
                        </label>
                        <div className="flex">
                          <input
                            type="number"
                            min={10}
                            required
                            value={qtoForm.builtArea}
                            onChange={(e) => setQtoForm({ ...qtoForm, builtArea: Number(e.target.value) })}
                            className="w-full px-3 py-2 rounded-l-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums"
                          />
                          <select
                            value={qtoForm.areaUnit}
                            onChange={(e) =>
                              setQtoForm({ ...qtoForm, areaUnit: e.target.value as 'sq.m' | 'sq.ft' })
                            }
                            className="px-3 py-2 rounded-r-lg bg-[#E9E2D7] dark:bg-[#22302C] border border-l-0 border-[#E8DFD2] dark:border-[#1C3D34] font-bold"
                          >
                            <option value="sq.m">sq.m</option>
                            <option value="sq.ft">sq.ft</option>
                          </select>
                        </div>
                      </div>
                      <div>
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] uppercase mb-1">
                          Number of Floors
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={100}
                          required
                          value={qtoForm.floors}
                          onChange={(e) => setQtoForm({ ...qtoForm, floors: Number(e.target.value) })}
                          className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] uppercase mb-1">
                          Structural System
                        </label>
                        <select
                          value={qtoForm.structSystem}
                          onChange={(e) =>
                            setQtoForm({
                              ...qtoForm,
                              structSystem: e.target.value as QTOProjectConfig['structSystem'],
                            })
                          }
                          className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-semibold"
                        >
                          <option value="RCC Frame">RCC Frame Structure (Mivan / Conventional)</option>
                          <option value="Structural Steel">Structural Steel Frame (IS 2062)</option>
                          <option value="Load Bearing">Load Bearing Masonry</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] uppercase mb-1">
                          Finish Tier Level
                        </label>
                        <select
                          value={qtoForm.finishLevel}
                          onChange={(e) =>
                            setQtoForm({
                              ...qtoForm,
                              finishLevel: e.target.value as QTOProjectConfig['finishLevel'],
                            })
                          }
                          className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-semibold"
                        >
                          <option value="Economy">Economy Tier (Basic)</option>
                          <option value="Standard">Standard Specification</option>
                          <option value="Luxury">Luxury / High-End (Italian Marble / Unitized)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] uppercase mb-1">
                          Contingency Allowance (%)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={25}
                          step="0.5"
                          value={qtoForm.contingencyPercent}
                          onChange={(e) => setQtoForm({ ...qtoForm, contingencyPercent: Number(e.target.value) })}
                          className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] uppercase mb-1">
                          Indian City / Region Cost Index
                        </label>
                        <select
                          value={qtoForm.city}
                          onChange={(e) => setQtoForm({ ...qtoForm, city: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-semibold"
                        >
                          {Object.entries(INDIAN_QS_COEFF.cityFactor).map(([city, mult]) => (
                            <option key={city} value={city}>
                              {city} ({mult.toFixed(2)}x)
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] uppercase mb-1">
                          Basement Levels
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={6}
                          value={qtoForm.basements}
                          onChange={(e) => setQtoForm({ ...qtoForm, basements: Number(e.target.value) })}
                          className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] uppercase mb-1">
                          Indian Works GST (%)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={28}
                          step="0.5"
                          value={qtoForm.gstPct}
                          onChange={(e) => setQtoForm({ ...qtoForm, gstPct: Number(e.target.value) })}
                          className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums"
                        />
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#E8DFD2] dark:border-[#1C3D34] flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                        Generating recalculates baseline Indian parametric takeoff quantities for {activeProject.code}.
                      </span>
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-lg bg-[#062B23] hover:bg-[#0D3831] text-white font-semibold flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Calculator className="w-4 h-4" />
                        <span>Generate Quantity Takeoff &amp; BOQ</span>
                      </button>
                    </div>
                  </form>

                  {/* Drawing Specs Checklist */}
                  <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 flex flex-col justify-between space-y-4">
                    <div className="space-y-3">
                      <h3 className="text-sm font-bold uppercase tracking-wider border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-2">
                        Drawing Specs Checklist
                      </h3>
                      <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                        Verification status of IFC &amp; Indian statutory drawings required for accurate takeoff.
                      </p>
                      <div className="space-y-2">
                        {qtoForm.drawings.map((item, idx) => (
                          <label
                            key={item.name}
                            className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs cursor-pointer"
                          >
                            <span className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={item.checked}
                                onChange={() => handleToggleDrawingCheck(idx)}
                                className="w-4 h-4 accent-[#062B23]"
                              />
                              <span>{item.name}</span>
                            </span>
                            <span
                              className={`text-[11px] font-bold shrink-0 ${
                                item.checked ? 'text-[#27865A]' : 'text-[#B99A65]'
                              }`}
                            >
                              {item.checked ? 'Verified' : 'Pending'}
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>

                    <div className="p-3 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
                      <div className="flex justify-between text-xs font-semibold mb-1.5">
                        <span>Takeoff Drawing Readiness</span>
                        <span className="font-mono tabular-nums">{drawingReadinessPct}%</span>
                      </div>
                      <div className="w-full h-2 rounded bg-[#E8DFD2] dark:bg-[#1C3D34] overflow-hidden">
                        <div
                          className="h-2 bg-[#27865A] transition-all duration-300"
                          style={{ width: `${drawingReadinessPct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* 2.2 Quantity Takeoff (BOQ) */}
              {activeSubTab === 'qto-boq' && (
                <div className="space-y-5">
                  <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
                    <div className="flex flex-wrap items-center gap-3 flex-1">
                      <div className="relative w-full sm:w-64">
                        <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[#718078]" />
                        <input
                          type="text"
                          value={qtoSearch}
                          onChange={(e) => setQtoSearch(e.target.value)}
                          placeholder="Search BOQ items..."
                          className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                        />
                      </div>
                      <select
                        value={qtoCategoryFilter}
                        onChange={(e) => setQtoCategoryFilter(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-medium"
                      >
                        <option value="ALL">All Categories</option>
                        {QTO_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowQTOCustomModal(true)}
                        className="px-3 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Custom Item</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          updateQTOConfig(activeProject.id, qtoForm);
                          showToast('BOQ totals recalculated and synced.');
                        }}
                        className="px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#F8F5EF] dark:bg-[#133A2F] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                        <span>Recalculate Totals</span>
                      </button>
                    </div>
                  </div>

                  <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] text-[#718078] dark:text-[#9BB1A7] uppercase">
                            <th className="py-3 px-3 text-center w-12">Item</th>
                            <th className="py-3 px-3">Description of Work</th>
                            <th className="py-3 px-3">Category</th>
                            <th className="py-3 px-3 text-center">Unit</th>
                            <th className="py-3 px-3 text-right">Estimated Qty</th>
                            <th className="py-3 px-3 text-right">Unit Rate (₹)</th>
                            <th className="py-3 px-3 text-right">Total Amount (₹)</th>
                            <th className="py-3 px-3 text-center print:hidden">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                          {filteredQTOItems.map((item, idx) => (
                            <tr key={item.id} className="hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F]">
                              <td className="py-2.5 px-3 text-center font-mono text-[#718078]">{idx + 1}</td>
                              <td className="py-2.5 px-3 font-medium">
                                <div>{item.description}</div>
                                <div className="font-mono text-[11px] text-[#B99A65]">
                                  {item.boqCode} · {item.isCode}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-[11px] font-semibold text-[#718078] dark:text-[#9BB1A7]">
                                {item.category || item.discipline}
                              </td>
                              <td className="py-2.5 px-3 text-center font-mono">{item.unit}</td>
                              <td className="py-2.5 px-3 text-right">
                                <input
                                  type="number"
                                  step="0.01"
                                  value={item.boqQty}
                                  onChange={(e) => updateBOQItem(item.id, { boqQty: Number(e.target.value) || 0 })}
                                  className="w-24 text-right px-2 py-1 rounded bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums"
                                />
                              </td>
                              <td className="py-2.5 px-3 text-right">
                                <input
                                  type="number"
                                  step="0.01"
                                  value={item.rate}
                                  onChange={(e) => updateBOQItem(item.id, { rate: Number(e.target.value) || 0 })}
                                  className="w-24 text-right px-2 py-1 rounded bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums"
                                />
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums">
                                {formatINR(item.boqQty * item.rate)}
                              </td>
                              <td className="py-2.5 px-3 text-center print:hidden">
                                <button
                                  type="button"
                                  onClick={() => deleteBOQItem(item.id)}
                                  className="p-1 text-[#DC5555] hover:opacity-80"
                                  title="Delete BOQ Item"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr className="bg-[#F8F5EF] dark:bg-[#133A2F] font-bold border-t-2 border-[#E8DFD2] dark:border-[#1C3D34]">
                            <td colSpan={4} className="py-2.5 px-3 text-right uppercase">
                              Subtotal Estimated Cost:
                            </td>
                            <td colSpan={2} />
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                              {formatINR(qtoSubtotal)}
                            </td>
                            <td className="print:hidden" />
                          </tr>
                          <tr className="bg-[#F8F5EF] dark:bg-[#133A2F] text-[#718078] dark:text-[#9BB1A7]">
                            <td colSpan={4} className="py-2 px-3 text-right">
                              Contingency Allowance ({activeQTOConfig.contingencyPercent}%):
                            </td>
                            <td colSpan={2} />
                            <td className="py-2 px-3 text-right font-mono tabular-nums">
                              {formatINR(qtoContingencyAmt)}
                            </td>
                            <td className="print:hidden" />
                          </tr>
                          <tr className="bg-[#EAF4EE] dark:bg-[#142921] text-[#062B23] dark:text-[#A3E4C6] font-bold text-sm">
                            <td colSpan={4} className="py-2.5 px-3 text-right uppercase">
                              Total Budget (Excl. GST):
                            </td>
                            <td colSpan={2} />
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                              {formatINR(qtoGrandTotalExclGST)}
                            </td>
                            <td className="print:hidden" />
                          </tr>
                          <tr className="bg-[#F8F5EF] dark:bg-[#133A2F] text-[#718078] dark:text-[#9BB1A7]">
                            <td colSpan={4} className="py-2 px-3 text-right">
                              Indian Works GST ({activeQTOConfig.gstPct}%):
                            </td>
                            <td colSpan={2} />
                            <td className="py-2 px-3 text-right font-mono tabular-nums">
                              {formatINR(qtoGstAmt)}
                            </td>
                            <td className="print:hidden" />
                          </tr>
                          <tr className="bg-[#062B23] text-white font-bold text-sm">
                            <td colSpan={4} className="py-3 px-3 text-right uppercase">
                              Total Payable (Incl. GST):
                            </td>
                            <td colSpan={2} />
                            <td className="py-3 px-3 text-right font-mono tabular-nums text-[#5FB892]">
                              {formatINR(qtoTotalInclGST)}
                            </td>
                            <td className="print:hidden" />
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* 2.3 Cost & Site Execution Tracker */}
              {activeSubTab === 'qto-tracker' && (
                <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-3">
                    <div>
                      <h3 className="text-sm font-bold uppercase tracking-wider">
                        Cost &amp; Quantity Execution Tracker
                      </h3>
                      <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                        Record executed site quantities and actual procurement/subcontract rates to monitor cost variances.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => showToast('Site execution progress and cost variance saved.')}
                      className="px-3.5 py-1.5 rounded-lg bg-[#062B23] hover:bg-[#0D3831] text-white text-xs font-semibold whitespace-nowrap"
                    >
                      Save Site Progress
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] text-[#718078] dark:text-[#9BB1A7] uppercase">
                          <th className="py-2.5 px-3">Item / Description</th>
                          <th className="py-2.5 px-3 text-center">Unit</th>
                          <th className="py-2.5 px-3 text-right">Budget Qty</th>
                          <th className="py-2.5 px-3 text-right">Actual Executed Qty</th>
                          <th className="py-2.5 px-3 text-right">Actual Spent Rate (₹)</th>
                          <th className="py-2.5 px-3 text-right">Actual Spent Total (₹)</th>
                          <th className="py-2.5 px-3 text-right">Cost Variance (₹)</th>
                          <th className="py-2.5 px-3 text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                        {projectBOQ.map((item) => {
                          const actRate = item.actualRate ?? item.rate;
                          const actTotal = (item.executedQty || 0) * actRate;
                          const bdgTotal = item.boqQty * item.rate;
                          const variance = actTotal - bdgTotal;
                          const isOver = item.executedQty > 0 && variance > 0;
                          const isOnTrack = item.executedQty > 0 && variance <= 0;
                          return (
                            <tr key={item.id} className="hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F]">
                              <td className="py-2.5 px-3">
                                <div className="font-semibold">{item.description}</div>
                                <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                                  Category: {item.category || item.discipline}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-center font-mono">{item.unit}</td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                                {item.boqQty.toLocaleString('en-IN')}
                              </td>
                              <td className="py-2.5 px-3 text-right">
                                <input
                                  type="number"
                                  step="0.01"
                                  value={item.executedQty}
                                  onChange={(e) =>
                                    updateBOQExecuted(item.id, Number(e.target.value) || 0)
                                  }
                                  className="w-24 text-right px-2 py-1 rounded bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums"
                                />
                              </td>
                              <td className="py-2.5 px-3 text-right">
                                <input
                                  type="number"
                                  step="0.01"
                                  value={actRate}
                                  onChange={(e) =>
                                    updateBOQItem(item.id, { actualRate: Number(e.target.value) || 0 })
                                  }
                                  className="w-24 text-right px-2 py-1 rounded bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums"
                                />
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums">
                                {formatINR(actTotal)}
                              </td>
                              <td
                                className={`py-2.5 px-3 text-right font-mono font-bold tabular-nums ${
                                  variance > 0 ? 'text-[#DC5555]' : 'text-[#27865A]'
                                }`}
                              >
                                {variance > 0 ? '+' : ''}
                                {formatINR(variance)}
                              </td>
                              <td className="py-2.5 px-3 text-center">
                                <span
                                  className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                                    isOver
                                      ? 'bg-[#FDF1EE] dark:bg-[#2B1B18] text-[#DC5555]'
                                      : isOnTrack
                                      ? 'bg-[#EAF4EE] dark:bg-[#142921] text-[#27865A]'
                                      : 'bg-[#F8F5EF] dark:bg-[#133A2F] text-[#718078] dark:text-[#9BB1A7]'
                                  }`}
                                >
                                  {isOver ? 'Over Budget' : isOnTrack ? 'On Track' : 'Pending'}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* 2.4 QTO Budget KPI Dashboard */}
              {activeSubTab === 'qto-analytics' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4">
                      <span className="text-[11px] font-semibold uppercase text-[#718078] dark:text-[#9BB1A7]">
                        Budget Utilization
                      </span>
                      <div className="mt-2 flex items-baseline justify-between gap-2">
                        <span className="font-mono text-2xl font-bold tabular-nums">{qtoSpentPct.toFixed(1)}%</span>
                        <span className="font-mono text-xs text-[#718078] dark:text-[#9BB1A7] tabular-nums">
                          {formatCrores(totalActualSpent)} Spent
                        </span>
                      </div>
                    </div>

                    <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4">
                      <span className="text-[11px] font-semibold uppercase text-[#718078] dark:text-[#9BB1A7]">
                        Net Cost Variance
                      </span>
                      <div className="mt-2 flex items-baseline justify-between gap-2">
                        <span className="font-mono text-2xl font-bold tabular-nums">
                          {formatCrores(Math.abs(qtoNetVariance))}
                        </span>
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                            qtoNetVariance > 0
                              ? 'bg-[#FDF1EE] dark:bg-[#2B1B18] text-[#DC5555]'
                              : 'bg-[#EAF4EE] dark:bg-[#142921] text-[#27865A]'
                          }`}
                        >
                          {qtoNetVariance > 0 ? 'Over Budget' : 'Within Budget'}
                        </span>
                      </div>
                    </div>

                    <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4">
                      <span className="text-[11px] font-semibold uppercase text-[#718078] dark:text-[#9BB1A7]">
                        Physical Progress
                      </span>
                      <div className="mt-2 flex items-baseline justify-between gap-2">
                        <span className="font-mono text-2xl font-bold tabular-nums text-[#27865A]">
                          {qtoPhysicalProgressPct.toFixed(1)}%
                        </span>
                        <span className="text-xs text-[#718078] dark:text-[#9BB1A7]">Weighted Qty</span>
                      </div>
                    </div>

                    <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4">
                      <span className="text-[11px] font-semibold uppercase text-[#718078] dark:text-[#9BB1A7]">
                        Total BOQ Items
                      </span>
                      <div className="mt-2 flex items-baseline justify-between gap-2">
                        <span className="font-mono text-2xl font-bold tabular-nums">{projectBOQ.length}</span>
                        <span className="text-xs text-[#718078] dark:text-[#9BB1A7]">Active Line Items</span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3">
                      <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-2">
                        <BarChart3 className="w-4 h-4 text-[#27865A]" />
                        BOQ Budget Breakdown by Category (₹ Cr)
                      </h3>
                      <div className="relative h-64">
                        <canvas ref={qtoCatChartRef} />
                      </div>
                    </div>
                    <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3">
                      <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-2">
                        <TrendingUp className="w-4 h-4 text-[#2E6F95]" />
                        Budget vs. Actual Cost Comparison (₹ Cr)
                      </h3>
                      <div className="relative h-64">
                        <canvas ref={qtoCompChartRef} />
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* ================= MODALS ================= */}

      {/* Modal 1: Create New Commercial Project */}
      {showNewProjModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 print:hidden">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const buaSqM = Math.round(newProjForm.buaSqFt / INDIAN_QS_COEFF.sqftPerSqm);
              const { city } = resolveIndianCityFactor(newProjForm.location);
              createPMOProject({
                name: newProjForm.name,
                code: newProjForm.code,
                location: newProjForm.location,
                region: city,
                type: newProjForm.type,
                buaSqM,
                floors: newProjForm.floors,
                basements: newProjForm.basements,
              });
              setShowNewProjModal(false);
              showToast(`Initialized Commercial Project "${newProjForm.name}".`);
            }}
            className="w-full max-w-md bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3 text-xs"
          >
            <div className="flex justify-between items-center border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-2">
              <h4 className="font-display font-bold text-sm">Initialize New Commercial Project</h4>
              <button type="button" onClick={() => setShowNewProjModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-semibold mb-1">Project Name *</label>
              <input
                required
                placeholder="BKC Commercial Tower"
                value={newProjForm.name}
                onChange={(e) => setNewProjForm({ ...newProjForm, name: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Project Code *</label>
              <input
                required
                value={newProjForm.code}
                onChange={(e) => setNewProjForm({ ...newProjForm, code: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Location *</label>
                <input
                  required
                  value={newProjForm.location}
                  onChange={(e) => setNewProjForm({ ...newProjForm, location: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">BUA (sq.ft) *</label>
                <input
                  type="number"
                  required
                  value={newProjForm.buaSqFt}
                  onChange={(e) => setNewProjForm({ ...newProjForm, buaSqFt: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewProjModal(false)}
                className="px-3 py-1.5 border border-[#E8DFD2] dark:border-[#1C3D34] rounded-lg"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 bg-[#062B23] text-white rounded-lg font-semibold">
                Create Project
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal 2: Pre-Bid Query */}
      {showPreBidModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 print:hidden">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addPreBidQuery({
                projectId: activeProject.id,
                clauseRef: preBidForm.clauseRef,
                query: preBidForm.query,
                response: '',
                status: 'Open',
              });
              setPreBidForm({ clauseRef: 'IS 456:2000 Cl. 15', query: '' });
              setShowPreBidModal(false);
              showToast('Pre-bid commercial query added.');
            }}
            className="w-full max-w-md bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3 text-xs"
          >
            <div className="flex justify-between items-center border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-2">
              <h4 className="font-display font-bold text-sm">Pre-Bid Technical / Commercial Query</h4>
              <button type="button" onClick={() => setShowPreBidModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-semibold mb-1">Drawing / IS Spec Clause *</label>
              <input
                required
                value={preBidForm.clauseRef}
                onChange={(e) => setPreBidForm({ ...preBidForm, clauseRef: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Commercial Query *</label>
              <textarea
                required
                rows={3}
                placeholder="Clarification regarding third-party NABL rebar/concrete testing & DISCOM charges..."
                value={preBidForm.query}
                onChange={(e) => setPreBidForm({ ...preBidForm, query: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowPreBidModal(false)}
                className="px-3 py-1.5 border border-[#E8DFD2] dark:border-[#1C3D34] rounded-lg"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 bg-[#062B23] text-white rounded-lg font-semibold">
                Save Query
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal 3: Raise RA Bill / IPC */}
      {showRAModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 print:hidden">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addRABill({
                ...raForm,
                projectId: activeProject.id,
                retentionPct: termsForm.retentionPct,
                gstPct: termsForm.gstPct,
                tdsPct: termsForm.tdsPct,
                status: 'Under QS Verification',
              });
              setShowRAModal(false);
              showToast(`Submitted ${raForm.billNumber} for QS verification.`);
            }}
            className="w-full max-w-md bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3 text-xs"
          >
            <div className="flex justify-between items-center border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-2">
              <h4 className="font-display font-bold text-sm">Submit RA Bill / IPC Progress Claim</h4>
              <button type="button" onClick={() => setShowRAModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Bill Number *</label>
                <input
                  required
                  value={raForm.billNumber}
                  onChange={(e) => setRaForm({ ...raForm, billNumber: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Claim Date *</label>
                <input
                  type="date"
                  required
                  value={raForm.periodEnd}
                  onChange={(e) => setRaForm({ ...raForm, periodEnd: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold mb-1">Gross Certified Value (₹) *</label>
              <input
                type="number"
                required
                value={raForm.grossValue}
                onChange={(e) => setRaForm({ ...raForm, grossValue: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono font-bold"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Mob. Advance Recovery (₹)</label>
              <input
                type="number"
                value={raForm.mobAdvanceRecovery}
                onChange={(e) => setRaForm({ ...raForm, mobAdvanceRecovery: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowRAModal(false)}
                className="px-3 py-1.5 border border-[#E8DFD2] dark:border-[#1C3D34] rounded-lg"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 bg-[#062B23] text-white rounded-lg font-semibold">
                Submit IPC Claim
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal 4: Add / Edit Variation Order */}
      {showVOModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 print:hidden">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (voEditId) {
                updateVariationOrder(voEditId, {
                  voNumber: voForm.voNumber,
                  title: voForm.title,
                  reason: voForm.reason,
                  claimedAmount: Number(voForm.claimedAmount) || 0,
                  amount: Number(voForm.amount) || 0,
                  impactDays: Number(voForm.impactDays) || 0,
                  status: voForm.status,
                });
                showToast(`Updated Variation Order ${voForm.voNumber}.`);
              } else {
                addVariationOrder({
                  projectId: activeProject.id,
                  voNumber: voForm.voNumber,
                  title: voForm.title,
                  reason: voForm.reason,
                  claimedAmount: Number(voForm.claimedAmount) || 0,
                  amount: Number(voForm.amount) || 0,
                  impactDays: Number(voForm.impactDays) || 0,
                  status: voForm.status,
                });
                showToast(`Logged Variation Order ${voForm.voNumber}.`);
              }
              setShowVOModal(false);
            }}
            className="w-full max-w-md bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3 text-xs"
          >
            <div className="flex justify-between items-center border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-2">
              <h4 className="font-display font-bold text-sm">
                {voEditId ? 'Edit Variation Order' : 'Log Variation Order / Scope Change'}
              </h4>
              <button type="button" onClick={() => setShowVOModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">VO Ref # *</label>
                <input
                  required
                  value={voForm.voNumber}
                  onChange={(e) => setVoForm({ ...voForm, voNumber: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">EOT Impact (Days)</label>
                <input
                  type="number"
                  value={voForm.impactDays}
                  onChange={(e) => setVoForm({ ...voForm, impactDays: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold mb-1">Variation Description *</label>
              <input
                required
                placeholder="Addition of Post-Tensioned Transfer Beams"
                value={voForm.title}
                onChange={(e) => setVoForm({ ...voForm, title: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Engineering / Client Justification</label>
              <input
                value={voForm.reason}
                onChange={(e) => setVoForm({ ...voForm, reason: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Claimed Amount (₹) *</label>
                <input
                  type="number"
                  required
                  value={voForm.claimedAmount}
                  onChange={(e) => setVoForm({ ...voForm, claimedAmount: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Approved Amount (₹)</label>
                <input
                  type="number"
                  value={voForm.amount}
                  onChange={(e) => setVoForm({ ...voForm, amount: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold mb-1">Variation Status *</label>
              <select
                value={voForm.status}
                onChange={(e) => setVoForm({ ...voForm, status: e.target.value as VariationOrder['status'] })}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-semibold"
              >
                <option value="Submitted">Submitted / Under Review</option>
                <option value="Approved">Approved by Consultant</option>
                <option value="Draft">Draft</option>
                <option value="Rejected">Rejected</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowVOModal(false)}
                className="px-3 py-1.5 border border-[#E8DFD2] dark:border-[#1C3D34] rounded-lg"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 bg-[#062B23] text-white rounded-lg font-semibold">
                Save Variation
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal 5: Add Custom QTO BOQ Item */}
      {showQTOCustomModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 print:hidden">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addBOQItem({
                projectId: activeProject.id,
                boqCode: `QTO-${projectBOQ.length + 101}`,
                isCode: 'IS 1200',
                discipline:
                  qtoCustomForm.category === 'MEP' || qtoCustomForm.category === 'Vertical Transport'
                    ? 'MEP Services'
                    : qtoCustomForm.category === 'Earthwork' ||
                      qtoCustomForm.category === 'Concrete Works' ||
                      qtoCustomForm.category === 'Steel Structure'
                    ? 'Civil & Structural'
                    : 'Architectural Finishes',
                category: qtoCustomForm.category,
                description: qtoCustomForm.description,
                unit: qtoCustomForm.unit,
                boqQty: Number(qtoCustomForm.boqQty) || 0,
                executedQty: 0,
                rate: Number(qtoCustomForm.rate) || 0,
                actualRate: Number(qtoCustomForm.rate) || 0,
                drawingRef: 'CUSTOM-01',
              });
              setQtoCustomForm({ description: '', category: 'Waterproofing', unit: 'sq.m', boqQty: 250, rate: 620 });
              setShowQTOCustomModal(false);
              showToast('Custom QTO BOQ item added.');
            }}
            className="w-full max-w-md bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3 text-xs"
          >
            <div className="flex justify-between items-center border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-2">
              <h4 className="font-display font-bold text-sm">Add Custom QTO BOQ Item</h4>
              <button type="button" onClick={() => setShowQTOCustomModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-semibold mb-1">Item Description *</label>
              <input
                required
                placeholder="Crystalline waterproofing membrane application"
                value={qtoCustomForm.description}
                onChange={(e) => setQtoCustomForm({ ...qtoCustomForm, description: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Category</label>
                <select
                  value={qtoCustomForm.category}
                  onChange={(e) => setQtoCustomForm({ ...qtoCustomForm, category: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                >
                  {QTO_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Measurement Unit</label>
                <input
                  required
                  value={qtoCustomForm.unit}
                  onChange={(e) => setQtoCustomForm({ ...qtoCustomForm, unit: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Estimated Quantity</label>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  required
                  value={qtoCustomForm.boqQty}
                  onChange={(e) => setQtoCustomForm({ ...qtoCustomForm, boqQty: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Unit Rate (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  required
                  value={qtoCustomForm.rate}
                  onChange={(e) => setQtoCustomForm({ ...qtoCustomForm, rate: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowQTOCustomModal(false)}
                className="px-3 py-1.5 border border-[#E8DFD2] dark:border-[#1C3D34] rounded-lg"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 bg-[#062B23] text-white rounded-lg font-semibold">
                Save Item
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
