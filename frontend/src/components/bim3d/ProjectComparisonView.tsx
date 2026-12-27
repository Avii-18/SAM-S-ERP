import React, { useEffect, useRef } from 'react';
import {
  Chart as ChartJS,
  BarController,
  BarElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
} from 'chart.js';
import { ArrowUpRight, AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import { Project } from '../../types/erp';
import { ProjectBIMBundle } from '../../types/bim3d';
import {
  BIM_STATUS_COLORS,
  computeBudgetUtilizationPct,
  computeScheduleProgressPct,
  computeWeightedPhysicalProgress,
  deriveProjectHealth,
  getActiveConstructionPhase,
} from '../../utils/bimAnalytics';
import { formatCrores } from '../../utils/formatters';

ChartJS.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip, Legend);

interface ProjectComparisonViewProps {
  projects: Project[];
  bimRegistry: Record<string, ProjectBIMBundle>;
  onOpenProject3D: (projectId: string) => void;
}

export const ProjectComparisonView: React.FC<ProjectComparisonViewProps> = ({
  projects,
  bimRegistry,
  onOpenProject3D,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const rows = projects.map((project) => {
    const bundle = bimRegistry[project.id];
    const weightedPct = bundle ? computeWeightedPhysicalProgress(bundle.elements) : project.progress;
    const schedulePct = computeScheduleProgressPct(project);
    const budgetPct = computeBudgetUtilizationPct(project);
    const activePhase = bundle ? getActiveConstructionPhase(bundle.phases) : null;
    const health = bundle ? deriveProjectHealth(bundle) : 'In Progress';
    const delayedCount = bundle
      ? bundle.activities.filter((a) => a.status === 'Delayed' || a.status === 'Critical').length
      : 0;
    const completedActs = bundle
      ? bundle.activities.filter((a) => a.progressPct >= 100).length
      : 0;
    const totalActs = bundle ? bundle.activities.length : 0;

    return {
      project,
      bundle,
      weightedPct,
      schedulePct,
      budgetPct,
      activePhase,
      health,
      delayedCount,
      completedActs,
      totalActs,
    };
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const chart = new ChartJS(canvas, {
      type: 'bar',
      data: {
        labels: rows.map((r) => r.project.code),
        datasets: [
          {
            label: 'Weighted Physical %',
            data: rows.map((r) => r.weightedPct),
            backgroundColor: '#22C55E',
            borderRadius: 4,
          },
          {
            label: 'Schedule Elapsed %',
            data: rows.map((r) => r.schedulePct),
            backgroundColor: '#3B82F6',
            borderRadius: 4,
          },
          {
            label: 'Budget Utilized %',
            data: rows.map((r) => r.budgetPct),
            backgroundColor: '#D97706',
            borderRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'top',
            labels: {
              boxWidth: 12,
              font: { size: 11, family: 'Plus Jakarta Sans, sans-serif' },
            },
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            max: 120,
            ticks: {
              callback: (v) => `${v}%`,
              font: { size: 10 },
            },
          },
          x: {
            ticks: { font: { size: 10 } },
          },
        },
      },
    });
    return () => {
      chart.destroy();
    };
  }, [rows]);

  return (
    <div className="space-y-5">
      {/* Portfolio Comparison Chart */}
      <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base font-bold text-[#26352F] dark:text-[#F0ECE3]">
              Multi-Project Physical vs Schedule vs Budget Comparison ({rows.length} Projects)
            </h3>
            <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
              Physical progress is derived strictly from weighted element quantities, independent of elapsed time and cost spend.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-[#718078] dark:text-[#9BB1A7]">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#22C55E]" />
              {rows.filter((r) => r.health === 'In Progress' || r.health === 'Completed').length} On Track
            </span>
            <span className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#F97316]" />
              {rows.filter((r) => r.health === 'Delayed').length} Delayed
            </span>
            <span className="flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-[#EF4444]" />
              {rows.filter((r) => r.health === 'Critical').length} Critical
            </span>
          </div>
        </div>
        <div className="h-[260px] w-full">
          <canvas ref={canvasRef} />
        </div>
      </div>

      {/* Detailed Side-by-Side Comparison Matrix */}
      <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8F5EF] dark:bg-[#133A2F] text-[#718078] dark:text-[#9BB1A7] uppercase tracking-wider text-[10px]">
              <tr>
                <th className="px-4 py-3">Project</th>
                <th className="px-4 py-3">Type & Floors</th>
                <th className="px-4 py-3">Weighted Physical %</th>
                <th className="px-4 py-3">Schedule %</th>
                <th className="px-4 py-3">Budget Utilized</th>
                <th className="px-4 py-3">Active Phase</th>
                <th className="px-4 py-3">Activities</th>
                <th className="px-4 py-3">Delayed / Critical</th>
                <th className="px-4 py-3">Target Completion</th>
                <th className="px-4 py-3">Health</th>
                <th className="px-4 py-3 text-right">3D Workspace</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
              {rows.map((r) => {
                const st = BIM_STATUS_COLORS[r.health];
                return (
                  <tr
                    key={r.project.id}
                    className="hover:bg-[#FAF7F2] dark:hover:bg-[#182320] transition-colors"
                  >
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#26352F] dark:text-[#F0ECE3]">
                        {r.project.name}
                      </div>
                      <div className="font-mono text-[10px] text-[#B99A65] dark:text-[#E8C58C]">
                        {r.project.code} · {r.project.city}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[#26352F] dark:text-[#F0ECE3]">
                      <div>{r.bundle?.config.buildingType || r.project.type}</div>
                      <div className="text-[10px] text-[#718078] dark:text-[#9BB1A7]">
                        {r.bundle?.config.basements ?? 0}B + {r.bundle?.config.totalFloors ?? 1} Floors
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-[#26352F] dark:text-[#F0ECE3] tabular-nums">
                      {r.weightedPct}%
                    </td>
                    <td className="px-4 py-3 font-mono text-[#718078] dark:text-[#9BB1A7] tabular-nums">
                      {r.schedulePct}% (M{r.project.currentMonth}/{r.project.durationMonths})
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums">
                      <div className="text-[#26352F] dark:text-[#F0ECE3]">{r.budgetPct}%</div>
                      <div className="text-[10px] text-[#718078] dark:text-[#9BB1A7]">
                        {formatCrores(r.project.actualCost)} / {formatCrores(r.project.baselineBudget)}
                      </div>
                    </td>
                    <td className="px-4 py-3 max-w-[180px] truncate text-[#26352F] dark:text-[#F0ECE3]">
                      {r.activePhase
                        ? `P${r.activePhase.phaseNumber}: ${r.activePhase.name}`
                        : 'Execution'}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-[#26352F] dark:text-[#F0ECE3]">
                      {r.completedActs}/{r.totalActs} Done
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums">
                      <span
                        className={
                          r.delayedCount > 0
                            ? 'text-[#F97316] font-semibold'
                            : 'text-[#718078] dark:text-[#9BB1A7]'
                        }
                      >
                        {r.delayedCount} flagged
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-[#26352F] dark:text-[#F0ECE3]">
                      {r.project.targetDate}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded border text-[10px] font-semibold ${st.bgClass} ${st.textClass} ${st.borderClass}`}
                      >
                        {st.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => onOpenProject3D(r.project.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#062B23] hover:bg-[#0B382D] text-white text-[11px] font-medium transition-colors"
                      >
                        <span>Open 3D</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
