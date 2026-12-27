import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { crmApi } from '../../services/crmApi';
import type { CrmLiveWorkspaceData, CrmStatutoryConfig } from '../../types/erp';
import { ImportButton } from '../import/ImportButton';
import { SyncedDbLedgerSection } from '../import/SyncedDbLedgerSection';
import { CRMDashboardView } from './CRMDashboardView';
import { CRMModuleTabsA } from './CRMModuleTabsA';
import { CRMModuleTabsB } from './CRMModuleTabsB';
import { AITelecallerModal } from './AITelecallerModal';

export const CRMWorkspace: React.FC = () => {
  const { activeCrmTab, setActiveCrmTab, theme } = useERP();

  const [workspace, setWorkspace] = useState<CrmLiveWorkspaceData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [projectFilter, setProjectFilter] = useState<string>('all');
  const [errorBanner, setErrorBanner] = useState<string>('');
  const [toastMsg, setToastMsg] = useState<string>('');

  const [telecallerOpen, setTelecallerOpen] = useState<boolean>(false);
  const [telecallerLeadId, setTelecallerLeadId] = useState<string | undefined>(undefined);

  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [cfgDraft, setCfgDraft] = useState<CrmStatutoryConfig>({
    gst: 5,
    gstC: 12,
    mclr: 9.0,
    esc: 70,
    regCap: 30000,
    cp: 2.0,
  });

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setErrorBanner('');
    const res = await crmApi.fetchWorkspace();
    setLoading(false);
    if (!res.ok || !res.data) {
      setErrorBanner(res.error || 'Unable to load live Mumbai Real Estate CRM workspace.');
      return;
    }
    setWorkspace(res.data);
    setCfgDraft(res.data.cfg);
  }, []);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? '' : prev));
    }, 4000);
  };

  const handleWorkspaceUpdated = (data: CrmLiveWorkspaceData, toast?: string) => {
    setWorkspace(data);
    setCfgDraft(data.cfg);
    setErrorBanner('');
    if (toast) showToast(toast);
  };

  // Filtered views by Mumbai micro-market project
  const filtered = useMemo(() => {
    if (!workspace) return null;
    if (projectFilter === 'all') return workspace;
    const unitNosForProj = new Set(
      workspace.units.filter((u) => u.project === projectFilter).map((u) => u.no)
    );
    const leadNamesForProj = new Set(
      workspace.leads.filter((l) => l.project === projectFilter).map((l) => l.name)
    );
    return {
      ...workspace,
      units: workspace.units.filter((u) => u.project === projectFilter),
      leads: workspace.leads.filter((l) => l.project === projectFilter),
      tasks: workspace.tasks.filter((t) => leadNamesForProj.has(t.lead)),
      quotes: workspace.quotes.filter((q) => unitNosForProj.has(q.unit)),
      bookings: workspace.bookings.filter((b) => unitNosForProj.has(b.unit)),
      loans: workspace.loans.filter((ln) => unitNosForProj.has(ln.unit)),
      collections: workspace.collections.filter((c) => unitNosForProj.has(c.unit)),
      handover: workspace.handover.filter((h) => unitNosForProj.has(h.unit)),
      service: workspace.service.filter((s) => unitNosForProj.has(s.unit)),
    };
  }, [workspace, projectFilter]);

  const handleExportMisCsv = () => {
    if (!filtered) return;
    const headers = [
      'Unit No',
      'Project',
      'Floor',
      'Wing',
      'Config',
      'Carpet SqFt',
      'Rate INR/SqFt',
      'Agreement Base INR',
      'Status',
      'Allottee',
    ];
    const rows = filtered.units.map((u) => [
      u.no,
      u.project,
      u.floor,
      u.wing,
      u.type,
      u.area,
      u.rate,
      u.area * u.rate,
      u.status,
      u.buyerName || '-',
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Mumbai_CRM_MIS_${projectFilter === 'all' ? 'All_Projects' : projectFilter}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Exported CRM Inventory & Escrow MIS CSV.');
  };

  const openTelecaller = (leadId?: string) => {
    if (activeCrmTab !== 'dashboard' && activeCrmTab !== 'leads') return;
    setTelecallerLeadId(leadId);
    setTelecallerOpen(true);
  };

  useEffect(() => {
    if (activeCrmTab !== 'dashboard' && activeCrmTab !== 'leads' && telecallerOpen) {
      setTelecallerOpen(false);
    }
  }, [activeCrmTab, telecallerOpen]);

  return (
    <div className="space-y-4">
      {/* Top Toolbar: Portfolio Filter, Import, AI Telecaller Quick Launch & Refresh */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold text-[#26352F] dark:text-[#F0ECE3]"
          >
            <option value="all">All Mumbai Projects ({workspace?.projects.length ?? 0})</option>
            {workspace?.projects.map((p) => (
              <option key={p.id} value={p.name}>
                {p.name} — {p.loc}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => void loadWorkspace()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#B99A65] text-xs font-medium cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Live DB</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ImportButton
            entityOptions={[
              'crm_clients',
              'crm_leads',
              'crm_contacts',
              'crm_followups',
              'crm_opportunities',
              'crm_quotations',
              'crm_transactions',
              're_properties',
              're_units',
              're_sales',
              're_rentals',
              're_payments',
            ]}
            label="Import CRM / Real Estate"
            moduleTitle="CRM & Real Estate"
            rbacModuleKey="crm_clients"
            variant="compact"
          />
        </div>
      </div>

      {errorBanner && (
        <div className="px-4 py-2.5 rounded-xl bg-[#DC5555]/12 border border-[#DC5555]/30 text-xs text-[#B83838] dark:text-[#FCA5A5] flex items-center justify-between gap-2">
          <span>{errorBanner}</span>
          <button type="button" onClick={() => setErrorBanner('')}>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {toastMsg && (
        <div className="px-4 py-2.5 rounded-xl bg-[#27865A]/12 border border-[#27865A]/30 text-xs text-[#1E6B47] dark:text-[#6EE7B7] font-medium">
          {toastMsg}
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && !filtered && (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="erp-card p-4 h-24 animate-pulse bg-[#F8F5EF] dark:bg-[#133A2F]/40"
            />
          ))}
        </div>
      )}

      {/* Active CRM Module Content */}
      {filtered && (
        <>
          {activeCrmTab === 'dashboard' && (
            <CRMDashboardView
              theme={theme}
              projectFilter={projectFilter}
              cfg={filtered.cfg}
              projects={filtered.projects}
              units={filtered.units}
              leads={filtered.leads}
              bookings={filtered.bookings}
              loans={filtered.loans}
              collections={filtered.collections}
              handovers={filtered.handover}
              tickets={filtered.service}
              onNavigateTab={setActiveCrmTab}
              onOpenAiTelecaller={() => openTelecaller(filtered.leads[0]?.id)}
              onOpenSettings={() => setSettingsOpen(true)}
              onExportMis={handleExportMisCsv}
            />
          )}

          <CRMModuleTabsA
            activeTab={activeCrmTab}
            cfg={filtered.cfg}
            projects={filtered.projects}
            units={filtered.units}
            leads={filtered.leads}
            tasks={filtered.tasks}
            quotes={filtered.quotes}
            bookings={filtered.bookings}
            loans={filtered.loans}
            onWorkspaceUpdated={handleWorkspaceUpdated}
            onError={setErrorBanner}
            onOpenTelecallerForLead={openTelecaller}
            onNavigateTab={setActiveCrmTab}
          />

          <CRMModuleTabsB
            activeTab={activeCrmTab}
            cfg={filtered.cfg}
            projects={filtered.projects}
            units={filtered.units}
            bookings={filtered.bookings}
            customers={filtered.customers}
            collections={filtered.collections}
            handovers={filtered.handover}
            tickets={filtered.service}
            onWorkspaceUpdated={handleWorkspaceUpdated}
            onError={setErrorBanner}
            onOpenSettings={() => setSettingsOpen(true)}
            onExportMisCsv={handleExportMisCsv}
          />
        </>
      )}

      {/* AI Telecaller (HI / MR / EN) Modal — Executive Dashboard & Pre-Sales Leads only */}
      {workspace && (activeCrmTab === 'dashboard' || activeCrmTab === 'leads') && (
        <AITelecallerModal
          open={telecallerOpen}
          onClose={() => setTelecallerOpen(false)}
          leads={workspace.leads}
          initialLeadId={telecallerLeadId}
          onWorkspaceUpdated={(data) =>
            handleWorkspaceUpdated(data, 'AI Telecaller call disposition synced to CRM.')
          }
        />
      )}

      {/* Statutory Config Modal */}
      {settingsOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await crmApi.updateConfig(cfgDraft);
              if (!res.ok || !res.data) {
                setErrorBanner(res.error || 'Failed saving statutory config.');
                return;
              }
              handleWorkspaceUpdated(res.data, 'Saved MahaRERA / GST / MCLR statutory parameters.');
              setSettingsOpen(false);
            }}
            className="w-full max-w-md erp-card p-5 space-y-3"
          >
            <div className="flex justify-between items-center">
              <h4 className="font-display font-bold text-sm">
                MahaRERA &amp; Maharashtra Statutory Rules
              </h4>
              <button type="button" onClick={() => setSettingsOpen(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-[#718078]">Residential GST (%)</span>
                <input
                  type="number"
                  step="0.5"
                  value={cfgDraft.gst}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, gst: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[#718078]">Retail / Commercial GST (%)</span>
                <input
                  type="number"
                  step="0.5"
                  value={cfgDraft.gstC}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, gstC: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[#718078]">SBI Highest MCLR (%)</span>
                <input
                  type="number"
                  step="0.1"
                  value={cfgDraft.mclr}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, mclr: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[#718078]">RERA Escrow Allocation (%)</span>
                <input
                  type="number"
                  value={cfgDraft.esc}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, esc: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[#718078]">MH Registration Cap (₹)</span>
                <input
                  type="number"
                  value={cfgDraft.regCap}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, regCap: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[#718078]">Channel Partner Comm (%)</span>
                <input
                  type="number"
                  step="0.1"
                  value={cfgDraft.cp}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, cp: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="px-3 py-1.5 text-xs border border-[#E8DFD2] dark:border-[#1C3D34] rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 text-xs bg-[#062B23] text-white rounded-lg font-semibold cursor-pointer"
              >
                Save Statutory Config
              </button>
            </div>
          </form>
        </div>
      )}

      <SyncedDbLedgerSection group="crm" />
    </div>
  );
};
