import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, ThreeEvent, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Layers,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  DEFAULT_BUILDING_CONFIG,
  generateMEPBuildingModel,
} from '../../utils/mep/mepBuildingGenerator';
import { buildBcf21Xml } from '../../utils/mep/mepClashEngine';
import {
  MEPBuildingModel,
  MEPDiscipline,
  MEPElementRecord,
  TriangleRangeEntry,
} from '../../utils/mep/mepTypes';

declare global {
  interface Window {
    setCamera?: (pos: [number, number, number], target: [number, number, number]) => void;
    setState?: (next: {
      disciplines?: Partial<Record<MEPDiscipline, boolean>>;
      floor?: number | 'all';
      clashes?: boolean;
    }) => void;
    READY?: boolean;
  }
}

/**
 * Binary-search triangle-range lookup for O(log N) raycast picking on merged BufferGeometries.
 */
function findElementByTriangleIndex(
  ranges: TriangleRangeEntry[],
  triIndex: number
): MEPElementRecord | null {
  let lo = 0;
  let hi = ranges.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const entry = ranges[mid];
    if (triIndex < entry.startTri) {
      hi = mid - 1;
    } else if (triIndex > entry.endTri) {
      lo = mid + 1;
    } else {
      return entry.element;
    }
  }
  return null;
}

interface BuiltMergedBatch {
  key: string;
  discipline: MEPDiscipline;
  system: string;
  floor: number;
  color: string;
  geometry: THREE.BufferGeometry;
  edgesGeometry: THREE.EdgesGeometry | null;
  ranges: TriangleRangeEntry[];
}

function buildMergedBatches(model: MEPBuildingModel): BuiltMergedBatch[] {
  const groups = new Map<string, MEPElementRecord[]>();
  for (const el of model.elements) {
    const key = `${el.discipline}|${el.system}|${el.floor}`;
    const list = groups.get(key) || [];
    list.push(el);
    groups.set(key, list);
  }

  const minEdgeLen = model.config.viewer.minEdgeLengthM;
  const batches: BuiltMergedBatch[] = [];

  for (const [key, items] of groups.entries()) {
    const first = items[0];
    const parts: THREE.BufferGeometry[] = [];
    const edgeParts: THREE.BufferGeometry[] = [];
    const ranges: TriangleRangeEntry[] = [];
    let triCursor = 0;

    for (const el of items) {
      let g: THREE.BufferGeometry;
      if (el.shape === 'cylinder') {
        const radius = Math.max(0.008, Math.min(el.dims.x, el.dims.z, el.dims.y) / 2);
        const len = Math.max(0.04, Math.max(el.dims.x, el.dims.y, el.dims.z));
        const raw = new THREE.CylinderGeometry(radius, radius, len, 10);
        if (el.dims.x >= el.dims.y && el.dims.x >= el.dims.z) {
          raw.rotateZ(Math.PI / 2);
        } else if (el.dims.z >= el.dims.x && el.dims.z >= el.dims.y) {
          raw.rotateX(Math.PI / 2);
        }
        g = raw;
      } else {
        g = new THREE.BoxGeometry(
          Math.max(0.015, el.dims.x),
          Math.max(0.015, el.dims.y),
          Math.max(0.015, el.dims.z)
        );
      }

      g.translate(el.center.x, el.center.y, el.center.z);
      const nonIndexed = g.index ? g.toNonIndexed() : g;
      if (nonIndexed !== g) g.dispose();
      // Keep only position + normal so mergeGeometries never fails on mismatched attributes
      if (!nonIndexed.getAttribute('normal')) nonIndexed.computeVertexNormals();
      nonIndexed.deleteAttribute('uv');

      const triCount = nonIndexed.getAttribute('position').count / 3;
      ranges.push({
        startTri: triCursor,
        endTri: triCursor + triCount - 1,
        element: el,
      });
      triCursor += triCount;
      parts.push(nonIndexed);

      // Skip near-black EdgesGeometry overlay for sub-50 mm elements per viewer spec
      const minDim = Math.min(el.dims.x, el.dims.y, el.dims.z);
      if (minDim >= minEdgeLen && el.type !== 'slab') {
        const eGeo = new THREE.EdgesGeometry(nonIndexed, 28);
        edgeParts.push(eGeo);
      }
    }

    const merged = mergeGeometries(parts, false);
    parts.forEach((p) => p.dispose());
    if (!merged) continue;

    let mergedEdges: THREE.EdgesGeometry | null = null;
    if (edgeParts.length > 0) {
      const mE = mergeGeometries(edgeParts, false);
      edgeParts.forEach((p) => p.dispose());
      if (mE) mergedEdges = mE as unknown as THREE.EdgesGeometry;
    }

    batches.push({
      key,
      discipline: first.discipline,
      system: first.system,
      floor: first.floor,
      color: model.config.colors[first.discipline],
      geometry: merged,
      edgesGeometry: mergedEdges,
      ranges,
    });
  }

  return batches;
}

