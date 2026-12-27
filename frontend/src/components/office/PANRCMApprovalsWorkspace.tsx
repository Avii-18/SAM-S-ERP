import React, { useState, useEffect, useRef } from 'react';
import Chart from 'chart.js/auto';
import {
  FileCheck2,
  Plus,
  ShieldCheck,
  AlertTriangle,
  Lock,
  CheckCircle2,
  Sliders,
  ListChecks,
  Kanban,
  Sparkles,
  Receipt,
  Search,
  X,
  Cpu,
  Copy,
  Check,
  Loader2,
  AlertCircle,
  Clock,
  MapPin,
  Building2,
  Ruler,
  ArrowUpDown,
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { ImportButton } from '../import/ImportButton';
import { apiFetch } from '../../services/api';
import {
  PANRCMApproval,
  PANRCMDept,
  PANRCMKanbanCol,
  PANRCMRuleConfig,
  PANRCMStage,
  PANRCMStatus,
  PANRCMTabId,
} from '../../types/erp';
import { formatCrores, formatINR } from '../../utils/formatters';

const STAGES: PANRCMStage[] = [
  'Pre-IOD / Land',
  'Building Proposal',
  'Statutory NOCs',
  'Demolition',
  'Construction',
  'Completion & OC',
];

const DEPTS: PANRCMDept[] = [
  'Legal & Land',
  'Society / Rehab',
  'BMC Building Proposal',
  'Fire Brigade',
  'BMC Utilities',
  'External Authorities',
];

const KANBAN_COLS: Array<{ key: PANRCMKanbanCol; label: string; accent: string }> = [
  { key: 'Draft', label: '1. Applicability', accent: 'text-[#718078] dark:text-[#9BB1A7]' },
  { key: 'DocPrep', label: '2. Document Prep', accent: 'text-[#27865A] dark:text-[#27865A]' },
  { key: 'Scrutiny', label: '3. Under Scrutiny', accent: 'text-[#D69A28]' },
  { key: 'Remarks', label: '4. Authority Query', accent: 'text-[#DC5555]' },
  { key: 'Approved', label: '5. Approved / Received', accent: 'text-[#27865A] dark:text-[#27865A]' },
  { key: 'Active', label: '6. Compliance Active', accent: 'text-[#B99A65] dark:text-[#E8C58C]' },
];

export const PANRCMApprovalsWorkspace: React.FC = () => {
  const {
    activeProject,
    activeApprovalTab: tab,
    setActiveApprovalTab: setTab,
    panrcmApprovals,
    panrcmChallans,
    panrcmRenewals,
    panrcmConfigs,
    addPANRCMApproval,
    updatePANRCMApprovalStatus,
    movePANRCMKanbanCard,
    applyPANRCMRuleEngine,
    addPANRCMChallan,
    renewPANRCMExpiry,
    theme,
  } = useERP();

  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<'All' | PANRCMStage>('All');
  const [deptFilter, setDeptFilter] = useState<'All' | PANRCMDept>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | PANRCMStatus>('All');

  // Modals & notifications
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [challanModalOpen, setChallanModalOpen] = useState(false);
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const [draggedId, setDraggedId] = useState<number | null>(null);

  // Project-scoped records
  const projectApprovals = panrcmApprovals.filter((a) => a.projectId === activeProject.id);
  const projectChallans = panrcmChallans.filter((c) => c.projectId === activeProject.id);
  const projectRenewals = panrcmRenewals.filter((r) => r.projectId === activeProject.id);
  const savedConfig = panrcmConfigs.find((c) => c.projectId === activeProject.id) || {
    projectId: activeProject.id,
    authority: 'BMC / MCGM (Mumbai)',
    category: activeProject.type,
    heightMeters: 68,
    buaSqm: activeProject.buaSqM,
    airportFunnel: 'Yes' as const,
    basements: 1,
    currentPhase: 'Construction' as const,
    treeClearance: 'Yes' as const,
  };

  const [ruleForm, setRuleForm] = useState<PANRCMRuleConfig>(savedConfig);
  useEffect(() => {
    setRuleForm(savedConfig);
  }, [activeProject.id]);

  // New approval modal form
  const [newApproval, setNewApproval] = useState({
    name: '',
    authority: '',
    dept: 'Legal & Land' as PANRCMDept,
    stage: 'Pre-IOD / Land' as PANRCMStage,
    status: 'Action Needed' as PANRCMStatus,
    applicable: 'Mandatory Core',
    remarks: '',
  });

  // New challan modal form
  const [newChallan, setNewChallan] = useState({
    challanName: '',
    authority: 'BMC Building Proposal',
    amount: 450000,
    paymentDate: new Date().toISOString().slice(0, 10),
    status: 'Verified' as 'Verified' | 'Pending Auth Receipt',
  });

  // AI Compliance Console state
  const [selectedAiDocId, setSelectedAiDocId] = useState<number>(projectApprovals[0]?.id || 1);
  const [aiOutput, setAiOutput] = useState<string>(
    'System Ready. Select an approval document on the left and click "Run Deep AI Compliance Audit" to analyze DCPR 2034 / AutoDCR conditions, missing prerequisites, and delay risk.'
  );
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (projectApprovals.length > 0 && !projectApprovals.some((a) => a.id === selectedAiDocId)) {
      setSelectedAiDocId(projectApprovals[0].id);
    }
  }, [activeProject.id, projectApprovals, selectedAiDocId]);

  const showToast = (msg: string) => {
    setStatusToast(msg);
    setTimeout(() => setStatusToast(null), 3500);
  };

  // KPIs
  const totalCount = projectApprovals.length;
  const applicableItems = projectApprovals.filter((a) => a.status !== 'Not Applicable');
  const approvedItems = projectApprovals.filter((a) => a.status === 'Approved');
  const pendingItems = projectApprovals.filter(
    (a) => a.status === 'Action Needed' || a.status === 'Under Scrutiny'
  );
  const approvalPct =
    applicableItems.length > 0 ? Math.round((approvedItems.length / applicableItems.length) * 100) : 0;
  const totalFeesINR = projectChallans.reduce((sum, c) => sum + c.amount, 0);

  // Critical Stage Gates derived live
  const demolitionPending = projectApprovals.filter(
    (a) => a.stage === 'Demolition' && a.status !== 'Approved' && a.status !== 'Not Applicable'
  ).length;
  const iodCleared = projectApprovals
    .filter((a) => (a.id === 15 || a.id === 16) && a.status === 'Approved')
    .length === 2;
  const upperFloorPending = projectApprovals.filter(
    (a) => a.stage === 'Construction' && a.status !== 'Approved' && a.status !== 'Not Applicable'
  ).length;
  const ocPending = projectApprovals.filter(
    (a) => a.stage === 'Completion & OC' && a.status !== 'Approved' && a.status !== 'Not Applicable'
  ).length;

  // Chart.js refs
  const stageChartRef = useRef<HTMLCanvasElement>(null);
  const deptChartRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (tab !== 'dashboard' || !stageChartRef.current) return;
    const isDark = theme === 'dark';
    const textColor = isDark ? '#C4D2CB' : '#718078';
    const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(39,51,47,0.08)';

    const approvedCounts = STAGES.map(
      (s) => projectApprovals.filter((x) => x.stage === s && x.status === 'Approved').length
    );
    const pendingCounts = STAGES.map(
      (s) =>
        projectApprovals.filter(
          (x) => x.stage === s && x.status !== 'Approved' && x.status !== 'Not Applicable'
        ).length
    );

    const chart = new Chart(stageChartRef.current, {
      type: 'bar',
      data: {
        labels: ['Pre-IOD', 'IOD / BP', 'NOCs', 'Demolition', 'Const CC', 'OC Stage'],
        datasets: [
          {
            label: 'Approved',
            data: approvedCounts,
            backgroundColor: '#27865A',
            borderRadius: 4,
          },
          {
            label: 'Pending / Scrutiny',
            data: pendingCounts,
            backgroundColor: '#D69A28',
            borderRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { labels: { color: textColor, boxWidth: 10, font: { size: 11 } } },
        },
        scales: {
          x: { ticks: { color: textColor, font: { size: 10 } }, grid: { display: false } },
          y: { ticks: { color: textColor, font: { size: 10 }, stepSize: 2 }, grid: { color: gridColor } },
        },
      },
    });
    return () => chart.destroy();
  }, [tab, projectApprovals, theme]);

  useEffect(() => {
    if (tab !== 'dashboard' || !deptChartRef.current) return;
    const isDark = theme === 'dark';
    const textColor = isDark ? '#F0ECE3' : '#26352F';
    const counts = DEPTS.map(
      (d) => projectApprovals.filter((x) => x.dept === d && x.status !== 'Not Applicable').length
    );

    const chart = new Chart(deptChartRef.current, {
      type: 'doughnut',
      data: {
        labels: ['Legal', 'Society', 'Building Prop', 'Fire', 'Utilities', 'External'],
        datasets: [
          {
            data: counts,
            backgroundColor: ['#062B23', '#B99A65', '#27865A', '#DC5555', '#B99A65', '#D69A28'],
            borderWidth: 2,
            borderColor: isDark ? '#0D2620' : '#FFFFFF',
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '62%',
        plugins: {
          legend: {
            position: 'right',
            labels: { color: textColor, boxWidth: 10, padding: 10, font: { size: 11 } },
          },
        },
      },
    });
    return () => chart.destroy();
  }, [tab, projectApprovals, theme]);

  // Filtered Register Rows
  const filteredApprovals = projectApprovals.filter((item) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      item.name.toLowerCase().includes(q) ||
      item.authority.toLowerCase().includes(q) ||
      item.dept.toLowerCase().includes(q) ||
      item.remarks.toLowerCase().includes(q);
    const matchesStage = stageFilter === 'All' || item.stage === stageFilter;
    const matchesDept = deptFilter === 'All' || item.dept === deptFilter;
    const matchesStatus = statusFilter === 'All' || item.status === statusFilter;
    return matchesSearch && matchesStage && matchesDept && matchesStatus;
  });

  // Real Gemini AI calls via /api/ai/chat
  const runGeminiComplianceAction = async (mode: 'audit' | 'delay' | 'letter') => {
    const selectedDoc = projectApprovals.find((a) => a.id === selectedAiDocId);
    if (!selectedDoc) return;

    setAiLoading(true);
    setAiError(null);

    const promptMap = {
      audit: `Run a concise, structured DCPR 2034 / AutoDCR Statutory Compliance Audit for the approval document "${selectedDoc.name}" (Authority: ${selectedDoc.authority}, Dept: ${selectedDoc.dept}, Stage: ${selectedDoc.stage}, Current Status: ${selectedDoc.status}, Remarks: ${selectedDoc.remarks}). List: 1) Governing Regulation, 2) Key Prerequisites & Mandatory Attachments, 3) Typical Lead Time & Delay Risk Rating with concrete mitigation steps.`,
      delay: `Predict critical-path statutory delay risks for project "${activeProject.name}" (${activeProject.city}, Height: ${ruleForm.heightMeters}m, BUA: ${ruleForm.buaSqm} sqm). Currently ${pendingItems.length} approvals are pending/under scrutiny including "${selectedDoc.name}". Quantify likely schedule slip in days and give an actionable Liaisoning mitigation plan.`,
      letter: `Draft a formal, ready-to-submit Indian municipal compliance covering letter addressed to ${selectedDoc.authority} for project "${activeProject.name}" (${activeProject.location}) regarding "${selectedDoc.name}" (Status: ${selectedDoc.status}, Remarks: ${selectedDoc.remarks}). Include Subject line, Reference placeholder, and Enclosure checklist.`,
    };

    try {
      const resp = await apiFetch('/api/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: promptMap[mode],
          projectContext: `Project: ${activeProject.name} (${activeProject.code}) | Location: ${activeProject.location} | Authority: ${ruleForm.authority} | Height: ${ruleForm.heightMeters}m | BUA: ${ruleForm.buaSqm} sqm`,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || `Request failed (${resp.status})`);
      }
      setAiOutput(data.reply || 'No output returned.');
    } catch (err: unknown) {
      setAiError(
        err instanceof Error
          ? err.message
          : 'Unable to reach AI compliance backend. Please ensure GEMINI_API_KEY is configured.'
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleCopyAI = async () => {
    try {
      await navigator.clipboard.writeText(aiOutput);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Clipboard permission unavailable in browser.');
    }
  };

  const handleCreateApproval = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newApproval.name.trim() || !newApproval.authority.trim()) return;
    addPANRCMApproval({
      projectId: activeProject.id,
      name: newApproval.name.trim(),
      authority: newApproval.authority.trim(),
      dept: newApproval.dept,
      stage: newApproval.stage,
      status: newApproval.status,
      applicable: newApproval.applicable,
      remarks: newApproval.remarks.trim() || 'Registered via PANRCM Executive Module',
    });
    setNewApproval({
      name: '',
      authority: '',
      dept: 'Legal & Land',
      stage: 'Pre-IOD / Land',
      status: 'Action Needed',
      applicable: 'Mandatory Core',
      remarks: '',
    });
    setAddModalOpen(false);
    showToast('New Statutory Approval / NOC registered in Master Register.');
  };

  const handleCreateChallan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChallan.challanName.trim()) return;
    addPANRCMChallan({
      projectId: activeProject.id,
      challanName: newChallan.challanName.trim(),
      authority: newChallan.authority.trim(),
      amount: Number(newChallan.amount) || 0,
      paymentDate: newChallan.paymentDate,
      status: newChallan.status,
    });
    setNewChallan({
      challanName: '',
      authority: 'BMC Building Proposal',
      amount: 450000,
      paymentDate: new Date().toISOString().slice(0, 10),
      status: 'Verified',
    });
    setChallanModalOpen(false);
    showToast('Statutory Challan / Deposit logged to Fee Ledger.');
  };

  const handleRunRuleEngine = () => {
    applyPANRCMRuleEngine(ruleForm);
    showToast('Rule Engine executed: Applicability updated across Master Approvals Register.');
  };

  const statusTextClass = (st: PANRCMStatus) => {
    switch (st) {
      case 'Approved':
        return 'text-[#27865A] dark:text-[#27865A]';
      case 'Under Scrutiny':
        return 'text-[#D69A28]';
      case 'Action Needed':
        return 'text-[#DC5555]';
      default:
        return 'text-[#718078] dark:text-[#9BB1A7]';
    }
  };

  return (
    <div className="space-y-5">
      {/* MODULE EXECUTIVE HEADER */}
      <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-[#062B23] text-[#E8C58C] border border-[#B99A65]/50 flex items-center justify-center shrink-0">
              <FileCheck2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-display text-lg sm:text-xl font-bold text-[#26352F] dark:text-[#F0ECE3]">
                  PANRCM — Project Approvals, NOC &amp; Statutory Compliance
                </h1>
              </div>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7] truncate">
                Active Context: {activeProject.name} · {ruleForm.authority}
              </p>
            </div>
          </div>

          {(tab === 'config' || tab === 'register') && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <ImportButton
                entityOptions={[
                  'purchase_approvals',
                  'expense_approvals',
                  'payment_approvals',
                  'material_request_approvals',
                  'work_orders',
                  'document_approvals',
                ]}
                label="Import Approvals (Pending)"
                moduleTitle="Approval Management"
                rbacModuleKey="pmo"
                variant="compact"
              />
              <button
                onClick={() => setAddModalOpen(true)}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#062B23] hover:bg-[#0B382D] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5 text-[#E8C58C]" />
                <span>Add Approval / NOC</span>
              </button>
            </div>
          )}
        </div>

        {/* SUB-HEADER PROJECT METADATA BAR */}
        <div className="pt-3 border-t border-[#E8DFD2] dark:border-[#1C3D34] flex flex-wrap items-center justify-between gap-3 text-xs text-[#718078] dark:text-[#9BB1A7]">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
            <span className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#DC5555]" />
              <strong className="text-[#26352F] dark:text-[#F0ECE3]">Location:</strong>
              <span>{activeProject.location}</span>
            </span>
            <span className="flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-[#D69A28]" />
              <strong className="text-[#26352F] dark:text-[#F0ECE3]">Scheme:</strong>
              <span>{ruleForm.category}</span>
            </span>
            <span className="flex items-center gap-1.5 font-mono tabular-nums">
              <Ruler className="w-3.5 h-3.5 text-[#27865A]" />
              <strong className="text-[#26352F] dark:text-[#F0ECE3] font-sans">BUA:</strong>
              <span>{ruleForm.buaSqm.toLocaleString('en-IN')} sqm</span>
            </span>
            <span className="flex items-center gap-1.5 font-mono tabular-nums">
              <ArrowUpDown className="w-3.5 h-3.5 text-[#B99A65]" />
              <strong className="text-[#26352F] dark:text-[#F0ECE3] font-sans">Height:</strong>
              <span>
                {ruleForm.heightMeters}m ({activeProject.configuration})
              </span>
            </span>
          </div>
          <div className="font-mono text-[11px] text-[#B99A65] dark:text-[#E8C58C]">
            {activeProject.code} · {ruleForm.authority}
          </div>
        </div>
      </div>

      {/* TOAST FEEDBACK */}
      {statusToast && (
        <div className="px-4 py-2.5 rounded-lg bg-[#062B23] text-white border border-[#B99A65] text-xs font-medium flex items-center justify-between">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#27865A]" />
            {statusToast}
          </span>
          <button onClick={() => setStatusToast(null)} className="text-[#E8C58C] hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 6-TAB NAVIGATION BAR */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] overflow-x-auto">
        {[
          { id: 'dashboard', label: 'Executive Dashboard', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
          { id: 'config', label: 'Rule Engine & Applicability', icon: <Sliders className="w-3.5 h-3.5" /> },
          { id: 'register', label: 'Master Approvals Register', icon: <ListChecks className="w-3.5 h-3.5" /> },
          { id: 'kanban', label: 'Approval Stages', icon: <Kanban className="w-3.5 h-3.5" /> },
          { id: 'ai', label: 'AI Compliance & Delay Risk', icon: <Sparkles className="w-3.5 h-3.5" /> },
          { id: 'ledger', label: 'Document & Fee Ledger', icon: <Receipt className="w-3.5 h-3.5" /> },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id as PANRCMTabId)}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              tab === item.id
                ? 'bg-[#062B23] text-white'
                : 'text-[#718078] dark:text-[#9BB1A7] hover:text-[#26352F] dark:hover:text-white'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: EXECUTIVE DASHBOARD */}
      {tab === 'dashboard' && (
        <div className="space-y-5">
          {/* Statutory Critical Stage Gates Bar */}
          <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5">
            <h3 className="font-display text-sm font-bold text-[#26352F] dark:text-[#F0ECE3] mb-3">
              Statutory Critical Stage Gates Status
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="p-3.5 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#27865A]/35">
                <div className="text-[11px] font-medium text-[#718078] dark:text-[#9BB1A7]">
                  1. Demolition Gate
                </div>
                <div
                  className={`text-sm font-bold flex items-center gap-1.5 mt-1 ${
                    demolitionPending === 0 ? 'text-[#27865A]' : 'text-[#D69A28]'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{demolitionPending === 0 ? 'CLEARED' : `${demolitionPending} PENDING`}</span>
                </div>
                <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-1">
                  Vacating, Disconnections, C&amp;D Waste
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#27865A]/35">
                <div className="text-[11px] font-medium text-[#718078] dark:text-[#9BB1A7]">
                  2. Construction Start Gate
                </div>
                <div
                  className={`text-sm font-bold flex items-center gap-1.5 mt-1 ${
                    iodCleared ? 'text-[#27865A]' : 'text-[#D69A28]'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{iodCleared ? 'CLEARED (IOD & CC)' : 'IN PROGRESS'}</span>
                </div>
                <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-1">
                  IOD Conditions &amp; Plinth CC Active
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#D69A28]/45">
                <div className="text-[11px] font-medium text-[#718078] dark:text-[#9BB1A7]">
                  3. Upper Floor Gate
                </div>
                <div
                  className={`text-sm font-bold flex items-center gap-1.5 mt-1 ${
                    upperFloorPending === 0 ? 'text-[#27865A]' : 'text-[#D69A28]'
                  }`}
                >
                  {upperFloorPending === 0 ? (
                    <CheckCircle2 className="w-4 h-4" />
                  ) : (
                    <AlertTriangle className="w-4 h-4" />
                  )}
                  <span>
                    {upperFloorPending === 0 ? 'CLEARED FULL CC' : `ACTION NEEDED (${upperFloorPending})`}
                  </span>
                </div>
                <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-1">
                  {upperFloorPending === 0
                    ? 'Full upper floor CC granted'
                    : 'Plinth CC Done; Further CC Pending'}
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
                <div className="text-[11px] font-medium text-[#718078] dark:text-[#9BB1A7]">
                  4. Occupation Gate (OC)
                </div>
                <div
                  className={`text-sm font-bold flex items-center gap-1.5 mt-1 ${
                    ocPending === 0 ? 'text-[#27865A]' : 'text-[#718078] dark:text-[#9BB1A7]'
                  }`}
                >
                  {ocPending === 0 ? <CheckCircle2 className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                  <span>{ocPending === 0 ? 'OC GRANTED' : `LOCKED (${ocPending} Open)`}</span>
                </div>
                <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-1">
                  Requires Final Fire, Lifts, Drainage
                </div>
              </div>
            </div>
          </div>

          {/* 5 KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4">
              <div className="text-xs text-[#718078] dark:text-[#9BB1A7]">Total Pre-loaded</div>
              <div className="font-mono text-2xl font-bold tabular-nums mt-2">{totalCount}</div>
              <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-1">
                Master Library Records
              </div>
            </div>

            <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4">
              <div className="text-xs text-[#718078] dark:text-[#9BB1A7]">Applicable Core</div>
              <div className="font-mono text-2xl font-bold tabular-nums mt-2">
                {applicableItems.length}
              </div>
              <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-1">
                Filtered by Rule Engine
              </div>
            </div>

            <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-[#718078] dark:text-[#9BB1A7]">
                <span>Approved / Obtained</span>
                <span className="font-mono text-[#27865A] font-semibold tabular-nums">{approvalPct}%</span>
              </div>
              <div className="font-mono text-2xl font-bold text-[#27865A] dark:text-[#27865A] tabular-nums mt-2">
                {approvedItems.length}
              </div>
              <div className="w-full h-1.5 rounded-full bg-[#F8F5EF] dark:bg-[#133A2F] mt-2 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#27865A] transition-all"
                  style={{ width: `${approvalPct}%` }}
                />
              </div>
            </div>

            <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4">
              <div className="text-xs text-[#718078] dark:text-[#9BB1A7]">Under Scrutiny / Action</div>
              <div className="font-mono text-2xl font-bold text-[#D69A28] tabular-nums mt-2">
                {pendingItems.length}
              </div>
              <div className="text-[11px] text-[#DC5555] mt-1">
                {projectApprovals.filter((a) => a.status === 'Action Needed').length} Action Needed
              </div>
            </div>

            <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4">
              <div className="text-xs text-[#718078] dark:text-[#9BB1A7]">Total Statutory Fees</div>
              <div className="font-mono text-2xl font-bold text-[#26352F] dark:text-[#F0ECE3] tabular-nums mt-2">
                {formatCrores(totalFeesINR)}
              </div>
              <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-1">
                {projectChallans.length} Challans &amp; Deposits
              </div>
            </div>
          </div>

          {/* Charts + Critical Action List */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 flex flex-col">
              <h4 className="font-display text-sm font-bold text-[#26352F] dark:text-[#F0ECE3]">
                Approval Progress by Stage
              </h4>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7] mb-3">
                Real-time status across statutory lifecycle
              </p>
              <div className="h-56 relative flex-1">
                <canvas ref={stageChartRef} />
              </div>
            </div>

            <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 flex flex-col">
              <h4 className="font-display text-sm font-bold text-[#26352F] dark:text-[#F0ECE3]">
                Department Distribution
              </h4>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7] mb-3">
                Applicable NOCs across municipal &amp; external bodies
              </p>
              <div className="h-56 relative flex-1">
                <canvas ref={deptChartRef} />
              </div>
            </div>

            <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-display text-sm font-bold text-[#26352F] dark:text-[#F0ECE3]">
                    Critical Action Items
                  </h4>
                  <span className="text-[11px] font-semibold text-[#DC5555]">
                    {pendingItems.length} Open
                  </span>
                </div>
                <div className="space-y-2.5 max-h-52 overflow-y-auto pr-1">
                  {pendingItems.slice(0, 5).map((item) => (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{item.name}</div>
                        <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] truncate">
                          {item.dept} · {item.authority}
                        </div>
                      </div>
                      <span className={`text-[11px] font-semibold shrink-0 ${statusTextClass(item.status)}`}>
                        {item.status}
                      </span>
                    </div>
                  ))}
                  {pendingItems.length === 0 && (
                    <div className="py-6 text-center text-xs text-[#27865A]">
                      All applicable approvals are cleared for this site.
                    </div>
                  )}
                </div>
              </div>
              <button
                onClick={() => setTab('kanban')}
                className="w-full mt-4 py-2 px-3 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#B99A65] text-xs font-semibold transition-colors"
              >
                View All in Approval Stages →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: RULE ENGINE & APPLICABILITY */}
      {tab === 'config' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#E8DFD2] dark:border-[#1C3D34]">
              <div>
                <h3 className="font-display text-base font-bold">
                  Project Parameter Configuration Engine
                </h3>
                <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                  Configure building parameters to dynamically trigger or exempt statutory NOCs across the Master Register
                </p>
              </div>
              <button
                onClick={handleRunRuleEngine}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#062B23] hover:bg-[#0B382D] text-white text-xs font-semibold transition-colors"
              >
                <Cpu className="w-3.5 h-3.5 text-[#E8C58C]" />
                <span>Re-Run Rule Engine &amp; Generate Checklist</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <div>
                <label className="block font-medium mb-1">Planning Authority</label>
                <select
                  value={ruleForm.authority}
                  onChange={(e) => setRuleForm({ ...ruleForm, authority: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                >
                  <option>BMC / MCGM (Mumbai)</option>
                  <option>MHADA Specific</option>
                  <option>SRA Slum Authority</option>
                  <option>MMRDA Region</option>
                  <option>DTCP / GMDA (Gurugram)</option>
                  <option>BBMP (Bengaluru)</option>
                  <option>PMRDA (Pune)</option>
                  <option>MIDC (Navi Mumbai)</option>
                </select>
              </div>

              <div>
                <label className="block font-medium mb-1">Project Category</label>
                <input
                  type="text"
                  value={ruleForm.category}
                  onChange={(e) => setRuleForm({ ...ruleForm, category: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                />
              </div>

              <div>
                <label className="block font-medium mb-1">Proposed Height (Meters)</label>
                <input
                  type="number"
                  value={ruleForm.heightMeters}
                  onChange={(e) =>
                    setRuleForm({ ...ruleForm, heightMeters: Number(e.target.value) || 0 })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
                <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-1">
                  &gt;70m triggers Special High-Rise Fire Scrutiny
                </div>
              </div>

              <div>
                <label className="block font-medium mb-1">Total Built-Up Area (sqm)</label>
                <input
                  type="number"
                  value={ruleForm.buaSqm}
                  onChange={(e) =>
                    setRuleForm({ ...ruleForm, buaSqm: Number(e.target.value) || 0 })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
                <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-1">
                  &ge;20,000 sqm triggers SEIAA Env Clearance (EC)
                </div>
              </div>

              <div>
                <label className="block font-medium mb-1">Airport Proximity (AAI Funnel)</label>
                <select
                  value={ruleForm.airportFunnel}
                  onChange={(e) =>
                    setRuleForm({ ...ruleForm, airportFunnel: e.target.value as 'Yes' | 'No' })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                >
                  <option value="Yes">Inside Aviation Funnel Zone (NOC Req)</option>
                  <option value="No">Outside Height Restriction Zone</option>
                </select>
              </div>

              <div>
                <label className="block font-medium mb-1">Number of Basements</label>
                <input
                  type="number"
                  value={ruleForm.basements}
                  onChange={(e) =>
                    setRuleForm({ ...ruleForm, basements: Number(e.target.value) || 0 })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>

              <div>
                <label className="block font-medium mb-1">Current Project Phase</label>
                <select
                  value={ruleForm.currentPhase}
                  onChange={(e) =>
                    setRuleForm({
                      ...ruleForm,
                      currentPhase: e.target.value as PANRCMRuleConfig['currentPhase'],
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                >
                  <option value="Planning">Planning &amp; Feasibility</option>
                  <option value="IOD">IOD / Approvals Stage</option>
                  <option value="Construction">Construction Active</option>
                  <option value="OC Phase">Completion &amp; OC Stage</option>
                </select>
              </div>

              <div>
                <label className="block font-medium mb-1">Tree Authority Clearance</label>
                <select
                  value={ruleForm.treeClearance}
                  onChange={(e) =>
                    setRuleForm({ ...ruleForm, treeClearance: e.target.value as 'Yes' | 'No' })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                >
                  <option value="Yes">Trees Present on Plot (Cut/Replant)</option>
                  <option value="No">No Trees Affected</option>
                </select>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-6">
            <h4 className="font-display text-sm font-bold mb-3">
              Active Rule Engine Triggers Evaluated
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
                <div className="text-[#718078] dark:text-[#9BB1A7]">Height Scrutiny Trigger (&gt;70m)</div>
                <div
                  className={`font-mono text-sm font-bold mt-1 ${
                    ruleForm.heightMeters > 70 ? 'text-[#D69A28]' : 'text-[#27865A]'
                  }`}
                >
                  {ruleForm.heightMeters}m Height{' '}
                  {ruleForm.heightMeters > 70
                    ? '(High-Rise CFO Scrutiny Active)'
                    : '(Standard Fire Scrutiny)'}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
                <div className="text-[#718078] dark:text-[#9BB1A7]">
                  Environment Clearance (&ge;20,000 sqm)
                </div>
                <div
                  className={`font-mono text-sm font-bold mt-1 ${
                    ruleForm.buaSqm >= 20000 ? 'text-[#DC5555]' : 'text-[#27865A]'
                  }`}
                >
                  {ruleForm.buaSqm.toLocaleString('en-IN')} sqm BUA{' '}
                  {ruleForm.buaSqm >= 20000 ? '(SEIAA EC MANDATORY)' : '(EXEMPT FROM EC)'}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
                <div className="text-[#718078] dark:text-[#9BB1A7]">Aviation &amp; Tree Rules</div>
                <div className="font-mono text-sm font-bold text-[#26352F] dark:text-[#F0ECE3] mt-1">
                  AAI: {ruleForm.airportFunnel === 'Yes' ? 'NOC Required' : 'Exempt'} · Trees:{' '}
                  {ruleForm.treeClearance === 'Yes' ? 'Permission Req' : 'Exempt'}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: MASTER APPROVALS REGISTER */}
      {tab === 'register' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="relative min-w-[220px] flex-1 max-w-xs">
                <Search className="w-3.5 h-3.5 text-[#B99A65] absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search approval, authority, dept..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                />
              </div>

              <select
                value={stageFilter}
                onChange={(e) => setStageFilter(e.target.value as 'All' | PANRCMStage)}
                className="px-3 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
              >
                <option value="All">All Stages</option>
                {STAGES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>

              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value as 'All' | PANRCMDept)}
                className="px-3 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
              >
                <option value="All">All Departments</option>
                {DEPTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'All' | PANRCMStatus)}
                className="px-3 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
              >
                <option value="All">All Statuses</option>
                <option value="Approved">Approved</option>
                <option value="Under Scrutiny">Under Scrutiny</option>
                <option value="Action Needed">Action Needed</option>
                <option value="Not Applicable">Not Applicable</option>
              </select>
            </div>

            <div className="font-mono text-xs text-[#718078] dark:text-[#9BB1A7] tabular-nums">
              Showing <strong>{filteredApprovals.length}</strong> of <strong>{totalCount}</strong>
            </div>
          </div>

          <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] font-semibold text-[#718078] dark:text-[#9BB1A7]">
                    <th className="py-2.5 px-4">#</th>
                    <th className="py-2.5 px-4">Approval / NOC Document</th>
                    <th className="py-2.5 px-4">Authority &amp; Dept</th>
                    <th className="py-2.5 px-4">Stage</th>
                    <th className="py-2.5 px-4">Applicability</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4 text-right">Update Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                  {filteredApprovals.map((item) => (
                    <tr
                      key={item.id}
                      className="hover:bg-[#F8F5EF] dark:hover:bg-[#182220] transition-colors"
                    >
                      <td className="py-2.5 px-4 font-mono tabular-nums text-[#B99A65]">{item.id}</td>
                      <td className="py-2.5 px-4 max-w-sm">
                        <div className="font-semibold text-[#26352F] dark:text-[#F0ECE3]">
                          {item.name}
                        </div>
                        <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-0.5">
                          {item.remarks}
                        </div>
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-[#26352F] dark:text-[#F0ECE3]">
                          {item.authority}
                        </div>
                        <div className="text-[11px] text-[#B99A65] dark:text-[#E8C58C]">
                          {item.dept}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-[#718078] dark:text-[#9BB1A7] whitespace-nowrap">
                        {item.stage}
                      </td>
                      <td className="py-2.5 px-4 text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                        {item.applicable}
                      </td>
                      <td className={`py-2.5 px-4 font-semibold whitespace-nowrap ${statusTextClass(item.status)}`}>
                        {item.status}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <select
                          aria-label={`Change status for ${item.name}`}
                          value={item.status}
                          onChange={(e) => {
                            updatePANRCMApprovalStatus(
                              item.id,
                              activeProject.id,
                              e.target.value as PANRCMStatus
                            );
                            showToast(`Updated "${item.name}" to ${e.target.value}`);
                          }}
                          className="px-2 py-1 rounded-md bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] font-medium"
                        >
                          <option value="Approved">Approved</option>
                          <option value="Under Scrutiny">Under Scrutiny</option>
                          <option value="Action Needed">Action Needed</option>
                          <option value="Not Applicable">Not Applicable</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                  {filteredApprovals.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-xs text-[#718078]">
                        No approvals match your current filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: APPROVAL STAGES */}
      {tab === 'kanban' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold">
                Statutory Approval Stages
              </h3>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                Drag &amp; drop cards across stages or use the Move selector on any card
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-6 gap-3 overflow-x-auto pb-2">
            {KANBAN_COLS.map((col) => {
              const cards = projectApprovals.filter((a) => a.kanbanCol === col.key);
              return (
                <div
                  key={col.key}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (draggedId !== null) {
                      movePANRCMKanbanCard(draggedId, activeProject.id, col.key);
                      setDraggedId(null);
                    }
                  }}
                  className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-3 flex flex-col min-h-[420px]"
                >
                  <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-[#E8DFD2] dark:border-[#1C3D34]">
                    <span className={`text-xs font-bold ${col.accent}`}>{col.label}</span>
                    <span className="font-mono text-xs font-bold text-[#718078] dark:text-[#9BB1A7] tabular-nums">
                      {cards.length}
                    </span>
                  </div>

                  <div className="space-y-2.5 flex-1 max-h-[540px] overflow-y-auto pr-0.5">
                    {cards.map((card) => (
                      <div
                        key={card.id}
                        draggable
                        onDragStart={() => setDraggedId(card.id)}
                        className="p-2.5 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#B99A65] transition-colors space-y-2 cursor-grab active:cursor-grabbing"
                      >
                        <div className="text-xs font-semibold leading-snug text-[#26352F] dark:text-[#F0ECE3]">
                          {card.name}
                        </div>
                        <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                          {card.authority}
                        </div>
                        <div className="pt-1.5 border-t border-[#E8DFD2] dark:border-[#1C3D34] flex items-center justify-between gap-1">
                          <span className="text-[10px] font-medium text-[#B99A65] dark:text-[#E8C58C] truncate">
                            {card.dept}
                          </span>
                          <select
                            aria-label={`Move ${card.name} stage`}
                            value={card.kanbanCol}
                            onChange={(e) =>
                              movePANRCMKanbanCard(
                                card.id,
                                activeProject.id,
                                e.target.value as PANRCMKanbanCol
                              )
                            }
                            className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded px-1 py-0.5 text-[10px]"
                          >
                            {KANBAN_COLS.map((c) => (
                              <option key={c.key} value={c.key}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    ))}
                    {cards.length === 0 && (
                      <div className="py-8 text-center text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                        Drop card here
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 5: AI STATUTORY COMPLIANCE & DELAY RISK */}
      {tab === 'ai' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#B99A65] dark:text-[#E8C58C]" />
              <h3 className="font-display text-sm font-bold">AI Statutory Intelligence Engine</h3>
            </div>
            <p className="text-xs text-[#718078] dark:text-[#9BB1A7] leading-relaxed">
              Synthesizes DCPR 2034 rules, AutoDCR workflows, and BMC/RERA compliance patterns using Gemini AI.
            </p>

            <div>
              <label className="block text-xs font-medium mb-1">
                Select Approval Document for Audit
              </label>
              <select
                value={selectedAiDocId}
                onChange={(e) => setSelectedAiDocId(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
              >
                {projectApprovals.map((item) => (
                  <option key={item.id} value={item.id}>
                    [{item.stage}] {item.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={() => runGeminiComplianceAction('audit')}
              disabled={aiLoading}
              className="w-full py-2.5 px-4 rounded-lg bg-[#062B23] hover:bg-[#0B382D] disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Cpu className="w-3.5 h-3.5 text-[#E8C58C]" />}
              <span>Run Deep AI Compliance Audit</span>
            </button>

            <div className="pt-3 border-t border-[#E8DFD2] dark:border-[#1C3D34] space-y-2">
              <div className="text-xs font-semibold">Quick Statutory AI Actions</div>
              <button
                onClick={() => runGeminiComplianceAction('delay')}
                disabled={aiLoading}
                className="w-full py-2 px-3 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#B99A65] text-xs font-medium text-left flex items-center justify-between"
              >
                <span>Predict Approval Delay Risk</span>
                <Clock className="w-3.5 h-3.5 text-[#D69A28]" />
              </button>
              <button
                onClick={() => runGeminiComplianceAction('letter')}
                disabled={aiLoading}
                className="w-full py-2 px-3 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#B99A65] text-xs font-medium text-left flex items-center justify-between"
              >
                <span>Draft Authority Reply / Covering Letter</span>
                <FileCheck2 className="w-3.5 h-3.5 text-[#27865A]" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-8 bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#E8DFD2] dark:border-[#1C3D34]">
                <h4 className="font-display text-sm font-bold">AI Analysis Output &amp; Advisory</h4>
                <span className="font-mono text-[11px] text-[#B99A65] dark:text-[#E8C58C]">
                  DCPR 2034 / AutoDCR
                </span>
              </div>

              {aiError && (
                <div className="mb-3 p-3 rounded-lg bg-[#DC5555]/10 border border-[#DC5555]/30 text-xs text-[#DC5555] flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{aiError}</span>
                </div>
              )}

              <div className="p-4 rounded-xl bg-[#F8F5EF]/60 dark:bg-[#061814] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono leading-relaxed whitespace-pre-wrap min-h-[320px] max-h-[460px] overflow-y-auto text-[#26352F] dark:text-[#DCE5E2]">
                {aiLoading ? 'Analyzing statutory conditions and AutoDCR requirements...' : aiOutput}
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-[#E8DFD2] dark:border-[#1C3D34] flex items-center justify-between text-[11px] text-[#718078] dark:text-[#9BB1A7]">
              <span>Note: AI recommendations must be vetted by licensed Liaisoning Architect.</span>
              <button
                onClick={handleCopyAI}
                className="flex items-center gap-1.5 font-medium text-[#26352F] dark:text-[#F0ECE3] hover:text-[#27865A]"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#27865A]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied!' : 'Copy Output'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: DOCUMENT & FEE LEDGER */}
      {tab === 'ledger' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex items-center justify-between">
              <div>
                <h3 className="font-display text-sm font-bold">
                  Statutory Fee Payments &amp; Challan Ledger
                </h3>
                <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                  Total Paid &amp; Deposited: {formatINR(totalFeesINR)}
                </p>
              </div>
              <button
                onClick={() => setChallanModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Log New Payment</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] font-semibold text-[#718078] dark:text-[#9BB1A7]">
                    <th className="py-2.5 px-4">Challan / Approval</th>
                    <th className="py-2.5 px-4">Payee Authority</th>
                    <th className="py-2.5 px-4 text-right">Amount (₹)</th>
                    <th className="py-2.5 px-4">Payment Date</th>
                    <th className="py-2.5 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                  {projectChallans.map((c) => (
                    <tr key={c.id}>
                      <td className="py-3 px-4 font-semibold">{c.challanName}</td>
                      <td className="py-3 px-4 text-[#718078] dark:text-[#9BB1A7]">{c.authority}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                        {formatINR(c.amount)}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums">{c.paymentDate}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`text-[11px] font-semibold ${
                            c.status === 'Verified' ? 'text-[#27865A]' : 'text-[#D69A28]'
                          }`}
                        >
                          {c.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {projectChallans.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-xs text-[#718078]">
                        No statutory challans logged for this site yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lg:col-span-4 bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-4">
            <div>
              <h3 className="font-display text-sm font-bold">Validity &amp; Renewal Expiry Tracker</h3>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                Statutory permit countdowns for {activeProject.shortName}
              </p>
            </div>

            <div className="space-y-3">
              {projectRenewals.map((ren) => (
                <div
                  key={ren.id}
                  className="p-3.5 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold">{ren.title}</div>
                      <div className="text-[11px] font-mono text-[#718078] dark:text-[#9BB1A7]">
                        Issued: {ren.issuedDate} · Exp: {ren.expiryDate}
                      </div>
                    </div>
                    <span
                      className={`font-mono text-xs font-bold shrink-0 ${
                        ren.severity === 'critical'
                          ? 'text-[#DC5555]'
                          : ren.severity === 'warning'
                          ? 'text-[#D69A28]'
                          : 'text-[#27865A]'
                      }`}
                    >
                      {ren.daysRemaining}d
                    </span>
                  </div>
                  {ren.severity !== 'valid' && (
                    <button
                      onClick={() => {
                        renewPANRCMExpiry(ren.id);
                        showToast(`Renewed "${ren.title}" for +365 days.`);
                      }}
                      className="text-[11px] font-semibold text-[#27865A] hover:underline"
                    >
                      Mark Renewed (+365 Days) →
                    </button>
                  )}
                </div>
              ))}
              {projectRenewals.length === 0 && (
                <div className="py-6 text-center text-xs text-[#718078]">
                  No expiry alerts pending for this site.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: ADD APPROVAL / NOC */}
      {addModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateApproval}
            className="w-full max-w-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-2xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto text-xs"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E8DFD2] dark:border-[#1C3D34]">
              <h3 className="font-display text-base font-bold">
                Register New Statutory Approval / NOC
              </h3>
              <button type="button" onClick={() => setAddModalOpen(false)} className="p-1 text-[#718078]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block font-medium mb-1">Approval / Document Name *</label>
              <input
                type="text"
                required
                value={newApproval.name}
                onChange={(e) => setNewApproval({ ...newApproval, name: e.target.value })}
                placeholder="e.g. Heritage Clearance / Metro Rail NOC"
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block font-medium mb-1">Authority Name *</label>
                <input
                  type="text"
                  required
                  value={newApproval.authority}
                  onChange={(e) => setNewApproval({ ...newApproval, authority: e.target.value })}
                  placeholder="e.g. BMC / MMRDA / AAI"
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Internal ERP Department</label>
                <select
                  value={newApproval.dept}
                  onChange={(e) =>
                    setNewApproval({ ...newApproval, dept: e.target.value as PANRCMDept })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                >
                  {DEPTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block font-medium mb-1">Project Stage</label>
                <select
                  value={newApproval.stage}
                  onChange={(e) =>
                    setNewApproval({ ...newApproval, stage: e.target.value as PANRCMStage })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                >
                  {STAGES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Initial Status</label>
                <select
                  value={newApproval.status}
                  onChange={(e) =>
                    setNewApproval({ ...newApproval, status: e.target.value as PANRCMStatus })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                >
                  <option value="Action Needed">Action Needed</option>
                  <option value="Under Scrutiny">Under Scrutiny</option>
                  <option value="Approved">Approved</option>
                  <option value="Not Applicable">Not Applicable</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-medium mb-1">Applicability Rule</label>
              <select
                value={newApproval.applicable}
                onChange={(e) => setNewApproval({ ...newApproval, applicable: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
              >
                <option>Mandatory Core</option>
                <option>Conditional (Height/Plot)</option>
                <option>Optional / Site Specific</option>
              </select>
            </div>

            <div>
              <label className="block font-medium mb-1">Mandatory Documents / Remarks</label>
              <textarea
                rows={2}
                value={newApproval.remarks}
                onChange={(e) => setNewApproval({ ...newApproval, remarks: e.target.value })}
                placeholder="List required documents, fees or AutoDCR file numbers..."
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#062B23] text-white font-semibold"
              >
                Save Record
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: LOG STATUTORY CHALLAN PAYMENT */}
      {challanModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateChallan}
            className="w-full max-w-md bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-2xl p-6 shadow-2xl space-y-4 text-xs"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E8DFD2] dark:border-[#1C3D34]">
              <h3 className="font-display text-base font-bold">Log Statutory Challan Payment</h3>
              <button type="button" onClick={() => setChallanModalOpen(false)} className="p-1 text-[#718078]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block font-medium mb-1">Challan / Fee Description *</label>
              <input
                type="text"
                required
                value={newChallan.challanName}
                onChange={(e) => setNewChallan({ ...newChallan, challanName: e.target.value })}
                placeholder="e.g. Staircase / Lift Premium Challan"
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
              />
            </div>

            <div>
              <label className="block font-medium mb-1">Payee Authority *</label>
              <input
                type="text"
                required
                value={newChallan.authority}
                onChange={(e) => setNewChallan({ ...newChallan, authority: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium mb-1">Amount (INR) *</label>
                <input
                  type="number"
                  required
                  value={newChallan.amount}
                  onChange={(e) =>
                    setNewChallan({ ...newChallan, amount: Number(e.target.value) || 0 })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Payment Date</label>
                <input
                  type="date"
                  value={newChallan.paymentDate}
                  onChange={(e) => setNewChallan({ ...newChallan, paymentDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setChallanModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#062B23] text-white font-semibold"
              >
                Save Challan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
