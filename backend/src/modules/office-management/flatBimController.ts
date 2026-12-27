import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import express from 'express';
import { pool, ensureDatabaseReady, nowIso } from '../../config/database.ts';
import { DATA_DIR } from '../../config/env.ts';
import { getGeminiClient } from '../../services/geminiService.ts';
import { recordUserActivity } from '../../utils/activityLogger.ts';
import { getClientIp } from '../../utils/crypto.ts';

export type MEPEALayerKey = 'A' | 'M' | 'E' | 'P' | 'E2';
export type MEPEADiscipline =
  | 'Architectural'
  | 'Electrical'
  | 'Plumbing'
  | 'Mechanical / HVAC'
  | 'Electronics and Fire Safety';

const DISCIPLINE_TO_LAYER: Record<MEPEADiscipline, MEPEALayerKey> = {
  Architectural: 'A',
  'Mechanical / HVAC': 'M',
  Electrical: 'E',
  Plumbing: 'P',
  'Electronics and Fire Safety': 'E2',
};

const VALID_DISCIPLINES = new Set<string>(Object.keys(DISCIPLINE_TO_LAYER));
const VALID_LAYERS = new Set<string>(['A', 'M', 'E', 'P', 'E2']);
const VALID_STATUSES = new Set<string>(['Pending', 'In Progress', 'Installed']);
const ALLOWED_EXTS = new Set(['.pdf', '.png', '.jpg', '.jpeg', '.webp', '.dxf', '.json', '.ifc', '.dwg']);

const FLAT_DRAWINGS_ROOT = path.resolve(DATA_DIR, 'uploads', 'drawings', 'flats');

export interface FlatDrawingGeneratedComponent {
  id: string;
  layer: MEPEALayerKey;
  kind: string;
  name: string;
  room: string;
  xPct: number; // 0..1 normalized within flat width (left -> right)
  zPct: number; // 0..1 normalized within flat depth (back -> front)
  yMeters: number; // elevation inside flat (0..3.0m)
  widthM: number;
  depthM: number;
  heightM: number;
  material: string;
  spec: string;
  boqCode: string;
  qty: number;
  unit: string;
  unitRateInr: number;
  subtype?: string;
  pathPoints?: Array<{ xPct: number; zPct: number; yMeters: number }>;
  source: 'AI-Drawing';
  drawingId: string;
}

const FLAT_DRAWING_STATUS = 'FlatMEPEA-Analyzed';
const STATUS_META_KEY = 'FLAT_COMPONENT_STATUSES';

export async function ensureFlatBimTables(): Promise<void> {
  await ensureDatabaseReady();
  await fs.mkdir(FLAT_DRAWINGS_ROOT, { recursive: true });
}

function safeSegment(value: string, fallback = 'default'): string {
  const cleaned = String(value || fallback)
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 64);
  return cleaned || fallback;
}

function clamp(num: number, min: number, max: number): number {
  if (!Number.isFinite(num)) return min;
  return Math.max(min, Math.min(max, num));
}

function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string') return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

interface FlatDrawingPayload {
  kind: 'FLAT_MEPEA';
  floorId: string;
  floorNumber: number;
  flatId: string;
  flatNumber: string;
  layerKey: MEPEALayerKey;
  summary: string;
  assumptions: string[];
  warnings: string[];
  components: FlatDrawingGeneratedComponent[];
}

function mapDrawingRow(row: Record<string, any>) {
  const meta = safeJsonParse<Partial<FlatDrawingPayload>>(row.parsed_summary_json, {});
  const discipline = String(row.discipline || 'Architectural') as MEPEADiscipline;
  return {
    id: String(row.id),
    projectId: String(row.project_id),
    floorId: String(meta.floorId || ''),
    floorNumber: Number(meta.floorNumber ?? 0),
    flatId: String(meta.flatId || ''),
    flatNumber: String(meta.flatNumber || ''),
    discipline,
    layerKey: (meta.layerKey && VALID_LAYERS.has(meta.layerKey)
      ? meta.layerKey
      : DISCIPLINE_TO_LAYER[discipline] || 'A') as MEPEALayerKey,
    fileName: String(row.file_name),
    mimeType: String(row.mime_type || 'application/octet-stream'),
    fileSizeBytes: Number(row.file_size_bytes || 0),
    revision: String(row.revision || 'Rev 01'),
    analysisStatus: String(row.analysis_status || FLAT_DRAWING_STATUS),
    summary: String(meta.summary || ''),
    assumptions: Array.isArray(meta.assumptions) ? meta.assumptions : [],
    warnings: Array.isArray(meta.warnings) ? meta.warnings : [],
    components: Array.isArray(meta.components) ? meta.components : [],
    uploadedBy: String(row.uploaded_by || 'System'),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    hasFile: Boolean(row.stored_path),
  };
}