interface SceneControllerProps {
  model: MEPBuildingModel;
  activeDisciplines: Record<MEPDiscipline, boolean>;
  activeServices: Record<string, boolean>;
  isolatedFloor: number | 'all';
  showClashes: boolean;
  selectedGuid: string | null;
  onPickElement: (el: MEPElementRecord) => void;
  onExposeSetters: (
    setCam: (pos: [number, number, number], target: [number, number, number]) => void
  ) => void;
}

const MEPSceneContent: React.FC<SceneControllerProps> = ({
  model,
  activeDisciplines,
  activeServices,
  isolatedFloor,
  showClashes,
  selectedGuid,
  onPickElement,
  onExposeSetters,
}) => {
  const { camera } = useThree();
  const controlsRef = useRef<React.ComponentRef<typeof OrbitControls>>(null);

  const batches = useMemo(() => buildMergedBatches(model), [model]);

  useEffect(() => {
    return () => {
      for (const b of batches) {
        b.geometry.dispose();
        b.edgesGeometry?.dispose();
      }
    };
  }, [batches]);

  const setCam = useCallback(
    (pos: [number, number, number], target: [number, number, number]) => {
      camera.position.set(pos[0], pos[1], pos[2]);
      if (controlsRef.current) {
        controlsRef.current.target.set(target[0], target[1], target[2]);
        controlsRef.current.update();
      } else {
        camera.lookAt(target[0], target[1], target[2]);
      }
    },
    [camera]
  );

  useEffect(() => {
    onExposeSetters(setCam);
  }, [onExposeSetters, setCam]);

  // Focus camera nicely when isolating a single floor or returning to full building
  useEffect(() => {
    const fw = model.config.building.footprintWidthM;
    const fd = model.config.building.footprintDepthM;
    const f2f = model.config.building.floorToFloorM;
    if (isolatedFloor === 'all') {
      const totalH = model.floorCount * f2f;
      setCam([fw * 1.15, totalH * 0.72, fd * 2.1], [fw / 2, totalH * 0.42, fd / 2]);
    } else {
      const yMid = (isolatedFloor - 1) * f2f + 2.2;
      setCam([fw * 0.92, yMid + 12.5, fd * 1.52], [fw / 2, yMid, fd / 2]);
    }
  }, [isolatedFloor, model.config.building, model.floorCount, setCam]);

  const selectedEl = useMemo(
    () => (selectedGuid ? model.elements.find((e) => e.guid === selectedGuid) || null : null),
    [model.elements, selectedGuid]
  );

  return (
    <>
      <color attach="background" args={[model.config.viewer.backgroundColor]} />
      <ambientLight intensity={0.78} />
      <directionalLight position={[42, 65, 38]} intensity={1.05} />
      <directionalLight position={[-30, 28, -24]} intensity={0.45} />

      {/* Ground Reference Grid */}
      <gridHelper args={[60, 30, '#36554b', '#223630']} position={[15, -0.02, 7.75]} />

      {/* Merged Geometries per (discipline, system, floor) — floor isolation toggles visible */}
      {batches.map((batch) => {
        const visible =
          activeDisciplines[batch.discipline] &&
          (batch.system === 'structure' ||
            batch.system === 'luminaires' ||
            batch.system === 'sanitary_fixtures' ||
            batch.system === 'plant_equipment' ||
            batch.system === 'supports' ||
            activeServices[batch.system] !== false) &&
          (isolatedFloor === 'all' || batch.floor === isolatedFloor);

        const isArch = batch.discipline === 'arch';
        return (
          <group key={batch.key} visible={visible}>
            <mesh
              geometry={batch.geometry}
              onClick={(e: ThreeEvent<MouseEvent>) => {
                e.stopPropagation();
                if (e.faceIndex == null) return;
                const picked = findElementByTriangleIndex(batch.ranges, e.faceIndex);
                if (picked) onPickElement(picked);
              }}
            >
              <meshLambertMaterial
                color={batch.color}
                flatShading
                transparent={isArch}
                opacity={isArch ? 0.32 : 1.0}
                depthWrite={!isArch}
              />
            </mesh>
            {batch.edgesGeometry && !isArch && (
              <lineSegments geometry={batch.edgesGeometry}>
                <lineBasicMaterial color="#141414" transparent opacity={0.55} />
              </lineSegments>
            )}
          </group>
        );
      })}

      {/* Selected Element Highlight Box */}
      {selectedEl && (
        <mesh position={[selectedEl.center.x, selectedEl.center.y, selectedEl.center.z]}>
          <boxGeometry
            args={[
              selectedEl.dims.x + 0.08,
              selectedEl.dims.y + 0.08,
              selectedEl.dims.z + 0.08,
            ]}
          />
          <meshBasicMaterial color="#ffffff" wireframe />
        </mesh>
      )}

      {/* Clash Markers (#ff00ff solid magenta per viewer spec) */}
      {showClashes &&
        model.clashReport.clashes
          .filter((c) => isolatedFloor === 'all' || c.floor === isolatedFloor)
          .map((c) => (
            <mesh key={c.id} position={[c.location.x, c.location.y, c.location.z]}>
              <boxGeometry
                args={[
                  Math.max(0.22, c.box.maxX - c.box.minX + 0.14),
                  Math.max(0.22, c.box.maxY - c.box.minY + 0.14),
                  Math.max(0.22, c.box.maxZ - c.box.minZ + 0.14),
                ]}
              />
              <meshBasicMaterial color={model.config.colors.clash} transparent opacity={0.78} />
            </mesh>
          ))}

      <OrbitControls ref={controlsRef} makeDefault enableDamping dampingFactor={0.08} />
    </>
  );
};

