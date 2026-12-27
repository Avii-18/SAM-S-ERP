import React, { useEffect, useMemo, useRef, useState } from 'react';
import Chart from 'chart.js/auto';
import {
  BookOpenCheck,
  Building,
  Building2,
  Calculator,
  CheckCircle2,
  FileCheck2,
  FileSignature,
  FileSpreadsheet,
  FolderOpen,
  FolderTree,
  Landmark,
  LayoutDashboard,
  ListTree,
  MapPin,
  Plus,
  Printer,
  Receipt,
  Ruler,
  Scale,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  TrendingUp,
  Truck,
  X,
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { ImportButton } from '../import/ImportButton';
import { SyncedDbLedgerSection } from '../import/SyncedDbLedgerSection';
import { exportToExcel, formatCrores, formatINR } from '../../utils/formatters';
import { exportFinanceExcelWorkbook } from '../../utils/excelWorkbook';
import { GSTReturnRecord, RABill } from '../../types/erp';

type FinanceTabId =
  | 'tab-dashboard'
  | 'tab-contractor-bills'
  | 'tab-mb-book'
  | 'tab-boq-master'
  | 'tab-work-orders'
  | 'tab-extra-items'
  | 'tab-material-recovery'
  | 'tab-deductions-engine'
  | 'tab-approval-workflow'
  | 'tab-payment-ledger'
  | 'tab-cost-complete'
  | 'tab-procurement-integration'
  | 'tab-tax-register'
  | 'tab-directory-tree';

type AccountingEdition = 'INDIAN_GCC_GST' | 'INDIAN_EPC_TURNKEY';

const APPROVAL_STEPS = [
  { step: 1, tag: 'Step 1: Contractor Submission', role: 'Contractor QS Signoff', detail: 'Upload MB Sheet & Draft RA Tax Invoice' },
  { step: 2, tag: 'Step 2: Site QS Verification', role: 'Site Quantity Survey Engineer', detail: 'Verify Joint Measurement (JMS / IS 1200)' },
  { step: 3, tag: 'Step 3: PM Operations Check', role: 'Project Manager Operations', detail: 'Technical Progress & DPR Reconciliation' },
  { step: 4, tag: 'Step 4: QA/QC WIR Clearance', role: 'Lead QA Engineer (NABL Lab)', detail: 'Verify Cube Test & WIR Hold Releases' },
  { step: 5, tag: 'Step 5: Consultant Certification', role: 'PMC / Engineer QS (IPC/COP)', detail: 'Issue Interim Payment Certificate' },
  { step: 6, tag: 'Step 6: Billing Audit', role: 'Head Commercial & Contracts', detail: 'Audit Retention 10%, Adv & Wastage Rec.' },
  { step: 7, tag: 'Step 7: Statutory Tax Check', role: 'Chartered Accountant / GST Cell', detail: 'Validate 18% GST ITC & 2% TDS u/s 194C' },
  { step: 8, tag: 'Step 8: Escrow Disbursement', role: 'CFO / Director RTGS Release', detail: 'RERA Escrow Bank RTGS UTR Release' },
];

export const FinanceAccountsWorkspace: React.FC = () => {
  const {
    activeProject,
    projects,
    setActiveProjectId,
    theme,
    raBills,
    mbEntries,
    boqItems,
    workOrders,
    extraItems,
    wasteRecords,
    grns,
    supplierAPInvoices,
    gstReturns,
    commercialBudgets,
    contractCommercialTerms,
    createPMOProject,
    updateCommercialBudget,
    updateContractCommercialTerms,
    addRABill,
    certifyRABill,
    deleteRABill,
    advanceRABillApprovalStep,
    addMBEntry,
    deleteMBEntry,
    addBOQItem,
    deleteBOQItem,
    addSubcontractWorkOrder,
    addExtraItem,
    deleteExtraItem,
    addSupplierAPInvoice,
    toggleSupplierAPStatus,
    addGSTReturn,
    deleteGSTReturn,
  } = useERP();

  const [activeTab, setActiveTab] = useState<FinanceTabId>('tab-dashboard');
  const [edition, setEdition] = useState<AccountingEdition>('INDIAN_GCC_GST');
  const [toast, setToast] = useState<{ kind: 'ok' | 'warn'; msg: string } | null>(null);

  // Modals
  const [showNewProjModal, setShowNewProjModal] = useState(false);
  const [showNewBillModal, setShowNewBillModal] = useState(false);
  const [showNewMBModal, setShowNewMBModal] = useState(false);
  const [showNewBOQModal, setShowNewBOQModal] = useState(false);
  const [showNewWOModal, setShowNewWOModal] = useState(false);
  const [showNewExtraModal, setShowNewExtraModal] = useState(false);
  const [showNewAPModal, setShowNewAPModal] = useState(false);
  const [showNewTaxModal, setShowNewTaxModal] = useState(false);

  const cashflowCanvasRef = useRef<HTMLCanvasElement>(null);
  const allocationCanvasRef = useRef<HTMLCanvasElement>(null);
  const cashflowChartRef = useRef<Chart | null>(null);
  const allocationChartRef = useRef<Chart | null>(null);

  const showNotice = (msg: string, kind: 'ok' | 'warn' = 'ok') => {
    setToast({ kind, msg });
    window.setTimeout(() => setToast(null), 4000);
  };

  // Filtered project collections
  const projectBills = useMemo(
    () => raBills.filter((b) => b.projectId === activeProject.id),
    [raBills, activeProject.id]
  );
  const projectMB = useMemo(
    () => mbEntries.filter((m) => m.projectId === activeProject.id),
    [mbEntries, activeProject.id]
  );
  const projectBOQ = useMemo(
    () => boqItems.filter((b) => b.projectId === activeProject.id),
    [boqItems, activeProject.id]
  );
  const projectWOs = useMemo(
    () => workOrders.filter((w) => w.projectId === activeProject.id),
    [workOrders, activeProject.id]
  );
  const projectExtra = useMemo(
    () => extraItems.filter((e) => e.projectId === activeProject.id),
    [extraItems, activeProject.id]
  );
  const projectWaste = useMemo(
    () => wasteRecords.filter((w) => w.projectId === activeProject.id),
    [wasteRecords, activeProject.id]
  );
  const projectGRNs = useMemo(
    () => grns.filter((g) => g.projectId === activeProject.id),
    [grns, activeProject.id]
  );
  const projectAPInvoices = useMemo(
    () => supplierAPInvoices.filter((a) => a.projectId === activeProject.id),
    [supplierAPInvoices, activeProject.id]
  );
  const projectGST = useMemo(
    () => gstReturns.filter((g) => g.projectId === activeProject.id),
    [gstReturns, activeProject.id]
  );

  const activeTerms = contractCommercialTerms[activeProject.id] || {
    startDate: activeProject.startDate || '2026-01-01',
    retentionPct: 10,
    advanceRec: Math.round(activeProject.baselineBudget * 0.1),
    dlpMonths: 12,
    gstPct: 18,
    tdsPct: 2,
    bocwCessPct: 1,
    mosCreditPct: 75,
  };

  // Editable deductions state synced to active project terms
  const [deductionsDraft, setDeductionsDraft] = useState({
    retentionPct: activeTerms.retentionPct,
    mobAdvAmortPct: 10,
    bocwCessPct: activeTerms.bocwCessPct ?? 1,
    gstPct: activeTerms.gstPct,
    tdsPct: activeTerms.tdsPct,
    mosCreditPct: activeTerms.mosCreditPct ?? 75,
    sampleGrossINR: 10000000,
    sampleMosINR: 400000,
    sampleBackchargeINR: 75000,
  });

  useEffect(() => {
    setDeductionsDraft((prev) => ({
      ...prev,
      retentionPct: activeTerms.retentionPct,
      bocwCessPct: activeTerms.bocwCessPct ?? 1,
      gstPct: activeTerms.gstPct,
      tdsPct: activeTerms.tdsPct,
      mosCreditPct: activeTerms.mosCreditPct ?? 75,
    }));
  }, [
    activeProject.id,
    activeTerms.retentionPct,
    activeTerms.bocwCessPct,
    activeTerms.gstPct,
    activeTerms.tdsPct,
    activeTerms.mosCreditPct,
  ]);

  // Selected bill in 8-step Approval Matrix
  const [selectedApprovalBillId, setSelectedApprovalBillId] = useState<string>('');
  useEffect(() => {
    if (projectBills.length > 0 && !projectBills.some((b) => b.id === selectedApprovalBillId)) {
      setSelectedApprovalBillId(projectBills[0].id);
    } else if (projectBills.length === 0) {
      setSelectedApprovalBillId('');
    }
  }, [projectBills, selectedApprovalBillId]);

  const activeApprovalBill = useMemo(
    () => projectBills.find((b) => b.id === selectedApprovalBillId) || projectBills[0] || null,
    [projectBills, selectedApprovalBillId]
  );

  // Calculations for KPIs
  const billMetrics = useMemo(() => {
    const contractBaseline =
      commercialBudgets[activeProject.id]?.contractVal || activeProject.baselineBudget;

    let grossCertified = 0;
    let totalPaidNet = 0;
    let totalRetention = 0;
    let totalAdvRecovered = 0;
    let totalOutstandingNet = 0;

    projectBills.forEach((b) => {
      const ret = Math.round((b.grossValue * b.retentionPct) / 100);
      const adv = b.mobAdvanceRecovery || 0;
      const taxable = Math.max(0, b.grossValue - ret - adv);
      const gst = Math.round((taxable * b.gstPct) / 100);
      const tds = Math.round((b.grossValue * b.tdsPct) / 100);
      const net = Math.max(0, taxable + gst - tds);

      grossCertified += b.grossValue;
      totalRetention += ret;
      totalAdvRecovered += adv;

      if (b.status === 'Certified & Paid') {
        totalPaidNet += net;
      } else {
        totalOutstandingNet += net;
      }
    });

    const initialMobAdvance = activeTerms.advanceRec || Math.round(contractBaseline * 0.1);
    const mobAdvanceBalance = Math.max(0, initialMobAdvance - totalAdvRecovered);
    const execPct = contractBaseline > 0 ? (grossCertified / contractBaseline) * 100 : 0;

    return {
      contractBaseline,
      grossCertified: grossCertified || activeProject.certifiedWork,
      rawBillsGross: grossCertified,
      totalPaidNet: totalPaidNet || activeProject.paidAmount,
      totalRetention: totalRetention || activeProject.retentionAmount,
      mobAdvanceBalance,
      totalAdvRecovered,
      totalOutstandingNet,
      execPct,
    };
  }, [projectBills, activeProject, commercialBudgets, activeTerms.advanceRec]);

  // Helper to compute exact bill breakdown
  const computeBillBreakdown = (b: RABill) => {
    const retention = Math.round((b.grossValue * b.retentionPct) / 100);
    const advRec = b.mobAdvanceRecovery || 0;
    const taxableBase = Math.max(0, b.grossValue - retention - advRec);
    const gst = Math.round((taxableBase * b.gstPct) / 100);
    const tds = Math.round((b.grossValue * b.tdsPct) / 100);
    const bocw = Math.round((b.grossValue * (activeTerms.bocwCessPct ?? 1)) / 100);
    const netPayable = Math.max(0, taxableBase + gst - tds);
    return { retention, advRec, taxableBase, gst, tds, bocw, netPayable };
  };

  // Chart.js Initialization & Sync for Tab 1 Dashboard
  useEffect(() => {
    if (activeTab !== 'tab-dashboard') return;

    const isDark = theme === 'dark';
    const textColor = isDark ? '#9BB1A7' : '#718078';
    const gridColor = isDark ? 'rgba(38, 53, 50, 0.7)' : 'rgba(226, 216, 203, 0.8)';

    if (cashflowCanvasRef.current) {
      cashflowChartRef.current?.destroy();
      const sCurve =
        activeProject.sCurveMonthly && activeProject.sCurveMonthly.length > 0
          ? activeProject.sCurveMonthly
          : [
              { month: 'M3', plannedPct: 14, earnedPct: 12, plannedCostCr: 2.4, actualCostCr: 2.1 },
              { month: 'M6', plannedPct: 35, earnedPct: 32, plannedCostCr: 6.2, actualCostCr: 5.8 },
              { month: 'M9', plannedPct: 58, earnedPct: 54, plannedCostCr: 10.4, actualCostCr: 9.7 },
            ];

      cashflowChartRef.current = new Chart(cashflowCanvasRef.current, {
        type: 'line',
        data: {
          labels: sCurve.map((pt) => pt.month),
          datasets: [
            {
              label: 'Planned Cash Outflow (₹ Cr)',
              data: sCurve.map((pt) => pt.plannedCostCr),
              borderColor: '#27865A',
              backgroundColor: 'rgba(67, 133, 107, 0.12)',
              fill: true,
              tension: 0.35,
              pointRadius: 4,
            },
            {
              label: 'Actual Certified & Paid (₹ Cr)',
              data: sCurve.map((pt) => pt.actualCostCr),
              borderColor: '#B99A65',
              backgroundColor: 'rgba(130, 107, 82, 0.1)',
              fill: true,
              tension: 0.35,
              pointRadius: 4,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              labels: { color: textColor, font: { size: 11 } },
            },
          },
          scales: {
            x: {
              ticks: { color: textColor, font: { size: 11 } },
              grid: { color: gridColor },
            },
            y: {
              ticks: {
                color: textColor,
                font: { size: 11 },
                callback: (val) => `₹${val} Cr`,
              },
              grid: { color: gridColor },
            },
          },
        },
      });
    }

    if (allocationCanvasRef.current) {
      allocationChartRef.current?.destroy();
      const cb = activeProject.costBreakdown;
      allocationChartRef.current = new Chart(allocationCanvasRef.current, {
        type: 'doughnut',
        data: {
          labels: ['Civil & Structure', 'MEP & Elevators', 'Facade & Finishes', 'Prelims & Statutory'],
          datasets: [
            {
              data: [
                Math.round(cb.civilStructure / 100000),
                Math.round(cb.mepElevators / 100000),
                Math.round(cb.facadeFinishes / 100000),
                Math.round(cb.prelimsStatutories / 100000),
              ],
              backgroundColor: ['#062B23', '#27865A', '#B99A65', '#D69A28'],
              borderColor: isDark ? '#0D2620' : '#FFFFFF',
              borderWidth: 2,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '62%',
          plugins: {
            legend: {
              position: 'bottom',
              labels: { color: textColor, font: { size: 10 }, boxWidth: 10 },
            },
          },
        },
      });
    }

    return () => {
      cashflowChartRef.current?.destroy();
      allocationChartRef.current?.destroy();
      cashflowChartRef.current = null;
      allocationChartRef.current = null;
    };
  }, [activeTab, activeProject, theme]);

  // Form states for Modals
  const [projForm, setProjForm] = useState({
    name: '',
    code: '',
    city: 'Mumbai',
    location: 'Lower Parel, Mumbai',
    type: 'High-Rise Residential',
    buaSqM: 22000,
    floors: 28,
    basements: 2,
    contractValINR: 185000000,
  });

  const [billForm, setBillForm] = useState({
    contractorName: 'Shapoorji & Associate Formwork Services',
    gstin: '27AAACS9912K1Z3',
    billNumber: 'RA-05',
    periodEnd: '2026-11-30',
    grossValue: 18500000,
    retentionPct: activeTerms.retentionPct,
    mobAdvanceRecovery: 925000,
    gstPct: 18,
    tdsPct: 2,
    bankName: 'HDFC RERA Escrow A/c',
  });

  const [mbForm, setMbForm] = useState({
    mbNumber: 'MB-04 / Pg 24',
    boqCode: 'CIV-204',
    wirRef: 'WIR-WOR-220',
    locationGrid: 'Tower A · Level 13 Slab Axis C1–C8',
    description: '',
    nos: 1,
    length: 10,
    width: 5,
    height: 0.3,
    unit: 'm³',
  });

  const [boqForm, setBoqForm] = useState({
    boqCode: 'CIV-405',
    isCode: 'IS 456:2000',
    discipline: 'Civil & Structural',
    category: 'Concrete Works',
    description: '',
    unit: 'm³',
    rate: 8450,
    boqQty: 2500,
    executedQty: 0,
  });

  const [woForm, setWoForm] = useState({
    woNumber: 'WO-IND-099',
    contractorName: 'L&T Heavy Civil Formwork Associates',
    gstin: '27AAACL0140P1Z8',
    scope: 'Podium & Typical Floor Post-Tensioned Slab Package',
    measurementStandard: 'IS 1200 / Standard GCC Specs',
    retentionPct: 10,
    mobAdvancePct: 10,
    contractValue: 28500000,
  });

  const [extraForm, setExtraForm] = useState({
    itemCode: 'EI-IND-18',
    description: '',
    unit: 'sq.m',
    materialCost: 1450,
    labourCost: 520,
    plantCost: 180,
    overheadProfitPct: 15,
    status: 'Approved' as 'Approved' | 'Pending Engineer Rate Analysis',
  });

  const [apForm, setApForm] = useState({
    grnNumber: 'GRN-WOR-091',
    supplierName: 'Ultratech Ready Mix Mumbai',
    itemDescription: 'M50 SRC Pumpable Concrete Batch #209',
    acceptedQty: 120,
    unit: 'm³',
    invoiceGrossInclGST: 1161120,
    gstPct: 18,
  });

  const [taxForm, setTaxForm] = useState({
    period: 'Q3 FY26-27 (Nov)',
    returnType: 'GSTR-1 & GSTR-3B' as GSTReturnRecord['returnType'],
    outputTaxOrLiability: 4850000,
    itcClaimed: 3120000,
    challanRef: 'PMT06-2726110421',
    filingDate: '2026-12-20',
    status: 'Ready to File' as GSTReturnRecord['status'],
  });

  // Export Handlers (Excel .xlsx)
  const handleExportFinanceExcel = () => {
    exportFinanceExcelWorkbook({
      activeProjectCode: activeProject.code,
      projects,
      raBills,
      mbEntries,
      boqItems,
      workOrders,
      extraItems,
      supplierAPInvoices,
      gstReturns,
      contractCommercialTerms,
    });
    showNotice(`Exported Finance & Billing Excel workbook (.xlsx) for ${activeProject.code}.`);
  };

  const handleExportBillsExcel = () => {
    exportToExcel(
      `SAMS_Finance_RA_Bills_${activeProject.code}.xlsx`,
      [
        'Bill Ref',
        'Contractor',
        'GSTIN',
        'Period End',
        'Gross Claim (INR)',
        'Retention 10% (INR)',
        'Mob Adv Recovery (INR)',
        '18% GST (INR)',
        '2% TDS 194C (INR)',
        'Net Payable (INR)',
        'UTR Ref',
        'Status',
      ],
      projectBills.map((b) => {
        const calc = computeBillBreakdown(b);
        return [
          b.billNumber,
          b.contractorName || 'Primary Trade Package',
          b.gstin || '27AAACS9912K1Z3',
          b.periodEnd,
          b.grossValue,
          calc.retention,
          calc.advRec,
          calc.gst,
          calc.tds,
          calc.netPayable,
          b.utrNumber || 'Pending UTR',
          b.status,
        ];
      }),
      'RA_Bills'
    );
    showNotice(`Exported ${projectBills.length} RA/IPC billing rows to Excel (.xlsx).`);
  };

  const sidebarGroups: Array<{
    title: string;
    icon: React.ReactNode;
    items: Array<{ id: FinanceTabId; label: string; icon: React.ReactNode }>;
  }> = [
    {
      title: '1. Commercial & Billing',
      icon: <Receipt className="w-3.5 h-3.5 text-[#27865A]" />,
      items: [
        { id: 'tab-dashboard', label: '1. Billing Dashboard', icon: <LayoutDashboard className="w-4 h-4 text-[#27865A]" /> },
        { id: 'tab-contractor-bills', label: '2. Contractor RA / IPC Bills', icon: <FileCheck2 className="w-4 h-4 text-[#062B23] dark:text-[#68B696]" /> },
        { id: 'tab-mb-book', label: '3. Digital Measurement (MB)', icon: <Ruler className="w-4 h-4 text-[#B99A65]" /> },
        { id: 'tab-boq-master', label: '4. BOQ & Revision Control', icon: <ListTree className="w-4 h-4 text-[#27865A]" /> },
        { id: 'tab-work-orders', label: '5. Work Orders', icon: <FileSignature className="w-4 h-4 text-[#B99A65]" /> },
      ],
    },
    {
      title: '2. Variations & Recoveries',
      icon: <Calculator className="w-3.5 h-3.5 text-[#D69A28]" />,
      items: [
        { id: 'tab-extra-items', label: '6. Extra Items & Variations', icon: <Sparkles className="w-4 h-4 text-[#D69A28]" /> },
        { id: 'tab-material-recovery', label: '7. Material & Advance Rec.', icon: <Scale className="w-4 h-4 text-[#27865A]" /> },
        { id: 'tab-deductions-engine', label: '8. Deductions & Bill Abstract', icon: <Sliders className="w-4 h-4 text-[#DC5555]" /> },
        { id: 'tab-approval-workflow', label: '9. Approval Matrix (8-Step)', icon: <ShieldCheck className="w-4 h-4 text-[#27865A]" /> },
      ],
    },
    {
      title: '3. Financials & Stores',
      icon: <Building className="w-3.5 h-3.5 text-[#B99A65]" />,
      items: [
        { id: 'tab-payment-ledger', label: '10. Payment & Sub Ledger', icon: <BookOpenCheck className="w-4 h-4 text-[#27865A]" /> },
        { id: 'tab-cost-complete', label: '11. Cost-to-Complete & S-Curve', icon: <TrendingUp className="w-4 h-4 text-[#062B23] dark:text-[#68B696]" /> },
        { id: 'tab-procurement-integration', label: '12. Procurement -> Accounts', icon: <Truck className="w-4 h-4 text-[#D69A28]" /> },
        { id: 'tab-tax-register', label: '13. Statutory Tax & GST / TDS', icon: <Landmark className="w-4 h-4 text-[#B99A65]" /> },
        { id: 'tab-directory-tree', label: '14. Financial Directory Tree', icon: <FolderTree className="w-4 h-4 text-[#27865A]" /> },
      ],
    },
  ];

  // Formula Abstract simulator calculations
  const simAbstract = useMemo(() => {
    const gross = deductionsDraft.sampleGrossINR;
    const ret = Math.round((gross * deductionsDraft.retentionPct) / 100);
    const adv = Math.round((gross * deductionsDraft.mobAdvAmortPct) / 100);
    const mos = Math.round((deductionsDraft.sampleMosINR * deductionsDraft.mosCreditPct) / 100);
    const backcharge = deductionsDraft.sampleBackchargeINR;
    const taxable = Math.max(0, gross - ret - adv - backcharge + mos);
    const gst = Math.round((taxable * deductionsDraft.gstPct) / 100);
    const cgst = Math.round(gst / 2);
    const sgst = gst - cgst;
    const tds = Math.round((gross * deductionsDraft.tdsPct) / 100);
    const bocw = Math.round((gross * deductionsDraft.bocwCessPct) / 100);
    const net = Math.max(0, taxable + gst - tds - bocw);
    return { gross, ret, adv, mos, backcharge, taxable, gst, cgst, sgst, tds, bocw, net };
  }, [deductionsDraft]);

  return (
    <div className="space-y-4">
      {/* Top Enterprise Controls Bar */}
      <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#062B23] text-white flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5 text-[#68B696]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3]">
                  SAM ERP Finance &amp; Accounts
                </h1>
                <span className="px-2 py-0.5 rounded border border-[#27865A]/30 bg-[#27865A]/10 text-[#062B23] dark:text-[#68B696] text-[11px] font-semibold">
                  {edition === 'INDIAN_GCC_GST'
                    ? 'Indian Standard GCC & GST'
                    : 'Turnkey EPC & GST Standard'}
                </span>
              </div>
              <p className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                Construction Finance, RA/IPC Billing, Digital Measurement Book (IS 1200) &amp; Statutory GST/TDS Suite
              </p>
            </div>
          </div>

          <div className="hidden xl:block h-7 w-px bg-[#E8DFD2] dark:bg-[#1C3D34]" />

          {/* Active Site Selector */}
          <div className="flex items-center gap-2 bg-[#F8F5EF]/70 dark:bg-[#133A2F] px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34]">
            <MapPin className="w-4 h-4 text-[#27865A] shrink-0" />
            <div>
              <span className="block text-[10px] uppercase font-semibold text-[#718078] dark:text-[#9BB1A7]">
                Active Project / Site
              </span>
              <select
                value={activeProject.id}
                onChange={(e) => setActiveProjectId(e.target.value)}
                className="bg-transparent text-xs font-semibold text-[#26352F] dark:text-[#F0ECE3] outline-none cursor-pointer"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id} className="bg-white dark:bg-[#0D2620]">
                    {p.code} — {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Billing Standard Selector */}
          <div className="flex items-center gap-2 bg-[#F8F5EF]/70 dark:bg-[#133A2F] px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34]">
            <Landmark className="w-4 h-4 text-[#B99A65] shrink-0" />
            <div>
              <span className="block text-[10px] uppercase font-semibold text-[#718078] dark:text-[#9BB1A7]">
                Billing Standard
              </span>
              <select
                value={edition}
                onChange={(e) => {
                  const val = e.target.value as AccountingEdition;
                  setEdition(val);
                  showNotice(
                    val === 'INDIAN_GCC_GST'
                      ? 'Switched to Indian Standard GCC & 18% GST / 2% TDS 194C billing rules.'
                      : 'Switched to Turnkey EPC & 18% GST Interim Payment Certification.'
                  );
                }}
                className="bg-transparent text-xs font-semibold text-[#B99A65] dark:text-[#D3B594] outline-none cursor-pointer"
              >
                <option value="INDIAN_GCC_GST" className="bg-white dark:bg-[#0D2620]">
                  Indian Standard GCC &amp; GST (₹ INR)
                </option>
                <option value="INDIAN_EPC_TURNKEY" className="bg-white dark:bg-[#0D2620]">
                  Turnkey EPC &amp; GST (₹ INR)
                </option>
              </select>
            </div>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <ImportButton
            entityOptions={[
              'finance_ra_bills',
              'finance_mb_entries',
              'company_expenses',
              'estimation_boq',
              'work_orders',
            ]}
            label="Import Excel / CSV"
            moduleTitle="Finance & Accounts"
            rbacModuleKey="finance"
            variant="compact"
          />

          <button
            onClick={() => setShowNewProjModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#062B23] hover:bg-[#0D3A33] text-white text-xs font-semibold transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Site Profile</span>
          </button>

          <button
            onClick={handleExportBillsExcel}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] hover:bg-[#E8DFD2] dark:hover:bg-[#1C3D34] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-medium text-[#26352F] dark:text-[#F0ECE3] transition cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#27865A]" />
            <span>Excel Bills</span>
          </button>

          <button
            onClick={() => window.print()}
            title="Print Commercial Overview"
            className="p-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] hover:bg-[#E8DFD2] dark:hover:bg-[#1C3D34] border border-[#E8DFD2] dark:border-[#1C3D34] text-[#26352F] dark:text-[#F0ECE3] transition cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Inline Status Notification Toast */}
      {toast && (
        <div
          className={`px-4 py-2.5 rounded-lg border text-xs font-medium flex items-center justify-between ${
            toast.kind === 'ok'
              ? 'bg-[#27865A]/10 border-[#27865A]/30 text-[#062B23] dark:text-[#84D1B1]'
              : 'bg-[#DC5555]/10 border-[#DC5555]/30 text-[#DC5555]'
          }`}
        >
          <span>{toast.msg}</span>
          <button onClick={() => setToast(null)} className="ml-3 opacity-70 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Split Workspace: Left 14-Module Sidebar + Right Content */}
      <div className="flex flex-col lg:flex-row gap-4 items-start">
        {/* Left Navigation Sidebar */}
        <aside className="w-full lg:w-64 shrink-0 bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden print:hidden">
          <div className="p-3 space-y-5">
            {sidebarGroups.map((group) => (
              <div key={group.title}>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7] px-2.5 mb-2 flex items-center justify-between">
                  <span>{group.title}</span>
                  {group.icon}
                </div>
                <nav className="space-y-0.5 text-xs">
                  {group.items.map((item) => {
                    const isActive = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => setActiveTab(item.id)}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left transition cursor-pointer ${
                          isActive
                            ? 'bg-[#062B23] text-white font-semibold'
                            : 'text-[#26352F] dark:text-[#C5D3CE] hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F]'
                        }`}
                      >
                        <span className={isActive ? 'text-[#68B696]' : ''}>{item.icon}</span>
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </nav>
              </div>
            ))}
          </div>
          <div className="px-3 py-2.5 border-t border-[#E8DFD2] dark:border-[#1C3D34] bg-[#F8F5EF]/50 dark:bg-[#133A2F] text-[11px] text-[#718078] dark:text-[#9BB1A7] text-center font-mono">
            SAMS India Finance · GCC &amp; GST
          </div>
        </aside>

        {/* Right Main Content */}
        <div className="flex-1 min-w-0 w-full space-y-5">
          {/* ================= 1. BILLING DASHBOARD ================= */}
          {activeTab === 'tab-dashboard' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#26352F] dark:text-[#F0ECE3]">
                    Executive Commercial Billing Dashboard — {activeProject.name}
                  </h2>
                  <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                    Real-time certified RA/IPC values, 10% retention holdbacks, mobilisation advance balances &amp; contractor payables
                  </p>
                </div>
                <button
                  onClick={() => window.print()}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-medium print:hidden"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Commercial Overview</span>
                </button>
              </div>

              {/* 6 KPI Cards */}
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
                <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4 space-y-1">
                  <span className="text-[10px] font-semibold uppercase text-[#718078] dark:text-[#9BB1A7] block">
                    Contract Baseline Value
                  </span>
                  <div className="text-base font-bold font-mono tabular-nums text-[#26352F] dark:text-[#F0ECE3]">
                    {formatCrores(billMetrics.contractBaseline)}
                  </div>
                  <span className="text-[10px] text-[#718078] dark:text-[#9BB1A7] font-mono">
                    {formatINR(billMetrics.contractBaseline)}
                  </span>
                </div>

                <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4 space-y-1">
                  <span className="text-[10px] font-semibold uppercase text-[#718078] dark:text-[#9BB1A7] block">
                    Certified Work To-Date
                  </span>
                  <div className="text-base font-bold font-mono tabular-nums text-[#27865A]">
                    {formatCrores(billMetrics.grossCertified)}
                  </div>
                  <span className="text-[10px] text-[#718078] dark:text-[#9BB1A7]">
                    Gross RA Certified ({billMetrics.execPct.toFixed(1)}%)
                  </span>
                </div>

                <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4 space-y-1">
                  <span className="text-[10px] font-semibold uppercase text-[#718078] dark:text-[#9BB1A7] block">
                    Paid to Contractors
                  </span>
                  <div className="text-base font-bold font-mono tabular-nums text-[#062B23] dark:text-[#68B696]">
                    {formatCrores(billMetrics.totalPaidNet)}
                  </div>
                  <span className="text-[10px] text-[#718078] dark:text-[#9BB1A7]">
                    Disbursed via RTGS
                  </span>
                </div>

                <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4 space-y-1">
                  <span className="text-[10px] font-semibold uppercase text-[#718078] dark:text-[#9BB1A7] block">
                    Retention Funds Held
                  </span>
                  <div className="text-base font-bold font-mono tabular-nums text-[#DC5555]">
                    {formatCrores(billMetrics.totalRetention)}
                  </div>
                  <span className="text-[10px] text-[#718078] dark:text-[#9BB1A7]">
                    {activeTerms.retentionPct}% Contract Holdback
                  </span>
                </div>

                <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4 space-y-1">
                  <span className="text-[10px] font-semibold uppercase text-[#718078] dark:text-[#9BB1A7] block">
                    Mobilisation Adv. Balance
                  </span>
                  <div className="text-base font-bold font-mono tabular-nums text-[#D69A28]">
                    {formatCrores(billMetrics.mobAdvanceBalance)}
                  </div>
                  <span className="text-[10px] text-[#718078] dark:text-[#9BB1A7]">
                    Unrecovered Advance
                  </span>
                </div>

                <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4 space-y-1">
                  <span className="text-[10px] font-semibold uppercase text-[#718078] dark:text-[#9BB1A7] block">
                    Outstanding Payables
                  </span>
                  <div className="text-base font-bold font-mono tabular-nums text-[#B99A65]">
                    {formatCrores(billMetrics.totalOutstandingNet)}
                  </div>
                  <span className="text-[10px] text-[#718078] dark:text-[#9BB1A7]">
                    Net Awaiting RTGS
                  </span>
                </div>
              </div>

              {/* Charts Row */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2 bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase text-[#26352F] dark:text-[#F0ECE3] flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-[#27865A]" />
                      <span>Cash Flow Cumulative Outturn S-Curve</span>
                    </h3>
                    <span className="px-2 py-0.5 rounded border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#F8F5EF] dark:bg-[#133A2F] text-[10px] font-mono text-[#718078] dark:text-[#9BB1A7]">
                      Monthly ₹ Crores
                    </span>
                  </div>
                  <div className="h-64">
                    <canvas ref={cashflowCanvasRef} />
                  </div>
                </div>

                <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase text-[#26352F] dark:text-[#F0ECE3]">
                      Budget Category Allocation
                    </h3>
                    <span className="px-2 py-0.5 rounded border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#F8F5EF] dark:bg-[#133A2F] text-[10px] font-mono text-[#718078] dark:text-[#9BB1A7]">
                      ₹ Lakhs
                    </span>
                  </div>
                  <div className="h-64">
                    <canvas ref={allocationCanvasRef} />
                  </div>
                </div>
              </div>

              {/* Contractor Billing Summary Register */}
              <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold text-[#26352F] dark:text-[#F0ECE3]">
                    Contractor Billing Summary Register
                  </h3>
                  <span className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                    Live Indian Trade Subcontracts ({projectWOs.length})
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[10px] uppercase text-[#718078] dark:text-[#9BB1A7]">
                        <th className="py-2.5 px-4">Contractor &amp; Scope</th>
                        <th className="py-2.5 px-4">GSTIN</th>
                        <th className="py-2.5 px-4 text-right">Order Value</th>
                        <th className="py-2.5 px-4 text-right">Cumulative Certified</th>
                        <th className="py-2.5 px-4 text-right">Retention (10%)</th>
                        <th className="py-2.5 px-4 text-right">Net Paid Est.</th>
                        <th className="py-2.5 px-4 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                      {projectWOs.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-xs text-[#718078] dark:text-[#9BB1A7]">
                            No active subcontract work orders for {activeProject.code}. Issue a Work Order in Tab 5.
                          </td>
                        </tr>
                      ) : (
                        projectWOs.map((w) => {
                          const ret = Math.round((w.certifiedToDate * (w.retentionPct ?? 10)) / 100);
                          const netEst = Math.max(0, w.certifiedToDate - ret);
                          return (
                            <tr key={w.id} className="hover:bg-[#F8F5EF]/35 dark:hover:bg-[#133A2F]/50">
                              <td className="py-3 px-4">
                                <div className="font-semibold text-[#26352F] dark:text-[#F0ECE3]">
                                  {w.contractorName}
                                </div>
                                <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                                  {w.scope}
                                </div>
                              </td>
                              <td className="py-3 px-4 font-mono text-[11px] text-[#B99A65]">{w.gstin}</td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums">
                                {formatINR(w.contractValue)}
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums text-[#27865A] font-semibold">
                                {formatINR(w.certifiedToDate)}
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums text-[#DC5555]">
                                {formatINR(ret)}
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums font-bold">
                                {formatINR(netEst)}
                              </td>
                              <td className="py-3 px-4 text-center">
                                <span className="px-2 py-0.5 rounded border border-[#27865A]/30 bg-[#27865A]/10 text-[#27865A] text-[10px] font-semibold uppercase">
                                  {w.status}
                                </span>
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

          {/* ================= 2. CONTRACTOR RA / IPC BILLS ================= */}
          {activeTab === 'tab-contractor-bills' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#26352F] dark:text-[#F0ECE3]">
                    Contractor RA Bills &amp; Payment Applications
                  </h2>
                  <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                    Running Account (RA) claims, IPC certificates, 10% retention, 18% GST (9% CGST + 9% SGST) &amp; 2% TDS u/s 194C
                  </p>
                </div>
                <button
                  onClick={() => setShowNewBillModal(true)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Raise New RA / IPC Claim</span>
                </button>
              </div>

              <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[10px] uppercase text-[#718078] dark:text-[#9BB1A7]">
                        <th className="py-2.5 px-3">Bill Ref #</th>
                        <th className="py-2.5 px-3">Contractor &amp; GSTIN</th>
                        <th className="py-2.5 px-3">Period End</th>
                        <th className="py-2.5 px-3 text-right">Gross Work Done</th>
                        <th className="py-2.5 px-3 text-right">Retention</th>
                        <th className="py-2.5 px-3 text-right">Adv. Recovery</th>
                        <th className="py-2.5 px-3 text-right">18% GST</th>
                        <th className="py-2.5 px-3 text-right">2% TDS 194C</th>
                        <th className="py-2.5 px-3 text-right">Net Payable</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3 text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                      {projectBills.length === 0 ? (
                        <tr>
                          <td colSpan={11} className="py-8 text-center text-xs text-[#718078] dark:text-[#9BB1A7]">
                            No RA bills raised yet for {activeProject.code}. Click “Raise New RA / IPC Claim” above.
                          </td>
                        </tr>
                      ) : (
                        projectBills.map((b) => {
                          const c = computeBillBreakdown(b);
                          const isPaid = b.status === 'Certified & Paid';
                          return (
                            <tr key={b.id} className="hover:bg-[#F8F5EF]/35 dark:hover:bg-[#133A2F]/50">
                              <td className="py-3 px-3 font-mono font-bold text-[#062B23] dark:text-[#68B696]">
                                {b.billNumber}
                              </td>
                              <td className="py-3 px-3">
                                <div className="font-medium text-[#26352F] dark:text-[#F0ECE3]">
                                  {b.contractorName || 'Primary Civil Contractor'}
                                </div>
                                <div className="text-[10px] font-mono text-[#718078] dark:text-[#9BB1A7]">
                                  {b.gstin || '27AAACS9912K1Z3'}
                                </div>
                              </td>
                              <td className="py-3 px-3 font-mono text-[#718078] dark:text-[#9BB1A7]">{b.periodEnd}</td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums font-medium">
                                {formatINR(b.grossValue)}
                              </td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums text-[#DC5555]">
                                -{formatINR(c.retention)}
                              </td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums text-[#D69A28]">
                                -{formatINR(c.advRec)}
                              </td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums text-[#27865A]">
                                +{formatINR(c.gst)}
                              </td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums text-[#B99A65]">
                                -{formatINR(c.tds)}
                              </td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-[#27865A]">
                                {formatINR(c.netPayable)}
                              </td>
                              <td className="py-3 px-3">
                                <button
                                  onClick={() => {
                                    const nextStatus: RABill['status'] =
                                      b.status === 'Under QS Verification'
                                        ? 'Certified - Awaiting Payment'
                                        : b.status === 'Certified - Awaiting Payment'
                                        ? 'Certified & Paid'
                                        : 'Certified & Paid';
                                    certifyRABill(b.id, nextStatus);
                                    showNotice(`${b.billNumber} status updated to ${nextStatus}.`);
                                  }}
                                  className={`px-2 py-0.5 rounded border text-[10px] font-semibold cursor-pointer ${
                                    isPaid
                                      ? 'border-[#27865A]/30 bg-[#27865A]/10 text-[#27865A]'
                                      : 'border-[#D69A28]/30 bg-[#D69A28]/10 text-[#D69A28]'
                                  }`}
                                >
                                  {b.status}
                                </button>
                              </td>
                              <td className="py-3 px-3 text-center">
                                <button
                                  onClick={() => {
                                    deleteRABill(b.id);
                                    showNotice(`Removed RA claim ${b.billNumber}.`, 'warn');
                                  }}
                                  title="Delete RA Bill"
                                  className="p-1 text-[#DC5555] hover:bg-[#DC5555]/10 rounded cursor-pointer"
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

          {/* ================= 3. DIGITAL MEASUREMENT BOOK (MB) ================= */}
          {activeTab === 'tab-mb-book' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#26352F] dark:text-[#F0ECE3]">
                    Digital Measurement Book (IS 1200 MB Register)
                  </h2>
                  <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                    Itemized Nos × L × W × H measurements linked to Tower, Floor, Grid Zone &amp; QA WIR Inspection Refs
                  </p>
                </div>
                <button
                  onClick={() => setShowNewMBModal(true)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Log New Measurement</span>
                </button>
              </div>

              <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[10px] uppercase text-[#718078] dark:text-[#9BB1A7]">
                        <th className="py-2.5 px-3">MB Sheet # / BOQ</th>
                        <th className="py-2.5 px-3">Location / Grid Zone</th>
                        <th className="py-2.5 px-3">BOQ Item Description</th>
                        <th className="py-2.5 px-3 text-right">Nos</th>
                        <th className="py-2.5 px-3 text-right">Length (m)</th>
                        <th className="py-2.5 px-3 text-right">Width (m)</th>
                        <th className="py-2.5 px-3 text-right">Height (m)</th>
                        <th className="py-2.5 px-3 text-right">Calculated Qty</th>
                        <th className="py-2.5 px-3">WIR Inspection Ref</th>
                        <th className="py-2.5 px-3 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                      {projectMB.length === 0 ? (
                        <tr>
                          <td colSpan={10} className="py-8 text-center text-xs text-[#718078] dark:text-[#9BB1A7]">
                            No digital MB entries logged for {activeProject.code}.
                          </td>
                        </tr>
                      ) : (
                        projectMB.map((m) => {
                          const qty = m.nos * m.length * (m.width || 1) * (m.height || 1);
                          return (
                            <tr key={m.id} className="hover:bg-[#F8F5EF]/35 dark:hover:bg-[#133A2F]/50">
                              <td className="py-3 px-3">
                                <div className="font-mono font-semibold text-[#B99A65]">{m.mbNumber}</div>
                                <div className="font-mono text-[10px] text-[#718078] dark:text-[#9BB1A7]">{m.boqCode}</div>
                              </td>
                              <td className="py-3 px-3 text-[#26352F] dark:text-[#F0ECE3]">
                                {m.locationGrid || `${activeProject.shortName} · Site Grid`}
                              </td>
                              <td className="py-3 px-3 font-medium">{m.description}</td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums">{m.nos}</td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums">{m.length}</td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums">{m.width}</td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums">{m.height}</td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-[#27865A]">
                                {qty.toFixed(2)} {m.unit}
                              </td>
                              <td className="py-3 px-3 font-mono text-[11px] text-[#27865A]">{m.wirRef}</td>
                              <td className="py-3 px-3 text-center">
                                <button
                                  onClick={() => {
                                    deleteMBEntry(m.id);
                                    showNotice(`Deleted MB sheet ${m.mbNumber}.`, 'warn');
                                  }}
                                  className="p-1 text-[#DC5555] hover:bg-[#DC5555]/10 rounded cursor-pointer"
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

          {/* ================= 4. BOQ & REVISION CONTROL ================= */}
          {activeTab === 'tab-boq-master' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#26352F] dark:text-[#F0ECE3]">
                    BOQ Master &amp; Revision Control Engine
                  </h2>
                  <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                    IS 1200 Bill of Quantities baselines, WBS cost codes &amp; executed vs baseline revisions
                  </p>
                </div>
                <button
                  onClick={() => setShowNewBOQModal(true)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add BOQ Line Item</span>
                </button>
              </div>

              <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[10px] uppercase text-[#718078] dark:text-[#9BB1A7]">
                        <th className="py-2.5 px-3">BOQ / IS Code</th>
                        <th className="py-2.5 px-3">Item Description</th>
                        <th className="py-2.5 px-3">Unit</th>
                        <th className="py-2.5 px-3 text-right">Unit Rate (₹)</th>
                        <th className="py-2.5 px-3 text-right">Rev 00 Baseline Qty</th>
                        <th className="py-2.5 px-3 text-right">Executed / Rev 01 Qty</th>
                        <th className="py-2.5 px-3 text-right">Total Budget (₹)</th>
                        <th className="py-2.5 px-3 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                      {projectBOQ.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-8 text-center text-xs text-[#718078] dark:text-[#9BB1A7]">
                            No BOQ lines found for {activeProject.code}. Add a BOQ line above.
                          </td>
                        </tr>
                      ) : (
                        projectBOQ.map((item) => {
                          const total = item.boqQty * item.rate;
                          return (
                            <tr key={item.id} className="hover:bg-[#F8F5EF]/35 dark:hover:bg-[#133A2F]/50">
                              <td className="py-3 px-3">
                                <div className="font-mono font-semibold text-[#B99A65]">{item.boqCode}</div>
                                <div className="font-mono text-[10px] text-[#718078] dark:text-[#9BB1A7]">{item.isCode}</div>
                              </td>
                              <td className="py-3 px-3 font-medium text-[#26352F] dark:text-[#F0ECE3]">
                                {item.description}
                              </td>
                              <td className="py-3 px-3 text-[#718078] dark:text-[#9BB1A7]">{item.unit}</td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums">
                                {formatINR(item.rate)}
                              </td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums text-[#718078] dark:text-[#9BB1A7]">
                                {item.boqQty.toLocaleString('en-IN')}
                              </td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums text-[#D69A28] font-semibold">
                                {item.executedQty.toLocaleString('en-IN')}
                              </td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-[#27865A]">
                                {formatINR(total)}
                              </td>
                              <td className="py-3 px-3 text-center">
                                <button
                                  onClick={() => {
                                    deleteBOQItem(item.id);
                                    showNotice(`Removed BOQ line ${item.boqCode}.`, 'warn');
                                  }}
                                  className="p-1 text-[#DC5555] hover:bg-[#DC5555]/10 rounded cursor-pointer"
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

          {/* ================= 5. WORK ORDERS ================= */}
          {activeTab === 'tab-work-orders' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#26352F] dark:text-[#F0ECE3]">
                    Subcontract Work Orders (WO)
                  </h2>
                  <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                    Contractual terms, material supply split matrices, mobilisation recovery &amp; defect liability period (DLP)
                  </p>
                </div>
                <button
                  onClick={() => setShowNewWOModal(true)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Issue Subcontract Work Order</span>
                </button>
              </div>

              <div className="space-y-3">
                {projectWOs.length === 0 ? (
                  <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-8 text-center text-xs text-[#718078] dark:text-[#9BB1A7]">
                    No work orders issued yet for {activeProject.code}.
                  </div>
                ) : (
                  projectWOs.map((w) => (
                    <div
                      key={w.id}
                      className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E8DFD2] dark:border-[#1C3D34]">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="font-mono text-xs font-bold text-[#B99A65]">{w.woNumber}</span>
                          <span className="font-semibold text-sm text-[#26352F] dark:text-[#F0ECE3]">
                            {w.contractorName}
                          </span>
                          <span className="px-2 py-0.5 rounded border border-[#27865A]/30 bg-[#27865A]/10 text-[#27865A] text-[10px] font-semibold uppercase">
                            {w.status}
                          </span>
                        </div>
                        <div className="text-xs font-mono">
                          Order Value:{' '}
                          <strong className="text-sm text-[#062B23] dark:text-[#68B696]">
                            {formatINR(w.contractValue)}
                          </strong>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs bg-[#F8F5EF]/60 dark:bg-[#133A2F] p-3.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34]">
                        <div>
                          <span className="text-[10px] uppercase font-semibold text-[#718078] dark:text-[#9BB1A7] block">
                            Package Scope
                          </span>
                          <p className="font-medium text-[#26352F] dark:text-[#F0ECE3] mt-0.5">{w.scope}</p>
                        </div>
                        <div>
                          <span className="text-[10px] uppercase font-semibold text-[#718078] dark:text-[#9BB1A7] block">
                            Measurement Norm
                          </span>
                          <p className="font-medium text-[#26352F] dark:text-[#F0ECE3] mt-0.5">
                            {w.measurementStandard || 'IS 1200 / Standard GCC Specs'}
                          </p>
                        </div>
                        <div>
                          <span className="text-[10px] uppercase font-semibold text-[#718078] dark:text-[#9BB1A7] block">
                            Retention &amp; Advance Terms
                          </span>
                          <p className="font-mono font-medium text-[#26352F] dark:text-[#F0ECE3] mt-0.5">
                            {w.retentionPct ?? 10}% Ret | {w.mobAdvancePct ?? 10}% Mob Adv
                          </p>
                        </div>
                        <div>
                          <span className="text-[10px] uppercase font-semibold text-[#718078] dark:text-[#9BB1A7] block">
                            Certified To Date
                          </span>
                          <p className="font-mono font-bold text-[#27865A] mt-0.5">
                            {formatINR(w.certifiedToDate)}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* ================= 6. EXTRA ITEMS & VARIATIONS ================= */}
          {activeTab === 'tab-extra-items' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#26352F] dark:text-[#F0ECE3]">
                    Extra Items &amp; DSR Rate Analysis Engine
                  </h2>
                  <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                    Derive non-BOQ variation rates: Material + Labour + Plant/Equip + 15% Overheads &amp; Profit (OH&amp;P)
                  </p>
                </div>
                <button
                  onClick={() => setShowNewExtraModal(true)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Log New Extra Item / Variation</span>
                </button>
              </div>

              <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[10px] uppercase text-[#718078] dark:text-[#9BB1A7]">
                        <th className="py-2.5 px-3">Item Ref #</th>
                        <th className="py-2.5 px-3">Item Description</th>
                        <th className="py-2.5 px-3 text-right">Material Cost</th>
                        <th className="py-2.5 px-3 text-right">Labour Cost</th>
                        <th className="py-2.5 px-3 text-right">Plant / Equip</th>
                        <th className="py-2.5 px-3 text-right">OH&amp;P</th>
                        <th className="py-2.5 px-3 text-right">Approved Rate</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                      {projectExtra.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="py-8 text-center text-xs text-[#718078] dark:text-[#9BB1A7]">
                            No extra item rate analyses logged for {activeProject.code}.
                          </td>
                        </tr>
                      ) : (
                        projectExtra.map((ei) => {
                          const base = ei.materialCost + ei.labourCost + ei.plantCost;
                          const ohp = Math.round((base * ei.overheadProfitPct) / 100);
                          return (
                            <tr key={ei.id} className="hover:bg-[#F8F5EF]/35 dark:hover:bg-[#133A2F]/50">
                              <td className="py-3 px-3 font-mono font-semibold text-[#B99A65]">{ei.itemCode}</td>
                              <td className="py-3 px-3 font-medium">
                                {ei.description} <span className="text-[#718078] dark:text-[#9BB1A7]">({ei.unit})</span>
                              </td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums">{formatINR(ei.materialCost)}</td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums">{formatINR(ei.labourCost)}</td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums">{formatINR(ei.plantCost)}</td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums text-[#D69A28]">
                                {formatINR(ohp)} ({ei.overheadProfitPct}%)
                              </td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-[#27865A]">
                                {formatINR(base + ohp)}
                              </td>
                              <td className="py-3 px-3">
                                <span
                                  className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${
                                    ei.status === 'Approved'
                                      ? 'border-[#27865A]/30 bg-[#27865A]/10 text-[#27865A]'
                                      : 'border-[#D69A28]/30 bg-[#D69A28]/10 text-[#D69A28]'
                                  }`}
                                >
                                  {ei.status}
                                </span>
                              </td>
                              <td className="py-3 px-3 text-center">
                                <button
                                  onClick={() => {
                                    deleteExtraItem(ei.id);
                                    showNotice(`Removed Extra Item ${ei.itemCode}.`, 'warn');
                                  }}
                                  className="p-1 text-[#DC5555] hover:bg-[#DC5555]/10 rounded cursor-pointer"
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

          {/* ================= 7. MATERIAL & ADVANCE RECOVERY ================= */}
          {activeTab === 'tab-material-recovery' && (
            <div className="space-y-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#26352F] dark:text-[#F0ECE3]">
                  Material Reconciliation &amp; Advance Recovery Ledger
                </h2>
                <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                  Tracking Client-supplied Fe 550D TMT Rebar / M50 RMC Concrete issuance vs theoretical IS 1200 consumption &amp; excess wastage recovery
                </p>
              </div>

              <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#E8DFD2] dark:border-[#1C3D34] bg-[#F8F5EF]/60 dark:bg-[#133A2F] font-semibold text-xs">
                  Material Issuance &amp; Over-Consumption Recovery Summary
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-[#F8F5EF]/40 dark:bg-[#133A2F]/60 border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[10px] uppercase text-[#718078] dark:text-[#9BB1A7]">
                        <th className="py-2.5 px-4">Material Category</th>
                        <th className="py-2.5 px-4 text-right">Total Issued Qty</th>
                        <th className="py-2.5 px-4 text-right">Theoretical Consumption</th>
                        <th className="py-2.5 px-4 text-right">Allowable Wastage Norm</th>
                        <th className="py-2.5 px-4 text-right">Excess Consumption</th>
                        <th className="py-2.5 px-4 text-right">Recovery Rate (₹)</th>
                        <th className="py-2.5 px-4 text-right">Deduction Value (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                      {(projectWaste.length > 0
                        ? projectWaste
                        : [
                            {
                              id: 'WST-DEF-1',
                              projectId: activeProject.id,
                              material: 'Fe 550D CRS TMT Rebar (IS 1786)',
                              unit: 'MT',
                              theoreticalQty: 410,
                              actualIssuedQty: 422,
                              allowedWastePct: 2.5,
                              qaCubeOrTestStatus: 'IS 1786 Mill TC Verified',
                            },
                            {
                              id: 'WST-DEF-2',
                              projectId: activeProject.id,
                              material: 'M50 Ready-Mix Concrete (IS 456)',
                              unit: 'm³',
                              theoreticalQty: 2650,
                              actualIssuedQty: 2690,
                              allowedWastePct: 2.0,
                              qaCubeOrTestStatus: 'IS 516 28-Day NABL Pass',
                            },
                          ]
                      ).map((w) => {
                        const allowableQty = (w.theoreticalQty * w.allowedWastePct) / 100;
                        const maxPermitted = w.theoreticalQty + allowableQty;
                        const excess = Math.max(0, w.actualIssuedQty - maxPermitted);
                        const recRate = w.material.toLowerCase().includes('rebar') || w.material.toLowerCase().includes('steel')
                          ? 74500
                          : w.material.toLowerCase().includes('marble')
                          ? 6850
                          : 8450;
                        const deduction = Math.round(excess * recRate);
                        return (
                          <tr key={w.id} className="hover:bg-[#F8F5EF]/35 dark:hover:bg-[#133A2F]/50">
                            <td className="py-3 px-4">
                              <div className="font-medium text-[#26352F] dark:text-[#F0ECE3]">{w.material}</div>
                              <div className="text-[10px] text-[#718078] dark:text-[#9BB1A7]">{w.qaCubeOrTestStatus}</div>
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums">
                              {w.actualIssuedQty.toLocaleString('en-IN')} {w.unit}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums">
                              {w.theoreticalQty.toLocaleString('en-IN')} {w.unit}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-[#27865A]">
                              {allowableQty.toFixed(2)} {w.unit} ({w.allowedWastePct}%)
                            </td>
                            <td
                              className={`py-3 px-4 text-right font-mono tabular-nums font-semibold ${
                                excess > 0 ? 'text-[#DC5555]' : 'text-[#27865A]'
                              }`}
                            >
                              {excess.toFixed(2)} {w.unit}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums">
                              {formatINR(recRate)} / {w.unit}
                            </td>
                            <td
                              className={`py-3 px-4 text-right font-mono tabular-nums font-bold ${
                                deduction > 0 ? 'text-[#DC5555]' : 'text-[#27865A]'
                              }`}
                            >
                              {formatINR(deduction)}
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

          {/* ================= 8. DEDUCTIONS & BILL ABSTRACT ================= */}
          {activeTab === 'tab-deductions-engine' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#26352F] dark:text-[#F0ECE3]">
                    Deductions Engine &amp; RA Bill Abstract Configurator
                  </h2>
                  <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                    Configurable parameters for Retention Holdback, Mobilisation Advance, 1% BOCW Labour Cess, 2% TDS 194C &amp; 18% GST
                  </p>
                </div>
                <button
                  onClick={() => {
                    updateContractCommercialTerms(activeProject.id, {
                      ...activeTerms,
                      retentionPct: deductionsDraft.retentionPct,
                      gstPct: deductionsDraft.gstPct,
                      tdsPct: deductionsDraft.tdsPct,
                      bocwCessPct: deductionsDraft.bocwCessPct,
                      mosCreditPct: deductionsDraft.mosCreditPct,
                    });
                    showNotice(`Saved Deduction & Statutory Rates for ${activeProject.code}.`);
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Save Abstract Rules to Project</span>
                </button>
              </div>

              <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div>
                    <label className="block font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                      Standard Retention Holdback (%)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={deductionsDraft.retentionPct}
                      onChange={(e) =>
                        setDeductionsDraft({ ...deductionsDraft, retentionPct: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                      Mobilisation Advance Amortization (%)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={deductionsDraft.mobAdvAmortPct}
                      onChange={(e) =>
                        setDeductionsDraft({ ...deductionsDraft, mobAdvAmortPct: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                      BOCW Building Labour Welfare Cess (%)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={deductionsDraft.bocwCessPct}
                      onChange={(e) =>
                        setDeductionsDraft({ ...deductionsDraft, bocwCessPct: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                      Works Contract GST (9% CGST + 9% SGST) (%)
                    </label>
                    <input
                      type="number"
                      step="1"
                      value={deductionsDraft.gstPct}
                      onChange={(e) =>
                        setDeductionsDraft({ ...deductionsDraft, gstPct: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                      Income Tax TDS u/s 194C (%)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={deductionsDraft.tdsPct}
                      onChange={(e) =>
                        setDeductionsDraft({ ...deductionsDraft, tdsPct: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                      Materials on Site (MOS) Secured Advance (%)
                    </label>
                    <input
                      type="number"
                      step="5"
                      value={deductionsDraft.mosCreditPct}
                      onChange={(e) =>
                        setDeductionsDraft({ ...deductionsDraft, mosCreditPct: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                    />
                  </div>
                </div>

                <div className="p-4 rounded-lg bg-[#F8F5EF]/70 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono space-y-2">
                  <div className="font-bold text-[#062B23] dark:text-[#68B696]">
                    Formula Abstract: Net Certified = Gross Claim − Retention ({deductionsDraft.retentionPct}%) − Adv. Rec ({deductionsDraft.mobAdvAmortPct}%) − Material Backcharges + MOS Credit ({deductionsDraft.mosCreditPct}%) + {deductionsDraft.gstPct}% GST − {deductionsDraft.tdsPct}% TDS 194C − {deductionsDraft.bocwCessPct}% BOCW Cess
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-3 pt-2 border-t border-[#E8DFD2] dark:border-[#1C3D34] text-[11px]">
                    <div>
                      <span className="text-[#718078] dark:text-[#9BB1A7] block">Sample Gross (₹1 Cr)</span>
                      <strong>{formatINR(simAbstract.gross)}</strong>
                    </div>
                    <div>
                      <span className="text-[#718078] dark:text-[#9BB1A7] block">Ret + Adv + Backcharge</span>
                      <strong className="text-[#DC5555]">
                        -{formatINR(simAbstract.ret + simAbstract.adv + simAbstract.backcharge)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[#718078] dark:text-[#9BB1A7] block">MOS Secured Advance</span>
                      <strong className="text-[#27865A]">+{formatINR(simAbstract.mos)}</strong>
                    </div>
                    <div>
                      <span className="text-[#718078] dark:text-[#9BB1A7] block">
                        CGST + SGST ({deductionsDraft.gstPct}%)
                      </span>
                      <strong className="text-[#27865A]">+{formatINR(simAbstract.gst)}</strong>
                    </div>
                    <div>
                      <span className="text-[#718078] dark:text-[#9BB1A7] block">
                        Net Bank RTGS (post TDS &amp; BOCW)
                      </span>
                      <strong className="text-[#062B23] dark:text-[#68B696]">{formatINR(simAbstract.net)}</strong>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================= 9. 8-STEP APPROVAL MATRIX ================= */}
          {activeTab === 'tab-approval-workflow' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#26352F] dark:text-[#F0ECE3]">
                    8-Step Certification &amp; Approval Workflow Matrix
                  </h2>
                  <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                    Sequential Indian RA Bill / IPC sign-off matrix across Site QS, PM Operations, QA Lab, PMC, Tax Audit &amp; CFO RTGS Release
                  </p>
                </div>
                {projectBills.length > 0 && (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-[#718078] dark:text-[#9BB1A7]">Active Bill:</span>
                    <select
                      value={activeApprovalBill?.id || ''}
                      onChange={(e) => setSelectedApprovalBillId(e.target.value)}
                      className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono font-semibold"
                    >
                      {projectBills.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.billNumber} · {b.contractorName || 'Trade Package'} (Step {b.approvalStep ?? (b.status === 'Certified & Paid' ? 8 : 5)}/8)
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 text-xs">
                {APPROVAL_STEPS.map((st) => {
                  const currentStep =
                    activeApprovalBill?.approvalStep ??
                    (activeApprovalBill?.status === 'Certified & Paid' ? 8 : 5);
                  const isCompleted = currentStep >= st.step;
                  const isCurrent = currentStep + 1 === st.step;
                  return (
                    <div
                      key={st.step}
                      className={`rounded-xl border p-4 space-y-2 transition ${
                        isCompleted
                          ? 'bg-[#27865A]/10 border-[#27865A]/30'
                          : isCurrent
                          ? 'bg-[#D69A28]/10 border-[#D69A28]/35'
                          : 'bg-white dark:bg-[#0D2620] border-[#E8DFD2] dark:border-[#1C3D34]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-[10px] font-mono uppercase font-semibold ${
                            isCompleted
                              ? 'text-[#27865A]'
                              : isCurrent
                              ? 'text-[#D69A28]'
                              : 'text-[#718078] dark:text-[#9BB1A7]'
                          }`}
                        >
                          {st.tag}
                        </span>
                        <span className="font-mono text-[10px] font-bold">
                          {isCompleted ? 'SIGNED' : isCurrent ? 'ACTIVE' : 'QUEUED'}
                        </span>
                      </div>
                      <div className="font-bold text-[#26352F] dark:text-[#F0ECE3]">{st.role}</div>
                      <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">{st.detail}</div>
                      {activeApprovalBill && !isCompleted && (
                        <button
                          onClick={() => {
                            advanceRABillApprovalStep(activeApprovalBill.id, st.step);
                            showNotice(`Signed ${st.tag} for ${activeApprovalBill.billNumber}.`);
                          }}
                          className="mt-1 px-2.5 py-1 rounded bg-[#062B23] text-white text-[10px] font-semibold cursor-pointer"
                        >
                          Approve Step {st.step}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ================= 10. PAYMENT & SUB LEDGER ================= */}
          {activeTab === 'tab-payment-ledger' && (
            <div className="space-y-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#26352F] dark:text-[#F0ECE3]">
                  Payment Register &amp; Contractor Sub-Ledger
                </h2>
                <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                  Certified RA bills, RERA Escrow RTGS / NEFT UTR transaction tracking, statutory recoveries &amp; closing payouts
                </p>
              </div>

              <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[10px] uppercase text-[#718078] dark:text-[#9BB1A7]">
                        <th className="py-2.5 px-4">Payment UTR / Bill Ref</th>
                        <th className="py-2.5 px-4">Contractor Name</th>
                        <th className="py-2.5 px-4">Disbursement Date</th>
                        <th className="py-2.5 px-4 text-right">Gross Certified</th>
                        <th className="py-2.5 px-4 text-right">Recoveries (Ret+Adv+TDS)</th>
                        <th className="py-2.5 px-4 text-right">Net Bank Release (₹)</th>
                        <th className="py-2.5 px-4">Escrow Bank / Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                      {projectBills.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-xs text-[#718078] dark:text-[#9BB1A7]">
                            No ledger disbursements recorded yet for {activeProject.code}.
                          </td>
                        </tr>
                      ) : (
                        projectBills.map((b) => {
                          const c = computeBillBreakdown(b);
                          const isPaid = b.status === 'Certified & Paid';
                          const totalRecoveries = c.retention + c.advRec + c.tds;
                          return (
                            <tr key={b.id} className="hover:bg-[#F8F5EF]/35 dark:hover:bg-[#133A2F]/50">
                              <td className="py-3 px-4">
                                <div className="font-mono font-semibold text-[#27865A]">
                                  {b.utrNumber || `UTR-HDFC-${b.billNumber}`}
                                </div>
                                <div className="font-mono text-[10px] text-[#718078] dark:text-[#9BB1A7]">{b.billNumber}</div>
                              </td>
                              <td className="py-3 px-4 font-medium">{b.contractorName || 'Primary Contractor'}</td>
                              <td className="py-3 px-4 font-mono text-[#718078] dark:text-[#9BB1A7]">{b.periodEnd}</td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums">
                                {formatINR(b.grossValue)}
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums text-[#DC5555]">
                                -{formatINR(totalRecoveries)}
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[#27865A]">
                                {formatINR(c.netPayable)}
                              </td>
                              <td className="py-3 px-4">
                                <span
                                  className={`font-medium ${
                                    isPaid ? 'text-[#27865A]' : 'text-[#D69A28]'
                                  }`}
                                >
                                  {isPaid ? `Disbursed (${b.bankName || 'HDFC RERA Escrow'})` : `Scheduled (${b.bankName || 'HDFC Escrow'})`}
                                </span>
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

          {/* ================= 11. COST-TO-COMPLETE & S-CURVE ================= */}
          {activeTab === 'tab-cost-complete' && (
            <div className="space-y-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#26352F] dark:text-[#F0ECE3]">
                  Cost-to-Complete &amp; Physical vs Financial Analytics
                </h2>
                <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                  Contract Baseline → Certified Work → Uncertified Cost Balance → Forecast Estimate at Completion (EAC)
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4 space-y-1">
                  <span className="text-[10px] uppercase font-semibold text-[#718078] dark:text-[#9BB1A7]">
                    Approved Contract Baseline
                  </span>
                  <div className="text-lg font-bold font-mono tabular-nums">
                    {formatCrores(billMetrics.contractBaseline)}
                  </div>
                  <div className="text-[10px] font-mono text-[#718078] dark:text-[#9BB1A7]">
                    {formatINR(billMetrics.contractBaseline)}
                  </div>
                </div>

                <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4 space-y-1">
                  <span className="text-[10px] uppercase font-semibold text-[#718078] dark:text-[#9BB1A7]">
                    Financial Execution %
                  </span>
                  <div className="text-lg font-bold font-mono tabular-nums text-[#27865A]">
                    {billMetrics.execPct.toFixed(1)}%
                  </div>
                  <div className="text-[10px] text-[#718078] dark:text-[#9BB1A7]">
                    Physical Progress: {activeProject.progress}%
                  </div>
                </div>

                <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4 space-y-1">
                  <span className="text-[10px] uppercase font-semibold text-[#718078] dark:text-[#9BB1A7]">
                    Uncertified Balance-to-Complete
                  </span>
                  <div className="text-lg font-bold font-mono tabular-nums text-[#B99A65]">
                    {formatCrores(Math.max(0, billMetrics.contractBaseline - billMetrics.grossCertified))}
                  </div>
                  <div className="text-[10px] text-[#718078] dark:text-[#9BB1A7]">Remaining Contract Value</div>
                </div>

                <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4 space-y-1">
                  <span className="text-[10px] uppercase font-semibold text-[#718078] dark:text-[#9BB1A7]">
                    Forecast Cost at Completion (EAC)
                  </span>
                  <div className="text-lg font-bold font-mono tabular-nums text-[#D69A28]">
                    {formatCrores(billMetrics.contractBaseline)}
                  </div>
                  <div className="text-[10px] text-[#718078] dark:text-[#9BB1A7]">Within Approved Baseline</div>
                </div>
              </div>

              <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#E8DFD2] dark:border-[#1C3D34] font-semibold text-xs">
                  Monthly S-Curve Earned Value vs Actual Outflow ({activeProject.code})
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[10px] uppercase text-[#718078] dark:text-[#9BB1A7]">
                        <th className="py-2.5 px-4">Milestone Period</th>
                        <th className="py-2.5 px-4 text-right">Planned Physical %</th>
                        <th className="py-2.5 px-4 text-right">Earned Physical %</th>
                        <th className="py-2.5 px-4 text-right">Planned Cost (₹ Cr)</th>
                        <th className="py-2.5 px-4 text-right">Actual Outflow (₹ Cr)</th>
                        <th className="py-2.5 px-4 text-right">Variance (₹ Cr)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                      {activeProject.sCurveMonthly.map((row) => {
                        const variance = row.plannedCostCr - row.actualCostCr;
                        return (
                          <tr key={row.month} className="hover:bg-[#F8F5EF]/35 dark:hover:bg-[#133A2F]/50">
                            <td className="py-3 px-4 font-mono font-semibold">{row.month}</td>
                            <td className="py-3 px-4 text-right font-mono">{row.plannedPct}%</td>
                            <td className="py-3 px-4 text-right font-mono text-[#27865A] font-semibold">
                              {row.earnedPct}%
                            </td>
                            <td className="py-3 px-4 text-right font-mono">₹{row.plannedCostCr.toFixed(2)} Cr</td>
                            <td className="py-3 px-4 text-right font-mono">₹{row.actualCostCr.toFixed(2)} Cr</td>
                            <td
                              className={`py-3 px-4 text-right font-mono font-bold ${
                                variance >= 0 ? 'text-[#27865A]' : 'text-[#DC5555]'
                              }`}
                            >
                              {variance >= 0 ? '+' : ''}₹{variance.toFixed(2)} Cr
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

          {/* ================= 12. PROCUREMENT -> ACCOUNTS ================= */}
          {activeTab === 'tab-procurement-integration' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#26352F] dark:text-[#F0ECE3]">
                    Integrated Procurement → Accounts Payable Hub
                  </h2>
                  <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                    Direct 3-way match link between Goods Receipt Notes (GRN), Purchase Orders &amp; Supplier GST Tax Invoices
                  </p>
                </div>
                <button
                  onClick={() => setShowNewAPModal(true)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Post Supplier Invoice from GRN</span>
                </button>
              </div>

              <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#E8DFD2] dark:border-[#1C3D34] bg-[#F8F5EF]/60 dark:bg-[#133A2F] font-semibold text-xs">
                  Supplier GRNs &amp; Accounts Payable Ledger Posting
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-[#F8F5EF]/40 dark:bg-[#133A2F]/60 border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[10px] uppercase text-[#718078] dark:text-[#9BB1A7]">
                        <th className="py-2.5 px-4">GRN #</th>
                        <th className="py-2.5 px-4">Supplier Name</th>
                        <th className="py-2.5 px-4">Item Received</th>
                        <th className="py-2.5 px-4 text-right">Accepted Qty</th>
                        <th className="py-2.5 px-4 text-right">Invoice Gross (incl 18% GST)</th>
                        <th className="py-2.5 px-4">Accounts Status (Click to Toggle)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                      {projectAPInvoices.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-xs text-[#718078] dark:text-[#9BB1A7]">
                            No supplier invoices posted from GRNs yet ({projectGRNs.length} GRNs recorded in site store).
                          </td>
                        </tr>
                      ) : (
                        projectAPInvoices.map((inv) => {
                          const posted = inv.postingStatus === 'Posted to Accounts Payable';
                          return (
                            <tr key={inv.id} className="hover:bg-[#F8F5EF]/35 dark:hover:bg-[#133A2F]/50">
                              <td className="py-3 px-4 font-mono font-semibold text-[#D69A28]">{inv.grnNumber}</td>
                              <td className="py-3 px-4 font-medium">{inv.supplierName}</td>
                              <td className="py-3 px-4 text-[#718078] dark:text-[#9BB1A7]">{inv.itemDescription}</td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums">
                                {inv.acceptedQty.toLocaleString('en-IN')} {inv.unit || 'Units'}
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[#27865A]">
                                {formatINR(inv.invoiceGrossInclGST)}
                              </td>
                              <td className="py-3 px-4">
                                <button
                                  onClick={() => {
                                    toggleSupplierAPStatus(inv.id);
                                    showNotice(`Toggled Accounts Payable posting status for ${inv.grnNumber}.`);
                                  }}
                                  className={`px-2 py-0.5 rounded border text-[10px] font-semibold cursor-pointer ${
                                    posted
                                      ? 'border-[#27865A]/30 bg-[#27865A]/10 text-[#27865A]'
                                      : 'border-[#D69A28]/30 bg-[#D69A28]/10 text-[#D69A28]'
                                  }`}
                                >
                                  {inv.postingStatus}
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

          {/* ================= 13. STATUTORY TAX & GST / TDS ================= */}
          {activeTab === 'tab-tax-register' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#26352F] dark:text-[#F0ECE3]">
                    Statutory Tax, 18% GST &amp; TDS Form 26Q Compliance Register
                  </h2>
                  <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                    Output GST on RA Invoices vs Input Tax Credit (ITC) on Supplier Bills, TDS u/s 194C (2%) &amp; 1% BOCW Labour Cess
                  </p>
                </div>
                <button
                  onClick={() => setShowNewTaxModal(true)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Record GST / TDS Entry</span>
                </button>
              </div>

              <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[10px] uppercase text-[#718078] dark:text-[#9BB1A7]">
                        <th className="py-2.5 px-4">Filing Period</th>
                        <th className="py-2.5 px-4">Statutory Return / Category</th>
                        <th className="py-2.5 px-4 text-right">Output Liability</th>
                        <th className="py-2.5 px-4 text-right">Input Tax Credit (ITC)</th>
                        <th className="py-2.5 px-4 text-right">Net Cash Payable</th>
                        <th className="py-2.5 px-4">Challan Ref</th>
                        <th className="py-2.5 px-4">Filing Status</th>
                        <th className="py-2.5 px-4 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                      {projectGST.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-8 text-center text-xs text-[#718078] dark:text-[#9BB1A7]">
                            No statutory GST / TDS filings recorded for {activeProject.code}.
                          </td>
                        </tr>
                      ) : (
                        projectGST.map((g) => (
                          <tr key={g.id} className="hover:bg-[#F8F5EF]/35 dark:hover:bg-[#133A2F]/50">
                            <td className="py-3 px-4 font-medium">
                              <div>{g.period}</div>
                              <div className="text-[10px] text-[#718078] dark:text-[#9BB1A7]">Due {g.filingDate}</div>
                            </td>
                            <td className="py-3 px-4 font-semibold text-[#B99A65]">{g.returnType}</td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums">
                              {formatINR(g.outputTaxOrLiability)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-[#27865A]">
                              {formatINR(g.itcClaimed)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[#062B23] dark:text-[#68B696]">
                              {formatINR(g.netPayable)}
                            </td>
                            <td className="py-3 px-4 font-mono text-[11px]">{g.challanRef}</td>
                            <td className="py-3 px-4">
                              <span
                                className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${
                                  g.status === 'Filed'
                                    ? 'border-[#27865A]/30 bg-[#27865A]/10 text-[#27865A]'
                                    : 'border-[#D69A28]/30 bg-[#D69A28]/10 text-[#D69A28]'
                                }`}
                              >
                                {g.status}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-center">
                              <button
                                onClick={() => {
                                  deleteGSTReturn(g.id);
                                  showNotice(`Deleted tax record ${g.challanRef}.`, 'warn');
                                }}
                                className="p-1 text-[#DC5555] hover:bg-[#DC5555]/10 rounded cursor-pointer"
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
            </div>
          )}

          {/* ================= 14. FINANCIAL DIRECTORY TREE ================= */}
          {activeTab === 'tab-directory-tree' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#26352F] dark:text-[#F0ECE3]">
                    Project Virtual Financial Directory Tree
                  </h2>
                  <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                    Automated statutory financial folder hierarchy for RERA escrow audits, CA reconciliation &amp; archive backup
                  </p>
                </div>
                <button
                  onClick={handleExportFinanceExcel}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Export Full Financial Archive (Excel)</span>
                </button>
              </div>

              <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-6 font-mono text-xs space-y-4">
                <div className="flex items-center gap-2 text-[#B99A65] font-bold text-sm">
                  <FolderOpen className="w-4 h-4" />
                  <span>[{activeProject.code}_FINANCE_ARCHIVE]</span>
                </div>

                <div className="ml-4 pl-4 border-l border-[#E8DFD2] dark:border-[#1C3D34] space-y-4 font-sans">
                  <div>
                    <div className="font-mono font-bold text-[#26352F] dark:text-[#F0ECE3]">
                      01_Contract_Baseline_and_BOQ ({projectBOQ.length} BOQ lines · {projectWOs.length} Work Orders)
                    </div>
                    <div className="ml-5 mt-1.5 space-y-1 text-[11px] text-[#718078] dark:text-[#9BB1A7] font-mono">
                      <div>Approved_Contract_Agreement_{activeProject.code}_GCC.pdf</div>
                      <div>BOQ_Master_Schedule_IS1200_Rev02.xlsx ({projectBOQ.length} items)</div>
                      {projectWOs.map((w) => (
                        <div key={w.id}>{w.woNumber}_{w.contractorName.replace(/\s+/g, '_')}.pdf</div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="font-mono font-bold text-[#26352F] dark:text-[#F0ECE3]">
                      02_Contractor_RA_Bills_and_Digital_MB ({projectBills.length} RA Bills · {projectMB.length} MB Sheets)
                    </div>
                    <div className="ml-5 mt-1.5 space-y-1 text-[11px] text-[#718078] dark:text-[#9BB1A7] font-mono">
                      {projectBills.map((b) => (
                        <div key={b.id}>
                          Certified_IPC_{b.billNumber}_{b.periodEnd}_{b.status.replace(/\s+/g, '_')}.pdf
                        </div>
                      ))}
                      {projectMB.map((m) => (
                        <div key={m.id}>
                          Digital_MB_{m.mbNumber.replace(/[\s/]+/g, '_')}_{m.boqCode}.xlsx
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="font-mono font-bold text-[#26352F] dark:text-[#F0ECE3]">
                      03_Procurement_Store_GRN_Invoices ({projectAPInvoices.length} AP Invoices)
                    </div>
                    <div className="ml-5 mt-1.5 space-y-1 text-[11px] text-[#718078] dark:text-[#9BB1A7] font-mono">
                      {projectAPInvoices.map((inv) => (
                        <div key={inv.id}>
                          {inv.grnNumber}_{inv.supplierName.replace(/\s+/g, '_')}_TaxInvoice.pdf
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="font-mono font-bold text-[#26352F] dark:text-[#F0ECE3]">
                      04_GST_TDS_194C_and_BOCW_Compliance ({projectGST.length} Statutory Filings)
                    </div>
                    <div className="ml-5 mt-1.5 space-y-1 text-[11px] text-[#718078] dark:text-[#9BB1A7] font-mono">
                      {projectGST.map((g) => (
                        <div key={g.id}>
                          {g.challanRef}_{g.returnType.replace(/[\s/()]+/g, '_')}_{g.status}.pdf
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ================= MODALS ================= */}

      {/* Modal: New Site Profile */}
      {showNewProjModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const newId = createPMOProject({
                name: projForm.name,
                code: projForm.code,
                location: projForm.location,
                region: projForm.city,
                type: projForm.type,
                buaSqM: projForm.buaSqM,
                floors: projForm.floors,
                basements: projForm.basements,
              });
              updateCommercialBudget(newId, {
                contractVal: projForm.contractValINR,
                marginPct: 14,
                contingency: Math.round(projForm.contractValINR * 0.05),
                overhead: Math.round(projForm.contractValINR * 0.04),
              });
              setShowNewProjModal(false);
              showNotice(`Created new project financial profile ${projForm.code.toUpperCase()}.`);
            }}
            className="w-full max-w-md bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3 text-xs"
          >
            <div className="flex justify-between items-center pb-2 border-b border-[#E8DFD2] dark:border-[#1C3D34]">
              <h4 className="font-display font-bold text-sm">Create New Indian Project Finance Profile</h4>
              <button type="button" onClick={() => setShowNewProjModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block mb-1 font-medium">Project Site Name</label>
              <input
                required
                placeholder="e.g. Powai Lakefront Commercial Tower"
                value={projForm.name}
                onChange={(e) => setProjForm({ ...projForm, name: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block mb-1 font-medium">Contract Code</label>
                <input
                  required
                  placeholder="PRJ-MUM-POW-09"
                  value={projForm.code}
                  onChange={(e) => setProjForm({ ...projForm, code: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
              <div>
                <label className="block mb-1 font-medium">City / Region</label>
                <input
                  required
                  value={projForm.city}
                  onChange={(e) => setProjForm({ ...projForm, city: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                />
              </div>
            </div>
            <div>
              <label className="block mb-1 font-medium">Approved Contract Baseline (₹ INR)</label>
              <input
                type="number"
                required
                value={projForm.contractValINR}
                onChange={(e) => setProjForm({ ...projForm, contractValINR: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewProjModal(false)}
                className="px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34]"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#062B23] text-white font-semibold">
                Create Profile
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: New RA Bill */}
      {showNewBillModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addRABill({
                projectId: activeProject.id,
                billNumber: billForm.billNumber,
                contractorName: billForm.contractorName,
                gstin: billForm.gstin,
                periodEnd: billForm.periodEnd,
                grossValue: billForm.grossValue,
                retentionPct: billForm.retentionPct,
                mobAdvanceRecovery: billForm.mobAdvanceRecovery,
                gstPct: billForm.gstPct,
                tdsPct: billForm.tdsPct,
                bankName: billForm.bankName,
                utrNumber: `UTR-PEND-${Math.floor(1000 + Math.random() * 8999)}`,
                approvalStep: 4,
                status: 'Certified - Awaiting Payment',
              });
              setShowNewBillModal(false);
              showNotice(`Issued RA Claim ${billForm.billNumber} with 18% GST & 2% TDS u/s 194C.`);
            }}
            className="w-full max-w-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3 text-xs"
          >
            <div className="flex justify-between items-center pb-2 border-b border-[#E8DFD2] dark:border-[#1C3D34]">
              <h4 className="font-display font-bold text-sm">Raise New RA Bill / IPC Claim</h4>
              <button type="button" onClick={() => setShowNewBillModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block mb-1 font-medium">Contractor / Subcontractor</label>
                <input
                  required
                  value={billForm.contractorName}
                  onChange={(e) => setBillForm({ ...billForm, contractorName: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                />
              </div>
              <div>
                <label className="block mb-1 font-medium">Contractor GSTIN</label>
                <input
                  required
                  value={billForm.gstin}
                  onChange={(e) => setBillForm({ ...billForm, gstin: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
              <div>
                <label className="block mb-1 font-medium">Bill Reference #</label>
                <input
                  required
                  value={billForm.billNumber}
                  onChange={(e) => setBillForm({ ...billForm, billNumber: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
              <div>
                <label className="block mb-1 font-medium">Gross Work Value (₹ INR)</label>
                <input
                  type="number"
                  required
                  value={billForm.grossValue}
                  onChange={(e) => setBillForm({ ...billForm, grossValue: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
              <div>
                <label className="block mb-1 font-medium">Retention (%)</label>
                <input
                  type="number"
                  value={billForm.retentionPct}
                  onChange={(e) => setBillForm({ ...billForm, retentionPct: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
              <div>
                <label className="block mb-1 font-medium">Mob Advance Recovery (₹)</label>
                <input
                  type="number"
                  value={billForm.mobAdvanceRecovery}
                  onChange={(e) => setBillForm({ ...billForm, mobAdvanceRecovery: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewBillModal(false)}
                className="px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34]"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#062B23] text-white font-semibold">
                Calculate &amp; Issue RA Claim
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: New MB Measurement */}
      {showNewMBModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addMBEntry({
                ...mbForm,
                projectId: activeProject.id,
                recordedDate: new Date().toISOString().slice(0, 10),
              });
              setShowNewMBModal(false);
              showNotice(`Saved Digital Measurement Book entry ${mbForm.mbNumber}.`);
            }}
            className="w-full max-w-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3 text-xs"
          >
            <div className="flex justify-between items-center pb-2 border-b border-[#E8DFD2] dark:border-[#1C3D34]">
              <h4 className="font-display font-bold text-sm">Record Digital Measurement Book Entry</h4>
              <button type="button" onClick={() => setShowNewMBModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block mb-1 font-medium">MB Sheet #</label>
                <input
                  required
                  value={mbForm.mbNumber}
                  onChange={(e) => setMbForm({ ...mbForm, mbNumber: e.target.value })}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
              <div>
                <label className="block mb-1 font-medium">BOQ Code</label>
                <input
                  required
                  value={mbForm.boqCode}
                  onChange={(e) => setMbForm({ ...mbForm, boqCode: e.target.value })}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
              <div>
                <label className="block mb-1 font-medium">WIR Ref</label>
                <input
                  required
                  value={mbForm.wirRef}
                  onChange={(e) => setMbForm({ ...mbForm, wirRef: e.target.value })}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block mb-1 font-medium">Location / Grid Zone</label>
              <input
                required
                value={mbForm.locationGrid}
                onChange={(e) => setMbForm({ ...mbForm, locationGrid: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="block mb-1 font-medium">Work Description</label>
                <input
                  required
                  placeholder="e.g. Level 13 M50 RCC Shear Wall Pour"
                  value={mbForm.description}
                  onChange={(e) => setMbForm({ ...mbForm, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                />
              </div>
              <div>
                <label className="block mb-1 font-medium">Unit</label>
                <input
                  required
                  value={mbForm.unit}
                  onChange={(e) => setMbForm({ ...mbForm, unit: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                />
              </div>
            </div>
            <div className="grid grid-cols-4 gap-2">
              <div>
                <label className="block mb-1">Nos</label>
                <input
                  type="number"
                  value={mbForm.nos}
                  onChange={(e) => setMbForm({ ...mbForm, nos: Number(e.target.value) })}
                  className="w-full px-2 py-1.5 rounded bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
              <div>
                <label className="block mb-1">L (m)</label>
                <input
                  type="number"
                  step="0.01"
                  value={mbForm.length}
                  onChange={(e) => setMbForm({ ...mbForm, length: Number(e.target.value) })}
                  className="w-full px-2 py-1.5 rounded bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
              <div>
                <label className="block mb-1">W (m)</label>
                <input
                  type="number"
                  step="0.01"
                  value={mbForm.width}
                  onChange={(e) => setMbForm({ ...mbForm, width: Number(e.target.value) })}
                  className="w-full px-2 py-1.5 rounded bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
              <div>
                <label className="block mb-1">H (m)</label>
                <input
                  type="number"
                  step="0.01"
                  value={mbForm.height}
                  onChange={(e) => setMbForm({ ...mbForm, height: Number(e.target.value) })}
                  className="w-full px-2 py-1.5 rounded bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
            </div>
            <div className="font-mono text-xs text-[#27865A] font-bold">
              Computed Net Quantity: {(mbForm.nos * mbForm.length * (mbForm.width || 1) * (mbForm.height || 1)).toFixed(2)} {mbForm.unit}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewMBModal(false)}
                className="px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34]"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#062B23] text-white font-semibold">
                Save Measurement
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: New BOQ Line Item */}
      {showNewBOQModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addBOQItem({
                ...boqForm,
                projectId: activeProject.id,
                actualRate: boqForm.rate,
              });
              setShowNewBOQModal(false);
              showNotice(`Added BOQ line item ${boqForm.boqCode}.`);
            }}
            className="w-full max-w-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3 text-xs"
          >
            <div className="flex justify-between items-center pb-2 border-b border-[#E8DFD2] dark:border-[#1C3D34]">
              <h4 className="font-display font-bold text-sm">Add BOQ Master Line Item</h4>
              <button type="button" onClick={() => setShowNewBOQModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block mb-1 font-medium">BOQ Code</label>
                <input
                  required
                  value={boqForm.boqCode}
                  onChange={(e) => setBoqForm({ ...boqForm, boqCode: e.target.value })}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
              <div>
                <label className="block mb-1 font-medium">IS Code Ref</label>
                <input
                  required
                  value={boqForm.isCode}
                  onChange={(e) => setBoqForm({ ...boqForm, isCode: e.target.value })}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
              <div>
                <label className="block mb-1 font-medium">Unit</label>
                <input
                  required
                  value={boqForm.unit}
                  onChange={(e) => setBoqForm({ ...boqForm, unit: e.target.value })}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                />
              </div>
            </div>
            <div>
              <label className="block mb-1 font-medium">BOQ Item Description</label>
              <input
                required
                placeholder="e.g. M50 Self-Compacting Concrete in Transfer Girder"
                value={boqForm.description}
                onChange={(e) => setBoqForm({ ...boqForm, description: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block mb-1 font-medium">Unit Rate (₹ INR)</label>
                <input
                  type="number"
                  required
                  value={boqForm.rate}
                  onChange={(e) => setBoqForm({ ...boqForm, rate: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
              <div>
                <label className="block mb-1 font-medium">Rev 00 Baseline Qty</label>
                <input
                  type="number"
                  required
                  value={boqForm.boqQty}
                  onChange={(e) => setBoqForm({ ...boqForm, boqQty: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewBOQModal(false)}
                className="px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34]"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#062B23] text-white font-semibold">
                Add BOQ Item
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: New Work Order */}
      {showNewWOModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addSubcontractWorkOrder({
                projectId: activeProject.id,
                woNumber: woForm.woNumber,
                contractorName: woForm.contractorName,
                gstin: woForm.gstin,
                scope: woForm.scope,
                measurementStandard: woForm.measurementStandard,
                retentionPct: woForm.retentionPct,
                mobAdvancePct: woForm.mobAdvancePct,
                contractValue: woForm.contractValue,
                certifiedToDate: 0,
                status: 'Active',
              });
              setShowNewWOModal(false);
              showNotice(`Issued Work Order ${woForm.woNumber} to ${woForm.contractorName}.`);
            }}
            className="w-full max-w-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3 text-xs"
          >
            <div className="flex justify-between items-center pb-2 border-b border-[#E8DFD2] dark:border-[#1C3D34]">
              <h4 className="font-display font-bold text-sm">Issue Work Order</h4>
              <button type="button" onClick={() => setShowNewWOModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block mb-1 font-medium">Work Order #</label>
                <input
                  required
                  value={woForm.woNumber}
                  onChange={(e) => setWoForm({ ...woForm, woNumber: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
              <div>
                <label className="block mb-1 font-medium">Contractor GSTIN</label>
                <input
                  required
                  value={woForm.gstin}
                  onChange={(e) => setWoForm({ ...woForm, gstin: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block mb-1 font-medium">Subcontractor Trade Name</label>
              <input
                required
                value={woForm.contractorName}
                onChange={(e) => setWoForm({ ...woForm, contractorName: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
              />
            </div>
            <div>
              <label className="block mb-1 font-medium">Package Scope Title</label>
              <input
                required
                value={woForm.scope}
                onChange={(e) => setWoForm({ ...woForm, scope: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
              />
            </div>
            <div>
              <label className="block mb-1 font-medium">Order Value (₹ INR excl. GST)</label>
              <input
                type="number"
                required
                value={woForm.contractValue}
                onChange={(e) => setWoForm({ ...woForm, contractValue: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewWOModal(false)}
                className="px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34]"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#062B23] text-white font-semibold">
                Issue Work Order
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: New Extra Item Rate Analysis */}
      {showNewExtraModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addExtraItem({
                ...extraForm,
                projectId: activeProject.id,
              });
              setShowNewExtraModal(false);
              showNotice(`Logged Extra Item Rate Analysis ${extraForm.itemCode}.`);
            }}
            className="w-full max-w-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3 text-xs"
          >
            <div className="flex justify-between items-center pb-2 border-b border-[#E8DFD2] dark:border-[#1C3D34]">
              <h4 className="font-display font-bold text-sm">Log Extra Item &amp; DSR Rate Analysis</h4>
              <button type="button" onClick={() => setShowNewExtraModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block mb-1 font-medium">Item Code</label>
                <input
                  required
                  value={extraForm.itemCode}
                  onChange={(e) => setExtraForm({ ...extraForm, itemCode: e.target.value })}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
              <div>
                <label className="block mb-1 font-medium">Unit</label>
                <input
                  required
                  value={extraForm.unit}
                  onChange={(e) => setExtraForm({ ...extraForm, unit: e.target.value })}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                />
              </div>
              <div>
                <label className="block mb-1 font-medium">OH&amp;P (%)</label>
                <input
                  type="number"
                  value={extraForm.overheadProfitPct}
                  onChange={(e) => setExtraForm({ ...extraForm, overheadProfitPct: Number(e.target.value) })}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block mb-1 font-medium">Variation Description</label>
              <input
                required
                placeholder="e.g. Basement Raft Crystalline Injection Grouting"
                value={extraForm.description}
                onChange={(e) => setExtraForm({ ...extraForm, description: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block mb-1">Material (₹)</label>
                <input
                  type="number"
                  value={extraForm.materialCost}
                  onChange={(e) => setExtraForm({ ...extraForm, materialCost: Number(e.target.value) })}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
              <div>
                <label className="block mb-1">Labour (₹)</label>
                <input
                  type="number"
                  value={extraForm.labourCost}
                  onChange={(e) => setExtraForm({ ...extraForm, labourCost: Number(e.target.value) })}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
              <div>
                <label className="block mb-1">Plant/Equip (₹)</label>
                <input
                  type="number"
                  value={extraForm.plantCost}
                  onChange={(e) => setExtraForm({ ...extraForm, plantCost: Number(e.target.value) })}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
            </div>
            <div className="font-mono text-xs text-[#27865A] font-bold">
              Derived Approved Rate:{' '}
              {formatINR(
                Math.round(
                  (extraForm.materialCost + extraForm.labourCost + extraForm.plantCost) *
                    (1 + extraForm.overheadProfitPct / 100)
                )
              )}{' '}
              / {extraForm.unit}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewExtraModal(false)}
                className="px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34]"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#062B23] text-white font-semibold">
                Save Rate Analysis
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Post Supplier AP Bill from GRN */}
      {showNewAPModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addSupplierAPInvoice({
                projectId: activeProject.id,
                grnNumber: apForm.grnNumber,
                supplierName: apForm.supplierName,
                itemDescription: apForm.itemDescription,
                acceptedQty: apForm.acceptedQty,
                unit: apForm.unit,
                invoiceGrossInclGST: apForm.invoiceGrossInclGST,
                gstPct: apForm.gstPct,
                postingStatus: 'Posted to Accounts Payable',
                invoiceDate: new Date().toISOString().slice(0, 10),
              });
              setShowNewAPModal(false);
              showNotice(`Posted Supplier AP Invoice from ${apForm.grnNumber}.`);
            }}
            className="w-full max-w-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3 text-xs"
          >
            <div className="flex justify-between items-center pb-2 border-b border-[#E8DFD2] dark:border-[#1C3D34]">
              <h4 className="font-display font-bold text-sm">Post Supplier Tax Invoice from GRN</h4>
              <button type="button" onClick={() => setShowNewAPModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            {projectGRNs.length > 0 && (
              <div>
                <label className="block mb-1 font-medium">Quick-Link Site GRN</label>
                <select
                  onChange={(e) => {
                    const g = projectGRNs.find((item) => item.id === e.target.value);
                    if (g) {
                      setApForm((prev) => ({
                        ...prev,
                        grnNumber: g.grnNumber,
                        supplierName: g.supplierName || prev.supplierName,
                        itemDescription: g.material,
                        acceptedQty: g.qtyReceived,
                        unit: g.unit,
                      }));
                    }
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                >
                  <option value="">-- Select GRN from Store --</option>
                  {projectGRNs.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.grnNumber} · {g.material} ({g.qtyReceived} {g.unit})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block mb-1 font-medium">GRN Reference #</label>
                <input
                  required
                  value={apForm.grnNumber}
                  onChange={(e) => setApForm({ ...apForm, grnNumber: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
              <div>
                <label className="block mb-1 font-medium">Supplier Name</label>
                <input
                  required
                  value={apForm.supplierName}
                  onChange={(e) => setApForm({ ...apForm, supplierName: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                />
              </div>
            </div>
            <div>
              <label className="block mb-1 font-medium">Item Received</label>
              <input
                required
                value={apForm.itemDescription}
                onChange={(e) => setApForm({ ...apForm, itemDescription: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block mb-1 font-medium">Accepted Qty</label>
                <input
                  type="number"
                  required
                  value={apForm.acceptedQty}
                  onChange={(e) => setApForm({ ...apForm, acceptedQty: Number(e.target.value) })}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
              <div>
                <label className="block mb-1 font-medium">Unit</label>
                <input
                  required
                  value={apForm.unit}
                  onChange={(e) => setApForm({ ...apForm, unit: e.target.value })}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                />
              </div>
              <div>
                <label className="block mb-1 font-medium">Gross incl 18% GST (₹)</label>
                <input
                  type="number"
                  required
                  value={apForm.invoiceGrossInclGST}
                  onChange={(e) => setApForm({ ...apForm, invoiceGrossInclGST: Number(e.target.value) })}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewAPModal(false)}
                className="px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34]"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#062B23] text-white font-semibold">
                Post to Accounts Payable
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Record GST / TDS Statutory Return */}
      {showNewTaxModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addGSTReturn({
                projectId: activeProject.id,
                period: taxForm.period,
                returnType: taxForm.returnType,
                outputTaxOrLiability: taxForm.outputTaxOrLiability,
                itcClaimed: taxForm.itcClaimed,
                netPayable: Math.max(0, taxForm.outputTaxOrLiability - taxForm.itcClaimed),
                challanRef: taxForm.challanRef,
                filingDate: taxForm.filingDate,
                status: taxForm.status,
              });
              setShowNewTaxModal(false);
              showNotice(`Recorded statutory tax return ${taxForm.returnType} (${taxForm.period}).`);
            }}
            className="w-full max-w-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3 text-xs"
          >
            <div className="flex justify-between items-center pb-2 border-b border-[#E8DFD2] dark:border-[#1C3D34]">
              <h4 className="font-display font-bold text-sm">Record Indian GST / TDS / BOCW Entry</h4>
              <button type="button" onClick={() => setShowNewTaxModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block mb-1 font-medium">Filing Period</label>
                <input
                  required
                  value={taxForm.period}
                  onChange={(e) => setTaxForm({ ...taxForm, period: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                />
              </div>
              <div>
                <label className="block mb-1 font-medium">Return / Statutory Type</label>
                <select
                  value={taxForm.returnType}
                  onChange={(e) =>
                    setTaxForm({ ...taxForm, returnType: e.target.value as GSTReturnRecord['returnType'] })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                >
                  <option value="GSTR-1 & GSTR-3B">GSTR-1 &amp; GSTR-3B (18% GST)</option>
                  <option value="TDS 26Q (Sec 194C/194J)">TDS 26Q (Sec 194C / 194J)</option>
                  <option value="BOCW Labour Cess 1%">BOCW Labour Cess 1%</option>
                </select>
              </div>
              <div>
                <label className="block mb-1 font-medium">Output Tax / Liability (₹)</label>
                <input
                  type="number"
                  required
                  value={taxForm.outputTaxOrLiability}
                  onChange={(e) => setTaxForm({ ...taxForm, outputTaxOrLiability: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
              <div>
                <label className="block mb-1 font-medium">Input Tax Credit (ITC) (₹)</label>
                <input
                  type="number"
                  required
                  value={taxForm.itcClaimed}
                  onChange={(e) => setTaxForm({ ...taxForm, itcClaimed: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
              <div>
                <label className="block mb-1 font-medium">Challan Ref (PMT-06 / ITNS-281)</label>
                <input
                  required
                  value={taxForm.challanRef}
                  onChange={(e) => setTaxForm({ ...taxForm, challanRef: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
              <div>
                <label className="block mb-1 font-medium">Status</label>
                <select
                  value={taxForm.status}
                  onChange={(e) => setTaxForm({ ...taxForm, status: e.target.value as GSTReturnRecord['status'] })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                >
                  <option value="Ready to File">Ready to File</option>
                  <option value="Filed">Filed</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewTaxModal(false)}
                className="px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34]"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#062B23] text-white font-semibold">
                Post Statutory Entry
              </button>
            </div>
          </form>
        </div>
      )}
      <SyncedDbLedgerSection group="finance" />
    </div>
  );
};
