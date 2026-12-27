import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Box,
  Download,
  ExternalLink,
  FileUp,
  Layers,
  Loader2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  FlatComponentStatusEntry,
  FlatDrawingRecord,
  FlatInteriorSpec,
  FlatMEPEAComponent,
  FloorLayoutSpec,
  MEPEAComponentStatus,
  MEPEADiscipline,
  MEPEALayerKey,
  Project3DConfig,
  BuildingFloor,
} from '../../types/bim3d';
import {
  MEPEA_LAYERS,
  MEPEA_LAYER_COLOR_MAP,
  buildFloorLayoutSpec,
  computeBOQForComponents,
  getComponentStatus,
  getFlatMergedComponents,
} from '../../utils/flatInteriorBuilder';
import { apiFetch } from '../../services/api';

function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(amount || 0));
}

interface FlatDrawingsAndBOQPanelProps {
  projectId: string;
  config: Project3DConfig;
  allFloors: BuildingFloor[];
  activeFloor: BuildingFloor;
  floorLayout: FloorLayoutSpec;
  activeFlat: FlatInteriorSpec;
  allDrawings: FlatDrawingRecord[];
  componentStatuses: Record<string, FlatComponentStatusEntry>;
  activeLayers: Record<MEPEALayerKey, boolean>;
  selectedComponent: FlatMEPEAComponent | null;
  onToggleLayer: (layer: MEPEALayerKey) => void;
  onSoloLayer: (layer: MEPEALayerKey) => void;
  onSetAllLayers: (on: boolean) => void;
  onDrawingAdded: (drawing: FlatDrawingRecord) => void;
  onDrawingDeleted: (drawingId: string) => void;
  onUpdateComponentStatus: (
    floorId: string,
    flatId: string,
    componentId: string,
    status: MEPEAComponentStatus
  ) => Promise<void>;
  onSelectComponent: (c: FlatMEPEAComponent) => void;
}

