import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Building2,
  Users,
  FileWarning,
  TrendingUp,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  HardHat,
  Sparkles,
  Plus,
  X,
  MapPin,
  CalendarClock,
  ShieldCheck,
  ArrowRight,
  FileCheck2,
  BriefcaseBusiness,
  Building,
  UploadCloud,
  Database,
} from 'lucide-react';
import Chart from 'chart.js/auto';
import { useERP } from '../../context/ERPContext';
import { formatCrores, formatINR, formatNumberIN } from '../../utils/formatters';
import { PANRCMStage, TaskItem } from '../../types/erp';

const PANRCM_STAGES: PANRCMStage[] = [
  'Pre-IOD / Land',
  'Building Proposal',
  'Statutory NOCs',
  'Demolition',
  'Construction',
  'Completion & OC',
];

export const ExecutiveDashboard: React.FC = () => {
  const {
    projects,
    activeProject,
    setActiveProjectId,
    profile,
    authUser,
    tasks,
    resolveTask,
    addTask,
    wbsPhases,
    milestones,
    boqItems,
    raBills,
    pos,
    grns,
    dprs,
    equipmentLogs,
    ncrs,
    cubeTests,
    ptws,
    crmLeads,
    crmUnits,
    crmCollections,
    panrcmApprovals,
    panrcmChallans,
    navigateTo,
    theme,
    erpDbSummary,
  } = useERP();

  const [now, setNow] = useState(() => new Date());
  const [selectedTask, setSelectedTask] = useState<TaskItem | null>(null);
  const [newTaskOpen, setNewTaskOpen] = useState(false);
  const [newTaskForm, setNewTaskForm] = useState({
    title: '',
    category: 'Statutory' as TaskItem['category'],
    priority: 'High' as TaskItem['priority'],
    assignee: 'Anil Deshpande',
    dueDate: '2026-11-28',
  });

  // 6 Chart.js Canvas Refs across Office, Site & Approvals
  const sCurveCanvasRef = useRef<HTMLCanvasElement>(null);
  const donutCanvasRef = useRef<HTMLCanvasElement>(null);
  const commercialBarCanvasRef = useRef<HTMLCanvasElement>(null);
  const wbsBarCanvasRef = useRef<HTMLCanvasElement>(null);
  const siteTradeCanvasRef = useRef<HTMLCanvasElement>(null);
  const approvalStageCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Project-reactive computations across Office Management, Site Management, Approvals & CRM
  const projectData = useMemo(() => {
    const pid = activeProject.id;

    const projTasks = tasks.filter((t) => t.projectId === pid);
    const pendingTasks = projTasks.filter((t) => t.status !== 'Resolved');

    // Office Management: WBS & Milestones (with realistic synthesis for secondary projects)
    const rawWBS = wbsPhases.filter((w) => w.projectId === pid);
    const projWBS =
      rawWBS.length > 0
        ? rawWBS
        : [
            {
              id: `${pid}-W1`,
              name: '1.0 Statutory & Mobilisation',
              progress: 100,
              status: 'Completed' as const,
            },
            {
              id: `${pid}-W2`,
              name: '2.0 Substructure & Foundation',
              progress: activeProject.progress >= 35 ? 100 : Math.min(100, activeProject.progress * 3),
              status: activeProject.progress >= 35 ? ('Completed' as const) : ('In Progress' as const),
            },
            {
              id: `${pid}-W3`,
              name: '3.0 Core & Superstructure',
              progress: Math.min(100, Math.round(activeProject.progress * 1.15)),
              status: activeProject.progress >= 88 ? ('Completed' as const) : ('In Progress' as const),
            },
            {
              id: `${pid}-W4`,
              name: '4.0 MEP Risers & Elevators',
              progress: Math.max(10, Math.round(activeProject.progress * 0.72)),
              status: 'In Progress' as const,
            },
            {
              id: `${pid}-W5`,
              name: '5.0 Facade, Finishes & OC',
              progress: Math.max(5, Math.round(activeProject.progress * 0.58)),
              status: activeProject.progress >= 75 ? ('In Progress' as const) : ('Planned' as const),
            },
          ];

    const activeWBS = projWBS.filter((w) => w.status === 'In Progress');
    const projMilestones = milestones.filter((m) => m.projectId === pid);

    // Commercial & Procurement
    const projBOQ = boqItems.filter((b) => b.projectId === pid);
    const totalBOQValue =
      projBOQ.length > 0
        ? projBOQ.reduce((sum, item) => sum + item.boqQty * item.rate, 0)
        : activeProject.baselineBudget * 0.94;
    const projRABills = raBills.filter((r) => r.projectId === pid);
    const totalRABilled =
      projRABills.length > 0
        ? projRABills.reduce((sum, r) => sum + r.grossValue, 0)
        : activeProject.certifiedWork;

    const projPOs = pos.filter((p) => p.projectId === pid);
    const totalPOValue =
      projPOs.length > 0
        ? projPOs.reduce((sum, p) => sum + p.baseAmount * (1 + (p.cgstPct + p.sgstPct) / 100), 0)
        : activeProject.actualCost * 0.54;
    const projGRNs = grns.filter((g) => g.projectId === pid);
    const resultGRNs = projGRNs.filter(
      (g) => g.status === 'Result - Awaiting 7/28d Lab'
    ).length;

    // Site Management: DPR Crew Trade Split & Equipment Logs
    const projDPRs = dprs.filter((d) => d.projectId === pid);
    const latestDPR = projDPRs[0] || null;
    const crewTrades = latestDPR
      ? {
          masons: latestDPR.masons,
          barBenders: latestDPR.barBenders,
          carpenters: latestDPR.carpenters,
          helpers: latestDPR.helpers,
          mepTechs: latestDPR.mepTechs,
        }
      : {
          masons: Math.round(activeProject.workforceCount * 0.18),
          barBenders: Math.round(activeProject.workforceCount * 0.24),
          carpenters: Math.round(activeProject.workforceCount * 0.2),
          helpers: Math.round(activeProject.workforceCount * 0.25),
          mepTechs: Math.max(
            4,
            activeProject.workforceCount -
              Math.round(activeProject.workforceCount * 0.18) -
              Math.round(activeProject.workforceCount * 0.24) -
              Math.round(activeProject.workforceCount * 0.2) -
              Math.round(activeProject.workforceCount * 0.25)
          ),
        };
    const latestDPRCrew =
      crewTrades.masons +
      crewTrades.barBenders +
      crewTrades.carpenters +
      crewTrades.helpers +
      crewTrades.mepTechs;

    const projEqLogs = equipmentLogs.filter((e) => e.projectId === pid);
    const totalRunHrs =
      projEqLogs.length > 0
        ? projEqLogs.reduce((s, e) => s + e.operatingHrs, 0)
        : activeProject.cranesCount * 11.5;
    const totalDowntimeHrs =
      projEqLogs.length > 0 ? projEqLogs.reduce((s, e) => s + e.downtimeHrs, 0) : 0.8;

    const projNCRs = ncrs.filter((n) => n.projectId === pid);
    const openNCRs = projNCRs.filter((n) => n.status !== 'Rectified & Closed').length;
    const projCubes = cubeTests.filter((c) => c.projectId === pid);
    const projPTWs = ptws.filter((p) => p.projectId === pid && p.status === 'Active');

    // CRM & Sales
    const projLeads = crmLeads.filter((l) => l.projectId === pid);
    const projUnits = crmUnits.filter((u) => u.projectId === pid);
    const soldUnits = projUnits.filter((u) => u.status === 'Booked' || u.status === 'Handover').length;
    const projCollections = crmCollections.filter((c) => c.projectId === pid);
    const collectedCr = projCollections.reduce((s, c) => s + c.receivedAmount, 0);
    const demandCr = projCollections.reduce((s, c) => s + c.demandAmount, 0);

    // PANRCM Statutory & Approvals (populated for all 6 projects)
    const projApprovals = panrcmApprovals.filter(
      (a) => a.projectId === pid && a.status !== 'Not Applicable'
    );
    const grantedApprovals = projApprovals.filter((a) => a.status === 'Approved').length;
    const scrutinyApprovals = projApprovals.filter((a) => a.status === 'Under Scrutiny').length;
    const actionNeededApprovals = projApprovals.filter((a) => a.status === 'Action Needed').length;
    const pendingApprovals = scrutinyApprovals + actionNeededApprovals;

    const stageApprovalStats = PANRCM_STAGES.map((stage) => {
      const items = projApprovals.filter((a) => a.stage === stage);
      return {
        stage: stage.replace(' / Land', '').replace('Building Proposal', 'Bldg Proposal'),
        approved: items.filter((a) => a.status === 'Approved').length,
        scrutiny: items.filter((a) => a.status === 'Under Scrutiny').length,
        actionNeeded: items.filter((a) => a.status === 'Action Needed').length,
      };
    });

    const projChallans = panrcmChallans.filter((c) => c.projectId === pid);
    const challanPaid = projChallans.reduce((s, c) => s + c.amount, 0);

    const lastSCurve = activeProject.sCurveMonthly[activeProject.sCurveMonthly.length - 1];
    const currentMonthSCurve =
      activeProject.sCurveMonthly.find((m) => m.earnedPct === activeProject.progress) ||
      lastSCurve;
    const spi =
      currentMonthSCurve && currentMonthSCurve.plannedPct > 0
        ? currentMonthSCurve.earnedPct / currentMonthSCurve.plannedPct
        : 1.0;

    return {
      projTasks,
      pendingTasks,
      projWBS,
      activeWBS,
      projMilestones,
      projBOQ,
      totalBOQValue,
      projRABills,
      totalRABilled,
      projPOs,
      totalPOValue,
      resultGRNs,
      latestDPR,
      crewTrades,
      latestDPRCrew,
      totalRunHrs,
      totalDowntimeHrs,
      openNCRs,
      projCubes,
      projPTWs,
      projLeads,
      projUnits,
      soldUnits,
      collectedCr,
      demandCr,
      projApprovals,
      grantedApprovals,
      scrutinyApprovals,
      actionNeededApprovals,
      pendingApprovals,
      stageApprovalStats,
      challanPaid,
      spi,
    };
  }, [
    activeProject,
    tasks,
    wbsPhases,
    milestones,
    boqItems,
    raBills,
    pos,
    grns,
    dprs,
    equipmentLogs,
    ncrs,
    cubeTests,
    ptws,
    crmLeads,
    crmUnits,
    crmCollections,
    panrcmApprovals,
    panrcmChallans,
  ]);

  // Chart 1: Office Management — Baseline vs Earned S-Curve
  useEffect(() => {
    const canvas = sCurveCanvasRef.current;
    if (!canvas) return;
    const isDark = theme === 'dark';
    const textColor = isDark ? '#C4D2CB' : '#718078';
    const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(39,51,47,0.08)';

    const chart = new Chart(canvas, {
      type: 'line',
      data: {
        labels: activeProject.sCurveMonthly.map((m) => m.month),
        datasets: [
          {
            label: 'Baseline Planned %',
            data: activeProject.sCurveMonthly.map((m) => m.plannedPct),
            borderColor: '#B99A65',
            backgroundColor: 'rgba(130,107,82,0.1)',
            borderDash: [5, 4],
            tension: 0.35,
            pointRadius: 3,
          },
          {
            label: 'Earned Progress %',
            data: activeProject.sCurveMonthly.map((m) => m.earnedPct),
            borderColor: '#27865A',
            backgroundColor: 'rgba(67,133,107,0.16)',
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
            position: 'top',
            align: 'end',
            labels: { color: textColor, boxWidth: 12, font: { size: 11 } },
          },
        },
        scales: {
          x: { ticks: { color: textColor, font: { size: 11 } }, grid: { display: false } },
          y: {
            min: 0,
            max: 100,
            ticks: { color: textColor, font: { size: 11 }, callback: (v) => `${v}%` },
            grid: { color: gridColor },
          },
        },
      },
    });
    return () => chart.destroy();
  }, [activeProject, theme]);

  // Chart 2: Office Management — Budget & Cost Allocation Donut
  useEffect(() => {
    const canvas = donutCanvasRef.current;
    if (!canvas) return;
    const isDark = theme === 'dark';
    const textColor = isDark ? '#F0ECE3' : '#26352F';
    const cb = activeProject.costBreakdown;

    const chart = new Chart(canvas, {
      type: 'doughnut',
      data: {
        labels: ['Civil & RCC', 'MEP & Lifts', 'Facade & Finishes', 'Prelims & NOCs'],
        datasets: [
          {
            data: [
              cb.civilStructure / 1e7,
              cb.mepElevators / 1e7,
              cb.facadeFinishes / 1e7,
              cb.prelimsStatutories / 1e7,
            ],
            backgroundColor: ['#062B23', '#27865A', '#B99A65', '#B99A65'],
            borderWidth: 2,
            borderColor: isDark ? '#0D2620' : '#FFFFFF',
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
            labels: { color: textColor, boxWidth: 10, padding: 10, font: { size: 11 } },
          },
          tooltip: {
            callbacks: { label: (ctx) => ` ${ctx.label}: ₹${Number(ctx.raw).toFixed(2)} Cr` },
          },
        },
      },
    });
    return () => chart.destroy();
  }, [activeProject, theme]);

  // Chart 3: Office Management — Financial & Cashflow Comparison Bar Chart (₹ Crores)
  useEffect(() => {
    const canvas = commercialBarCanvasRef.current;
    if (!canvas) return;
    const isDark = theme === 'dark';
    const textColor = isDark ? '#C4D2CB' : '#718078';
    const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(39,51,47,0.08)';

    const chart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: ['Contract', 'BOQ Scope', 'Certified RA', 'Actual Cost', 'Paid Out', 'PO Commit'],
        datasets: [
          {
            label: '₹ Crores',
            data: [
              Number((activeProject.baselineBudget / 1e7).toFixed(2)),
              Number((projectData.totalBOQValue / 1e7).toFixed(2)),
              Number((activeProject.certifiedWork / 1e7).toFixed(2)),
              Number((activeProject.actualCost / 1e7).toFixed(2)),
              Number((activeProject.paidAmount / 1e7).toFixed(2)),
              Number((projectData.totalPOValue / 1e7).toFixed(2)),
            ],
            backgroundColor: ['#062B23', '#263C34', '#27865A', '#D69A28', '#B99A65', '#B99A65'],
            borderRadius: 6,
            barPercentage: 0.62,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: { label: (ctx) => ` ₹${Number(ctx.raw).toFixed(2)} Cr` },
          },
        },
        scales: {
          x: { ticks: { color: textColor, font: { size: 10 } }, grid: { display: false } },
          y: {
            beginAtZero: true,
            ticks: { color: textColor, font: { size: 10 }, callback: (v) => `₹${v}Cr` },
            grid: { color: gridColor },
          },
        },
      },
    });
    return () => chart.destroy();
  }, [activeProject, projectData.totalBOQValue, projectData.totalPOValue, theme]);

  // Chart 4: Office Management — WBS Work Package Progress Horizontal Bar Chart
  useEffect(() => {
    const canvas = wbsBarCanvasRef.current;
    if (!canvas) return;
    const isDark = theme === 'dark';
    const textColor = isDark ? '#C4D2CB' : '#718078';
    const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(39,51,47,0.08)';

    const phases = projectData.projWBS.slice(0, 7);
    const chart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: phases.map((w) => (w.name.length > 26 ? `${w.name.slice(0, 24)}…` : w.name)),
        datasets: [
          {
            label: 'Completion %',
            data: phases.map((w) => w.progress),
            backgroundColor: phases.map((w) =>
              w.progress >= 90 ? '#27865A' : w.progress >= 40 ? '#062B23' : '#D69A28'
            ),
            borderRadius: 5,
            barPercentage: 0.68,
          },
        ],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: (ctx) => ` ${ctx.raw}% Complete` } },
        },
        scales: {
          x: {
            min: 0,
            max: 100,
            ticks: { color: textColor, font: { size: 10 }, callback: (v) => `${v}%` },
            grid: { color: gridColor },
          },
          y: { ticks: { color: textColor, font: { size: 10 } }, grid: { display: false } },
        },
      },
    });
    return () => chart.destroy();
  }, [projectData.projWBS, theme]);

  // Chart 5: Site Management — Site Workforce Trade Composition Chart
  useEffect(() => {
    const canvas = siteTradeCanvasRef.current;
    if (!canvas) return;
    const isDark = theme === 'dark';
    const textColor = isDark ? '#F0ECE3' : '#26352F';
    const { masons, barBenders, carpenters, helpers, mepTechs } = projectData.crewTrades;

    const chart = new Chart(canvas, {
      type: 'doughnut',
      data: {
        labels: ['Masons', 'Bar-Benders', 'Carpenters', 'Helpers', 'MEP Techs'],
        datasets: [
          {
            data: [masons, barBenders, carpenters, helpers, mepTechs],
            backgroundColor: ['#062B23', '#27865A', '#B99A65', '#B99A65', '#27865A'],
            borderWidth: 2,
            borderColor: isDark ? '#0D2620' : '#FFFFFF',
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '58%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: { color: textColor, boxWidth: 10, padding: 8, font: { size: 10 } },
          },
          tooltip: { callbacks: { label: (ctx) => ` ${ctx.label}: ${ctx.raw} Operatives` } },
        },
      },
    });
    return () => chart.destroy();
  }, [projectData.crewTrades, theme]);

  // Chart 6: Approval & NOC (PANRCM) — Statutory Gates by Stage Stacked Bar Chart
  useEffect(() => {
    const canvas = approvalStageCanvasRef.current;
    if (!canvas) return;
    const isDark = theme === 'dark';
    const textColor = isDark ? '#C4D2CB' : '#718078';
    const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(39,51,47,0.08)';

    const stats = projectData.stageApprovalStats;
    const chart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: stats.map((s) => s.stage),
        datasets: [
          {
            label: 'Approved',
            data: stats.map((s) => s.approved),
            backgroundColor: '#27865A',
            borderRadius: 3,
          },
          {
            label: 'Under Scrutiny',
            data: stats.map((s) => s.scrutiny),
            backgroundColor: '#D69A28',
            borderRadius: 3,
          },
          {
            label: 'Action Needed',
            data: stats.map((s) => s.actionNeeded),
            backgroundColor: '#DC5555',
            borderRadius: 3,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'top',
            align: 'end',
            labels: { color: textColor, boxWidth: 10, font: { size: 10 } },
          },
        },
        scales: {
          x: {
            stacked: true,
            ticks: { color: textColor, font: { size: 10 } },
            grid: { display: false },
          },
          y: {
            stacked: true,
            beginAtZero: true,
            ticks: { color: textColor, font: { size: 10 }, stepSize: 2 },
            grid: { color: gridColor },
          },
        },
      },
    });
    return () => chart.destroy();
  }, [projectData.stageApprovalStats, theme]);

  const istFormattedDate = now.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const istFormattedTime = now.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  // Project-calibrated directives across all 6 portfolio sites
  const directives = useMemo(() => {
    switch (activeProject.id) {
      case 'PRJ-MUM-BANDRA-01':
        return [
          {
            tag: 'Milestone Trajectory',
            title: 'Protect Floor 38 Marine Glazing & Otis 6 m/s Window',
            detail:
              'Schedule 2 weekend night-shift crane windows to recover 2-hour coastal wind delays and lock Lift Inspector witness before Month 20.',
            actionLabel: 'Open PMO Timeline',
            onAction: () => navigateTo('office', 'office-pmo'),
          },
          {
            tag: 'MahaRERA & GST Compliance',
            title: 'Form-3 Escrow Certification Due for ₹65.52 Cr RA Tranche',
            detail:
              'RA-BND-08 requires CA Escrow sign-off and GSTR-3B ITC reconciliation prior to the 20th filing deadline.',
            actionLabel: 'Review Finance & GST',
            onAction: () => navigateTo('office', 'office-finance'),
          },
          {
            tag: 'Site & Fire BCC Logistics',
            title: '16-Bar HVAC & Wet Riser Hydrotest Pre-Witness',
            detail:
              'Close open NCR flange torque verification on Floor 34 before Mumbai Fire Brigade BCC inspection.',
            actionLabel: 'Open Quality Control',
            onAction: () => navigateTo('site', 'site-qaqc'),
          },
        ];
      case 'PRJ-DEL-DLF-02':
        return [
          {
            tag: 'Steel Atrium Critical Path',
            title: 'Complete 1,840 MT Atrium Trusses & DG Sync',
            detail:
              'Finalize torque-bolt ultrasonic testing on Zone-B steel nodes before commencing 4 x 2000 kVA DG load bank testing.',
            actionLabel: 'Open PMO Schedule',
            onAction: () => navigateTo('office', 'office-pmo'),
          },
          {
            tag: 'Statutory Clearance',
            title: 'DTCP Haryana Fire & Airport Height NOC Compliance',
            detail:
              'Verify AAI height obstruction lighting certificate and Haryana Fire pre-inspection dossier in Approval & NOC.',
            actionLabel: 'Open Approval & NOC',
            onAction: () => navigateTo('approval', 'approval-workspace', undefined, 'register'),
          },
          {
            tag: 'Commercial Billing',
            title: 'Certify Grade-A Chiller & Curtain Wall RA Tranche',
            detail:
              'Align York 3,200 TR chiller commissioning logs with commercial RA valuation and 18% GST invoice batch.',
            actionLabel: 'Open Estimation & BOQ',
            onAction: () => navigateTo('office', 'office-estimation'),
          },
        ];
      case 'PRJ-BLR-WHT-03':
        return [
          {
            tag: 'Handover & Snag Closure',
            title: 'Close Tower B Marble & Joinery Pre-Handover Snags',
            detail:
              '92% flats finished. Prioritize 14 pending unit snags and STP 450 KLD MBBR trial run ahead of handover walkthrough.',
            actionLabel: 'Open Real Estate CRM',
            onAction: () => navigateTo('crm', 'crm-workspace', 'handover'),
          },
          {
            tag: 'BBMP & K-RERA',
            title: 'BBMP Occupancy Certificate & K-RERA Quarterly Filing',
            detail:
              'Submit Form-3 architect certificate and BESCOM transformer charging safety clearance before final OC audit.',
            actionLabel: 'Open Approval & NOC',
            onAction: () => navigateTo('approval', 'approval-workspace', undefined, 'kanban'),
          },
          {
            tag: 'Final Account Closure',
            title: 'Reconcile Subcontractor JMR & Retention Release',
            detail:
              'Audit marble & teakwood joinery wastage tolerances and lock final bill retention schedule.',
            actionLabel: 'Open Finance & MB',
            onAction: () => navigateTo('office', 'office-finance'),
          },
        ];
      case 'PRJ-PUN-HIN-04':
        return [
          {
            tag: 'Schedule Recovery (At Risk)',
            title: 'Recover 5% Slip on Level 6 Post-Tensioned Slab',
            detail:
              'Expedite 18.5 MT low-relaxation PT strand stressing and release M45 pour approval to restore planned S-Curve.',
            actionLabel: 'Open PMO Controls',
            onAction: () => navigateTo('office', 'office-pmo'),
          },
          {
            tag: 'PMRDA & MPCB Approvals',
            title: 'Clear Revised Plan Sanction & MPCB Consent Renewal',
            detail:
              'Follow up PMRDA revised hospital-floor FSI file and medical waste effluent NOC to avoid hold on MEP risers.',
            actionLabel: 'Open Approval & NOC',
            onAction: () => navigateTo('approval', 'approval-workspace', undefined, 'register'),
          },
          {
            tag: 'Site Engineering & QA',
            title: 'Verify Medical Gas Copper Riser Brazing Purge Logs',
            detail:
              'Review Stantec consultant RFI responses for Level 4–6 oxygen/vacuum manifold pressure-drop compliance.',
            actionLabel: 'Open Engineering & Technical',
            onAction: () => navigateTo('site', 'site-engineering'),
          },
        ];
      case 'PRJ-TAL-HUB':
        return [
          {
            tag: 'Fleet & Formwork Dispatch',
            title: 'Allocate 14,200 sq.m Mivan Panels to Worli & Pune',
            detail:
              'Schedule 45 MT/day automated rebar cut-and-bend dispatch slots to avoid steel staging bottlenecks at Worli Crest.',
            actionLabel: 'Open Plant & Assets',
            onAction: () => navigateTo('office', 'office-assets'),
          },
          {
            tag: 'MIDC & BOCW Renewal',
            title: 'Renew MIDC Factory License & 450-Bed Camp Audit',
            detail:
              'Ensure drinking water TDS test and fire extinguisher refill tags are uploaded ahead of quarterly labour camp audit.',
            actionLabel: 'Open HR & Camp',
            onAction: () => navigateTo('office', 'office-hr'),
          },
          {
            tag: 'Procurement & Inventory',
            title: 'Optimize Bulk Cement Silo & Admixture Stock Buffer',
            detail:
              'Maintain 12-day OPC 53 grade reserve at 60 m³/hr RMC batching plant for uninterrupted Mumbai night pours.',
            actionLabel: 'Open Procurement & GRN',
            onAction: () => navigateTo('office', 'office-procurement'),
          },
        ];
      default:
        return [
          {
            tag: 'Milestone Trajectory',
            title: 'Lock 4.5-Day Mivan Floor Cycle on Level 12–15',
            detail:
              'Release TCE IFC Rev B coupler detail (RFI-WOR-047) within 48 hours to avoid 3-day critical path slip on Level 13 Shear Wall.',
            actionLabel: 'Open PMO Timeline',
            onAction: () => navigateTo('office', 'office-pmo'),
          },
          {
            tag: 'Statutory & GST Compliance',
            title: 'BMC Night Pour Permit & RA-04 Certification',
            detail:
              'Certify RA-04 (₹2.45 Cr Gross / 18% GST / 2% Sec 194C TDS) and finalize BEST 11kV substation earth pit resistance witness.',
            actionLabel: 'Open RA Billing',
            onAction: () => navigateTo('office', 'office-estimation'),
          },
          {
            tag: 'Site Logistics & QA',
            title: 'Release M50 Batch #204 Cube Result (IS 516)',
            detail:
              '7-day strength exceeded target at 41.2 MPa. Queue 28-day crush test and keep Putzmeister boom cleared for Level 12 Pour 2 (450 m³).',
            actionLabel: 'Open Procurement & GRN',
            onAction: () => navigateTo('office', 'office-procurement'),
          },
        ];
    }
  }, [activeProject.id, navigateTo]);

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskForm.title.trim()) return;
    addTask({
      projectId: activeProject.id,
      title: newTaskForm.title.trim(),
      category: newTaskForm.category,
      priority: newTaskForm.priority,
      assignee: newTaskForm.assignee,
      dueDate: newTaskForm.dueDate,
      status: 'Pending',
    });
    setNewTaskForm({ ...newTaskForm, title: '' });
    setNewTaskOpen(false);
  };

  const approvalPct =
    projectData.projApprovals.length > 0
      ? Math.round((projectData.grantedApprovals / projectData.projApprovals.length) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* 1. EXECUTIVE WELCOME HERO BANNER FOR RAJESH */}
      <div className="relative rounded-xl overflow-hidden border border-[#E8DFD2] dark:border-[#1C3D34] min-h-[190px] flex items-center">
        <img
          key={`exec-hero-${activeProject.id}`}
          src={activeProject.heroImage || activeProject.image}
          alt={`${activeProject.name} — ${activeProject.city}`}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover transition-opacity duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#062B23]/95 via-[#062B23]/84 to-[#062B23]/48" />
        <div className="relative z-10 w-full px-6 py-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 text-[#F4EEE4]">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#E8C58C]">
              <span>Executive Dashboard</span>
              <span aria-hidden="true">·</span>
              <span>{authUser?.designation || authUser?.role || profile.role}</span>
              <span aria-hidden="true">·</span>
              <span>
                {activeProject.city} ({activeProject.code})
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-1 text-white">
              Welcome back, {authUser?.fullName || authUser?.username || profile.name}
            </h1>
            <p className="text-sm text-[#DCE5E2] mt-1.5 leading-relaxed">
              Active Project:{' '}
              <span className="font-semibold text-white">{activeProject.name}</span>{' '}
              <span aria-hidden="true">·</span>{' '}
              <span className="text-[#E8C58C]">{activeProject.type}</span>
            </p>
          </div>

          <div className="bg-black/30 backdrop-blur-xs border border-white/15 rounded-xl px-4 py-3 text-right shrink-0">
            <div className="text-xs text-[#E8C58C] font-medium">{istFormattedDate}</div>
            <div className="font-mono text-xl font-bold text-white tabular-nums mt-0.5">
              {istFormattedTime} <span className="text-xs font-normal text-[#C4D2CB]">IST</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. ACTIVE PROJECT SIMULATION BAR */}
      <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <img
            key={`exec-thumb-${activeProject.id}`}
            src={activeProject.image}
            alt={activeProject.name}
            referrerPolicy="no-referrer"
            className="w-12 h-12 rounded-lg object-cover border border-[#E8DFD2] dark:border-[#1C3D34] shrink-0"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-display text-sm sm:text-base font-bold text-[#26352F] dark:text-[#F0ECE3] truncate">
                {activeProject.name}
              </h2>
              <span className="font-mono text-xs text-[#B99A65] dark:text-[#E8C58C]">
                {activeProject.code}
              </span>
              <span aria-hidden="true" className="text-[#B99A65]">
                ·
              </span>
              <span
                className={`text-xs font-semibold ${
                  activeProject.status === 'On Track'
                    ? 'text-[#27865A]'
                    : activeProject.status === 'At Risk'
                    ? 'text-[#D69A28]'
                    : 'text-[#DC5555]'
                }`}
              >
                {activeProject.status}
              </span>
            </div>
            <div className="text-xs text-[#718078] dark:text-[#9BB1A7] flex flex-wrap items-center gap-1.5 mt-0.5">
              <MapPin className="w-3 h-3 shrink-0" />
              <span>{activeProject.location}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {formatNumberIN(activeProject.buaSqFt)} Sq.Ft ({activeProject.configuration})
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <select
            value={activeProject.id}
            onChange={(e) => setActiveProjectId(e.target.value)}
            aria-label="Switch Active Project Simulation"
            className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-medium text-[#26352F] dark:text-[#F0ECE3] focus:outline-none focus:border-[#B99A65]"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.city} · {p.progress}%)
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => navigateTo('site', 'project-location-map')}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold hover:bg-[#0B382D] transition-colors cursor-pointer shrink-0"
          >
            <MapPin className="w-3.5 h-3.5 text-[#E8C58C]" />
            <span>Track on Site Map</span>
          </button>

          <button
            type="button"
            onClick={() => navigateTo('office', 'office-imports')}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#F8F5EF] dark:bg-[#133A2F] text-xs font-semibold text-[#26352F] dark:text-[#F0ECE3] hover:border-[#B99A65] transition-colors cursor-pointer shrink-0"
          >
            <UploadCloud className="w-3.5 h-3.5 text-[#27865A]" />
            <span>Import Hub</span>
          </button>
        </div>
      </div>

      {erpDbSummary && (
        <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl px-5 py-3 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2 font-semibold text-[#26352F] dark:text-[#F0ECE3]">
            <Database className="w-4 h-4 text-[#27865A] shrink-0" />
            <span>Live ERP Registry Sync</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 font-mono tabular-nums text-[#718078] dark:text-[#9BB1A7]">
            <span>Staff: <strong className="text-[#26352F] dark:text-[#F0ECE3]">{erpDbSummary.counts.employees || 0}</strong></span>
            <span>Vendors: <strong className="text-[#26352F] dark:text-[#F0ECE3]">{erpDbSummary.counts.vendors || 0}</strong></span>
            <span>Expenses: <strong className="text-[#26352F] dark:text-[#F0ECE3]">{(erpDbSummary.counts.companyExpenses || 0) + (erpDbSummary.counts.siteExpenses || 0)}</strong></span>
            <span>Pending Approvals: <strong className="text-[#D69A28]">{erpDbSummary.counts.approvalsPending || 0}</strong></span>
            <span>CRM Clients: <strong className="text-[#26352F] dark:text-[#F0ECE3]">{erpDbSummary.counts.crmClients || 0}</strong></span>
            <span>RE Units: <strong className="text-[#26352F] dark:text-[#F0ECE3]">{erpDbSummary.counts.reUnits || 0}</strong></span>
          </div>
          <button
            type="button"
            onClick={() => navigateTo('office', 'office-imports')}
            className="text-xs font-semibold text-[#27865A] hover:underline whitespace-nowrap cursor-pointer"
          >
            View Import History →
          </button>
        </div>
      )}

      {/* 3. FOUR PROJECT-REACTIVE KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[#718078] dark:text-[#9BB1A7]">
            <span>Contract Value &amp; Certified RA</span>
            <Building2 className="w-4 h-4 text-[#B99A65]" />
          </div>
          <div className="font-mono text-2xl font-bold text-[#26352F] dark:text-[#F0ECE3] tabular-nums mt-2">
            {formatCrores(activeProject.baselineBudget)}
          </div>
          <div className="text-xs text-[#27865A] dark:text-[#27865A] mt-1.5 font-mono tabular-nums">
            Certified: {formatCrores(activeProject.certifiedWork)} · Paid:{' '}
            {formatCrores(activeProject.paidAmount)}
          </div>
        </div>

        <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[#718078] dark:text-[#9BB1A7]">
            <span>Site Workforce &amp; Plant</span>
            <Users className="w-4 h-4 text-[#27865A]" />
          </div>
          <div className="font-mono text-2xl font-bold text-[#26352F] dark:text-[#F0ECE3] tabular-nums mt-2">
            {formatNumberIN(activeProject.workforceCount)}{' '}
            <span className="text-sm font-normal text-[#718078] dark:text-[#9BB1A7]">
              Operatives
            </span>
          </div>
          <div className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-1.5 font-mono tabular-nums">
            {activeProject.cranesCount} Cranes · {projectData.totalRunHrs.toFixed(1)}h Run ·{' '}
            {projectData.projPTWs.length} PTWs
          </div>
        </div>

        <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[#718078] dark:text-[#9BB1A7]">
            <span>Statutory NOC &amp; Approval Gates</span>
            <FileWarning className="w-4 h-4 text-[#D69A28]" />
          </div>
          <div className="font-mono text-2xl font-bold text-[#D69A28] tabular-nums mt-2">
            {projectData.grantedApprovals}/{projectData.projApprovals.length}{' '}
            <span className="text-sm font-normal text-[#718078] dark:text-[#9BB1A7]">
              Approved ({projectData.pendingApprovals} Open)
            </span>
          </div>
          <div className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-1.5 truncate">
            {activeProject.siteMetrics.regulatoryNote}
          </div>
        </div>

        <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[#718078] dark:text-[#9BB1A7]">
            <span>Physical Completion &amp; SPI</span>
            <TrendingUp className="w-4 h-4 text-[#27865A]" />
          </div>
          <div className="flex items-baseline justify-between mt-2">
            <span className="font-mono text-2xl font-bold text-[#26352F] dark:text-[#F0ECE3] tabular-nums">
              {activeProject.progress}%
            </span>
            <span className="font-mono text-xs text-[#B99A65] dark:text-[#E8C58C] tabular-nums">
              SPI {projectData.spi.toFixed(2)} · M{activeProject.currentMonth}/
              {activeProject.durationMonths}
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-[#F8F5EF] dark:bg-[#133A2F] mt-2.5 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#27865A] transition-all duration-300"
              style={{ width: `${activeProject.progress}%` }}
            />
          </div>
        </div>
      </div>

      {/* 4. END-TO-END PROJECT WORKFLOW PIPELINE (APPROVALS -> OFFICE -> SITE -> CRM) */}
      <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3]">
              Unified Project Execution Workflow — {activeProject.name}
            </h3>
            <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
              Live cross-division pipeline connecting Approval &amp; NOC, Office Management, Site
              Management &amp; Real Estate CRM
            </p>
          </div>
          <span className="font-mono text-xs text-[#27865A] dark:text-[#27865A] font-semibold tabular-nums">
            {approvalPct}% Statutory Ready · {activeProject.progress}% Site Built
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5 items-stretch">
          {/* Stage 1: Approval & NOC */}
          <button
            onClick={() => navigateTo('approval', 'approval-workspace', undefined, 'dashboard')}
            className="text-left p-4 rounded-xl bg-[#F8F5EF]/65 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#B99A65] transition-colors flex flex-col justify-between group"
          >
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-[#B99A65] dark:text-[#E8C58C]">
                <span>01. Approval &amp; NOC (PANRCM)</span>
                <FileCheck2 className="w-4 h-4 text-[#27865A]" />
              </div>
              <div className="font-mono text-lg font-bold text-[#26352F] dark:text-[#F0ECE3] mt-2 tabular-nums">
                {projectData.grantedApprovals} / {projectData.projApprovals.length} Cleared
              </div>
              <div className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-1 font-mono tabular-nums">
                {projectData.scrutinyApprovals} Scrutiny · {projectData.actionNeededApprovals} Action
                Needed
              </div>
            </div>
            <div className="mt-3 pt-2.5 border-t border-[#E8DFD2] dark:border-[#1C3D34] flex items-center justify-between text-xs font-semibold text-[#27865A] dark:text-[#27865A]">
              <span>Challans {formatINR(projectData.challanPaid)}</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </button>

          {/* Stage 2: Office Management */}
          <button
            onClick={() => navigateTo('office', 'office-pmo')}
            className="text-left p-4 rounded-xl bg-[#F8F5EF]/65 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#B99A65] transition-colors flex flex-col justify-between group"
          >
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-[#B99A65] dark:text-[#E8C58C]">
                <span>02. Office Management</span>
                <BriefcaseBusiness className="w-4 h-4 text-[#B99A65]" />
              </div>
              <div className="font-mono text-lg font-bold text-[#26352F] dark:text-[#F0ECE3] mt-2 tabular-nums">
                {formatCrores(projectData.totalRABilled)} Billed
              </div>
              <div className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-1 font-mono tabular-nums">
                {projectData.projWBS.length} WBS Phases · POs {formatCrores(projectData.totalPOValue)}
              </div>
            </div>
            <div className="mt-3 pt-2.5 border-t border-[#E8DFD2] dark:border-[#1C3D34] flex items-center justify-between text-xs font-semibold text-[#27865A] dark:text-[#27865A]">
              <span>
                BOQ {formatCrores(projectData.totalBOQValue)} · {projectData.resultGRNs} Lab Hold
              </span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </button>

          {/* Stage 3: Site Management */}
          <button
            onClick={() => navigateTo('site', 'site-operations')}
            className="text-left p-4 rounded-xl bg-[#F8F5EF]/65 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#B99A65] transition-colors flex flex-col justify-between group"
          >
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-[#B99A65] dark:text-[#E8C58C]">
                <span>03. Site Management</span>
                <HardHat className="w-4 h-4 text-[#27865A]" />
              </div>
              <div className="font-mono text-lg font-bold text-[#26352F] dark:text-[#F0ECE3] mt-2 tabular-nums">
                {formatNumberIN(projectData.latestDPRCrew)} Workforce · {activeProject.progress}%
              </div>
              <div className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-1 font-mono tabular-nums">
                {projectData.projCubes.length} Cube Tests · {projectData.openNCRs} Open NCR ·{' '}
                {projectData.projPTWs.length} PTW
              </div>
            </div>
            <div className="mt-3 pt-2.5 border-t border-[#E8DFD2] dark:border-[#1C3D34] flex items-center justify-between text-xs font-semibold text-[#27865A] dark:text-[#27865A]">
              <span className="truncate">{activeProject.siteMetrics.primaryValue}</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </button>

          {/* Stage 4: Real Estate CRM */}
          <button
            onClick={() => navigateTo('crm', 'crm-workspace', 'dashboard')}
            className="text-left p-4 rounded-xl bg-[#F8F5EF]/65 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#B99A65] transition-colors flex flex-col justify-between group"
          >
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-[#B99A65] dark:text-[#E8C58C]">
                <span>04. Real Estate &amp; Handover</span>
                <Building className="w-4 h-4 text-[#B99A65]" />
              </div>
              <div className="font-mono text-lg font-bold text-[#26352F] dark:text-[#F0ECE3] mt-2 tabular-nums">
                {projectData.collectedCr > 0
                  ? formatCrores(projectData.collectedCr)
                  : `${projectData.soldUnits} / ${projectData.projUnits.length || 0} Units`}
              </div>
              <div className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-1 font-mono tabular-nums">
                {projectData.projLeads.length} Leads ·{' '}
                {projectData.demandCr > 0
                  ? `Demand ${formatCrores(projectData.demandCr)}`
                  : `${activeProject.type.split(' ')[0]} Asset`}
              </div>
            </div>
            <div className="mt-3 pt-2.5 border-t border-[#E8DFD2] dark:border-[#1C3D34] flex items-center justify-between text-xs font-semibold text-[#27865A] dark:text-[#27865A]">
              <span>Target OC: {activeProject.targetDate}</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </button>
        </div>
      </div>

      {/* 5. PROJECT VISUAL GALLERY & LIVE SITE WORKINGS SHOWCASE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7 bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3]">
                Active Project Visuals &amp; Site Workings
              </h3>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                Live project photography, active work packages &amp; shift execution for{' '}
                {activeProject.name}
              </p>
            </div>
            <span className="font-mono text-xs text-[#B99A65] dark:text-[#E8C58C] shrink-0">
              {activeProject.consultant}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="relative h-44 rounded-lg overflow-hidden border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#062B23]">
              <img
                key={`proj-img-${activeProject.id}`}
                src={activeProject.image}
                alt={`${activeProject.name} Elevation`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
              <div className="absolute bottom-3 left-3.5 right-3.5 text-white">
                <div className="text-[11px] font-medium text-[#E8C58C]">{activeProject.type}</div>
                <div className="text-sm font-bold truncate">{activeProject.name}</div>
              </div>
            </div>

            <div className="relative h-44 rounded-lg overflow-hidden border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#062B23]">
              <img
                key={`site-img-${activeProject.id}`}
                src={activeProject.siteImage || activeProject.image}
                alt={`${activeProject.name} Construction Site`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
              <div className="absolute bottom-3 left-3.5 right-3.5 text-white">
                <div className="text-[11px] font-medium text-[#E8C58C]">Active Construction Site</div>
                <div className="text-sm font-bold truncate">
                  {activeProject.siteMetrics.primaryLabel}: {activeProject.siteMetrics.primaryValue}
                </div>
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-[#E8DFD2] dark:border-[#1C3D34] space-y-2">
            <div className="text-xs font-semibold text-[#B99A65] dark:text-[#E8C58C]">
              Current Site Workings &amp; Execution Focus
            </div>
            <p className="text-sm text-[#26352F] dark:text-[#F0ECE3] leading-relaxed">
              {activeProject.activeSiteFocus}
            </p>
            {projectData.latestDPR && (
              <div className="text-xs text-[#718078] dark:text-[#9BB1A7] pt-1 font-mono">
                Latest Shift ({projectData.latestDPR.date}):{' '}
                <span className="text-[#27865A] font-semibold">
                  {projectData.latestDPR.achievedQty}
                </span>{' '}
                · {projectData.latestDPR.weather}
              </div>
            )}
          </div>
        </div>

        {/* Dark Emerald Live Site Operations & Milestone Card */}
        <div
          className="lg:col-span-5 rounded-xl overflow-hidden border border-[#1C3D34] text-[#F4EEE4] flex flex-col justify-between p-5"
          style={{ background: 'linear-gradient(160deg, #062B23 0%, #0E342D 100%)' }}
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#E8C58C]">
                <HardHat className="w-4 h-4" />
                <span>Live Site Operations &amp; Milestone Gates</span>
              </div>
              <span className="font-mono text-xs text-white tabular-nums">
                {activeProject.controlMode} Mode
              </span>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#9BB1A7]">{activeProject.siteMetrics.primaryLabel}</span>
                <span className="font-mono font-semibold text-white text-right">
                  {activeProject.siteMetrics.primaryValue}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#9BB1A7]">{activeProject.siteMetrics.secondaryLabel}</span>
                <span className="font-mono font-semibold text-[#E8C58C] text-right">
                  {activeProject.siteMetrics.secondaryValue}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#9BB1A7]">{activeProject.siteMetrics.tertiaryLabel}</span>
                <span className="font-mono font-semibold text-white text-right">
                  {activeProject.siteMetrics.tertiaryValue}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/10">
                <span className="text-[#9BB1A7]">Plant Run vs Downtime</span>
                <span className="font-mono text-white tabular-nums text-right">
                  {projectData.totalRunHrs.toFixed(1)} hrs active ·{' '}
                  {projectData.totalDowntimeHrs.toFixed(1)} hrs idle
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-white/10 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-[#E8C58C]">
                <span className="flex items-center gap-1.5">
                  <CalendarClock className="w-3.5 h-3.5" />
                  <span>Upcoming Project Milestones</span>
                </span>
                <span className="font-mono text-[11px] text-[#9BB1A7] tabular-nums">
                  Target: {activeProject.targetDate}
                </span>
              </div>

              {projectData.projMilestones.length === 0 ? (
                <div className="text-xs text-[#C4D2CB]">
                  Regulatory Gate: {activeProject.siteMetrics.regulatoryNote}
                </div>
              ) : (
                <div className="space-y-1.5">
                  {projectData.projMilestones.slice(0, 3).map((ms) => (
                    <div
                      key={ms.id}
                      className="flex items-center justify-between gap-2 text-xs py-1 border-b border-white/5 last:border-0"
                    >
                      <span className="text-[#DCE5E2] truncate">{ms.title}</span>
                      <span
                        className={`font-mono text-[11px] shrink-0 tabular-nums ${
                          ms.status === 'Completed'
                            ? 'text-[#27865A]'
                            : ms.status === 'At-Risk' || ms.status === 'Delayed'
                            ? 'text-[#F0B96B]'
                            : 'text-[#E8C58C]'
                        }`}
                      >
                        M{ms.forecastMonth} · {ms.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-4 mt-4 border-t border-white/10">
            <button
              onClick={() => navigateTo('site', 'site-operations')}
              className="py-2 px-3 rounded-lg bg-[#B99A65] hover:bg-[#C7AC82] text-[#062B23] font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <span>Site Operations</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => navigateTo('approval', 'approval-workspace', undefined, 'dashboard')}
              className="py-2 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-white font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <span>Approvals &amp; NOC</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* 6. OFFICE MANAGEMENT CHARTS: S-CURVE + BUDGET DONUT + COMMERCIAL CASHFLOW */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-5 bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="font-display text-sm font-bold text-[#26352F] dark:text-[#F0ECE3]">
                Office PMO: Planned vs Earned S-Curve
              </h3>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                Cumulative schedule progress ({activeProject.controlMode})
              </p>
            </div>
            <button
              onClick={() => navigateTo('office', 'office-pmo')}
              className="text-xs font-medium text-[#27865A] hover:underline flex items-center gap-1 whitespace-nowrap"
            >
              <span>PMO</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex-1 min-h-[240px] relative">
            <canvas ref={sCurveCanvasRef} />
          </div>
        </div>

        <div className="lg:col-span-4 bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="font-display text-sm font-bold text-[#26352F] dark:text-[#F0ECE3]">
                Office Finance: Commercial Bar Graph
              </h3>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                Budget vs BOQ, RA Certified, Paid &amp; POs (₹ Cr)
              </p>
            </div>
            <button
              onClick={() => navigateTo('office', 'office-finance')}
              className="text-xs font-medium text-[#27865A] hover:underline flex items-center gap-1 whitespace-nowrap"
            >
              <span>Finance</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex-1 min-h-[240px] relative">
            <canvas ref={commercialBarCanvasRef} />
          </div>
        </div>

        <div className="lg:col-span-3 bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 flex flex-col">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="font-display text-sm font-bold text-[#26352F] dark:text-[#F0ECE3]">
                Cost Allocation
              </h3>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                {formatCrores(activeProject.baselineBudget)} Total
              </p>
            </div>
            <ShieldCheck className="w-4 h-4 text-[#B99A65]" />
          </div>
          <div className="flex-1 min-h-[240px] relative">
            <canvas ref={donutCanvasRef} />
          </div>
        </div>
      </div>

      {/* 7. CROSS-DIVISION CHARTS: WBS PHASES (OFFICE) + WORKFORCE TRADES (SITE) + APPROVAL GATES (PANRCM) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-4 bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="font-display text-sm font-bold text-[#26352F] dark:text-[#F0ECE3]">
                WBS Phase Completion (Office)
              </h3>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                Work breakdown structure progress %
              </p>
            </div>
            <button
              onClick={() => navigateTo('office', 'office-pmo')}
              className="text-xs font-medium text-[#27865A] hover:underline flex items-center gap-1 whitespace-nowrap"
            >
              <span>Gantt</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex-1 min-h-[250px] relative">
            <canvas ref={wbsBarCanvasRef} />
          </div>
        </div>

        <div className="lg:col-span-3 bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="font-display text-sm font-bold text-[#26352F] dark:text-[#F0ECE3]">
                Site Workforce Trades (Site)
              </h3>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                {formatNumberIN(projectData.latestDPRCrew)} active site operatives
              </p>
            </div>
            <button
              onClick={() => navigateTo('site', 'site-operations')}
              className="text-xs font-medium text-[#27865A] hover:underline flex items-center gap-1 whitespace-nowrap"
            >
              <span>DPR</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex-1 min-h-[250px] relative">
            <canvas ref={siteTradeCanvasRef} />
          </div>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="font-display text-sm font-bold text-[#26352F] dark:text-[#F0ECE3]">
                Statutory Approvals by Stage (Approval &amp; NOC)
              </h3>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                {projectData.grantedApprovals} Approved · {projectData.scrutinyApprovals} Scrutiny ·{' '}
                {projectData.actionNeededApprovals} Action Needed
              </p>
            </div>
            <button
              onClick={() => navigateTo('approval', 'approval-workspace', undefined, 'dashboard')}
              className="text-xs font-medium text-[#27865A] hover:underline flex items-center gap-1 whitespace-nowrap"
            >
              <span>PANRCM</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex-1 min-h-[250px] relative">
            <canvas ref={approvalStageCanvasRef} />
          </div>
        </div>
      </div>

      {/* 8. ACTIONABLE TASKS + AI PMO EXECUTIVE DIRECTIVES */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display text-sm font-bold text-[#26352F] dark:text-[#F0ECE3]">
                Actionable Project Tasks
              </h3>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                {projectData.pendingTasks.length} pending · {activeProject.shortName}
              </p>
            </div>
            <button
              onClick={() => setNewTaskOpen(true)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] text-xs font-medium text-[#26352F] dark:text-[#F0ECE3] hover:border-[#B99A65] border border-[#E8DFD2] dark:border-[#1C3D34]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Task</span>
            </button>
          </div>

          <div className="space-y-2.5 flex-1">
            {projectData.projTasks.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#718078] dark:text-[#9BB1A7]">
                No tasks logged for {activeProject.name} yet.
              </div>
            ) : (
              projectData.projTasks.map((task) => {
                const isDone = task.status === 'Resolved';
                return (
                  <div
                    key={task.id}
                    onClick={() => setSelectedTask(task)}
                    className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                      isDone
                        ? 'bg-[#F8F5EF] dark:bg-[#0B221D] border-[#E8DFD2] dark:border-[#1C3D34] opacity-65'
                        : 'bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#B99A65]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-[#B99A65] dark:text-[#E8C58C]">
                          {task.category} · Due {task.dueDate}
                        </div>
                        <div
                          className={`text-sm font-medium mt-0.5 ${
                            isDone
                              ? 'line-through text-[#718078]'
                              : 'text-[#26352F] dark:text-[#F0ECE3]'
                          }`}
                        >
                          {task.title}
                        </div>
                        <div className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-1">
                          Owner: {task.assignee} · {task.status}
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-semibold shrink-0 ${
                          isDone
                            ? 'text-[#27865A]'
                            : task.priority === 'High'
                            ? 'text-[#DC5555]'
                            : 'text-[#D69A28]'
                        }`}
                      >
                        {isDone ? 'Resolved' : task.priority}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="lg:col-span-7 bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#B99A65] dark:text-[#E8C58C]" />
              <div>
                <h3 className="font-display text-sm font-bold text-[#26352F] dark:text-[#F0ECE3]">
                  AI PMO Executive Directives &amp; Proactive Insights
                </h3>
                <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                  Calibrated for {activeProject.name} ({activeProject.city})
                </p>
              </div>
            </div>
            <button
              onClick={() => navigateTo('ai', 'ai-workspace')}
              className="px-3 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-medium hover:bg-[#0B382D] transition-colors whitespace-nowrap"
            >
              Launch AI Audit
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 flex-1">
            {directives.map((dir) => (
              <div
                key={dir.tag}
                className="p-4 rounded-xl bg-[#F8F5EF]/70 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] flex flex-col justify-between"
              >
                <div>
                  <div className="text-[11px] font-semibold text-[#B99A65] dark:text-[#E8C58C]">
                    {dir.tag}
                  </div>
                  <h4 className="font-display text-sm font-bold text-[#26352F] dark:text-[#F0ECE3] mt-1 leading-snug">
                    {dir.title}
                  </h4>
                  <p className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-2 leading-relaxed">
                    {dir.detail}
                  </p>
                </div>
                <button
                  onClick={dir.onAction}
                  className="mt-4 pt-2.5 border-t border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold text-[#27865A] dark:text-[#27865A] hover:underline flex items-center justify-between w-full"
                >
                  <span>{dir.actionLabel}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 9. PORTFOLIO PROJECTS INTERACTIVE TABLE */}
      <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-sm font-bold text-[#26352F] dark:text-[#F0ECE3]">
              Active Indian Construction &amp; Real Estate Portfolio
            </h3>
            <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
              Click any project row to switch &amp; simulate all charts, workflows &amp; data above
            </p>
          </div>
          <span className="font-mono text-xs text-[#B99A65] dark:text-[#E8C58C] tabular-nums">
            {projects.length} Active Sites
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E8DFD2] dark:border-[#1C3D34] bg-[#F8F5EF]/60 dark:bg-[#133A2F] text-[11px] font-semibold text-[#718078] dark:text-[#9BB1A7]">
                <th className="py-2.5 px-4">Project &amp; Code</th>
                <th className="py-2.5 px-4">City / Type</th>
                <th className="py-2.5 px-4 text-right">Contract Value</th>
                <th className="py-2.5 px-4 text-right">Certified RA</th>
                <th className="py-2.5 px-4 text-right">Workforce</th>
                <th className="py-2.5 px-4">Progress</th>
                <th className="py-2.5 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34] text-[13px]">
              {projects.map((p) => {
                const isSelected = p.id === activeProject.id;
                return (
                  <tr
                    key={p.id}
                    onClick={() => setActiveProjectId(p.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#F4EEE4] dark:bg-[#133A2F]'
                        : 'hover:bg-[#F8F5EF] dark:hover:bg-[#182220]'
                    }`}
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={p.image}
                          alt={p.name}
                          referrerPolicy="no-referrer"
                          className="w-10 h-8 rounded-md object-cover border border-[#E8DFD2] dark:border-[#1C3D34] shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-[#26352F] dark:text-[#F0ECE3] truncate">
                            {p.name}
                          </div>
                          <div className="font-mono text-[11px] text-[#B99A65] dark:text-[#E8C58C]">
                            {p.code} · {p.configuration}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-[#26352F] dark:text-[#F0ECE3]">{p.city}</div>
                      <div className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                        {p.type}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">
                      {formatCrores(p.baselineBudget)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#27865A] dark:text-[#27865A]">
                      {formatCrores(p.certifiedWork)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {p.workforceCount}
                    </td>
                    <td className="py-3 px-4 w-40">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-[#E8DFD2] dark:bg-[#1C3D34] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#27865A]"
                            style={{ width: `${p.progress}%` }}
                          />
                        </div>
                        <span className="font-mono text-xs tabular-nums w-9 text-right">
                          {p.progress}%
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-xs font-semibold ${
                          p.status === 'On Track'
                            ? 'text-[#27865A]'
                            : p.status === 'At Risk'
                            ? 'text-[#D69A28]'
                            : 'text-[#DC5555]'
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Task Action Modal */}
      {selectedTask && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-[#B99A65] dark:text-[#E8C58C]">
                  {selectedTask.category} · Due {selectedTask.dueDate}
                </div>
                <h4 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3] mt-1">
                  {selectedTask.title}
                </h4>
              </div>
              <button
                onClick={() => setSelectedTask(null)}
                className="p-1 rounded-md text-[#718078] hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-4 text-xs text-[#718078] dark:text-[#9BB1A7] space-y-1">
              <div>Assigned To: {selectedTask.assignee}</div>
              <div>Current Status: {selectedTask.status}</div>
              <div>Priority: {selectedTask.priority}</div>
            </div>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                onClick={() => {
                  resolveTask(selectedTask.id, 'In Review');
                  setSelectedTask(null);
                }}
                className="px-3 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-medium flex items-center gap-1.5 hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F]"
              >
                <Clock className="w-3.5 h-3.5 text-[#D69A28]" />
                <span>Mark In Review</span>
              </button>
              <button
                onClick={() => {
                  resolveTask(selectedTask.id, 'Resolved');
                  setSelectedTask(null);
                }}
                className="px-3.5 py-2 rounded-lg bg-[#27865A] text-white text-xs font-semibold hover:bg-[#377059] flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Resolve &amp; Close</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* New Task Modal */}
      {newTaskOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateTask}
            className="w-full max-w-md bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h4 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3]">
                Log Actionable Task ({activeProject.code})
              </h4>
              <button
                type="button"
                onClick={() => setNewTaskOpen(false)}
                className="p-1 text-[#718078]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Task Title</label>
              <input
                type="text"
                required
                value={newTaskForm.title}
                onChange={(e) => setNewTaskForm({ ...newTaskForm, title: e.target.value })}
                placeholder="e.g. Obtain BMC Drainage NOC or Sign RA-05"
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Category</label>
                <select
                  value={newTaskForm.category}
                  onChange={(e) =>
                    setNewTaskForm({
                      ...newTaskForm,
                      category: e.target.value as TaskItem['category'],
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                >
                  <option>Statutory</option>
                  <option>Commercial</option>
                  <option>Site Ops</option>
                  <option>QA/QC</option>
                  <option>CRM</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Priority</label>
                <select
                  value={newTaskForm.priority}
                  onChange={(e) =>
                    setNewTaskForm({
                      ...newTaskForm,
                      priority: e.target.value as TaskItem['priority'],
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                >
                  <option>High</option>
                  <option>Medium</option>
                  <option>Low</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Assignee</label>
                <input
                  type="text"
                  value={newTaskForm.assignee}
                  onChange={(e) => setNewTaskForm({ ...newTaskForm, assignee: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Due Date</label>
                <input
                  type="date"
                  value={newTaskForm.dueDate}
                  onChange={(e) => setNewTaskForm({ ...newTaskForm, dueDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setNewTaskOpen(false)}
                className="px-3 py-2 rounded-lg text-xs font-medium border border-[#E8DFD2] dark:border-[#1C3D34]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold"
              >
                Save Task
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
