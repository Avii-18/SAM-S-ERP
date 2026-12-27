import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileImage,
  FileSpreadsheet,
  GitBranch,
  Layers,
  Loader2,
  PenTool,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { apiFetch } from '../../services/api';
import { exportToExcel, formatCrores, formatINR } from '../../utils/formatters';

export interface GeneratedBOQRow {
  boqCode: string;
  isCode: string;
  description: string;
  category: string;
  discipline: string;
  unit: string;
  boqQty: number;
  rate: number;
  drawingRef?: string;
}

interface DrawingToBOQToolProps {
  generatedBOQ: GeneratedBOQRow[];
  setGeneratedBOQ: React.Dispatch<React.SetStateAction<GeneratedBOQRow[]>>;
  onSendToWBS: () => void;
}

function fileToBase64(file: File): Promise<{ base64: string; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const commaIdx = dataUrl.indexOf(',');
      const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
      resolve({ base64, dataUrl });
    };
    reader.onerror = () => reject(new Error('Failed to read uploaded file.'));
    reader.readAsDataURL(file);
  });
}

async function svgMarkupToPngDataUrl(svgMarkup: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1200;
      canvas.height = 800;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('Canvas context unavailable.'));
        return;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not rasterize SVG drawing.'));
    };
    img.src = url;
  });
}

