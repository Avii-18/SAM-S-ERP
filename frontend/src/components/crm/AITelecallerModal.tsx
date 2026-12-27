import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  CalendarCheck,
  CheckCircle2,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Play,
  Send,
  ShieldAlert,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { crmApi } from '../../services/crmApi';
import type { CrmLiveLead, CrmLiveWorkspaceData } from '../../types/erp';

type LangCode = 'HI' | 'MR' | 'EN';

interface TranscriptItem {
  id: string;
  speaker: 'agent' | 'buyer';
  text: string;
  translation?: string;
  timestamp: string;
}

interface AITelecallerModalProps {
  open: boolean;
  onClose: () => void;
  leads: CrmLiveLead[];
  initialLeadId?: string;
  onWorkspaceUpdated: (data: CrmLiveWorkspaceData) => void;
}

const CALL_OBJECTIVES = [
  'New Enquiry Qualification',
  'Site Visit & Show Flat Scheduling',
  'Cost Sheet & Stamp Duty Walkthrough',
  'Home Loan & Bank NOC Follow-up',
  'Overdue Escrow Demand Reminder',
];

const LANG_OPTIONS: Array<{ code: LangCode; label: string; sub: string; speechLang: string }> = [
  { code: 'HI', label: 'HI · हिन्दी', sub: 'Hindi', speechLang: 'hi-IN' },
  { code: 'MR', label: 'MR · मराठी', sub: 'Marathi', speechLang: 'mr-IN' },
  { code: 'EN', label: 'EN · English', sub: 'Indian English', speechLang: 'en-IN' },
];