function defaultRateForLayer(layer: MEPEALayerKey, kind: string): number {
  const k = kind.toLowerCase();
  if (layer === 'A') {
    if (k.includes('door')) return 14500;
    if (k.includes('window')) return 9800;
    if (k.includes('partition') || k.includes('wall')) return 1350;
    return 1850;
  }
  if (layer === 'M') {
    if (k.includes('ac') || k.includes('split') || k.includes('hvac')) return 44000;
    if (k.includes('duct')) return 1650;
    if (k.includes('exhaust')) return 3600;
    return 8500;
  }
  if (layer === 'E') {
    if (k.includes('mdb') || k.includes('db') || k.includes('panel')) return 12500;
    if (k.includes('fan')) return 3200;
    if (k.includes('light') || k.includes('led')) return 680;
    if (k.includes('conduit') || k.includes('wire')) return 210;
    if (k.includes('socket') || k.includes('switch')) return 450;
    return 1200;
  }
  if (layer === 'P') {
    if (k.includes('wc') || k.includes('toilet')) return 12000;
    if (k.includes('basin') || k.includes('sink')) return 6500;
    if (k.includes('pipe') || k.includes('line')) return 480;
    if (k.includes('sprinkler')) return 1150;
    return 2400;
  }
  if (k.includes('cctv')) return 4800;
  if (k.includes('wifi') || k.includes('ap')) return 5200;
  if (k.includes('smoke') || k.includes('sensor')) return 1450;
  if (k.includes('extinguisher')) return 2600;
  if (k.includes('exit')) return 1850;
  return 2200;
}

function normalizeExtractedComponents(
  rawList: unknown,
  drawingId: string,
  flatNumber: string,
  expectedLayer: MEPEALayerKey
): FlatDrawingGeneratedComponent[] {
  if (!Array.isArray(rawList)) return [];
  const out: FlatDrawingGeneratedComponent[] = [];
  rawList.slice(0, 60).forEach((item: any, idx: number) => {
    if (!item || typeof item !== 'object') return;
    const rawLayer = String(item.layer || expectedLayer).toUpperCase();
    const layer = (VALID_LAYERS.has(rawLayer) ? rawLayer : expectedLayer) as MEPEALayerKey;
    const name = String(item.name || `${layer} Component ${idx + 1}`).trim().slice(0, 90);
    const kind = String(item.kind || 'fixture').trim().slice(0, 40);
    const room = String(item.room || 'Living / Dining').trim().slice(0, 50);
    const xPct = clamp(Number(item.xPct ?? 0.5), 0.04, 0.96);
    const zPct = clamp(Number(item.zPct ?? 0.5), 0.04, 0.96);
    const yMeters = clamp(Number(item.yMeters ?? (layer === 'E' || layer === 'M' || layer === 'E2' ? 2.55 : layer === 'P' ? 0.65 : 1.05)), 0.05, 3.0);
    const widthM = clamp(Number(item.widthM ?? 0.45), 0.08, 10);
    const depthM = clamp(Number(item.depthM ?? 0.35), 0.08, 10);
    const heightM = clamp(Number(item.heightM ?? 0.3), 0.06, 3.0);
    const qty = Math.max(1, Math.min(500, Math.round(Number(item.qty ?? 1) || 1)));
    const unit = String(item.unit || (kind.includes('pipe') || kind.includes('duct') || kind.includes('conduit') ? 'm' : 'Nos')).slice(0, 12);
    const unitRateInr = Math.max(50, Math.round(Number(item.unitRateInr ?? defaultRateForLayer(layer, kind)) || defaultRateForLayer(layer, kind)));
    const pathPoints = Array.isArray(item.pathPoints)
      ? item.pathPoints
          .slice(0, 16)
          .filter((p: any) => p && Number.isFinite(Number(p.xPct)) && Number.isFinite(Number(p.zPct)))
          .map((p: any) => ({
            xPct: clamp(Number(p.xPct), 0.03, 0.97),
            zPct: clamp(Number(p.zPct), 0.03, 0.97),
            yMeters: clamp(Number(p.yMeters ?? yMeters), 0.05, 3.0),
          }))
      : undefined;

    out.push({
      id: `${layer}-F${safeSegment(flatNumber)}-${drawingId.slice(-6)}-${String(idx + 1).padStart(2, '0')}`,
      layer,
      kind,
      name,
      room,
      xPct,
      zPct,
      yMeters,
      widthM,
      depthM,
      heightM,
      material: String(item.material || 'Standard Construction Grade').slice(0, 60),
      spec: String(item.spec || `Extracted from drawing for Flat ${flatNumber}`).slice(0, 140),
      boqCode: String(item.boqCode || `BOQ-${layer}-${String(idx + 1).padStart(3, '0')}`).slice(0, 24),
      qty,
      unit,
      unitRateInr,
      subtype: item.subtype ? String(item.subtype).slice(0, 24) : undefined,
      pathPoints: pathPoints && pathPoints.length >= 2 ? pathPoints : undefined,
      source: 'AI-Drawing',
      drawingId,
    });
  });
  return out;
}

