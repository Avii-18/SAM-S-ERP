import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Copy,
  Download,
  FileSpreadsheet,
  Loader2,
  RotateCw,
  ScanLine,
  StopCircle,
  Upload,
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { apiFetch } from '../../services/api';
import { exportToExcel } from '../../utils/formatters';

type ScanPreset = 'original' | 'bw' | 'grayscale' | 'boost';

interface ScanResult {
  documentType: string;
  summary: string;
  extractedFields: Array<{ label: string; value: string }>;
  lineItems: Array<{ description: string; quantity: string; unit: string; rateOrAmount: string }>;
  rawText: string;
  complianceFlags: string[];
}

export const ScannerTool: React.FC = () => {
  const { activeProject } = useERP();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [scanMode, setScanMode] = useState<string>('GST Tax Invoice / Vendor Bill');
  const [preset, setPreset] = useState<ScanPreset>('bw');
  const [rotationDeg, setRotationDeg] = useState<number>(0);
  const [contrast, setContrast] = useState<number>(125);
  const [brightness, setBrightness] = useState<number>(105);

  const [rawFileName, setRawFileName] = useState<string>('');
  const [rawMimeType, setRawMimeType] = useState<string>('');
  const [rawDataUrl, setRawDataUrl] = useState<string>('');
  const [rawPdfBase64, setRawPdfBase64] = useState<string>('');
  const [enhancedDataUrl, setEnhancedDataUrl] = useState<string>('');

  const [scanning, setScanning] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);

  // Stop camera cleanly on unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  // Re-render enhanced scan canvas when image or filters change
  useEffect(() => {
    if (!rawDataUrl || !rawMimeType.startsWith('image/')) {
      setEnhancedDataUrl('');
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      const swapDims = rotationDeg % 180 !== 0;
      const w = swapDims ? img.height : img.width;
      const h = swapDims ? img.width : img.height;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      let filterStr = `contrast(${contrast}%) brightness(${brightness}%)`;
      if (preset === 'original') filterStr = 'none';
      else if (preset === 'grayscale') filterStr = `grayscale(100%) contrast(${contrast}%) brightness(${brightness}%)`;
      else if (preset === 'bw') filterStr = `grayscale(100%) contrast(${Math.max(150, contrast + 40)}%) brightness(${brightness}%)`;
      else if (preset === 'boost') filterStr = `saturate(130%) contrast(${contrast}%) brightness(${brightness}%)`;

      ctx.filter = filterStr;
      ctx.translate(w / 2, h / 2);
      ctx.rotate((rotationDeg * Math.PI) / 180);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      setEnhancedDataUrl(canvas.toDataURL('image/png'));
    };
    img.src = rawDataUrl;
    return () => {
      cancelled = true;
    };
  }, [rawDataUrl, rawMimeType, preset, rotationDeg, contrast, brightness]);

  const startCamera = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch {
      setError('Camera access was denied or no camera device was detected. You can upload an image or PDF scan directly.');
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const captureFrame = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/png');
    setRawFileName(`Camera_Scan_${Date.now()}.png`);
    setRawMimeType('image/png');
    setRawDataUrl(dataUrl);
    setRawPdfBase64('');
    stopCamera();
    setNotice('Captured camera frame. Adjust scan contrast or run AI OCR.');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setNotice(null);
    setResult(null);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      setRawFileName(file.name);
      setRawMimeType(file.type || 'image/png');
      if (file.type === 'application/pdf') {
        setRawDataUrl('');
        setRawPdfBase64(base64);
      } else {
        setRawDataUrl(dataUrl);
        setRawPdfBase64('');
      }
      setRotationDeg(0);
      setNotice(`Loaded "${file.name}" for scanning.`);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleRunScan = async () => {
    const activeDataUrl = enhancedDataUrl || rawDataUrl;
    const base64Data = rawPdfBase64 || (activeDataUrl ? activeDataUrl.split(',')[1] : '');
    const mimeType = rawPdfBase64 ? 'application/pdf' : 'image/png';

    if (!base64Data) {
      setError('Please upload a document/photo or capture one using the camera first.');
      return;
    }

    setScanning(true);
    setError(null);
    setNotice(null);
    try {
      const resp = await apiFetch('/api/ai/scan-document', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          base64Data,
          mimeType,
          scanMode,
          projectContext: `Project: ${activeProject.name} (${activeProject.code}) | Location: ${activeProject.location}`,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || `Document scan failed (${resp.status})`);
      }
      setResult(data as ScanResult);
      setNotice('Completed AI OCR & structured compliance scan.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to scan document.');
    } finally {
      setScanning(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E8DFD2] dark:border-[#1C3D34]">
          <div>
            <h2 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3]">
              AI Document, Invoice, Site Slip &amp; Blueprint Scanner
            </h2>
            <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
              Scan vendor GST invoices, RMC/steel delivery challans, Aadhaar/CLRA cards, or drawing title blocks with live scan enhancement and OCR extraction.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={scanMode}
              onChange={(e) => setScanMode(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold outline-none"
            >
              <option value="GST Tax Invoice / Vendor Bill">GST Tax Invoice / Vendor Bill</option>
              <option value="Delivery Challan / Material GRN Slip">Delivery Challan / GRN Slip</option>
              <option value="Drawing Title Block & Revision OCR">Drawing Title Block &amp; Revision</option>
              <option value="General OCR & Structured Extraction">General OCR &amp; Compliance Scan</option>
            </select>

            {!cameraActive ? (
              <button
                type="button"
                onClick={startCamera}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Camera Scan</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={stopCamera}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#DC5555] text-white text-xs font-semibold"
              >
                <StopCircle className="w-3.5 h-3.5" />
                <span>Stop Camera</span>
              </button>
            )}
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

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Controls & Upload */}
          <div className="lg:col-span-5 space-y-3">
            {cameraActive ? (
              <div className="space-y-2">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full rounded-xl border border-[#E8DFD2] dark:border-[#1C3D34] bg-black"
                />
                <button
                  type="button"
                  onClick={captureFrame}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold"
                >
                  <Camera className="w-4 h-4" />
                  <span>Capture Document Photo</span>
                </button>
              </div>
            ) : (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-[#D2C5B4] dark:border-[#1C3D34] hover:border-[#27865A] rounded-xl p-5 text-center cursor-pointer bg-[#F8F5EF]/40 dark:bg-[#133A2F]/50 transition"
              >
                <Upload className="w-7 h-7 mx-auto text-[#27865A] mb-2" />
                <div className="text-sm font-semibold text-[#26352F] dark:text-[#F0ECE3]">
                  {rawFileName ? rawFileName : 'Upload Document Photo or PDF to Scan'}
                </div>
                <p className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-1">
                  Invoices, Weighbridge Slips, Site Registers, or Drawings
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,.pdf"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>
            )}

            {/* Image Scan Filter Controls */}
            {rawDataUrl && (
              <div className="p-3.5 rounded-xl bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#26352F] dark:text-[#F0ECE3]">
                    Scan Image Enhancement
                  </span>
                  <button
                    type="button"
                    onClick={() => setRotationDeg((d) => (d + 90) % 360)}
                    className="flex items-center gap-1 px-2 py-1 rounded border border-[#E8DFD2] dark:border-[#1C3D34] font-semibold"
                  >
                    <RotateCw className="w-3 h-3" /> Rotate 90°
                  </button>
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  {(
                    [
                      { id: 'original', label: 'Original' },
                      { id: 'bw', label: 'B&W Scan' },
                      { id: 'grayscale', label: 'Grayscale' },
                      { id: 'boost', label: 'Color Boost' },
                    ] as Array<{ id: ScanPreset; label: string }>
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPreset(p.id)}
                      className={`py-1.5 rounded text-[11px] font-semibold border ${
                        preset === p.id
                          ? 'bg-[#062B23] text-white border-[#062B23]'
                          : 'border-[#E8DFD2] dark:border-[#1C3D34] text-[#718078] dark:text-[#9BB1A7]'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="flex justify-between text-[11px] text-[#718078] dark:text-[#9BB1A7] mb-1">
                      <span>Contrast</span>
                      <span className="font-mono">{contrast}%</span>
                    </label>
                    <input
                      type="range"
                      min={70}
                      max={200}
                      value={contrast}
                      onChange={(e) => setContrast(Number(e.target.value))}
                      className="w-full"
                    />
                  </div>
                  <div>
                    <label className="flex justify-between text-[11px] text-[#718078] dark:text-[#9BB1A7] mb-1">
                      <span>Brightness</span>
                      <span className="font-mono">{brightness}%</span>
                    </label>
                    <input
                      type="range"
                      min={70}
                      max={160}
                      value={brightness}
                      onChange={(e) => setBrightness(Number(e.target.value))}
                      className="w-full"
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={scanning || (!rawDataUrl && !rawPdfBase64)}
                onClick={handleRunScan}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#062B23] hover:bg-[#0B382D] text-white text-xs font-semibold disabled:opacity-50 transition"
              >
                {scanning ? <Loader2 className="w-4 h-4 animate-spin" /> : <ScanLine className="w-4 h-4 text-[#E8C58C]" />}
                <span>{scanning ? 'Extracting OCR & Fields...' : 'Scan & Extract Data'}</span>
              </button>

              {enhancedDataUrl && (
                <a
                  href={enhancedDataUrl}
                  download={`Scanned_${rawFileName || 'document.png'}`}
                  className="flex items-center gap-1.5 px-3 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Save Scan</span>
                </a>
              )}
            </div>
          </div>

          {/* Preview Pane */}
          <div className="lg:col-span-7">
            <div className="border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl bg-[#F8F5EF]/40 dark:bg-[#061814] min-h-[290px] flex items-center justify-center p-4 overflow-hidden">
              {enhancedDataUrl || rawDataUrl ? (
                <img
                  src={enhancedDataUrl || rawDataUrl}
                  alt={rawFileName || 'Scanned preview'}
                  referrerPolicy="no-referrer"
                  className="max-h-[340px] w-auto object-contain rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-white"
                />
              ) : rawPdfBase64 ? (
                <div className="text-center space-y-2 text-xs">
                  <ScanLine className="w-10 h-10 mx-auto text-[#27865A]" />
                  <div className="font-mono font-semibold">{rawFileName}</div>
                  <p className="text-[#718078] dark:text-[#9BB1A7]">
                    PDF document ready for AI OCR &amp; compliance scanning.
                  </p>
                </div>
              ) : (
                <div className="text-center text-xs text-[#718078] dark:text-[#9BB1A7] max-w-sm">
                  Upload a bill, challan, register photo, or start your webcam to clean up the scan and extract structured fields.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* EXTRACTED OCR & COMPLIANCE OUTPUT */}
      {result && (
        <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E8DFD2] dark:border-[#1C3D34]">
            <div>
              <h3 className="font-display text-sm font-bold text-[#26352F] dark:text-[#F0ECE3]">
                Extracted Result · {result.documentType}
              </h3>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-0.5">{result.summary}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(result.rawText || '');
                  setNotice('Copied OCR text to clipboard.');
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold"
              >
                <Copy className="w-3.5 h-3.5" /> Copy OCR Text
              </button>
              <button
                type="button"
                onClick={() =>
                  exportToExcel(
                    `${activeProject.code}_Scan_Extract.xlsx`,
                    ['Field', 'Extracted Value'],
                    [
                      ...result.extractedFields.map((f) => [f.label, f.value]),
                      ...result.lineItems.map((li) => [
                        li.description,
                        `${li.quantity} ${li.unit} (${li.rateOrAmount})`,
                      ]),
                    ],
                    'Scan_Extract'
                  )
                }
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" /> Export Excel
              </button>
            </div>
          </div>

          {result.extractedFields.length > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {result.extractedFields.map((f, i) => (
                <div
                  key={i}
                  className="p-3 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                >
                  <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">{f.label}</div>
                  <div className="font-mono text-xs font-bold text-[#26352F] dark:text-[#F0ECE3] mt-0.5 break-all">
                    {f.value}
                  </div>
                </div>
              ))}
            </div>
          )}

          {result.lineItems.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F8F5EF]/80 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] uppercase text-[#718078] dark:text-[#9BB1A7]">
                    <th className="p-2.5">Line Item Description</th>
                    <th className="p-2.5">Quantity</th>
                    <th className="p-2.5">Unit</th>
                    <th className="p-2.5 text-right">Rate / Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                  {result.lineItems.map((item, idx) => (
                    <tr key={idx}>
                      <td className="p-2.5 font-medium">{item.description}</td>
                      <td className="p-2.5 font-mono tabular-nums">{item.quantity}</td>
                      <td className="p-2.5 font-mono">{item.unit}</td>
                      <td className="p-2.5 text-right font-mono tabular-nums font-bold">
                        {item.rateOrAmount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-3.5 rounded-lg bg-[#F8F5EF]/50 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
              <div className="text-xs font-bold mb-1.5">Compliance &amp; Verification Flags</div>
              <ul className="list-disc pl-4 text-xs space-y-1 text-[#718078] dark:text-[#9BB1A7]">
                {result.complianceFlags.map((flag, idx) => (
                  <li key={idx}>{flag}</li>
                ))}
              </ul>
            </div>

            <div className="p-3.5 rounded-lg bg-[#F8F5EF]/50 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
              <div className="text-xs font-bold mb-1.5">Verbatim OCR Transcription</div>
              <pre className="text-[11px] font-mono whitespace-pre-wrap max-h-40 overflow-y-auto text-[#718078] dark:text-[#9BB1A7]">
                {result.rawText}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
