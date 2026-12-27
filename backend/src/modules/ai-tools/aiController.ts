import express from 'express';
import { Type } from '@google/genai';
import { getGeminiClient } from '../../services/geminiService.ts';
import { recordUserActivity } from '../../utils/activityLogger.ts';
import { getClientIp } from '../../utils/crypto.ts';

function sanitizeSvgMarkup(raw: string): string {
  let clean = (raw || '').trim();
  // Strip markdown code fences if present
  clean = clean.replace(/^```(?:svg|xml|html)?\s*/i, '').replace(/\s*```$/i, '').trim();
  // Remove potentially unsafe tags or inline event handlers
  clean = clean
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(['"])[\s\S]*?\1/gi, '')
    .replace(/javascript:/gi, '');
  if (!clean.toLowerCase().includes('<svg')) {
    return '';
  }
  return clean;
}

export const aiChat: express.RequestHandler = async (req, res) => {
  try {
    const actor = req.auth!.user;
    const ip = getClientIp(req);
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Gemini API key is not configured on the server. Please set GEMINI_API_KEY in Secrets.',
      });
    }

    const { message, projectContext, history } = req.body as {
      message: string;
      projectContext: string;
      history?: Array<{ role: 'user' | 'model'; text: string }>;
    };

    if (!message || !message.trim()) {
      return res.status(400).json({ error: 'Prompt message is required.' });
    }

    const systemInstruction = `You are the Senior Construction & Real Estate ERP Advisor for SAM'S Solution India ERP.
You advise Directors, Project Managers, Quantity Surveyors, and CRM Heads on Indian construction projects (IS 1200, IS 456, IS 1786, Standard Indian GCC, MahaRERA, GST 18%/5%, TDS Sec 194C, BOCW, Mumbai BMC/MCGM norms).
Always format Indian currency in INR (₹) using Lakhs/Crores where appropriate. Keep answers concise, structured, actionable, and grounded in the active project context below.

Active ERP Project Context:
${projectContext}`;

    const chatHistory = (history || []).map((item) => ({
      role: item.role,
      parts: [{ text: item.text }],
    }));

    const chat = ai.chats.create({
      model: 'gemini-4-hydrogen',
      config: { systemInstruction },
      history: chatHistory,
    });

    const response = await chat.sendMessage({ message });
    recordUserActivity({
      userId: actor.id,
      username: actor.username,
      userName: actor.full_name,
      employeeId: actor.emp_code,
      moduleKey: 'ai_tools',
      moduleName: 'AI-powered tools',
      actionType: 'MODULE_ACCESS',
      description: 'Queried AI Construction ERP Advisor',
      ipAddress: ip,
    });
    return res.json({ reply: response.text ?? '' });
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : 'Unexpected server error calling Gemini API.';
    return res.status(500).json({ error: errMsg });
  }
};

export const aiAnalyze: express.RequestHandler = async (req, res) => {
  try {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Gemini API key is not configured on the server. Please set GEMINI_API_KEY in Secrets.',
      });
    }

    const { mode, projectSummary, clauseOrInput } = req.body as {
      mode: 'risk' | 'contract' | 'forecast';
      projectSummary: string;
      clauseOrInput?: string;
    };

    const promptMap = {
      risk: `Perform a Construction Risk & Schedule Mitigation Audit for this Indian high-rise project. Focus on Monsoon impact, Supply Chain (TMT/RMC/Facade), MahaRERA escrow compliance, and EVM SPI/CPI recovery.\n\nProject Data:\n${projectSummary}`,
      contract: `Audit the following Indian Construction Contract clause or commercial scenario under Standard General Conditions (GCC) / MahaRERA & GST 18% / TDS 194C rules. Identify financial exposure, LD risk, and recommended mitigation wording.\n\nProject Context:\n${projectSummary}\n\nClause / Scenario:\n${clauseOrInput || 'Standard Liquidated Damages & Price Escalation Clause'}`,
      forecast: `Generate an Executive Cost-to-Complete & Cashflow Forecast summary (in INR Crores) highlighting RA billing certification lag, retention release milestones, and CRM collection velocity.\n\nProject Data:\n${projectSummary}`,
    };

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: promptMap[mode] || promptMap.risk,
      config: {
        systemInstruction:
          'You are an expert Indian Infrastructure & Real Estate Commercial Director. Respond with crisp structured JSON.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            executiveSummary: { type: Type.STRING },
            severityLevel: { type: Type.STRING },
            keyFindings: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  impact: { type: Type.STRING },
                  recommendation: { type: Type.STRING },
                },
                required: ['title', 'impact', 'recommendation'],
              },
            },
            statutoryChecklist: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: ['executiveSummary', 'severityLevel', 'keyFindings', 'statutoryChecklist'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return res.json(parsed);
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : 'Failed to run Gemini analysis.';
    return res.status(500).json({ error: errMsg });
  }
};

