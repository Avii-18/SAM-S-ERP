import React, { useMemo, useState } from 'react';
import {
  Sparkles,
  AlertCircle,
  CheckCircle2,
  Clock,
  ShieldAlert,
  Loader2,
  DatabaseZap,
} from 'lucide-react';
import {
  DPRRecord,
  EquipmentLog,
  MaterialRequisition,
  NCRRecord,
  PANRCMApproval,
  Project,
  PTWRecord,
  RABill,
  WIRRecord,
} from '../../types/erp';
import { ProjectBIMBundle } from '../../types/bim3d';
import { apiFetch } from '../../services/api';
import {
  buildSamsConstructionIntelligence,
  computeBudgetUtilizationPct,
  computeScheduleProgressPct,
  computeWeightedPhysicalProgress,
} from '../../utils/bimAnalytics';

interface GeminiSynthesisResponse {
  executiveAssessment: string;
  recommendedNextPhase: string;
  criticalBottleneck: string;
  recoveryActionPlan: Array<{
    category: string;
    recommendation: string;
    evidenceRef: string;
    approvalRole: string;
  }>;
  dataGaps: string[];
}

interface SamsConstructionIntelligencePanelProps {
  project: Project;
  bundle: ProjectBIMBundle;
  dprs: DPRRecord[];
  equipmentLogs: EquipmentLog[];
  mrs: MaterialRequisition[];
  ncrs: NCRRecord[];
  wirs: WIRRecord[];
  ptws: PTWRecord[];
  raBills: RABill[];
  approvals: PANRCMApproval[];
  onSetApprovalState: (
    key: string,
    state: 'Awaiting Personnel Review' | 'Acknowledged' | 'Deferred'
  ) => void;
}

const KEY_BY_CATEGORY: Record<string, string> = {
  'Next Construction Phase': 'next-phase',
  'Upcoming Activities': 'upcoming-activities',
  'Pre-Phase Prerequisites': 'prerequisites',
  'Potential Delays': 'delays',
  'Resource Requirements': 'resources',
  'Workforce Allocation': 'workforce',
  'Material Procurement': 'procurement',
  'Milestone Predictions': 'milestones',
  'Cost Overrun Risk': 'cost-overrun',
  'Completion Forecast': 'completion-forecast',
};

export const SamsConstructionIntelligencePanel: React.FC<
  SamsConstructionIntelligencePanelProps