export const FlatDrawingsAndBOQPanel: React.FC<FlatDrawingsAndBOQPanelProps> = ({
  projectId,
  config,
  allFloors,
  activeFloor,
  floorLayout,
  activeFlat,
  allDrawings,
  componentStatuses,
  activeLayers,
  selectedComponent,
  onToggleLayer,
  onSoloLayer,
  onSetAllLayers,
  onDrawingAdded,
  onDrawingDeleted,
  onUpdateComponentStatus,
  onSelectComponent,
}) => {
  const [subTab, setSubTab] = useState<'drawings' | 'inspect' | 'boq'>('drawings');
  const lastInspectedIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (selectedComponent?.id && selectedComponent.id !== lastInspectedIdRef.current) {
      lastInspectedIdRef.current = selectedComponent.id;
      setSubTab('inspect');
    } else if (!selectedComponent) {
      lastInspectedIdRef.current = null;
    }
  }, [selectedComponent]);
  const [boqScope, setBoqScope] = useState<'flat' | 'floor' | 'building'>('flat');
  const [boqLayerFilter, setBoqLayerFilter] = useState<MEPEALayerKey | 'ALL'>('ALL');
  const [uploadingDiscipline, setUploadingDiscipline] = useState<MEPEADiscipline | null>(null);
  const [uploadError, setUploadError] = useState<string>('');
  const [uploadNotice, setUploadNotice] = useState<string>('');
  const [savingStatus, setSavingStatus] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  // Strictly ONLY drawings belonging to this exact (floorId, flatId)
  const flatDrawings = useMemo(
    () =>
      allDrawings.filter(
        (d) => d.floorId === activeFloor.id && d.flatId === activeFlat.id
      ),
    [allDrawings, activeFloor.id, activeFlat.id]
  );

  // Merged components for active flat
  const flatComponents = useMemo(
    () => getFlatMergedComponents(activeFlat, activeFloor.id, allDrawings),
    [activeFlat, activeFloor.id, allDrawings]
  );

  // Scoped components for dynamic BOQ
  const boqComponents = useMemo(() => {
    if (boqScope === 'flat') return flatComponents;
    if (boqScope === 'floor') {
      return floorLayout.flats.flatMap((fl) =>
        getFlatMergedComponents(fl, activeFloor.id, allDrawings)
      );
    }
    // Building scope: aggregate across all habitable floors (exclude Foundation & Roof)
    const habitableFloors = allFloors.filter(
      (f) => f.floorNumber >= 0 && f.floorNumber < 900
    );
    return habitableFloors.flatMap((f) => {
      const flLayout = buildFloorLayoutSpec(config, f);
      return flLayout.flats.flatMap((fl) =>
        getFlatMergedComponents(fl, f.id, allDrawings)
      );
    });
  }, [boqScope, flatComponents, floorLayout, activeFloor.id, allDrawings, allFloors, config]);

  const boqData = useMemo(
    () => computeBOQForComponents(boqComponents, componentStatuses, boqLayerFilter),
    [boqComponents, componentStatuses, boqLayerFilter]
  );

  const handleUploadFile = async (discipline: MEPEADiscipline, file: File | null) => {
    if (!file) return;
    setUploadError('');
    setUploadNotice('');
    setUploadingDiscipline(discipline);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('floorId', activeFloor.id);
      form.append('floorNumber', String(activeFloor.floorNumber));
      form.append('flatId', activeFlat.id);
      form.append('flatNumber', activeFlat.flatNumber);
      form.append('discipline', discipline);
      form.append('widthM', String(activeFlat.widthM));
      form.append('depthM', String(activeFlat.depthM));
      form.append('revision', 'Rev 01');

      const res = await apiFetch(
        `/api/bim/flats/${encodeURIComponent(projectId)}/drawings/analyze`,
        {
          method: 'POST',
          body: form,
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || `Upload failed (${res.status}).`);
      }
      if (data?.drawing) {
        onDrawingAdded(data.drawing);
        if (!activeLayers[data.drawing.layerKey as MEPEALayerKey]) {
          onToggleLayer(data.drawing.layerKey as MEPEALayerKey);
        }
        setUploadNotice(
          `Mapped ${data.drawing.components.length} ${discipline} components into Flat ${activeFlat.flatNumber}.`
        );
      }
    } catch (err: unknown) {
      setUploadError(
        err instanceof Error
          ? err.message
          : 'Failed analyzing uploaded drawing.'
      );
    } finally {
      setUploadingDiscipline(null);
      const ref = fileInputRefs.current[discipline];
      if (ref) ref.value = '';
    }
  };

  const handleDelete = async (drawingId: string) => {
    setDeletingId(drawingId);
    setUploadError('');
    try {
      const res = await apiFetch(
        `/api/bim/flats/${encodeURIComponent(projectId)}/drawings/${encodeURIComponent(drawingId)}`,
        { method: 'DELETE' }
      );
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error || `Delete failed (${res.status}).`);
      }
      onDrawingDeleted(drawingId);
    } catch (err: unknown) {
      setUploadError(err instanceof Error ? err.message : 'Failed removing drawing.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleStatusChange = async (status: MEPEAComponentStatus) => {
    if (!selectedComponent) return;
    setSavingStatus(true);
    try {
      await onUpdateComponentStatus(
        selectedComponent.floorId,
        selectedComponent.flatId,
        selectedComponent.id,
        status
      );
    } finally {
      setSavingStatus(false);
    }
  };

  const handleExportBOQ = () => {
    const header = ['BOQ Code', 'Layer', 'Description', 'Qty', 'Unit', 'Installed Qty', 'Rate (INR)', 'Amount (INR)', 'Source'];
    const rows = boqData.lines.map((l) => [
      l.boqCode,
      l.layer,
      `"${l.name.replace(/"/g, '""')}"`,
      l.qty,
      l.unit,
      l.installedQty,
      l.unitRateInr,
      l.totalInr,
      l.source,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `BOQ_Flat_${activeFlat.flatNumber}_${boqScope}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeComponentStatus = selectedComponent
    ? getComponentStatus(
        componentStatuses,
        selectedComponent.floorId,
        selectedComponent.flatId,
        selectedComponent.id
      )
    : 'Pending';

  return (
    <div className="space-y-3">
      {/* Flat Context Header */}
      <div className="p-2.5 rounded-lg bg-[#062B23] text-[#F4EEE4] border border-[#1C3D34]">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-[#E8C58C] font-semibold">
              {activeFloor.name}
            </div>
            <div className="text-sm font-bold">
              Flat {activeFlat.flatNumber} · {activeFlat.unitType}
            </div>
          </div>
          <div className="text-right font-mono text-[10px] text-[#C4D2CB] tabular-nums">
            <div>{activeFlat.widthM.toFixed(1)}m × {activeFlat.depthM.toFixed(1)}m</div>
            <div>{activeFlat.carpetAreaSqM} sq.m carpet</div>
          </div>
        </div>
      </div>

      {/* Independent MEPEA Layer Controls */}
      <div className="p-2.5 rounded-lg bg-[#FAF7F2] dark:bg-[#192421] border border-[#E8DFD2] dark:border-[#1C3D34] space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#26352F] dark:text-[#F0ECE3] flex items-center gap-1">
            <Layers className="w-3.5 h-3.5 text-[#B99A65]" />
            MEPEA Layers
          </span>
          <div className="flex items-center gap-1 text-[10px]">
            <button
              type="button"
              onClick={() => onSetAllLayers(true)}
              className="px-1.5 py-0.5 rounded border border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#B99A65] cursor-pointer"
            >
              All On
            </button>
            <button
              type="button"
              onClick={() => onSetAllLayers(false)}
              className="px-1.5 py-0.5 rounded border border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#B99A65] cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>
        <div className="space-y-1">
          {MEPEA_LAYERS.map((layer) => {
            const on = activeLayers[layer.key];
            const count = flatComponents.filter((c) => c.layer === layer.key).length;
            return (
              <div
                key={layer.key}
                className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-white dark:bg-[#0B221D] border border-[#E8DFD2]/80 dark:border-[#1C3D34]"
              >
                <label className="flex items-center gap-2 text-[11px] font-medium cursor-pointer flex-1 min-w-0">
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() => onToggleLayer(layer.key)}
                    className="accent-[#062B23]"
                  />
                  <span
                    style={{ backgroundColor: layer.hex }}
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                  />
                  <span className="font-mono font-bold text-[10px] w-5">{layer.shortLabel}</span>
                  <span className="truncate">{layer.label}</span>
                </label>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="font-mono text-[10px] text-[#718078] tabular-nums">{count}</span>
                  <button
                    type="button"
                    onClick={() => onSoloLayer(layer.key)}
                    title={`View only ${layer.label}`}
                    className="px-1.5 py-0.5 rounded text-[9px] font-semibold border border-[#E8DFD2] dark:border-[#1C3D34] hover:bg-[#062B23] hover:text-white cursor-pointer"
                  >
                    Solo
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Sub-navigation: Drawings / Inspect / BOQ */}
      <div className="grid grid-cols-3 gap-1 p-0.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
        {(
          [
            { id: 'drawings', label: `Drawings (${flatDrawings.length})` },
            { id: 'inspect', label: 'Inspector' },
            { id: 'boq', label: 'BOQ (₹)' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
              subTab === tab.id
                ? 'bg-[#062B23] text-white'
                : 'text-[#718078] dark:text-[#9BB1A7] hover:text-[#26352F]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* --- SUB-TAB 1: PER-FLAT ENGINEERING DRAWINGS & AI ANALYSIS --- */}
      {subTab === 'drawings' && (
        <div className="space-y-2">
          <div className="text-[10px] text-[#718078] dark:text-[#9BB1A7]">
            Drawings uploaded here are stored strictly for <strong>Flat {activeFlat.flatNumber}</strong>. Switching flats preserves each unit&apos;s records separately.
          </div>

          {uploadError && (
            <div className="p-2 rounded border border-red-500/40 bg-red-500/10 text-[11px] text-red-700 dark:text-red-300 flex items-start gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{uploadError}</span>
            </div>
          )}
          {uploadNotice && (
            <div className="p-2 rounded border border-emerald-600/40 bg-emerald-600/10 text-[11px] text-emerald-800 dark:text-emerald-300 flex items-start gap-1.5">
              <Sparkles className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{uploadNotice}</span>
            </div>
          )}

          {MEPEA_LAYERS.map((layer) => {
            const categoryDrawings = flatDrawings.filter(
              (d) => d.discipline === layer.discipline || d.layerKey === layer.key
            );
            const isUploading = uploadingDiscipline === layer.discipline;

            return (
              <div
                key={layer.discipline}
                className="p-2.5 rounded-lg bg-[#FAF7F2] dark:bg-[#192421] border border-[#E8DFD2] dark:border-[#1C3D34] space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#26352F] dark:text-[#F0ECE3]">
                      <span
                        style={{ backgroundColor: layer.hex }}
                        className="w-2 h-2 rounded-xs shrink-0"
                      />
                      <span className="truncate">{layer.discipline}</span>
                    </div>
                    <div className="text-[10px] text-[#718078] dark:text-[#9BB1A7] truncate">
                      {categoryDrawings.length} file(s) for Flat {activeFlat.flatNumber}
                    </div>
                  </div>
                  <input
                    ref={(el) => {
                      fileInputRefs.current[layer.discipline] = el;
                    }}
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp,.dxf,.json"
                    className="hidden"
                    onChange={(e) =>
                      handleUploadFile(layer.discipline, e.target.files?.[0] || null)
                    }
                  />
                  <button
                    type="button"
                    disabled={isUploading}
                    onClick={() => fileInputRefs.current[layer.discipline]?.click()}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#062B23] text-white text-[10px] font-semibold hover:bg-[#0D3C30] disabled:opacity-50 shrink-0 cursor-pointer"
                  >
                    {isUploading ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <FileUp className="w-3 h-3" />
                    )}
                    <span>{isUploading ? 'Analyzing...' : 'Upload & AI Map'}</span>
                  </button>
                </div>

                {categoryDrawings.length > 0 && (
                  <div className="space-y-1.5 pt-1 border-t border-[#E8DFD2]/70 dark:border-[#1C3D34]">
                    {categoryDrawings.map((drw) => (
                      <div
                        key={drw.id}
                        className="p-2 rounded bg-white dark:bg-[#0B221D] border border-[#E8DFD2]/80 dark:border-[#1C3D34] space-y-1"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-[11px] font-semibold truncate text-[#26352F] dark:text-[#F0ECE3]">
                              {drw.fileName}
                            </div>
                            <div className="text-[10px] text-[#718078] font-mono tabular-nums">
                              {drw.revision} · {drw.components.length} 3D items · {drw.uploadedBy}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {drw.hasFile && (
                              <a
                                href={`/api/bim/flats/${encodeURIComponent(projectId)}/drawings/${encodeURIComponent(drw.id)}/file`}
                                target="_blank"
                                rel="noreferrer"
                                title="Open drawing file"
                                className="p-1 rounded hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F]"
                              >
                                <ExternalLink className="w-3 h-3 text-[#718078]" />
                              </a>
                            )}
                            <button
                              type="button"
                              disabled={deletingId === drw.id}
                              onClick={() => handleDelete(drw.id)}
                              title="Delete drawing & generated components"
                              className="p-1 rounded hover:bg-red-500/10 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3 text-red-500" />
                            </button>
                          </div>
                        </div>
                        {drw.summary && (
                          <div className="text-[10px] text-[#55645D] dark:text-[#9BB1A7] leading-snug">
                            {drw.summary}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* --- SUB-TAB 2: COMPONENT INSPECTION --- */}
      {subTab === 'inspect' && (
        <div className="space-y-2.5">
          {selectedComponent &&
          selectedComponent.flatId === activeFlat.id &&
          selectedComponent.floorId === activeFloor.id ? (
            <div className="p-3 rounded-lg bg-[#FAF7F2] dark:bg-[#192421] border border-[#E8DFD2] dark:border-[#1C3D34] space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#B99A65] font-bold">
                    {selectedComponent.id}
                  </div>
                  <div className="text-xs font-bold text-[#26352F] dark:text-[#F0ECE3]">
                    {selectedComponent.name}
                  </div>
                </div>
                <span
                  style={{
                    backgroundColor: `${MEPEA_LAYER_COLOR_MAP[selectedComponent.layer]}20`,
                    borderColor: MEPEA_LAYER_COLOR_MAP[selectedComponent.layer],
                    color: MEPEA_LAYER_COLOR_MAP[selectedComponent.layer],
                  }}
                  className="px-1.5 py-0.5 rounded border text-[10px] font-bold shrink-0"
                >
                  {selectedComponent.layer}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                <div className="p-1.5 rounded bg-white dark:bg-[#0B221D] border border-[#E8DFD2]/70 dark:border-[#1C3D34]">
                  <div className="text-[#718078]">Location</div>
                  <div className="font-semibold truncate">
                    Flat {selectedComponent.flatNumber} · {selectedComponent.room}
                  </div>
                </div>
                <div className="p-1.5 rounded bg-white dark:bg-[#0B221D] border border-[#E8DFD2]/70 dark:border-[#1C3D34]">
                  <div className="text-[#718078]">Elevation</div>
                  <div className="font-mono font-semibold tabular-nums">
                    +{selectedComponent.y.toFixed(2)} m
                  </div>
                </div>
                <div className="p-1.5 rounded bg-white dark:bg-[#0B221D] border border-[#E8DFD2]/70 dark:border-[#1C3D34]">
                  <div className="text-[#718078]">BOQ Ref</div>
                  <div className="font-mono font-semibold">
                    {selectedComponent.boqCode} ({selectedComponent.qty} {selectedComponent.unit})
                  </div>
                </div>
                <div className="p-1.5 rounded bg-white dark:bg-[#0B221D] border border-[#E8DFD2]/70 dark:border-[#1C3D34]">
                  <div className="text-[#718078]">Est. Value</div>
                  <div className="font-mono font-semibold tabular-nums">
                    {formatInr(selectedComponent.qty * selectedComponent.unitRateInr)}
                  </div>
                </div>
              </div>

              <div className="text-[10px] space-y-1 text-[#55645D] dark:text-[#C4D2CB]">
                <div><strong>Material:</strong> {selectedComponent.material}</div>
                <div><strong>Spec:</strong> {selectedComponent.spec}</div>
                <div><strong>Source:</strong> {selectedComponent.source === 'AI-Drawing' ? 'AI-Converted Drawing' : 'Baseline Flat BIM'}</div>
              </div>

              <div className="pt-2 border-t border-[#E8DFD2] dark:border-[#1C3D34] space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#718078]">
                  Installation Status (Saved)
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {(['Pending', 'In Progress', 'Installed'] as MEPEAComponentStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      disabled={savingStatus}
                      onClick={() => handleStatusChange(st)}
                      className={`px-2 py-1 rounded border text-[10px] font-semibold cursor-pointer ${
                        activeComponentStatus === st
                          ? st === 'Installed'
                            ? 'bg-emerald-700 text-white border-emerald-700'
                            : st === 'In Progress'
                            ? 'bg-blue-700 text-white border-blue-700'
                            : 'bg-[#062B23] text-white border-[#062B23]'
                          : 'bg-white dark:bg-[#0B221D] border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#B99A65]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-lg bg-[#FAF7F2] dark:bg-[#192421] border border-dashed border-[#E8DFD2] dark:border-[#1C3D34] text-center space-y-1">
              <Box className="w-5 h-5 mx-auto text-[#B99A65]" />
              <div className="text-xs font-semibold">Click any 3D fixture inside Flat {activeFlat.flatNumber}</div>
              <div className="text-[10px] text-[#718078]">
                Or pick a component from the list below to inspect specs and update status.
              </div>
            </div>
          )}

          {/* Quick list of flat components */}
          <div className="space-y-1 max-h-[220px] overflow-y-auto pr-0.5">
            {flatComponents
              .filter((c) => activeLayers[c.layer])
              .map((c) => {
                const st = getComponentStatus(componentStatuses, c.floorId, c.flatId, c.id);
                const isSel = selectedComponent?.id === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onSelectComponent(c)}
                    className={`w-full text-left px-2 py-1.5 rounded border text-[10px] flex items-center justify-between gap-2 cursor-pointer ${
                      isSel
                        ? 'bg-[#062B23]/10 border-[#062B23] dark:border-[#E8C58C]'
                        : 'bg-white dark:bg-[#0B221D] border-[#E8DFD2]/70 dark:border-[#1C3D34] hover:border-[#B99A65]'
                    }`}
                  >
                    <div className="min-w-0 flex items-center gap-1.5">
                      <span
                        style={{ backgroundColor: MEPEA_LAYER_COLOR_MAP[c.layer] }}
                        className="w-2 h-2 rounded-xs shrink-0"
                      />
                      <span className="font-semibold truncate">{c.name}</span>
                    </div>
                    <span className="font-mono text-[9px] text-[#718078] shrink-0">
                      {st === 'Installed' ? 'Done' : st === 'In Progress' ? 'WIP' : 'Pend'}
                    </span>
                  </button>
                );
              })}
          </div>
        </div>
      )}

      {/* --- SUB-TAB 3: DYNAMIC BOQ --- */}
      {subTab === 'boq' && (
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 gap-1.5">
            <select
              value={boqScope}
              onChange={(e) => setBoqScope(e.target.value as 'flat' | 'floor' | 'building')}
              className="px-2 py-1 rounded bg-[#FAF7F2] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] font-semibold"
            >
              <option value="flat">Flat {activeFlat.flatNumber} Only</option>
              <option value="floor">Floor {activeFloor.floorNumber} ({floorLayout.flats.length} Flats)</option>
              <option value="building">All Building Floors</option>
            </select>
            <select
              value={boqLayerFilter}
              onChange={(e) => setBoqLayerFilter(e.target.value as MEPEALayerKey | 'ALL')}
              className="px-2 py-1 rounded bg-[#FAF7F2] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] font-semibold"
            >
              <option value="ALL">All MEPEA Layers</option>
              <option value="A">A — Architectural</option>
              <option value="M">M — Mechanical / HVAC</option>
              <option value="E">E — Electrical</option>
              <option value="P">P — Plumbing</option>
              <option value="E2">E2 — Electronics &amp; Safety</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2 p-2.5 rounded-lg bg-[#062B23] text-white">
            <div>
              <div className="text-[10px] text-[#E8C58C] uppercase tracking-wider">BOQ Total</div>
              <div className="font-mono text-sm font-bold tabular-nums">{formatInr(boqData.totalInr)}</div>
            </div>
            <div className="text-right">
              <div className="text-[10px] text-[#C4D2CB] uppercase tracking-wider">Installed Value</div>
              <div className="font-mono text-sm font-bold tabular-nums text-emerald-300">
                {formatInr(boqData.installedInr)}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto border border-[#E8DFD2] dark:border-[#1C3D34] rounded-lg max-h-[250px] overflow-y-auto">
            <table className="w-full text-[10px] border-collapse">
              <thead className="sticky top-0 bg-[#F8F5EF] dark:bg-[#133A2F] text-[#26352F] dark:text-[#F0ECE3]">
                <tr>
                  <th className="text-left px-2 py-1.5 font-semibold">Item</th>
                  <th className="text-right px-1.5 py-1.5 font-semibold">Qty</th>
                  <th className="text-right px-2 py-1.5 font-semibold">INR</th>
                </tr>
              </thead>
              <tbody>
                {boqData.lines.map((line) => (
                  <tr
                    key={line.key}
                    className="border-t border-[#E8DFD2]/60 dark:border-[#1C3D34] bg-white dark:bg-[#0B221D]"
                  >
                    <td className="px-2 py-1.5 min-w-[140px]">
                      <div className="flex items-center gap-1 font-semibold truncate max-w-[160px]">
                        <span
                          style={{ backgroundColor: MEPEA_LAYER_COLOR_MAP[line.layer] }}
                          className="w-1.5 h-1.5 rounded-xs shrink-0"
                        />
                        <span className="truncate">{line.name}</span>
                      </div>
                      <div className="text-[9px] text-[#718078] font-mono">
                        {line.boqCode} · {formatInr(line.unitRateInr)}/{line.unit}
                        {line.source !== 'Baseline-BIM' ? ` · ${line.source}` : ''}
                      </div>
                    </td>
                    <td className="px-1.5 py-1.5 text-right font-mono tabular-nums whitespace-nowrap">
                      {line.qty} {line.unit}
                    </td>
                    <td className="px-2 py-1.5 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                      {formatInr(line.totalInr)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <button
            type="button"
            onClick={handleExportBOQ}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F] hover:border-[#B99A65] text-[11px] font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export BOQ CSV</span>
          </button>
        </div>
      )}
    </div>
  );
};