const FLAT_MEPEA_JSON_SCHEMA = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    assumptions: { type: 'array', items: { type: 'string' } },
    warnings: { type: 'array', items: { type: 'string' } },
    components: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          layer: { type: 'string', enum: ['A', 'M', 'E', 'P', 'E2'] },
          kind: { type: 'string' },
          subtype: { type: 'string' },
          name: { type: 'string' },
          room: { type: 'string' },
          xPct: { type: 'number' },
          zPct: { type: 'number' },
          yMeters: { type: 'number' },
          widthM: { type: 'number' },
          depthM: { type: 'number' },
          heightM: { type: 'number' },
          material: { type: 'string' },
          spec: { type: 'string' },
          boqCode: { type: 'string' },
          qty: { type: 'number' },
          unit: { type: 'string' },
          unitRateInr: { type: 'number' },
          pathPoints: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                xPct: { type: 'number' },
                zPct: { type: 'number' },
                yMeters: { type: 'number' },
              },
              required: ['xPct', 'zPct', 'yMeters'],
            },
          },
        },
        required: ['layer', 'kind', 'name', 'room', 'xPct', 'zPct', 'yMeters', 'qty', 'unit'],
      },
    },
  },
  required: ['summary', 'components'],
};

function extractInteractionText(interaction: any): string {
  const outputs = interaction?.outputs;
  if (Array.isArray(outputs)) {
    const texts: string[] = [];
    for (const part of outputs) {
      if (part?.type === 'text' && typeof part.text === 'string') {
        texts.push(part.text);
      }
    }
    if (texts.length > 0) return texts.join('\n').trim();
  }
  if (typeof interaction?.output_text === 'string') return interaction.output_text.trim();
  if (typeof interaction?.text === 'string') return interaction.text.trim();
  return '';
}

function parseDxfPreviewText(buffer: Buffer): string {
  const text = buffer.toString('utf8');
  const lines = text.split(/\r?\n/);
  const labels: string[] = [];
  const layers = new Set<string>();
  let entityCount = 0;
  for (let i = 0; i + 1 < lines.length && i < 12000; i += 2) {
    const code = lines[i].trim();
    const val = lines[i + 1].trim();
    if (code === '0' && ['LINE', 'LWPOLYLINE', 'POLYLINE', 'CIRCLE', 'INSERT', 'TEXT', 'MTEXT'].includes(val)) {
      entityCount++;
    } else if (code === '8' && val && layers.size < 40) {
      layers.add(val);
    } else if ((code === '1' || code === '2') && val && val.length >= 2 && val.length <= 50 && labels.length < 80) {
      if (!/^[0-9.,\-+]+$/.test(val)) labels.push(val);
    }
  }
  return [
    `DXF summary: ${entityCount} CAD entities.`,
    `Layers: ${Array.from(layers).join(', ') || '0'}.`,
    `Text/Block labels: ${Array.from(new Set(labels)).slice(0, 60).join(', ') || 'None'}.`,
  ].join('\n');
}

