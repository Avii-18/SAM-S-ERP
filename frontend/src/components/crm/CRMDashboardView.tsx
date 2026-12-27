import React, { useEffect, useRef } from 'react';
import Chart from 'chart.js/auto';
import {
  Users,
  Building2,
  IndianRupee,
  Landmark,
  Clock,
  ShieldAlert,
  Download,
  Bot,
  Scale,
  ArrowUpRight,
} from 'lucide-react';
import type {
  CRMTabId,
  CrmLiveBooking,
  CrmLiveCollection,
  CrmLiveHandover,
  CrmLiveLead,
  CrmLiveTicket,
  CrmLiveUnit,
  CrmLoanRecord,
  CrmProjectRate,
  CrmStatutoryConfig,
} from '../../types/erp';
import { formatCrores } from '../../utils/formatters';
import {
  addDaysIso,
  calcGrossDemand,
  calcOverdueInterest,
  isOverdueDemand,
  todayIso,
} from './crmUtils';

interface CRMDashboardViewProps {
  theme: 'light' | 'dark';
  projectFilter: string;
  cfg: CrmStatutoryConfig;
  projects: CrmProjectRate[];
  units: CrmLiveUnit[];
  leads: CrmLiveLead[];
  bookings: CrmLiveBooking[];
  loans: CrmLoanRecord[];
  collections: CrmLiveCollection[];
  handovers: CrmLiveHandover[];
  tickets: CrmLiveTicket[];
  onNavigateTab: (tab: CRMTabId) => void;
  onOpenAiTelecaller: () => void;
  onOpenSettings: () => void;
  onExportMis: () => void;
}

