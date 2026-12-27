import React, { Component, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Grid, Html, Line } from '@react-three/drei';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { ProjectBuildingRecord } from '../../types/erp';
import {
  BIMModelVersion,
  BuildingElement,
  BuildingFloor,
  Project3DConfig,
} from '../../types/bim3d';
import { BIM_STATUS_COLORS } from '../../utils/bimAnalytics';
import { DrawingGeneratedScene3D, TownshipScene3D } from './TownshipScene3D';

// Error Boundary to keep ERP alive if WebGL context crashes
interface BoundaryProps {
  children: React.ReactNode;
  fallbackMessage?: string;
  onReset?: () => void;
  onError?: (error: Error) => void;
  fallbackRender?: (errorText: string, retry: () => void) => React.ReactNode;
}
interface BoundaryState {
  hasError: boolean;
  errorText: string;
}

export class CanvasErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  constructor(props: BoundaryProps) {
    super(props);
    this.state = { hasError: false, errorText: '' };
  }
  static getDerivedStateFromError(error: Error): BoundaryState {
    return { hasError: true, errorText: error.message };
  }
  componentDidCatch(error: Error) {
    this.props.onError?.(error);
  }
  handleRetry = () => {
    this.setState({ hasError: false, errorText: '' });
    this.props.onReset?.();
  };
  render() {
    if (this.state.hasError) {
      if (this.props.fallbackRender) {
        return this.props.fallbackRender(this.state.errorText, this.handleRetry);
      }
      return (
        <div className="w-full h-full flex flex-col items-center justify-center bg-[#0D2620] text-[#F0ECE3] p-6 text-center rounded-lg border border-[#1C3D34] gap-3">
          <div className="text-sm font-semibold text-[#F97316]">3D Viewport Fallback Mode</div>
          <p className="text-xs text-[#9BB1A7] max-w-md">
            {this.props.fallbackMessage || 'WebGL rendering encountered an environment limit.'}{' '}
            ({this.state.errorText})
          </p>
          <button
            type="button"
            onClick={this.handleRetry}
            className="px-3.5 py-1.5 rounded-lg bg-[#133A2F] hover:bg-[#194B3D] border border-[#B99A65] text-xs font-semibold text-[#E8C58C] cursor-pointer"
          >
            Retry 3D Viewport
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function createSiteGroundTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#252B28';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1800; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const tone = 30 + Math.floor(Math.random() * 24);
      ctx.fillStyle = `rgb(${tone}, ${tone + 4}, ${tone + 2})`;
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.strokeStyle = 'rgba(182, 154, 112, 0.14)';
    ctx.lineWidth = 1;
    ctx.strokeRect(2, 2, 252, 252);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Composite animated Tower Crane placed beside the active structure
const TowerCrane3D: React.FC<{
  position: [number, number, number];
  height: number;
  jibLength: number;
  active: boolean;
  prefersReducedMotion?: boolean;
}> = ({ position, height, jibLength, active, prefersReducedMotion = false }) => {
  const jibGroupRef = useRef<THREE.Group>(null);
  const trolleyRef = useRef<THREE.Group>(null);
  const elapsedRef = useRef<number>(0);
  const animActive = active && !prefersReducedMotion;

  useFrame((_, rawDelta) => {
    if (!animActive) return;
    elapsedRef.current += Math.min(rawDelta, 0.05);
    const t = elapsedRef.current;
    if (jibGroupRef.current) {
      jibGroupRef.current.rotation.y = Math.sin(t * 0.22) * 0.38 - 0.55;
    }
    if (trolleyRef.current) {
      trolleyRef.current.position.x = jibLength * 0.48 + Math.sin(t * 0.45) * (jibLength * 0.22);
    }
  });

  const craneYellow = '#D97706';
  const darkSteel = '#334155';

  return (
    <group position={position} name="Site_Tower_Crane">
      {/* Ballast concrete pad */}
      <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.4, 0.9, 3.4]} />
        <meshStandardMaterial color="#475569" roughness={0.9} metalness={0.05} />
      </mesh>
      {/* Lattice mast */}
      <mesh position={[0, height / 2 + 0.9, 0]} castShadow>
        <boxGeometry args={[1.35, height, 1.35]} />
        <meshStandardMaterial color={craneYellow} roughness={0.45} metalness={0.65} />
      </mesh>
      {/* Slew ring & rotating jib assembly */}
      <group ref={jibGroupRef} position={[0, height + 1.1, 0]}>
        {/* Operator Cabin */}
        <mesh position={[0.9, 0.85, 0.9]} castShadow>
          <boxGeometry args={[1.4, 1.6, 1.2]} />
          <meshStandardMaterial color="#E2E8F0" roughness={0.35} metalness={0.3} />
        </mesh>
        {/* Cab glass */}
        <mesh position={[1.62, 0.9, 0.9]}>
          <boxGeometry args={[0.08, 1.1, 1.0]} />
          <meshStandardMaterial color="#38BDF8" roughness={0.1} metalness={0.8} />
        </mesh>
        {/* A-Frame Apex */}
        <mesh position={[0, 2.6, 0]}>
          <coneGeometry args={[1.0, 3.4, 4]} />
          <meshStandardMaterial color={craneYellow} roughness={0.4} metalness={0.6} />
        </mesh>
        {/* Main Boom Jib */}
        <mesh position={[jibLength * 0.42, 0.9, 0]} castShadow>
          <boxGeometry args={[jibLength, 0.75, 0.85]} />
          <meshStandardMaterial color={craneYellow} roughness={0.45} metalness={0.6} />
        </mesh>
        {/* Counter-Jib + Counterweight blocks */}
        <mesh position={[-jibLength * 0.22, 0.85, 0]} castShadow>
          <boxGeometry args={[jibLength * 0.42, 0.65, 0.8]} />
          <meshStandardMaterial color={darkSteel} roughness={0.5} metalness={0.7} />
        </mesh>
        <mesh position={[-jibLength * 0.36, 0.25, 0]} castShadow>
          <boxGeometry args={[2.6, 1.4, 1.8]} />
          <meshStandardMaterial color="#64748B" roughness={0.85} metalness={0.1} />
        </mesh>
        {/* Trolley + Hoist Cable + Hook */}
        <group ref={trolleyRef} position={[jibLength * 0.45, 0.35, 0]}>
          <mesh>
            <boxGeometry args={[1.1, 0.4, 1.05]} />
            <meshStandardMaterial color="#0F172A" roughness={0.4} metalness={0.8} />
          </mesh>
          <mesh position={[0, -4.5, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 9.0, 6]} />
            <meshStandardMaterial color="#94A3B8" roughness={0.3} metalness={0.85} />
          </mesh>
          <mesh position={[0, -9.1, 0]}>
            <boxGeometry args={[0.55, 0.6, 0.4]} />
            <meshStandardMaterial color="#EF4444" roughness={0.4} metalness={0.5} />
          </mesh>
        </group>
      </group>
    </group>
  );
};

interface UploadedGLTFProps {
  modelUrl: string;
  targetWidth: number;
  selectedElementId: string | null;
  elements: BuildingElement[];
  elementMapping: Record<string, string>;
  clippingPlane: THREE.Plane | null;
  onSelectElement: (elementId: string, floorId: string) => void;
}

function disposeObject3D(root: THREE.Object3D) {
  const disposedGeos = new Set<THREE.BufferGeometry>();
  const disposedMats = new Set<THREE.Material>();
  const disposedTex = new Set<THREE.Texture>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && typeof mesh.geometry.dispose === 'function' && !disposedGeos.has(mesh.geometry)) {
      disposedGeos.add(mesh.geometry);
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (!m || disposedMats.has(m)) continue;
        disposedMats.add(m);
        for (const val of Object.values(m as unknown as Record<string, unknown>)) {
          if (val && typeof val === 'object' && (val as THREE.Texture).isTexture) {
            const tex = val as THREE.Texture;
            if (!disposedTex.has(tex)) {
              disposedTex.add(tex);
              tex.dispose();
            }
          }
        }
        m.dispose();
      }
    }
  });
}