export const listFlatBimData: express.RequestHandler = async (req, res) => {
  try {
    await ensureFlatBimTables();
    const projectId = String(req.params.projectId || '').trim();
    if (!projectId) {
      return res.status(400).json({ error: 'projectId is required.' });
    }
    const floorId = req.query.floorId ? String(req.query.floorId) : null;
    const flatId = req.query.flatId ? String(req.query.flatId) : null;

    const [drawingsRes, statusRes] = await Promise.all([
      pool.query(
        'SELECT * FROM uploaded_drawings WHERE project_id = $1 AND analysis_status = $2 ORDER BY updated_at DESC',
        [projectId, FLAT_DRAWING_STATUS]
      ),
      pool.query(
        'SELECT meta_value_json FROM model_metadata WHERE project_id = $1 AND meta_key = $2 LIMIT 1',
        [projectId, STATUS_META_KEY]
      ),
    ]);

    let drawings = drawingsRes.rows.map(mapDrawingRow);
    if (floorId) drawings = drawings.filter((d) => d.floorId === floorId);
    if (flatId) drawings = drawings.filter((d) => d.flatId === flatId);

    const rawStatusMap = safeJsonParse<
      Record<string, { status: string; note: string; updatedAt: string; updatedBy: string }>
    >(statusRes.rows[0]?.meta_value_json, {});

    const componentStatuses: Record<string, { status: string; note: string; updatedAt: string; updatedBy: string }> = {};
    for (const [k, v] of Object.entries(rawStatusMap || {})) {
      const [sFloor, sFlat] = k.split('::');
      if (floorId && sFloor !== floorId) continue;
      if (flatId && sFlat !== flatId) continue;
      componentStatuses[k] = v;
    }

    return res.json({
      drawings,
      componentStatuses,
    });
  } catch (err: unknown) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed loading flat-wise BIM drawings.',
    });
  }
};

