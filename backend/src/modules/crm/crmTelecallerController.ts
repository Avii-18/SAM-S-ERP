import { Request, Response } from 'express';
import { asc, eq } from 'drizzle-orm';
import { db, ensureDatabaseReady } from '../../config/database.ts';
import {
  erpCrmProjectRates,
  erpCrmStatutoryConfig,
  erpReUnits,
  leads,
} from '../../../../src/db/schema.ts';
import { getGeminiAudioClient, getGeminiClient } from '../../services/geminiService.ts';
import { recordUserActivity } from '../../utils/activityLogger.ts';
import { getClientIp } from '../../utils/crypto.ts';

export type TelecallerLanguage = 'HI' | 'MR' | 'EN';

interface ConversationTurn {
  speaker: 'agent' | 'buyer';
  text: string;
}

const LANGUAGE_META: Record<
  TelecallerLanguage,
  { name: string; bcp47: string; greetingStyle: string }
> = {
  HI: {
    name: 'Hindi (Devanagari script, natural Mumbai conversational Hindi)',
    bcp47: 'hi-IN',
    greetingStyle: 'Warm, respectful, natural Hindi voice executive for Mumbai real estate',
  },
  MR: {
    name: 'Marathi (Devanagari script, polite Mumbai/Pune conversational Marathi)',
    bcp47: 'mr-IN',
    greetingStyle: 'Warm, courteous, natural Marathi voice executive for Mumbai real estate',
  },
  EN: {
    name: 'Indian English (crisp, polite Mumbai real estate relationship manager)',
    bcp47: 'en-IN',
    greetingStyle: 'Clear, polite, consultative Indian English real estate advisor',
  },
};