export const aiBimIntelligence: express.RequestHandler = async (req, res) => {
  try {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Gemini API key is not configured on the server. Set GEMINI_API_KEY in Secrets to run live Gemini synthesis.',
      });
    }

    const { projectSnapshot } = req.body as { projectSnapshot: string };
    if (!projectSnapshot) {
      return res.status(400).json({ error: 'projectSnapshot is required.' });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Analyze this Indian construction project's 3D BIM & ERP state and produce SAMS Construction Intelligence recommendations.
RULES:
1. Ground EVERY recommendation strictly in the provided records. Never invent missing DPR, lab test, crane, or procurement values.
2. Explicitly list any missing data categories in "dataGaps".
3. Do NOT auto-approve schedules; mark every recommendation for manual engineer/PM authorization.

Project Snapshot:
${projectSnapshot}`,
      config: {
        systemInstruction:
          'You are SAMS Construction Intelligence — a Principal Indian Structural, BIM & Project Controls AI Advisor.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            executiveAssessment: { type: Type.STRING },
            recommendedNextPhase: { type: Type.STRING },
            criticalBottleneck: { type: Type.STRING },
            recoveryActionPlan: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  category: { type: Type.STRING },
                  recommendation: { type: Type.STRING },
                  evidenceRef: { type: Type.STRING },
                  approvalRole: { type: Type.STRING },
                },
                required: ['category', 'recommendation', 'evidenceRef', 'approvalRole'],
              },
            },
            dataGaps: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: [
            'executiveAssessment',
            'recommendedNextPhase',
            'criticalBottleneck',
            'recoveryActionPlan',
            'dataGaps',
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return res.json(parsed);
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : 'Failed to run Gemini BIM intelligence.';
    return res.status(500).json({ error: errMsg });
  }
};

export const aiGenerateDrawing: express.RequestHandler = async (req, res) => {
  try {
    const actor = req.auth!.user;
    const ip = getClientIp(req);
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Gemini API key is not configured on the server. Please set GEMINI_API_KEY in Secrets.',
      });
    }

    const { prompt, drawingType, lengthMeters, widthMeters, scale, projectContext } = req.body as {
      prompt: string;
      drawingType?: string;
      lengthMeters?: number;
      widthMeters?: number;
      scale?: string;
      projectContext?: string;
    };

    if (!prompt || !prompt.trim()) {
      return res.status(400).json({ error: 'Drawing specification prompt is required.' });
    }

    const L = Number(lengthMeters) > 0 ? Number(lengthMeters) : 24;
    const W = Number(widthMeters) > 0 ? Number(widthMeters) : 16;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Generate a high-precision Indian architectural/engineering CAD vector schematic in SVG format.

Drawing Type: ${drawingType || 'Architectural Floor Plan'}
Plot / Footprint Envelope: ${L}m × ${W}m
Scale: ${scale || '1:100'}
Project Context: ${projectContext || 'Indian Construction Project'}
User Specification: ${prompt.trim()}

SVG REQUIREMENTS:
1. Root element MUST be <svg viewBox="0 0 1200 800" xmlns="http://www.w3.org/2000/svg"> with explicit background <rect width="1200" height="800" fill="#FFFFFF" />.
2. Draw clean architectural/structural CAD geometry using crisp strokes (#0F172A main walls/columns, #334155 partitions, #0D9488 dimensions, #94A3B8 structural grid lines A-B-C-D / 1-2-3-4 with grid bubbles).
3. Include real proportional rooms, RCC columns (filled dark rectangles at grid intersections), doors (swing arcs), window glazing symbols, dimension lines with exact meter/mm measurements, North compass indicator, and a clean bottom-right Engineering Title Block (Project, Drawing #, Scale, IS 456 / IS 1200).
4. Make all text legible (font-family="monospace, sans-serif", font-size 11px-16px, well-spaced with zero overlap).
5. Do NOT include <script> tags or external URLs.`,
      config: {
        systemInstruction:
          'You are a Principal Indian CAD Architect & Structural Draughtsman. Output valid JSON containing a crisp standalone SVG engineering drawing.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            drawingNumber: { type: Type.STRING },
            scale: { type: Type.STRING },
            summary: { type: Type.STRING },
            svgMarkup: { type: Type.STRING },
          },
          required: ['title', 'drawingNumber', 'scale', 'summary', 'svgMarkup'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      title?: string;
      drawingNumber?: string;
      scale?: string;
      summary?: string;
      svgMarkup?: string;
    };

    const safeSvg = sanitizeSvgMarkup(parsed.svgMarkup || '');
    if (!safeSvg) {
      return res.status(502).json({ error: 'Model did not return valid SVG CAD markup. Please retry with a clearer specification.' });
    }

    recordUserActivity({
      userId: actor.id,
      username: actor.username,
      userName: actor.full_name,
      employeeId: actor.emp_code,
      moduleKey: 'ai_tools',
      moduleName: 'AI-powered tools',
      actionType: 'CREATE',
      description: `Generated CAD schematic drawing: ${parsed.drawingNumber || 'DWG-AI'}`,
      ipAddress: ip,
    });

    return res.json({
      title: parsed.title || 'AI Architectural / Structural CAD Drawing',
      drawingNumber: parsed.drawingNumber || 'DWG-AI-101',
      scale: parsed.scale || scale || '1:100',
      summary: parsed.summary || '',
      svgMarkup: safeSvg,
    });
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : 'Failed to generate engineering drawing.';
    return res.status(500).json({ error: errMsg });
  }
};