export const CRMDashboardView: React.FC<CRMDashboardViewProps> = ({
  theme,
  projectFilter,
  cfg,
  projects,
  units,
  leads,
  bookings,
  loans,
  collections,
  handovers,
  tickets,
  onNavigateTab,
  onOpenAiTelecaller,
  onOpenSettings,
  onExportMis,
}) => {
  const doughnutRef = useRef<HTMLCanvasElement>(null);
  const barRef = useRef<HTMLCanvasElement>(null);

  const verifiedCols = collections.filter(
    (c) => c.status === 'Verified' || c.status === 'Cleared to RERA Escrow'
  );
  const overdueCols = collections.filter(isOverdueDemand);
  const verifiedBase = verifiedCols.reduce((s, c) => s + c.amount, 0);
  const verifiedGross = verifiedCols.reduce(
    (s, c) => s + calcGrossDemand(c, units, cfg),
    0
  );
  const overdueGross = overdueCols.reduce(
    (s, c) => s + calcGrossDemand(c, units, cfg),
    0
  );
  const overdueInterest = overdueCols.reduce(
    (s, c) => s + calcOverdueInterest(c, units, cfg),
    0
  );
  const totalAV = bookings.reduce((s, b) => s + b.av, 0);
  const unsoldVal = units
    .filter((u) => u.status === 'Available' || u.status === 'On Hold')
    .reduce((s, u) => s + u.area * u.rate, 0);

  const availCount = units.filter((u) => u.status === 'Available').length;
  const holdCount = units.filter((u) => u.status === 'On Hold').length;
  const bookedCount = units.filter(
    (u) => u.status === 'Booked' || u.status === 'Handover'
  ).length;

  const unassignedCount = leads.filter((l) => l.exec === 'Unassigned').length;
  const visitCount = leads.filter((l) => l.stage === 'Visit Scheduled').length;

  const countStages = (arr: string[]) =>
    leads.filter((l) => arr.includes(l.stage)).length;
  const funnel = [
    { label: 'Total Enquiries', count: leads.length, color: 'bg-[#062B23] dark:bg-[#B99A65]' },
    {
      label: 'Qualified Leads',
      count: countStages(['Qualified', 'Visit Scheduled', 'Negotiation', 'Converted']),
      color: 'bg-[#0B382D] dark:bg-[#C8A76E]',
    },
    {
      label: 'Site Gallery Visits',
      count: countStages(['Visit Scheduled', 'Negotiation', 'Converted']),
      color: 'bg-[#B99A65]',
    },
    {
      label: 'Price Negotiation',
      count: countStages(['Negotiation', 'Converted']),
      color: 'bg-[#D69A28]',
    },
    { label: 'Bookings Confirmed', count: bookings.length, color: 'bg-[#27865A]' },
  ];

  const sec13BreachCount = bookings.filter(
    (b) => b.av > 0 && b.paid / b.av > 0.1001 && b.afs !== 'Registered at SRO'
  ).length;
  const tds26QbCount = bookings.filter((b) => b.av >= 5_000_000).length;
  const ocPendingCount = handovers.filter((h) => h.status === 'Not Ready').length;
  const slaBreachCount = tickets.filter(
    (t) => t.status !== 'Resolved' && addDaysIso(t.date, 30) < todayIso()
  ).length;

  const loanSanctioned = loans.reduce((s, l) => s + l.sanctioned, 0);
  const loanDisbursed = loans.reduce((s, l) => s + l.disbursed, 0);

  useEffect(() => {
    const isDark = theme === 'dark';
    const textColor = isDark ? '#9BB1A7' : '#718078';
    const gridColor = isDark ? 'rgba(255,255,255,0.07)' : 'rgba(38,53,47,0.08)';

    let ch1: Chart | null = null;
    let ch2: Chart | null = null;

    if (doughnutRef.current) {
      ch1 = new Chart(doughnutRef.current, {
        type: 'doughnut',
        data: {
          labels: ['Available', 'On Hold', 'Booked / Handover'],
          datasets: [
            {
              data: [availCount, holdCount, bookedCount],
              backgroundColor: [
                '#10B981',
                '#F59E0B',
                isDark ? '#6366F1' : '#062B23',
              ],
              borderWidth: 0,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '70%',
          plugins: { legend: { display: false } },
        },
      });
    }

    if (barRef.current) {
      const activeProjs =
        projectFilter === 'all'
          ? projects
          : projects.filter((p) => p.name === projectFilter);
      const pLabels = activeProjs.map((p) => p.name);
      const unitProjMap = new Map(units.map((u) => [u.no, u.project]));
      const pBooked = activeProjs.map((p) => {
        const total = bookings
          .filter((b) => unitProjMap.get(b.unit) === p.name)
          .reduce((s, b) => s + b.av, 0);
        return +(total / 1e7).toFixed(2);
      });
      const pUnsold = activeProjs.map((p) => {
        const total = units
          .filter(
            (u) =>
              u.project === p.name &&
              (u.status === 'Available' || u.status === 'On Hold')
          )
          .reduce((s, u) => s + u.area * u.rate, 0);
        return +(total / 1e7).toFixed(2);
      });

      ch2 = new Chart(barRef.current, {
        type: 'bar',
        data: {
          labels: pLabels,
          datasets: [
            {
              label: 'Booked (₹ Cr)',
              data: pBooked,
              backgroundColor: isDark ? '#F97316' : '#062B23',
              borderRadius: 4,
            },
            {
              label: 'Unsold (₹ Cr)',
              data: pUnsold,
              backgroundColor: isDark ? '#475569' : '#B99A65',
              borderRadius: 4,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            x: {
              stacked: true,
              ticks: { color: textColor, font: { size: 11 } },
              grid: { display: false },
            },
            y: {
              stacked: true,
              ticks: { color: textColor, font: { size: 11 } },
              grid: { color: gridColor },
            },
          },
          plugins: {
            legend: {
              labels: { color: textColor, font: { size: 11 } },
            },
          },
        },
      });
    }

    return () => {
      ch1?.destroy();
      ch2?.destroy();
    };
  }, [
    theme,
    projectFilter,
    projects,
    units,
    bookings,
    availCount,
    holdCount,
    bookedCount,
  ]);

  const kpis = [
    {
      label: 'Active Enquiries',
      value: String(leads.length),
      sub: `${unassignedCount} unassigned · ${visitCount} visits`,
      tone: 'text-[#062B23] dark:text-[#F0ECE3]',
      icon: <Users className="w-4 h-4 text-[#B99A65]" />,
    },
    {
      label: 'Booked Sales Value',
      value: formatCrores(totalAV),
      sub: `${bookings.length} sold · Unsold ${formatCrores(unsoldVal)}`,
      tone: 'text-[#062B23] dark:text-[#E8C58C]',
      icon: <Building2 className="w-4 h-4 text-[#B99A65]" />,
    },
    {
      label: 'Verified Collections',
      value: formatCrores(verifiedGross),
      sub: `Ex-GST: ${formatCrores(verifiedBase)}`,
      tone: 'text-[#27865A] dark:text-[#6EE7B7]',
      icon: <IndianRupee className="w-4 h-4 text-[#27865A]" />,
    },
    {
      label: `${cfg.esc}% RERA Escrow`,
      value: formatCrores((verifiedBase * cfg.esc) / 100),
      sub: `${100 - cfg.esc}% Free: ${formatCrores(
        (verifiedBase * (100 - cfg.esc)) / 100
      )}`,
      tone: 'text-[#0B382D] dark:text-[#E8C58C]',
      icon: <Scale className="w-4 h-4 text-[#B99A65]" />,
    },
    {
      label: 'Home Loan Pipeline',
      value: formatCrores(loanSanctioned),
      sub: `Disbursed: ${formatCrores(loanDisbursed)}`,
      tone: 'text-[#26352F] dark:text-[#F0ECE3]',
      icon: <Landmark className="w-4 h-4 text-[#B99A65]" />,
    },
    {
      label: 'Overdue Demands',
      value: formatCrores(overdueGross),
      sub: `${overdueCols.length} overdue · Int ${formatCrores(overdueInterest)}`,
      tone: overdueCols.length > 0 ? 'text-[#DC5555]' : 'text-[#27865A]',
      icon: <Clock className="w-4 h-4 text-[#DC5555]" />,
    },
  ];

  const complianceCards = [
    {
      title: 'MahaRERA Sec 13 (10% Advance Cap)',
      desc: sec13BreachCount
        ? `${sec13BreachCount} booking(s) >10% without registered AFS`
        : 'All bookings compliant with 10% cap',
      btn: 'Review',
      alert: sec13BreachCount > 0,
      onClick: () => onNavigateTab('bookings'),
    },
    {
      title: `RERA Designated Account (${cfg.esc}%)`,
      desc: `${formatCrores((verifiedBase * cfg.esc) / 100)} locked for construction & land cost`,
      btn: 'Escrow',
      alert: false,
      onClick: () => onNavigateTab('collections'),
    },
    {
      title: 'BMC OC & Fire NOC Gates',
      desc: `${ocPendingCount} unit(s) awaiting OC / Fire NOC / Meters`,
      btn: 'Checklist',
      alert: false,
      onClick: () => onNavigateTab('handover'),
    },
    {
      title: 'TDS 1% u/s 194-IA (Form 26QB)',
      desc: `${tds26QbCount} booking(s) ≥ ₹50 L require Form 16B proof`,
      btn: 'Verify',
      alert: false,
      onClick: () => onNavigateTab('bookings'),
    },
    {
      title: 'RERA Sec 14(3) 30-Day DLP SLA',
      desc: slaBreachCount
        ? `${slaBreachCount} defect ticket(s) breached 30-day SLA`
        : 'All open snags within 30-day statutory SLA',
      btn: 'Snags',
      alert: slaBreachCount > 0,
      onClick: () => onNavigateTab('dlp'),
    },
    {
      title: 'Statutory Delay Interest',
      desc: `SBI MCLR ${cfg.mclr}% + 2% = ${(cfg.mclr + 2).toFixed(1)}% p.a.`,
      btn: 'Rates',
      alert: false,
      onClick: onOpenSettings,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Executive Hero Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#062B23] via-[#0B382D] to-[#133A2F] border border-[#1C3D34] p-5 text-[#F0ECE3] flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="font-display text-lg md:text-xl font-bold text-white">
              Mumbai Real Estate &amp; Construction CRM
            </h2>
            <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-md bg-[#B99A65]/20 text-[#E8C58C] border border-[#B99A65]/40">
              ₹ INR Live · MahaRERA / BMC / IGR
            </span>
          </div>
          <p className="text-xs text-[#C4D2CB] mt-1">
            Consolidated multi-department command center: Pre-Sales, RERA Carpet Inventory, Home Loans, {cfg.esc}% Escrow &amp; BMC Possession.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExportMis}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-[#E8C58C]" />
            <span>Export MIS CSV</span>
          </button>
          <button
            type="button"
            onClick={onOpenAiTelecaller}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F59E0B] hover:bg-[#FBBF24] text-[#062B23] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Bot className="w-3.5 h-3.5" />
            <span>AI Telecaller (HI / MR / EN)</span>
          </button>
        </div>
      </div>

      {/* 6 Executive KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
        {kpis.map((k) => (
          <div
            key={k.label}
            className="erp-card p-4 flex flex-col justify-between"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-[11px] font-medium text-[#718078] dark:text-[#9BB1A7]">
                {k.label}
              </span>
              {k.icon}
            </div>
            <div className={`font-mono tabular-nums text-xl font-bold mt-2 ${k.tone}`}>
              {k.value}
            </div>
            <p className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-1 truncate">
              {k.sub}
            </p>
          </div>
        ))}
      </div>

      {/* Charts & Conversion Funnel */}
      <div className="grid lg:grid-cols-3 gap-5">
        <div className="erp-card p-4 flex flex-col justify-between">
          <div>
            <h3 className="font-display text-sm font-bold text-[#26352F] dark:text-[#F0ECE3] mb-3">
              Inventory Absorption
            </h3>
            <div className="h-44">
              <canvas ref={doughnutRef} />
            </div>
          </div>
          <div className="grid grid-cols-3 text-center text-xs border-t border-[#E8DFD2] dark:border-[#1C3D34] pt-3 mt-3">
            <div>
              <span className="text-[#27865A] font-medium">Available</span>
              <p className="font-mono font-bold text-sm mt-0.5">{availCount}</p>
            </div>
            <div>
              <span className="text-[#D69A28] font-medium">On Hold</span>
              <p className="font-mono font-bold text-sm mt-0.5">{holdCount}</p>
            </div>
            <div>
              <span className="text-[#062B23] dark:text-[#E8C58C] font-medium">
                Booked/Sold
              </span>
              <p className="font-mono font-bold text-sm mt-0.5">{bookedCount}</p>
            </div>
          </div>
        </div>

        <div className="erp-card p-4">
          <h3 className="font-display text-sm font-bold text-[#26352F] dark:text-[#F0ECE3] mb-3">
            Project Revenue Mix (₹ Cr)
          </h3>
          <div className="h-56">
            <canvas ref={barRef} />
          </div>
        </div>

        <div className="erp-card p-4">
          <h3 className="font-display text-sm font-bold text-[#26352F] dark:text-[#F0ECE3] mb-3">
            Conversion Funnel
          </h3>
          <div className="space-y-3">
            {funnel.map((f) => {
              const pct = Math.max(
                6,
                Math.round((f.count / Math.max(1, funnel[0].count)) * 100)
              );
              return (
                <div key={f.label}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-[#26352F] dark:text-[#DCE5E0]">
                      {f.label}
                    </span>
                    <b className="font-mono tabular-nums">{f.count}</b>
                  </div>
                  <div className="bg-[#F4EEE4] dark:bg-[#133A2F] h-2.5 rounded-full overflow-hidden">
                    <div
                      className={`${f.color} h-full rounded-full transition-all`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Statutory & Departmental Action Notices */}
      <div className="erp-card p-4">
        <div className="flex items-center gap-2 mb-3">
          <ShieldAlert className="w-4 h-4 text-[#B99A65]" />
          <h3 className="font-display text-sm font-bold text-[#26352F] dark:text-[#F0ECE3]">
            MahaRERA, BMC &amp; Tax Compliance Alerts
          </h3>
        </div>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
          {complianceCards.map((c) => (
            <div
              key={c.title}
              className={`flex items-center justify-between gap-3 p-3 rounded-xl border ${
                c.alert
                  ? 'bg-[#DC5555]/8 border-[#DC5555]/30'
                  : 'bg-[#F8F5EF] dark:bg-[#133A2F]/60 border-[#E8DFD2] dark:border-[#1C3D34]'
              }`}
            >
              <div className="min-w-0">
                <p className="font-semibold text-xs text-[#26352F] dark:text-[#F0ECE3]">
                  {c.title}
                </p>
                <p className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-0.5">
                  {c.desc}
                </p>
              </div>
              <button
                type="button"
                onClick={c.onClick}
                className={`shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  c.alert
                    ? 'bg-[#DC5555] text-white border-[#DC5555] hover:bg-[#B83838]'
                    : 'bg-white dark:bg-[#0D2620] text-[#062B23] dark:text-[#E8C58C] border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#B99A65]'
                }`}
              >
                <span>{c.btn}</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