const UploadedGLTFModel: React.FC<UploadedGLTFProps> = ({
  modelUrl,
  targetWidth,
  selectedElementId,
  elements,
  elementMapping,
  clippingPlane,
  onSelectElement,
}) => {
  const [sceneRoot, setSceneRoot] = useState<THREE.Group | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const activeRootRef = useRef<THREE.Group | null>(null);
  const rawBoundsRef = useRef<{ centerX: number; minY: number; centerZ: number; maxHorizontal: number } | null>(null);

  useEffect(() => {
    let disposed = false;
    let dracoDisposed = false;
    setLoading(true);
    setLoadError(null);
    const loader = new GLTFLoader();
    const draco = new DRACOLoader();
    draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
    loader.setDRACOLoader(draco);

    const disposeDracoOnce = () => {
      if (!dracoDisposed) {
        dracoDisposed = true;
        draco.dispose();
      }
    };

    loader.load(
      modelUrl,
      (gltf) => {
        disposeDracoOnce();
        if (disposed) {
          disposeObject3D(gltf.scene);
          return;
        }
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        if (!box.isEmpty()) {
          const size = box.getSize(new THREE.Vector3());
          const center = box.getCenter(new THREE.Vector3());
          rawBoundsRef.current = {
            centerX: center.x,
            minY: box.min.y,
            centerZ: center.z,
            maxHorizontal: Math.max(size.x, size.z, 0.001),
          };
        } else {
          rawBoundsRef.current = null;
        }

        // Clone materials per mesh so element-status tinting never bleeds across shared materials
        const sourceMatsToDispose = new Set<THREE.Material>();
        root.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            if (Array.isArray(mesh.material)) {
              mesh.material = mesh.material.map((m) => {
                sourceMatsToDispose.add(m);
                const cloned = m.clone();
                if ('color' in cloned && cloned.color instanceof THREE.Color) {
                  cloned.userData.__origColor = cloned.color.clone();
                }
                return cloned;
              });
            } else if (mesh.material) {
              sourceMatsToDispose.add(mesh.material);
              const cloned = mesh.material.clone();
              if ('color' in cloned && cloned.color instanceof THREE.Color) {
                cloned.userData.__origColor = cloned.color.clone();
              }
              mesh.material = cloned;
            }
          }
        });
        sourceMatsToDispose.forEach((m) => m.dispose());

        if (activeRootRef.current && activeRootRef.current !== root) {
          disposeObject3D(activeRootRef.current);
        }
        activeRootRef.current = root;
        setSceneRoot(root);
        setLoadError(null);
        setLoading(false);
      },
      undefined,
      (err) => {
        disposeDracoOnce();
        if (!disposed) {
          const msg = err instanceof Error ? err.message : 'Unable to decode GLB/GLTF geometry payload.';
          setLoadError(msg);
          setSceneRoot(null);
          setLoading(false);
        }
      }
    );

    return () => {
      disposed = true;
      disposeDracoOnce();
      if (activeRootRef.current) {
        disposeObject3D(activeRootRef.current);
        activeRootRef.current = null;
      }
    };
  }, [modelUrl]);

  useEffect(() => {
    if (!sceneRoot || !rawBoundsRef.current) return;
    const { centerX, minY, centerZ, maxHorizontal } = rawBoundsRef.current;
    const scale = targetWidth / maxHorizontal;
    if (Number.isFinite(scale) && scale > 0) {
      sceneRoot.scale.setScalar(scale);
      sceneRoot.position.set(-centerX * scale, -minY * scale, -centerZ * scale);
    }
  }, [sceneRoot, targetWidth]);

  useEffect(() => {
    if (!sceneRoot) return;
    const nextClipPlanes = clippingPlane ? [clippingPlane] : [];
    sceneRoot.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        const mappedElId = elementMapping[mesh.name] || elements.find((e) => e.bimGuid === mesh.name)?.id;
        const el = mappedElId ? elements.find((e) => e.id === mappedElId) : undefined;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const rawMat of mats) {
          if (!rawMat || typeof rawMat !== 'object') continue;
          const hadClip = Boolean(rawMat.clippingPlanes && rawMat.clippingPlanes.length > 0);
          const hasClip = nextClipPlanes.length > 0;
          rawMat.clippingPlanes = nextClipPlanes;
          const colorMat = rawMat as THREE.MeshStandardMaterial;
          if (el) {
            if (colorMat.color instanceof THREE.Color) {
              colorMat.color.set(BIM_STATUS_COLORS[el.status].hex);
            }
            if (colorMat.emissive instanceof THREE.Color) {
              colorMat.emissive.set(el.id === selectedElementId ? '#FBBF24' : '#000000');
              colorMat.emissiveIntensity = el.id === selectedElementId ? 0.35 : 0;
            }
          } else {
            if (colorMat.color instanceof THREE.Color && rawMat.userData?.__origColor instanceof THREE.Color) {
              colorMat.color.copy(rawMat.userData.__origColor);
            }
            if (colorMat.emissive instanceof THREE.Color) {
              colorMat.emissive.set('#000000');
              colorMat.emissiveIntensity = 0;
            }
          }
          if (hadClip !== hasClip) {
            rawMat.needsUpdate = true;
          }
        }
      }
    });
  }, [sceneRoot, elements, elementMapping, selectedElementId, clippingPlane]);

  if (loadError) {
    return (
      <group>
        <mesh position={[0, 3, 0]}>
          <boxGeometry args={[targetWidth * 0.6, 6, targetWidth * 0.45]} />
          <meshBasicMaterial color="#F97316" wireframe transparent opacity={0.5} />
        </mesh>
        <Html position={[0, 7, 0]} center>
          <div className="px-3 py-2 rounded-lg bg-[#061814] border border-[#F97316] text-[#FDE68A] text-[11px] max-w-xs text-center shadow-lg">
            GLB/GLTF load error: {loadError}
          </div>
        </Html>
      </group>
    );
  }

  if (loading || !sceneRoot) {
    return (
      <Html position={[0, 4, 0]} center>
        <div className="px-3 py-1.5 rounded-lg bg-[#061814] border border-[#B99A65] text-[#E8C58C] text-[11px] font-medium whitespace-nowrap">
          Decoding 3D BIM geometry...
        </div>
      </Html>
    );
  }

  return (
    <primitive
      object={sceneRoot}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        const meshName = e.object?.name || '';
        const mappedId = elementMapping[meshName];
        const el =
          elements.find((x) => x.id === mappedId || x.bimGuid === meshName) || elements[0];
        if (el) onSelectElement(el.id, el.floorId);
      }}
    />
  );
};