export const aiDrawingToBOQ: express.RequestHandler = async (req, res) => {
  try {
    const actor = req.auth!.user;
    const ip = getClientIp(req);
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Gemini API key is not configured on the server. Please set GEMINI_API_KEY in Secrets.',
      });
    }

    const { base64Data, mimeType, fileName, projectContext, notes, svgText } = req.body as {
      base64Data?: string;
      mimeType?: string;
      fileName?: string;
      projectContext?: string;
      notes?: string;
      svgText?: string;
    };

    if (!base64Data && !svgText) {
      return res.status(400).json({ error: 'Please upload a drawing image/PDF or generate a drawing first.' });
    }

    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

    if (base64Data && mimeType) {
      parts.push({
        inlineData: {
          mimeType,
          data: base64Data,
        },
      });
    }

    const instructionText = `Analyze the provided construction drawing${fileName ? ` (${fileName})` : ''} and produce a detailed Indian Construction Bill of Quantities (BOQ) following IS 1200 measurement standards and Standard DSR / Mumbai MMR market rates in INR (₹).

Project Context:
${projectContext || 'Indian Construction Project'}

Quantity Surveyor Notes / Specifications:
${notes || 'Extract structural RCC, Fe 550D rebar, AAC/masonry, plastering, flooring, waterproofing, doors/windows, and MEP rough-in quantities visible or implied by the drawing dimensions and grid.'}
${svgText ? `\nDrawing SVG Geometry Reference:\n${svgText.slice(0, 18000)}` : ''}

RULES:
1. Produce 8 to 18 realistic, well-structured BOQ line items spanning relevant trades (Substructure/RCC, Masonry/Finishes, Doors/Windows, MEP/Fire, Preliminaries as applicable to what is shown).
2. Use realistic Indian units (cum, MT, sqm, rmt, Nos, LS) and Indian DSR/MMR rates in INR.
3. Reference authentic Indian Standards (IS 456:2000, IS 1786, IS 1200 Part 2/12/13, IS 2185, IS 303, NBC 2016).
4. List detected elements from the drawing and explicit engineering assumptions in separate arrays.`;

    parts.push({ text: instructionText });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: { parts },
      config: {
        systemInstruction:
          'You are a Principal Indian Chartered Quantity Surveyor (QS) specialized in IS 1200 Quantity Take-Off from architectural, structural, and MEP drawings. Return crisp structured JSON.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            drawingTitle: { type: Type.STRING },
            drawingRef: { type: Type.STRING },
            detectedElements: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            assumptions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            boqItems: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  boqCode: { type: Type.STRING },
                  isCode: { type: Type.STRING },
                  description: { type: Type.STRING },
                  category: { type: Type.STRING },
                  discipline: { type: Type.STRING },
                  unit: { type: Type.STRING },
                  boqQty: { type: Type.NUMBER },
                  rate: { type: Type.NUMBER },
                },
                required: ['boqCode', 'isCode', 'description', 'category', 'discipline', 'unit', 'boqQty', 'rate'],
              },
            },
          },
          required: ['drawingTitle', 'drawingRef', 'detectedElements', 'assumptions', 'boqItems'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());

    recordUserActivity({
      userId: actor.id,
      username: actor.username,
      userName: actor.full_name,
      employeeId: actor.emp_code,
      moduleKey: 'ai_tools',
      moduleName: 'AI-powered tools',
      actionType: 'CREATE',
      description: `Generated BOQ from drawing (${parsed.drawingRef || fileName || 'Drawing'})`,
      ipAddress: ip,
    });

    return res.json(parsed);
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : 'Failed to extract BOQ from drawing.';
    return res.status(500).json({ error: errMsg });
  }
};

