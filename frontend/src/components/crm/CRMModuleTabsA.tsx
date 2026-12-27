import React, { useMemo, useState } from 'react';
import {
  Banknote,
  Bot,
  Building,
  CheckCircle2,
  Download,
  FileSignature,
  FileSpreadsheet,
  FileText,
  Landmark,
  MessageCircle,
  Paperclip,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { crmApi } from '../../services/crmApi';
import type {
  CRMTabId,
  CrmLiveBooking,
  CrmLiveLead,
  CrmLiveQuote,
  CrmLiveTask,
  CrmLiveUnit,
  CrmLiveWorkspaceData,
  CrmLoanRecord,
  CrmProjectRate,
  CrmStatutoryConfig,
} from '../../types/erp';
import { formatCrores, formatINR } from '../../utils/formatters';
import {
  BANKS,
  LEAD_SOURCES,
  LEAD_STAGES,
  SALES_EXECS,
  UNIT_CONFIGS,
  addDaysIso,
  calcCostSheet,
  downloadMahaReraAfsDoc,
  statusToneClass,
  todayIso,
} from './crmUtils';

interface CRMModuleTabsAProps {
  activeTab: CRMTabId;
  cfg: CrmStatutoryConfig;
  projects: CrmProjectRate[];
  units: CrmLiveUnit[];
  leads: CrmLiveLead[];
  tasks: CrmLiveTask[];
  quotes: CrmLiveQuote[];
  bookings: CrmLiveBooking[];
  loans: CrmLoanRecord[];
  onWorkspaceUpdated: (data: CrmLiveWorkspaceData, toast?: string) => void;
  onError: (msg: string) => void;
  onOpenTelecallerForLead: (leadId?: string) => void;
  onNavigateTab: (tab: CRMTabId) => void;
}

export const CRMModuleTabsA: React.FC<CRMModuleTabsAProps> = ({
  activeTab,
  cfg,
  projects,
  units,
  leads,
  tasks,
  quotes,
  bookings,
  loans,
  onWorkspaceUpdated,
  onError,
  onOpenTelecallerForLead,
  onNavigateTab,
}) => {
  const [stageFilter, setStageFilter] = useState('All');
  const [sourceFilter, setSourceFilter] = useState('All');
  const [execFilter, setExecFilter] = useState('All');
  const [minBudgetLakh, setMinBudgetLakh] = useState('');
  const [unitStatusFilter, setUnitStatusFilter] = useState('ALL');
  const [busyId, setBusyId] = useState<string | null>(null);

  // Modals state
  const [showLeadModal, setShowLeadModal] = useState(false);
  const [editingLeadId, setEditingLeadId] = useState<string | null>(null);
  const [whatsappLead, setWhatsappLead] = useState<CrmLiveLead | null>(null);
  const [whatsappMessage, setWhatsappMessage] = useState('');
  const [leadForm, setLeadForm] = useState({
    name: '',
    mobile: '+91 98200 ',
    email: '',
    isNRI: false,
    project: projects[0]?.name || 'Powai',
    pref: '2 BHK',
    budget: 32500000,
    src: 'MagicBricks',
    cpName: '',
    stage: 'New',
    exec: SALES_EXECS[0],
    dnd: 'Consent given',
    next: 'Schedule show-flat visit',
  });

  const [taskForm, setTaskForm] = useState({
    leadName: leads[0]?.name || '',
    channel: 'Phone Call',
    remarks: '',
    nextDate: addDaysIso(todayIso(), 2),
  });

  const [selectedUnit, setSelectedUnit] = useState<CrmLiveUnit | null>(null);
  const [showUnitModal, setShowUnitModal] = useState(false);
  const [editingUnitId, setEditingUnitId] = useState<string | null>(null);
  const [unitForm, setUnitForm] = useState({
    no: '',
    project: projects[0]?.name || 'Powai',
    wing: 'A',
    floor: 10,
    type: '2 BHK',
    area: 750,
    rate: projects[0]?.rate || 39500,
    status: 'Available',
    parking: 'Stilt Bay',
    facing: 'Lake View',
    buyerName: '',
  });

  const [showQuoteModal, setShowQuoteModal] = useState(false);
  const [editingQuoteId, setEditingQuoteId] = useState<string | null>(null);
  const [previewQuote, setPreviewQuote] = useState<CrmLiveQuote | null>(null);
  const [quoteForm, setQuoteForm] = useState({
    customer: leads[0]?.name || '',
    unit: units.find((u) => u.status === 'Available')?.no || units[0]?.no || '',
    gender: 'Male',
    floorRise: 200,
    parking: 500000,
    discount: 0,
    other: 300000,
    status: 'Draft',
  });

  const [showBookingModal, setShowBookingModal] = useState(false);
  const [editingBookingId, setEditingBookingId] = useState<string | null>(null);
  const [bookingForm, setBookingForm] = useState({
    customer: '',
    coApplicant: '—',
    unit: units.find((u) => u.status === 'Available')?.no || units[0]?.no || '',
    av: 30000000,
    paid: 3000000,
    fund: 'Home loan',
    bank: BANKS[0],
    loan: 21000000,
    afs: 'Draft Prepared',
    approved: 'No' as 'Yes' | 'No',
    draftFile: '',
  });

  const [showLoanModal, setShowLoanModal] = useState(false);
  const [editingLoanId, setEditingLoanId] = useState<string | null>(null);
  const [loanForm, setLoanForm] = useState({
    bookingId: bookings[0]?.bookingNo || '',
    customer: bookings[0]?.customer || '',
    unit: bookings[0]?.unit || '',
    bank: BANKS[0],
    dsa: 'Direct Bank Desk',
    sanctioned: 24000000,
    disbursed: 0,
    noc: 'Pending',
    tripartite: 'Pending',
    status: 'Sanctioned',
  });

  const runMutation = async (
    key: string,
    fn: () => Promise<Awaited<ReturnType<typeof crmApi.fetchWorkspace>>>,
    toastMsg?: string
  ) => {
    setBusyId(key);
    const res = await fn();
    setBusyId(null);
    if (!res.ok || !res.data) {
      onError(res.error || 'CRM action failed.');
      return false;
    }
    onWorkspaceUpdated(res.data, toastMsg);
    return true;
  };

  const availableSources = useMemo(() => {
    const s = new Set<string>(LEAD_SOURCES);
    leads.forEach((l) => {
      if (l.src) s.add(l.src);
    });
    return Array.from(s);
  }, [leads]);

  const availableExecs = useMemo(() => {
    const s = new Set<string>(SALES_EXECS);
    leads.forEach((l) => {
      if (l.exec) s.add(l.exec);
    });
    s.add('Unassigned');
    return Array.from(s);
  }, [leads]);

  // 2. PRE-SALES & LEADS
  if (activeTab === 'leads') {
    const minLakhNum = Number(minBudgetLakh);
    const hasMinBudget = minBudgetLakh.trim() !== '' && Number.isFinite(minLakhNum) && minLakhNum > 0;

    const filteredLeads = leads.filter((l) => {
      const matchStage = stageFilter === 'All' || l.stage === stageFilter;
      const matchSource = sourceFilter === 'All' || l.src === sourceFilter;
      const matchExec = execFilter === 'All' || l.exec === execFilter;
      const budgetLakh = (Number(l.budgetCr) || 0) * 100;
      const matchBudget = !hasMinBudget || budgetLakh >= minLakhNum;
      return matchStage && matchSource && matchExec && matchBudget;
    });

    const openAddLeadModal = () => {
      setEditingLeadId(null);
      setLeadForm({
        name: '',
        mobile: '+91 98200 ',
        email: '',
        isNRI: false,
        project: projects[0]?.name || 'Powai',
        pref: '2 BHK',
        budget: 32500000,
        src: 'MagicBricks',
        cpName: '',
        stage: 'New',
        exec: availableExecs[0] || SALES_EXECS[0],
        dnd: 'Consent given',
        next: 'Schedule show-flat visit',
      });
      setShowLeadModal(true);
    };

    const openEditLeadModal = (l: CrmLiveLead) => {
      setEditingLeadId(l.id);
      setLeadForm({
        name: l.name,
        mobile: l.mobile,
        email: l.email || '',
        isNRI: Boolean(l.isNRI),
        project: l.project || projects[0]?.name || 'Powai',
        pref: l.pref || '2 BHK',
        budget: Math.round((Number(l.budgetCr) || 0) * 1e7),
        src: l.src || 'Walk-in',
        cpName: l.cpName || '',
        stage: l.stage || 'New',
        exec: l.exec || 'Unassigned',
        dnd: l.dnd || 'Consent given',
        next: l.next || '',
      });
      setShowLeadModal(true);
    };

    const handleExportLeadsCsv = () => {
      const headers = [
        'Lead ID',
        'Date',
        'Prospect Name',
        'Mobile',
        'Project',
        'Preferred Config',
        'Budget (INR Cr)',
        'Source',
        'Channel Partner',
        'Stage',
        'Executive',
        'Next Step',
        'TRAI / DND Consent',
      ];
      const rows = filteredLeads.map((l) => [
        l.leadCode,
        l.date,
        l.name,
        l.mobile,
        l.project,
        l.pref,
        l.budgetCr.toFixed(2),
        l.src,
        l.cpName || '-',
        l.stage,
        l.exec,
        l.next || '-',
        l.dnd,
      ]);
      const csv = [headers, ...rows]
        .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
        .join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `PreSales_Leads_Pipeline_${todayIso()}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };

    const stageSelectTone = (stage: string) => {
      if (stage === 'Converted') {
        return 'bg-[#27865A]/15 text-[#1E6B47] dark:text-[#6EE7B7] border-[#27865A]/45';
      }
      if (stage === 'Negotiation' || stage === 'Qualified') {
        return 'bg-[#D69A28]/15 text-[#9A6B11] dark:text-[#FCD34D] border-[#D69A28]/45';
      }
      if (stage === 'Visit Scheduled') {
        return 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/40';
      }
      if (stage === 'Lost') {
        return 'bg-[#DC5555]/15 text-[#B83838] dark:text-[#FCA5A5] border-[#DC5555]/40';
      }
      return 'bg-[#F8F5EF] dark:bg-[#133A2F] text-[#26352F] dark:text-[#DCE5E0] border-[#E8DFD2] dark:border-[#1C3D34]';
    };

    return (
      <div className="space-y-4">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-[#26352F] dark:text-[#F0ECE3]">
              Pre-Sales &amp; Leads Pipeline
            </h2>
            <p className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-0.5">
              Capture, qualify &amp; route enquiries. Outbound calls permitted only to consented / non-NCPR numbers (TRAI TCCCPR &amp; DPDP Act).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenTelecallerForLead(filteredLeads[0]?.id)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#D69A28]/15 hover:bg-[#D69A28]/25 border border-[#D69A28]/45 text-[#9A6B11] dark:text-[#F59E0B] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Bot className="w-3.5 h-3.5" />
              <span>AI Telecaller</span>
            </button>
            <button
              type="button"
              onClick={handleExportLeadsCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-[#0D2620] hover:border-[#B99A65] border border-[#E8DFD2] dark:border-[#1C3D34] text-[#26352F] dark:text-[#E2E8F0] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#718078] dark:text-[#9BB1A7]" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={openAddLeadModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-[#062B23] dark:text-white text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Record</span>
            </button>
          </div>
        </div>

        {/* 5-Column Filter Bar */}
        <div className="erp-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-[#718078] dark:text-[#9BB1A7]">
              Pipeline Stage
            </label>
            <select
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#F8F5EF] dark:bg-[#091D18] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-medium text-[#26352F] dark:text-[#F0ECE3]"
            >
              <option value="All">All</option>
              {LEAD_STAGES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-[#718078] dark:text-[#9BB1A7]">
              Lead Source
            </label>
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#F8F5EF] dark:bg-[#091D18] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-medium text-[#26352F] dark:text-[#F0ECE3]"
            >
              <option value="All">All</option>
              {availableSources.map((src) => (
                <option key={src} value={src}>
                  {src}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-[#718078] dark:text-[#9BB1A7]">
              Executive
            </label>
            <select
              value={execFilter}
              onChange={(e) => setExecFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#F8F5EF] dark:bg-[#091D18] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-medium text-[#26352F] dark:text-[#F0ECE3]"
            >
              <option value="All">All</option>
              {availableExecs.map((ex) => (
                <option key={ex} value={ex}>
                  {ex}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-[#718078] dark:text-[#9BB1A7]">
              Min Budget (₹ Lakh)
            </label>
            <input
              type="number"
              min="0"
              placeholder="e.g. 250"
              value={minBudgetLakh}
              onChange={(e) => setMinBudgetLakh(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#F8F5EF] dark:bg-[#091D18] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono tabular-nums text-[#26352F] dark:text-[#F0ECE3]"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setStageFilter('All');
              setSourceFilter('All');
              setExecFilter('All');
              setMinBudgetLakh('');
            }}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#F8F5EF] dark:bg-[#133A2F] hover:border-[#B99A65] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold text-[#26352F] dark:text-[#F0ECE3] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#718078] dark:text-[#9BB1A7]" />
            <span>Clear Filters</span>
          </button>
        </div>

        {/* 8-Column Leads Pipeline Table */}
        <div className="erp-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F5EF] dark:bg-[#091D18] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[10px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">
                  <th className="py-3 px-4">Lead ID</th>
                  <th className="py-3 px-4">Prospect</th>
                  <th className="py-3 px-4">Project / Config</th>
                  <th className="py-3 px-4">Source / CP</th>
                  <th className="py-3 px-4">Stage</th>
                  <th className="py-3 px-4">Owner &amp; Next Step</th>
                  <th className="py-3 px-4">TRAI / DND</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                {filteredLeads.map((l) => (
                  <tr
                    key={l.id}
                    className="hover:bg-[#F8F5EF]/60 dark:hover:bg-[#133A2F]/45 transition-colors"
                  >
                    <td className="py-3 px-4 align-top whitespace-nowrap">
                      <div className="font-mono font-bold text-[#26352F] dark:text-[#F0ECE3]">
                        {l.leadCode}
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-[#718078] dark:text-[#9BB1A7] mt-0.5">
                        {l.date}
                      </div>
                    </td>

                    <td className="py-3 px-4 align-top whitespace-nowrap">
                      <div className="font-semibold text-[#26352F] dark:text-[#F0ECE3]">
                        {l.name}
                        {l.isNRI && (
                          <span className="ml-1.5 text-[10px] text-[#B99A65] font-mono">
                            (NRI)
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-[#718078] dark:text-[#9BB1A7] mt-0.5">
                        {l.mobile}
                      </div>
                    </td>

                    <td className="py-3 px-4 align-top whitespace-nowrap">
                      <div className="font-medium text-[#26352F] dark:text-[#F0ECE3]">
                        {l.project} · <span className="font-semibold">{l.pref}</span>
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-[#718078] dark:text-[#9BB1A7] mt-0.5">
                        Budget: ₹{l.budgetCr.toFixed(2)} Cr
                      </div>
                    </td>

                    <td className="py-3 px-4 align-top">
                      <div className="text-[#26352F] dark:text-[#F0ECE3] font-medium">
                        {l.src}
                      </div>
                      {l.cpName && (
                        <div className="text-[11px] text-[#D69A28] dark:text-[#F59E0B] mt-0.5 max-w-[175px] leading-snug">
                          {l.cpName}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-4 align-top">
                      <select
                        disabled={busyId === l.id}
                        value={l.stage}
                        onChange={(e) =>
                          runMutation(
                            l.id,
                            () => crmApi.saveLead({ ...l, stage: e.target.value }, l.id),
                            `Updated ${l.name} stage to ${e.target.value}`
                          )
                        }
                        className={`px-2.5 py-1 rounded-full border text-[11px] font-semibold cursor-pointer ${stageSelectTone(
                          l.stage
                        )}`}
                      >
                        {LEAD_STAGES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td className="py-3 px-4 align-top">
                      <div className="font-semibold text-[#26352F] dark:text-[#F0ECE3]">
                        {l.exec}
                      </div>
                      <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-0.5 max-w-[230px] leading-snug">
                        {l.next || 'Pending assignment'}
                      </div>
                    </td>

                    <td className="py-3 px-4 align-top whitespace-nowrap">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${statusToneClass(
                          l.dnd
                        )}`}
                      >
                        {l.dnd}
                      </span>
                    </td>

                    <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onOpenTelecallerForLead(l.id)}
                          className="p-1.5 rounded-lg text-[#D69A28] hover:bg-[#D69A28]/15 transition-colors cursor-pointer"
                          title="Call with AI Telecaller (HI / MR / EN)"
                        >
                          <Bot className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setWhatsappLead(l);
                            setWhatsappMessage(
                              `Namaste ${l.name}, sharing floor plan & MahaRERA cost sheet details for ${l.project} (${l.pref}). When would you like a show-flat tour?`
                            );
                          }}
                          className="p-1.5 rounded-lg text-[#10B981] hover:bg-[#10B981]/15 transition-colors cursor-pointer"
                          title="Log WhatsApp Brochure / Follow-up"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const matchedUnit =
                              units.find(
                                (u) => u.project === l.project && u.status === 'Available'
                              ) ||
                              units.find((u) => u.project === l.project) ||
                              units[0];
                            setEditingQuoteId(null);
                            setQuoteForm({
                              ...quoteForm,
                              customer: l.name,
                              unit: matchedUnit?.no || quoteForm.unit,
                              status: 'Draft',
                            });
                            setShowQuoteModal(true);
                            onNavigateTab('quotations');
                          }}
                          className="p-1.5 rounded-lg text-teal-500 hover:bg-teal-500/15 transition-colors cursor-pointer"
                          title="Generate Maharashtra Cost Sheet"
                        >
                          <FileSpreadsheet className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditLeadModal(l)}
                          className="p-1.5 rounded-lg text-[#718078] dark:text-[#CBD5E1] hover:bg-[#062B23]/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
                          title="Edit Lead Record"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busyId === `del-${l.id}`}
                          onClick={() =>
                            runMutation(
                              `del-${l.id}`,
                              () => crmApi.deleteLead(l.id),
                              `Deleted lead ${l.name}`
                            )
                          }
                          className="p-1.5 rounded-lg text-[#F43F5E] hover:bg-[#F43F5E]/15 transition-colors cursor-pointer"
                          title="Delete Lead"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredLeads.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-[#718078] dark:text-[#9BB1A7]">
                      No buyer enquiries match the selected filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Add / Edit Lead Modal */}
        {showLeadModal && (
          <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const ok = await runMutation(
                  'save-lead',
                  () => crmApi.saveLead(leadForm, editingLeadId || undefined),
                  editingLeadId
                    ? `Updated enquiry for ${leadForm.name}`
                    : `Added enquiry for ${leadForm.name}`
                );
                if (ok) {
                  setShowLeadModal(false);
                  setEditingLeadId(null);
                }
              }}
              className="w-full max-w-lg erp-card p-5 space-y-3"
            >
              <div className="flex justify-between items-center">
                <h4 className="font-display font-bold text-sm">
                  {editingLeadId ? `Edit Lead (${editingLeadId})` : 'Add Pre-Sales Lead Record'}
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    setShowLeadModal(false);
                    setEditingLeadId(null);
                  }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Buyer Full Name"
                  value={leadForm.name}
                  onChange={(e) => setLeadForm({ ...leadForm, name: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                />
                <input
                  required
                  placeholder="Mobile (+91 ...)"
                  value={leadForm.mobile}
                  onChange={(e) => setLeadForm({ ...leadForm, mobile: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                />
                <select
                  value={leadForm.project}
                  onChange={(e) => setLeadForm({ ...leadForm, project: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.name}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <select
                  value={leadForm.pref}
                  onChange={(e) => setLeadForm({ ...leadForm, pref: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                >
                  {UNIT_CONFIGS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  step="500000"
                  placeholder="Budget (INR)"
                  value={leadForm.budget}
                  onChange={(e) => setLeadForm({ ...leadForm, budget: Number(e.target.value) })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                />
                <select
                  value={leadForm.src}
                  onChange={(e) => setLeadForm({ ...leadForm, src: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                >
                  {availableSources.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <select
                  value={leadForm.stage}
                  onChange={(e) => setLeadForm({ ...leadForm, stage: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                >
                  {LEAD_STAGES.map((st) => (
                    <option key={st} value={st}>
                      Stage: {st}
                    </option>
                  ))}
                </select>
                <label className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={leadForm.isNRI}
                    onChange={(e) => setLeadForm({ ...leadForm, isNRI: e.target.checked })}
                  />
                  <span>NRI / OCI Buyer</span>
                </label>
                <input
                  placeholder="Channel Partner & RERA No (Optional)"
                  value={leadForm.cpName}
                  onChange={(e) => setLeadForm({ ...leadForm, cpName: e.target.value })}
                  className="sm:col-span-2 px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                />
                <select
                  value={leadForm.exec}
                  onChange={(e) => setLeadForm({ ...leadForm, exec: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                >
                  {availableExecs.map((ex) => (
                    <option key={ex} value={ex}>
                      {ex}
                    </option>
                  ))}
                </select>
                <select
                  value={leadForm.dnd}
                  onChange={(e) => setLeadForm({ ...leadForm, dnd: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                >
                  <option value="Consent given">Consent given</option>
                  <option value="Not verified">Not verified</option>
                  <option value="On NCPR/DND – no calls">On NCPR/DND – no calls</option>
                </select>
              </div>
              <input
                placeholder="Next Follow-up Note"
                value={leadForm.next}
                onChange={(e) => setLeadForm({ ...leadForm, next: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowLeadModal(false);
                    setEditingLeadId(null);
                  }}
                  className="px-3 py-1.5 text-xs border border-[#E8DFD2] dark:border-[#1C3D34] rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyId === 'save-lead'}
                  className="px-4 py-1.5 text-xs bg-[#F97316] hover:bg-[#EA580C] text-white rounded-lg font-semibold"
                >
                  {editingLeadId ? 'Update Lead' : 'Save Lead'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Quick WhatsApp / Follow-up Dispatch Modal */}
        {whatsappLead && (
          <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const ok = await runMutation(
                  'wa-log',
                  () =>
                    crmApi.logInteraction({
                      leadName: whatsappLead.name,
                      channel: 'WhatsApp',
                      remarks: whatsappMessage,
                      nextDate: addDaysIso(todayIso(), 2),
                    }),
                  `Logged WhatsApp follow-up for ${whatsappLead.name}`
                );
                if (ok) setWhatsappLead(null);
              }}
              className="w-full max-w-md erp-card p-5 space-y-3"
            >
              <div className="flex justify-between items-center">
                <h4 className="font-display font-bold text-sm flex items-center gap-2">
                  <MessageCircle className="w-4 h-4 text-[#10B981]" />
                  <span>WhatsApp Follow-up — {whatsappLead.name}</span>
                </h4>
                <button type="button" onClick={() => setWhatsappLead(null)}>
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="text-[11px] font-mono text-[#718078] dark:text-[#9BB1A7]">
                {whatsappLead.mobile} · {whatsappLead.project} ({whatsappLead.pref})
              </div>
              <textarea
                required
                rows={4}
                value={whatsappMessage}
                onChange={(e) => setWhatsappMessage(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
              />
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setWhatsappLead(null)}
                  className="px-3 py-1.5 text-xs border border-[#E8DFD2] dark:border-[#1C3D34] rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyId === 'wa-log'}
                  className="px-4 py-1.5 text-xs bg-[#10B981] hover:bg-[#059669] text-white rounded-lg font-semibold"
                >
                  Log WhatsApp Follow-up
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  // 3. FOLLOW-UPS & SITE VISITS
  if (activeTab === 'followups') {
    return (
      <div className="space-y-4">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await runMutation(
              'log-int',
              () => crmApi.logInteraction(taskForm),
              'Follow-up interaction logged & synced'
            );
            if (ok) setTaskForm({ ...taskForm, remarks: '' });
          }}
          className="erp-card p-4 grid sm:grid-cols-12 gap-3 items-end"
        >
          <div className="sm:col-span-3">
            <label className="block text-[11px] font-medium text-[#718078] mb-1">Buyer Lead</label>
            <select
              required
              value={taskForm.leadName}
              onChange={(e) => setTaskForm({ ...taskForm, leadName: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
            >
              {leads.map((l) => (
                <option key={l.id} value={l.name}>
                  {l.name} ({l.project})
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-medium text-[#718078] mb-1">Channel</label>
            <select
              value={taskForm.channel}
              onChange={(e) => setTaskForm({ ...taskForm, channel: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
            >
              <option>Phone Call</option>
              <option>Site Visit</option>
              <option>WhatsApp</option>
              <option>Price Negotiation</option>
              <option>Document Collection</option>
            </select>
          </div>
          <div className="sm:col-span-4">
            <label className="block text-[11px] font-medium text-[#718078] mb-1">Interaction Remarks</label>
            <input
              required
              placeholder="e.g., Confirmed Sunday 11 AM show-flat visit..."
              value={taskForm.remarks}
              onChange={(e) => setTaskForm({ ...taskForm, remarks: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-medium text-[#718078] mb-1">Next Follow-up</label>
            <input
              type="date"
              value={taskForm.nextDate}
              onChange={(e) => setTaskForm({ ...taskForm, nextDate: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
            />
          </div>
          <div className="sm:col-span-1">
            <button
              type="submit"
              disabled={busyId === 'log-int'}
              className="w-full px-3 py-2 rounded-lg bg-[#062B23] hover:bg-[#0B382D] text-white text-xs font-semibold cursor-pointer"
            >
              Log
            </button>
          </div>
        </form>

        <div className="erp-card divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
          {tasks.map((t) => (
            <div key={t.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[11px] font-mono text-[#B99A65]">
                  <span>{t.date}</span>
                  <span>·</span>
                  <span>{t.type}</span>
                </div>
                <div className="font-semibold text-sm text-[#26352F] dark:text-[#F0ECE3] mt-0.5">
                  {t.lead} — {t.title}
                </div>
                {t.notes && t.notes !== t.title && (
                  <p className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-0.5">{t.notes}</p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busyId === t.id}
                  onClick={() =>
                    runMutation(
                      t.id,
                      () =>
                        crmApi.saveTask(
                          { ...t, done: t.done === 'Yes' ? 'No' : 'Yes' },
                          t.id
                        ),
                      `Marked follow-up ${t.done === 'Yes' ? 'Pending' : 'Completed'}`
                    )
                  }
                  className={`px-3 py-1 rounded-lg border text-xs font-semibold cursor-pointer ${
                    t.done === 'Yes'
                      ? 'bg-[#27865A]/12 text-[#1E6B47] dark:text-[#6EE7B7] border-[#27865A]/30'
                      : 'bg-[#D69A28]/12 text-[#9A6B11] dark:text-[#FCD34D] border-[#D69A28]/35'
                  }`}
                >
                  {t.done === 'Yes' ? 'Completed' : 'Mark Done'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    runMutation(`del-${t.id}`, () => crmApi.deleteTask(t.id), 'Removed follow-up task')
                  }
                  className="p-1.5 rounded-lg text-[#DC5555] hover:bg-[#DC5555]/10 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // 4. UNIT INVENTORY GRID
  if (activeTab === 'matrix') {
    const filteredUnits = units.filter(
      (u) => unitStatusFilter === 'ALL' || u.status === unitStatusFilter
    );
    const floorsDesc = Array.from(new Set(filteredUnits.map((u) => u.floor))).sort((a, b) => b - a);

    return (
      <div className="space-y-4">
        <div className="erp-card p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm font-bold flex items-center gap-2">
              <Building className="w-4 h-4 text-[#B99A65]" />
              <span>RERA Carpet Area Tower &amp; Floor Inventory Grid</span>
            </h3>
            <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
              Click any apartment/retail unit to change hold/booking status or launch Cost Sheet Generator
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={unitStatusFilter}
              onChange={(e) => setUnitStatusFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-medium"
            >
              <option value="ALL">All Statuses ({units.length})</option>
              <option value="Available">Available</option>
              <option value="On Hold">On Hold</option>
              <option value="Booked">Booked</option>
              <option value="Handover">Handover</option>
            </select>
            <button
              type="button"
              onClick={() => {
                setEditingUnitId(null);
                setUnitForm({
                  no: '',
                  project: projects[0]?.name || 'Powai',
                  wing: 'A',
                  floor: 10,
                  type: '2 BHK',
                  area: 750,
                  rate: projects[0]?.rate || 39500,
                  status: 'Available',
                  parking: 'Stilt Bay',
                  facing: 'Lake View',
                  buyerName: '',
                });
                setShowUnitModal(true);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Unit</span>
            </button>
          </div>
        </div>

        <div className="erp-card p-4 space-y-3">
          {floorsDesc.map((fl) => {
            const rowUnits = filteredUnits.filter((u) => u.floor === fl);
            return (
              <div key={fl} className="flex items-stretch gap-3">
                <div className="w-20 shrink-0 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] flex items-center justify-center font-mono text-xs font-bold">
                  {fl === 0 ? 'Ground' : `Fl ${fl}`}
                </div>
                <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {rowUnits.map((u) => {
                    const cls =
                      u.status === 'Available'
                        ? 'border-[#27865A]/50 bg-[#27865A]/10 hover:bg-[#27865A]/18'
                        : u.status === 'On Hold'
                        ? 'border-[#D69A28]/60 bg-[#D69A28]/12 hover:bg-[#D69A28]/20'
                        : u.status === 'Booked'
                        ? 'border-[#062B23] bg-[#062B23] text-white'
                        : 'border-[#B99A65] bg-[#B99A65]/20 dark:bg-[#B99A65]/25';
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => setSelectedUnit(u)}
                        className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${cls}`}
                      >
                        <div className="flex justify-between items-center font-mono text-xs font-bold">
                          <span>
                            {u.no} · {u.project}
                          </span>
                          <span className="tabular-nums">{formatCrores(u.basePrice)}</span>
                        </div>
                        <div className="text-xs font-medium mt-1">
                          {u.type} · {u.area} sq.ft RERA
                        </div>
                        <div className="text-[11px] opacity-85 mt-0.5 truncate">
                          {u.status}
                          {u.buyerName ? ` · ${u.buyerName}` : ` · ${u.facing}`}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {selectedUnit && (
          <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
            <div className="w-full max-w-md erp-card p-5 space-y-4">
              <div className="flex justify-between items-start">
                <div>
                  <div className="font-mono text-xs text-[#B99A65]">
                    {selectedUnit.project} · Wing {selectedUnit.wing} · Floor {selectedUnit.floor}
                  </div>
                  <h4 className="font-display text-base font-bold">
                    {selectedUnit.no} — {selectedUnit.type}
                  </h4>
                </div>
                <button type="button" onClick={() => setSelectedUnit(null)}>
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs font-mono bg-[#F8F5EF] dark:bg-[#133A2F] p-3 rounded-xl">
                <div>Carpet: {selectedUnit.area} sq.ft</div>
                <div>Rate: {formatINR(selectedUnit.rate)}/sf</div>
                <div>Base: {formatINR(selectedUnit.basePrice)}</div>
                <div>Parking: {selectedUnit.parking}</div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Update Inventory Status</label>
                <select
                  value={selectedUnit.status}
                  onChange={async (e) => {
                    const st = e.target.value as CrmLiveUnit['status'];
                    const ok = await runMutation(
                      selectedUnit.id,
                      () => crmApi.patchUnitStatus(selectedUnit.id, st, selectedUnit.buyerName),
                      `Unit ${selectedUnit.no} marked ${st}`
                    );
                    if (ok) setSelectedUnit({ ...selectedUnit, status: st });
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                >
                  <option value="Available">Available</option>
                  <option value="On Hold">On Hold</option>
                  <option value="Booked">Booked</option>
                  <option value="Handover">Handover</option>
                </select>
              </div>
              <div className="flex flex-wrap justify-between items-center gap-2">
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingUnitId(selectedUnit.id);
                      setUnitForm({
                        no: selectedUnit.no,
                        project: selectedUnit.project,
                        wing: selectedUnit.wing || 'A',
                        floor: selectedUnit.floor,
                        type: selectedUnit.type,
                        area: selectedUnit.area,
                        rate: selectedUnit.rate,
                        status: selectedUnit.status,
                        parking: selectedUnit.parking || 'Stilt Bay',
                        facing: selectedUnit.facing || 'Standard',
                        buyerName: selectedUnit.buyerName || '',
                      });
                      setSelectedUnit(null);
                      setShowUnitModal(true);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#B99A65] text-xs font-semibold cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit Unit</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === `del-un-${selectedUnit.id}`}
                    onClick={async () => {
                      const uid = selectedUnit.id;
                      const uno = selectedUnit.no;
                      const ok = await runMutation(
                        `del-un-${uid}`,
                        () => crmApi.deleteUnit(uid),
                        `Deleted unit ${uno}`
                      );
                      if (ok) setSelectedUnit(null);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-[#DC5555]/30 text-[#DC5555] hover:bg-[#DC5555]/10 text-xs font-semibold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingQuoteId(null);
                    setQuoteForm({
                      ...quoteForm,
                      unit: selectedUnit.no,
                      customer: selectedUnit.buyerName || leads[0]?.name || 'Prospective Buyer',
                      status: 'Draft',
                    });
                    setSelectedUnit(null);
                    setShowQuoteModal(true);
                    onNavigateTab('quotations');
                  }}
                  className="px-4 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold cursor-pointer"
                >
                  Generate Cost Sheet
                </button>
              </div>
            </div>
          </div>
        )}

        {showUnitModal && (
          <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const ok = await runMutation(
                  'save-unit',
                  () => crmApi.saveUnit(unitForm, editingUnitId || undefined),
                  editingUnitId ? `Updated unit ${unitForm.no}` : `Added unit ${unitForm.no}`
                );
                if (ok) {
                  setShowUnitModal(false);
                  setEditingUnitId(null);
                }
              }}
              className="w-full max-w-md erp-card p-5 space-y-3"
            >
              <div className="flex justify-between items-center">
                <h4 className="font-display font-bold text-sm">
                  {editingUnitId ? `Edit Unit ${unitForm.no}` : 'Add RERA Carpet Unit'}
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    setShowUnitModal(false);
                    setEditingUnitId(null);
                  }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Unit No (e.g. P-1601)"
                  value={unitForm.no}
                  onChange={(e) => setUnitForm({ ...unitForm, no: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                />
                <select
                  value={unitForm.project}
                  onChange={(e) => setUnitForm({ ...unitForm, project: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.name}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <input
                  placeholder="Tower / Wing (e.g. A)"
                  value={unitForm.wing}
                  onChange={(e) => setUnitForm({ ...unitForm, wing: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                />
                <input
                  type="number"
                  placeholder="Floor"
                  value={unitForm.floor}
                  onChange={(e) => setUnitForm({ ...unitForm, floor: Number(e.target.value) })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                />
                <select
                  value={unitForm.type}
                  onChange={(e) => setUnitForm({ ...unitForm, type: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                >
                  {UNIT_CONFIGS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  placeholder="RERA Carpet Sq.Ft"
                  value={unitForm.area}
                  onChange={(e) => setUnitForm({ ...unitForm, area: Number(e.target.value) })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                />
                <input
                  type="number"
                  placeholder="Rate / Sq.Ft (₹)"
                  value={unitForm.rate}
                  onChange={(e) => setUnitForm({ ...unitForm, rate: Number(e.target.value) })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                />
                <input
                  placeholder="Facing (e.g. Sea View)"
                  value={unitForm.facing}
                  onChange={(e) => setUnitForm({ ...unitForm, facing: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                />
                <input
                  placeholder="Parking Bay"
                  value={unitForm.parking}
                  onChange={(e) => setUnitForm({ ...unitForm, parking: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                />
                <input
                  placeholder="Allottee / Buyer (Optional)"
                  value={unitForm.buyerName}
                  onChange={(e) => setUnitForm({ ...unitForm, buyerName: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowUnitModal(false);
                    setEditingUnitId(null);
                  }}
                  className="px-3 py-1.5 text-xs border border-[#E8DFD2] dark:border-[#1C3D34] rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs bg-[#062B23] text-white rounded-lg font-semibold"
                >
                  {editingUnitId ? 'Update Unit' : 'Save Unit'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  // 5. COST SHEETS & QUOTES
  if (activeTab === 'quotations') {
    const previewCalc = calcCostSheet(
      {
        id: editingQuoteId || 'PREVIEW',
        projectId: '',
        quoteNo: editingQuoteId || 'PREVIEW',
        date: todayIso(),
        customer: quoteForm.customer,
        unit: quoteForm.unit,
        gender: quoteForm.gender,
        floorRise: quoteForm.floorRise,
        parking: quoteForm.parking,
        discount: quoteForm.discount,
        other: quoteForm.other,
        baseAgreementValue: 0,
        stampDutyPct: 6,
        registrationFee: cfg.regCap,
        gstPct: cfg.gst,
        validUntil: todayIso(),
        status: quoteForm.status || 'Draft',
      },
      units,
      projects,
      cfg
    );

    const openAddQuoteModal = () => {
      setEditingQuoteId(null);
      setQuoteForm({
        customer: leads[0]?.name || '',
        unit: units.find((u) => u.status === 'Available')?.no || units[0]?.no || '',
        gender: 'Female',
        floorRise: 200,
        parking: 500000,
        discount: 0,
        other: 300000,
        status: 'Draft',
      });
      setShowQuoteModal(true);
    };

    const openEditQuoteModal = (q: CrmLiveQuote) => {
      setEditingQuoteId(q.id);
      setQuoteForm({
        customer: q.customer,
        unit: q.unit,
        gender: q.gender || 'Male',
        floorRise: Number(q.floorRise) || 0,
        parking: Number(q.parking) || 0,
        discount: Number(q.discount) || 0,
        other: Number(q.other) || 0,
        status: q.status || 'Draft',
      });
      setShowQuoteModal(true);
    };

    const quoteBadgeTone = (status: string) => {
      const s = (status || '').trim();
      if (s === 'Approved' || s === 'Converted') {
        return 'bg-[#27865A]/12 text-[#1E6B47] dark:text-[#6EE7B7] border-[#27865A]/30';
      }
      if (s === 'Draft' || s === 'Pending Approval') {
        return 'bg-[#D69A28]/14 text-[#9A6B11] dark:text-[#FCD34D] border-[#D69A28]/35';
      }
      return statusToneClass(s);
    };

    const handleExportQuotesCsv = () => {
      const headers = [
        'Quote ID',
        'Date',
        'Prospect',
        'Buyer Type',
        'Unit',
        'Agreement Value (INR)',
        'Discount (INR)',
        'GST (INR)',
        'Stamp Duty + Reg (INR)',
        'Other Charges (INR)',
        'All-In Payable (INR)',
        'Status',
      ];
      const rows = quotes.map((q) => {
        const cs = calcCostSheet(q, units, projects, cfg);
        return [
          q.quoteNo,
          q.date,
          q.customer,
          q.gender,
          q.unit,
          Math.round(cs.av),
          Math.round(Number(q.discount) || 0),
          Math.round(cs.gst),
          Math.round(cs.stamp + cs.reg),
          Math.round(Number(q.other) || 0),
          Math.round(cs.total),
          q.status,
        ];
      });
      const csv = [headers, ...rows]
        .map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
        .join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `sams-cost-sheets-${todayIso()}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    };

    const handleDownloadCostSheetDoc = (q: CrmLiveQuote) => {
      const cs = calcCostSheet(q, units, projects, cfg);
      const esc = (v: unknown) =>
        String(v ?? '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;');
      const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8" /><title>Cost Sheet - ${esc(q.quoteNo)}</title>
<style>
  body { font-family: Arial, sans-serif; color: #1f2937; padding: 32px; line-height: 1.5; }
  h1 { margin: 0 0 4px 0; color: #062B23; font-size: 20px; }
  .sub { color: #6b7280; font-size: 12px; margin-bottom: 20px; }
  table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 13px; }
  th, td { border: 1px solid #d1d5db; padding: 8px 10px; text-align: left; }
  th { background: #f3f4f6; }
  .num { text-align: right; font-family: monospace; }
  .total td { font-weight: bold; background: #fef3c7; }
</style></head>
<body>
  <h1>SAMS Construction ERP — Maharashtra All-Inclusive Cost Sheet</h1>
  <div class="sub">Quote ${esc(q.quoteNo)} · Date: ${esc(q.date)} · Valid Until: ${esc(q.validUntil)} · Status: ${esc(q.status)}</div>
  <table>
    <tr><th>Prospect Name</th><td>${esc(q.customer)} (${esc(q.gender)})</td><th>Unit No.</th><td>${esc(q.unit)}${cs.unit ? ` · ${esc(cs.unit.project)} · ${esc(cs.unit.type)} (${esc(cs.unit.area)} sq.ft RERA Carpet)` : ''}</td></tr>
  </table>
  <table>
    <thead><tr><th>Component</th><th>Basis / Remarks</th><th class="num">Amount (INR)</th></tr></thead>
    <tbody>
      <tr><td>Base Consideration + Floor Rise</td><td>${cs.unit ? `${esc(cs.unit.area)} sq.ft × (${esc(formatINR(cs.unit.rate))} + ${esc(formatINR(q.floorRise))})` : 'Unit Base'}</td><td class="num">${esc(formatINR(cs.base))}</td></tr>
      <tr><td>Car Parking Allocation</td><td>Covered / Stilt Bay</td><td class="num">${esc(formatINR(q.parking))}</td></tr>
      <tr><td>Negotiated Discount</td><td>Promoter Waiver</td><td class="num">-${esc(formatINR(q.discount))}</td></tr>
      <tr><td><strong>Agreement Value (AV)</strong></td><td>Subject to GST &amp; TDS u/s 194-IA</td><td class="num"><strong>${esc(formatINR(cs.av))}</strong></td></tr>
      <tr><td>GST (${esc(cs.gstRate)}%)</td><td>${cs.unit?.type === 'Retail Shop' ? 'Commercial / Retail Rate' : 'Residential Rate'}</td><td class="num">${esc(formatINR(cs.gst))}</td></tr>
      <tr><td>Maharashtra Stamp Duty (${esc(cs.sr)}%)</td><td>Higher of AV or Ready Reckoner (${esc(formatINR(cs.sb))})</td><td class="num">${esc(formatINR(cs.stamp))}</td></tr>
      <tr><td>Registration Fee</td><td>Capped at ${esc(formatINR(cfg.regCap || 30000))}</td><td class="num">${esc(formatINR(cs.reg))}</td></tr>
      <tr><td>Other / Society &amp; Infra Charges</td><td>Legal, Meter &amp; Corpus Provision</td><td class="num">${esc(formatINR(q.other))}</td></tr>
      <tr class="total"><td colspan="2">ALL-IN PAYABLE CONSIDERATION</td><td class="num">${esc(formatINR(cs.total))}</td></tr>
    </tbody>
  </table>
</body></html>`;
      const blob = new Blob([html], { type: 'application/msword' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Cost-Sheet-${q.quoteNo}-${q.unit}.doc`;
      a.click();
      URL.revokeObjectURL(url);
    };

    const activePreviewCalc = previewQuote ? calcCostSheet(previewQuote, units, projects, cfg) : null;

    return (
      <div className="space-y-4">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-bold text-[#26352F] dark:text-[#F0ECE3]">
              Cost Sheets &amp; Quotations
            </h3>
            <p className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-0.5">
              All-inclusive Mumbai cost sheet: Agreement Value + GST + Maharashtra Stamp Duty (higher of AV or Ready Reckoner) + Registration.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportQuotesCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#B99A65] text-xs font-semibold text-[#26352F] dark:text-[#F0ECE3] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#718078] dark:text-[#9BB1A7]" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={openAddQuoteModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Record</span>
            </button>
          </div>
        </div>

        {/* 8-Column Cost Sheets Table */}
        <div className="erp-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F5EF] dark:bg-[#091D18] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[10px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">
                  <th className="py-3 px-4">Quote ID</th>
                  <th className="py-3 px-4">Prospect</th>
                  <th className="py-3 px-4">Unit</th>
                  <th className="py-3 px-4">Agreement Value</th>
                  <th className="py-3 px-4">Taxes &amp; Duty</th>
                  <th className="py-3 px-4">All-In Payable</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                {quotes.map((q) => {
                  const cs = calcCostSheet(q, units, projects, cfg);
                  const isConverted = q.status === 'Converted';
                  return (
                    <tr
                      key={q.id}
                      className="hover:bg-[#F8F5EF]/60 dark:hover:bg-[#133A2F]/45 transition-colors"
                    >
                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <div className="font-mono font-bold text-[#26352F] dark:text-[#F0ECE3]">
                          {q.quoteNo}
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-[#718078] dark:text-[#9BB1A7] mt-0.5">
                          {q.date}
                        </div>
                      </td>

                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <div className="font-semibold text-[#26352F] dark:text-[#F0ECE3]">
                          {q.customer}
                        </div>
                        <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-0.5">
                          {q.gender}
                        </div>
                      </td>

                      <td className="py-3 px-4 align-top font-mono font-bold text-[#26352F] dark:text-[#F0ECE3] whitespace-nowrap">
                        {q.unit}
                      </td>

                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <div className="font-mono tabular-nums font-bold text-[#26352F] dark:text-[#F0ECE3]">
                          {formatINR(cs.av)}
                        </div>
                        {Number(q.discount) > 0 && (
                          <div className="text-[11px] font-mono tabular-nums text-[#10B981] dark:text-[#34D399] mt-0.5">
                            Disc: -{formatINR(q.discount)}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <div className="font-mono tabular-nums text-[#26352F] dark:text-[#F0ECE3]">
                          GST: {formatINR(cs.gst)}
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-[#718078] dark:text-[#9BB1A7] mt-0.5">
                          SD+Reg: {formatINR(cs.stamp + cs.reg)}
                        </div>
                      </td>

                      <td className="py-3 px-4 align-top whitespace-nowrap font-mono tabular-nums font-bold text-[#D97706] dark:text-[#F59E0B]">
                        {formatINR(cs.total)}
                      </td>

                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${quoteBadgeTone(
                            q.status
                          )}`}
                        >
                          {q.status}
                        </span>
                      </td>

                      <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setPreviewQuote(q)}
                            className="p-1.5 rounded-lg text-[#10B981] hover:bg-[#10B981]/15 transition-colors cursor-pointer"
                            title="View Full Mumbai Cost Sheet Breakdown"
                          >
                            <FileSpreadsheet className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isConverted || busyId === q.id}
                            onClick={() =>
                              runMutation(
                                q.id,
                                () => crmApi.convertQuote(q.id),
                                `Converted ${q.quoteNo} to Booking & raised 10% Booking Demand`
                              )
                            }
                            className={`p-1.5 rounded-lg transition-colors ${
                              isConverted
                                ? 'text-[#9BB1A7]/40 cursor-not-allowed'
                                : 'text-[#F59E0B] hover:bg-[#F59E0B]/15 cursor-pointer'
                            }`}
                            title={
                              isConverted
                                ? 'Already converted to Booking'
                                : 'Convert Cost Sheet to Unit Booking (Sec 13)'
                            }
                          >
                            <FileSignature className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditQuoteModal(q)}
                            className="p-1.5 rounded-lg text-[#718078] dark:text-[#CBD5E1] hover:bg-[#062B23]/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
                            title="Edit Cost Sheet"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={busyId === `del-${q.id}`}
                            onClick={() =>
                              runMutation(`del-${q.id}`, () => crmApi.deleteQuote(q.id), `Deleted ${q.quoteNo}`)
                            }
                            className="p-1.5 rounded-lg text-[#EF4444] hover:bg-[#EF4444]/15 transition-colors cursor-pointer"
                            title="Delete Cost Sheet"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {quotes.length === 0 && (
                  <tr>
                    <td
                      colSpan={8}
                      className="py-10 text-center text-xs text-[#718078] dark:text-[#9BB1A7]"
                    >
                      No cost sheets created yet. Click <span className="font-semibold">+ Add Record</span> to generate a Mumbai RERA cost sheet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Full Cost Sheet Breakdown Modal */}
        {previewQuote && activePreviewCalc && (
          <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
            <div className="w-full max-w-lg erp-card p-5 space-y-4">
              <div className="flex justify-between items-start gap-3">
                <div>
                  <div className="font-mono text-xs font-semibold text-[#B99A65]">
                    {previewQuote.quoteNo} · {previewQuote.date} · Valid till {previewQuote.validUntil}
                  </div>
                  <h4 className="font-display font-bold text-base text-[#26352F] dark:text-[#F0ECE3]">
                    {previewQuote.customer} — Unit {previewQuote.unit}
                  </h4>
                  <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-0.5">
                    Buyer Profile: {previewQuote.gender}
                    {activePreviewCalc.unit
                      ? ` · ${activePreviewCalc.unit.project} · ${activePreviewCalc.unit.type} (${activePreviewCalc.unit.area} sq.ft RERA Carpet)`
                      : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewQuote(null)}
                  className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3.5 rounded-xl bg-[#F8F5EF] dark:bg-[#091D18] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[#718078] dark:text-[#9BB1A7]">
                    Base Value + Floor Rise ({formatINR(previewQuote.floorRise)}/sf):
                  </span>
                  <span className="tabular-nums">{formatINR(activePreviewCalc.base)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#718078] dark:text-[#9BB1A7]">Car Parking Allocation:</span>
                  <span className="tabular-nums">{formatINR(previewQuote.parking)}</span>
                </div>
                {Number(previewQuote.discount) > 0 && (
                  <div className="flex justify-between text-[#10B981]">
                    <span>Negotiated Discount:</span>
                    <span className="tabular-nums">-{formatINR(previewQuote.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold border-t border-[#E8DFD2] dark:border-[#1C3D34] pt-1.5">
                  <span>Agreement Value (AV):</span>
                  <span className="tabular-nums">{formatINR(activePreviewCalc.av)}</span>
                </div>
                <div className="flex justify-between text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                  <span>Stamp Duty Basis (max of AV vs Ready Reckoner):</span>
                  <span className="tabular-nums">{formatINR(activePreviewCalc.sb)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#718078] dark:text-[#9BB1A7]">
                    GST ({activePreviewCalc.gstRate}%):
                  </span>
                  <span className="tabular-nums">{formatINR(activePreviewCalc.gst)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#718078] dark:text-[#9BB1A7]">
                    MH Stamp Duty ({activePreviewCalc.sr}%) + Reg Fee:
                  </span>
                  <span className="tabular-nums">
                    {formatINR(activePreviewCalc.stamp + activePreviewCalc.reg)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#718078] dark:text-[#9BB1A7]">
                    Other / Society &amp; Infra Charges:
                  </span>
                  <span className="tabular-nums">{formatINR(previewQuote.other)}</span>
                </div>
                <div className="flex justify-between font-bold text-sm text-[#D97706] dark:text-[#F59E0B] border-t border-[#E8DFD2] dark:border-[#1C3D34] pt-2 mt-1">
                  <span>ALL-IN PAYABLE:</span>
                  <span className="tabular-nums">{formatINR(activePreviewCalc.total)}</span>
                </div>
              </div>

              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => handleDownloadCostSheetDoc(previewQuote)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#B99A65] text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Cost Sheet (.doc)</span>
                </button>
                {previewQuote.status !== 'Converted' && (
                  <button
                    type="button"
                    disabled={busyId === previewQuote.id}
                    onClick={async () => {
                      const qid = previewQuote.id;
                      const qno = previewQuote.quoteNo;
                      const ok = await runMutation(
                        qid,
                        () => crmApi.convertQuote(qid),
                        `Converted ${qno} to Booking & raised 10% Booking Demand`
                      );
                      if (ok) setPreviewQuote(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#27865A] hover:bg-[#1E6B47] text-white text-xs font-semibold cursor-pointer"
                  >
                    <FileSignature className="w-3.5 h-3.5" />
                    <span>Convert to Booking</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Add / Edit Cost Sheet Modal */}
        {showQuoteModal && (
          <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const ok = await runMutation(
                  'save-quote',
                  () => crmApi.saveQuote(quoteForm, editingQuoteId || undefined),
                  editingQuoteId
                    ? `Updated Cost Sheet for ${quoteForm.customer}`
                    : `Saved Cost Sheet for ${quoteForm.customer}`
                );
                if (ok) {
                  setShowQuoteModal(false);
                  setEditingQuoteId(null);
                }
              }}
              className="w-full max-w-lg erp-card p-5 space-y-3"
            >
              <div className="flex justify-between items-center">
                <h4 className="font-display font-bold text-sm">
                  {editingQuoteId ? 'Update Mumbai Cost Sheet' : 'Generate RERA Cost Sheet'}
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    setShowQuoteModal(false);
                    setEditingQuoteId(null);
                  }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-[#718078] dark:text-[#9BB1A7]">
                    Buyer / Prospect Name
                  </label>
                  <input
                    required
                    placeholder="Buyer Name"
                    value={quoteForm.customer}
                    onChange={(e) => setQuoteForm({ ...quoteForm, customer: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-[#718078] dark:text-[#9BB1A7]">
                    Unit Inventory
                  </label>
                  <select
                    value={quoteForm.unit}
                    onChange={(e) => setQuoteForm({ ...quoteForm, unit: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                  >
                    {units.map((u) => (
                      <option key={u.id} value={u.no}>
                        {u.no} ({u.project} · {u.type} · {u.status})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-[#718078] dark:text-[#9BB1A7]">
                    Buyer Gender / Stamp Duty Category
                  </label>
                  <select
                    value={quoteForm.gender}
                    onChange={(e) => setQuoteForm({ ...quoteForm, gender: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                  >
                    <option value="Female">Female Buyer — 1% MH Rebate</option>
                    <option value="Joint (F+F)">Joint (F+F) — 1% MH Rebate</option>
                    <option value="Male">Male — Standard Stamp Duty</option>
                    <option value="Joint (M+F)">Joint (M+F) — Standard Stamp Duty</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-[#718078] dark:text-[#9BB1A7]">
                    Quotation Status
                  </label>
                  <select
                    value={quoteForm.status}
                    onChange={(e) => setQuoteForm({ ...quoteForm, status: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                  >
                    <option value="Draft">Draft</option>
                    <option value="Pending Approval">Pending Approval</option>
                    <option value="Approved">Approved</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-[#718078] dark:text-[#9BB1A7]">
                    Floor Rise (₹ / sq.ft)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={quoteForm.floorRise}
                    onChange={(e) => setQuoteForm({ ...quoteForm, floorRise: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-[#718078] dark:text-[#9BB1A7]">
                    Car Parking (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={quoteForm.parking}
                    onChange={(e) => setQuoteForm({ ...quoteForm, parking: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-[#718078] dark:text-[#9BB1A7]">
                    Negotiated Discount (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={quoteForm.discount}
                    onChange={(e) => setQuoteForm({ ...quoteForm, discount: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-[#718078] dark:text-[#9BB1A7]">
                    Other / Society Charges (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={quoteForm.other}
                    onChange={(e) => setQuoteForm({ ...quoteForm, other: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                  />
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#F8F5EF] dark:bg-[#133A2F] text-xs font-mono space-y-1">
                <div className="flex justify-between">
                  <span>Agreement Value:</span>
                  <span className="tabular-nums">{formatINR(previewCalc.av)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Stamp Duty ({previewCalc.sr}%) + Reg:</span>
                  <span className="tabular-nums">{formatINR(previewCalc.stamp + previewCalc.reg)}</span>
                </div>
                <div className="flex justify-between">
                  <span>GST ({previewCalc.gstRate}%):</span>
                  <span className="tabular-nums">{formatINR(previewCalc.gst)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Other Charges:</span>
                  <span className="tabular-nums">{formatINR(quoteForm.other)}</span>
                </div>
                <div className="flex justify-between font-bold text-[#D97706] dark:text-[#F59E0B] border-t border-[#E8DFD2] dark:border-[#1C3D34] pt-1">
                  <span>All-In Payable:</span>
                  <span className="tabular-nums">{formatINR(previewCalc.total)}</span>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowQuoteModal(false);
                    setEditingQuoteId(null);
                  }}
                  className="px-3 py-1.5 text-xs border border-[#E8DFD2] dark:border-[#1C3D34] rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyId === 'save-quote'}
                  className="px-4 py-1.5 text-xs bg-[#F97316] hover:bg-[#EA580C] text-white rounded-lg font-semibold cursor-pointer"
                >
                  {editingQuoteId ? 'Update Cost Sheet' : 'Save Cost Sheet'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  // 6. BOOKINGS & AFS (SEC 13)
  if (activeTab === 'bookings') {
    const openAddBookingModal = () => {
      const defaultUnit = units.find((u) => u.status === 'Available') || units[0];
      setEditingBookingId(null);
      setBookingForm({
        customer: '',
        coApplicant: '—',
        unit: defaultUnit?.no || '',
        av: defaultUnit?.basePrice || 30000000,
        paid: Math.round((defaultUnit?.basePrice || 30000000) * 0.1),
        fund: 'Home loan',
        bank: BANKS[0],
        loan: Math.round((defaultUnit?.basePrice || 30000000) * 0.7),
        afs: 'Draft Prepared',
        approved: 'No',
        draftFile: defaultUnit ? `AFS_${defaultUnit.no.replace(/[^A-Za-z0-9]/g, '')}_Draft.docx` : '',
      });
      setShowBookingModal(true);
    };

    const openEditBookingModal = (b: CrmLiveBooking) => {
      setEditingBookingId(b.id);
      setBookingForm({
        customer: b.customer,
        coApplicant: b.coApplicant || '—',
        unit: b.unit,
        av: Number(b.av) || 0,
        paid: Number(b.paid) || 0,
        fund: b.fund || 'Self-funded',
        bank: b.bank || BANKS[0],
        loan: Number(b.loan) || 0,
        afs: b.afs || 'Draft Prepared',
        approved: b.approved === 'Yes' ? 'Yes' : 'No',
        draftFile: b.draftFile || '',
      });
      setShowBookingModal(true);
    };

    const handleExportBookingsCsv = () => {
      const headers = [
        'Booking ID',
        'Date',
        'Primary Allottee',
        'Co-Applicant',
        'Unit',
        'Agreement Value (INR)',
        'Paid (INR)',
        'Paid %',
        'Sec 13 Compliance',
        'Funding Mode',
        'Bank',
        'Loan Amount (INR)',
        'AFS Status',
        'Draft File',
        'Accounts Approved',
      ];
      const rows = bookings.map((b) => {
        const pct = b.av > 0 ? (b.paid / b.av) * 100 : 0;
        const breach = pct > 10 && b.afs !== 'Registered at SRO';
        return [
          b.bookingNo,
          b.date,
          b.customer,
          b.coApplicant || '—',
          b.unit,
          Math.round(b.av),
          Math.round(b.paid),
          `${pct.toFixed(1)}%`,
          breach ? `Sec 13 Breach (${pct.toFixed(1)}%)` : 'Compliant',
          b.fund,
          b.bank || '-',
          Math.round(b.loan || 0),
          b.afs,
          b.draftFile || '-',
          b.approved === 'Yes' ? 'Approved' : 'Not Approved',
        ];
      });
      const csv = [headers, ...rows]
        .map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
        .join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `sams-bookings-afs-${todayIso()}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    };

    const afsSelectTone = (afs: string) => {
      if (afs === 'Registered at SRO') {
        return 'bg-[#27865A]/12 text-[#1E6B47] dark:text-[#6EE7B7] border-[#27865A]/30';
      }
      return 'bg-[#D69A28]/14 text-[#9A6B11] dark:text-[#FCD34D] border-[#D69A28]/35';
    };

    return (
      <div className="space-y-4">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-bold text-[#26352F] dark:text-[#F0ECE3]">
              Bookings &amp; Agreement for Sale (AFS)
            </h3>
            <p className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-0.5">
              MahaRERA Sec 13 Compliance: Maximum 10% advance permitted prior to registration of Agreement for Sale at SRO (IGR Maharashtra).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportBookingsCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#B99A65] text-xs font-semibold text-[#26352F] dark:text-[#F0ECE3] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#718078] dark:text-[#9BB1A7]" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={openAddBookingModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Record</span>
            </button>
          </div>
        </div>

        {/* 9-Column Bookings & AFS Table */}
        <div className="erp-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F5EF] dark:bg-[#091D18] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[10px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">
                  <th className="py-3 px-4">Booking</th>
                  <th className="py-3 px-4">Allottee(s)</th>
                  <th className="py-3 px-4">Unit</th>
                  <th className="py-3 px-4">Agreement Value</th>
                  <th className="py-3 px-4">Paid &amp; Sec 13 Check</th>
                  <th className="py-3 px-4">Funding / Bank</th>
                  <th className="py-3 px-4">AFS &amp; SRO Status</th>
                  <th className="py-3 px-4">Accounts</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                {bookings.map((b) => {
                  const pctPaid = b.av > 0 ? (b.paid / b.av) * 100 : 0;
                  const sec13Breach = pctPaid > 10 && b.afs !== 'Registered at SRO';
                  const isApproved = b.approved === 'Yes';
                  const isHomeLoan = b.fund === 'Home loan';
                  return (
                    <tr
                      key={b.id}
                      className="hover:bg-[#F8F5EF]/60 dark:hover:bg-[#133A2F]/45 transition-colors"
                    >
                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <div className="font-mono font-bold text-[#26352F] dark:text-[#F0ECE3]">
                          {b.bookingNo}
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-[#718078] dark:text-[#9BB1A7] mt-0.5">
                          {b.date}
                        </div>
                      </td>

                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <div className="font-semibold text-[#26352F] dark:text-[#F0ECE3]">
                          {b.customer}
                        </div>
                        <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-0.5">
                          Co: {b.coApplicant || '—'}
                        </div>
                      </td>

                      <td className="py-3 px-4 align-top font-mono font-bold text-[#26352F] dark:text-[#F0ECE3] whitespace-nowrap">
                        {b.unit}
                      </td>

                      <td className="py-3 px-4 align-top font-mono tabular-nums font-bold text-[#26352F] dark:text-[#F0ECE3] whitespace-nowrap">
                        {formatINR(b.av)}
                      </td>

                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <div className="font-mono tabular-nums text-[#26352F] dark:text-[#F0ECE3]">
                          {formatINR(b.paid)}
                        </div>
                        {sec13Breach ? (
                          <span className="mt-1 inline-block px-2 py-0.5 rounded-full border text-[10px] font-semibold bg-[#DC5555]/12 text-[#B83838] dark:text-[#FCA5A5] border-[#DC5555]/35">
                            Sec 13 Breach ({pctPaid.toFixed(1)}%)
                          </span>
                        ) : (
                          <div className="text-[11px] font-mono tabular-nums text-[#718078] dark:text-[#9BB1A7] mt-0.5">
                            {pctPaid.toFixed(1)}% received
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <div className="font-medium text-[#26352F] dark:text-[#F0ECE3]">{b.fund}</div>
                        {isHomeLoan && (b.bank || b.loan > 0) && (
                          <div className="text-[11px] text-[#0284C7] dark:text-[#38BDF8] mt-0.5">
                            {b.bank || 'Lender TBD'}
                            {b.loan > 0 ? ` (${formatCrores(b.loan)})` : ''}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <select
                          disabled={busyId === b.id}
                          value={b.afs}
                          onChange={(e) =>
                            runMutation(
                              b.id,
                              () => crmApi.saveBooking({ ...b, afs: e.target.value }, b.id),
                              `Updated AFS status for ${b.bookingNo}`
                            )
                          }
                          className={`px-2.5 py-1 rounded-full border text-[11px] font-semibold cursor-pointer ${afsSelectTone(
                            b.afs
                          )}`}
                        >
                          <option value="Draft Prepared">Draft Prepared</option>
                          <option value="Under Legal Review">Under Legal Review</option>
                          <option value="Stamp Duty Paid (e-SBTR)">Stamp Duty Paid (e-SBTR)</option>
                          <option value="Registered at SRO">Registered at SRO</option>
                        </select>
                        {b.draftFile && (
                          <div className="mt-1 flex items-center gap-1 text-[11px] font-mono text-[#718078] dark:text-[#9BB1A7]">
                            <Paperclip className="w-3 h-3 shrink-0" />
                            <span>{b.draftFile}</span>
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <button
                          type="button"
                          disabled={busyId === `acc-${b.id}`}
                          onClick={() =>
                            runMutation(
                              `acc-${b.id}`,
                              () =>
                                crmApi.saveBooking(
                                  { ...b, approved: isApproved ? 'No' : 'Yes' },
                                  b.id
                                ),
                              `Marked ${b.bookingNo} Accounts ${
                                isApproved ? 'Not Approved' : 'Approved'
                              }`
                            )
                          }
                          className={`px-2.5 py-0.5 rounded-full border text-[11px] font-semibold cursor-pointer transition-colors ${
                            isApproved
                              ? 'bg-[#27865A]/12 text-[#1E6B47] dark:text-[#6EE7B7] border-[#27865A]/30'
                              : 'bg-[#DC5555]/12 text-[#B83838] dark:text-[#FCA5A5] border-[#DC5555]/30'
                          }`}
                          title="Click to toggle Accounts Clearance"
                        >
                          {isApproved ? 'Approved' : 'Not Approved'}
                        </button>
                      </td>

                      <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={busyId === `dem-${b.id}`}
                            onClick={() =>
                              runMutation(
                                `dem-${b.id}`,
                                () => crmApi.raiseNextDemand(b.id),
                                `Raised next milestone demand for ${b.unit}`
                              )
                            }
                            className="p-1.5 rounded-lg text-[#10B981] hover:bg-[#10B981]/15 transition-colors cursor-pointer"
                            title="Raise Next Milestone Demand"
                          >
                            <Banknote className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadMahaReraAfsDoc(b, units, projects)}
                            className="p-1.5 rounded-lg text-[#3B82F6] hover:bg-[#3B82F6]/15 transition-colors cursor-pointer"
                            title="Download MahaRERA Draft AFS (.doc)"
                          >
                            <FileText className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditBookingModal(b)}
                            className="p-1.5 rounded-lg text-[#718078] dark:text-[#CBD5E1] hover:bg-[#062B23]/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
                            title="Edit Booking & AFS"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={busyId === `del-bk-${b.id}`}
                            onClick={() =>
                              runMutation(
                                `del-bk-${b.id}`,
                                () => crmApi.deleteBooking(b.id),
                                `Deleted booking ${b.bookingNo}`
                              )
                            }
                            className="p-1.5 rounded-lg text-[#EF4444] hover:bg-[#EF4444]/15 transition-colors cursor-pointer"
                            title="Delete Booking"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {bookings.length === 0 && (
                  <tr>
                    <td
                      colSpan={9}
                      className="py-10 text-center text-xs text-[#718078] dark:text-[#9BB1A7]"
                    >
                      No bookings recorded yet. Click <span className="font-semibold">+ Add Record</span> or convert an approved Cost Sheet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {showBookingModal && (
          <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const ok = await runMutation(
                  'save-bk',
                  () => crmApi.saveBooking(bookingForm, editingBookingId || undefined),
                  editingBookingId
                    ? `Updated booking for ${bookingForm.customer}`
                    : `Created allotment for ${bookingForm.customer}`
                );
                if (ok) {
                  setShowBookingModal(false);
                  setEditingBookingId(null);
                }
              }}
              className="w-full max-w-lg erp-card p-5 space-y-3"
            >
              <div className="flex justify-between items-center">
                <h4 className="font-display font-bold text-sm">
                  {editingBookingId ? 'Update Booking & AFS Record' : 'Record Unit Booking & AFS'}
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    setShowBookingModal(false);
                    setEditingBookingId(null);
                  }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-[#718078] dark:text-[#9BB1A7]">
                    Primary Allottee Name
                  </label>
                  <input
                    required
                    placeholder="Primary Allottee Name"
                    value={bookingForm.customer}
                    onChange={(e) => setBookingForm({ ...bookingForm, customer: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-[#718078] dark:text-[#9BB1A7]">
                    Co-Applicant
                  </label>
                  <input
                    placeholder="Co-Applicant (or —)"
                    value={bookingForm.coApplicant}
                    onChange={(e) => setBookingForm({ ...bookingForm, coApplicant: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-[#718078] dark:text-[#9BB1A7]">
                    Unit Inventory
                  </label>
                  <select
                    value={bookingForm.unit}
                    onChange={(e) => {
                      const u = units.find((x) => x.no === e.target.value);
                      setBookingForm({
                        ...bookingForm,
                        unit: e.target.value,
                        av: !editingBookingId && u ? u.basePrice : bookingForm.av,
                      });
                    }}
                    className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                  >
                    {units.map((u) => (
                      <option key={u.id} value={u.no}>
                        {u.no} ({u.project})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-[#718078] dark:text-[#9BB1A7]">
                    Agreement Value (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={bookingForm.av}
                    onChange={(e) => setBookingForm({ ...bookingForm, av: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-[#718078] dark:text-[#9BB1A7]">
                    Amount Paid (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={bookingForm.paid}
                    onChange={(e) => setBookingForm({ ...bookingForm, paid: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-[#718078] dark:text-[#9BB1A7]">
                    Funding Mode
                  </label>
                  <select
                    value={bookingForm.fund}
                    onChange={(e) => setBookingForm({ ...bookingForm, fund: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                  >
                    <option value="Home loan">Home loan</option>
                    <option value="Self-funded">Self-funded</option>
                  </select>
                </div>
                {bookingForm.fund === 'Home loan' && (
                  <>
                    <div className="space-y-1">
                      <label className="block text-[11px] font-medium text-[#718078] dark:text-[#9BB1A7]">
                        Lender / Bank
                      </label>
                      <select
                        value={bookingForm.bank}
                        onChange={(e) => setBookingForm({ ...bookingForm, bank: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                      >
                        {BANKS.map((bk) => (
                          <option key={bk} value={bk}>
                            {bk}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[11px] font-medium text-[#718078] dark:text-[#9BB1A7]">
                        Sanctioned Loan (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={bookingForm.loan}
                        onChange={(e) => setBookingForm({ ...bookingForm, loan: Number(e.target.value) })}
                        className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                      />
                    </div>
                  </>
                )}
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-[#718078] dark:text-[#9BB1A7]">
                    AFS &amp; SRO Status
                  </label>
                  <select
                    value={bookingForm.afs}
                    onChange={(e) => setBookingForm({ ...bookingForm, afs: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                  >
                    <option value="Draft Prepared">Draft Prepared</option>
                    <option value="Under Legal Review">Under Legal Review</option>
                    <option value="Stamp Duty Paid (e-SBTR)">Stamp Duty Paid (e-SBTR)</option>
                    <option value="Registered at SRO">Registered at SRO</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-[#718078] dark:text-[#9BB1A7]">
                    Accounts Clearance
                  </label>
                  <select
                    value={bookingForm.approved}
                    onChange={(e) =>
                      setBookingForm({
                        ...bookingForm,
                        approved: e.target.value === 'Yes' ? 'Yes' : 'No',
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                  >
                    <option value="No">Not Approved</option>
                    <option value="Yes">Approved</option>
                  </select>
                </div>
                <div className="col-span-2 space-y-1">
                  <label className="block text-[11px] font-medium text-[#718078] dark:text-[#9BB1A7]">
                    AFS / e-SBTR Attachment Filename
                  </label>
                  <input
                    placeholder="e.g. AFS_P0802_Draft.docx"
                    value={bookingForm.draftFile}
                    onChange={(e) => setBookingForm({ ...bookingForm, draftFile: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowBookingModal(false);
                    setEditingBookingId(null);
                  }}
                  className="px-3 py-1.5 text-xs border border-[#E8DFD2] dark:border-[#1C3D34] rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyId === 'save-bk'}
                  className="px-4 py-1.5 text-xs bg-[#F97316] hover:bg-[#EA580C] text-white rounded-lg font-semibold cursor-pointer"
                >
                  {editingBookingId ? 'Update Booking' : 'Save Allotment'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  // 7. HOME LOANS & BANK NOC
  if (activeTab === 'loans') {
    const totalSanctioned = loans.reduce((s, l) => s + l.sanctioned, 0);
    const totalDisbursed = loans.reduce((s, l) => s + l.disbursed, 0);

    return (
      <div className="space-y-4">
        <div className="erp-card p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm font-bold flex items-center gap-2">
              <Landmark className="w-4 h-4 text-[#B99A65]" />
              <span>Home Loans, Bank NOC &amp; Tripartite Agreements</span>
            </h3>
            <p className="text-xs text-[#718078] dark:text-[#9BB1A7] font-mono tabular-nums">
              Sanctioned Pipeline: {formatCrores(totalSanctioned)} · Disbursed: {formatCrores(totalDisbursed)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingLoanId(null);
              setLoanForm({
                bookingId: bookings[0]?.bookingNo || '',
                customer: bookings[0]?.customer || '',
                unit: bookings[0]?.unit || '',
                bank: BANKS[0],
                dsa: 'Direct Bank Desk',
                sanctioned: 24000000,
                disbursed: 0,
                noc: 'Pending',
                tripartite: 'Pending',
                status: 'Sanctioned',
              });
              setShowLoanModal(true);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Loan Docket</span>
          </button>
        </div>

        <div className="erp-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F5EF] dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                  <th className="py-2.5 px-4">Customer &amp; Unit</th>
                  <th className="py-2.5 px-4">Lender &amp; Branch/DSA</th>
                  <th className="py-2.5 px-4 text-right">Sanctioned</th>
                  <th className="py-2.5 px-4 text-right">Disbursed</th>
                  <th className="py-2.5 px-4">Builder NOC</th>
                  <th className="py-2.5 px-4">Tripartite</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                {loans.map((ln) => (
                  <tr key={ln.id}>
                    <td className="py-2.5 px-4">
                      <div className="font-semibold">{ln.customer}</div>
                      <div className="font-mono text-[11px] text-[#B99A65]">
                        {ln.unit} · {ln.bookingId}
                      </div>
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="font-medium">{ln.bank}</div>
                      <div className="text-[11px] text-[#718078]">{ln.dsa}</div>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                      {formatCrores(ln.sanctioned)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#27865A] font-semibold">
                      {formatCrores(ln.disbursed)}
                    </td>
                    <td className="py-2.5 px-4">
                      <button
                        type="button"
                        onClick={() =>
                          runMutation(
                            `noc-${ln.id}`,
                            () =>
                              crmApi.saveLoan(
                                { ...ln, noc: ln.noc === 'Issued' ? 'Pending' : 'Issued' },
                                ln.id
                              ),
                            `Updated Bank NOC for ${ln.customer}`
                          )
                        }
                        className={`px-2 py-0.5 rounded border text-[11px] font-medium cursor-pointer ${statusToneClass(
                          ln.noc
                        )}`}
                      >
                        {ln.noc}
                      </button>
                    </td>
                    <td className="py-2.5 px-4">
                      <button
                        type="button"
                        onClick={() =>
                          runMutation(
                            `trip-${ln.id}`,
                            () =>
                              crmApi.saveLoan(
                                { ...ln, tripartite: ln.tripartite === 'Signed' ? 'Pending' : 'Signed' },
                                ln.id
                              ),
                            `Updated Tripartite status for ${ln.customer}`
                          )
                        }
                        className={`px-2 py-0.5 rounded border text-[11px] font-medium cursor-pointer ${statusToneClass(
                          ln.tripartite
                        )}`}
                      >
                        {ln.tripartite}
                      </button>
                    </td>
                    <td className="py-2.5 px-4">
                      <select
                        value={ln.status}
                        onChange={(e) =>
                          runMutation(
                            ln.id,
                            () => crmApi.saveLoan({ ...ln, status: e.target.value }, ln.id),
                            `Updated loan status to ${e.target.value}`
                          )
                        }
                        className="px-2 py-1 rounded bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                      >
                        <option>Sanctioned</option>
                        <option>Part Disbursed</option>
                        <option>Fully Disbursed</option>
                      </select>
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingLoanId(ln.id);
                            setLoanForm({
                              bookingId: ln.bookingId,
                              customer: ln.customer,
                              unit: ln.unit,
                              bank: ln.bank,
                              dsa: ln.dsa,
                              sanctioned: ln.sanctioned,
                              disbursed: ln.disbursed,
                              noc: ln.noc,
                              tripartite: ln.tripartite,
                              status: ln.status,
                            });
                            setShowLoanModal(true);
                          }}
                          className="p-1.5 rounded-lg text-[#718078] dark:text-[#CBD5E1] hover:bg-[#062B23]/10 dark:hover:bg-white/10 cursor-pointer"
                          title="Edit Loan Docket"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busyId === `del-ln-${ln.id}`}
                          onClick={() =>
                            runMutation(
                              `del-ln-${ln.id}`,
                              () => crmApi.deleteLoan(ln.id),
                              `Deleted loan docket for ${ln.customer}`
                            )
                          }
                          className="p-1.5 rounded-lg text-[#EF4444] hover:bg-[#EF4444]/15 cursor-pointer"
                          title="Delete Loan Docket"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {showLoanModal && (
          <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const ok = await runMutation(
                  'save-loan',
                  () => crmApi.saveLoan(loanForm, editingLoanId || undefined),
                  editingLoanId
                    ? `Updated home loan for ${loanForm.customer}`
                    : `Saved home loan for ${loanForm.customer}`
                );
                if (ok) {
                  setShowLoanModal(false);
                  setEditingLoanId(null);
                }
              }}
              className="w-full max-w-lg erp-card p-5 space-y-3"
            >
              <div className="flex justify-between items-center">
                <h4 className="font-display font-bold text-sm">
                  {editingLoanId ? 'Update Home Loan & NOC Docket' : 'Add Home Loan & NOC Docket'}
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    setShowLoanModal(false);
                    setEditingLoanId(null);
                  }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Customer Name"
                  value={loanForm.customer}
                  onChange={(e) => setLoanForm({ ...loanForm, customer: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                />
                <input
                  required
                  placeholder="Unit (e.g. P-0802)"
                  value={loanForm.unit}
                  onChange={(e) => setLoanForm({ ...loanForm, unit: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                />
                <input
                  placeholder="Booking ID (e.g. BK-701)"
                  value={loanForm.bookingId}
                  onChange={(e) => setLoanForm({ ...loanForm, bookingId: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                />
                <select
                  value={loanForm.bank}
                  onChange={(e) => setLoanForm({ ...loanForm, bank: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                >
                  {BANKS.map((bk) => (
                    <option key={bk} value={bk}>
                      {bk}
                    </option>
                  ))}
                </select>
                <input
                  placeholder="Branch / DSA Desk"
                  value={loanForm.dsa}
                  onChange={(e) => setLoanForm({ ...loanForm, dsa: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                />
                <select
                  value={loanForm.status}
                  onChange={(e) => setLoanForm({ ...loanForm, status: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                >
                  <option>Sanctioned</option>
                  <option>Part Disbursed</option>
                  <option>Fully Disbursed</option>
                </select>
                <input
                  type="number"
                  min="0"
                  placeholder="Sanctioned Amount (₹)"
                  value={loanForm.sanctioned}
                  onChange={(e) => setLoanForm({ ...loanForm, sanctioned: Number(e.target.value) })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                />
                <input
                  type="number"
                  min="0"
                  placeholder="Disbursed Amount (₹)"
                  value={loanForm.disbursed}
                  onChange={(e) => setLoanForm({ ...loanForm, disbursed: Number(e.target.value) })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                />
                <select
                  value={loanForm.noc}
                  onChange={(e) => setLoanForm({ ...loanForm, noc: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                >
                  <option value="Pending">Builder NOC: Pending</option>
                  <option value="Issued">Builder NOC: Issued</option>
                </select>
                <select
                  value={loanForm.tripartite}
                  onChange={(e) => setLoanForm({ ...loanForm, tripartite: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                >
                  <option value="Pending">Tripartite: Pending</option>
                  <option value="Signed">Tripartite: Signed</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowLoanModal(false);
                    setEditingLoanId(null);
                  }}
                  className="px-3 py-1.5 text-xs border border-[#E8DFD2] dark:border-[#1C3D34] rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs bg-[#062B23] text-white rounded-lg font-semibold"
                >
                  {editingLoanId ? 'Update Loan' : 'Save Loan'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  return null;
};