export const DrawingToBOQTool: React.FC<DrawingToBOQToolProps> = ({
  generatedBOQ,
  setGeneratedBOQ,
  onSendToWBS,
}) => {
  const { activeProject, addBOQItem, replaceProjectBOQItems } = useERP();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [mode, setMode] = useState<'upload' | 'generate'>('upload');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Upload state
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [uploadedMimeType, setUploadedMimeType] = useState<string>('');
  const [uploadedBase64, setUploadedBase64] = useState<string>('');
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string>('');
  const [uploadedSvgText, setUploadedSvgText] = useState<string>('');
  const [qsNotes, setQsNotes] = useState<string>(
    'Typical High-Rise Floor Plate · M40/M50 RCC, Fe 550D TMT Rebar, 200mm AAC Blockwork, Gypsum Plaster & MEP Conduiting'
  );

  // Generate Drawing state
  const [drawPrompt, setDrawPrompt] = useState<string>(
    'Typical 3BHK Residential Tower Floor Plan (24m x 16m) with 4 RCC Lift/Staircase Core Shear Walls, 12 Perimeter Columns, Living/Dining, Kitchen, Utility Balcony, 3 Bedrooms, 3 Toilets, and Corridor Lobby'
  );
  const [drawingType, setDrawingType] = useState<string>('Architectural Floor Plan');
  const [lengthMeters, setLengthMeters] = useState<number>(24);
  const [widthMeters, setWidthMeters] = useState<number>(16);
  const [scale, setScale] = useState<string>('1:100');
  const [autoGenerateBOQ, setAutoGenerateBOQ] = useState<boolean>(true);
  const [blueprintInvert, setBlueprintInvert] = useState<boolean>(false);

  const [generatingDrawing, setGeneratingDrawing] = useState<boolean>(false);
  const [generatedDrawing, setGeneratedDrawing] = useState<{
    title: string;
    drawingNumber: string;
    scale: string;
    summary: string;
    svgMarkup: string;
  } | null>(null);

  // BOQ Extraction result meta
  const [extractingBOQ, setExtractingBOQ] = useState<boolean>(false);
  const [boqMeta, setBoqMeta] = useState<{
    drawingTitle: string;
    drawingRef: string;
    detectedElements: string[];
    assumptions: string[];
  } | null>(null);

  const projectContext = `Project: ${activeProject.name} (${activeProject.code}) | Location: ${activeProject.location} | BUA: ${activeProject.buaSqM} sq.m (${activeProject.buaSqFt} sq.ft) | Type: ${activeProject.type}`;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setNotice(null);

    try {
      if (file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg')) {
        const text = await file.text();
        setUploadedSvgText(text);
        setUploadedFileName(file.name);
        setUploadedMimeType('image/png');
        const pngDataUrl = await svgMarkupToPngDataUrl(text);
        setUploadedPreviewUrl(pngDataUrl);
        setUploadedBase64(pngDataUrl.split(',')[1] || '');
        setNotice(`Loaded CAD SVG "${file.name}" and prepared it for BOQ extraction.`);
      } else {
        const { base64, dataUrl } = await fileToBase64(file);
        setUploadedSvgText('');
        setUploadedFileName(file.name);
        setUploadedMimeType(file.type || 'image/png');
        setUploadedBase64(base64);
        setUploadedPreviewUrl(file.type.startsWith('image/') ? dataUrl : '');
        setNotice(`Loaded drawing "${file.name}" (${Math.round(file.size / 1024)} KB). Click "Generate BOQ from Drawing" to extract items.`);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to read drawing file.');
    }
    e.target.value = '';
  };

  const runBOQExtraction = async (params: {
    base64Data?: string;
    mimeType?: string;
    fileName?: string;
    svgText?: string;
  }) => {
    setExtractingBOQ(true);
    setError(null);
    setNotice(null);
    try {
      const resp = await apiFetch('/api/ai/drawing-to-boq', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          base64Data: params.base64Data,
          mimeType: params.mimeType,
          fileName: params.fileName,
          svgText: params.svgText,
          projectContext,
          notes: qsNotes,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || `Drawing-to-BOQ failed (${resp.status})`);
      }
      const ref = String(data.drawingRef || params.fileName || 'DWG-AI-01');
      const items: GeneratedBOQRow[] = Array.isArray(data.boqItems)
        ? data.boqItems.map((row: GeneratedBOQRow) => ({
            ...row,
            boqQty: Number(row.boqQty) || 0,
            rate: Number(row.rate) || 0,
            drawingRef: ref,
          }))
        : [];
      setGeneratedBOQ(items);
      setBoqMeta({
        drawingTitle: String(data.drawingTitle || 'Extracted Engineering Drawing BOQ'),
        drawingRef: ref,
        detectedElements: Array.isArray(data.detectedElements) ? data.detectedElements : [],
        assumptions: Array.isArray(data.assumptions) ? data.assumptions : [],
      });
      setNotice(`Generated ${items.length} Indian IS 1200 BOQ line items from drawing.`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to extract BOQ from drawing.');
    } finally {
      setExtractingBOQ(false);
    }
  };

  const handleGenerateDrawing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!drawPrompt.trim() || generatingDrawing) return;
    setGeneratingDrawing(true);
    setError(null);
    setNotice(null);

    try {
      const resp = await apiFetch('/api/ai/generate-drawing', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          prompt: drawPrompt,
          drawingType,
          lengthMeters,
          widthMeters,
          scale,
          projectContext,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || `Drawing generation failed (${resp.status})`);
      }

      const dwg = {
        title: String(data.title || 'AI Architectural Drawing'),
        drawingNumber: String(data.drawingNumber || 'DWG-AI-101'),
        scale: String(data.scale || scale),
        summary: String(data.summary || ''),
        svgMarkup: String(data.svgMarkup || ''),
      };
      setGeneratedDrawing(dwg);
      setNotice(`Generated CAD vector drawing ${dwg.drawingNumber}.`);

      if (autoGenerateBOQ && dwg.svgMarkup) {
        const pngDataUrl = await svgMarkupToPngDataUrl(dwg.svgMarkup).catch(() => '');
        await runBOQExtraction({
          base64Data: pngDataUrl ? pngDataUrl.split(',')[1] : undefined,
          mimeType: pngDataUrl ? 'image/png' : undefined,
          fileName: `${dwg.drawingNumber}.svg`,
          svgText: dwg.svgMarkup,
        });
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to generate drawing.');
    } finally {
      setGeneratingDrawing(false);
    }
  };

  const handleDownloadGeneratedSvg = () => {
    if (!generatedDrawing?.svgMarkup) return;
    const blob = new Blob([generatedDrawing.svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${generatedDrawing.drawingNumber || 'AI_Drawing'}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadGeneratedPng = async () => {
    if (!generatedDrawing?.svgMarkup) return;
    try {
      const pngDataUrl = await svgMarkupToPngDataUrl(generatedDrawing.svgMarkup);
      const a = document.createElement('a');
      a.href = pngDataUrl;
      a.download = `${generatedDrawing.drawingNumber || 'AI_Drawing'}.png`;
      a.click();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to export PNG.');
    }
  };

  const handleAppendToProjectBOQ = () => {
    if (generatedBOQ.length === 0) return;
    generatedBOQ.forEach((item) => {
      addBOQItem({
        projectId: activeProject.id,
        boqCode: item.boqCode,
        isCode: item.isCode,
        description: item.description,
        category: item.category,
        discipline: item.discipline,
        unit: item.unit,
        boqQty: item.boqQty,
        executedQty: 0,
        rate: item.rate,
        drawingRef: item.drawingRef || boqMeta?.drawingRef || 'AI-DWG',
      });
    });
    setNotice(`Appended ${generatedBOQ.length} BOQ items to ${activeProject.name} (Estimation & Commercial).`);
  };

  const handleReplaceProjectBOQ = () => {
    if (generatedBOQ.length === 0) return;
    replaceProjectBOQItems(
      activeProject.id,
      generatedBOQ.map((item) => ({
        projectId: activeProject.id,
        boqCode: item.boqCode,
        isCode: item.isCode,
        description: item.description,
        category: item.category,
        discipline: item.discipline,
        unit: item.unit,
        boqQty: item.boqQty,
        executedQty: 0,
        rate: item.rate,
        drawingRef: item.drawingRef || boqMeta?.drawingRef || 'AI-DWG',
      }))
    );
    setNotice(`Replaced ${activeProject.name} BOQ with ${generatedBOQ.length} extracted items.`);
  };

  const totalBoqValue = generatedBOQ.reduce((sum, item) => sum + item.boqQty * item.rate, 0);

  return (
    <div className="space-y-5">
      {/* Mode Switcher Bar */}
      <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E8DFD2] dark:border-[#1C3D34]">
          <div>
            <h2 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3]">
              Generate Engineering Drawing &amp; Drawing-to-BOQ Extractor
            </h2>
            <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
              Upload your CAD/PDF/image drawing to extract an IS 1200 Indian BOQ, or generate a scaled CAD schematic with optional auto-BOQ takeoff.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
            <button
              type="button"
              onClick={() => setMode('upload')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap ${
                mode === 'upload'
                  ? 'bg-[#062B23] text-white'
                  : 'text-[#718078] dark:text-[#9BB1A7] hover:text-[#26352F] dark:hover:text-[#F0ECE3]'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Put Drawing → Generate BOQ</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('generate')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap ${
                mode === 'generate'
                  ? 'bg-[#062B23] text-white'
                  : 'text-[#718078] dark:text-[#9BB1A7] hover:text-[#26352F] dark:hover:text-[#F0ECE3]'
              }`}
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>AI Generate Drawing (+ BOQ)</span>
            </button>
          </div>
        </div>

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

        {/* OPTION A: UPLOAD DRAWING -> BOQ */}
        {mode === 'upload' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-5 space-y-3">
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-[#D2C5B4] dark:border-[#1C3D34] hover:border-[#27865A] rounded-xl p-6 text-center cursor-pointer bg-[#F8F5EF]/40 dark:bg-[#133A2F]/50 transition"
              >
                <FileImage className="w-8 h-8 mx-auto text-[#27865A] mb-2" />
                <div className="text-sm font-semibold text-[#26352F] dark:text-[#F0ECE3]">
                  {uploadedFileName ? uploadedFileName : 'Drop or Select Your Engineering Drawing'}
                </div>
                <p className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-1">
                  Supports PNG, JPG, WEBP, SVG CAD exports, or PDF Blueprints
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,.pdf,.svg"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  QS Takeoff Notes &amp; Material Specs (Optional)
                </label>
                <textarea
                  rows={3}
                  value={qsNotes}
                  onChange={(e) => setQsNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs outline-none focus:border-[#27865A]"
                  placeholder="Specify concrete grade, wall thickness, floor height, or special finishes..."
                />
              </div>

              <button
                type="button"
                disabled={extractingBOQ || (!uploadedBase64 && !uploadedSvgText)}
                onClick={() =>
                  runBOQExtraction({
                    base64Data: uploadedBase64,
                    mimeType: uploadedMimeType,
                    fileName: uploadedFileName,
                    svgText: uploadedSvgText || undefined,
                  })
                }
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#062B23] hover:bg-[#0B382D] text-white text-xs font-semibold disabled:opacity-50 transition"
              >
                {extractingBOQ ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4 text-[#E8C58C]" />
                )}
                <span>{extractingBOQ ? 'Analyzing Drawing & Extracting BOQ...' : 'Generate BOQ from Drawing'}</span>
              </button>
            </div>

            <div className="lg:col-span-7">
              <div className="border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl bg-[#F8F5EF]/40 dark:bg-[#061814] min-h-[280px] flex items-center justify-center p-4 overflow-hidden">
                {uploadedPreviewUrl ? (
                  <img
                    src={uploadedPreviewUrl}
                    alt={uploadedFileName || 'Uploaded architectural drawing'}
                    referrerPolicy="no-referrer"
                    className="max-h-[340px] w-auto object-contain rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-white"
                  />
                ) : uploadedFileName ? (
                  <div className="text-center space-y-2">
                    <Layers className="w-10 h-10 mx-auto text-[#B99A65]" />
                    <div className="text-sm font-semibold font-mono">{uploadedFileName}</div>
                    <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                      PDF Drawing loaded and ready for Gemini multimodal BOQ extraction.
                    </p>
                  </div>
                ) : (
                  <div className="text-center text-xs text-[#718078] dark:text-[#9BB1A7] max-w-sm">
                    Upload a structural plan, architectural floor plan, or MEP schematic on the left to inspect it and extract an IS 1200 Bill of Quantities.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* OPTION B: GENERATE DRAWING (+ OPTIONAL BOQ) */}
        {mode === 'generate' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <form onSubmit={handleGenerateDrawing} className="lg:col-span-5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                    Drawing Discipline
                  </label>
                  <select
                    value={drawingType}
                    onChange={(e) => setDrawingType(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs outline-none"
                  >
                    <option value="Architectural Floor Plan">Architectural Floor Plan</option>
                    <option value="Structural Column & Beam Layout">Structural Column &amp; Beam Layout</option>
                    <option value="Foundation & Excavation Plan">Foundation &amp; Excavation Plan</option>
                    <option value="MEP & Fire Fighting Layout">MEP &amp; Fire Fighting Layout</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                    CAD Scale
                  </label>
                  <select
                    value={scale}
                    onChange={(e) => setScale(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono text-xs outline-none"
                  >
                    <option value="1:50">1:50</option>
                    <option value="1:100">1:100</option>
                    <option value="1:200">1:200</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                    Envelope Length (m)
                  </label>
                  <input
                    type="number"
                    min={4}
                    max={200}
                    value={lengthMeters}
                    onChange={(e) => setLengthMeters(Number(e.target.value) || 20)}
                    className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums text-xs outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                    Envelope Width (m)
                  </label>
                  <input
                    type="number"
                    min={4}
                    max={200}
                    value={widthMeters}
                    onChange={(e) => setWidthMeters(Number(e.target.value) || 15)}
                    className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono tabular-nums text-xs outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Architectural / Structural Prompt
                </label>
                <textarea
                  rows={4}
                  required
                  value={drawPrompt}
                  onChange={(e) => setDrawPrompt(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs outline-none focus:border-[#27865A]"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-[#26352F] dark:text-[#F0ECE3] cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoGenerateBOQ}
                  onChange={(e) => setAutoGenerateBOQ(e.target.checked)}
                  className="rounded border-[#E8DFD2]"
                />
                <span>Also generate IS 1200 BOQ automatically from this drawing</span>
              </label>

              <button
                type="submit"
                disabled={generatingDrawing || extractingBOQ}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#062B23] hover:bg-[#0B382D] text-white text-xs font-semibold disabled:opacity-50 transition"
              >
                {generatingDrawing || extractingBOQ ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <PenTool className="w-4 h-4 text-[#E8C58C]" />
                )}
                <span>
                  {generatingDrawing
                    ? 'Drafting CAD Drawing...'
                    : extractingBOQ
                    ? 'Extracting BOQ from Drawing...'
                    : autoGenerateBOQ
                    ? 'Generate Drawing & Auto-Generate BOQ'
                    : 'Generate CAD Drawing'}
                </span>
              </button>
            </form>

            <div className="lg:col-span-7 space-y-3">
              {generatedDrawing ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-[#26352F] dark:text-[#F0ECE3]">
                        {generatedDrawing.title} ·{' '}
                        <span className="font-mono text-[#27865A]">{generatedDrawing.drawingNumber}</span>
                      </div>
                      <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                        Scale {generatedDrawing.scale} · {generatedDrawing.summary}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setBlueprintInvert((v) => !v)}
                        className="px-2.5 py-1 rounded border border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] font-semibold bg-[#F8F5EF] dark:bg-[#133A2F]"
                      >
                        {blueprintInvert ? 'Paper View' : 'Blueprint View'}
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadGeneratedSvg}
                        className="flex items-center gap-1 px-2.5 py-1 rounded border border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] font-semibold"
                      >
                        <Download className="w-3 h-3" /> SVG
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadGeneratedPng}
                        className="flex items-center gap-1 px-2.5 py-1 rounded border border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] font-semibold"
                      >
                        <Download className="w-3 h-3" /> PNG
                      </button>
                      {!autoGenerateBOQ && (
                        <button
                          type="button"
                          disabled={extractingBOQ}
                          onClick={async () => {
                            const png = await svgMarkupToPngDataUrl(generatedDrawing.svgMarkup).catch(() => '');
                            await runBOQExtraction({
                              base64Data: png ? png.split(',')[1] : undefined,
                              mimeType: png ? 'image/png' : undefined,
                              fileName: `${generatedDrawing.drawingNumber}.svg`,
                              svgText: generatedDrawing.svgMarkup,
                            });
                          }}
                          className="flex items-center gap-1 px-2.5 py-1 rounded bg-[#062B23] text-white text-[11px] font-semibold"
                        >
                          <Sparkles className="w-3 h-3 text-[#E8C58C]" /> Generate BOQ
                        </button>
                      )}
                    </div>
                  </div>
                  <div
                    className={`border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden p-2 ${
                      blueprintInvert ? 'bg-[#062B23] invert hue-rotate-180' : 'bg-white'
                    }`}
                    dangerouslySetInnerHTML={{ __html: generatedDrawing.svgMarkup }}
                  />
                </>
              ) : (
                <div className="border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl bg-[#F8F5EF]/40 dark:bg-[#061814] min-h-[310px] flex items-center justify-center p-6 text-center text-xs text-[#718078] dark:text-[#9BB1A7]">
                  Enter your architectural or structural specification on the left to draft a scaled CAD vector drawing with grid lines, dimensions, and title block.
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* GENERATED BOQ RESULTS TABLE */}
      {generatedBOQ.length > 0 && (
        <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E8DFD2] dark:border-[#1C3D34]">
            <div>
              <h3 className="font-display text-sm font-bold text-[#26352F] dark:text-[#F0ECE3]">
                {boqMeta?.drawingTitle || 'Extracted Indian Construction BOQ'} ·{' '}
                <span className="font-mono text-[#27865A]">{boqMeta?.drawingRef || 'AI-DWG'}</span>
              </h3>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                {generatedBOQ.length} BOQ Line Items · Total Estimated Value:{' '}
                <span className="font-mono tabular-nums font-bold text-[#26352F] dark:text-[#F0ECE3]">
                  {formatINR(totalBoqValue)} ({formatCrores(totalBoqValue)})
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleAppendToProjectBOQ}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add to Project BOQ</span>
              </button>
              <button
                type="button"
                onClick={handleReplaceProjectBOQ}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#B99A65]/40 text-xs font-semibold text-[#B99A65] dark:text-[#D5BC9B]"
              >
                <span>Replace Project BOQ</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  exportToExcel(
                    `${activeProject.code}_Drawing_BOQ.xlsx`,
                    ['BOQ Code', 'IS Code', 'Description', 'Category', 'Discipline', 'Unit', 'Qty', 'Rate INR', 'Amount INR'],
                    generatedBOQ.map((b) => [
                      b.boqCode,
                      b.isCode,
                      b.description,
                      b.category,
                      b.discipline,
                      b.unit,
                      b.boqQty,
                      b.rate,
                      Math.round(b.boqQty * b.rate),
                    ]),
                    'Drawing_BOQ'
                  )
                }
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-[#27865A]" />
                <span>Export Excel</span>
              </button>
              <button
                type="button"
                onClick={onSendToWBS}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#062B23] hover:bg-[#0B382D] text-white text-xs font-semibold transition"
              >
                <GitBranch className="w-3.5 h-3.5 text-[#E8C58C]" />
                <span>Convert BOQ → WBS</span>
              </button>
            </div>
          </div>

          {boqMeta && (boqMeta.detectedElements.length > 0 || boqMeta.assumptions.length > 0) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
                <div className="font-semibold text-[#26352F] dark:text-[#F0ECE3] mb-1">
                  Detected Drawing Elements
                </div>
                <ul className="list-disc pl-4 space-y-0.5 text-[#718078] dark:text-[#9BB1A7]">
                  {boqMeta.detectedElements.map((el, i) => (
                    <li key={i}>{el}</li>
                  ))}
                </ul>
              </div>
              <div className="p-3 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
                <div className="font-semibold text-[#26352F] dark:text-[#F0ECE3] mb-1">
                  IS 1200 Takeoff Assumptions
                </div>
                <ul className="list-disc pl-4 space-y-0.5 text-[#718078] dark:text-[#9BB1A7]">
                  {boqMeta.assumptions.map((as, i) => (
                    <li key={i}>{as}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F5EF]/80 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">
                  <th className="p-2.5">Code</th>
                  <th className="p-2.5">IS Code</th>
                  <th className="p-2.5">Description</th>
                  <th className="p-2.5">Discipline</th>
                  <th className="p-2.5">Unit</th>
                  <th className="p-2.5 text-right">Qty</th>
                  <th className="p-2.5 text-right">Rate (₹)</th>
                  <th className="p-2.5 text-right">Amount (₹)</th>
                  <th className="p-2.5 text-center">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                {generatedBOQ.map((row, idx) => (
                  <tr key={`${row.boqCode}-${idx}`} className="hover:bg-[#F8F5EF]/40 dark:hover:bg-[#133A2F]/60">
                    <td className="p-2.5 font-mono font-semibold">{row.boqCode}</td>
                    <td className="p-2.5 font-mono text-[11px] text-[#B99A65] dark:text-[#D5BC9B]">
                      {row.isCode}
                    </td>
                    <td className="p-2.5">
                      <input
                        type="text"
                        value={row.description}
                        onChange={(e) =>
                          setGeneratedBOQ((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, description: e.target.value } : r))
                          )
                        }
                        className="w-full px-2 py-1 rounded bg-transparent border border-[#E8DFD2] dark:border-[#1C3D34] text-xs outline-none"
                      />
                    </td>
                    <td className="p-2.5 text-[#718078] dark:text-[#9BB1A7]">{row.discipline}</td>
                    <td className="p-2.5 font-mono">{row.unit}</td>
                    <td className="p-2.5 text-right">
                      <input
                        type="number"
                        value={row.boqQty}
                        onChange={(e) =>
                          setGeneratedBOQ((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, boqQty: Number(e.target.value) || 0 } : r))
                          )
                        }
                        className="w-20 px-2 py-1 rounded bg-transparent border border-[#E8DFD2] dark:border-[#1C3D34] text-right font-mono tabular-nums font-semibold outline-none"
                      />
                    </td>
                    <td className="p-2.5 text-right">
                      <input
                        type="number"
                        value={row.rate}
                        onChange={(e) =>
                          setGeneratedBOQ((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, rate: Number(e.target.value) || 0 } : r))
                          )
                        }
                        className="w-24 px-2 py-1 rounded bg-transparent border border-[#E8DFD2] dark:border-[#1C3D34] text-right font-mono tabular-nums outline-none"
                      />
                    </td>
                    <td className="p-2.5 text-right font-mono tabular-nums font-bold text-[#27865A]">
                      {formatINR(Math.round(row.boqQty * row.rate))}
                    </td>
                    <td className="p-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => setGeneratedBOQ((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-[#DC5555] hover:text-[#9A4237] p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
