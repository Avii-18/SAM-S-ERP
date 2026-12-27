import React, { useState } from 'react';
import { Sparkles, ShieldAlert, Send, FileCheck, BarChart2, Loader2, AlertCircle } from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { AITabId } from '../../types/erp';
import { formatCrores } from '../../utils/formatters';
import { apiFetch } from '../../services/api';
import { DrawingToBOQTool, GeneratedBOQRow } from './DrawingToBOQTool';
import { BOQToWBSTool } from './BOQToWBSTool';
import { ScannerTool } from './ScannerTool';
import { ImageConverterTool } from './ImageConverterTool';

interface AIAnalysisResult {
  executiveSummary: string;
  severityLevel: string;
  keyFindings: Array<{
    title: string;
    impact: string;
    recommendation: string;
  }>;
  statutoryChecklist: string[];
}

export const AIToolsWorkspace: React.FC = () => {
  const {
    activeProject,
    wbsPhases,
    raBills,
    crmCollections,
    ncrs,
    activeAiTab,
    setActiveAiTab,
  } = useERP();

  const [generatedBOQ, setGeneratedBOQ] = useState<GeneratedBOQRow[]>([]);

  const [loadingAnalysis, setLoadingAnalysis] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<AIAnalysisResult | null>(null);
  const [clauseInput, setClauseInput] = useState(
    'GCC Clause 8.4(c) & Escalation Cl. 10CC: Extension of Time for Mumbai Monsoon rainfall >65mm/day and Fe 550D steel escalation beyond 5% WPI variance.'
  );

  const [chatMessages, setChatMessages] = useState<Array<{ role: 'user' | 'model'; text: string }>>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const projPhases = wbsPhases.filter((p) => p.projectId === activeProject.id);
  const projRAs = raBills.filter((r) => r.projectId === activeProject.id);
  const projCollections = crmCollections.filter((c) => c.projectId === activeProject.id);
  const openNCRs = ncrs.filter((n) => n.projectId === activeProject.id && n.status === 'Open').length;

  const projectSummary = `Project: ${activeProject.name} (${activeProject.code})
Location: ${activeProject.location}
Consultant: ${activeProject.consultant}
Contract Type: ${activeProject.contractType}
Baseline Budget: ${formatCrores(activeProject.baselineBudget)} | Certified RA: ${formatCrores(activeProject.certifiedWork)} | Actual Cost: ${formatCrores(activeProject.actualCost)} | Retention: ${formatCrores(activeProject.retentionAmount)}
Physical Progress: ${activeProject.progress}% (Month ${activeProject.currentMonth} of ${activeProject.durationMonths})
Workforce: ${activeProject.workforceCount} operatives | Cranes: ${activeProject.cranesCount} | Open NCRs: ${openNCRs}
Active Focus: ${activeProject.activeSiteFocus}
RA Bills: ${projRAs.length} | Pending CRM Escrow Collections: ${projCollections.filter((c) => c.status !== 'Cleared to RERA Escrow').length}`;

  const runGeminiAnalysis = async (mode: 'risk' | 'contract' | 'forecast') => {
    setLoadingAnalysis(true);
    setAnalysisError(null);
    try {
      const resp = await apiFetch('/api/ai/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          mode,
          projectSummary,
          clauseOrInput: mode === 'contract' ? clauseInput : undefined,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || `Request failed (${resp.status})`);
      }
      setAnalysisResult(data as AIAnalysisResult);
    } catch (err: unknown) {
      setAnalysisError(
        err instanceof Error ? err.message : 'Unable to reach AI backend service.'
      );
    } finally {
      setLoadingAnalysis(false);
    }
  };

  const sendChatMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || chatLoading) return;
    const msg = chatInput.trim();
    setChatInput('');
    setChatError(null);
    const updatedHistory = [...chatMessages, { role: 'user' as const, text: msg }];
    setChatMessages(updatedHistory);
    setChatLoading(true);

    try {
      const resp = await apiFetch('/api/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: msg,
          projectContext: projectSummary,
          history: chatMessages,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || `Chat failed (${resp.status})`);
      }
      setChatMessages([...updatedHistory, { role: 'model', text: data.reply }]);
    } catch (err: unknown) {
      setChatError(err instanceof Error ? err.message : 'Unable to reach AI assistant.');
    } finally {
      setChatLoading(false);
    }
  };

  // Deterministic Analytics Calculations
  const plannedPct = Math.round((activeProject.currentMonth / activeProject.durationMonths) * 100);
  const spi = Number((activeProject.progress / Math.max(1, plannedPct)).toFixed(2));
  const cpi = Number(
    (((activeProject.progress / 100) * activeProject.baselineBudget) / Math.max(1, activeProject.actualCost)).toFixed(2)
  );
  const eac = Math.round(activeProject.baselineBudget / Math.max(0.5, cpi));
  const atRiskPhases = projPhases.filter((p) => p.status === 'At Risk' || p.isCritical);

  const tabItems: Array<{ id: AITabId; label: string }> = [
    { id: 'analytics', label: 'Smart Analytics' },
    { id: 'risk', label: 'Risk Analyzer' },
    { id: 'assistant', label: 'AI ERP Advisor' },
    { id: 'contract', label: 'Contract Risk Audit' },
    { id: 'drawing-boq', label: 'Drawing & BOQ' },
    {
      id: 'boq-wbs',
      label: generatedBOQ.length > 0 ? `BOQ → WBS (${generatedBOQ.length})` : 'BOQ → WBS',
    },
    { id: 'scanner', label: 'Scanner' },
    { id: 'image-converter', label: 'Image Converter' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-[#26352F] dark:text-[#F0ECE3]">
            AI Engineering Suite &amp; Construction Intelligence — {activeProject.name}
          </h1>
          <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
            CAD Drawing &amp; IS 1200 BOQ · BOQ to WBS Planner · Document OCR Scanner · Batch Image Converter · EVM &amp; Contract Audit
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] w-fit">
          {tabItems.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveAiTab(t.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                activeAiTab === t.id
                  ? 'bg-[#062B23] text-white'
                  : 'text-[#718078] dark:text-[#9BB1A7] hover:text-[#26352F] dark:hover:text-[#F0ECE3]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {activeAiTab === 'analytics' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5">
              <div className="flex items-center justify-between text-xs text-[#718078] dark:text-[#9BB1A7]">
                <span>Estimate at Completion (EAC)</span>
                <BarChart2 className="w-4 h-4 text-[#27865A]" />
              </div>
              <div className="font-mono text-2xl font-bold mt-2 tabular-nums text-[#26352F] dark:text-[#F0ECE3]">
                {formatCrores(eac)}
              </div>
              <div className="text-xs text-[#27865A] mt-1">
                vs Baseline {formatCrores(activeProject.baselineBudget)} (CPI {cpi})
              </div>
            </div>

            <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5">
              <div className="text-xs text-[#718078] dark:text-[#9BB1A7]">Schedule Trajectory (SPI)</div>
              <div className="font-mono text-2xl font-bold mt-2 tabular-nums text-[#26352F] dark:text-[#F0ECE3]">
                {spi}
              </div>
              <div className="text-xs text-[#B99A65] dark:text-[#E8C58C] mt-1">
                {activeProject.progress}% Actual vs {plannedPct}% Linear Plan
              </div>
            </div>

            <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5">
              <div className="text-xs text-[#718078] dark:text-[#9BB1A7]">Critical Path Exposure</div>
              <div className="font-mono text-2xl font-bold text-[#D69A28] mt-2 tabular-nums">
                {atRiskPhases.length} Phases
              </div>
              <div className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-1">
                {openNCRs} Open Site QA NCRs
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-sm font-bold text-[#26352F] dark:text-[#F0ECE3]">
                Run Gemini Cashflow &amp; Cost-to-Complete Forecast
              </h3>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                Synthesizes active RA certification lag, retention release gates, and CRM MahaRERA escrow velocity.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveAiTab('risk');
                runGeminiAnalysis('forecast');
              }}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold hover:bg-[#0B382D] whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4 text-[#E8C58C]" />
              <span>Generate AI Forecast</span>
            </button>
          </div>
        </div>
      )}

      {(activeAiTab === 'risk' || activeAiTab === 'contract') && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {activeAiTab === 'risk' ? (
                  <ShieldAlert className="w-5 h-5 text-[#D69A28]" />
                ) : (
                  <FileCheck className="w-5 h-5 text-[#27865A]" />
                )}
                <div>
                  <h3 className="font-display text-sm font-bold text-[#26352F] dark:text-[#F0ECE3]">
                    {activeAiTab === 'risk'
                      ? 'Project Schedule, Monsoon & Supply-Chain Risk Audit'
                      : 'Standard GCC & MahaRERA Clause Audit'}
                  </h3>
                  <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                    Server-side Gemini evaluation grounded in {activeProject.name}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={loadingAnalysis}
                onClick={() => runGeminiAnalysis(activeAiTab === 'risk' ? 'risk' : 'contract')}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold disabled:opacity-60 whitespace-nowrap"
              >
                {loadingAnalysis ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4 text-[#E8C58C]" />
                )}
                <span>{loadingAnalysis ? 'Auditing...' : 'Run Gemini Audit'}</span>
              </button>
            </div>

            {activeAiTab === 'contract' && (
              <div>
                <label className="block text-xs font-medium mb-1 text-[#26352F] dark:text-[#F0ECE3]">
                  Contract Clause / Commercial Scenario to Audit
                </label>
                <textarea
                  rows={3}
                  value={clauseInput}
                  onChange={(e) => setClauseInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm text-[#26352F] dark:text-[#F0ECE3]"
                />
              </div>
            )}

            {analysisError && (
              <div className="p-3 rounded-lg bg-[#DC5555]/12 border border-[#DC5555]/40 text-xs text-[#DC5555] flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{analysisError}</span>
              </div>
            )}

            {analysisResult && (
              <div className="space-y-4 pt-2 border-t border-[#E8DFD2] dark:border-[#1C3D34]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#B99A65] dark:text-[#E8C58C]">
                    Executive Audit Brief
                  </span>
                  <span className="font-mono text-xs font-bold text-[#D69A28]">
                    Severity: {analysisResult.severityLevel}
                  </span>
                </div>
                <p className="text-sm leading-relaxed text-[#26352F] dark:text-[#F0ECE3]">
                  {analysisResult.executiveSummary}
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {analysisResult.keyFindings.map((f, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-lg bg-[#F8F5EF]/70 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                    >
                      <div className="font-semibold text-sm text-[#26352F] dark:text-[#F0ECE3]">
                        {f.title}
                      </div>
                      <div className="text-xs text-[#DC5555] mt-1">Exposure: {f.impact}</div>
                      <div className="text-xs text-[#27865A] mt-1">Action: {f.recommendation}</div>
                    </div>
                  ))}
                </div>

                {analysisResult.statutoryChecklist.length > 0 && (
                  <div>
                    <div className="text-xs font-semibold text-[#B99A65] dark:text-[#E8C58C] mb-1.5">
                      Statutory &amp; Compliance Checklist
                    </div>
                    <ul className="list-disc pl-5 text-xs space-y-1 text-[#718078] dark:text-[#9BB1A7]">
                      {analysisResult.statutoryChecklist.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {activeAiTab === 'assistant' && (
        <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl flex flex-col h-[500px]">
          <div className="px-5 py-3.5 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold text-[#26352F] dark:text-[#F0ECE3]">
                SAM&apos;S Executive ERP Advisor
              </h3>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                Context locked to {activeProject.name} ({activeProject.code})
              </p>
            </div>
            <div className="flex gap-2">
              {[
                'Summarize RA cashflow & retention status',
                'Check monsoon & Mivan cycle risks',
              ].map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => setChatInput(prompt)}
                  className="hidden sm:inline-block px-2.5 py-1 rounded-md bg-[#F8F5EF] dark:bg-[#133A2F] text-[11px] text-[#26352F] dark:text-[#F0ECE3] hover:border-[#B99A65] border border-[#E8DFD2] dark:border-[#1C3D34] whitespace-nowrap"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {chatMessages.length === 0 && (
              <div className="text-center py-14 text-xs text-[#718078] dark:text-[#9BB1A7]">
                Ask any question about {activeProject.name}, IS codes, MahaRERA escrow, GST 18%/5%, or schedule recovery.
              </div>
            )}
            {chatMessages.map((m, i) => (
              <div
                key={i}
                className={`max-w-[82%] rounded-xl px-4 py-2.5 text-sm whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'ml-auto bg-[#062B23] text-white'
                    : 'mr-auto bg-[#F8F5EF] dark:bg-[#133A2F] text-[#26352F] dark:text-[#F0ECE3]'
                }`}
              >
                {m.text}
              </div>
            ))}
            {chatLoading && (
              <div className="flex items-center gap-2 text-xs text-[#B99A65] dark:text-[#E8C58C]">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Analyzing project records...</span>
              </div>
            )}
            {chatError && (
              <div className="p-3 rounded-lg bg-[#DC5555]/12 border border-[#DC5555]/40 text-xs text-[#DC5555]">
                {chatError}
              </div>
            )}
          </div>

          <form
            onSubmit={sendChatMessage}
            className="p-3 border-t border-[#E8DFD2] dark:border-[#1C3D34] flex items-center gap-2"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder={`Ask about ${activeProject.shortName} financials, BOQ, or RERA...`}
              className="flex-1 px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm text-[#26352F] dark:text-[#F0ECE3] focus:outline-none"
            />
            <button
              type="submit"
              disabled={chatLoading || !chatInput.trim()}
              className="px-4 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send</span>
            </button>
          </form>
        </div>
      )}

      {activeAiTab === 'drawing-boq' && (
        <DrawingToBOQTool
          generatedBOQ={generatedBOQ}
          setGeneratedBOQ={setGeneratedBOQ}
          onSendToWBS={() => setActiveAiTab('boq-wbs')}
        />
      )}

      {activeAiTab === 'boq-wbs' && (
        <BOQToWBSTool
          generatedBOQ={generatedBOQ}
          onGoToDrawingBOQ={() => setActiveAiTab('drawing-boq')}
        />
      )}

      {activeAiTab === 'scanner' && <ScannerTool />}

      {activeAiTab === 'image-converter' && <ImageConverterTool />}
    </div>
  );
};
