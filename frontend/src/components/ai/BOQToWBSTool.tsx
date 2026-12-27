import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  FileSpreadsheet,
  GitBranch,
  Loader2,
  Plus,
  Sparkles,
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { apiFetch } from '../../services/api';
import { exportToExcel, formatINR } from '../../utils/formatters';
import { GeneratedBOQRow } from './DrawingToBOQTool';

interface GeneratedWBSPhase {
  wbsCode: string;
  name: string;
  startMonth: number;
  durationMonths: number;
  weightPct: number;
  isCritical: boolean;
  owner: string;
  linkedBoqCodes: string[];
  rationale: string;
}

interface BOQToWBSToolProps {
  generatedBOQ: GeneratedBOQRow[];
  onGoToDrawingBOQ: () => void;
}

export const BOQToWBSTool: React.FC<BOQToWBSToolProps> = ({
  generatedBOQ,
  onGoToDrawingBOQ,
}) => {
  const { activeProject, boqItems, addWBSPhase, replaceProjectWBSPhases } = useERP();

  const projectBOQ = useMemo(
    () => boqItems.filter((b) => b.projectId === activeProject.id),
    [boqItems, activeProject.id]
  );

  const [sourceMode, setSourceMode] = useState<'generated' | 'project'>(
    generatedBOQ.length > 0 ? 'generated' : 'project'
  );
  const [durationMonths, setDurationMonths] = useState<number>(activeProject.durationMonths || 18);
  const [strategy, setStrategy] = useState<string>('Mivan Aluminium Formwork Fast-Track');
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [scheduleSummary, setScheduleSummary] = useState<string>('');
  const [criticalPathNote, setCriticalPathNote] = useState<string>('');
  const [generatedPhases, setGeneratedPhases] = useState<GeneratedWBSPhase[]>([]);

  const effectiveSource: 'generated' | 'project' =
    sourceMode === 'generated' && generatedBOQ.length > 0 ? 'generated' : 'project';

  const activeSourceItems = useMemo(() => {
    if (effectiveSource === 'generated') {
      return generatedBOQ;
    }
    return projectBOQ.map((b) => ({
      boqCode: b.boqCode,
      isCode: b.isCode,
      description: b.description,
      category: b.category,
      discipline: b.discipline || b.category,
      unit: b.unit,
      boqQty: b.boqQty,
      rate: b.rate,
    }));
  }, [effectiveSource, generatedBOQ, projectBOQ]);

  const activeSourceTotal = useMemo(
    () => activeSourceItems.reduce((s, b) => s + b.boqQty * b.rate, 0),
    [activeSourceItems]
  );

  const handleGenerateWBS = async () => {
    if (activeSourceItems.length === 0 || loading) return;
    setLoading(true);
    setError(null);
    setNotice(null);

    try {
      const resp = await apiFetch('/api/ai/boq-to-wbs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          boqItems: activeSourceItems,
          durationMonths,
          constructionStrategy: strategy,
          projectContext: `Project: ${activeProject.name} (${activeProject.code}) | Configuration: ${activeProject.configuration} | Location: ${activeProject.location}`,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || `BOQ-to-WBS generation failed (${resp.status})`);
      }
      setScheduleSummary(String(data.scheduleSummary || ''));
      setCriticalPathNote(String(data.criticalPathNote || ''));
      setGeneratedPhases(Array.isArray(data.phases) ? data.phases : []);
      setNotice(`Generated ${Array.isArray(data.phases) ? data.phases.length : 0} sequenced WBS work packages from BOQ.`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to convert BOQ to WBS.');
    } finally {
      setLoading(false);
    }
  };

  const handleApplyReplacePMO = () => {
    if (generatedPhases.length === 0) return;
    replaceProjectWBSPhases(
      activeProject.id,
      generatedPhases.map((ph) => ({
        projectId: activeProject.id,
        wbsCode: ph.wbsCode,
        name: ph.name,
        startMonth: ph.startMonth,
        durationMonths: ph.durationMonths,
        progress: 0,
        weightPct: ph.weightPct,
        isCritical: ph.isCritical,
        predecessorIds: [],
        owner: ph.owner,
        status: 'Planned',
      }))
    );
    setNotice(`Replaced ${activeProject.name} PMO WBS schedule with ${generatedPhases.length} phases.`);
  };

  const handleAppendToPMO = () => {
    if (generatedPhases.length === 0) return;
    generatedPhases.forEach((ph) => {
      addWBSPhase({
        projectId: activeProject.id,
        wbsCode: ph.wbsCode,
        name: ph.name,
        startMonth: ph.startMonth,
        durationMonths: ph.durationMonths,
        progress: 0,
        weightPct: ph.weightPct,
        isCritical: ph.isCritical,
        predecessorIds: [],
        owner: ph.owner,
        status: 'Planned',
      });
    });
    setNotice(`Appended ${generatedPhases.length} WBS phases to ${activeProject.name} PMO schedule.`);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E8DFD2] dark:border-[#1C3D34]">
          <div>
            <h2 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3]">
              BOQ to WBS Construction Schedule Planner
            </h2>
            <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
              Convert your generated Drawing BOQ (or active project Estimation BOQ) into a cost-weighted Primavera-style Work Breakdown Structure.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
            <button
              type="button"
              onClick={() => setSourceMode('generated')}
              disabled={generatedBOQ.length === 0}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap disabled:opacity-45 ${
                effectiveSource === 'generated'
                  ? 'bg-[#062B23] text-white'
                  : 'text-[#718078] dark:text-[#9BB1A7]'
              }`}
            >
              Drawing-Generated BOQ ({generatedBOQ.length})
            </button>
            <button
              type="button"
              onClick={() => setSourceMode('project')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap ${
                effectiveSource === 'project'
                  ? 'bg-[#062B23] text-white'
                  : 'text-[#718078] dark:text-[#9BB1A7]'
              }`}
            >
              Active Project BOQ ({projectBOQ.length})
            </button>
          </div>
        </div>

        {generatedBOQ.length === 0 && (
          <div className="p-3.5 rounded-lg bg-[#D69A28]/10 border border-[#D69A28]/30 text-xs flex flex-wrap items-center justify-between gap-3">
            <span className="text-[#26352F] dark:text-[#F0ECE3]">
              No Drawing BOQ has been generated in this session yet. Using {activeProject.name}&apos;s active Estimation BOQ ({projectBOQ.length} items), or generate a BOQ from a drawing first.
            </span>
            <button
              type="button"
              onClick={onGoToDrawingBOQ}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold"
            >
              <span>Go to Drawing → BOQ</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {notice && (
          <div className="p-3 rounded-lg bg-[#27865A]/10 border border-[#27865A]/30 text-xs text-[#27865A] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-lg bg-[#DC5555]/10 border border-[#DC5555]/30 text-xs text-[#DC5555] flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Controls */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <div className="p-3 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
            <span className="text-[11px] uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7] block">
              Selected BOQ Scope
            </span>
            <span className="font-mono tabular-nums text-sm font-bold text-[#26352F] dark:text-[#F0ECE3] block mt-0.5">
              {activeSourceItems.length} Lines · {formatINR(activeSourceTotal)}
            </span>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
              Target Schedule Duration (Months)
            </label>
            <input
              type="number"
              min={3}
              max={60}
              value={durationMonths}
              onChange={(e) => setDurationMonths(Math.max(3, Number(e.target.value) || 18))}
              className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums text-xs font-bold outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
              Construction Methodology
            </label>
            <select
              value={strategy}
              onChange={(e) => setStrategy(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs outline-none"
            >
              <option value="Mivan Aluminium Formwork Fast-Track">Mivan Aluminium Formwork Fast-Track</option>
              <option value="Standard Conventional RCC Framing">Standard Conventional RCC Framing</option>
              <option value="Composite Steel & Precast Modular">Composite Steel &amp; Precast Modular</option>
            </select>
          </div>

          <button
            type="button"
            disabled={loading || activeSourceItems.length === 0}
            onClick={handleGenerateWBS}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#062B23] hover:bg-[#0B382D] text-white text-xs font-semibold disabled:opacity-50 transition"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4 text-[#E8C58C]" />
            )}
            <span>{loading ? 'Sequencing WBS...' : 'Generate WBS from BOQ'}</span>
          </button>
        </div>
      </div>

      {/* GENERATED WBS SCHEDULE & GANTT TIMELINE */}
      {generatedPhases.length > 0 && (
        <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E8DFD2] dark:border-[#1C3D34]">
            <div>
              <h3 className="font-display text-sm font-bold text-[#26352F] dark:text-[#F0ECE3] flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-[#27865A]" />
                <span>Generated WBS Schedule ({generatedPhases.length} Activities · {durationMonths} Months)</span>
              </h3>
              {scheduleSummary && (
                <p className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-1">{scheduleSummary}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleAppendToPMO}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Append to PMO</span>
              </button>
              <button
                type="button"
                onClick={handleApplyReplacePMO}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#062B23] hover:bg-[#0B382D] text-white text-xs font-semibold"
              >
                <CalendarClock className="w-3.5 h-3.5 text-[#E8C58C]" />
                <span>Apply as Project PMO Schedule</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  exportToExcel(
                    `${activeProject.code}_BOQ_to_WBS.xlsx`,
                    ['WBS Code', 'Activity Name', 'Start Month', 'Duration (Mo)', 'Weight %', 'Critical Path', 'Owner', 'Linked BOQ'],
                    generatedPhases.map((p) => [
                      p.wbsCode,
                      p.name,
                      `M${p.startMonth}`,
                      p.durationMonths,
                      p.weightPct,
                      p.isCritical ? 'YES' : 'NO',
                      p.owner,
                      p.linkedBoqCodes.join('; '),
                    ]),
                    'BOQ_to_WBS'
                  )
                }
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-[#27865A]" />
                <span>Export Excel</span>
              </button>
            </div>
          </div>

          {criticalPathNote && (
            <div className="p-3 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs text-[#718078] dark:text-[#9BB1A7]">
              <strong className="text-[#26352F] dark:text-[#F0ECE3]">Critical Path Note:</strong> {criticalPathNote}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F5EF]/80 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">
                  <th className="p-2.5">WBS</th>
                  <th className="p-2.5">Work Package</th>
                  <th className="p-2.5">Start</th>
                  <th className="p-2.5">Dur (Mo)</th>
                  <th className="p-2.5 text-right">Weight %</th>
                  <th className="p-2.5 min-w-[200px]">Timeline (M1 – M{durationMonths})</th>
                  <th className="p-2.5">Linked BOQ Codes</th>
                  <th className="p-2.5">Owner</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                {generatedPhases.map((ph, idx) => {
                  const leftPct = Math.max(0, ((ph.startMonth - 1) / durationMonths) * 100);
                  const widthPct = Math.min(100 - leftPct, (ph.durationMonths / durationMonths) * 100);
                  return (
                    <tr key={`${ph.wbsCode}-${idx}`} className="hover:bg-[#F8F5EF]/40 dark:hover:bg-[#133A2F]/60">
                      <td className="p-2.5 font-mono font-bold">{ph.wbsCode}</td>
                      <td className="p-2.5">
                        <div className="font-semibold text-[#26352F] dark:text-[#F0ECE3]">{ph.name}</div>
                        <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">{ph.rationale}</div>
                      </td>
                      <td className="p-2.5 font-mono tabular-nums">M{ph.startMonth}</td>
                      <td className="p-2.5 font-mono tabular-nums">{ph.durationMonths}m</td>
                      <td className="p-2.5 text-right font-mono tabular-nums font-bold">{ph.weightPct}%</td>
                      <td className="p-2.5">
                        <div className="relative h-4 rounded bg-[#F8F5EF] dark:bg-[#133A2F] overflow-hidden">
                          <div
                            className={`absolute top-0.5 bottom-0.5 rounded ${
                              ph.isCritical ? 'bg-[#D69A28]' : 'bg-[#27865A]'
                            }`}
                            style={{ left: `${leftPct}%`, width: `${Math.max(4, widthPct)}%` }}
                            title={`${ph.name} (M${ph.startMonth}–M${ph.startMonth + ph.durationMonths - 1})`}
                          />
                        </div>
                      </td>
                      <td className="p-2.5 font-mono text-[11px] text-[#B99A65] dark:text-[#D5BC9B]">
                        {ph.linkedBoqCodes.join(', ')}
                      </td>
                      <td className="p-2.5 text-[#718078] dark:text-[#9BB1A7]">{ph.owner}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