> = ({
  project,
  bundle,
  dprs,
  equipmentLogs,
  mrs,
  ncrs,
  wirs,
  ptws,
  raBills,
  approvals,
  onSetApprovalState,
}) => {
  const [geminiResult, setGeminiResult] = useState<GeminiSynthesisResponse | null>(null);
  const [loadingGemini, setLoadingGemini] = useState(false);
  const [geminiError, setGeminiError] = useState<string | null>(null);

  const recommendations = useMemo(
    () =>
      buildSamsConstructionIntelligence({
        project,
        bundle,
        dprs,
        equipmentLogs,
        mrs,
        ncrs,
        wirs,
        ptws,
        raBills,
        approvals,
      }),
    [project, bundle, dprs, equipmentLogs, mrs, ncrs, wirs, ptws, raBills, approvals]
  );

  const runGeminiSynthesis = async () => {
    setLoadingGemini(true);
    setGeminiError(null);
    try {
      const snapshot = JSON.stringify({
        project: {
          code: project.code,
          name: project.name,
          location: project.location,
          buildingType: bundle.config.buildingType,
          weightedPhysicalPct: computeWeightedPhysicalProgress(bundle.elements),
          scheduleElapsedPct: computeScheduleProgressPct(project),
          budgetUtilizedPct: computeBudgetUtilizationPct(project),
          baselineBudgetINR: project.baselineBudget,
          actualCostINR: project.actualCost,
          targetDate: project.targetDate,
          workforceBaseline: project.workforceCount,
          cranesCount: project.cranesCount,
        },
        phasesSummary: bundle.phases
          .filter((p) => p.isApplicable)
          .map((p) => ({
            phase: `P${p.phaseNumber}: ${p.name}`,
            pct: p.completionPct,
            status: p.status,
            delayDays: p.delayDays,
            qa: p.qualityInspectionStatus,
          })),
        delayedActivities: bundle.activities
          .filter((a) => a.status === 'Delayed' || a.status === 'Critical')
          .map((a) => ({ code: a.code, title: a.title, delayDays: a.delayDays, status: a.status })),
        erpRecordsCounts: {
          dprCount: dprs.length,
          equipmentLogsCount: equipmentLogs.length,
          openNcrs: ncrs.filter((n) => n.status === 'Open').map((n) => n.ncrNo),
          pendingWirs: wirs.filter((w) => w.result !== 'Approved').map((w) => w.wirNo),
          pendingMrs: mrs.filter((m) => m.status === 'Pending Approval').map((m) => m.mrNumber),
          suspendedPtws: ptws.filter((p) => p.status !== 'Active').map((p) => p.permitNo),
          raBillsCount: raBills.length,
          openApprovalsCount: approvals.filter((a) => a.status !== 'Approved').length,
        },
      });

      const res = await apiFetch('/api/ai/bim-intelligence', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ projectSnapshot: snapshot }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gemini synthesis request failed.');
      }
      setGeminiResult(data as GeminiSynthesisResponse);
    } catch (err: unknown) {
      setGeminiError(err instanceof Error ? err.message : 'Unable to reach Gemini backend.');
    } finally {
      setLoadingGemini(false);
    }
  };

  return (
    <div className="space-y-3">
      {/* Header Banner */}
      <div className="p-3 rounded-lg bg-[#062B23] text-white border border-[#2C4B42]">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#E8C58C]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>SAMS Construction Intelligence</span>
            </div>
            <p className="text-[11px] text-[#C4D2CB] mt-1 leading-relaxed">
              Every recommendation below cites live {project.code} records and requires manual engineer/PM review before altering project schedules.
            </p>
          </div>
        </div>
        <button
          onClick={runGeminiSynthesis}
          disabled={loadingGemini}
          className="mt-2.5 w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md bg-[#E8C58C]/15 hover:bg-[#E8C58C]/25 border border-[#E8C58C]/40 text-[#E8C58C] text-xs font-semibold transition-colors disabled:opacity-60"
        >
          {loadingGemini ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Analyzing {project.code} Records with Gemini...</span>
            </>
          ) : (
            <>
              <DatabaseZap className="w-3.5 h-3.5" />
              <span>Run Live Gemini Deep Synthesis</span>
            </>
          )}
        </button>
      </div>

      {geminiError && (
        <div className="p-2.5 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/35 text-[11px] text-[#B91C1C] dark:text-[#DC5555]">
          {geminiError}
        </div>
      )}

      {geminiResult && (
        <div className="p-3 rounded-lg bg-[#FBF7F0] dark:bg-[#192623] border border-[#E8C58C]/60 space-y-2">
          <div className="text-[11px] font-bold text-[#B99A65] dark:text-[#E8C58C] uppercase tracking-wider">
            Gemini Live Synthesis ({project.code})
          </div>
          <p className="text-xs text-[#26352F] dark:text-[#F0ECE3] leading-relaxed">
            {geminiResult.executiveAssessment}
          </p>
          <div className="text-[11px] text-[#26352F] dark:text-[#F0ECE3]">
            <span className="font-semibold">Next Phase:</span> {geminiResult.recommendedNextPhase}
          </div>
          <div className="text-[11px] text-[#C2410C] dark:text-[#FB923C]">
            <span className="font-semibold">Bottleneck:</span> {geminiResult.criticalBottleneck}
          </div>
          {geminiResult.dataGaps?.length > 0 && (
            <div className="text-[10px] text-[#718078] dark:text-[#9BB1A7] pt-1 border-t border-[#E8DFD2] dark:border-[#1C3D34]">
              Missing Data Identified: {geminiResult.dataGaps.join(' · ')}
            </div>
          )}
        </div>
      )}

      {/* 10 Database-Grounded Recommendation Cards */}
      <div className="space-y-2.5">
        {recommendations.map((item) => {
          const recKey = KEY_BY_CATEGORY[item.category] || item.category;
          const badgeColors =
            item.priority === 'Critical'
              ? 'bg-[#EF4444]/15 text-[#B91C1C] dark:text-[#DC5555] border-[#EF4444]/40'
              : item.priority === 'High'
              ? 'bg-[#F97316]/15 text-[#C2410C] dark:text-[#FB923C] border-[#F97316]/40'
              : item.priority === 'Optimal'
              ? 'bg-[#22C55E]/15 text-[#15803D] dark:text-[#4ADE80] border-[#22C55E]/40'
              : 'bg-[#3B82F6]/15 text-[#1D4ED8] dark:text-[#60A5FA] border-[#3B82F6]/40';

          return (
            <div
              key={item.category}
              className="p-3 rounded-lg bg-[#FAF7F2] dark:bg-[#192421] border border-[#E8DFD2] dark:border-[#1C3D34] space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#B99A65] dark:text-[#E8C58C]">
                  {item.category}
                </div>
                <span className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold ${badgeColors}`}>
                  {item.priority}
                </span>
              </div>

              <div className="text-xs font-semibold text-[#26352F] dark:text-[#F0ECE3]">
                {item.title}
              </div>

              <p className="text-[11px] text-[#718078] dark:text-[#9BB1A7] leading-relaxed">
                {item.summary}
              </p>

              {item.missingData && (
                <div className="flex items-start gap-1.5 p-2 rounded bg-[#F97316]/10 border border-[#F97316]/30 text-[10px] text-[#C2410C] dark:text-[#FB923C]">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{item.missingData}</span>
                </div>
              )}

              <div className="flex flex-wrap gap-1">
                {item.supportingRecords.map((ref, idx) => (
                  <span
                    key={idx}
                    className="px-1.5 py-0.5 rounded bg-white dark:bg-[#0B221D] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono text-[10px] text-[#26352F] dark:text-[#C4D2CB]"
                  >
                    {ref}
                  </span>
                ))}
              </div>

              {/* Manual Approval Control (never auto-approves) */}
              <div className="pt-2 border-t border-[#E8DFD2]/70 dark:border-[#1C3D34] flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#718078] dark:text-[#9BB1A7]">
                  {item.approvalState === 'Acknowledged' ? (
                    <CheckCircle2 className="w-3 h-3 text-[#22C55E]" />
                  ) : item.approvalState === 'Deferred' ? (
                    <Clock className="w-3 h-3 text-[#F97316]" />
                  ) : (
                    <ShieldAlert className="w-3 h-3 text-[#3B82F6]" />
                  )}
                  {item.approvalState}
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => onSetApprovalState(recKey, 'Acknowledged')}
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold border transition-colors ${
                      item.approvalState === 'Acknowledged'
                        ? 'bg-[#22C55E] text-white border-[#22C55E]'
                        : 'bg-white dark:bg-[#0D2620] text-[#26352F] dark:text-[#F0ECE3] border-[#D4C7B5] dark:border-[#1C3D34] hover:border-[#22C55E]'
                    }`}
                  >
                    Approve & Log
                  </button>
                  <button
                    onClick={() => onSetApprovalState(recKey, 'Deferred')}
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold border transition-colors ${
                      item.approvalState === 'Deferred'
                        ? 'bg-[#F97316] text-white border-[#F97316]'
                        : 'bg-white dark:bg-[#0D2620] text-[#718078] dark:text-[#9BB1A7] border-[#D4C7B5] dark:border-[#1C3D34] hover:border-[#F97316]'
                    }`}
                  >
                    Defer
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