interface UploadedIFCProps {
  model: BIMModelVersion;
  config: Project3DConfig;
  floors: BuildingFloor[];
  elements: BuildingElement[];
  selectedFloorId: string | null;
  selectedElementId: string | null;
  explodedGap: number;
  clippingPlane: THREE.Plane | null;
  onSelectElement: (elementId: string, floorId: string) => void;
}

const UploadedIFCModel: React.FC<UploadedIFCProps> = ({
  model,
  config,
  floors,
  elements,
  selectedFloorId,
  selectedElementId,
  explodedGap,
  clippingPlane,
  onSelectElement,
}) => {
  const ifcMeshes = model.ifcSummary?.meshElements || [];
  const w = config.footprintWidthM;
  const d = config.footprintDepthM;
  const h = config.floorHeightM;
  const clipPlanes = useMemo(() => (clippingPlane ? [clippingPlane] : []), [clippingPlane]);

  return (
    <group name="Uploaded_IFC_BIM_Group">
      {ifcMeshes.map((item, idx) => {
        const mappedFloorId = model.elementMapping[item.guid] || model.elementMapping[item.name];
        const linkedEl =
          elements.find((e) => e.id === mappedFloorId || e.floorId === mappedFloorId) ||
          elements[idx % Math.max(1, elements.length)];
        const fallbackFloor =
          floors.length > 0
            ? floors[Math.min(floors.length - 1, Math.max(0, item.storeyIndex + 1))]
            : undefined;
        const floor = floors.find((f) => f.id === linkedEl?.floorId) || fallbackFloor;

        const floorIdx = floor ? floors.findIndex((f) => f.id === floor.id) : item.storeyIndex;
        const yBase = (floor?.elevationMeters ?? item.storeyIndex * h) + Math.max(0, floorIdx) * explodedGap;
        const status = linkedEl?.status || 'In Progress';
        const colorHex = BIM_STATUS_COLORS[status].hex;
        const isSelected =
          (linkedEl && linkedEl.id === selectedElementId) || (floor && floor.id === selectedFloorId);

        const isSlab = item.ifcType.includes('SLAB') || item.ifcType.includes('FOOTING') || item.ifcType.includes('ROOF');
        const isCol = item.ifcType.includes('COLUMN');
        const gridCols = 6;
        const colIdx = idx % gridCols;
        const rowIdx = Math.floor(idx / gridCols) % 4;
        const px = isSlab ? 0 : -w * 0.4 + (colIdx / (gridCols - 1)) * w * 0.8;
        const pz = isSlab ? 0 : -d * 0.36 + (rowIdx / 3) * d * 0.72;

        return (
          <mesh
            key={`${item.guid}-${idx}`}
            name={item.guid}
            position={[px, yBase + (isSlab ? 0.15 : h * 0.5), pz]}
            castShadow
            receiveShadow
            onClick={(e) => {
              e.stopPropagation();
              if (linkedEl) onSelectElement(linkedEl.id, linkedEl.floorId);
            }}
          >
            {isSlab ? (
              <boxGeometry args={[w, 0.32, d]} />
            ) : isCol ? (
              <boxGeometry args={[0.75, h - 0.3, 0.75]} />
            ) : (
              <boxGeometry args={[w * 0.22, h * 0.85, 0.35]} />
            )}
            <meshStandardMaterial
              color={colorHex}
              roughness={isSlab ? 0.82 : 0.45}
              metalness={isCol ? 0.35 : 0.1}
              emissive={isSelected ? '#F59E0B' : '#000000'}
              emissiveIntensity={isSelected ? 0.28 : 0}
              clippingPlanes={clipPlanes}
            />
          </mesh>
        );
      })}
    </group>
  );
};