export const aiBOQToWBS: express.RequestHandler = async (req, res) => {
  try {
    const actor = req.auth!.user;
    const ip = getClientIp(req);
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Gemini API key is not configured on the server. Please set GEMINI_API_KEY in Secrets.',
      });
    }

    const { boqItems, durationMonths, constructionStrategy, projectContext } = req.body as {
      boqItems: Array<{
        boqCode: string;
        description: string;
        category: string;
        discipline?: string;
        unit: string;
        boqQty: number;
        rate: number;
      }>;
      durationMonths?: number;
      constructionStrategy?: string;
      projectContext?: string;
    };

    if (!Array.isArray(boqItems) || boqItems.length === 0) {
      return res.status(400).json({ error: 'At least one BOQ line item is required to generate WBS.' });
    }

    const dur = Math.max(3, Math.min(60, Number(durationMonths) || 18));
    const compactBoq = boqItems
      .slice(0, 60)
      .map(
        (b) =>
          `${b.boqCode} | ${b.category}${b.discipline ? ` (${b.discipline})` : ''} | ${b.description} | ${b.boqQty} ${b.unit} @ ₹${b.rate}`
      )
      .join('\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Convert the following Indian Construction BOQ into a logical, sequenced Work Breakdown Structure (WBS) construction schedule.

Target Total Duration: ${dur} Months (Month 1 to Month ${dur})
Construction Strategy: ${constructionStrategy || 'Standard Conventional RCC'}
Project Context: ${projectContext || 'Indian Construction Project'}

BOQ Items:
${compactBoq}

WBS SCHEDULING RULES:
1. Create 6 to 12 sequenced WBS phases (e.g., 1.1 Enabling & Excavation, 1.2 Substructure & Plinth, 1.3 Superstructure RCC & Formwork, 1.4 Masonry & Plaster, 1.5 Waterproofing & MEP Rough-In, 1.6 Facade/Glazing & Flooring, 1.7 Finishing, Testing & Commissioning).
2. Each phase MUST have startMonth >= 1, durationMonths >= 1, and startMonth + durationMonths - 1 <= ${dur}.
3. The sum of weightPct across all phases MUST equal 100 (or very close to 100), weighted proportionally by BOQ cost value.
4. Set isCritical = true for critical-path structural & completion phases.
5. Map linkedBoqCodes accurately to the input BOQ codes.`,
      config: {
        systemInstruction:
          'You are a Principal Indian PMO Planning & Primavera P6 Lead Engineer. Output valid structured JSON.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            scheduleSummary: { type: Type.STRING },
            criticalPathNote: { type: Type.STRING },
            phases: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  wbsCode: { type: Type.STRING },
                  name: { type: Type.STRING },
                  startMonth: { type: Type.INTEGER },
                  durationMonths: { type: Type.INTEGER },
                  weightPct: { type: Type.NUMBER },
                  isCritical: { type: Type.BOOLEAN },
                  owner: { type: Type.STRING },
                  linkedBoqCodes: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  rationale: { type: Type.STRING },
                },
                required: [
                  'wbsCode',
                  'name',
                  'startMonth',
                  'durationMonths',
                  'weightPct',
                  'isCritical',
                  'owner',
                  'linkedBoqCodes',
                  'rationale',
                ],
              },
            },
          },
          required: ['scheduleSummary', 'criticalPathNote', 'phases'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());

    recordUserActivity({
      userId: actor.id,
      username: actor.username,
      userName: actor.full_name,
      employeeId: actor.emp_code,
      moduleKey: 'ai_tools',
      moduleName: 'AI-powered tools',
      actionType: 'CREATE',
      description: `Converted ${boqItems.length} BOQ items into WBS schedule`,
      ipAddress: ip,
    });

    return res.json(parsed);
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : 'Failed to generate WBS from BOQ.';
    return res.status(500).json({ error: errMsg });
  }
};

export const aiScanDocument: express.RequestHandler = async (req, res) => {
  try {
    const actor = req.auth!.user;
    const ip = getClientIp(req);
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Gemini API key is not configured on the server. Please set GEMINI_API_KEY in Secrets.',
      });
    }

    const { base64Data, mimeType, scanMode, projectContext } = req.body as {
      base64Data: string;
      mimeType: string;
      scanMode?: string;
      projectContext?: string;
    };

    if (!base64Data || !mimeType) {
      return res.status(400).json({ error: 'Scanned image or PDF document data is required.' });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType,
              data: base64Data,
            },
          },
          {
            text: `Perform high-accuracy OCR, structured field extraction, and compliance inspection on this scanned construction/office document.
Scan Mode: ${scanMode || 'General Construction Document OCR'}
Project Context: ${projectContext || 'Indian Construction ERP'}

Extract:
1. Key metadata fields (Vendor, GSTIN, PAN, Invoice/Challan #, Date, Vehicle #, Amounts in INR, Drawing #, Revision, Authority, etc. as visible).
2. Any tabular line items present on the scan.
3. Clean verbatim OCR text transcription.
4. Indian statutory/quality verification flags (e.g., GSTIN format check, Date visibility, Signature/Stamp status, IS code references).`,
          },
        ],
      },
      config: {
        systemInstruction:
          'You are an AI Document Scanner & Indian Construction Compliance Auditor. Never hallucinate numbers not visible in the document.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            documentType: { type: Type.STRING },
            summary: { type: Type.STRING },
            extractedFields: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  label: { type: Type.STRING },
                  value: { type: Type.STRING },
                },
                required: ['label', 'value'],
              },
            },
            lineItems: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  description: { type: Type.STRING },
                  quantity: { type: Type.STRING },
                  unit: { type: Type.STRING },
                  rateOrAmount: { type: Type.STRING },
                },
                required: ['description', 'quantity', 'unit', 'rateOrAmount'],
              },
            },
            rawText: { type: Type.STRING },
            complianceFlags: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: ['documentType', 'summary', 'extractedFields', 'lineItems', 'rawText', 'complianceFlags'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());

    recordUserActivity({
      userId: actor.id,
      username: actor.username,
      userName: actor.full_name,
      employeeId: actor.emp_code,
      moduleKey: 'ai_tools',
      moduleName: 'AI-powered tools',
      actionType: 'UPLOAD',
      description: `Scanned document (${parsed.documentType || scanMode || 'Document'}) via AI Scanner`,
      ipAddress: ip,
    });

    return res.json(parsed);
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : 'Failed to scan and extract document.';
    return res.status(500).json({ error: errMsg });
  }
};