export const AITelecallerModal: React.FC<AITelecallerModalProps> = ({
  open,
  onClose,
  leads,
  initialLeadId,
  onWorkspaceUpdated,
}) => {
  const [selectedLeadId, setSelectedLeadId] = useState<string>(initialLeadId || leads[0]?.id || '');
  const [customProspect, setCustomProspect] = useState<string>('');
  const [language, setLanguage] = useState<LangCode>('HI');
  const [objective, setObjective] = useState<string>(CALL_OBJECTIVES[0]);
  const [autoVoice, setAutoVoice] = useState<boolean>(true);
  const [callActive, setCallActive] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [listening, setListening] = useState<boolean>(false);
  const [buyerInput, setBuyerInput] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [statusNotice, setStatusNotice] = useState<string>('');
  const [syncingAction, setSyncingAction] = useState<boolean>(false);

  const [transcript, setTranscript] = useState<TranscriptItem[]>([]);
  const [quickReplies, setQuickReplies] = useState<string[]>([]);
  const [disposition, setDisposition] = useState<{
    detectedIntent: string;
    suggestedStage: string;
    qualificationScore: number;
    recommendedUnit: string;
    suggestedChannel: string;
    suggestedNextAction: string;
    suggestedFollowupNotes: string;
  } | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recognitionRef = useRef<any>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      setSelectedLeadId((prev) => initialLeadId || prev || leads[0]?.id || '');
      setErrorMsg('');
      setStatusNotice('');
    } else {
      stopAudioAndMic();
    }
    return () => {
      stopAudioAndMic();
    };
  }, [open, initialLeadId]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [transcript, loading]);

  const selectedLead = useMemo(
    () => leads.find((l) => l.id === selectedLeadId) || null,
    [leads, selectedLeadId]
  );

  const isDndBlocked = Boolean(
    selectedLead && String(selectedLead.dnd || '').toUpperCase().includes('NCPR')
  );

  const stopAudioAndMic = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setSpeakingId(null);
    setListening(false);
  };

  const speakTurn = async (itemId: string, text: string, lang: LangCode) => {
    stopAudioAndMic();
    setSpeakingId(itemId);

    const ttsRes = await crmApi.telecallerTts(text, lang);
    if (ttsRes.ok && ttsRes.audioBase64) {
      try {
        const audio = new Audio(`data:${ttsRes.mimeType || 'audio/wav'};base64,${ttsRes.audioBase64}`);
        audioRef.current = audio;
        audio.onended = () => setSpeakingId(null);
        audio.onerror = () => setSpeakingId(null);
        await audio.play();
        return;
      } catch {
        // fallback to browser speech synthesis if autoplay blocked
      }
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const utter = new SpeechSynthesisUtterance(text);
      const speechLang = LANG_OPTIONS.find((l) => l.code === lang)?.speechLang || 'en-IN';
      utter.lang = speechLang;
      utter.onend = () => setSpeakingId(null);
      utter.onerror = () => setSpeakingId(null);
      window.speechSynthesis.speak(utter);
    } else {
      setSpeakingId(null);
    }
  };

  const requestAgentTurn = async (
    buyerText?: string,
    currentHistory: TranscriptItem[] = transcript
  ) => {
    if (isDndBlocked) {
      setErrorMsg('TRAI TCCCPR Guard: Prospect is registered on NCPR / DND. Automated calling is blocked.');
      return;
    }
    setErrorMsg('');
    setStatusNotice('');
    setLoading(true);

    const res = await crmApi.telecallerRespond({
      leadId: selectedLead?.id,
      prospectName: selectedLead?.name || customProspect.trim() || 'Prospective Buyer',
      language,
      objective,
      buyerMessage: buyerText,
      history: currentHistory.map((t) => ({ speaker: t.speaker, text: t.text })),
    });

    setLoading(false);

    if (!res.ok || !res.replyText) {
      setErrorMsg(res.error || 'Unable to reach AI Telecaller service.');
      return;
    }

    const msgId = `agent-${Date.now()}`;
    const agentItem: TranscriptItem = {
      id: msgId,
      speaker: 'agent',
      text: res.replyText,
      translation: res.englishTranslation,
      timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
    };

    setTranscript((prev) => [...prev, agentItem]);
    setQuickReplies(Array.isArray(res.quickBuyerReplies) ? res.quickBuyerReplies.slice(0, 3) : []);
    setDisposition({
      detectedIntent: res.detectedIntent || 'Enquiry Active',
      suggestedStage: res.suggestedStage || selectedLead?.stage || 'Qualified',
      qualificationScore: Number(res.qualificationScore ?? 75),
      recommendedUnit: res.recommendedUnit || selectedLead?.pref || '2 BHK',
      suggestedChannel: res.suggestedChannel || 'Site Visit',
      suggestedNextAction: res.suggestedNextAction || 'Schedule show-flat visit',
      suggestedFollowupNotes: res.suggestedFollowupNotes || res.englishTranslation || res.replyText,
    });

    if (autoVoice) {
      void speakTurn(msgId, res.replyText, language);
    }
  };

  const handleStartCall = async () => {
    stopAudioAndMic();
    setCallActive(true);
    setTranscript([]);
    setQuickReplies([]);
    setDisposition(null);
    await requestAgentTurn(undefined, []);
  };

  const handleSendBuyerTurn = async (textOverride?: string) => {
    const msg = (textOverride ?? buyerInput).trim();
    if (!msg || loading) return;
    if (!textOverride) setBuyerInput('');
    const buyerItem: TranscriptItem = {
      id: `buyer-${Date.now()}`,
      speaker: 'buyer',
      text: msg,
      timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
    };
    const nextHistory = [...transcript, buyerItem];
    setTranscript(nextHistory);
    if (!callActive) setCallActive(true);
    await requestAgentTurn(msg, nextHistory);
  };

  const handleToggleMic = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setErrorMsg('Voice microphone dictation is not supported in this browser; please type or tap a quick buyer reply.');
      return;
    }
    const rec = new SpeechRec();
    rec.lang = LANG_OPTIONS.find((l) => l.code === language)?.speechLang || 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (evt: any) => {
      const spoken = evt?.results?.[0]?.[0]?.transcript || '';
      if (spoken.trim()) {
        setBuyerInput((prev) => (prev ? `${prev} ${spoken}` : spoken));
      }
      setListening(false);
    };
    rec.onerror = () => {
      setListening(false);
    };
    rec.onend = () => {
      setListening(false);
    };
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const handleLogFollowup = async () => {
    const leadName = selectedLead?.name || customProspect.trim();
    if (!leadName) {
      setErrorMsg('Select a buyer lead or enter a prospect name before logging.');
      return;
    }
    setSyncingAction(true);
    setErrorMsg('');
    const nextDue = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
    const remarks =
      disposition?.suggestedFollowupNotes ||
      `AI Telecaller (${language}) call logged: ${disposition?.suggestedNextAction || objective}`;
    const res = await crmApi.logInteraction({
      leadName,
      channel: disposition?.suggestedChannel || 'Phone Call',
      remarks: `[AI ${language}] ${remarks}`,
      nextDate: nextDue,
    });
    setSyncingAction(false);
    if (!res.ok || !res.data) {
      setErrorMsg(res.error || 'Failed to log AI call follow-up.');
      return;
    }
    onWorkspaceUpdated(res.data);
    setStatusNotice(`Logged to Follow-ups (${res.taskId || 'Task created'}) & synced CRM.`);
  };

  const handleQualifyAndScheduleVisit = async () => {
    if (!selectedLead) {
      setErrorMsg('Select an existing CRM lead to qualify and schedule a site visit.');
      return;
    }
    setSyncingAction(true);
    setErrorMsg('');
    const res = await crmApi.aiQualifyLead(
      selectedLead.id,
      disposition?.suggestedNextAction || 'Within 3 Months',
      `[AI Telecaller ${language}] ${disposition?.suggestedFollowupNotes || 'Buyer qualified on call; site visit proposed.'}`
    );
    setSyncingAction(false);
    if (!res.ok || !res.data) {
      setErrorMsg(res.error || 'Failed to qualify lead.');
      return;
    }
    onWorkspaceUpdated(res.data);
    setStatusNotice(`Lead ${selectedLead.name} qualified & site visit (${res.taskId}) scheduled.`);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-5xl max-h-[92vh] flex flex-col rounded-2xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] shadow-2xl overflow-hidden">
        {/* Top Modal Header */}
        <div className="px-5 py-3.5 bg-gradient-to-r from-[#062B23] via-[#0B382D] to-[#133A2F] border-b border-[#1C3D34] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#B99A65]/20 border border-[#B99A65]/40 flex items-center justify-center text-[#E8C58C] shrink-0">
              <Bot className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-display text-base font-bold text-white truncate">
                  SAM&apos;S AI Voice Telecaller
                </h3>
                <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-[#B99A65] text-[#062B23]">
                  HI / MR / EN
                </span>
              </div>
              <p className="text-[11px] text-[#C4D2CB] truncate">
                MahaRERA Portfolio Grounded · TRAI NCPR/DND Guard · Direct CRM Disposition Sync
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopAudioAndMic();
              onClose();
            }}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            aria-label="Close AI Telecaller"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Main 2-Column Body */}
        <div className="flex-1 min-h-0 grid lg:grid-cols-12 overflow-y-auto lg:overflow-hidden">
          {/* Left Configuration & Disposition Column */}
          <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-[#E8DFD2] dark:border-[#1C3D34] p-4 space-y-4 lg:overflow-y-auto bg-[#FBF8F3] dark:bg-[#091D18]">
            {/* Lead Selector */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">
                Target Buyer Lead
              </label>
              <select
                value={selectedLeadId}
                onChange={(e) => {
                  setSelectedLeadId(e.target.value);
                  setCallActive(false);
                  setTranscript([]);
                  setDisposition(null);
                  setErrorMsg('');
                }}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-medium text-[#26352F] dark:text-[#F0ECE3]"
              >
                {leads.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name} ({l.project} · {l.pref} · ₹{l.budgetCr.toFixed(2)} Cr) [{l.stage}]
                  </option>
                ))}
                <option value="">+ Custom Walk-in / New Prospect</option>
              </select>

              {!selectedLeadId && (
                <input
                  value={customProspect}
                  onChange={(e) => setCustomProspect(e.target.value)}
                  placeholder="Enter prospect full name..."
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                />
              )}

              {selectedLead && (
                <div className="p-2.5 rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-[#062B23] dark:text-[#E8C58C]">
                      {selectedLead.mobile}
                    </span>
                    <span
                      className={`font-semibold ${
                        isDndBlocked ? 'text-[#DC5555]' : 'text-[#27865A] dark:text-[#6EE7B7]'
                      }`}
                    >
                      {selectedLead.dnd}
                    </span>
                  </div>
                  <div className="text-[#718078] dark:text-[#9BB1A7]">
                    RM: {selectedLead.exec} · Source: {selectedLead.src}
                  </div>
                </div>
              )}

              {isDndBlocked && (
                <div className="flex items-start gap-2 p-2.5 rounded-xl bg-[#DC5555]/10 border border-[#DC5555]/30 text-[11px] text-[#B83838] dark:text-[#FCA5A5]">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    TRAI TCCCPR Notice: Prospect is flagged on NCPR/DND. Update consent in Pre-Sales & Leads before placing an automated call.
                  </span>
                </div>
              )}
            </div>

            {/* Language & Objective */}
            <div className="space-y-2">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">
                Call Language
              </label>
              <div className="grid grid-cols-3 gap-2">
                {LANG_OPTIONS.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => setLanguage(opt.code)}
                    className={`px-2.5 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                      language === opt.code
                        ? 'bg-[#062B23] text-white border-[#062B23] dark:bg-[#B99A65] dark:text-[#062B23] dark:border-[#B99A65]'
                        : 'bg-white dark:bg-[#0D2620] text-[#26352F] dark:text-[#DCE5E0] border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#B99A65]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">
                Call Objective
              </label>
              <select
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-medium text-[#26352F] dark:text-[#F0ECE3]"
              >
                {CALL_OBJECTIVES.map((obj) => (
                  <option key={obj} value={obj}>
                    {obj}
                  </option>
                ))}
              </select>
            </div>

            {/* Call Controls */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={loading || isDndBlocked}
                onClick={handleStartCall}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#D69A28] hover:bg-[#E8C58C] disabled:opacity-50 text-[#062B23] text-xs font-bold transition-colors cursor-pointer"
              >
                <PhoneCall className="w-4 h-4" />
                <span>{callActive ? 'Restart AI Call' : `Start ${language} AI Call`}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const next = !autoVoice;
                  setAutoVoice(next);
                  if (!next) stopAudioAndMic();
                }}
                className={`px-3 py-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                  autoVoice
                    ? 'bg-[#27865A]/12 text-[#1E6B47] dark:text-[#6EE7B7] border-[#27865A]/30'
                    : 'bg-white dark:bg-[#0D2620] text-[#718078] border-[#E8DFD2] dark:border-[#1C3D34]'
                }`}
                title="Toggle AI Voice Output"
              >
                {autoVoice ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                <span>Voice</span>
              </button>

              {callActive && (
                <button
                  type="button"
                  onClick={() => {
                    stopAudioAndMic();
                    setCallActive(false);
                  }}
                  className="p-2.5 rounded-xl bg-[#DC5555]/12 hover:bg-[#DC5555]/20 text-[#DC5555] border border-[#DC5555]/30 cursor-pointer"
                  title="End Call Audio"
                >
                  <PhoneOff className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Live AI Disposition & CRM Sync */}
            {disposition && (
              <div className="p-3.5 rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#26352F] dark:text-[#F0ECE3] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#B99A65]" />
                    <span>Live Call Disposition</span>
                  </span>
                  <span className="font-mono tabular-nums text-xs font-bold text-[#27865A] dark:text-[#6EE7B7]">
                    Score {disposition.qualificationScore}/100
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div className="p-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F]">
                    <div className="text-[#718078] dark:text-[#9BB1A7]">Detected Intent</div>
                    <div className="font-semibold text-[#26352F] dark:text-[#F0ECE3] mt-0.5">
                      {disposition.detectedIntent}
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F]">
                    <div className="text-[#718078] dark:text-[#9BB1A7]">Suggested Stage</div>
                    <div className="font-semibold text-[#B99A65] mt-0.5">
                      {disposition.suggestedStage}
                    </div>
                  </div>
                </div>

                <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] space-y-1">
                  <div>
                    <strong className="text-[#26352F] dark:text-[#F0ECE3]">Unit Match:</strong>{' '}
                    {disposition.recommendedUnit}
                  </div>
                  <div>
                    <strong className="text-[#26352F] dark:text-[#F0ECE3]">Next Step:</strong>{' '}
                    {disposition.suggestedNextAction}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    disabled={syncingAction}
                    onClick={handleLogFollowup}
                    className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#062B23] hover:bg-[#0B382D] text-white text-[11px] font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#E8C58C]" />
                    <span>Log Follow-up</span>
                  </button>
                  {selectedLead && (
                    <button
                      type="button"
                      disabled={syncingAction}
                      onClick={handleQualifyAndScheduleVisit}
                      className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#27865A] hover:bg-[#1F6E49] text-white text-[11px] font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50"
                    >
                      <CalendarCheck className="w-3.5 h-3.5" />
                      <span>Qualify &amp; Book Visit</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right Live Call Conversation Column */}
          <div className="lg:col-span-7 flex flex-col min-h-[380px] lg:overflow-hidden">
            <div ref={scrollRef} className="flex-1 p-4 space-y-3 overflow-y-auto bg-white dark:bg-[#0D2620]">
              {transcript.length === 0 && !loading && (
                <div className="h-full flex flex-col items-center justify-center text-center px-6 py-10 space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] flex items-center justify-center text-[#B99A65]">
                    <PhoneCall className="w-6 h-6" />
                  </div>
                  <div className="max-w-md space-y-1">
                    <h4 className="font-display text-sm font-bold text-[#26352F] dark:text-[#F0ECE3]">
                      Ready to Dial in Hindi, Marathi, or English
                    </h4>
                    <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                      Select a buyer lead and preferred language on the left, then click{' '}
                      <strong className="text-[#26352F] dark:text-[#F0ECE3]">Start AI Call</strong>. The telecaller uses live Mumbai RERA rates, available carpet-area units, and female stamp duty rebate rules.
                    </p>
                  </div>
                </div>
              )}

              {transcript.map((item) => (
                <div
                  key={item.id}
                  className={`flex ${item.speaker === 'agent' ? 'justify-start' : 'justify-end'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs space-y-1.5 border ${
                      item.speaker === 'agent'
                        ? 'bg-[#F8F5EF] dark:bg-[#133A2F] border-[#E8DFD2] dark:border-[#1C3D34] text-[#26352F] dark:text-[#F0ECE3]'
                        : 'bg-[#062B23] border-[#062B23] text-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 text-[10px] opacity-75">
                      <span className="font-semibold uppercase tracking-wide">
                        {item.speaker === 'agent'
                          ? `AI Telecaller (${language})`
                          : selectedLead?.name || customProspect || 'Buyer'}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono">{item.timestamp}</span>
                        {item.speaker === 'agent' && (
                          <button
                            type="button"
                            onClick={() => speakTurn(item.id, item.text, language)}
                            className="inline-flex items-center gap-1 text-[#B99A65] hover:text-[#D69A28] font-semibold cursor-pointer"
                            title="Play Voice"
                          >
                            <Play className="w-3 h-3" />
                            <span>{speakingId === item.id ? 'Playing...' : 'Speak'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-[13px] leading-relaxed">{item.text}</p>
                    {item.translation && language !== 'EN' && (
                      <p className="text-[11px] text-[#718078] dark:text-[#9BB1A7] border-t border-[#E8DFD2] dark:border-[#1C3D34] pt-1.5">
                        EN: {item.translation}
                      </p>
                    )}
                  </div>
                </div>
              ))}

              {loading && (
                <div className="flex justify-start">
                  <div className="px-4 py-2.5 rounded-2xl bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs text-[#718078] dark:text-[#9BB1A7]">
                    Generating live {language} voice response...
                  </div>
                </div>
              )}
            </div>

            {/* Quick Buyer Replies & Input Composer */}
            <div className="p-3.5 border-t border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FBF8F3] dark:bg-[#091D18] space-y-2.5 shrink-0">
              {errorMsg && (
                <div className="px-3 py-2 rounded-lg bg-[#DC5555]/12 border border-[#DC5555]/30 text-xs text-[#B83838] dark:text-[#FCA5A5]">
                  {errorMsg}
                </div>
              )}
              {statusNotice && (
                <div className="px-3 py-2 rounded-lg bg-[#27865A]/12 border border-[#27865A]/30 text-xs text-[#1E6B47] dark:text-[#6EE7B7] font-medium">
                  {statusNotice}
                </div>
              )}

              {quickReplies.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {quickReplies.map((qr, idx) => (
                    <button
                      key={`${idx}-${qr.slice(0, 12)}`}
                      type="button"
                      disabled={loading}
                      onClick={() => handleSendBuyerTurn(qr)}
                      className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#0D2620] hover:border-[#B99A65] border border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] text-[#26352F] dark:text-[#DCE5E0] transition-colors cursor-pointer disabled:opacity-50 text-left"
                    >
                      {qr}
                    </button>
                  ))}
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSendBuyerTurn();
                }}
                className="flex items-center gap-2"
              >
                <button
                  type="button"
                  onClick={handleToggleMic}
                  className={`p-2.5 rounded-xl border transition-colors cursor-pointer shrink-0 ${
                    listening
                      ? 'bg-[#DC5555] text-white border-[#DC5555]'
                      : 'bg-white dark:bg-[#0D2620] text-[#718078] dark:text-[#9BB1A7] border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#B99A65]'
                  }`}
                  title="Dictate Buyer Response"
                >
                  {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>
                <input
                  value={buyerInput}
                  onChange={(e) => setBuyerInput(e.target.value)}
                  placeholder={
                    language === 'HI'
                      ? 'ग्राहक का जवाब लिखें (जैसे: बुकिंग अमाउंट और पजेशन डेट क्या है?)...'
                      : language === 'MR'
                      ? 'ग्राहकाचे उत्तर टाइप करा (उदा. पजेशन तारीख आणि स्टॅम्प ड्युटी किती?)...'
                      : 'Type or dictate buyer response (e.g., What is the RERA carpet area & possession date?)...'
                  }
                  disabled={isDndBlocked}
                  className="flex-1 px-3.5 py-2 rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs text-[#26352F] dark:text-[#F0ECE3] focus:outline-none focus:border-[#B99A65]"
                />
                <button
                  type="submit"
                  disabled={loading || !buyerInput.trim() || isDndBlocked}
                  className="px-4 py-2 rounded-xl bg-[#062B23] hover:bg-[#0B382D] disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Send className="w-3.5 h-3.5 text-[#E8C58C]" />
                  <span>Send</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