export const analyzeFlatDrawingUpload: express.RequestHandler = async (req, res) => {
  try {
    await ensureFlatBimTables();
    const projectId = String(req.params.projectId || '').trim();
    const floorId = String(req.body?.floorId || '').trim();
    const floorNumber = Number(req.body?.floorNumber ?? 0);
    const flatId = String(req.body?.flatId || '').trim();
    const flatNumber = String(req.body?.flatNumber || '').trim();
    const disciplineRaw = String(req.body?.discipline || '').trim();
    const revision = String(req.body?.revision || 'Rev 01').trim().slice(0, 24);
    const widthM = clamp(Number(req.body?.widthM ?? 12), 5, 40);
    const depthM = clamp(Number(req.body?.depthM ?? 10.5), 5, 40);
    const file = (req as express.Request & { file?: Express.Multer.File }).file;

    if (!projectId || !floorId || !flatId || !flatNumber) {
      return res.status(400).json({ error: 'projectId, floorId, flatId, and flatNumber are required.' });
    }
    if (!VALID_DISCIPLINES.has(disciplineRaw)) {
      return res.status(400).json({
        error: 'discipline must be one of Architectural, Electrical, Plumbing, Mechanical / HVAC, or Electronics and Fire Safety.',
      });
    }
    if (!file) {
      return res.status(400).json({ error: 'Please upload a drawing file.' });
    }

    const discipline = disciplineRaw as MEPEADiscipline;
    const expectedLayer = DISCIPLINE_TO_LAYER[discipline];
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_EXTS.has(ext)) {
      return res.status(400).json({
        error: `Unsupported file format (${ext || 'unknown'}). Allowed: PDF, PNG, JPG, WEBP, DXF, JSON, IFC, DWG.`,
      });
    }

    const drawingId = `FDRW-${safeSegment(flatNumber)}-${expectedLayer}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const safeFileName = path.basename(file.originalname).replace(/[^a-zA-Z0-9._-]/g, '_');
    const targetDir = path.resolve(FLAT_DRAWINGS_ROOT, safeSegment(projectId), safeSegment(flatId));
    await fs.mkdir(targetDir, { recursive: true });
    const storedPath = path.resolve(targetDir, `${drawingId}_${safeFileName}`);
    if (!storedPath.startsWith(FLAT_DRAWINGS_ROOT + path.sep)) {
      return res.status(400).json({ error: 'Invalid upload path.' });
    }

    let summary = '';
    let assumptions: string[] = [];
    let warnings: string[] = [];
    let components: FlatDrawingGeneratedComponent[] = [];
    const projCheck = await pool.query('SELECT id FROM projects WHERE id = $1 LIMIT 1', [projectId]);
    if (!projCheck.rows[0]) {
      return res.status(404).json({ error: `Project "${projectId}" not found in database.` });
    }

    if (ext === '.json') {
      const parsed = safeJsonParse<any>(file.buffer.toString('utf8'), null);
      if (!parsed || !Array.isArray(parsed.components)) {
        return res.status(400).json({
          error: 'JSON drawing file must include a "components" array.',
        });
      }
      components = normalizeExtractedComponents(parsed.components, drawingId, flatNumber, expectedLayer);
      summary = String(parsed.summary || `Imported ${components.length} ${discipline} BIM components for Flat ${flatNumber}.`);
      assumptions = Array.isArray(parsed.assumptions) ? parsed.assumptions.map(String) : [];
      warnings = Array.isArray(parsed.warnings) ? parsed.warnings.map(String) : [];
    } else if (ext === '.dwg' || ext === '.ifc') {
      return res.status(422).json({
        error: `Direct AI extraction for binary ${ext.toUpperCase()} is not supported yet. Please export the ${discipline} sheet for Flat ${flatNumber} as PDF, PNG/JPG, DXF, or structured JSON.`,
      });
    } else {
      const client = getGeminiClient();
      if (!client) {
        return res.status(503).json({
          error: 'AI drawing analysis is unavailable because GEMINI_API_KEY is not configured on the server.',
        });
      }

      const instructionPrompt = [
        `You are a senior BIM & MEP engineer analyzing an uploaded "${discipline}" engineering drawing for Flat ${flatNumber} (Floor ${floorNumber}).`,
        `This flat interior footprint is ${widthM.toFixed(1)}m (width, X axis: xPct 0.0=left to 1.0=right) by ${depthM.toFixed(1)}m (depth, Z axis: zPct 0.0=back/north to 1.0=front/south), ceiling height 3.0m (yMeters 0.0=floor to 3.0=ceiling).`,
        `Extract concrete, realistic 3D BIM components for ONLY this flat and ONLY layer "${expectedLayer}" (${discipline}).`,
        'Return 6 to 28 components faithfully matching symbols, fixtures, walls, doors, windows, AC units, ducts, LED lights, ceiling fans, DB panels, switchboards, conduits, pipes, sanitary fixtures, smoke detectors, Wi-Fi APs, CCTV cameras, fire extinguishers, or exit signs visible in the drawing.',
        'For linear runs (pipes, ducts, conduits, partition walls), include pathPoints with 2-5 normalized points [{xPct, zPct, yMeters}].',
        'For kind, use concise descriptive identifiers such as: partition, door, window, ac_split, duct, exhaust, mdb, led_light, ceiling_fan, switchboard, socket, conduit, pipe_cw, pipe_hw, pipe_drain, pipe_fire, wc, basin, sprinkler, wifi_ap, smoke_detector, cctv, alarm, extinguisher, exit_sign.',
        'For subtype on pipes use: cw | hw | drain | fire. Provide realistic INR unit rates in unitRateInr, realistic quantities in qty, and explicit assumptions/warnings if scale or labels are unclear.',
        'Never invent components for other flats or penthouses.',
      ].join(' ');

      const inputParts: any[] = [{ type: 'text', text: instructionPrompt }];

      if (ext === '.dxf') {
        inputParts.push({ type: 'text', text: parseDxfPreviewText(file.buffer) });
      } else if (ext === '.pdf') {
        inputParts.push({
          type: 'document',
          mime_type: 'application/pdf',
          data: file.buffer.toString('base64'),
        });
      } else {
        const mimeMap: Record<string, string> = {
          '.png': 'image/png',
          '.jpg': 'image/jpeg',
          '.jpeg': 'image/jpeg',
          '.webp': 'image/webp',
        };
        inputParts.push({
          type: 'image',
          mime_type: mimeMap[ext] || file.mimetype || 'image/png',
          data: file.buffer.toString('base64'),
        });
      }

      try {
        const interaction = await (client as any).interactions.create({
          model: 'gemini-helium',
          input: inputParts,
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: FLAT_MEPEA_JSON_SCHEMA,
          },
        });
        const textOut = extractInteractionText(interaction);
        if (!textOut) {
          throw new Error('Empty response returned by Gemini drawing analyzer.');
        }
        const parsed = JSON.parse(textOut) as any;
        components = normalizeExtractedComponents(parsed.components, drawingId, flatNumber, expectedLayer);
        summary = String(
          parsed.summary || `Analyzed ${file.originalname} and mapped ${components.length} ${discipline} items into Flat ${flatNumber}.`
        );
        assumptions = Array.isArray(parsed.assumptions) ? parsed.assumptions.map(String) : [];
        warnings = Array.isArray(parsed.warnings) ? parsed.warnings.map(String) : [];
      } catch (aiErr: unknown) {
        return res.status(502).json({
          error:
            aiErr instanceof Error
              ? `AI drawing analysis failed: ${aiErr.message}`
              : 'AI drawing analysis failed upstream.',
        });
      }
    }

    await fs.writeFile(storedPath, file.buffer);
    const now = nowIso();
    const actor = req.auth!.user;
    const payload: FlatDrawingPayload = {
      kind: 'FLAT_MEPEA',
      floorId,
      floorNumber,
      flatId,
      flatNumber,
      layerKey: expectedLayer,
      summary,
      assumptions,
      warnings,
      components,
    };

    await pool.query(
      `
        INSERT INTO uploaded_drawings (
          id, project_id, drawing_code, title, discipline,
          file_format, file_name, stored_path, mime_type,
          file_size_bytes, revision, analysis_status,
          parsed_summary_json, uploaded_by, created_at, updated_at
        ) VALUES (
          $1, $2, $3, $4, $5,
          $6, $7, $8, $9,
          $10, $11, $12,
          $13, $14, $15, $16
        )
      `,
      [
        drawingId,
        projectId,
        drawingId,
        `Flat ${flatNumber} — ${discipline}`,
        discipline,
        ext.replace(/^\./, '').toUpperCase() || 'FILE',
        safeFileName,
        storedPath,
        file.mimetype || 'application/octet-stream',
        file.size,
        revision,
        FLAT_DRAWING_STATUS,
        JSON.stringify(payload),
        actor.full_name || actor.username,
        now,
        now,
      ]
    );

    await recordUserActivity({
      userId: actor.id,
      username: actor.username,
      userName: actor.full_name,
      employeeId: actor.emp_code,
      moduleKey: 'engineering',
      moduleName: 'Engineering & Technical',
      actionType: 'CREATE',
      description: `Uploaded & analyzed ${discipline} drawing "${safeFileName}" for Flat ${flatNumber} (${components.length} 3D components).`,
      projectId,
      recordId: drawingId,
      ipAddress: getClientIp(req),
    });

    const rowRes = await pool.query('SELECT * FROM uploaded_drawings WHERE id = $1 LIMIT 1', [drawingId]);
    return res.status(201).json({
      drawing: mapDrawingRow(rowRes.rows[0]),
    });
  } catch (err: unknown) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed uploading flat drawing.',
    });
  }
};

export const getFlatDrawingFile: express.RequestHandler = async (req, res) => {
  try {
    await ensureFlatBimTables();
    const projectId = String(req.params.projectId || '').trim();
    const drawingId = String(req.params.drawingId || '').trim();
    const rowRes = await pool.query(
      'SELECT file_name, stored_path, mime_type FROM uploaded_drawings WHERE id = $1 AND project_id = $2 AND analysis_status = $3 LIMIT 1',
      [drawingId, projectId, FLAT_DRAWING_STATUS]
    );
    const row = rowRes.rows[0];
    if (!row || !row.stored_path) {
      return res.status(404).json({ error: 'Drawing file not found.' });
    }
    const resolved = path.resolve(String(row.stored_path));
    if (!resolved.startsWith(FLAT_DRAWINGS_ROOT + path.sep)) {
      return res.status(403).json({ error: 'Forbidden path.' });
    }
    const data = await fs.readFile(resolved);
    res.setHeader('Content-Type', String(row.mime_type || 'application/octet-stream'));
    res.setHeader('Content-Disposition', `inline; filename="${safeSegment(path.parse(String(row.file_name)).name)}${path.extname(String(row.file_name))}"`);
    return res.send(data);
  } catch (err: unknown) {
    return res.status(404).json({ error: err instanceof Error ? err.message : 'File unavailable.' });
  }
};

export const deleteFlatDrawing: express.RequestHandler = async (req, res) => {
  try {
    await ensureFlatBimTables();
    const projectId = String(req.params.projectId || '').trim();
    const drawingId = String(req.params.drawingId || '').trim();
    const existing = await pool.query(
      'SELECT id, stored_path FROM uploaded_drawings WHERE id = $1 AND project_id = $2 AND analysis_status = $3 LIMIT 1',
      [drawingId, projectId, FLAT_DRAWING_STATUS]
    );
    const row = existing.rows[0];
    if (!row) {
      return res.status(404).json({ error: 'Drawing not found.' });
    }
    await pool.query('DELETE FROM uploaded_drawings WHERE id = $1 AND project_id = $2', [drawingId, projectId]);
    if (row.stored_path) {
      const resolved = path.resolve(String(row.stored_path));
      if (resolved.startsWith(FLAT_DRAWINGS_ROOT + path.sep)) {
        await fs.unlink(resolved).catch(() => {});
      }
    }
    return res.json({ deleted: true, id: drawingId });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed deleting flat drawing.' });
  }
};

export const updateFlatComponentStatus: express.RequestHandler = async (req, res) => {
  try {
    await ensureFlatBimTables();
    const projectId = String(req.params.projectId || '').trim();
    const { floorId, flatId, componentId, status, note } = req.body as {
      floorId?: string;
      flatId?: string;
      componentId?: string;
      status?: string;
      note?: string;
    };
    if (!projectId || !floorId || !flatId || !componentId || !status) {
      return res.status(400).json({ error: 'projectId, floorId, flatId, componentId, and status are required.' });
    }
    if (!VALID_STATUSES.has(status)) {
      return res.status(400).json({ error: 'status must be Pending, In Progress, or Installed.' });
    }
    const projCheck = await pool.query('SELECT id, code, name FROM projects WHERE id = $1 LIMIT 1', [projectId]);
    if (!projCheck.rows[0]) {
      return res.status(404).json({ error: `Project "${projectId}" not found.` });
    }

    const actor = req.auth!.user;
    const now = nowIso();
    const modelId = `BIM-${projectId}`;

    // Ensure parent bim_models row exists before upserting model_metadata
    await pool.query(
      `
        INSERT INTO bim_models (id, project_id, model_code, name, created_by, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $6)
        ON CONFLICT (id) DO NOTHING
      `,
      [
        modelId,
        projectId,
        `MOD-${projCheck.rows[0].code || projectId}`,
        `${projCheck.rows[0].name} 3D Master Model`,
        actor.full_name || actor.username,
        now,
      ]
    );

    const existingMeta = await pool.query(
      'SELECT meta_value_json FROM model_metadata WHERE bim_model_id = $1 AND meta_key = $2 LIMIT 1',
      [modelId, STATUS_META_KEY]
    );
    const statusMap = safeJsonParse<
      Record<string, { status: string; note: string; updatedAt: string; updatedBy: string }>
    >(existingMeta.rows[0]?.meta_value_json, {});

    const key = `${floorId}::${flatId}::${componentId}`;
    const entry = {
      status,
      note: String(note || '').slice(0, 240),
      updatedBy: actor.full_name || actor.username,
      updatedAt: now,
    };
    statusMap[key] = entry;

    await pool.query(
      `
        INSERT INTO model_metadata (id, project_id, bim_model_id, meta_key, meta_category, meta_value_json, updated_at)
        VALUES ($1, $2, $3, $4, 'FlatComponentStatuses', $5, $6)
        ON CONFLICT (bim_model_id, meta_key)
        DO UPDATE SET meta_value_json = EXCLUDED.meta_value_json, updated_at = EXCLUDED.updated_at
      `,
      [`META-${modelId}-FLATST`, projectId, modelId, STATUS_META_KEY, JSON.stringify(statusMap), now]
    );

    return res.json({
      key,
      ...entry,
    });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed updating component status.' });
  }
};