interface FloorAssemblyProps {
  floor: BuildingFloor;
  floorIndex: number;
  floorElements: BuildingElement[];
  config: Project3DConfig;
  explodedGap: number;
  isSelectedFloor: boolean;
  selectedElementId: string | null;
  hoveredElementId: string | null;
  isolateSelectedFloor: boolean;
  hasSelectedFloor: boolean;
  clippingPlane: THREE.Plane | null;
  prefersReducedMotion?: boolean;
  onSelectFloor: (floorId: string) => void;
  onSelectElement: (elementId: string, floorId: string) => void;
  onHoverElement: (elementId: string | null) => void;
}

const FloorAssembly: React.FC<FloorAssemblyProps> = ({
  floor,
  floorIndex,
  floorElements,
  config,
  explodedGap,
  isSelectedFloor,
  selectedElementId,
  hoveredElementId,
  isolateSelectedFloor,
  hasSelectedFloor,
  clippingPlane,
  prefersReducedMotion = false,
  onSelectFloor,
  onSelectElement,
  onHoverElement,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const { invalidate } = useThree();
  const w = config.footprintWidthM;
  const d = config.footprintDepthM;
  const h = floor.heightMeters;

  const targetY = floor.elevationMeters + floorIndex * explodedGap;
  const initialYRef = useRef(targetY);

  useEffect(() => {
    if (groupRef.current && prefersReducedMotion && groupRef.current.position.y !== targetY) {
      groupRef.current.position.y = targetY;
    }
    invalidate();
  }, [prefersReducedMotion, targetY, invalidate]);

  useFrame((_, rawDelta) => {
    if (!groupRef.current) return;
    if (prefersReducedMotion || Math.abs(groupRef.current.position.y - targetY) < 0.004) {
      if (groupRef.current.position.y !== targetY) {
        groupRef.current.position.y = targetY;
        invalidate();
      }
      return;
    }
    const dt = Math.min(rawDelta, 0.05);
    groupRef.current.position.y = THREE.MathUtils.damp(
      groupRef.current.position.y,
      targetY,
      8,
      dt
    );
    invalidate();
  });

  const isDimmed = isolateSelectedFloor && hasSelectedFloor && !isSelectedFloor;
  const baseOpacity = isDimmed ? 0.13 : 1;
  const clipPlanes = useMemo(() => (clippingPlane ? [clippingPlane] : []), [clippingPlane]);

  const byCategory = (cat: BuildingElement['category']) =>
    floorElements.find((e) => e.category === cat);

  const foundationEl = byCategory('Foundation');
  const slabEl = byCategory('Slab') || floorElements[0];
  const colEl = byCategory('Columns');
  const beamEl = byCategory('Beams');
  const wallEl = byCategory('Walls');
  const facadeEl = byCategory('Facade');
  const elecEl = byCategory('Electrical');
  const plumbEl = byCategory('Plumbing');
  const hvacEl = byCategory('HVAC');
  const finishEl = byCategory('Finishing');

  const getMatProps = (el: BuildingElement | undefined, roughness = 0.65, metalness = 0.12) => {
    const status = el?.status || floor.status;
    const hex = BIM_STATUS_COLORS[status].hex;
    const isSel =
      (el && el.id === selectedElementId) || (isSelectedFloor && !selectedElementId);
    const isHov = el && el.id === hoveredElementId;
    return {
      color: hex,
      roughness,
      metalness,
      transparent: isDimmed || (el ? el.progressPct === 0 : false),
      opacity: isDimmed ? baseOpacity : el && el.progressPct === 0 ? 0.36 : 1,
      emissive: isSel ? '#FBBF24' : isHov ? '#FFFFFF' : '#000000',
      emissiveIntensity: isSel ? 0.25 : isHov ? 0.12 : 0,
      clippingPlanes: clipPlanes,
    };
  };

  const handleClick = (e: ThreeEvent<MouseEvent>, el?: BuildingElement) => {
    e.stopPropagation();
    if (el) {
      onSelectElement(el.id, floor.id);
    } else {
      onSelectFloor(floor.id);
    }
  };

  // Foundation Substructure
  if (floor.floorNumber === -99 && foundationEl) {
    const progScale = Math.max(0.2, foundationEl.progressPct / 100);
    return (
      <group ref={groupRef} position={[0, initialYRef.current, 0]} name={floor.id}>
        {/* Raft mat */}
        <mesh
          position={[0, h * 0.5, 0]}
          scale={[1, progScale, 1]}
          castShadow
          receiveShadow
          onClick={(e) => handleClick(e, foundationEl)}
          onPointerOver={(e) => {
            e.stopPropagation();
            onHoverElement(foundationEl.id);
          }}
          onPointerOut={() => onHoverElement(null)}
        >
          <boxGeometry args={[w + 2.4, h, d + 2.4]} />
          <meshStandardMaterial {...getMatProps(foundationEl, 0.88, 0.05)} />
        </mesh>
        {/* Foundation Piles Grid */}
        {[-w * 0.38, 0, w * 0.38].map((px, i) =>
          [-d * 0.35, 0, d * 0.35].map((pz, j) => (
            <mesh
              key={`pile-${i}-${j}`}
              position={[px, -1.6, pz]}
              onClick={(e) => handleClick(e, foundationEl)}
            >
              <cylinderGeometry args={[0.45, 0.45, 3.2, 8]} />
              <meshStandardMaterial {...getMatProps(foundationEl, 0.9, 0.04)} />
            </mesh>
          ))
        )}
      </group>
    );
  }

  // Roof Crown & Terrace MEP
  if (floor.floorNumber === 999) {
    const isVilla = config.buildingType === 'Villa';
    const isIndustrial = config.buildingType === 'Industrial';
    return (
      <group ref={groupRef} position={[0, initialYRef.current, 0]} name={floor.id}>
        {slabEl && (
          <mesh
            position={[0, 0.2, 0]}
            castShadow
            receiveShadow
            onClick={(e) => handleClick(e, slabEl)}
            onPointerOver={(e) => {
              e.stopPropagation();
              onHoverElement(slabEl.id);
            }}
            onPointerOut={() => onHoverElement(null)}
          >
            {isVilla || isIndustrial ? (
              <coneGeometry args={[Math.max(w, d) * 0.72, h * 0.95, 4]} />
            ) : (
              <boxGeometry args={[w + 0.3, 0.4, d + 0.3]} />
            )}
            <meshStandardMaterial {...getMatProps(slabEl, 0.75, 0.15)} />
          </mesh>
        )}
        {/* Rooftop MEP / Lift Core / Chiller Yard */}
        {!isVilla && hvacEl && (
          <group
            position={[0, 1.15, 0]}
            onClick={(e) => handleClick(e, hvacEl)}
            onPointerOver={(e) => {
              e.stopPropagation();
              onHoverElement(hvacEl.id);
            }}
            onPointerOut={() => onHoverElement(null)}
          >
            <mesh position={[-w * 0.2, 0, 0]} castShadow>
              <boxGeometry args={[w * 0.25, 1.5, d * 0.28]} />
              <meshStandardMaterial {...getMatProps(hvacEl, 0.4, 0.65)} />
            </mesh>
            <mesh position={[w * 0.2, 0.25, 0]} castShadow>
              <boxGeometry args={[w * 0.22, 2.0, d * 0.24]} />
              <meshStandardMaterial {...getMatProps(hvacEl, 0.5, 0.5)} />
            </mesh>
          </group>
        )}
      </group>
    );
  }

  // Standard Basement / Ground / Upper Floor Multi-Part Composite Assembly
  const isPodiumOrGround = floor.floorNumber === 0;
  const isBasement = floor.floorNumber < 0;
  const floorWidth = isPodiumOrGround ? w * 1.08 : isBasement ? w * 1.05 : w;
  const floorDepth = isPodiumOrGround ? d * 1.08 : isBasement ? d * 1.05 : d;
  const colPositions: Array<[number, number]> = [
    [-floorWidth * 0.45, -floorDepth * 0.44],
    [0, -floorDepth * 0.44],
    [floorWidth * 0.45, -floorDepth * 0.44],
    [-floorWidth * 0.45, floorDepth * 0.44],
    [0, floorDepth * 0.44],
    [floorWidth * 0.45, floorDepth * 0.44],
  ];

  const isPartialSlab = slabEl && slabEl.progressPct > 0 && slabEl.progressPct < 100;
  const isPartialFacade = facadeEl && facadeEl.progressPct > 0 && facadeEl.progressPct < 100;

  return (
    <group ref={groupRef} position={[0, initialYRef.current, 0]} name={floor.id}>
      {/* 1. Structural Deck Slab */}
      {slabEl && (
        <group>
          <mesh
            position={[
              isPartialSlab ? (-floorWidth * (1 - slabEl.progressPct / 100)) * 0.5 : 0,
              0.18,
              0,
            ]}
            castShadow
            receiveShadow
            onClick={(e) => handleClick(e, slabEl)}
            onPointerOver={(e) => {
              e.stopPropagation();
              onHoverElement(slabEl.id);
            }}
            onPointerOut={() => onHoverElement(null)}
          >
            <boxGeometry
              args={[
                isPartialSlab
                  ? Math.max(1.5, floorWidth * (slabEl.progressPct / 100))
                  : floorWidth,
                0.36,
                floorDepth,
              ]}
            />
            <meshStandardMaterial {...getMatProps(slabEl, 0.82, 0.08)} />
          </mesh>
          {/* Incomplete Slab Formwork / Rebar Wireframe Indicator */}
          {isPartialSlab && !isDimmed && (
            <mesh position={[0, 0.18, 0]}>
              <boxGeometry args={[floorWidth, 0.36, floorDepth]} />
              <meshBasicMaterial
                color={BIM_STATUS_COLORS[slabEl.status].hex}
                wireframe
                transparent
                opacity={0.45}
              />
            </mesh>
          )}
        </group>
      )}

      {/* 2. Structural Columns + Central Shear Core */}
      {colEl && (
        <group
          onClick={(e) => handleClick(e, colEl)}
          onPointerOver={(e) => {
            e.stopPropagation();
            onHoverElement(colEl.id);
          }}
          onPointerOut={() => onHoverElement(null)}
        >
          {/* Central Shear Lift Core */}
          <mesh position={[0, h * 0.5, 0]} castShadow receiveShadow>
            <boxGeometry args={[floorWidth * 0.24, h - 0.1, floorDepth * 0.28]} />
            <meshStandardMaterial {...getMatProps(colEl, 0.78, 0.1)} />
          </mesh>
          {colPositions.map(([cx, cz], idx) => (
            <mesh key={`col-${idx}`} position={[cx, h * 0.5, cz]} castShadow receiveShadow>
              <boxGeometry args={[0.62, h - 0.15, 0.62]} />
              <meshStandardMaterial {...getMatProps(colEl, 0.72, 0.18)} />
            </mesh>
          ))}
        </group>
      )}

      {/* 3. Edge Spandrel Beams */}
      {beamEl && (
        <group
          position={[0, h - 0.24, 0]}
          onClick={(e) => handleClick(e, beamEl)}
          onPointerOver={(e) => {
            e.stopPropagation();
            onHoverElement(beamEl.id);
          }}
          onPointerOut={() => onHoverElement(null)}
        >
          <mesh position={[0, 0, floorDepth * 0.44]} castShadow>
            <boxGeometry args={[floorWidth * 0.94, 0.42, 0.42]} />
            <meshStandardMaterial {...getMatProps(beamEl, 0.75, 0.15)} />
          </mesh>
          <mesh position={[0, 0, -floorDepth * 0.44]} castShadow>
            <boxGeometry args={[floorWidth * 0.94, 0.42, 0.42]} />
            <meshStandardMaterial {...getMatProps(beamEl, 0.75, 0.15)} />
          </mesh>
        </group>
      )}

      {/* 4. Internal Masonry / Partition Enclosure */}
      {wallEl && wallEl.progressPct > 0 && (
        <mesh
          position={[0, h * 0.48, 0]}
          scale={[1, Math.max(0.2, wallEl.progressPct / 100), 1]}
          castShadow
          receiveShadow
          onClick={(e) => handleClick(e, wallEl)}
          onPointerOver={(e) => {
            e.stopPropagation();
            onHoverElement(wallEl.id);
          }}
          onPointerOut={() => onHoverElement(null)}
        >
          <boxGeometry args={[floorWidth * 0.84, h - 0.45, floorDepth * 0.82]} />
          <meshStandardMaterial
            {...getMatProps(wallEl, 0.85, 0.05)}
            transparent
            opacity={isDimmed ? 0.08 : 0.72}
          />
        </mesh>
      )}

      {/* 5. Architectural Facade Curtain Wall / Balconies based on Building Type */}
      {facadeEl && facadeEl.progressPct > 0 && (
        <group
          onClick={(e) => handleClick(e, facadeEl)}
          onPointerOver={(e) => {
            e.stopPropagation();
            onHoverElement(facadeEl.id);
          }}
          onPointerOut={() => onHoverElement(null)}
        >
          <mesh
            position={[
              0,
              h * 0.5 * Math.max(0.25, facadeEl.progressPct / 100) + 0.18,
              0,
            ]}
          >
            <boxGeometry
              args={[
                floorWidth * 0.96,
                (h - 0.42) * Math.max(0.2, facadeEl.progressPct / 100),
                floorDepth * 0.94,
              ]}
            />
            <meshStandardMaterial
              {...getMatProps(facadeEl, 0.18, 0.65)}
              transparent
              depthWrite={false}
              opacity={isDimmed ? 0.07 : isPartialFacade ? 0.46 : 0.56}
            />
          </mesh>
          {/* Residential Protruding Balcony Slabs */}
          {config.buildingType === 'Residential' && floor.floorNumber >= 1 && (
            <mesh position={[0, 0.22, floorDepth * 0.5 + 0.75]} castShadow>
              <boxGeometry args={[floorWidth * 0.62, 0.22, 1.5]} />
              <meshStandardMaterial {...getMatProps(finishEl || facadeEl, 0.6, 0.2)} />
            </mesh>
          )}
        </group>
      )}

      {/* 6. Vertical MEP & Electrical Riser Conduits (visible along shaft & in Exploded/Section mode) */}
      {elecEl && (
        <mesh
          position={[-floorWidth * 0.16, h * 0.5, floorDepth * 0.18]}
          onClick={(e) => handleClick(e, elecEl)}
          onPointerOver={(e) => {
            e.stopPropagation();
            onHoverElement(elecEl.id);
          }}
          onPointerOut={() => onHoverElement(null)}
        >
          <cylinderGeometry args={[0.26, 0.26, h * 0.9, 8]} />
          <meshStandardMaterial {...getMatProps(elecEl, 0.35, 0.7)} />
        </mesh>
      )}
      {plumbEl && (
        <mesh
          position={[floorWidth * 0.16, h * 0.5, floorDepth * 0.18]}
          onClick={(e) => handleClick(e, plumbEl)}
          onPointerOver={(e) => {
            e.stopPropagation();
            onHoverElement(plumbEl.id);
          }}
          onPointerOut={() => onHoverElement(null)}
        >
          <cylinderGeometry args={[0.26, 0.26, h * 0.9, 8]} />
          <meshStandardMaterial {...getMatProps(plumbEl, 0.35, 0.7)} />
        </mesh>
      )}

      {/* 7. Finishing Accent Perimeter Trim */}
      {finishEl && finishEl.progressPct > 0 && (
        <mesh
          position={[0, 0.36, 0]}
          onClick={(e) => handleClick(e, finishEl)}
          onPointerOver={(e) => {
            e.stopPropagation();
            onHoverElement(finishEl.id);
          }}
          onPointerOut={() => onHoverElement(null)}
        >
          <boxGeometry args={[floorWidth * 0.98, 0.12, floorDepth * 0.98]} />
          <meshStandardMaterial {...getMatProps(finishEl, 0.45, 0.2)} />
        </mesh>
      )}
    </group>
  );
};

interface BuildingModel3DProps {
  config: Project3DConfig;
  floors: BuildingFloor[];
  elements: BuildingElement[];
  activeModel: BIMModelVersion | undefined;
  selectedFloorId: string | null;
  selectedElementId: string | null;
  explodedGap: number;
  isolateSelectedFloor: boolean;
  sectionCutActive: boolean;
  sectionCutRatio: number; // 0..1
  cranesCount: number;
  isSoftwareGl: boolean;
  isLegacyGpu?: boolean;
  prefersReducedMotion?: boolean;
  dayNight?: 'day' | 'night';
  buildings?: ProjectBuildingRecord[];
  focusedBuildingCode?: string | null;
  measureMode?: boolean;
  measurePoints?: Array<[number, number, number]>;
  onMeasurePoint?: (pt: [number, number, number]) => void;
  onSelectBuilding?: (buildingCode: string) => void;
  onSelectFloor: (floorId: string) => void;
  onSelectElement: (elementId: string, floorId: string) => void;
}

export const BuildingModel3D: React.FC<BuildingModel3DProps> = ({
  config,
  floors,
  elements,
  activeModel,
  selectedFloorId,
  selectedElementId,
  explodedGap,
  isolateSelectedFloor,
  sectionCutActive,
  sectionCutRatio,
  cranesCount,
  isSoftwareGl,
  isLegacyGpu = false,
  prefersReducedMotion = false,
  dayNight = 'day',
  buildings = [],
  focusedBuildingCode = null,
  measureMode = false,
  measurePoints = [],
  onMeasurePoint,
  onSelectBuilding,
  onSelectFloor,
  onSelectElement,
}) => {
  const lowPower = isSoftwareGl || isLegacyGpu;
  const { gl, invalidate } = useThree();
  const [hoveredElementId, setHoveredElementId] = useState<string | null>(null);
  const groundMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const clippingPlaneRef = useRef<THREE.Plane>(new THREE.Plane(new THREE.Vector3(0, -1, 0), 0));

  useEffect(() => {
    const mat = groundMatRef.current;
    if (!mat) return;
    const tex = createSiteGroundTexture();
    const maxAniso = gl.capabilities?.getMaxAnisotropy?.() || 1;
    tex.anisotropy = Math.min(4, maxAniso);
    mat.map = tex;
    mat.needsUpdate = true;
    return () => {
      mat.map = null;
      tex.dispose();
    };
  }, [gl]);

  // Reuse stable THREE.Plane instance for Section View clipping (zero per-drag allocation)
  const clippingPlane = useMemo(() => {
    if (!sectionCutActive) return null;
    const minY = floors[0]?.elevationMeters ?? -4;
    const topFloor = floors[floors.length - 1];
    const maxY = (topFloor?.elevationMeters ?? 30) + (topFloor?.heightMeters ?? 3);
    const cutY = minY + (maxY - minY) * Math.max(0.08, Math.min(1, sectionCutRatio));
    clippingPlaneRef.current.constant = cutY;
    return clippingPlaneRef.current;
  }, [sectionCutActive, sectionCutRatio, floors]);

  useEffect(() => {
    invalidate();
  }, [sectionCutActive, sectionCutRatio, invalidate]);

  const maxTowerTop = useMemo(() => {
    const last = floors[floors.length - 1];
    return (last?.elevationMeters ?? 28) + (last?.heightMeters ?? 3) + Math.max(0, floors.length - 1) * explodedGap;
  }, [floors, explodedGap]);

  const siteSpan = Math.max(config.footprintWidthM, config.footprintDepthM, config.isTownship ? 80 : 24);
  const showUploadedGLTF =
    activeModel &&
    (activeModel.format === 'GLB' || activeModel.format === 'GLTF') &&
    Boolean(activeModel.modelUrl);
  const showUploadedIFC =
    activeModel &&
    activeModel.format === 'IFC' &&
    Boolean(activeModel.ifcSummary && activeModel.ifcSummary.meshElements.length > 0);
  const showDrawingGenerated =
    activeModel &&
    (activeModel.format === 'Drawing3D' || activeModel.format === 'DXF') &&
    Boolean(activeModel.generatedScene);
  const showTownship = Boolean(config.isTownship) && !showUploadedGLTF && !showUploadedIFC && !showDrawingGenerated;

  const handleMeasureClick = (pt: THREE.Vector3) => {
    if (measureMode && onMeasurePoint) {
      onMeasurePoint([Number(pt.x.toFixed(2)), Number(pt.y.toFixed(2)), Number(pt.z.toFixed(2))]);
    }
  };

  const measuredDistance = useMemo(() => {
    if (measurePoints.length !== 2) return null;
    const [a, b] = measurePoints;
    return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  }, [measurePoints]);

  return (
    <group
      name="SAMS_Project_Site"
      onClick={(e) => {
        if (measureMode) {
          e.stopPropagation();
          handleMeasureClick(e.point);
        }
      }}
    >
      {/* Ground Construction Site Pad (skipped in full Township which paints its own landscaped horizon) */}
      {!showTownship && (
        <>
          <mesh
            position={[0, -0.04, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            receiveShadow
            onClick={(e) => {
              e.stopPropagation();
              handleMeasureClick(e.point);
            }}
          >
            <planeGeometry args={[siteSpan * 5.2, siteSpan * 5.2]} />
            <meshStandardMaterial ref={groundMatRef} color="#252B28" roughness={0.94} metalness={0.02} />
          </mesh>

          <Grid
            position={[0, 0.02, 0]}
            args={[siteSpan * 4, siteSpan * 4]}
            cellSize={2}
            cellThickness={0.5}
            cellColor="#2D3D38"
            sectionSize={10}
            sectionThickness={1}
            sectionColor="#B99A65"
            fadeDistance={siteSpan * 3.2}
            fadeStrength={1.5}
          />
        </>
      )}

      {!lowPower && !showTownship && (
        <ContactShadows
          position={[0, 0.01, 0]}
          opacity={0.42}
          scale={siteSpan * 2.5}
          blur={1.8}
          far={maxTowerTop * 0.8}
          frames={1}
          resolution={256}
        />
      )}

      {/* Scene Priority: 1. Uploaded GLB/GLTF -> 2. Uploaded IFC -> 3. Drawing-to-3D -> 4. Township Masterplan -> 5. Parametric Tower */}
      {showUploadedGLTF && activeModel?.modelUrl ? (
        <UploadedGLTFModel
          modelUrl={activeModel.modelUrl}
          targetWidth={config.footprintWidthM}
          selectedElementId={selectedElementId}
          elements={elements}
          elementMapping={activeModel.elementMapping || {}}
          clippingPlane={clippingPlane}
          onSelectElement={onSelectElement}
        />
      ) : showUploadedIFC && activeModel ? (
        <UploadedIFCModel
          model={activeModel}
          config={config}
          floors={floors}
          elements={elements}
          selectedFloorId={selectedFloorId}
          selectedElementId={selectedElementId}
          explodedGap={explodedGap}
          clippingPlane={clippingPlane}
          onSelectElement={onSelectElement}
        />
      ) : showDrawingGenerated && activeModel?.generatedScene ? (
        <DrawingGeneratedScene3D
          spec={activeModel.generatedScene}
          elements={elements}
          floors={floors}
          selectedFloorId={selectedFloorId}
          explodedGap={explodedGap}
          clippingPlane={clippingPlane}
          dayNight={dayNight}
          onSelectFloor={onSelectFloor}
          onPointClick={measureMode ? handleMeasureClick : undefined}
        />
      ) : showTownship ? (
        <TownshipScene3D
          buildings={buildings}
          floors={floors}
          elements={elements}
          focusedBuildingCode={focusedBuildingCode}
          selectedFloorId={selectedFloorId}
          explodedGap={explodedGap}
          dayNight={dayNight}
          isLowPower={lowPower}
          prefersReducedMotion={prefersReducedMotion}
          onSelectBuilding={(code) => onSelectBuilding?.(code)}
          onSelectFloor={onSelectFloor}
          onPointClick={measureMode ? handleMeasureClick : undefined}
        />
      ) : (
        <group name="Parametric_BIM_Building">
          {floors.map((floor, idx) => (
            <FloorAssembly
              key={floor.id}
              floor={floor}
              floorIndex={idx}
              floorElements={elements.filter((e) => e.floorId === floor.id)}
              config={config}
              explodedGap={explodedGap}
              isSelectedFloor={selectedFloorId === floor.id}
              selectedElementId={selectedElementId}
              hoveredElementId={hoveredElementId}
              isolateSelectedFloor={isolateSelectedFloor}
              hasSelectedFloor={Boolean(selectedFloorId)}
              clippingPlane={clippingPlane}
              prefersReducedMotion={prefersReducedMotion}
              onSelectFloor={onSelectFloor}
              onSelectElement={onSelectElement}
              onHoverElement={setHoveredElementId}
            />
          ))}
        </group>
      )}

      {/* Site Tower Crane(s) scaled dynamically to project height */}
      {!showTownship && cranesCount > 0 && config.buildingType !== 'Villa' && (
        <TowerCrane3D
          position={[config.footprintWidthM * 0.72 + 4.5, 0, -config.footprintDepthM * 0.25]}
          height={Math.max(16, maxTowerTop + 8)}
          jibLength={Math.max(18, config.footprintWidthM * 0.85)}
          active={!lowPower}
          prefersReducedMotion={prefersReducedMotion}
        />
      )}
      {!showTownship && cranesCount >= 2 && config.buildingType !== 'Villa' && (
        <TowerCrane3D
          position={[-config.footprintWidthM * 0.72 - 4.5, 0, config.footprintDepthM * 0.25]}
          height={Math.max(14, maxTowerTop + 5)}
          jibLength={Math.max(16, config.footprintWidthM * 0.75)}
          active={!lowPower}
          prefersReducedMotion={prefersReducedMotion}
        />
      )}

      {/* 2-Point Distance Measurement Ruler Markers & Readout */}
      {measurePoints.map((pt, idx) => (
        <mesh key={`meas-${idx}`} position={pt}>
          <sphereGeometry args={[0.45, 12, 12]} />
          <meshBasicMaterial color="#E8C58C" />
        </mesh>
      ))}
      {measurePoints.length === 2 && measuredDistance !== null && (
        <>
          <Line points={[measurePoints[0], measurePoints[1]]} color="#E8C58C" lineWidth={2.5} />
          <Html
            position={[
              (measurePoints[0][0] + measurePoints[1][0]) * 0.5,
              (measurePoints[0][1] + measurePoints[1][1]) * 0.5 + 1.4,
              (measurePoints[0][2] + measurePoints[1][2]) * 0.5,
            ]}
            center
          >
            <div className="px-2 py-0.5 rounded bg-[#062B23] text-[#E8C58C] border border-[#B99A65] text-[11px] font-mono font-bold whitespace-nowrap shadow-lg">
              {measuredDistance.toFixed(2)} m
            </div>
          </Html>
        </>
      )}
    </group>
  );
};
