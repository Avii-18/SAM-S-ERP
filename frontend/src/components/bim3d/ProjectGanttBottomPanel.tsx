import React, { useMemo, useState } from 'react';
import {
  GanttChart,
  History,
  CheckCircle2,
  XCircle,
  ChevronDown,
  ChevronUp,
  Flag,
  Camera,
} from 'lucide-react';
import { BIMProgressSnapshotRecord, Project } from '../../types/erp';
import {
  ConstructionActivity,
  ConstructionPhase15,
  ProgressAuditRecord,
} from '../../types/bim3d';
import { BIM_STATUS_COLORS } from '../../utils/bimAnalytics';

interface ProjectGanttBottomPanelProps {
  project: Project;
  phases: ConstructionPhase15[];
  activities: ConstructionActivity[];
  progressHistory: ProgressAuditRecord[];
  snapshots?: BIMProgressSnapshotRecord[];
  selectedPhaseNumber: number | null;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onSelectPhase: (phaseNumber: number) => void;
  onSelectFloor: (floorId: string) => void;
  onApproveRecord: (recordId: string, status: 'Approved by PM' | 'Rejected') => void;
  onCaptureSnapshot?: () => void;
}

export const ProjectGanttBottomPanel: React.FC<ProjectGanttBottomPanelProps> = ({
  project,
  phases,
  activities,
  progressHistory,
  snapshots = [],
  selectedPhaseNumber,
  collapsed,
  onToggleCollapse,
  onSelectPhase,
  onSelectFloor,
  onApproveRecord,
  onCaptureSnapshot,
}) => {
  const [activeTab, setActiveTab] = useState<'gantt' | 'history' | 'snapshots'>('gantt');
  const [expandedPhase, setExpandedPhase] = useState<number | null>(null);

  const applicablePhases = useMemo(
    () => phases.filter((p) => p.isApplicable).sort((a, b) => a.phaseNumber - b.phaseNumber),
    [phases]
  );

  // Project overall timeline bounds for accurate Gantt bar positioning
  const timelineBounds = useMemo(() => {
    const startMs = new Date(project.startDate || '2025-01-01').getTime();
    const endMs = new Date(project.targetDate || '2027-12-31').getTime();
    const spanMs = Math.max(86400000 * 30, endMs - startMs);
    return { startMs, spanMs };
  }, [project.startDate, project.targetDate]);

  const computeBarRange = (startIso: string, endIso: string) => {
    const s = new Date(startIso).getTime();
    const e = new Date(endIso).getTime();
    const leftPct = Math.max(
      0,
      Math.min(92, ((s - timelineBounds.startMs) / timelineBounds.spanMs) * 100)
    );
    const widthPct = Math.max(
      6,
      Math.min(100 - leftPct, ((e - s) / timelineBounds.spanMs) * 100)
    );
    return { leftPct, widthPct };
  };

  return (
    <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-[#F8F5EF] dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34]">
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setActiveTab('gantt');
              if (collapsed) onToggleCollapse();
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
              activeTab === 'gantt'
                ? 'bg-[#062B23] text-white'
                : 'text-[#718078] dark:text-[#9BB1A7] hover:bg-white/60 dark:hover:bg-[#0D2620]'
            }`}
          >
            <GanttChart className="w-3.5 h-3.5" />
            <span>Interactive Gantt Timeline ({applicablePhases.length} Phases)</span>
          </button>
          <button
            onClick={() => {
              setActiveTab('history');
              if (collapsed) onToggleCollapse();
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
              activeTab === 'history'
                ? 'bg-[#062B23] text-white'
                : 'text-[#718078] dark:text-[#9BB1A7] hover:bg-white/60 dark:hover:bg-[#0D2620]'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Progress Audit History ({progressHistory.length})</span>
          </button>
          <button
            onClick={() => {
              setActiveTab('snapshots');
              if (collapsed) onToggleCollapse();
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
              activeTab === 'snapshots'
                ? 'bg-[#062B23] text-white'
                : 'text-[#718078] dark:text-[#9BB1A7] hover:bg-white/60 dark:hover:bg-[#0D2620]'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Progress Snapshots ({snapshots.length})</span>
          </button>
        </div>

        <div className="flex items-center gap-3 text-[11px] text-[#718078] dark:text-[#9BB1A7]">
          <span className="hidden sm:inline font-mono">
            {project.startDate} → {project.targetDate} ({project.durationMonths} Mo)
          </span>
          <button
            onClick={onToggleCollapse}
            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#D4C7B5] dark:border-[#1C3D34] text-[#26352F] dark:text-[#F0ECE3] hover:bg-white dark:hover:bg-[#0D2620]"
          >
            {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span>{collapsed ? 'Expand' : 'Collapse'}</span>
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="max-h-[260px] overflow-y-auto">
          {activeTab === 'gantt' ? (
            <div className="divide-y divide-[#E8DFD2]/60 dark:divide-[#1C3D34]/70">
              {applicablePhases.map((phase) => {
                const st = BIM_STATUS_COLORS[phase.status];
                const { leftPct, widthPct } = computeBarRange(
                  phase.plannedStartDate,
                  phase.plannedEndDate
                );
                const phaseActivities = activities.filter(
                  (a) => a.phaseNumber === phase.phaseNumber
                );
                const isExpanded = expandedPhase === phase.phaseNumber;
                const isSelected = selectedPhaseNumber === phase.phaseNumber;

                return (
                  <div key={phase.id} className={isSelected ? 'bg-[#FBF7F0] dark:bg-[#182320]' : ''}>
                    <div className="grid grid-cols-12 items-center gap-2 px-4 py-2 text-xs hover:bg-[#FAF7F2] dark:hover:bg-[#182320]">
                      <div className="col-span-5 sm:col-span-4 flex items-center gap-2 min-w-0">
                        <button
                          onClick={() => {
                            onSelectPhase(phase.phaseNumber);
                            setExpandedPhase(isExpanded ? null : phase.phaseNumber);
                          }}
                          className="text-left font-medium text-[#26352F] dark:text-[#F0ECE3] truncate hover:text-[#062B23] dark:hover:text-[#E8C58C]"
                        >
                          <span className="font-mono text-[10px] text-[#B99A65] dark:text-[#E8C58C] mr-1.5">
                            P{phase.phaseNumber}
                          </span>
                          {phase.name}
                        </button>
                        {phase.dependencies.length > 0 && (
                          <span className="hidden xl:inline text-[10px] font-mono text-[#718078] dark:text-[#9BB1A7] shrink-0">
                            Deps:{phase.dependencies.map((d) => `P${d}`).join(',')}
                          </span>
                        )}
                      </div>

                      <div className="col-span-4 sm:col-span-5 relative h-5 bg-[#EFEAE1] dark:bg-[#1A2623] rounded overflow-hidden">
                        <div
                          onClick={() => onSelectPhase(phase.phaseNumber)}
                          style={{
                            left: `${leftPct}%`,
                            width: `${widthPct}%`,
                            backgroundColor: st.hex,
                            opacity: phase.status === 'Not Started' ? 0.45 : 0.9,
                          }}
                          className="absolute top-0.5 bottom-0.5 rounded cursor-pointer flex items-center px-1.5 text-[10px] font-mono font-semibold text-white overflow-hidden"
                          title={`${phase.name}: ${phase.plannedStartDate} to ${phase.plannedEndDate} (${phase.completionPct}%)`}
                        >
                          <span className="truncate">{phase.completionPct}%</span>
                        </div>
                        {phase.completionPct >= 100 && (
                          <Flag
                            style={{ left: `calc(${Math.min(97, leftPct + widthPct)}% - 10px)` }}
                            className="w-3 h-3 text-[#22C55E] absolute top-1"
                          />
                        )}
                      </div>

                      <div className="col-span-3 flex items-center justify-end gap-2 text-[10px] font-mono">
                        <span className={`px-1.5 py-0.5 rounded border ${st.bgClass} ${st.textClass} ${st.borderClass}`}>
                          {st.label}
                        </span>
                        {phase.delayDays > 0 && (
                          <span className="text-[#F97316] font-semibold">+{phase.delayDays}d</span>
                        )}
                        {phaseActivities.length > 0 && (
                          <button
                            onClick={() => setExpandedPhase(isExpanded ? null : phase.phaseNumber)}
                            className="text-[#B99A65] dark:text-[#E8C58C] underline"
                          >
                            {phaseActivities.length} acts
                          </button>
                        )}
                      </div>
                    </div>

                    {isExpanded && phaseActivities.length > 0 && (
                      <div className="bg-[#FAF7F2] dark:bg-[#101715] px-6 py-1.5 space-y-1 border-t border-[#E8DFD2]/50 dark:border-[#1C3D34]/50">
                        {phaseActivities.slice(0, 8).map((act) => {
                          const actSt = BIM_STATUS_COLORS[act.status];
                          const actBar = computeBarRange(act.startDate, act.endDate);
                          return (
                            <div
                              key={act.id}
                              onClick={() => onSelectFloor(act.floorId)}
                              className="grid grid-cols-12 items-center gap-2 text-[11px] py-1 cursor-pointer hover:bg-white/60 dark:hover:bg-[#182320] rounded px-2"
                            >
                              <div className="col-span-5 sm:col-span-4 truncate text-[#718078] dark:text-[#9BB1A7]">
                                <span className="font-mono text-[10px] mr-1.5">{act.code}</span>
                                {act.title}
                              </div>
                              <div className="col-span-4 sm:col-span-5 relative h-3 bg-[#E5DEC9] dark:bg-[#133A2F] rounded">
                                <div
                                  style={{
                                    left: `${actBar.leftPct}%`,
                                    width: `${actBar.widthPct}%`,
                                    backgroundColor: actSt.hex,
                                  }}
                                  className="absolute top-0 bottom-0 rounded"
                                />
                              </div>
                              <div className="col-span-3 flex items-center justify-end gap-2 font-mono text-[10px]">
                                <span className={actSt.textClass}>{act.progressPct}%</span>
                                <span className="text-[#718078] dark:text-[#9BB1A7] truncate max-w-[90px]">
                                  {act.startDate}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : activeTab === 'history' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF7F2] dark:bg-[#101715] text-[10px] uppercase text-[#718078] dark:text-[#9BB1A7]">
                  <tr>
                    <th className="px-4 py-2">Timestamp</th>
                    <th className="px-4 py-2">Target Element / Floor</th>
                    <th className="px-4 py-2">Progress Delta</th>
                    <th className="px-4 py-2">State</th>
                    <th className="px-4 py-2">Updated By</th>
                    <th className="px-4 py-2">Supporting Evidence</th>
                    <th className="px-4 py-2">PM Approval</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8DFD2]/60 dark:divide-[#1C3D34]">
                  {progressHistory.map((rec) => {
                    const st = BIM_STATUS_COLORS[rec.updatedStatus];
                    return (
                      <tr key={rec.id} className="hover:bg-[#FAF7F2] dark:hover:bg-[#182320]">
                        <td className="px-4 py-2 font-mono text-[11px] text-[#718078] dark:text-[#9BB1A7] whitespace-nowrap">
                          {rec.timestamp}
                        </td>
                        <td className="px-4 py-2 font-medium text-[#26352F] dark:text-[#F0ECE3]">
                          {rec.targetLabel}
                        </td>
                        <td className="px-4 py-2 font-mono tabular-nums">
                          {rec.previousProgress}% → <span className="font-bold">{rec.updatedProgress}%</span>
                        </td>
                        <td className="px-4 py-2">
                          <span className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold ${st.bgClass} ${st.textClass} ${st.borderClass}`}>
                            {st.label}
                          </span>
                        </td>
                        <td className="px-4 py-2 text-[#26352F] dark:text-[#F0ECE3]">{rec.updatedBy}</td>
                        <td className="px-4 py-2 text-[#718078] dark:text-[#9BB1A7] max-w-[240px] truncate">
                          {rec.supportingEvidence}
                        </td>
                        <td className="px-4 py-2">
                          {rec.approvalStatus === 'Pending Review' ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                onClick={() => onApproveRecord(rec.id, 'Approved by PM')}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#22C55E]/15 text-[#15803D] dark:text-[#4ADE80] border border-[#22C55E]/40 text-[10px] font-semibold hover:bg-[#22C55E]/25"
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                Approve
                              </button>
                              <button
                                onClick={() => onApproveRecord(rec.id, 'Rejected')}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#EF4444]/15 text-[#B91C1C] dark:text-[#DC5555] border border-[#EF4444]/40 text-[10px] font-semibold hover:bg-[#EF4444]/25"
                              >
                                <XCircle className="w-3 h-3" />
                                Reject
                              </button>
                            </div>
                          ) : (
                            <span
                              className={`text-[10px] font-semibold ${
                                rec.approvalStatus === 'Approved by PM'
                                  ? 'text-[#15803D] dark:text-[#4ADE80]'
                                  : 'text-[#B91C1C] dark:text-[#DC5555]'
                              }`}
                            >
                              {rec.approvalStatus}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                  Historical 3D BIM progress snapshots comparing actual physical execution vs baseline schedule over time.
                </div>
                {onCaptureSnapshot && (
                  <button
                    onClick={onCaptureSnapshot}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#062B23] hover:bg-[#0B382D] text-white text-xs font-semibold"
                  >
                    <Camera className="w-3.5 h-3.5 text-[#E8C58C]" />
                    <span>Capture Snapshot Now</span>
                  </button>
                )}
              </div>

              {snapshots.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#718078] dark:text-[#9BB1A7] border border-dashed border-[#E8DFD2] dark:border-[#1C3D34] rounded-lg">
                  No snapshots recorded yet for this project. Click Capture Snapshot Now to freeze current 3D state.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
                  {snapshots.map((snap) => {
                    const variance = snap.overallPct - snap.plannedPct;
                    return (
                      <div
                        key={snap.id}
                        className="p-3 rounded-lg bg-[#FAF7F2] dark:bg-[#182320] border border-[#E8DFD2] dark:border-[#1C3D34] space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#26352F] dark:text-[#F0ECE3] truncate">
                            {snap.snapshotLabel}
                          </span>
                          <span className="font-mono text-[10px] text-[#718078] dark:text-[#9BB1A7]">
                            {snap.recordedAt}
                          </span>
                        </div>
                        <div className="flex items-center justify-between font-mono tabular-nums text-[11px]">
                          <span>Actual: <strong className="text-[#27865A]">{snap.overallPct}%</strong></span>
                          <span>Plan: <strong>{snap.plannedPct}%</strong></span>
                          <span className={variance >= 0 ? 'text-[#27865A]' : 'text-[#D69A28]'}>
                            {variance >= 0 ? `+${variance.toFixed(1)}%` : `${variance.toFixed(1)}%`}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-[#E8DFD2] dark:bg-[#0B221D] overflow-hidden">
                          <div
                            style={{ width: `${Math.min(100, snap.overallPct)}%` }}
                            className="h-full bg-[#062B23] dark:bg-[#E8C58C] rounded-full"
                          />
                        </div>
                        <div className="text-[10px] text-[#718078] dark:text-[#9BB1A7] truncate">
                          By {snap.recordedBy} {snap.notes ? `· ${snap.notes}` : ''}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