export async function telecallerRespond(req: Request, res: Response) {
  try {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Gemini API key is not configured on the server. Please configure GEMINI_API_KEY in Secrets.',
      });
    }

    await ensureDatabaseReady();

    const {
      leadId,
      prospectName,
      language = 'EN',
      objective = 'Qualify Enquiry & Schedule Site Visit',
      buyerMessage,
      history = [],
    } = req.body as {
      leadId?: string;
      prospectName?: string;
      language?: TelecallerLanguage;
      objective?: string;
      buyerMessage?: string;
      history?: ConversationTurn[];
    };

    const langKey: TelecallerLanguage =
      language === 'HI' || language === 'MR' || language === 'EN' ? language : 'EN';
    const langMeta = LANGUAGE_META[langKey];

    const [projRows, unitRows, cfgRows, leadRows] = await Promise.all([
      db.select().from(erpCrmProjectRates).orderBy(asc(erpCrmProjectRates.id)),
      db.select().from(erpReUnits),
      db
        .select()
        .from(erpCrmStatutoryConfig)
        .where(eq(erpCrmStatutoryConfig.id, 'DEFAULT'))
        .limit(1),
      leadId ? db.select().from(leads).where(eq(leads.id, leadId)).limit(1) : Promise.resolve([]),
    ]);

    const lead = leadRows[0];
    if (lead && String(lead.dnd || '').toUpperCase().includes('NCPR')) {
      return res.status(403).json({
        error: 'Blocked by TRAI TCCCPR: Prospect is marked on NCPR / DND registry.',
      });
    }

    const availableUnits = unitRows
      .filter((u) => u.status === 'Available' || u.status === 'On Hold')
      .slice(0, 12)
      .map(
        (u) =>
          `${u.unitNumber} (${u.projectName} · Floor ${u.floor} · ${u.configuration} · ${u.carpetSqft} sq.ft RERA Carpet · ₹${(
            Number(u.basePrice || 0) / 1e7
          ).toFixed(2)} Cr · ${u.facing} · ${u.status})`
      )
      .join('\n');

    const projectSummary = projRows
      .map(
        (p) =>
          `- ${p.name} (${p.loc}, Ward ${p.ward}): MahaRERA ${p.rera}, Base ₹${Number(
            p.rate
          ).toLocaleString('en-IN')}/sq.ft, Ready Reckoner ₹${Number(p.rr).toLocaleString(
            'en-IN'
          )}/sq.ft, Stamp Duty ${p.stM}% (M) / ${p.stF}% (Female 1% rebate), Completion ${
            p.slabPct
          }%, Possession ${p.possDate}`
      )
      .join('\n');

    const cfg = cfgRows[0];
    const statutoryLine = `Statutory norms: Residential GST ${cfg?.gst ?? 5}%, Retail GST ${
      cfg?.gstC ?? 12
    }%, 70% RERA Escrow compliance, Max Registration Cap ₹${Number(
      cfg?.regCap ?? 30000
    ).toLocaleString('en-IN')}, Delay Interest SBI MCLR (${cfg?.mclr ?? 9}%) + 2%.`;

    const leadContext = lead
      ? `Selected Lead: ${lead.buyerName} (${lead.leadCode}) | Mobile: ${lead.phone} | Interested Project: ${lead.projectName} | Preferred Unit: ${lead.preferredUnitType} | Budget: ₹${lead.budgetCr} Cr | Current Stage: ${lead.stage} | Assigned RM: ${lead.assignedRm} | Source: ${lead.source} | Consent/DND: ${lead.dnd} | Next Action Note: ${lead.nextAction}`
      : `Prospect Name: ${prospectName || 'Valued Buyer'} | General Mumbai Portfolio Enquiry`;

    const transcriptText =
      Array.isArray(history) && history.length > 0
        ? history
            .slice(-10)
            .map((t) => `${t.speaker === 'agent' ? 'Telecaller' : 'Buyer'}: ${t.text}`)
            .join('\n')
        : 'Call just connected. Open with a warm, respectful greeting and verify the buyer interest.';

    const latestInput =
      buyerMessage && buyerMessage.trim()
        ? `Buyer just said: "${buyerMessage.trim()}"`
        : 'Generate the opening call turn now (polite introduction + confirm unit preference + propose next step).';

    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      system_instruction: `You are SAM'S AI Telecaller, a polite, knowledgeable Mumbai Real Estate Senior Relationship Executive.
CRITICAL RULES:
1. Respond in ${langMeta.name} inside "replyText". Keep spoken responses crisp (2-4 short natural sentences suitable for a real phone call — no markdown, no bullet lists, no emojis).
2. Always provide an accurate concise English translation/meaning in "englishTranslation".
3. Strictly ground all prices, MahaRERA numbers, carpet areas, and project names in the live ERP portfolio data below. Never invent unavailable projects or fake discounts.
4. Provide 3 short realistic buyer next-turn replies in "quickBuyerReplies" (in the same language ${langKey} so the CRM operator can also click to simulate or test follow-up objections).
5. Recommend realistic CRM stage progression ("New" | "Qualified" | "Visit Scheduled" | "Negotiation" | "Converted" | "Lost") and actionable follow-up note in English for CRM logs.`,
      input: `CALL OBJECTIVE: ${objective}
CALL LANGUAGE: ${langKey} (${langMeta.name})

${leadContext}

LIVE MUMBAI PROJECTS & RERA RATES:
${projectSummary}

AVAILABLE / ON-HOLD UNITS SAMPLE:
${availableUnits || 'No open inventory rows matched.'}

${statutoryLine}

CONVERSATION SO FAR:
${transcriptText}

INSTRUCTION:
${latestInput}`,
      response_format: {
        type: 'object',
        properties: {
          replyText: { type: 'string' },
          englishTranslation: { type: 'string' },
          detectedIntent: { type: 'string' },
          suggestedStage: {
            type: 'string',
            enum: ['New', 'Qualified', 'Visit Scheduled', 'Negotiation', 'Converted', 'Lost'],
          },
          qualificationScore: { type: 'integer' },
          recommendedUnit: { type: 'string' },
          suggestedChannel: {
            type: 'string',
            enum: ['Phone Call', 'Site Visit', 'WhatsApp', 'Cost Sheet Follow-up'],
          },
          suggestedNextAction: { type: 'string' },
          suggestedFollowupNotes: { type: 'string' },
          quickBuyerReplies: {
            type: 'array',
            items: { type: 'string' },
          },
        },
        required: [
          'replyText',
          'englishTranslation',
          'detectedIntent',
          'suggestedStage',
          'qualificationScore',
          'recommendedUnit',
          'suggestedChannel',
          'suggestedNextAction',
          'suggestedFollowupNotes',
          'quickBuyerReplies',
        ],
      },
      store: false,
    });

    const rawText = (interaction.output_text || '').trim();
    if (!rawText) {
      return res.status(502).json({ error: 'Gemini returned an empty telecaller response.' });
    }

    const parsed = JSON.parse(rawText);

    const actor = req.auth?.user;
    if (actor) {
      await recordUserActivity({
        userId: actor.id,
        username: actor.username,
        userName: actor.full_name,
        employeeId: actor.emp_code || '',
        moduleKey: 'crm_leads',
        moduleName: 'CRM AI Telecaller',
        actionType: 'MODULE_ACCESS',
        description: `Ran AI Telecaller (${langKey}) for ${lead?.buyerName || prospectName || 'Prospect'}`,
        recordId: lead?.id || null,
        ipAddress: getClientIp(req),
      });
    }

    return res.json({
      ok: true,
      language: langKey,
      ...parsed,
    });
  } catch (err: unknown) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to generate AI Telecaller response.',
    });
  }
}

export async function telecallerTts(req: Request, res: Response) {
  try {
    const audioAi = getGeminiAudioClient();
    if (!audioAi) {
      return res.status(503).json({
        error: 'Gemini API key is not configured on the server for speech synthesis.',
      });
    }

    const { text, language = 'EN' } = req.body as {
      text?: string;
      language?: TelecallerLanguage;
    };

    if (!text || !text.trim()) {
      return res.status(400).json({ error: 'Text is required for speech synthesis.' });
    }

    const langKey: TelecallerLanguage =
      language === 'HI' || language === 'MR' || language === 'EN' ? language : 'EN';
    const langMeta = LANGUAGE_META[langKey];

    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text: text.trim().slice(0, 1200),
          annotations: [
            {
              type: 'speech_metadata',
              style: langMeta.greetingStyle,
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: langMeta.bcp47,
            voice: 'Kore',
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      return res.status(502).json({ error: 'Gemini TTS did not return audio data.' });
    }

    return res.json({
      ok: true,
      mimeType: 'audio/wav',
      audioBase64: audio.data,
    });
  } catch (err: unknown) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to synthesize telecaller speech.',
    });
  }
}
