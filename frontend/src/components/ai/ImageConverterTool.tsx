import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FlipHorizontal,
  FlipVertical,
  Image as ImageIcon,
  Layers,
  RotateCw,
  Trash2,
  Upload,
} from 'lucide-react';

type OutputFormat = 'image/png' | 'image/jpeg' | 'image/webp';
type ResizePreset = 'original' | '1920' | '1600' | '1080' | '480' | 'custom';

interface QueuedImage {
  id: string;
  name: string;
  origType: string;
  origSize: number;
  origWidth: number;
  origHeight: number;
  origUrl: string;
  convertedUrl?: string;
  convertedSize?: number;
  convertedWidth?: number;
  convertedHeight?: number;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const ImageConverterTool: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [images, setImages] = useState<QueuedImage[]>([]);
  const [format, setFormat] = useState<OutputFormat>('image/webp');
  const [quality, setQuality] = useState<number>(85);
  const [resizePreset, setResizePreset] = useState<ResizePreset>('original');
  const [customWidth, setCustomWidth] = useState<number>(1600);
  const [customHeight, setCustomHeight] = useState<number>(1200);
  const [lockAspect, setLockAspect] = useState<boolean>(true);
  const [rotation, setRotation] = useState<number>(0);
  const [flipH, setFlipH] = useState<boolean>(false);
  const [flipV, setFlipV] = useState<boolean>(false);
  const [bgFill, setBgFill] = useState<string>('#FFFFFF');
  const [notice, setNotice] = useState<string | null>(null);

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const loaded: QueuedImage[] = [];
    for (const file of files) {
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.readAsDataURL(file);
      });
      const dims = await new Promise<{ w: number; h: number }>((resolve) => {
        const img = new Image();
        img.onload = () => resolve({ w: img.naturalWidth || 1200, h: img.naturalHeight || 800 });
        img.onerror = () => resolve({ w: 1200, h: 800 });
        img.src = dataUrl;
      });
      loaded.push({
        id: `IMG-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: file.name,
        origType: file.type || 'image/png',
        origSize: file.size,
        origWidth: dims.w,
        origHeight: dims.h,
        origUrl: dataUrl,
      });
    }

    setImages((prev) => [...prev, ...loaded]);
    setNotice(`Queued ${loaded.length} image(s) for conversion.`);
    e.target.value = '';
  };

  const convertSingleItem = async (item: QueuedImage): Promise<QueuedImage> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const srcW = img.naturalWidth || item.origWidth;
        const srcH = img.naturalHeight || item.origHeight;
        const rotated = rotation % 180 !== 0;
        const baseW = rotated ? srcH : srcW;
        const baseH = rotated ? srcW : srcH;

        let targetW = baseW;
        let targetH = baseH;

        if (resizePreset === '1920' || resizePreset === '1600' || resizePreset === '1080' || resizePreset === '480') {
          const maxEdge = Number(resizePreset);
          if (Math.max(baseW, baseH) > maxEdge) {
            const ratio = maxEdge / Math.max(baseW, baseH);
            targetW = Math.max(1, Math.round(baseW * ratio));
            targetH = Math.max(1, Math.round(baseH * ratio));
          }
        } else if (resizePreset === 'custom') {
          targetW = Math.max(16, customWidth || baseW);
          targetH = lockAspect
            ? Math.max(16, Math.round((targetW * baseH) / Math.max(1, baseW)))
            : Math.max(16, customHeight || baseH);
        }

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(item);
          return;
        }

        if (format === 'image/jpeg') {
          ctx.fillStyle = bgFill || '#FFFFFF';
          ctx.fillRect(0, 0, targetW, targetH);
        }

        ctx.save();
        ctx.translate(targetW / 2, targetH / 2);
        ctx.rotate((rotation * Math.PI) / 180);
        ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);

        const drawW = rotated ? targetH : targetW;
        const drawH = rotated ? targetW : targetH;
        ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
        ctx.restore();

        const dataUrl = canvas.toDataURL(format, quality / 100);
        const approxBytes = Math.round(((dataUrl.split(',')[1] || '').length * 3) / 4);

        resolve({
          ...item,
          convertedUrl: dataUrl,
          convertedSize: approxBytes,
          convertedWidth: targetW,
          convertedHeight: targetH,
        });
      };
      img.onerror = () => resolve(item);
      img.src = item.origUrl;
    });
  };

  const handleConvertAll = async () => {
    if (images.length === 0) return;
    const updated = await Promise.all(images.map(convertSingleItem));
    setImages(updated);
    const ext = format === 'image/png' ? 'PNG' : format === 'image/jpeg' ? 'JPG' : 'WEBP';
    setNotice(`Converted ${updated.length} image(s) to ${ext}.`);
  };

  const handleDownloadOne = async (item: QueuedImage) => {
    const converted = item.convertedUrl ? item : await convertSingleItem(item);
    setImages((prev) => prev.map((it) => (it.id === item.id ? converted : it)));
    if (!converted.convertedUrl) return;
    const ext = format === 'image/png' ? 'png' : format === 'image/jpeg' ? 'jpg' : 'webp';
    const baseName = item.name.replace(/\.[^.]+$/, '');
    const a = document.createElement('a');
    a.href = converted.convertedUrl;
    a.download = `${baseName}_converted.${ext}`;
    a.click();
  };

  const handleDownloadAll = async () => {
    const updated = await Promise.all(images.map(convertSingleItem));
    setImages(updated);
    const ext = format === 'image/png' ? 'png' : format === 'image/jpeg' ? 'jpg' : 'webp';
    updated.forEach((it) => {
      if (!it.convertedUrl) return;
      const baseName = it.name.replace(/\.[^.]+$/, '');
      const a = document.createElement('a');
      a.href = it.convertedUrl;
      a.download = `${baseName}_converted.${ext}`;
      a.click();
    });
    setNotice(`Downloaded ${updated.length} converted file(s).`);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E8DFD2] dark:border-[#1C3D34]">
          <div>
            <h2 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3]">
              Construction Drawing &amp; Photo Image Converter
            </h2>
            <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
              Batch convert PNG, JPG, WEBP, SVG CAD exports, and BMP site progress photos with exact resize presets, rotation, and compression.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Add Images</span>
            </button>
            <button
              type="button"
              disabled={images.length === 0}
              onClick={handleConvertAll}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#062B23] hover:bg-[#0B382D] text-white text-xs font-semibold disabled:opacity-50"
            >
              <Layers className="w-3.5 h-3.5 text-[#E8C58C]" />
              <span>Convert All ({images.length})</span>
            </button>
            <button
              type="button"
              disabled={images.length === 0}
              onClick={handleDownloadAll}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#27865A] text-white text-xs font-semibold disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download All</span>
            </button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,.svg"
            onChange={handleFilesSelected}
            className="hidden"
          />
        </div>

        {notice && (
          <div className="p-3 rounded-lg bg-[#27865A]/10 border border-[#27865A]/30 text-xs text-[#27865A] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {/* Conversion Settings Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div>
            <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
              Target Format
            </label>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as OutputFormat)}
              className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-semibold outline-none"
            >
              <option value="image/webp">WEBP (High Compression)</option>
              <option value="image/png">PNG (Lossless Blueprint / CAD)</option>
              <option value="image/jpeg">JPEG (Site Photo / DPR)</option>
            </select>
          </div>

          <div>
            <label className="flex justify-between font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
              <span>Compression Quality</span>
              <span className="font-mono tabular-nums">{quality}%</span>
            </label>
            <input
              type="range"
              min={15}
              max={100}
              value={quality}
              disabled={format === 'image/png'}
              onChange={(e) => setQuality(Number(e.target.value))}
              className="w-full mt-1.5"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
              Resize Preset
            </label>
            <select
              value={resizePreset}
              onChange={(e) => setResizePreset(e.target.value as ResizePreset)}
              className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] outline-none"
            >
              <option value="original">Keep Original Dimensions</option>
              <option value="1920">1920px Max (HD CAD Export)</option>
              <option value="1600">1600px Max (RERA Report)</option>
              <option value="1080">1080px Max (Site DPR Share)</option>
              <option value="480">480px Max (Thumbnail)</option>
              <option value="custom">Custom Width × Height</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
              Orientation &amp; Background
            </label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setRotation((r) => (r + 90) % 360)}
                className="flex items-center gap-1 px-2.5 py-2 rounded-lg bg-[#F8F5EF]/60 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                title="Rotate 90°"
              >
                <RotateCw className="w-3.5 h-3.5" /> {rotation}°
              </button>
              <button
                type="button"
                onClick={() => setFlipH((f) => !f)}
                className={`p-2 rounded-lg border ${
                  flipH
                    ? 'bg-[#062B23] text-white border-[#062B23]'
                    : 'bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-[#E8DFD2] dark:border-[#1C3D34]'
                }`}
                title="Flip Horizontal"
              >
                <FlipHorizontal className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setFlipV((f) => !f)}
                className={`p-2 rounded-lg border ${
                  flipV
                    ? 'bg-[#062B23] text-white border-[#062B23]'
                    : 'bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-[#E8DFD2] dark:border-[#1C3D34]'
                }`}
                title="Flip Vertical"
              >
                <FlipVertical className="w-3.5 h-3.5" />
              </button>
              {format === 'image/jpeg' && (
                <input
                  type="color"
                  value={bgFill}
                  onChange={(e) => setBgFill(e.target.value)}
                  title="JPEG Matte Background"
                  className="w-8 h-8 rounded cursor-pointer border border-[#E8DFD2] dark:border-[#1C3D34]"
                />
              )}
            </div>
          </div>
        </div>

        {resizePreset === 'custom' && (
          <div className="flex flex-wrap items-center gap-3 p-3 rounded-lg bg-[#F8F5EF]/50 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs">
            <label className="flex items-center gap-1.5">
              <span>Width (px):</span>
              <input
                type="number"
                value={customWidth}
                onChange={(e) => setCustomWidth(Number(e.target.value) || 800)}
                className="w-24 px-2 py-1 rounded border border-[#E8DFD2] dark:border-[#1C3D34] bg-white dark:bg-[#0D2620] font-mono"
              />
            </label>
            <label className="flex items-center gap-1.5">
              <span>Height (px):</span>
              <input
                type="number"
                disabled={lockAspect}
                value={customHeight}
                onChange={(e) => setCustomHeight(Number(e.target.value) || 600)}
                className="w-24 px-2 py-1 rounded border border-[#E8DFD2] dark:border-[#1C3D34] bg-white dark:bg-[#0D2620] font-mono disabled:opacity-50"
              />
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={lockAspect}
                onChange={(e) => setLockAspect(e.target.checked)}
              />
              <span>Lock Aspect Ratio</span>
            </label>
          </div>
        )}

        {/* Dropzone / Queue Table */}
        {images.length === 0 ? (
          <div
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-[#D2C5B4] dark:border-[#1C3D34] hover:border-[#27865A] rounded-xl p-10 text-center cursor-pointer bg-[#F8F5EF]/35 dark:bg-[#133A2F]/40 transition"
          >
            <ImageIcon className="w-9 h-9 mx-auto text-[#27865A] mb-2" />
            <div className="text-sm font-semibold text-[#26352F] dark:text-[#F0ECE3]">
              Select One or Multiple Images to Convert
            </div>
            <p className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-1">
              Supports PNG, JPG, WEBP, SVG CAD sheets, GIF, and BMP · Runs 100% locally in your browser
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F5EF]/80 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] uppercase tracking-wider text-[#718078] dark:text-[#9BB1A7]">
                  <th className="p-2.5">Preview</th>
                  <th className="p-2.5">File Name</th>
                  <th className="p-2.5">Original Size &amp; Dim</th>
                  <th className="p-2.5">Converted Size &amp; Dim</th>
                  <th className="p-2.5 text-right">Savings</th>
                  <th className="p-2.5 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                {images.map((item) => {
                  const pct =
                    item.convertedSize && item.origSize > 0
                      ? Math.round(((item.origSize - item.convertedSize) / item.origSize) * 100)
                      : null;
                  return (
                    <tr key={item.id} className="hover:bg-[#F8F5EF]/40 dark:hover:bg-[#133A2F]/60">
                      <td className="p-2.5">
                        <img
                          src={item.convertedUrl || item.origUrl}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          className="w-14 h-10 object-cover rounded border border-[#E8DFD2] dark:border-[#1C3D34] bg-white"
                        />
                      </td>
                      <td className="p-2.5 font-semibold max-w-[220px] truncate">{item.name}</td>
                      <td className="p-2.5 font-mono tabular-nums text-[#718078] dark:text-[#9BB1A7]">
                        {formatBytes(item.origSize)} · {item.origWidth}×{item.origHeight}
                      </td>
                      <td className="p-2.5 font-mono tabular-nums">
                        {item.convertedSize ? (
                          <span className="font-bold text-[#27865A]">
                            {formatBytes(item.convertedSize)} · {item.convertedWidth}×{item.convertedHeight}
                          </span>
                        ) : (
                          <span className="text-[#718078] dark:text-[#9BB1A7]">Pending</span>
                        )}
                      </td>
                      <td className="p-2.5 text-right font-mono tabular-nums font-bold">
                        {pct !== null ? (
                          <span className={pct >= 0 ? 'text-[#27865A]' : 'text-[#D69A28]'}>
                            {pct >= 0 ? `-${pct}%` : `+${Math.abs(pct)}%`}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="p-2.5 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleDownloadOne(item)}
                            className="px-2.5 py-1 rounded bg-[#062B23] text-white text-[11px] font-semibold"
                          >
                            Download
                          </button>
                          <button
                            type="button"
                            onClick={() => setImages((prev) => prev.filter((i) => i.id !== item.id))}
                            className="text-[#DC5555] hover:text-[#9A4237] p-1"
                            title="Remove"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