export const MEPFloorWiseViewer3D: React.FC = () => {
  const [mode, setMode] = useState<'priority' | 'uncoordinated'>('priority');
  const [floorCount, setFloorCount] = useState<number>(DEFAULT_BUILDING_CONFIG.building.floors);
  const [isolatedFloor, setIsolatedFloor] = useState<number | 'all'>(1);
  const [showClashes, setShowClashes] = useState<boolean>(true);
  const [selectedElement, setSelectedElement] = useState<MEPElementRecord | null>(null);
  const [sideTab, setSideTab] = useState<'inspector' | 'sizing' | 'gates' | 'clashes'>('gates');
  const [activeDisciplines, setActiveDisciplines] = useState<Record<MEPDiscipline, boolean>>({
    arch: true,
    hvac: true,
    plumbing: true,
    fire: true,
    electrical: true,
  });
  const [activeServices, setActiveServices] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(DEFAULT_BUILDING_CONFIG.services.map((s) => [s.id, true]))
  );

  const camSetterRef = useRef<
    ((pos: [number, number, number], target: [number, number, number]) => void) | null
  >(null);

  const model = useMemo(
    () => generateMEPBuildingModel(DEFAULT_BUILDING_CONFIG, { mode, floorCountOverride: floorCount }),
    [mode, floorCount]
  );

  // Expose automation contract: window.setCamera, window.setState, window.READY
  useEffect(() => {
    window.setCamera = (pos, target) => {
      camSetterRef.current?.(pos, target);
    };
    window.setState = (next) => {
      if (next.disciplines) {
        setActiveDisciplines((prev) => ({ ...prev, ...next.disciplines }));
      }
      if (next.floor !== undefined) {
        setIsolatedFloor(next.floor);
      }
      if (next.clashes !== undefined) {
        setShowClashes(next.clashes);
      }
    };
    window.READY = true;
    return () => {
      window.READY = false;
      delete window.setCamera;
      delete window.setState;
    };
  }, []);

  const downloadFile = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const allGatesPassed = model.gates.every((g) => g.passed);

  return (
    <div className="space-y-3">
      {/* Top Engineering Header & Controls */}
      <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#062B23] text-[#E8C58C] text-xs font-bold">
            <Layers className="w-3.5 h-3.5" />
            <span>Floor-Wise MEP BIM ({model.config.building.footprintWidthM}m × {model.config.building.footprintDepthM}m)</span>
          </div>

          <select
            value={String(isolatedFloor)}
            onChange={(e) => setIsolatedFloor(e.target.value === 'all' ? 'all' : Number(e.target.value))}
            className="px-2.5 py-1 rounded bg-[#FAF7F2] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold"
          >
            <option value="all">All {floorCount} Floors (G+{floorCount - 1})</option>
            {Array.from({ length: floorCount }).map((_, idx) => (
              <option key={idx + 1} value={idx + 1}>
                Isolate Floor {idx + 1} (Elev {((idx) * model.config.building.floorToFloorM).toFixed(1)}m)
              </option>
            ))}
          </select>

          <select
            value={floorCount}
            onChange={(e) => {
              const next = Number(e.target.value);
              setFloorCount(next);
              if (isolatedFloor !== 'all' && isolatedFloor > next) setIsolatedFloor(next);
            }}
            className="px-2 py-1 rounded bg-[#FAF7F2] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold"
          >
            <option value={10}>10 Floors (G+9)</option>
            <option value={20}>20 Floors (G+19)</option>
          </select>

          <div className="flex items-center p-0.5 rounded bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setMode('priority')}
              className={`px-2 py-0.5 rounded cursor-pointer ${
                mode === 'priority' ? 'bg-[#062B23] text-white' : 'text-[#718078]'
              }`}
            >
              Priority Mode (0 Clash)
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('uncoordinated');
                setSideTab('clashes');
              }}
              className={`px-2 py-0.5 rounded cursor-pointer ${
                mode === 'uncoordinated' ? 'bg-[#D92B2B] text-white' : 'text-[#718078]'
              }`}
            >
              Uncoordinated Test
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span
            className={`inline-flex items-center gap-1 px-2 py-1 rounded border font-bold tabular-nums ${
              allGatesPassed
                ? 'bg-emerald-600/10 border-emerald-600/40 text-emerald-700 dark:text-emerald-300'
                : 'bg-red-600/10 border-red-600/40 text-red-700 dark:text-red-300'
            }`}
          >
            {allGatesPassed ? <ShieldCheck className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
            <span>
              {model.clashReport.hardClashCount} Clashes · {model.clashReport.penetrationCount} Penetrations
            </span>
          </span>
          <button
            type="button"
            onClick={() =>
              downloadFile(
                'clash_report.json',
                JSON.stringify(model.clashReport, null, 2),
                'application/json'
              )
            }
            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#B99A65] font-semibold cursor-pointer"
          >
            <Download className="w-3 h-3" />
            <span>clash_report.json</span>
          </button>
          <button
            type="button"
            onClick={() =>
              downloadFile(
                'mep_topics_bcf21.xml',
                buildBcf21Xml(model.clashReport),
                'application/xml'
              )
            }
            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#B99A65] font-semibold cursor-pointer"
          >
            <Download className="w-3 h-3" />
            <span>BCF 2.1</span>
          </button>
        </div>
      </div>

      {/* Main Grid: Discipline Bar + Merged WebGL Canvas + Engineering Sidecar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Left: Discipline & 12-Service Controls */}
        <div className="lg:col-span-2 bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-3 space-y-3 max-h-[600px] overflow-y-auto">
          <div className="space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#B99A65]">
              Disciplines
            </div>
            {(
              [
                { id: 'arch', label: 'Architecture' },
                { id: 'hvac', label: 'HVAC' },
                { id: 'plumbing', label: 'Plumbing' },
                { id: 'fire', label: 'Fire Protection' },
                { id: 'electrical', label: 'Electrical' },
              ] as Array<{ id: MEPDiscipline; label: string }>
            ).map((d) => (
              <label
                key={d.id}
                className="flex items-center justify-between gap-2 text-[11px] font-medium cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={activeDisciplines[d.id]}
                    onChange={() =>
                      setActiveDisciplines((prev) => ({ ...prev, [d.id]: !prev[d.id] }))
                    }
                    className="accent-[#062B23]"
                  />
                  <span
                    style={{ backgroundColor: model.config.colors[d.id] }}
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                  />
                  <span>{d.label}</span>
                </span>
              </label>
            ))}
            <label className="flex items-center gap-1.5 text-[11px] font-medium cursor-pointer pt-1 border-t border-[#E8DFD2]/70 dark:border-[#1C3D34]">
              <input
                type="checkbox"
                checked={showClashes}
                onChange={(e) => setShowClashes(e.target.checked)}
                className="accent-[#ff00ff]"
              />
              <span
                style={{ backgroundColor: model.config.colors.clash }}
                className="w-2.5 h-2.5 rounded-xs shrink-0"
              />
              <span>Clash Overlay ({model.clashReport.hardClashCount})</span>
            </label>
          </div>

          <div className="space-y-1 pt-2 border-t border-[#E8DFD2]/70 dark:border-[#1C3D34]">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#B99A65]">
              12 Routed Services
            </div>
            {model.config.services.map((svc) => (
              <label key={svc.id} className="flex items-center gap-1.5 text-[10px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={activeServices[svc.id] !== false}
                  onChange={() =>
                    setActiveServices((prev) => ({ ...prev, [svc.id]: !prev[svc.id] }))
                  }
                  className="accent-[#062B23]"
                />
                <span
                  style={{ backgroundColor: model.config.colors[svc.discipline] }}
                  className="w-1.5 h-1.5 rounded-xs shrink-0"
                />
                <span className="truncate">{svc.name}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Center: Flat-Shaded Merged-Geometry 3D Viewport */}
        <div className="lg:col-span-6 bg-[#141d1b] border border-[#1C3D34] rounded-xl overflow-hidden flex flex-col h-[560px] lg:h-[600px]">
          <div className="px-3 py-1.5 bg-[#061814] border-b border-[#1C3D34] flex items-center justify-between text-[10px] text-[#E6E0D6]">
            <span className="font-mono">
              {model.stats.totalElements} elements · {model.stats.occupiedVoxels.toLocaleString()} claimed voxels · {model.stats.generationMs} ms
            </span>
            <span className="text-[#E8C58C] font-semibold">
              Click any duct/pipe/tray to inspect
            </span>
          </div>
          <div className="flex-1 min-h-0">
            <Canvas camera={{ fov: 42, near: 0.2, far: 450, position: [34, 24, 34] }}>
              <MEPSceneContent
                model={model}
                activeDisciplines={activeDisciplines}
                activeServices={activeServices}
                isolatedFloor={isolatedFloor}
                showClashes={showClashes}
                selectedGuid={selectedElement?.guid || null}
                onPickElement={(el) => {
                  setSelectedElement(el);
                  setSideTab('inspector');
                }}
                onExposeSetters={(fn) => {
                  camSetterRef.current = fn;
                }}
              />
            </Canvas>
          </div>
        </div>

        {/* Right: Sidecar — Inspector / Sizing / Verification Gates / Clashes & BCF */}
        <div className="lg:col-span-4 bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl flex flex-col overflow-hidden max-h-[600px]">
          <div className="grid grid-cols-4 gap-1 p-2 bg-[#F8F5EF] dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[10px] font-semibold">
            {(
              [
                { id: 'gates', label: 'Gates (6)' },
                { id: 'inspector', label: 'Inspect' },
                { id: 'sizing', label: 'Sizing' },
                { id: 'clashes', label: `Clash (${model.clashReport.hardClashCount})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSideTab(t.id)}
                className={`px-1.5 py-1 rounded cursor-pointer ${
                  sideTab === t.id ? 'bg-[#062B23] text-white' : 'text-[#718078]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2 text-[11px]">
            {sideTab === 'gates' && (
              <>
                {model.gates.map((g) => (
                  <div
                    key={g.id}
                    className={`p-2 rounded border ${
                      g.passed
                        ? 'bg-emerald-500/5 border-emerald-600/30'
                        : 'bg-red-500/10 border-red-500/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-bold">
                      <span className="flex items-center gap-1">
                        {g.passed ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5 text-red-600" />
                        )}
                        <span>{g.name}</span>
                      </span>
                      <span className="font-mono text-[9px] text-[#718078]">{g.id}</span>
                    </div>
                    <div className="mt-1 font-mono text-[10px] tabular-nums">{g.value}</div>
                    <div className="text-[9px] text-[#718078]">Rule: {g.requirement}</div>
                  </div>
                ))}
                <div className="p-2 rounded bg-[#FAF7F2] dark:bg-[#192421] border border-[#E8DFD2] dark:border-[#1C3D34] text-[10px] space-y-1">
                  <div className="font-bold text-[#B99A65]">Priority Bands (Clearance Above 2.50m Ceiling)</div>
                  {Object.entries(model.config.priorityBands).map(([id, b]) => (
                    <div key={id} className="flex justify-between font-mono tabular-nums">
                      <span className="uppercase">{b.order}. {id}</span>
                      <span>{b.yMin.toFixed(2)} – {b.yMax.toFixed(2)} m</span>
                    </div>
                  ))}
                </div>
              </>
            )}

            {sideTab === 'inspector' && (
              selectedElement ? (
                <div className="p-3 rounded-lg bg-[#FAF7F2] dark:bg-[#192421] border border-[#E8DFD2] dark:border-[#1C3D34] space-y-2">
                  <div className="font-mono text-[9px] text-[#B99A65] break-all">
                    {selectedElement.guid}
                  </div>
                  <div className="text-xs font-bold">{selectedElement.name}</div>
                  <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                    <div><span className="text-[#718078]">Type:</span> <strong>{selectedElement.type}</strong></div>
                    <div><span className="text-[#718078]">System:</span> <strong>{selectedElement.system}</strong></div>
                    <div><span className="text-[#718078]">Discipline:</span> <strong className="uppercase">{selectedElement.discipline}</strong></div>
                    <div><span className="text-[#718078]">Floor:</span> <strong className="font-mono">Floor {selectedElement.floor}</strong></div>
                    <div>
                      <span className="text-[#718078]">Dims (m):</span>{' '}
                      <strong className="font-mono tabular-nums">
                        {selectedElement.dims.x.toFixed(2)}×{selectedElement.dims.y.toFixed(2)}×{selectedElement.dims.z.toFixed(2)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[#718078]">Length:</span>{' '}
                      <strong className="font-mono tabular-nums">{selectedElement.lengthM.toFixed(2)} m</strong>
                    </div>
                    {selectedElement.nominalSize && (
                      <div><span className="text-[#718078]">Size:</span> <strong className="font-mono">{selectedElement.nominalSize}</strong></div>
                    )}
                    {selectedElement.velocityMps !== undefined && (
                      <div><span className="text-[#718078]">Velocity:</span> <strong className="font-mono">{selectedElement.velocityMps} m/s</strong></div>
                    )}
                  </div>
                  <div className="text-[9px] font-mono text-[#718078] pt-1 border-t border-[#E8DFD2] dark:border-[#1C3D34]">
                    Path: {selectedElement.semanticPath}
                  </div>
                </div>
              ) : (
                <div className="p-4 text-center text-[#718078] text-xs">
                  Click any merged MEP element in the 3D viewport to inspect its deterministic GUID, system, dimensions, and length.
                </div>
              )
            )}

            {sideTab === 'sizing' && (
              <div className="space-y-1.5">
                {model.sizingResults.map((s) => (
                  <div
                    key={s.service}
                    className="p-2 rounded bg-[#FAF7F2] dark:bg-[#192421] border border-[#E8DFD2] dark:border-[#1C3D34] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{s.service}</div>
                      <div className="text-[9px] text-[#718078] font-mono">
                        {s.designLoad} · {s.limitSummary}
                      </div>
                    </div>
                    <div className="text-right font-mono text-[10px] shrink-0 tabular-nums">
                      <div className="font-bold">{s.nominalSize}</div>
                      <div className={s.withinLimit ? 'text-emerald-600' : 'text-red-600'}>
                        {s.fillPct !== undefined ? `${s.fillPct}% fill` : s.velocityMps > 0 ? `${s.velocityMps} m/s` : 'OK'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {sideTab === 'clashes' && (
              <div className="space-y-2">
                {model.clashReport.bcfTopics.length === 0 ? (
                  <div className="p-4 rounded bg-emerald-500/10 border border-emerald-600/30 text-center space-y-1">
                    <ShieldCheck className="w-5 h-5 mx-auto text-emerald-600" />
                    <div className="font-bold text-emerald-800 dark:text-emerald-300">
                      0 MEP-to-MEP Hard Clashes
                    </div>
                    <div className="text-[10px] text-[#718078]">
                      {model.clashReport.penetrationCount} shaft riser penetrations properly tagged &quot;penetration&quot;.
                    </div>
                  </div>
                ) : (
                  model.clashReport.bcfTopics.map((topic) => (
                    <button
                      key={topic.guid}
                      type="button"
                      onClick={() => {
                        setIsolatedFloor(topic.floor);
                        camSetterRef.current?.(
                          [
                            topic.viewpoint.cameraPosition.x,
                            topic.viewpoint.cameraPosition.y,
                            topic.viewpoint.cameraPosition.z,
                          ],
                          [
                            topic.viewpoint.cameraTarget.x,
                            topic.viewpoint.cameraTarget.y,
                            topic.viewpoint.cameraTarget.z,
                          ]
                        );
                      }}
                      className="w-full text-left p-2 rounded border border-[#ff00ff]/50 bg-[#ff00ff]/5 hover:bg-[#ff00ff]/10 cursor-pointer space-y-0.5"
                    >
                      <div className="font-bold text-[10px]">{topic.title}</div>
                      <div className="text-[9px] text-[#718078]">{topic.description}</div>
                      <div className="font-mono text-[9px] text-[#B99A65]">
                        Click to jump BCF viewpoint →
                      </div>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
