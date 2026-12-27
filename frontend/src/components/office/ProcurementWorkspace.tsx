import React, { useMemo, useState } from 'react';
import {
  FilePlus2,
  Warehouse,
  ShoppingBag,
  Truck,
  Scale,
  ClipboardList,
  FileSignature,
  Ruler,
  Receipt,
  Users,
  Calculator,
  LayoutDashboard,
  GitFork,
  Plus,
  ArrowLeftRight,
  CheckCircle2,
  FlaskConical,
  RefreshCw,
  UserPlus,
  X,
  Building2,
  Search,
  AlertTriangle,
  FileSpreadsheet,
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { ImportButton } from '../import/ImportButton';
import { SyncedDbLedgerSection } from '../import/SyncedDbLedgerSection';
import { exportToExcel, formatCrores, formatINR } from '../../utils/formatters';
import {
  INDIAN_MATERIAL_TAXONOMY,
  INDIAN_WASTAGE_NORMS,
  buildNormalizedSupplierQuotes,
  calculateIndianCOP,
  resolveIndianDSRRate,
} from '../../utils/procurementIndianEngine';

type ProcTabId =
  | 'tab-material-req'
  | 'tab-stock-ver'
  | 'tab-material-po'
  | 'tab-grn'
  | 'tab-material-recon'
  | 'tab-work-req'
  | 'tab-work-order'
  | 'tab-measurement'
  | 'tab-cop-billing'
  | 'tab-vendor-master'
  | 'tab-ai-procurement'
  | 'tab-mgt-dashboard';

export const ProcurementWorkspace: React.FC = () => {
  const {
    activeProject,
    projects,
    setActiveProjectId,
    mrs,
    pos,
    grns,
    yardStock,
    workRequisitions,
    workOrders,
    jmsList,
    copCertificates,
    vendors,
    addMaterialRequisition,
    issuePOFromMR,
    addPurchaseOrder,
    addGRNRecord,
    releaseGRNResult,
    rejectGRNResult,
    transferYardStock,
    addWorkRequisition,
    addSubcontractWorkOrder,
    addJMSRecord,
    saveCOPCertificate,
    addVendorRecord,
  } = useERP();

  const [activeTab, setActiveTab] = useState<ProcTabId>('tab-material-req');
  const [toastMsg, setToastMsg] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  // Filters for Requisitions
  const [mrSearch, setMrSearch] = useState('');
  const [mrCatFilter, setMrCatFilter] = useState('');
  const [mrStatusFilter, setMrStatusFilter] = useState('');

  // Modal visibility flags
  const [showNewMR, setShowNewMR] = useState(false);
  const [showStockTransfer, setShowStockTransfer] = useState(false);
  const [showNewPO, setShowNewPO] = useState(false);
  const [poTargetMRId, setPoTargetMRId] = useState<string | null>(null);
  const [showNewGRN, setShowNewGRN] = useState(false);
  const [showNewWR, setShowNewWR] = useState(false);
  const [showNewWO, setShowNewWO] = useState(false);
  const [showNewJMS, setShowNewJMS] = useState(false);
  const [showNewCOP, setShowNewCOP] = useState(false);
  const [showNewVendor, setShowNewVendor] = useState(false);
  const [showFlowcharts, setShowFlowcharts] = useState(false);

  // Form states
  const [mrForm, setMrForm] = useState({
    mainCategory: '',
    subCategory: '',
    selectedSpec: '',
    customSpec: '',
    wbsCode: 'WBS-CONC-001',
    targetSite: activeProject.shortName,
    qty: 100,
    unit: 'm³',
    requiredBy: '2026-12-05',
    requestedBy: 'Anil Deshpande',
  });

  const [transferForm, setTransferForm] = useState<{
    itemId: string;
    destSite: 'siteA' | 'siteB';
    qty: number;
  }>({
    itemId: 'STK-REBAR',
    destSite: 'siteA',
    qty: 20,
  });

  const [poForm, setPoForm] = useState({
    vendorName: 'Ultratech Ready Mix Mumbai',
    gstin: '27AAACU1234F1Z5',
    itemDesc: 'Ready Mix Concrete M50 (Pumpable IS 456)',
    qty: 100,
    unit: 'm³',
    unitRate: 8200,
    deliveryDate: '2026-12-05',
  });

  const [grnForm, setGrnForm] = useState({
    poNumber: 'PO-2026-WOR-312',
    siteLocation: 'Worli Crest Site Store',
    material: 'M50 RMC Concrete Batch #209',
    qtyReceived: 60,
    unit: 'm³',
    shortageNote: '0 m³',
    testStandard: 'IS 516 Cube Test (NABL)',
    sendToQA: true,
  });

  const [wrForm, setWrForm] = useState({
    title: 'Mivan Formwork & Shear Wall RCC Labour Package',
    scopeDesc: 'High-rise 4.5-day floor cycle shuttering & pour execution',
    targetSite: activeProject.name,
    estimatedBudgetINR: 18500000,
    requiredStart: '2026-12-12',
  });

  const [woForm, setWoForm] = useState({
    contractorName: 'Shapoorji & Associate Formwork Services',
    gstin: '27AAACS9912K1Z3',
    scope: 'Mivan Formwork Cycle & Shear Wall Execution',
    supplySplit: 'Main Cont: M50 RMC & Fe 550D Rebar | Subcon: Labour, Formwork & Rigging',
    measurementStandard: 'IS 1200 / Standard GCC Specs',
    retentionPct: 10,
    mobAdvancePct: 10,
    contractValue: 18500000,
  });

  const [jmsForm, setJmsForm] = useState({
    woNumber: 'WO-IND-WOR-018',
    contractor: 'Shapoorji & Associate Formwork Services',
    locationGrid: 'Tower A · Level 12 Slab (Grid A1–F6)',
    trade: 'Mivan Shuttering & RCC Deck Pour',
    measuredQty: 1850,
    unit: 'sq.m',
    rateINR: 620,
    signedOffBy: 'Anil Deshpande (PM) & TCE QS',
  });

  const [copForm, setCopForm] = useState({
    woNumber: 'WO-IND-WOR-018',
    contractorName: 'Shapoorji & Associate Formwork Services',
    raBillLabel: 'Subcontract RA Bill #06',
    cumulativeWorkINR: 18400000,
    previousCertifiedINR: 15800000,
    materialsOnSiteINR: 450000,
    retentionPct: 10,
    mobAdvancePct: 10,
    backchargeINR: 125000,
    gstPct: 18,
    tdsPct: 2,
  });

  const [selectedCopId, setSelectedCopId] = useState<string | null>(null);

  const [vendorForm, setVendorForm] = useState({
    name: '',
    category: 'Masonry & Aggregates Supplier',
    gstin: '27AABCS1429B1Z1',
    pan: 'AABCS1429B',
    city: 'Mumbai / Navi Mumbai',
    tradeLicense: 'MH-PWD-2026-99120',
    msmeUdyam: 'UDYAM-MH-19-0088120',
    contactPerson: 'Sandeep Deshmukh',
    phone: '+91 98201 77410',
  });

  // Rate analysis & quote normalizer states
  const [quotePkg, setQuotePkg] = useState<'RMC' | 'REBAR' | 'AAC'>('RMC');
  const [quoteNormalizedRan, setQuoteNormalizedRan] = useState(true);
  const [rateQuery, setRateQuery] = useState(
    'Blockwork 200mm AAC Lightweight Masonry with Polymer Mortar (IS 2185)'
  );
  const [rateOutputVisible, setRateOutputVisible] = useState(true);
  const [reconAdjustmentStep, setReconAdjustmentStep] = useState(0);

  const showToast = (text: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToastMsg({ type, text });
    window.setTimeout(() => {
      setToastMsg((prev) => (prev?.text === text ? null : prev));
    }, 5500);
  };

  // Project-scoped collections
  const projectMRs = useMemo(
    () => mrs.filter((m) => m.projectId === activeProject.id),
    [mrs, activeProject.id]
  );
  const filteredMRs = useMemo(() => {
    const q = mrSearch.trim().toLowerCase();
    return projectMRs.filter((m) => {
      const hay = `${m.mrNumber} ${m.materialName} ${m.spec} ${m.wbsCode || ''} ${m.mainCategory || ''} ${m.subCategory || ''}`.toLowerCase();
      const matchSearch = !q || hay.includes(q);
      const matchCat =
        !mrCatFilter || (m.mainCategory || '').toLowerCase().includes(mrCatFilter.toLowerCase());
      const matchStatus =
        !mrStatusFilter || m.status.toLowerCase().includes(mrStatusFilter.toLowerCase());
      return matchSearch && matchCat && matchStatus;
    });
  }, [projectMRs, mrSearch, mrCatFilter, mrStatusFilter]);

  const projectPOs = useMemo(
    () => pos.filter((p) => p.projectId === activeProject.id),
    [pos, activeProject.id]
  );
  const projectGRNs = useMemo(
    () => grns.filter((g) => g.projectId === activeProject.id),
    [grns, activeProject.id]
  );
  const resultGRNs = useMemo(
    () => projectGRNs.filter((g) => g.status === 'Result - Awaiting 7/28d Lab'),
    [projectGRNs]
  );
  const processedGRNs = useMemo(
    () => projectGRNs.filter((g) => g.status !== 'Result - Awaiting 7/28d Lab'),
    [projectGRNs]
  );
  const projectWRs = useMemo(
    () => workRequisitions.filter((w) => w.projectId === activeProject.id),
    [workRequisitions, activeProject.id]
  );
  const projectWOs = useMemo(
    () => workOrders.filter((w) => w.projectId === activeProject.id),
    [workOrders, activeProject.id]
  );
  const projectJMS = useMemo(
    () => jmsList.filter((j) => j.projectId === activeProject.id),
    [jmsList, activeProject.id]
  );
  const projectCOPs = useMemo(
    () => copCertificates.filter((c) => c.projectId === activeProject.id),
    [copCertificates, activeProject.id]
  );

  const activeCOP = useMemo(() => {
    if (projectCOPs.length === 0) return null;
    if (selectedCopId) {
      const found = projectCOPs.find((c) => c.id === selectedCopId);
      if (found) return found;
    }
    return projectCOPs[0];
  }, [projectCOPs, selectedCopId]);

  const activeCOPCalc = useMemo(() => {
    if (!activeCOP) return null;
    return calculateIndianCOP({
      cumulativeWorkINR: activeCOP.cumulativeWorkINR,
      previousCertifiedINR: activeCOP.previousCertifiedINR,
      materialsOnSiteINR: activeCOP.materialsOnSiteINR,
      retentionPct: activeCOP.retentionPct,
      mobAdvancePct: activeCOP.mobAdvancePct,
      backchargeINR: activeCOP.backchargeINR,
      gstPct: activeCOP.gstPct,
      tdsPct: activeCOP.tdsPct,
    });
  }, [activeCOP]);

  const modalCOPPreview = useMemo(
    () =>
      calculateIndianCOP({
        cumulativeWorkINR: copForm.cumulativeWorkINR,
        previousCertifiedINR: copForm.previousCertifiedINR,
        materialsOnSiteINR: copForm.materialsOnSiteINR,
        retentionPct: copForm.retentionPct,
        mobAdvancePct: copForm.mobAdvancePct,
        backchargeINR: copForm.backchargeINR,
        gstPct: copForm.gstPct,
        tdsPct: copForm.tdsPct,
      }),
    [copForm]
  );

  const mainCategories = useMemo(() => Object.keys(INDIAN_MATERIAL_TAXONOMY), []);
  const subCategories = useMemo(
    () =>
      mrForm.mainCategory && INDIAN_MATERIAL_TAXONOMY[mrForm.mainCategory]
        ? Object.keys(INDIAN_MATERIAL_TAXONOMY[mrForm.mainCategory])
        : [],
    [mrForm.mainCategory]
  );
  const specOptions = useMemo(
    () =>
      mrForm.mainCategory &&
      mrForm.subCategory &&
      INDIAN_MATERIAL_TAXONOMY[mrForm.mainCategory]?.[mrForm.subCategory]
        ? INDIAN_MATERIAL_TAXONOMY[mrForm.mainCategory][mrForm.subCategory]
        : [],
    [mrForm.mainCategory, mrForm.subCategory]
  );

  const normalizedQuotes = useMemo(() => buildNormalizedSupplierQuotes(quotePkg), [quotePkg]);
  const derivedRate = useMemo(() => resolveIndianDSRRate(rateQuery), [rateQuery]);

  // Dashboard metrics
  const pendingMRCount = projectMRs.filter((m) => m.status !== 'PO Issued' && m.status !== 'Fulfilled').length;
  const totalPOInclGST = projectPOs.reduce(
    (sum, p) => sum + p.baseAmount * (1 + (p.cgstPct + p.sgstPct) / 100),
    0
  );
  const totalWOContractValue = projectWOs.reduce((sum, w) => sum + w.contractValue, 0);
  const totalCommitments = totalPOInclGST + totalWOContractValue;
  const totalRetentionHeld = projectWOs.reduce(
    (sum, w) => sum + w.certifiedToDate * ((w.retentionPct ?? 10) / 100),
    0
  );

  const getYardBalanceForMaterial = (materialName: string): { qty: number; unit: string; stockId: string | null } => {
    const lower = materialName.toLowerCase();
    const matched = yardStock.find(
      (s) =>
        (lower.includes('rebar') && s.itemName.toLowerCase().includes('rebar')) ||
        (lower.includes('aac') && s.itemName.toLowerCase().includes('aac')) ||
        (lower.includes('tie') && s.itemName.toLowerCase().includes('tie')) ||
        (lower.includes('cpvc') && s.itemName.toLowerCase().includes('cpvc'))
    );
    if (!matched) return { qty: 0, unit: '', stockId: null };
    return { qty: matched.centralYardQty, unit: matched.unit, stockId: matched.id };
  };

  const navGroups: Array<{
    title: string;
    items: Array<{ id: ProcTabId; label: string; icon: React.ReactNode; badge?: string }>;
  }> = [
    {
      title: '1. Material Workflow',
      items: [
        {
          id: 'tab-material-req',
          label: 'Requisitions (MR / MAR)',
          icon: <FilePlus2 className="w-4 h-4 shrink-0" />,
          badge: String(projectMRs.length),
        },
        {
          id: 'tab-stock-ver',
          label: 'Stores & Yard Stock',
          icon: <Warehouse className="w-4 h-4 shrink-0" />,
        },
        {
          id: 'tab-material-po',
          label: 'Purchase Orders (PO)',
          icon: <ShoppingBag className="w-4 h-4 shrink-0" />,
          badge: String(projectPOs.length),
        },
        {
          id: 'tab-grn',
          label: 'GRN & NABL QA Lab',
          icon: <Truck className="w-4 h-4 shrink-0" />,
          badge: resultGRNs.length > 0 ? `${resultGRNs.length} Hold` : undefined,
        },
        {
          id: 'tab-material-recon',
          label: 'Material Reconciliation',
          icon: <Scale className="w-4 h-4 shrink-0" />,
        },
      ],
    },
    {
      title: '2. Subcontracting & Works',
      items: [
        {
          id: 'tab-work-req',
          label: 'Work Requisitions (WR)',
          icon: <ClipboardList className="w-4 h-4 shrink-0" />,
        },
        {
          id: 'tab-work-order',
          label: 'Work Orders',
          icon: <FileSignature className="w-4 h-4 shrink-0" />,
        },
        {
          id: 'tab-measurement',
          label: 'Joint Measurement (JMS)',
          icon: <Ruler className="w-4 h-4 shrink-0" />,
        },
        {
          id: 'tab-cop-billing',
          label: 'RA Bills & COP Certificates',
          icon: <Receipt className="w-4 h-4 shrink-0" />,
        },
      ],
    },
    {
      title: '3. Controls & Indian Tools',
      items: [
        {
          id: 'tab-vendor-master',
          label: 'Indian Vendor Master (GSTIN)',
          icon: <Users className="w-4 h-4 shrink-0" />,
        },
        {
          id: 'tab-ai-procurement',
          label: 'Rate Analysis & Quotes',
          icon: <Calculator className="w-4 h-4 shrink-0" />,
        },
        {
          id: 'tab-mgt-dashboard',
          label: 'Executive Dashboard',
          icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
        },
      ],
    },
  ];

  // Handlers
  const handleExportProcurementSummary = () => {
    const headers = [
      'Record Type',
      'Ref Number',
      'Party & GSTIN',
      'Scope',
      'Base Amount (INR)',
      '18% GST (INR)',
      'Status',
    ];
    const rows: Array<Array<string | number>> = [
      ...projectPOs.map((po) => [
        'GST Purchase Order',
        po.poNumber,
        `${po.vendorName} (GSTIN: ${po.gstin})`,
        po.materialSummary,
        po.baseAmount,
        Math.round(po.baseAmount * ((po.cgstPct + po.sgstPct) / 100)),
        po.status,
      ]),
      ...projectWOs.map((wo) => [
        'Subcontract Work Order',
        wo.woNumber,
        `${wo.contractorName} (GSTIN: ${wo.gstin})`,
        wo.scope,
        wo.contractValue,
        0,
        wo.status,
      ]),
    ];
    exportToExcel(`SAMS_Procurement_${activeProject.code}.xlsx`, headers, rows, 'Procurement_Ledger');
    showToast(`Exported procurement ledger Excel (.xlsx) for ${activeProject.shortName}.`, 'info');
  };

  const handleSubmitNewMR = (e: React.FormEvent) => {
    e.preventDefault();
    const materialName = mrForm.selectedSpec || mrForm.customSpec.trim() || 'OPC 53 Grade Cement (IS 269)';
    const mrNumber = `MR-${activeProject.code.slice(4, 7).toUpperCase()}-${Math.floor(200 + Math.random() * 799)}`;
    addMaterialRequisition({
      projectId: activeProject.id,
      mrNumber,
      materialName,
      spec: mrForm.subCategory || 'IS Standard Specification',
      mainCategory: mrForm.mainCategory || 'Civil & Structural',
      subCategory: mrForm.subCategory || 'Site Requirement',
      wbsCode: mrForm.wbsCode || 'WBS-GEN-001',
      targetSite: mrForm.targetSite || activeProject.shortName,
      createdDate: new Date().toISOString().slice(0, 10),
      qty: Number(mrForm.qty) || 1,
      unit: mrForm.unit || 'Nos',
      requiredBy: mrForm.requiredBy,
      requestedBy: mrForm.requestedBy || 'Site Engineer',
      status: 'Approved',
    });
    setShowNewMR(false);
    showToast(`Material Requisition ${mrNumber} submitted for ${materialName}.`);
  };

  const handleOpenPOFromMR = (mrId: string, itemDesc: string, qty: number, unit: string) => {
    setPoTargetMRId(mrId);
    setPoForm((prev) => ({
      ...prev,
      itemDesc,
      qty,
      unit,
      unitRate: Math.max(100, prev.unitRate),
    }));
    setActiveTab('tab-material-po');
    setShowNewPO(true);
  };

  const handleSubmitPO = (e: React.FormEvent) => {
    e.preventDefault();
    const baseAmount = Math.round((Number(poForm.qty) || 1) * (Number(poForm.unitRate) || 0));
    if (poTargetMRId) {
      issuePOFromMR(poTargetMRId, poForm.vendorName, poForm.gstin, baseAmount);
      showToast(`GST Purchase Order issued from MR (${formatINR(baseAmount * 1.18)} incl. 18% GST).`);
    } else {
      const poNumber = `PO-2026-${activeProject.code.slice(4, 7).toUpperCase()}-${Math.floor(350 + Math.random() * 600)}`;
      addPurchaseOrder({
        projectId: activeProject.id,
        poNumber,
        vendorName: poForm.vendorName,
        gstin: poForm.gstin,
        materialSummary: `${poForm.qty} ${poForm.unit} ${poForm.itemDesc}`,
        baseAmount,
        cgstPct: 9,
        sgstPct: 9,
        deliveryDate: poForm.deliveryDate,
        poDate: new Date().toISOString().slice(0, 10),
        qty: poForm.qty,
        unit: poForm.unit,
        unitRate: poForm.unitRate,
        siteAllocations: [
          {
            siteName: activeProject.shortName,
            orderedQty: poForm.qty,
            deliveredQty: 0,
            unit: poForm.unit,
          },
          {
            siteName: 'Taloja MIDC Central Yard',
            orderedQty: 0,
            deliveredQty: 0,
            unit: poForm.unit,
          },
        ],
        status: 'Issued',
      });
      showToast(`GST Purchase Order ${poNumber} issued (${formatINR(baseAmount * 1.18)} incl. 18% GST).`);
    }
    setPoTargetMRId(null);
    setShowNewPO(false);
  };

  const handleSubmitTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    const res = transferYardStock(transferForm.itemId, transferForm.destSite, Number(transferForm.qty) || 0);
    if (!res.ok) {
      showToast(res.error || 'Transfer failed.', 'error');
      return;
    }
    setShowStockTransfer(false);
    showToast(
      `Inter-Site Transfer Note posted from Taloja Central Yard to ${
        transferForm.destSite === 'siteA' ? 'Worli Crest Site Store' : 'Bandra Seafront Store'
      }.`
    );
  };

  const handleSubmitNewGRN = (e: React.FormEvent) => {
    e.preventDefault();
    const grnNumber = `GRN-${activeProject.code.slice(4, 7).toUpperCase()}-${Math.floor(100 + Math.random() * 899)}`;
    const lotCode = `LOT-IND-${Math.floor(100 + Math.random() * 899)}`;
    addGRNRecord({
      projectId: activeProject.id,
      grnNumber,
      lotCode,
      poNumber: grnForm.poNumber,
      siteLocation: grnForm.siteLocation,
      supplierName: 'Approved Indian Supplier',
      material: grnForm.material,
      qtyReceived: Number(grnForm.qtyReceived) || 0,
      unit: grnForm.unit,
      shortageNote: grnForm.shortageNote || '0',
      testStandard: grnForm.testStandard,
      labResult: grnForm.sendToQA
        ? 'Sample logged — NABL Lab 7/28-day test certificate pending'
        : 'Visual & weighbridge check passed at site gate',
      status: grnForm.sendToQA ? 'Result - Awaiting 7/28d Lab' : 'Released to Stock',
      receivedDate: new Date().toISOString().slice(0, 10),
    });
    setShowNewGRN(false);
    showToast(
      grnForm.sendToQA
        ? `${grnNumber} (${lotCode}) placed in NABL QA Result queue.`
        : `${grnNumber} accepted directly into Site Store stock.`
    );
  };

  const handleSubmitWR = (e: React.FormEvent) => {
    e.preventDefault();
    const wrNumber = `WR-${activeProject.code.slice(4, 7).toUpperCase()}-2026-${Math.floor(100 + Math.random() * 899)}`;
    addWorkRequisition({
      projectId: activeProject.id,
      wrNumber,
      title: wrForm.title,
      scopeDesc: wrForm.scopeDesc,
      targetSite: wrForm.targetSite,
      estimatedBudgetINR: Number(wrForm.estimatedBudgetINR) || 0,
      requiredStart: wrForm.requiredStart,
      status: 'Approved for RFQ',
    });
    setShowNewWR(false);
    showToast(`Subcontract Work Requisition ${wrNumber} raised.`);
  };

  const handleDraftWOFromWR = (title: string, budget: number) => {
    setWoForm((prev) => ({
      ...prev,
      scope: title,
      contractValue: budget,
    }));
    setActiveTab('tab-work-order');
    setShowNewWO(true);
  };

  const handleSubmitWO = (e: React.FormEvent) => {
    e.preventDefault();
    const woNumber = `WO-IND-${activeProject.code.slice(4, 7).toUpperCase()}-${Math.floor(100 + Math.random() * 899)}`;
    addSubcontractWorkOrder({
      projectId: activeProject.id,
      woNumber,
      contractorName: woForm.contractorName,
      gstin: woForm.gstin,
      scope: woForm.scope,
      supplySplit: woForm.supplySplit,
      measurementStandard: woForm.measurementStandard,
      retentionPct: woForm.retentionPct,
      mobAdvancePct: woForm.mobAdvancePct,
      contractValue: Number(woForm.contractValue) || 0,
      certifiedToDate: 0,
      status: 'Active',
    });
    setShowNewWO(false);
    showToast(`Work Order ${woNumber} issued.`);
  };

  const handleSubmitJMS = (e: React.FormEvent) => {
    e.preventDefault();
    const jmsNumber = `JMS-${activeProject.code.slice(4, 7).toUpperCase()}-${Math.floor(100 + Math.random() * 899)}`;
    const amount = Math.round((Number(jmsForm.measuredQty) || 0) * (Number(jmsForm.rateINR) || 0));
    addJMSRecord({
      projectId: activeProject.id,
      jmsNumber,
      woNumber: jmsForm.woNumber,
      contractor: jmsForm.contractor,
      locationGrid: jmsForm.locationGrid,
      trade: jmsForm.trade,
      measuredQty: Number(jmsForm.measuredQty) || 0,
      unit: jmsForm.unit,
      amount,
      signedOffBy: jmsForm.signedOffBy,
      date: new Date().toISOString().slice(0, 10),
      status: 'Verified for Billing',
    });
    setShowNewJMS(false);
    showToast(`Joint Measurement Sheet ${jmsNumber} verified for RA Billing (${formatINR(amount)}).`);
  };

  const handleSubmitCOP = (e: React.FormEvent) => {
    e.preventDefault();
    const certNumber = `COP-2026-${activeProject.code.slice(4, 7).toUpperCase()}-${Math.floor(100 + Math.random() * 899)}`;
    saveCOPCertificate({
      projectId: activeProject.id,
      certNumber,
      woNumber: copForm.woNumber,
      contractorName: copForm.contractorName,
      raBillLabel: copForm.raBillLabel,
      certDate: new Date().toISOString().slice(0, 10),
      cumulativeWorkINR: Number(copForm.cumulativeWorkINR) || 0,
      previousCertifiedINR: Number(copForm.previousCertifiedINR) || 0,
      materialsOnSiteINR: Number(copForm.materialsOnSiteINR) || 0,
      retentionPct: Number(copForm.retentionPct) || 10,
      mobAdvancePct: Number(copForm.mobAdvancePct) || 10,
      backchargeINR: Number(copForm.backchargeINR) || 0,
      gstPct: Number(copForm.gstPct) || 18,
      tdsPct: Number(copForm.tdsPct) || 2,
      status: 'Commercial Director Approved',
    });
    setShowNewCOP(false);
    showToast(`Interim Payment Certificate ${certNumber} recalculated and certified.`);
  };

  const handleSubmitVendor = (e: React.FormEvent) => {
    e.preventDefault();
    addVendorRecord({
      projectId: activeProject.id,
      name: vendorForm.name,
      category: vendorForm.category,
      gstin: vendorForm.gstin.toUpperCase(),
      pan: vendorForm.pan.toUpperCase(),
      city: vendorForm.city,
      tradeLicense: vendorForm.tradeLicense,
      msmeUdyam: vendorForm.msmeUdyam,
      bankVerified: true,
      contactPerson: vendorForm.contactPerson,
      phone: vendorForm.phone,
      qualityScore: 92,
      onTimeDeliveryPct: 90,
      activePOValue: 0,
      status: 'Approved Tier-1',
    });
    setVendorForm({ ...vendorForm, name: '' });
    setShowNewVendor(false);
    showToast(`Registered ${vendorForm.name} in Indian GSTIN Vendor Master.`);
  };

  return (
    <div className="space-y-4">
      {/* TOP BAR */}
      <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-[#062B23] text-[#F5EFE6] flex items-center justify-center shrink-0">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-base sm:text-lg font-bold text-[#26352F] dark:text-[#F0ECE3]">
                Procurement, Stores &amp; Subcontracting Suite
              </h1>
              <span className="px-2 py-0.5 rounded bg-[#27865A]/15 text-[#27865A] text-[10px] font-mono font-semibold uppercase tracking-wider">
                IS 1200 · GST 18% · TDS 194C
              </span>
            </div>
            <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
              {activeProject.name} · Taloja MIDC Central Yard &amp; Subcontract Controls
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activeProject.id}
            onChange={(e) => setActiveProjectId(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-medium text-[#26352F] dark:text-[#F0ECE3] outline-none"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} — {p.shortName}
              </option>
            ))}
          </select>

          <button
            onClick={() => setShowFlowcharts(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-medium text-[#26352F] dark:text-[#F0ECE3] hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F]"
          >
            <GitFork className="w-3.5 h-3.5 text-[#B99A65]" />
            <span>Process Flowcharts</span>
          </button>

          <ImportButton
            entityOptions={[
              'procurement_mrs',
              'purchase_orders',
              'procurement_stock',
              'stock_transactions',
              'work_orders',
              'vendors',
            ]}
            label="Import Excel / CSV"
            moduleTitle="Procurement & Stores"
            rbacModuleKey="procurement"
            variant="compact"
          />

          <button
            onClick={handleExportProcurementSummary}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold hover:bg-[#0B382D]"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export Ledger Excel</span>
          </button>
        </div>
      </div>

      {/* TOAST BANNER */}
      {toastMsg && (
        <div
          className={`px-4 py-2.5 rounded-lg border text-xs font-medium flex items-center justify-between ${
            toastMsg.type === 'error'
              ? 'bg-[#DC5555]/10 border-[#DC5555]/40 text-[#DC5555]'
              : toastMsg.type === 'info'
              ? 'bg-[#B99A65]/10 border-[#B99A65]/40 text-[#B99A65] dark:text-[#D5BC9D]'
              : 'bg-[#27865A]/10 border-[#27865A]/40 text-[#27865A]'
          }`}
        >
          <span>{toastMsg.text}</span>
          <button onClick={() => setToastMsg(null)} className="ml-3 opacity-70 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* MAIN SPLIT LAYOUT: LEFT RAIL + WORKSPACE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT MODULE SIDEBAR */}
        <aside className="lg:col-span-3 bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-3 space-y-5">
          {navGroups.map((group) => (
            <div key={group.title} className="space-y-1">
              <div className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#B99A65] dark:text-[#9BB1A7]">
                {group.title}
              </div>
              {group.items.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-medium text-left transition-colors ${
                      isActive
                        ? 'bg-[#062B23] text-white'
                        : 'text-[#26352F] dark:text-[#F0ECE3] hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      {item.icon}
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge && (
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums shrink-0 ${
                          isActive
                            ? 'bg-white/15 text-white'
                            : 'bg-[#F8F5EF] dark:bg-[#133A2F] text-[#B99A65] dark:text-[#9BB1A7]'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </aside>

        {/* RIGHT CONTENT WORKSPACE */}
        <div className="lg:col-span-9 space-y-5 min-w-0">
          {/* ================= 1. MATERIAL REQUISITIONS (MR/MAR) ================= */}
          {activeTab === 'tab-material-req' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3]">
                    Material Requisitions (MR / MAR)
                  </h2>
                  <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                    Standardized 18-category Indian taxonomy demand logging, WBS cost codes &amp; Central Yard stock check
                  </p>
                </div>
                <button
                  onClick={() => setShowNewMR(true)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold hover:bg-[#0B382D]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Raise Material Requisition</span>
                </button>
              </div>

              <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
                <div className="p-3.5 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-[#718078] absolute left-2.5 top-2.5" />
                      <input
                        type="text"
                        value={mrSearch}
                        onChange={(e) => setMrSearch(e.target.value)}
                        placeholder="Search MR #, Item or WBS..."
                        className="pl-8 pr-3 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs w-56 outline-none"
                      />
                    </div>
                    <select
                      value={mrCatFilter}
                      onChange={(e) => setMrCatFilter(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs outline-none"
                    >
                      <option value="">All 18 Taxonomy Categories</option>
                      {mainCategories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                    <select
                      value={mrStatusFilter}
                      onChange={(e) => setMrStatusFilter(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs outline-none"
                    >
                      <option value="">All Statuses</option>
                      <option value="Approved">Approved PM</option>
                      <option value="Pending">Pending Approval</option>
                      <option value="PO Issued">PO Issued</option>
                      <option value="Fulfilled">Fulfilled / Transferred</option>
                    </select>
                  </div>
                  <span className="text-xs text-[#718078] dark:text-[#9BB1A7] font-mono tabular-nums">
                    Showing: <strong>{filteredMRs.length}</strong> Requisitions
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[10px] uppercase tracking-wider text-[#718078]">
                        <th className="py-2.5 px-3">Req ID &amp; Date</th>
                        <th className="py-2.5 px-3">Taxonomy Hierarchy</th>
                        <th className="py-2.5 px-3">Item Specification</th>
                        <th className="py-2.5 px-3">WBS / Target Site</th>
                        <th className="py-2.5 px-3 text-right">Req. Qty</th>
                        <th className="py-2.5 px-3 text-right">Taloja Yard Stock</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                      {filteredMRs.map((m) => {
                        const stockMatch = getYardBalanceForMaterial(m.materialName);
                        const hasStock = stockMatch.qty >= m.qty && stockMatch.stockId !== null;
                        return (
                          <tr key={m.id} className="hover:bg-[#F8F5EF]/35 dark:hover:bg-[#133A2F]/50">
                            <td className="py-3 px-3 font-mono font-semibold text-[#B99A65] whitespace-nowrap">
                              {m.mrNumber}
                              <div className="text-[10px] text-[#718078] font-normal">
                                {m.createdDate || m.requiredBy}
                              </div>
                            </td>
                            <td className="py-3 px-3">
                              <span className="inline-block px-1.5 py-0.5 rounded bg-[#062B23]/10 dark:bg-[#27865A]/15 text-[#062B23] dark:text-[#7CC4A7] text-[10px] font-semibold">
                                {m.mainCategory || 'Civil & Structural'}
                              </span>
                              <div className="text-[10px] text-[#718078] dark:text-[#9BB1A7] mt-0.5">
                                {m.subCategory || 'General Spec'}
                              </div>
                            </td>
                            <td className="py-3 px-3">
                              <div className="font-semibold text-[#26352F] dark:text-[#F0ECE3]">
                                {m.materialName}
                              </div>
                              <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                                {m.spec} · Req: {m.requestedBy}
                              </div>
                            </td>
                            <td className="py-3 px-3">
                              <div className="font-mono text-[#26352F] dark:text-[#F0ECE3]">
                                {m.wbsCode || 'WBS-CIV-001'}
                              </div>
                              <div className="text-[10px] text-[#718078]">
                                {m.targetSite || activeProject.shortName}
                              </div>
                            </td>
                            <td className="py-3 px-3 text-right font-mono font-bold tabular-nums whitespace-nowrap">
                              {m.qty.toLocaleString('en-IN')} {m.unit}
                            </td>
                            <td
                              className={`py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap ${
                                stockMatch.qty > 0 ? 'text-[#27865A] font-semibold' : 'text-[#B99A65]'
                              }`}
                            >
                              {stockMatch.qty > 0
                                ? `${stockMatch.qty.toLocaleString('en-IN')} ${stockMatch.unit}`
                                : `0 ${m.unit}`}
                            </td>
                            <td className="py-3 px-3">
                              <span
                                className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide ${
                                  m.status === 'PO Issued' || m.status === 'Fulfilled'
                                    ? 'bg-[#27865A]/15 text-[#27865A]'
                                    : m.status === 'Approved'
                                    ? 'bg-[#062B23]/10 dark:bg-[#27865A]/10 text-[#062B23] dark:text-[#F0ECE3]'
                                    : 'bg-[#B99A65]/15 text-[#B99A65]'
                                }`}
                              >
                                {m.status}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-center whitespace-nowrap">
                              {m.status === 'PO Issued' || m.status === 'Fulfilled' ? (
                                <span className="text-[11px] font-semibold text-[#27865A]">Processed</span>
                              ) : hasStock && stockMatch.stockId ? (
                                <button
                                  onClick={() => {
                                    setTransferForm({
                                      itemId: stockMatch.stockId || 'STK-REBAR',
                                      destSite: activeProject.id.includes('BANDRA') ? 'siteB' : 'siteA',
                                      qty: m.qty,
                                    });
                                    setShowStockTransfer(true);
                                  }}
                                  className="px-2.5 py-1 rounded bg-[#27865A] text-white text-[11px] font-semibold hover:bg-[#356C56]"
                                >
                                  Transfer Stock
                                </button>
                              ) : (
                                <button
                                  onClick={() => handleOpenPOFromMR(m.id, m.materialName, m.qty, m.unit)}
                                  className="px-2.5 py-1 rounded bg-[#062B23] text-white text-[11px] font-semibold hover:bg-[#0B382D]"
                                >
                                  Issue GST PO
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                      {filteredMRs.length === 0 && (
                        <tr>
                          <td colSpan={8} className="py-8 text-center text-xs text-[#718078]">
                            No material requisitions match your current filters.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ================= 2. STORES & YARD STOCK ================= */}
          {activeTab === 'tab-stock-ver' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3]">
                    Stores &amp; Central Yard Inventory Control
                  </h2>
                  <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                    Live stock matrix across Taloja MIDC Central Yard, Worli Crest Store &amp; Bandra Seafront Store
                  </p>
                </div>
                <button
                  onClick={() => setShowStockTransfer(true)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#27865A] text-white text-xs font-semibold hover:bg-[#356C56]"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  <span>Issue Inter-Site Transfer Note</span>
                </button>
              </div>

              {/* 3 Store Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#718078] dark:text-[#9BB1A7]">
                      Taloja MIDC Central Yard
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[#27865A]/15 text-[#27865A] text-[10px] font-semibold">
                      Primary Hub
                    </span>
                  </div>
                  <div className="font-mono text-base font-bold text-[#27865A] tabular-nums">
                    {yardStock.find((s) => s.id === 'STK-REBAR')?.centralYardQty ?? 0} MT Rebar ·{' '}
                    {(yardStock.find((s) => s.id === 'STK-BLOCKS')?.centralYardQty ?? 0).toLocaleString('en-IN')}{' '}
                    Blocks
                  </div>
                  <p className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                    Fabrication Yard for cut &amp; bend steel, AAC blocks, Mivan hardware
                  </p>
                </div>

                <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#718078] dark:text-[#9BB1A7]">
                      Worli Crest Store (Site 01)
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[#062B23]/10 dark:bg-[#27865A]/15 text-[#062B23] dark:text-[#7CC4A7] text-[10px] font-semibold">
                      Active Site
                    </span>
                  </div>
                  <div className="font-mono text-base font-bold text-[#26352F] dark:text-[#F0ECE3] tabular-nums">
                    {yardStock.find((s) => s.id === 'STK-REBAR')?.siteAQty ?? 0} MT Steel ·{' '}
                    {(yardStock.find((s) => s.id === 'STK-BLOCKS')?.siteAQty ?? 0).toLocaleString('en-IN')}{' '}
                    Blocks
                  </div>
                  <p className="text-[11px] text-[#B99A65]">
                    {(yardStock.find((s) => s.id === 'STK-BLOCKS')?.siteAQty ?? 0) < 3000
                      ? 'Alert: Below 3,000 AAC block buffer — transfer from Taloja'
                      : 'Operational buffer healthy'}
                  </p>
                </div>

                <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#718078] dark:text-[#9BB1A7]">
                      Bandra Seafront Store (Site 02)
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[#B99A65]/15 text-[#B99A65] text-[10px] font-semibold">
                      Active Site
                    </span>
                  </div>
                  <div className="font-mono text-base font-bold text-[#26352F] dark:text-[#F0ECE3] tabular-nums">
                    {yardStock.find((s) => s.id === 'STK-REBAR')?.siteBQty ?? 0} MT Steel ·{' '}
                    {(yardStock.find((s) => s.id === 'STK-BLOCKS')?.siteBQty ?? 0).toLocaleString('en-IN')}{' '}
                    Blocks
                  </div>
                  <p className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                    Optimal site staging buffer
                  </p>
                </div>
              </div>

              {/* Quantity Matrix Table */}
              <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold">
                    Live Stock Breakdown by Material &amp; Location
                  </h3>
                  <span className="text-[11px] text-[#718078] font-mono">Pan-India Stock Matrix</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[10px] uppercase tracking-wider text-[#718078]">
                        <th className="py-2.5 px-3">Item Code &amp; Specification</th>
                        <th className="py-2.5 px-3">Taxonomy Category</th>
                        <th className="py-2.5 px-3 text-right">Taloja Central Yard</th>
                        <th className="py-2.5 px-3 text-right">Worli Site Store</th>
                        <th className="py-2.5 px-3 text-right">Bandra Site Store</th>
                        <th className="py-2.5 px-3 text-right">Total Stock</th>
                        <th className="py-2.5 px-3 text-center">Buffer Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                      {yardStock.map((item) => {
                        const total = item.centralYardQty + item.siteAQty + item.siteBQty;
                        const lowBuffer = item.siteAQty < item.reorderThreshold || item.siteBQty < item.reorderThreshold;
                        return (
                          <tr key={item.id} className="hover:bg-[#F8F5EF]/35 dark:hover:bg-[#133A2F]/50">
                            <td className="py-3 px-3">
                              <div className="font-semibold text-[#26352F] dark:text-[#F0ECE3]">
                                {item.itemName}
                              </div>
                              <div className="text-[10px] font-mono text-[#718078]">
                                {item.itemCode} · {item.spec}
                              </div>
                            </td>
                            <td className="py-3 px-3 text-[#718078] dark:text-[#9BB1A7]">{item.category}</td>
                            <td className="py-3 px-3 text-right font-mono font-bold text-[#27865A] tabular-nums">
                              {item.centralYardQty.toLocaleString('en-IN')} {item.unit}
                            </td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums">
                              {item.siteAQty.toLocaleString('en-IN')} {item.unit}
                            </td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums">
                              {item.siteBQty.toLocaleString('en-IN')} {item.unit}
                            </td>
                            <td className="py-3 px-3 text-right font-mono font-bold tabular-nums">
                              {total.toLocaleString('en-IN')} {item.unit}
                            </td>
                            <td className="py-3 px-3 text-center">
                              <span
                                className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                                  lowBuffer
                                    ? 'bg-[#B99A65]/15 text-[#B99A65]'
                                    : 'bg-[#27865A]/15 text-[#27865A]'
                                }`}
                              >
                                {lowBuffer ? 'Reorder Site' : 'Optimal'}
                              </span>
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

          {/* ================= 3. GST PURCHASE ORDERS (PO) ================= */}
          {activeTab === 'tab-material-po' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3]">
                    Purchase Orders (PO) &amp; 18% GST Delivery Schedules
                  </h2>
                  <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                    Formal GSTIN supplier commitments (9% CGST + 9% SGST) with site delivery allocation tracking
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => {
                      setActiveTab('tab-ai-procurement');
                      setQuoteNormalizedRan(true);
                      showToast('Opened Landed-Cost Quote Comparison Engine (18% GST + Freight).', 'info');
                    }}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#B99A65]/40 text-xs font-semibold text-[#B99A65] dark:text-[#D5BC9D] hover:bg-[#B99A65]/10"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Compare Supplier Quotes</span>
                  </button>
                  <button
                    onClick={() => {
                      setPoTargetMRId(null);
                      setShowNewPO(true);
                    }}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold hover:bg-[#0B382D]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Draft GST Purchase Order</span>
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {projectPOs.map((po) => {
                  const gstAmt = (po.baseAmount * (po.cgstPct + po.sgstPct)) / 100;
                  const totalInclGST = po.baseAmount + gstAmt;
                  return (
                    <div
                      key={po.id}
                      className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-3">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="font-mono text-sm font-bold text-[#B99A65]">{po.poNumber}</span>
                          <span className="font-semibold text-xs text-[#26352F] dark:text-[#F0ECE3]">
                            {po.vendorName}
                          </span>
                          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#F8F5EF] dark:bg-[#133A2F] text-[#718078] dark:text-[#9BB1A7]">
                            GSTIN: {po.gstin}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-[#27865A]/15 text-[#27865A] text-[10px] font-semibold uppercase">
                            {po.status}
                          </span>
                        </div>
                        <div className="text-right font-mono text-xs tabular-nums">
                          <span className="text-[#718078] dark:text-[#9BB1A7]">
                            PO Value (Base {formatINR(po.baseAmount)} + {po.cgstPct + po.sgstPct}% GST):
                          </span>{' '}
                          <strong className="text-sm text-[#27865A]">{formatINR(totalInclGST)}</strong>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between text-xs text-[#718078] dark:text-[#9BB1A7]">
                        <span>Scope: {po.materialSummary}</span>
                        <span className="font-mono">
                          PO Date: {po.poDate || '2026-11-12'} · Delivery By: {po.deliveryDate}
                        </span>
                      </div>

                      {po.siteAllocations && po.siteAllocations.length > 0 && (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pt-1">
                          {po.siteAllocations.map((alloc, i) => {
                            const pct =
                              alloc.orderedQty > 0
                                ? Math.min(100, Math.round((alloc.deliveredQty / alloc.orderedQty) * 100))
                                : 0;
                            return (
                              <div
                                key={`${po.id}-alloc-${i}`}
                                className="p-2.5 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] flex items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <div className="font-semibold text-xs truncate">{alloc.siteName}</div>
                                  <div className="text-[10px] font-mono text-[#718078] dark:text-[#9BB1A7] tabular-nums">
                                    Ordered: {alloc.orderedQty} {alloc.unit} · Delivered: {alloc.deliveredQty}{' '}
                                    {alloc.unit}
                                  </div>
                                </div>
                                <span
                                  className={`font-mono text-xs font-bold shrink-0 tabular-nums ${
                                    alloc.orderedQty === 0
                                      ? 'text-[#718078]'
                                      : pct >= 100
                                      ? 'text-[#27865A]'
                                      : 'text-[#B99A65]'
                                  }`}
                                >
                                  {alloc.orderedQty === 0 ? 'Direct Site' : `${pct}% Recv`}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ================= 4. GRN & NABL QA INSPECTION ================= */}
          {activeTab === 'tab-grn' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3]">
                    Site Delivery GRN &amp; NABL QA Result Inspection
                  </h2>
                  <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                    Delivery logging under IS 456 / IS 1786 norms, NABL cube/tensile testing holds &amp; accepted stock entry
                  </p>
                </div>
                <button
                  onClick={() => setShowNewGRN(true)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#B99A65] text-white text-xs font-semibold hover:bg-[#6E5943]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Record Site Delivery (GRN)</span>
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Result Queue */}
                <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-2.5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#B99A65] flex items-center gap-1.5">
                      <FlaskConical className="w-4 h-4" />
                      <span>QA Result &amp; Hold</span>
                    </h3>
                    <span className="px-2 py-0.5 rounded bg-[#B99A65]/15 text-[#B99A65] font-mono text-[10px] font-bold">
                      {resultGRNs.length} Lots
                    </span>
                  </div>

                  {resultGRNs.length === 0 ? (
                    <div className="py-6 text-center text-xs text-[#718078]">
                      All site deliveries cleared NABL lab inspection.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {resultGRNs.map((g) => (
                        <div
                          key={g.id}
                          className="p-3 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs space-y-2"
                        >
                          <div className="flex justify-between font-mono text-[11px] font-semibold text-[#B99A65]">
                            <span>{g.lotCode || g.grnNumber}</span>
                            <span>{g.receivedDate}</span>
                          </div>
                          <div className="font-semibold text-[#26352F] dark:text-[#F0ECE3]">
                            {g.material} ({g.qtyReceived} {g.unit})
                          </div>
                          <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                            PO: {g.poNumber} · {g.testStandard}
                          </div>
                          <p className="text-[11px] italic text-[#B99A65] dark:text-[#D5BC9D]">
                            &ldquo;{g.labResult}&rdquo;
                          </p>
                          <div className="flex gap-2 pt-1">
                            <button
                              onClick={() => {
                                releaseGRNResult(
                                  g.id,
                                  `${g.labResult} · NABL Certificate Verified & Released to Stock`
                                );
                                showToast(`${g.grnNumber} released from QA Result into active stock.`);
                              }}
                              className="flex-1 py-1.5 rounded bg-[#27865A] text-white text-[11px] font-semibold hover:bg-[#356C56]"
                            >
                              Accept &amp; Stock
                            </button>
                            <button
                              onClick={() => {
                                rejectGRNResult(
                                  g.id,
                                  'Failed NABL compressive/tensile acceptance criteria — NCR Issued'
                                );
                                showToast(`${g.grnNumber} rejected. Material NCR issued to supplier.`, 'error');
                              }}
                              className="px-2.5 py-1.5 rounded border border-[#DC5555]/40 text-[#DC5555] text-[11px] font-semibold hover:bg-[#DC5555]/10"
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Accepted / Processed GRN Log */}
                <div className="lg:col-span-2 bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#E8DFD2] dark:border-[#1C3D34]">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#26352F] dark:text-[#F0ECE3]">
                      Goods Receipt Notes (GRN) Posting Log
                    </h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[10px] uppercase tracking-wider text-[#718078]">
                          <th className="py-2.5 px-3">GRN #</th>
                          <th className="py-2.5 px-3">PO Ref</th>
                          <th className="py-2.5 px-3">Item Delivered</th>
                          <th className="py-2.5 px-3 text-right">Accepted Qty</th>
                          <th className="py-2.5 px-3 text-right">Shortage / Note</th>
                          <th className="py-2.5 px-3">Posting Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                        {processedGRNs.map((g) => (
                          <tr key={g.id} className="hover:bg-[#F8F5EF]/35 dark:hover:bg-[#133A2F]/50">
                            <td className="py-2.5 px-3 font-mono font-semibold text-[#B99A65]">{g.grnNumber}</td>
                            <td className="py-2.5 px-3 font-mono text-[#718078]">{g.poNumber}</td>
                            <td className="py-2.5 px-3">
                              <div className="font-medium">{g.material}</div>
                              <div className="text-[10px] text-[#718078]">{g.labResult}</div>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-semibold text-[#27865A] tabular-nums">
                              {g.qtyReceived.toLocaleString('en-IN')} {g.unit}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono text-[11px] text-[#718078]">
                              {g.shortageNote || `0 ${g.unit}`}
                            </td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                                  g.status === 'Rejected'
                                    ? 'bg-[#DC5555]/15 text-[#DC5555]'
                                    : 'bg-[#27865A]/15 text-[#27865A]'
                                }`}
                              >
                                {g.status === 'Rejected' ? 'Rejected / NCR' : 'Stock Posted'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================= 5. MATERIAL RECONCILIATION ================= */}
          {activeTab === 'tab-material-recon' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3]">
                    Material Reconciliation &amp; Indian Wastage Analytics
                  </h2>
                  <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                    Theoretical BOQ vs GRN Receipts vs In-Situ Executed Qty against Standard IS Wastage Coefficients
                  </p>
                </div>
                <button
                  onClick={() => {
                    setReconAdjustmentStep((s) => (s + 1) % 3);
                    showToast('Material reconciliation metrics synchronized with latest GRN & JMS site logs.', 'info');
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold hover:bg-[#0B382D]"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Recalculate Wastage Metrics</span>
                </button>
              </div>

              <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-[#E8DFD2] dark:border-[#1C3D34] bg-[#F8F5EF]/50 dark:bg-[#133A2F] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    Standard Indian Wastage Norms:{' '}
                    <span className="font-mono font-bold text-[#27865A]">
                      RMC Concrete (1.5%) · Fe 550D Rebar (2.5%) · AAC Masonry (3.0%)
                    </span>
                  </div>
                  <span className="text-[#718078] dark:text-[#9BB1A7]">
                    Cumulative Audit · {activeProject.shortName}
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#F8F5EF]/40 dark:bg-[#133A2F]/70 border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[10px] uppercase tracking-wider text-[#718078]">
                        <th className="py-2.5 px-3">Material Category</th>
                        <th className="py-2.5 px-3 text-right">BOQ Estimated Qty</th>
                        <th className="py-2.5 px-3 text-right">Received via GRN</th>
                        <th className="py-2.5 px-3 text-right">In-Situ Executed</th>
                        <th className="py-2.5 px-3 text-right">Allowable Wastage</th>
                        <th className="py-2.5 px-3 text-right">Actual Wastage %</th>
                        <th className="py-2.5 px-3 text-center">Variance / Alert</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                      {INDIAN_WASTAGE_NORMS.map((row) => {
                        // Recalculate step slightly adjusts in-situ reconciled figures to simulate live JMS sync
                        const adjReceived =
                          row.id === 'STEEL' && reconAdjustmentStep > 0
                            ? row.receivedViaGRN - reconAdjustmentStep * 4
                            : row.receivedViaGRN;
                        const wasteQty = Math.max(0, adjReceived - row.inSituExecutedQty);
                        const actualPct =
                          row.inSituExecutedQty > 0 ? (wasteQty / row.inSituExecutedQty) * 100 : 0;
                        const allowableQty = (row.inSituExecutedQty * row.normLimitPct) / 100;
                        const isExcess = actualPct > row.normLimitPct;

                        return (
                          <tr key={row.id} className="hover:bg-[#F8F5EF]/35 dark:hover:bg-[#133A2F]/50">
                            <td className="py-3 px-3">
                              <div className="font-semibold text-[#26352F] dark:text-[#F0ECE3]">
                                {row.materialCategory}
                              </div>
                              <div className="text-[10px] text-[#718078]">{row.subNote}</div>
                            </td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums">
                              {row.boqEstimatedQty.toLocaleString('en-IN')} {row.unit}
                            </td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums">
                              {adjReceived.toLocaleString('en-IN')} {row.unit}
                            </td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums">
                              {row.inSituExecutedQty.toLocaleString('en-IN')} {row.unit}
                            </td>
                            <td className="py-3 px-3 text-right font-mono text-[#27865A] tabular-nums">
                              {allowableQty.toFixed(1)} {row.unit} ({row.normLimitPct.toFixed(1)}%)
                            </td>
                            <td
                              className={`py-3 px-3 text-right font-mono font-bold tabular-nums ${
                                isExcess ? 'text-[#DC5555]' : 'text-[#27865A]'
                              }`}
                            >
                              {actualPct.toFixed(2)}%
                            </td>
                            <td className="py-3 px-3 text-center">
                              <span
                                className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                                  isExcess
                                    ? 'bg-[#DC5555]/15 text-[#DC5555]'
                                    : 'bg-[#27865A]/15 text-[#27865A]'
                                }`}
                              >
                                {isExcess ? 'Excess Wastage Alert' : 'Within Wastage Norm'}
                              </span>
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

          {/* ================= 6. WORK REQUISITIONS (WR) ================= */}
          {activeTab === 'tab-work-req' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3]">
                    Subcontract Work Requisitions (WR)
                  </h2>
                  <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                    Trade package indenting for RCC/Mivan, Facade, Waterproofing &amp; MEP tendering
                  </p>
                </div>
                <button
                  onClick={() => setShowNewWR(true)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold hover:bg-[#0B382D]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Raise Work Requisition</span>
                </button>
              </div>

              <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[10px] uppercase tracking-wider text-[#718078]">
                        <th className="py-2.5 px-3">Req ID</th>
                        <th className="py-2.5 px-3">Trade Package Title</th>
                        <th className="py-2.5 px-3">Target Site</th>
                        <th className="py-2.5 px-3 text-right">Estimated Budget</th>
                        <th className="py-2.5 px-3">Required Start</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                      {projectWRs.map((w) => (
                        <tr key={w.id} className="hover:bg-[#F8F5EF]/35 dark:hover:bg-[#133A2F]/50">
                          <td className="py-3 px-3 font-mono font-semibold text-[#B99A65] whitespace-nowrap">
                            {w.wrNumber}
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-semibold text-[#26352F] dark:text-[#F0ECE3]">{w.title}</div>
                            <div className="text-[10px] text-[#718078]">{w.scopeDesc}</div>
                          </td>
                          <td className="py-3 px-3">{w.targetSite}</td>
                          <td className="py-3 px-3 text-right font-mono font-bold tabular-nums whitespace-nowrap">
                            {formatINR(w.estimatedBudgetINR)}
                          </td>
                          <td className="py-3 px-3 font-mono">{w.requiredStart}</td>
                          <td className="py-3 px-3">
                            <span className="inline-block px-2 py-0.5 rounded bg-[#27865A]/15 text-[#27865A] text-[10px] font-semibold uppercase">
                              {w.status}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-center">
                            <button
                              onClick={() => handleDraftWOFromWR(w.title, w.estimatedBudgetINR)}
                              className="px-2.5 py-1 rounded bg-[#062B23] text-white text-[11px] font-semibold hover:bg-[#0B382D]"
                            >
                              Draft Work Order
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ================= 7. WORK ORDERS ================= */}
          {activeTab === 'tab-work-order' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3]">
                    Subcontract Work Orders (WO)
                  </h2>
                  <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                    Material supply responsibility split, IS 1200 measurement standards, retention &amp; advance terms
                  </p>
                </div>
                <button
                  onClick={() => setShowNewWO(true)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold hover:bg-[#0B382D]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Issue New Work Order</span>
                </button>
              </div>

              <div className="space-y-3">
                {projectWOs.map((w) => {
                  const certPct = w.contractValue > 0 ? ((w.certifiedToDate / w.contractValue) * 100).toFixed(1) : '0.0';
                  return (
                    <div
                      key={w.id}
                      className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-3">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="font-mono text-sm font-bold text-[#B99A65]">{w.woNumber}</span>
                          <span className="font-semibold text-sm text-[#26352F] dark:text-[#F0ECE3]">
                            {w.contractorName}
                          </span>
                          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#F8F5EF] dark:bg-[#133A2F] text-[#718078]">
                            GSTIN: {w.gstin}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-[#27865A]/15 text-[#27865A] text-[10px] font-semibold uppercase">
                            {w.status} Works
                          </span>
                        </div>
                        <div className="font-mono text-xs tabular-nums">
                          Order Value:{' '}
                          <strong className="text-sm text-[#26352F] dark:text-[#F0ECE3]">
                            {formatINR(w.contractValue)}
                          </strong>
                        </div>
                      </div>

                      <div className="text-xs font-medium text-[#26352F] dark:text-[#F0ECE3]">{w.scope}</div>

                      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 bg-[#F8F5EF]/60 dark:bg-[#133A2F] p-3 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs">
                        <div>
                          <span className="block text-[10px] font-bold uppercase text-[#718078]">
                            Supply Responsibilities
                          </span>
                          <p className="mt-0.5 text-[11px] font-medium">
                            {w.supplySplit || 'Main Cont: Core Steel & RMC | Subcon: Labour & Tools'}
                          </p>
                        </div>
                        <div>
                          <span className="block text-[10px] font-bold uppercase text-[#718078]">
                            Measurement Standard
                          </span>
                          <p className="mt-0.5 text-[11px] font-medium">
                            {w.measurementStandard || 'IS 1200 / Standard GCC Specs'}
                          </p>
                        </div>
                        <div>
                          <span className="block text-[10px] font-bold uppercase text-[#718078]">
                            Retention &amp; Advance
                          </span>
                          <p className="mt-0.5 text-[11px] font-medium">
                            {w.retentionPct ?? 10}% Retention | {w.mobAdvancePct ?? 10}% Mob Adv Recovery
                          </p>
                        </div>
                        <div>
                          <span className="block text-[10px] font-bold uppercase text-[#718078]">
                            Certified to Date (COP)
                          </span>
                          <p className="mt-0.5 font-mono font-bold text-[#27865A] tabular-nums">
                            {formatINR(w.certifiedToDate)} ({certPct}%)
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ================= 8. JOINT MEASUREMENT SHEET (JMS) ================= */}
          {activeTab === 'tab-measurement' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3]">
                    Joint Site Measurement Sheets (JMS)
                  </h2>
                  <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                    Verifiable IS 1200 quantity logs signed off jointly by Site Engineer, Subcontractor &amp; Consultant QS
                  </p>
                </div>
                <button
                  onClick={() => setShowNewJMS(true)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold hover:bg-[#0B382D]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Log Joint Site Measurement</span>
                </button>
              </div>

              <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[10px] uppercase tracking-wider text-[#718078]">
                        <th className="py-2.5 px-3">JMS Ref #</th>
                        <th className="py-2.5 px-3">Subcontractor</th>
                        <th className="py-2.5 px-3">Location &amp; Grid Lines</th>
                        <th className="py-2.5 px-3">Work Executed</th>
                        <th className="py-2.5 px-3 text-right">Verified Qty</th>
                        <th className="py-2.5 px-3 text-right">Amount (₹)</th>
                        <th className="py-2.5 px-3">Consultant QS Approval</th>
                        <th className="py-2.5 px-3 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                      {projectJMS.map((j) => (
                        <tr key={j.id} className="hover:bg-[#F8F5EF]/35 dark:hover:bg-[#133A2F]/50">
                          <td className="py-3 px-3 font-mono font-semibold text-[#B99A65] whitespace-nowrap">
                            {j.jmsNumber}
                            <div className="text-[10px] text-[#718078]">{j.woNumber}</div>
                          </td>
                          <td className="py-3 px-3 font-medium">{j.contractor}</td>
                          <td className="py-3 px-3 text-[#718078] dark:text-[#9BB1A7]">
                            {j.locationGrid || 'Typical Superstructure Grid'}
                          </td>
                          <td className="py-3 px-3">{j.trade}</td>
                          <td className="py-3 px-3 text-right font-mono font-bold tabular-nums">
                            {j.measuredQty.toLocaleString('en-IN')} {j.unit}
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-bold tabular-nums">
                            {formatINR(j.amount)}
                          </td>
                          <td className="py-3 px-3 text-[#718078] dark:text-[#9BB1A7]">{j.signedOffBy}</td>
                          <td className="py-3 px-3 text-center">
                            <span
                              className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                                j.status === 'Verified for Billing'
                                  ? 'bg-[#27865A]/15 text-[#27865A]'
                                  : 'bg-[#B99A65]/15 text-[#B99A65]'
                              }`}
                            >
                              {j.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ================= 9. RA BILLS & COP CERTIFICATES ================= */}
          {activeTab === 'tab-cop-billing' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3]">
                    Subcontractor RA Bills &amp; Payment Certificates (COP / IPC)
                  </h2>
                  <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                    Cumulative certified works, 10% retention, advance recovery, materials on site, 18% GST &amp; 2% TDS u/s 194C
                  </p>
                </div>
                <button
                  onClick={() => setShowNewCOP(true)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold hover:bg-[#0B382D]"
                >
                  <Calculator className="w-3.5 h-3.5" />
                  <span>Generate New RA / COP Certificate</span>
                </button>
              </div>

              {projectCOPs.length > 1 && (
                <div className="flex flex-wrap gap-2">
                  {projectCOPs.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => setSelectedCopId(c.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-mono border ${
                        activeCOP?.id === c.id
                          ? 'bg-[#062B23] text-white border-[#062B23]'
                          : 'bg-white dark:bg-[#0D2620] border-[#E8DFD2] dark:border-[#1C3D34]'
                      }`}
                    >
                      {c.certNumber} · {c.raBillLabel}
                    </button>
                  ))}
                </div>
              )}

              {activeCOP && activeCOPCalc ? (
                <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-3.5">
                    <div>
                      <span className="font-mono text-xs font-bold text-[#B99A65]">
                        SUBCONTRACT PAYMENT CERTIFICATE #{activeCOP.certNumber} · {activeCOP.woNumber}
                      </span>
                      <h3 className="font-display text-base font-bold mt-0.5">
                        {activeCOP.contractorName} — {activeCOP.raBillLabel}
                      </h3>
                    </div>
                    <span className="px-2.5 py-1 rounded bg-[#27865A]/15 text-[#27865A] text-[11px] font-semibold uppercase">
                      {activeCOP.status}
                    </span>
                  </div>

                  {/* 4-Column Formula Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs font-mono">
                    <div className="p-3 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] space-y-1">
                      <span className="text-[10px] uppercase text-[#718078]">A. Cumulative Certified</span>
                      <div className="text-sm font-bold tabular-nums">
                        {formatINR(activeCOP.cumulativeWorkINR)}
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] space-y-1">
                      <span className="text-[10px] uppercase text-[#718078]">B. Previous Certified</span>
                      <div className="text-sm font-bold text-[#718078] dark:text-[#9BB1A7] tabular-nums">
                        {formatINR(activeCOP.previousCertifiedINR)}
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-[#B99A65]/10 border border-[#B99A65]/30 space-y-1">
                      <span className="text-[10px] uppercase text-[#B99A65]">C. Gross Current Work (A - B)</span>
                      <div className="text-sm font-bold text-[#B99A65] tabular-nums">
                        {formatINR(activeCOPCalc.grossCurrentWork)}
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-[#27865A]/10 border border-[#27865A]/30 space-y-1">
                      <span className="text-[10px] uppercase text-[#27865A]">D. Materials On Site (75%)</span>
                      <div className="text-sm font-bold text-[#27865A] tabular-nums">
                        {formatINR(activeCOP.materialsOnSiteINR)}
                      </div>
                    </div>
                  </div>

                  {/* Contractual Deductions, GST & TDS */}
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#718078]">
                      Contractual Deductions, 18% GST &amp; TDS u/s 194C Summary
                    </h4>
                    <div className="bg-[#F8F5EF]/50 dark:bg-[#133A2F] rounded-xl border border-[#E8DFD2] dark:border-[#1C3D34] p-4 text-xs space-y-2.5">
                      <div className="flex justify-between">
                        <span>1. Retention Money Holdback ({activeCOP.retentionPct}% of Gross Current Work)</span>
                        <span className="font-mono text-[#DC5555] tabular-nums">
                          - {formatINR(activeCOPCalc.retentionHold)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>2. Mobilisation Advance Recovery ({activeCOP.mobAdvancePct}%)</span>
                        <span className="font-mono text-[#DC5555] tabular-nums">
                          - {formatINR(activeCOPCalc.mobAdvanceRec)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>3. Backcharge Material / Site Power Recovery</span>
                        <span className="font-mono text-[#DC5555] tabular-nums">
                          - {formatINR(activeCOP.backchargeINR)}
                        </span>
                      </div>
                      <div className="border-t border-[#E8DFD2] dark:border-[#1C3D34] pt-2 flex justify-between font-bold">
                        <span>NET CERTIFIED VALUE BEFORE TAX (PRE-GST)</span>
                        <span className="font-mono tabular-nums">{formatINR(activeCOPCalc.netPreTax)}</span>
                      </div>
                      <div className="flex justify-between text-[#27865A] font-semibold">
                        <span>
                          4. Add: {activeCOP.gstPct}% GST ({activeCOP.gstPct / 2}% CGST + {activeCOP.gstPct / 2}% SGST)
                        </span>
                        <span className="font-mono tabular-nums">+ {formatINR(activeCOPCalc.totalGstAmount)}</span>
                      </div>
                      <div className="flex justify-between text-[#DC5555] font-semibold">
                        <span>5. Less: {activeCOP.tdsPct}% Income Tax TDS u/s 194C (on Pre-Tax Certified Value)</span>
                        <span className="font-mono tabular-nums">- {formatINR(activeCOPCalc.tdsSec194C)}</span>
                      </div>
                      <div className="border-t-2 border-[#062B23]/25 dark:border-[#27865A]/30 pt-2.5 flex justify-between font-bold text-sm">
                        <span>FINAL NET APPROVED PAYMENT TO SUBCONTRACTOR</span>
                        <span className="font-mono text-base text-[#27865A] tabular-nums">
                          {formatINR(activeCOPCalc.finalNetPayable)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-8 text-center text-xs text-[#718078]">
                  No COP certificates logged for {activeProject.shortName} yet. Click &ldquo;Generate New RA / COP Certificate&rdquo;.
                </div>
              )}
            </div>
          )}

          {/* ================= 10. INDIAN VENDOR MASTER (GSTIN) ================= */}
          {activeTab === 'tab-vendor-master' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3]">
                    Indian Vendor &amp; Contractor Master Registry (GSTIN / PAN)
                  </h2>
                  <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                    Central vendor master with 15-digit GSTIN, PAN, MSME Udyam registration &amp; IFSC bank checks
                  </p>
                </div>
                <button
                  onClick={() => setShowNewVendor(true)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold hover:bg-[#0B382D]"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Register New Indian Vendor</span>
                </button>
              </div>

              <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[10px] uppercase tracking-wider text-[#718078]">
                        <th className="py-2.5 px-3">Vendor / Subcontractor Name</th>
                        <th className="py-2.5 px-3">Trade Category</th>
                        <th className="py-2.5 px-3">15-Digit GSTIN &amp; PAN</th>
                        <th className="py-2.5 px-3">Trade License / Udyam</th>
                        <th className="py-2.5 px-3">Bank Verification</th>
                        <th className="py-2.5 px-3 text-right">QA / OTD</th>
                        <th className="py-2.5 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                      {vendors.map((v) => (
                        <tr key={v.id} className="hover:bg-[#F8F5EF]/35 dark:hover:bg-[#133A2F]/50">
                          <td className="py-3 px-3">
                            <div className="font-semibold text-[#26352F] dark:text-[#F0ECE3]">{v.name}</div>
                            <div className="text-[10px] text-[#718078]">
                              {v.contactPerson ? `${v.contactPerson} (${v.phone || v.city})` : v.city}
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <span className="inline-block px-2 py-0.5 rounded bg-[#F8F5EF] dark:bg-[#133A2F] text-[11px] font-medium">
                              {v.category}
                            </span>
                          </td>
                          <td className="py-3 px-3 font-mono">
                            <div className="font-semibold">{v.gstin}</div>
                            <div className="text-[10px] text-[#718078]">PAN: {v.pan}</div>
                          </td>
                          <td className="py-3 px-3 font-mono text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                            <div>{v.tradeLicense || 'PWD-REG-2026'}</div>
                            <div className="text-[10px]">{v.msmeUdyam || 'Verified'}</div>
                          </td>
                          <td className="py-3 px-3">
                            <span className="inline-flex items-center gap-1 text-[#27865A] font-semibold text-[11px]">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{v.bankVerified !== false ? 'IFSC / Cheque Verified' : 'Pending'}</span>
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums">
                            {v.qualityScore}% / {v.onTimeDeliveryPct}%
                          </td>
                          <td className="py-3 px-3">
                            <span className="inline-block px-2 py-0.5 rounded bg-[#27865A]/15 text-[#27865A] text-[10px] font-semibold uppercase">
                              {v.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ================= 11. RATE ANALYSIS & QUOTE NORMALIZER ================= */}
          {activeTab === 'tab-ai-procurement' && (
            <div className="space-y-4">
              <div>
                <h2 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3]">
                  Landed-Cost Quote Normalizer &amp; DSR Rate Analysis
                </h2>
                <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                  Deterministic supplier quote normalization (ex-works + transit/pump + NABL testing + 18% GST) &amp; Indian unit rate derivation
                </p>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                {/* Supplier Quote Normalizer */}
                <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-bold flex items-center gap-2">
                      <FileSpreadsheet className="w-4 h-4 text-[#B99A65]" />
                      <span>Supplier Quote Landed-Cost Normalizer</span>
                    </h3>
                    <select
                      value={quotePkg}
                      onChange={(e) => setQuotePkg(e.target.value as 'RMC' | 'REBAR' | 'AAC')}
                      className="px-2.5 py-1 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-medium outline-none"
                    >
                      <option value="RMC">M50 SRC Ready Mix Concrete (/m³)</option>
                      <option value="REBAR">Fe 550D CRS TMT Rebar (/MT)</option>
                      <option value="AAC">200mm AAC Masonry Blocks (/Pc)</option>
                    </select>
                  </div>

                  <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                    Normalizes supplier quotes on equal landed terms including transit freight, pump/unloading, NABL cube/tensile testing, and 18% GST.
                  </p>

                  <button
                    onClick={() => {
                      setQuoteNormalizedRan(true);
                      showToast(`Normalized 3 Indian supplier quotes for ${quotePkg} on 18% GST landed basis.`);
                    }}
                    className="w-full py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold hover:bg-[#0B382D]"
                  >
                    Normalize &amp; Rank L1 Compliant Quote
                  </button>

                  {quoteNormalizedRan && (
                    <div className="overflow-x-auto border border-[#E8DFD2] dark:border-[#1C3D34] rounded-lg">
                      <table className="w-full text-left border-collapse text-[11px]">
                        <thead>
                          <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[10px] uppercase text-[#718078]">
                            <th className="py-2 px-2.5">Vendor</th>
                            <th className="py-2 px-2.5 text-right">Ex-Works</th>
                            <th className="py-2 px-2.5 text-right">Freight+Lab</th>
                            <th className="py-2 px-2.5 text-right">Credit</th>
                            <th className="py-2 px-2.5 text-right">Landed (18% GST)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                          {normalizedQuotes.map((q) => (
                            <tr
                              key={q.vendorName}
                              className={q.isRecommendedL1 ? 'bg-[#27865A]/10' : ''}
                            >
                              <td className="py-2 px-2.5">
                                <div className="font-semibold flex items-center gap-1.5">
                                  <span>{q.vendorName}</span>
                                  {q.isRecommendedL1 && (
                                    <span className="px-1.5 py-0.5 rounded bg-[#27865A] text-white text-[9px] font-bold">
                                      L1
                                    </span>
                                  )}
                                </div>
                                <div className="font-mono text-[9px] text-[#718078]">{q.gstin}</div>
                              </td>
                              <td className="py-2 px-2.5 text-right font-mono tabular-nums">
                                {formatINR(q.exWorksRateINR)}
                              </td>
                              <td className="py-2 px-2.5 text-right font-mono tabular-nums">
                                {formatINR(q.freightAndPumpINR + q.nablTestingFeeINR)}
                              </td>
                              <td className="py-2 px-2.5 text-right font-mono tabular-nums">
                                {q.creditDays}d
                              </td>
                              <td className="py-2 px-2.5 text-right font-mono font-bold text-[#27865A] tabular-nums">
                                {formatINR(q.landedUnitCostInclGST)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* DSR Rate Analysis Calculator */}
                <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-4">
                  <h3 className="font-display text-sm font-bold flex items-center gap-2">
                    <Calculator className="w-4 h-4 text-[#27865A]" />
                    <span>DSR Rate Analysis Calculator</span>
                  </h3>
                  <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                    Derive unit rates based on current Indian material prices, gang productivity norms &amp; overhead/profit coefficients.
                  </p>

                  <div className="space-y-2.5">
                    <input
                      type="text"
                      value={rateQuery}
                      onChange={(e) => setRateQuery(e.target.value)}
                      placeholder="Enter item (e.g., AAC blockwork, M50 RMC, Fe 550D rebar, Mivan, APP waterproofing)..."
                      className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs outline-none"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        'Blockwork 200mm AAC',
                        'M50 RMC Pump Pour',
                        'Fe 550D Rebar Cut & Bend',
                        'Mivan Formwork Cycle',
                        '4mm APP Waterproofing',
                      ].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => {
                            setRateQuery(preset);
                            setRateOutputVisible(true);
                          }}
                          className="px-2 py-1 rounded bg-[#F8F5EF] dark:bg-[#133A2F] hover:bg-[#E8DFD2] dark:hover:bg-[#1C3D34] text-[10px] font-medium"
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                    <button
                      onClick={() => setRateOutputVisible(true)}
                      className="w-full py-2 rounded-lg bg-[#27865A] text-white text-xs font-semibold hover:bg-[#356C56]"
                    >
                      Derive Indian DSR Unit Rate
                    </button>
                  </div>

                  {rateOutputVisible && (
                    <div className="p-3.5 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] text-[#B99A65] font-semibold">
                          {derivedRate.dsrRef}
                        </span>
                        <span className="font-mono text-sm font-bold text-[#27865A] tabular-nums">
                          {formatINR(derivedRate.unitRateINR)} / {derivedRate.unit}
                        </span>
                      </div>
                      <div className="font-semibold text-[#26352F] dark:text-[#F0ECE3]">
                        {derivedRate.title}
                      </div>
                      <div className="grid grid-cols-3 gap-2 font-mono text-[11px] pt-1">
                        <div>Material: {formatINR(derivedRate.materialCost)}</div>
                        <div>Labour: {formatINR(derivedRate.labourCost)}</div>
                        <div>OH&amp;P ({derivedRate.overheadProfitPct}%): Incl.</div>
                      </div>
                      <p className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                        {derivedRate.breakdownNote}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ================= 12. EXECUTIVE PROCUREMENT DASHBOARD ================= */}
          {activeTab === 'tab-mgt-dashboard' && (
            <div className="space-y-4">
              <div>
                <h2 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3]">
                  Executive Procurement Control Dashboard — {activeProject.shortName}
                </h2>
                <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                  Real-time INR commitments across GST POs &amp; Work Orders, pending requisitions, QA holds &amp; retention funds
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4 space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#718078]">
                    Pending Requisitions
                  </span>
                  <div className="font-mono text-2xl font-bold text-[#B99A65] tabular-nums">
                    {pendingMRCount} MRs
                  </div>
                  <span className="text-[11px] text-[#718078]">Awaiting PO / Yard Issue</span>
                </div>

                <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4 space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#718078]">
                    Active INR Commitments
                  </span>
                  <div className="font-mono text-2xl font-bold text-[#27865A] tabular-nums">
                    {formatCrores(totalCommitments)}
                  </div>
                  <span className="text-[11px] text-[#718078]">
                    {projectPOs.length} GST POs + {projectWOs.length} Work Orders
                  </span>
                </div>

                <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4 space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#718078]">
                    QA Lab Result Holds
                  </span>
                  <div className="font-mono text-2xl font-bold text-[#DC5555] tabular-nums">
                    {resultGRNs.length} Lots
                  </div>
                  <span className="text-[11px] text-[#718078]">IS 516 / IS 1608 NABL Testing</span>
                </div>

                <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4 space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#718078]">
                    Retention Funds Held
                  </span>
                  <div className="font-mono text-2xl font-bold text-[#26352F] dark:text-[#F0ECE3] tabular-nums">
                    {formatINR(totalRetentionHeld)}
                  </div>
                  <span className="text-[11px] text-[#718078]">10% DLP Contractor Holdback</span>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4 space-y-3">
                  <h3 className="font-display text-sm font-bold">High-Value GST PO Commitments</h3>
                  <div className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34] text-xs">
                    {projectPOs.map((po) => (
                      <div key={po.id} className="py-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold truncate">{po.vendorName}</div>
                          <div className="text-[10px] font-mono text-[#718078]">
                            {po.poNumber} · {po.materialSummary}
                          </div>
                        </div>
                        <span className="font-mono font-bold text-[#27865A] shrink-0 tabular-nums">
                          {formatINR(po.baseAmount * 1.18)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4 space-y-3">
                  <h3 className="font-display text-sm font-bold flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-[#B99A65]" />
                    <span>Compliance &amp; Buffer Watchlist</span>
                  </h3>
                  <div className="space-y-2 text-xs">
                    {resultGRNs.map((g) => (
                      <div
                        key={g.id}
                        className="p-2.5 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="font-semibold">{g.material}</div>
                          <div className="text-[10px] text-[#718078]">
                            {g.grnNumber} · {g.testStandard}
                          </div>
                        </div>
                        <button
                          onClick={() => setActiveTab('tab-grn')}
                          className="px-2 py-1 rounded bg-[#062B23] text-white text-[10px] font-semibold"
                        >
                          Inspect QA
                        </button>
                      </div>
                    ))}
                    {yardStock
                      .filter((s) => s.siteAQty < s.reorderThreshold)
                      .map((s) => (
                        <div
                          key={s.id}
                          className="p-2.5 rounded-lg bg-[#B99A65]/10 flex items-center justify-between gap-2"
                        >
                          <div>
                            <div className="font-semibold text-[#B99A65]">
                              Low Site Buffer: {s.itemName}
                            </div>
                            <div className="text-[10px] text-[#718078]">
                              Worli Store: {s.siteAQty} {s.unit} (Threshold: {s.reorderThreshold} {s.unit})
                            </div>
                          </div>
                          <button
                            onClick={() => setActiveTab('tab-stock-ver')}
                            className="px-2 py-1 rounded bg-[#27865A] text-white text-[10px] font-semibold"
                          >
                            Transfer
                          </button>
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ================= MODALS SECTION ================= */}

      {/* 1. NEW MATERIAL REQUISITION MODAL (3-TIER TAXONOMY) */}
      {showNewMR && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitNewMR}
            className="w-full max-w-2xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-4 max-h-[90vh] overflow-y-auto text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-3">
              <h4 className="font-display font-bold text-sm">
                New Material Requisition (3-Tier Indian Taxonomy)
              </h4>
              <button type="button" onClick={() => setShowNewMR(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
              <div>
                <label className="block text-[11px] font-semibold mb-1">1. Main Material Category</label>
                <select
                  value={mrForm.mainCategory}
                  onChange={(e) =>
                    setMrForm({
                      ...mrForm,
                      mainCategory: e.target.value,
                      subCategory: '',
                      selectedSpec: '',
                    })
                  }
                  className="w-full px-2.5 py-2 rounded-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] outline-none"
                >
                  <option value="">Select Main Category (18 Trades)...</option>
                  {mainCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">2. Sub-Category</label>
                <select
                  disabled={!mrForm.mainCategory}
                  value={mrForm.subCategory}
                  onChange={(e) =>
                    setMrForm({
                      ...mrForm,
                      subCategory: e.target.value,
                      selectedSpec: '',
                    })
                  }
                  className="w-full px-2.5 py-2 rounded-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] outline-none disabled:opacity-50"
                >
                  <option value="">Select Sub-Category...</option>
                  {subCategories.map((sc) => (
                    <option key={sc} value={sc}>
                      {sc}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold mb-1">
                3. Material Specification / IS Grade
              </label>
              <select
                disabled={!mrForm.subCategory}
                value={mrForm.selectedSpec}
                onChange={(e) => setMrForm({ ...mrForm, selectedSpec: e.target.value })}
                className="w-full px-2.5 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] outline-none disabled:opacity-50"
              >
                <option value="">Select Standardized IS Spec...</option>
                {specOptions.map((sp) => (
                  <option key={sp} value={sp}>
                    {sp}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Or enter custom material specification if not listed..."
                value={mrForm.customSpec}
                onChange={(e) => setMrForm({ ...mrForm, customSpec: e.target.value })}
                className="w-full mt-2 px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold mb-1">WBS Cost Code</label>
                <input
                  required
                  value={mrForm.wbsCode}
                  onChange={(e) => setMrForm({ ...mrForm, wbsCode: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] font-mono outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Target Indian Site / Hub</label>
                <select
                  value={mrForm.targetSite}
                  onChange={(e) => setMrForm({ ...mrForm, targetSite: e.target.value })}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] outline-none"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.shortName}>
                      {p.shortName} ({p.city})
                    </option>
                  ))}
                  <option value="Taloja MIDC Central Yard">Taloja MIDC Central Yard</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold mb-1">Required Qty</label>
                <input
                  type="number"
                  required
                  value={mrForm.qty}
                  onChange={(e) => setMrForm({ ...mrForm, qty: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] font-mono outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Unit</label>
                <input
                  required
                  value={mrForm.unit}
                  onChange={(e) => setMrForm({ ...mrForm, unit: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Required By</label>
                <input
                  type="date"
                  required
                  value={mrForm.requiredBy}
                  onChange={(e) => setMrForm({ ...mrForm, requiredBy: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] font-mono outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewMR(false)}
                className="px-3.5 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#062B23] text-white font-semibold"
              >
                Save &amp; Submit Requisition
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 2. INTER-SITE STOCK TRANSFER MODAL */}
      {showStockTransfer && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitTransfer}
            className="w-full max-w-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-3">
              <h4 className="font-display font-bold text-sm flex items-center gap-2">
                <ArrowLeftRight className="w-4 h-4 text-[#27865A]" />
                <span>Issue Inter-Site Material Transfer Note</span>
              </h4>
              <button type="button" onClick={() => setShowStockTransfer(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-semibold mb-1">Material to Transfer</label>
              <select
                value={transferForm.itemId}
                onChange={(e) => setTransferForm({ ...transferForm, itemId: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] outline-none"
              >
                {yardStock.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.itemName} (Taloja Avail: {s.centralYardQty.toLocaleString('en-IN')} {s.unit})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold mb-1">Source Hub</label>
                <input
                  readOnly
                  value="Taloja MIDC Central Yard"
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F]/60 text-[#718078] outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Destination Site Store</label>
                <select
                  value={transferForm.destSite}
                  onChange={(e) =>
                    setTransferForm({ ...transferForm, destSite: e.target.value as 'siteA' | 'siteB' })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] outline-none"
                >
                  <option value="siteA">Worli Crest Site Store (Site 01)</option>
                  <option value="siteB">Bandra Seafront Site Store (Site 02)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold mb-1">Transfer Quantity</label>
              <input
                type="number"
                required
                min={1}
                value={transferForm.qty}
                onChange={(e) => setTransferForm({ ...transferForm, qty: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] font-mono outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowStockTransfer(false)}
                className="px-3.5 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#27865A] text-white font-semibold"
              >
                Execute Transfer &amp; Post
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 3. DRAFT GST PURCHASE ORDER MODAL */}
      {showNewPO && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitPO}
            className="w-full max-w-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-3">
              <h4 className="font-display font-bold text-sm">
                Draft GST Purchase Order (9% CGST + 9% SGST)
              </h4>
              <button
                type="button"
                onClick={() => {
                  setShowNewPO(false);
                  setPoTargetMRId(null);
                }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-semibold mb-1">Approved Indian Supplier</label>
              <select
                value={poForm.vendorName}
                onChange={(e) => {
                  const found = vendors.find((v) => v.name === e.target.value);
                  setPoForm({
                    ...poForm,
                    vendorName: e.target.value,
                    gstin: found?.gstin || poForm.gstin,
                  });
                }}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] outline-none"
              >
                {vendors.map((v) => (
                  <option key={v.id} value={v.name}>
                    {v.name} (GSTIN: {v.gstin})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold mb-1">15-Digit Supplier GSTIN</label>
              <input
                required
                value={poForm.gstin}
                onChange={(e) => setPoForm({ ...poForm, gstin: e.target.value.toUpperCase() })}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] font-mono outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold mb-1">Line Item Description</label>
              <input
                required
                value={poForm.itemDesc}
                onChange={(e) => setPoForm({ ...poForm, itemDesc: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] outline-none"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold mb-1">Quantity</label>
                <input
                  type="number"
                  required
                  value={poForm.qty}
                  onChange={(e) => setPoForm({ ...poForm, qty: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] font-mono outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Unit</label>
                <input
                  required
                  value={poForm.unit}
                  onChange={(e) => setPoForm({ ...poForm, unit: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Unit Rate (₹ excl. GST)</label>
                <input
                  type="number"
                  required
                  value={poForm.unitRate}
                  onChange={(e) => setPoForm({ ...poForm, unitRate: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] font-mono outline-none"
                />
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono flex items-center justify-between">
              <span className="text-[#718078]">Calculated PO Total (incl. 18% GST):</span>
              <strong className="text-sm text-[#27865A] tabular-nums">
                {formatINR((poForm.qty || 0) * (poForm.unitRate || 0) * 1.18)}
              </strong>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowNewPO(false);
                  setPoTargetMRId(null);
                }}
                className="px-3.5 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#062B23] text-white font-semibold"
              >
                Issue GST Purchase Order
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 4. RECORD SITE DELIVERY (GRN) MODAL */}
      {showNewGRN && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitNewGRN}
            className="w-full max-w-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-3">
              <h4 className="font-display font-bold text-sm">Record Site Delivery (GRN)</h4>
              <button type="button" onClick={() => setShowNewGRN(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold mb-1">PO Reference #</label>
                <input
                  required
                  value={grnForm.poNumber}
                  onChange={(e) => setGrnForm({ ...grnForm, poNumber: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] font-mono outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Delivery Store</label>
                <select
                  value={grnForm.siteLocation}
                  onChange={(e) => setGrnForm({ ...grnForm, siteLocation: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] outline-none"
                >
                  <option value="Worli Crest Site Store">Worli Crest Site Store</option>
                  <option value="Bandra Seafront Store">Bandra Seafront Store</option>
                  <option value="Taloja MIDC Central Yard">Taloja MIDC Central Yard</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold mb-1">Material Delivered</label>
              <input
                required
                value={grnForm.material}
                onChange={(e) => setGrnForm({ ...grnForm, material: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] outline-none"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold mb-1">Qty Received</label>
                <input
                  type="number"
                  required
                  value={grnForm.qtyReceived}
                  onChange={(e) => setGrnForm({ ...grnForm, qtyReceived: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] font-mono outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Unit</label>
                <input
                  required
                  value={grnForm.unit}
                  onChange={(e) => setGrnForm({ ...grnForm, unit: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">NABL QA Routing</label>
                <select
                  value={grnForm.sendToQA ? 'YES' : 'NO'}
                  onChange={(e) => setGrnForm({ ...grnForm, sendToQA: e.target.value === 'YES' })}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] outline-none"
                >
                  <option value="YES">Send to QA Result</option>
                  <option value="NO">Direct Stock Accept</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewGRN(false)}
                className="px-3.5 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#B99A65] text-white font-semibold"
              >
                Log GRN Receipt
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 5. NEW WORK REQUISITION MODAL */}
      {showNewWR && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitWR}
            className="w-full max-w-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-3">
              <h4 className="font-display font-bold text-sm">Raise Subcontract Work Requisition</h4>
              <button type="button" onClick={() => setShowNewWR(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Trade Package Title</label>
              <input
                required
                value={wrForm.title}
                onChange={(e) => setWrForm({ ...wrForm, title: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Scope Brief</label>
              <input
                required
                value={wrForm.scopeDesc}
                onChange={(e) => setWrForm({ ...wrForm, scopeDesc: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold mb-1">Budget Estimate (₹ INR)</label>
                <input
                  type="number"
                  required
                  value={wrForm.estimatedBudgetINR}
                  onChange={(e) => setWrForm({ ...wrForm, estimatedBudgetINR: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] font-mono outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Required Mobilization Date</label>
                <input
                  type="date"
                  required
                  value={wrForm.requiredStart}
                  onChange={(e) => setWrForm({ ...wrForm, requiredStart: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] font-mono outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewWR(false)}
                className="px-3.5 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34]"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#062B23] text-white font-semibold">
                Submit Work Requisition
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 6. NEW WORK ORDER MODAL */}
      {showNewWO && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitWO}
            className="w-full max-w-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-3">
              <h4 className="font-display font-bold text-sm">Issue Subcontract Work Order</h4>
              <button type="button" onClick={() => setShowNewWO(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Subcontractor Name</label>
              <select
                value={woForm.contractorName}
                onChange={(e) => {
                  const found = vendors.find((v) => v.name === e.target.value);
                  setWoForm({
                    ...woForm,
                    contractorName: e.target.value,
                    gstin: found?.gstin || woForm.gstin,
                  });
                }}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] outline-none"
              >
                {vendors.map((v) => (
                  <option key={v.id} value={v.name}>
                    {v.name} ({v.gstin})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Package Scope Title</label>
              <input
                required
                value={woForm.scope}
                onChange={(e) => setWoForm({ ...woForm, scope: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold mb-1">Order Value (₹ excl. GST)</label>
                <input
                  type="number"
                  required
                  value={woForm.contractValue}
                  onChange={(e) => setWoForm({ ...woForm, contractValue: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] font-mono outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Measurement Standard</label>
                <input
                  required
                  value={woForm.measurementStandard}
                  onChange={(e) => setWoForm({ ...woForm, measurementStandard: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewWO(false)}
                className="px-3.5 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34]"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#062B23] text-white font-semibold">
                Issue Work Order
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 7. NEW JOINT MEASUREMENT SHEET MODAL */}
      {showNewJMS && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitJMS}
            className="w-full max-w-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-3">
              <h4 className="font-display font-bold text-sm">Log Joint Site Measurement (JMS)</h4>
              <button type="button" onClick={() => setShowNewJMS(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold mb-1">Subcontractor</label>
                <input
                  required
                  value={jmsForm.contractor}
                  onChange={(e) => setJmsForm({ ...jmsForm, contractor: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">WO Reference</label>
                <input
                  required
                  value={jmsForm.woNumber}
                  onChange={(e) => setJmsForm({ ...jmsForm, woNumber: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] font-mono outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Location &amp; Grid Reference</label>
              <input
                required
                value={jmsForm.locationGrid}
                onChange={(e) => setJmsForm({ ...jmsForm, locationGrid: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Work Executed</label>
              <input
                required
                value={jmsForm.trade}
                onChange={(e) => setJmsForm({ ...jmsForm, trade: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] outline-none"
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold mb-1">Verified Qty</label>
                <input
                  type="number"
                  required
                  value={jmsForm.measuredQty}
                  onChange={(e) => setJmsForm({ ...jmsForm, measuredQty: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] font-mono outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Unit</label>
                <input
                  required
                  value={jmsForm.unit}
                  onChange={(e) => setJmsForm({ ...jmsForm, unit: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Unit Rate (₹)</label>
                <input
                  type="number"
                  required
                  value={jmsForm.rateINR}
                  onChange={(e) => setJmsForm({ ...jmsForm, rateINR: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] font-mono outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewJMS(false)}
                className="px-3.5 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34]"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#062B23] text-white font-semibold">
                Signoff JMS Entry
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 8. GENERATE RA / COP CERTIFICATE MODAL */}
      {showNewCOP && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitCOP}
            className="w-full max-w-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-3">
              <h4 className="font-display font-bold text-sm">
                Generate Subcontractor RA / COP Certificate (18% GST &amp; 2% TDS 194C)
              </h4>
              <button type="button" onClick={() => setShowNewCOP(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold mb-1">Subcontractor</label>
                <input
                  required
                  value={copForm.contractorName}
                  onChange={(e) => setCopForm({ ...copForm, contractorName: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">RA Bill Label</label>
                <input
                  required
                  value={copForm.raBillLabel}
                  onChange={(e) => setCopForm({ ...copForm, raBillLabel: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] outline-none"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold mb-1">Cumulative Certified (₹)</label>
                <input
                  type="number"
                  required
                  value={copForm.cumulativeWorkINR}
                  onChange={(e) => setCopForm({ ...copForm, cumulativeWorkINR: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] font-mono outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Previous Certified (₹)</label>
                <input
                  type="number"
                  required
                  value={copForm.previousCertifiedINR}
                  onChange={(e) => setCopForm({ ...copForm, previousCertifiedINR: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] font-mono outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Material on Site 75% (₹)</label>
                <input
                  type="number"
                  required
                  value={copForm.materialsOnSiteINR}
                  onChange={(e) => setCopForm({ ...copForm, materialsOnSiteINR: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] font-mono outline-none"
                />
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono space-y-1">
              <div className="flex justify-between">
                <span>Gross Current Work:</span>
                <strong>{formatINR(modalCOPPreview.grossCurrentWork)}</strong>
              </div>
              <div className="flex justify-between text-[#27865A]">
                <span>+ 18% GST / - 2% TDS u/s 194C / Net Payable:</span>
                <strong>{formatINR(modalCOPPreview.finalNetPayable)}</strong>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewCOP(false)}
                className="px-3.5 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34]"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#062B23] text-white font-semibold">
                Certify &amp; Save COP
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 9. REGISTER INDIAN VENDOR MODAL */}
      {showNewVendor && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitVendor}
            className="w-full max-w-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-3">
              <h4 className="font-display font-bold text-sm">
                Register New Indian Vendor / Contractor (GSTIN)
              </h4>
              <button type="button" onClick={() => setShowNewVendor(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Registered Trade Name</label>
              <input
                required
                placeholder="e.g., Maharashtra Concrete & Aggregates Pvt Ltd"
                value={vendorForm.name}
                onChange={(e) => setVendorForm({ ...vendorForm, name: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold mb-1">15-Digit GSTIN</label>
                <input
                  required
                  maxLength={15}
                  value={vendorForm.gstin}
                  onChange={(e) => setVendorForm({ ...vendorForm, gstin: e.target.value.toUpperCase() })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] font-mono outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">10-Char PAN</label>
                <input
                  required
                  maxLength={10}
                  value={vendorForm.pan}
                  onChange={(e) => setVendorForm({ ...vendorForm, pan: e.target.value.toUpperCase() })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] font-mono outline-none"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold mb-1">Trade License / PWD Reg</label>
                <input
                  required
                  value={vendorForm.tradeLicense}
                  onChange={(e) => setVendorForm({ ...vendorForm, tradeLicense: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] font-mono outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Role / Trade Category</label>
                <input
                  required
                  value={vendorForm.category}
                  onChange={(e) => setVendorForm({ ...vendorForm, category: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewVendor(false)}
                className="px-3.5 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34]"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#062B23] text-white font-semibold">
                Register &amp; Verify Vendor
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 10. CONNECTED PROCESS FLOWCHARTS MODAL */}
      {showFlowcharts && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-3xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex items-center justify-between">
              <h4 className="font-display font-bold text-sm flex items-center gap-2">
                <GitFork className="w-4 h-4 text-[#27865A]" />
                <span>Connected Indian Enterprise Procurement Workflows</span>
              </h4>
              <button type="button" onClick={() => setShowFlowcharts(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-5 text-xs">
              <div className="space-y-1.5">
                <h5 className="font-bold uppercase tracking-wider text-[11px] text-[#27865A]">
                  1. Indian Material Procurement Lifecycle
                </h5>
                <div className="p-3.5 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono text-[11px] leading-relaxed">
                  Requisition (MR / 18-Cat Taxonomy) &rarr; Taloja Central Yard Stock Check &rarr; GST Purchase Order (9% CGST + 9% SGST) &rarr; Site Delivery &amp; GRN &rarr; NABL Lab QA Testing (IS 516 / IS 1608) &rarr; Accepted Stock &rarr; Standard Wastage Reconciliation
                </div>
              </div>
              <div className="space-y-1.5">
                <h5 className="font-bold uppercase tracking-wider text-[11px] text-[#B99A65]">
                  2. Subcontracting &amp; RA Billing Lifecycle
                </h5>
                <div className="p-3.5 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono text-[11px] leading-relaxed">
                  Work Requisition (WR) &rarr; Work Order (IS 1200) &rarr; Joint Measurement (JMS) &rarr; COP Certification &rarr; Deductions (10% Retention + 10% Mob Adv + Backcharge) &rarr; +18% GST &amp; -2% TDS u/s 194C &rarr; Payment Release
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      <SyncedDbLedgerSection group="procurement" />
    </div>
  );
};
