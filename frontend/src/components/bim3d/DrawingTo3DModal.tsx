import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import {
  AlertTriangle,
  CheckCircle2,
  FileUp,
  HelpCircle,
  Layers,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import { Project } from '../../types/erp';
import {
  BIMModelVersion,
  DrawingAnalysisResult,
  Generated3DSceneSpec,
} from '../../types/bim3d';
import { apiFetch } from '../../services/api';
import { formatFileSizeKB } from '../../utils/ifcParser';
import { CanvasErrorBoundary } from './BuildingModel3D';
import { checkWebGLSupport } from './CameraRig3D';
import { usePrefersReducedMotion } from './useBimRuntime';

interface DrawingTo3DModalProps {
  project: Project;
  nextVersionNumber: string;
  onClose: () => void;
  onSaveGeneratedModel: (model: BIMModelVersion, sourceFile?: File) => Promise<void> | void;
}

const SUPPORTED_EXTS = ['pdf', 'dwg', 'dxf', 'ifc', 'png', 'jpg', 'jpeg'];

const MiniGeneratedPreview: React.FC<{ spec: Generated3DSceneSpec }> = ({ spec }) => {
  const floors = Math.max(1, Math.min(25, spec.floors || 1));
  const floorH = Math.max(2.6, spec.floorHeightM || 3.2);
  const w = Math.max(10, spec.totalWidthM || 24);
  const d = Math.max(10, spec.totalDepthM || 18);

  return (
    <group>
      <mesh position={[0, -0.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[Math.max(w, d) * 3, Math.max(w, d) * 3]} />
        <meshStandardMaterial color="#17342C" roughness={0.92} />
      </mesh>

      {spec.hasGarden && (
        <mesh position={[-w * 0.72, 0.02, 0]}>
          <boxGeometry args={[w * 0.35, 0.12, d * 0.9]} />
          <meshStandardMaterial color="#27865A" roughness={0.85} />
        </mesh>
      )}
      {spec.hasRoads && (
        <mesh position={[0, 0.01, d * 0.78]}>
          <boxGeometry args={[w * 2.1, 0.08, 4.5]} />
          <meshStandardMaterial color="#334155" roughness={0.9} />
        </mesh>
      )}
      {spec.hasParking && (
        <mesh position={[w * 0.72, 0.02, 0]}>
          <boxGeometry args={[w * 0.35, 0.1, d * 0.8]} />
          <meshStandardMaterial color="#475569" roughness={0.85} />
        </mesh>
      )}

      {/* Extruded slabs and walls per floor */}
      {Array.from({ length: floors }).map((_, flIdx) => {
        const yBase = flIdx * floorH;
        return (
          <group key={flIdx} position={[0, yBase, 0]}>
            <mesh position={[0, 0.14, 0]}>
              <boxGeometry args={[w, 0.28, d]} />
              <meshStandardMaterial color="#CBD5E1" roughness={0.75} />
            </mesh>
            {spec.walls.slice(0, 60).map((wall, wi) => {
              const dx = wall.x2 - wall.x1;
              const dz = wall.z2 - wall.z1;
              const len = Math.max(0.4, Math.hypot(dx, dz));
              const angle = Math.atan2(dz, dx);
              const mx = (wall.x1 + wall.x2) * 0.5;
              const mz = (wall.z1 + wall.z2) * 0.5;
              const wh = Math.min(floorH - 0.28, wall.heightM || floorH - 0.3);
              return (
                <mesh
                  key={wi}
                  position={[mx, 0.28 + wh * 0.5, mz]}
                  rotation={[0, -angle, 0]}
                >
                  <boxGeometry args={[len, wh, Math.max(0.18, wall.thicknessM || 0.23)]} />
                  <meshStandardMaterial color="#E8DFD2" roughness={0.68} />
                </mesh>
              );
            })}
            {spec.columns.slice(0, 32).map((col, ci) => (
              <mesh key={ci} position={[col.x, floorH * 0.5, col.z]}>
                <boxGeometry args={[col.sizeM || 0.5, floorH, col.sizeM || 0.5]} />
                <meshStandardMaterial color="#B99A65" roughness={0.5} metalness={0.25} />
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
};

export const DrawingTo3DModal: React.FC<DrawingTo3DModalProps> = ({
  project,
  nextVersionNumber,
  onClose,
  onSaveGeneratedModel,
}) => {
  const [step, setStep] = useState<'upload' | 'review'>('upload');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<DrawingAnalysisResult | null>(null);
  const [attachAsDoc, setAttachAsDoc] = useState(true);
  const [spec, setSpec] = useState<Generated3DSceneSpec | null>(null);
  const [webglSupport, setWebglSupport] = useState(() => checkWebGLSupport());
  const [webglLost, setWebglLost] = useState(false);
  const [previewCanvasKey, setPreviewCanvasKey] = useState(0);
  const canvasCleanupRef = useRef<(() => void) | null>(null);
  const prefersReducedMotion = usePrefersReducedMotion();

  const isLowPower = webglSupport.isSoftwareGl || webglSupport.isLegacyGpu;
  const previewGlConfig = useMemo(
    () => ({
      antialias: !isLowPower,
      powerPreference: (isLowPower ? 'low-power' : 'default') as WebGLPowerPreference,
      failIfMajorPerformanceCaveat: false,
      preserveDrawingBuffer: false,
    }),
    [isLowPower]
  );

  const retryPreviewWebGL = useCallback(() => {
    const fresh = checkWebGLSupport(true);
    setWebglSupport(fresh);
    setWebglLost(!fresh.supported);
    setPreviewCanvasKey((k) => k + 1);
  }, []);

  useEffect(() => {
    if (step !== 'review') {
      canvasCleanupRef.current?.();
      canvasCleanupRef.current = null;
    }
    return () => {
      canvasCleanupRef.current?.();
      canvasCleanupRef.current = null;
    };
  }, [step]);

  const handleFileSelect = (file: File | null) => {
    setErrorMsg(null);
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!SUPPORTED_EXTS.includes(ext)) {
      setErrorMsg(`Unsupported format ".${ext}". Upload PDF, DWG, DXF, IFC, PNG, or JPG.`);
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setErrorMsg('Drawing file exceeds 25 MB limit.');
      return;
    }
    setSelectedFile(file);
  };

  const handleAnalyze = async () => {
    if (!selectedFile) return;
    setAnalyzing(true);
    setErrorMsg(null);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('projectId', project.id);

      const res = await apiFetch('/api/bim/drawings/analyze', {
        method: 'POST',
        body: formData,
      });
      const data = (await res.json().catch(() => ({}))) as DrawingAnalysisResult & {
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || 'Could not analyze uploaded drawing.');
        setAnalyzing(false);
        return;
      }
      setAnalysis(data);
      setSpec(data.generatedSceneSpec);
      setStep('review');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Network error during drawing analysis.');
    } finally {
      setAnalyzing(false);
    }
  };

  const previewCamDist = useMemo(() => {
    if (!spec) return 40;
    const maxDim = Math.max(spec.totalWidthM, spec.totalDepthM, spec.floors * spec.floorHeightM, 20);
    return maxDim * 1.35;
  }, [spec]);

  const handleConfirmSave = async () => {
    if (!analysis || !spec || !selectedFile) return;
    setSaving(true);
    try {
      const isCad = analysis.detectedFormat === 'DXF' || analysis.detectedFormat === 'IFC';
      const newModel: BIMModelVersion = {
        id: `MOD-${project.code}-${Date.now()}`,
        projectId: project.id,
        version: nextVersionNumber,
        fileName: `${selectedFile.name} → 3D`,
        format: analysis.detectedFormat === 'DXF' ? 'DXF' : 'Drawing3D',
        isConceptual: !isCad,
        uploadedBy: 'SAMS Drawing-to-3D Studio',
        uploadedAt: new Date().toISOString().slice(0, 10),
        fileSizeKB: formatFileSizeKB(selectedFile.size),
        notes: `${analysis.detectedFormat} (${analysis.confidencePct}% confidence) · ${spec.floors} floors × ${spec.totalWidthM}m × ${spec.totalDepthM}m. ${analysis.disclaimer}`,
        generatedScene: spec,
        elementMapping: {},
      };
      await onSaveGeneratedModel(newModel, attachAsDoc ? selectedFile : undefined);
      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed saving 3D BIM model.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="w-full max-w-5xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-3.5 bg-[#062B23] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-[#E8C58C]" />
            <div>
              <h2 className="text-sm font-bold">
                Drawing-to-3D BIM Generator — {project.code}
              </h2>
              <p className="text-[11px] text-[#B9D1C7]">
                Upload PDF, CAD (.dwg / .dxf), BIM (.ifc), or Floor Plan Images (.png / .jpg) to inspect &amp; generate an interactive 3D BIM model
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded hover:bg-white/10">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {step === 'upload' && (
            <div className="space-y-4">
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleFileSelect(e.dataTransfer.files?.[0] || null);
                }}
                className="border-2 border-dashed border-[#B99A65]/60 dark:border-[#2B594B] rounded-xl p-8 text-center bg-[#F8F5EF] dark:bg-[#133A2F]/40"
              >
                <FileUp className="w-10 h-10 text-[#B99A65] mx-auto mb-3" />
                <div className="text-sm font-bold text-[#26352F] dark:text-[#F0ECE3]">
                  Drop Architectural Drawing, Blueprint, or CAD File Here
                </div>
                <p className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-1 max-w-lg mx-auto">
                  Supported formats: <span className="font-mono font-semibold">.DXF</span> (exact vector geometry),{' '}
                  <span className="font-mono font-semibold">.IFC</span> (BIM STEP storeys &amp; walls),{' '}
                  <span className="font-mono font-semibold">.DWG</span> (AutoCAD header + ODA/LibreCAD conversion check),{' '}
                  <span className="font-mono font-semibold">.PDF / .PNG / .JPG</span> (AI vision floor-plan layout).
                </p>

                <label className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#062B23] hover:bg-[#0B382D] text-white text-xs font-semibold cursor-pointer">
                  <FileUp className="w-4 h-4" />
                  <span>Browse Drawing File</span>
                  <input
                    type="file"
                    accept=".pdf,.dwg,.dxf,.ifc,.png,.jpg,.jpeg"
                    onChange={(e) => handleFileSelect(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>

                {selectedFile && (
                  <div className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white dark:bg-[#0B221D] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono text-[#26352F] dark:text-[#F0ECE3]">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#27865A]" />
                    <span>{selectedFile.name}</span>
                    <span className="text-[#718078]">({formatFileSizeKB(selectedFile.size)} KB)</span>
                  </div>
                )}
              </div>

              {errorMsg && (
                <div className="p-3 rounded-lg bg-[#DC5555]/10 border border-[#DC5555]/40 text-xs text-[#B91C1C] dark:text-[#FCA5A5] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!selectedFile || analyzing}
                  onClick={handleAnalyze}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#062B23] hover:bg-[#0B382D] disabled:opacity-50 text-white text-xs font-semibold"
                >
                  {analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Layers className="w-4 h-4" />}
                  <span>{analyzing ? 'Analyzing Drawing Geometry...' : 'Analyze & Generate Preliminary 3D'}</span>
                </button>
              </div>
            </div>
          )}

          {step === 'review' && analysis && spec && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left: Verification, Warnings & Clarifying Questions */}
              <div className="lg:col-span-6 space-y-4 text-xs">
                <div className="p-3.5 rounded-xl bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#26352F] dark:text-[#F0ECE3]">
                      {analysis.detectedFormat} Inspection · {analysis.fileName}
                    </span>
                    <span className="font-mono font-bold text-[#B99A65] dark:text-[#E8C58C]">
                      {analysis.confidencePct}% Confidence
                    </span>
                  </div>
                  <p className="text-[#26352F] dark:text-[#D5E1DC]">{analysis.message}</p>
                  <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] font-mono">
                    Lines: {analysis.entitySummary.lines} · Polylines: {analysis.entitySummary.polylines} · IFC Walls: {analysis.entitySummary.ifcWalls} · Storeys: {analysis.entitySummary.ifcStoreys}
                  </div>
                </div>

                {analysis.warnings.length > 0 && (
                  <div className="p-3 rounded-xl bg-[#D69A28]/10 border border-[#D69A28]/40 space-y-1 text-[11px] text-[#78350F] dark:text-[#FDE68A]">
                    <div className="font-bold flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-[#D69A28]" />
                      <span>Engineering Verification Notes</span>
                    </div>
                    {analysis.warnings.map((w, i) => (
                      <div key={i}>• {w}</div>
                    ))}
                  </div>
                )}

                {/* Confirm & Refine Dimensions */}
                <div className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#133A2F]/60 border border-[#E8DFD2] dark:border-[#1C3D34] space-y-3">
                  <div className="flex items-center gap-1.5 font-bold text-[#26352F] dark:text-[#F0ECE3]">
                    <HelpCircle className="w-4 h-4 text-[#B99A65]" />
                    <span>Confirm Dimensions &amp; Scale Before Saving 3D BIM</span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">Building Footprint Width (m)</label>
                      <input
                        type="number"
                        min={6}
                        max={250}
                        value={spec.totalWidthM}
                        onChange={(e) => setSpec({ ...spec, totalWidthM: Math.max(6, Number(e.target.value)) })}
                        className="w-full px-2.5 py-1.5 rounded border border-[#E8DFD2] dark:border-[#1C3D34] bg-white dark:bg-[#0B221D] font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">Building Footprint Depth (m)</label>
                      <input
                        type="number"
                        min={6}
                        max={250}
                        value={spec.totalDepthM}
                        onChange={(e) => setSpec({ ...spec, totalDepthM: Math.max(6, Number(e.target.value)) })}
                        className="w-full px-2.5 py-1.5 rounded border border-[#E8DFD2] dark:border-[#1C3D34] bg-white dark:bg-[#0B221D] font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">Total Floors (Storeys)</label>
                      <input
                        type="number"
                        min={1}
                        max={60}
                        value={spec.floors}
                        onChange={(e) => setSpec({ ...spec, floors: Math.max(1, Number(e.target.value)) })}
                        className="w-full px-2.5 py-1.5 rounded border border-[#E8DFD2] dark:border-[#1C3D34] bg-white dark:bg-[#0B221D] font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">Floor-to-Floor Height (m)</label>
                      <input
                        type="number"
                        min={2.6}
                        max={8}
                        step={0.1}
                        value={spec.floorHeightM}
                        onChange={(e) => setSpec({ ...spec, floorHeightM: Math.max(2.6, Number(e.target.value)) })}
                        className="w-full px-2.5 py-1.5 rounded border border-[#E8DFD2] dark:border-[#1C3D34] bg-white dark:bg-[#0B221D] font-mono"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={spec.hasRoads}
                        onChange={(e) => setSpec({ ...spec, hasRoads: e.target.checked })}
                        className="accent-[#062B23]"
                      />
                      <span>Include Access Road</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={spec.hasGarden}
                        onChange={(e) => setSpec({ ...spec, hasGarden: e.target.checked })}
                        className="accent-[#062B23]"
                      />
                      <span>Include Landscape Zone</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={spec.hasParking}
                        onChange={(e) => setSpec({ ...spec, hasParking: e.target.checked })}
                        className="accent-[#062B23]"
                      />
                      <span>Include Parking Bay</span>
                    </label>
                  </div>

                  <label className="flex items-center gap-2 pt-2 border-t border-[#E8DFD2] dark:border-[#1C3D34] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={attachAsDoc}
                      onChange={(e) => setAttachAsDoc(e.target.checked)}
                      className="accent-[#062B23]"
                    />
                    <span>Also save original drawing into Project Documents ({project.code})</span>
                  </label>
                </div>

                <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                  {analysis.disclaimer}
                </div>
              </div>

              {/* Right: Live 3D Extruded Preview */}
              <div className="lg:col-span-6 flex flex-col gap-3">
                <div className="h-[340px] rounded-xl overflow-hidden bg-[#0D2620] border border-[#1C3D34] relative">
                  <div className="px-3 py-1.5 bg-[#061814] border-b border-[#1C3D34] text-[11px] text-[#E8C58C] font-semibold flex items-center justify-between">
                    <span>Interactive Preliminary 3D Preview ({spec.walls.length} walls · {spec.floors} floors)</span>
                    <span className="font-mono text-[#9BB1A7]">{spec.totalWidthM}m × {spec.totalDepthM}m</span>
                  </div>
                  <div className="h-[calc(100%-30px)]">
                    {!webglSupport.supported || webglLost ? (
                      <div className="w-full h-full flex flex-col items-center justify-center p-5 text-center text-[#F0ECE3] gap-2.5">
                        <div className="text-xs font-semibold text-[#E8C58C]">
                          3D Preview Unavailable in Current Browser Driver
                        </div>
                        <p className="text-[11px] text-[#9BB1A7] max-w-sm">
                          Dimensions and extracted wall geometry ({spec.walls.length} walls, {spec.floors} floors) are ready to save into the Universal 3D BIM Workspace.
                        </p>
                        <button
                          type="button"
                          onClick={retryPreviewWebGL}
                          className="px-3 py-1 rounded bg-[#133A2F] hover:bg-[#194B3D] border border-[#B99A65] text-[11px] font-semibold text-[#E8C58C] cursor-pointer"
                        >
                          Retry 3D Preview
                        </button>
                      </div>
                    ) : (
                      <CanvasErrorBoundary
                        onError={() => setWebglLost(true)}
                        onReset={retryPreviewWebGL}
                        fallbackMessage="Unable to initialize preliminary 3D preview in this WebGL context."
                      >
                        <Canvas
                          key={previewCanvasKey}
                          frameloop="demand"
                          shadows={false}
                          dpr={isLowPower ? 1 : [1, 1.5]}
                          gl={previewGlConfig}
                          camera={{
                            position: [previewCamDist * 0.9, previewCamDist * 0.75, previewCamDist * 0.95],
                            fov: 42,
                            near: 0.5,
                            far: 1200,
                          }}
                          onCreated={({ gl }) => {
                            canvasCleanupRef.current?.();
                            gl.outputColorSpace = THREE.SRGBColorSpace;
                            if (gl.shadowMap) {
                              gl.shadowMap.enabled = false;
                            }
                            const canvasEl = gl.domElement;
                            const onLost = (ev: Event) => {
                              ev.preventDefault();
                              setWebglLost(true);
                            };
                            const onRestored = () => {
                              setWebglLost(false);
                            };
                            canvasEl.addEventListener('webglcontextlost', onLost);
                            canvasEl.addEventListener('webglcontextrestored', onRestored);
                            canvasCleanupRef.current = () => {
                              canvasEl.removeEventListener('webglcontextlost', onLost);
                              canvasEl.removeEventListener('webglcontextrestored', onRestored);
                              try {
                                gl.dispose();
                                gl.forceContextLoss?.();
                              } catch {
                                // ignore dispose errors on older drivers
                              }
                            };
                          }}
                        >
                          <color attach="background" args={['#0D2620']} />
                          <ambientLight intensity={0.75} />
                          <directionalLight position={[40, 60, 40]} intensity={1.4} color="#FFF5E6" />
                          <MiniGeneratedPreview spec={spec} />
                          <OrbitControls
                            enableDamping={!isLowPower && !prefersReducedMotion}
                            dampingFactor={0.08}
                          />
                        </Canvas>
                      </CanvasErrorBoundary>
                    )}
                  </div>
                </div>

                {errorMsg && (
                  <div className="p-2.5 rounded-lg bg-[#DC5555]/10 border border-[#DC5555]/40 text-xs text-[#B91C1C]">
                    {errorMsg}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setStep('upload')}
                    className="px-3.5 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold"
                  >
                    Upload Different File
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleConfirmSave}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#062B23] hover:bg-[#0B382D] text-white text-xs font-semibold"
                  >
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4 text-[#E8C58C]" />}
                    <span>Save &amp; Open in 3D BIM Workspace</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
