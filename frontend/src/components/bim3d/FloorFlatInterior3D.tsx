import React, { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import { Html, Line } from '@react-three/drei';
import {
  FlatInteriorSpec,
  FlatMEPEAComponent,
  FlatRoomDef,
  FlatWallSegment,
  FloorLayoutSpec,
  MEPEALayerKey,
} from '../../types/bim3d';
import { MEPEA_LAYER_COLOR_MAP } from '../../utils/flatInteriorBuilder';

const PIPE_COLORS: Record<string, string> = {
  cw: '#3B82F6',
  hw: '#EF4444',
  drain: '#10B981',
  fire: '#F97316',
};

function WallMesh({
  wall,
  wallOpacity,
  highlight,
  clipPlane,
  onClick,
}: {
  wall: FlatWallSegment;
  wallOpacity: number;
  highlight?: boolean;
  clipPlane?: THREE.Plane | null;
  onClick?: (e: ThreeEvent<MouseEvent>) => void;
}) {
  const dx = wall.x2 - wall.x1;
  const dz = wall.z2 - wall.z1;
  const length = Math.max(0.08, Math.hypot(dx, dz));
  const angle = Math.atan2(dx, dz);
  const cx = (wall.x1 + wall.x2) / 2;
  const cz = (wall.z1 + wall.z2) / 2;
  const clippingPlanes = clipPlane ? [clipPlane] : undefined;

  return (
    <mesh
      position={[cx, wall.heightM / 2, cz]}
      rotation={[0, angle, 0]}
      castShadow
      receiveShadow
      onClick={onClick}
    >
      <boxGeometry args={[wall.thicknessM, wall.heightM, length]} />
      <meshStandardMaterial
        color={highlight ? '#E8C58C' : wall.isExterior ? '#C9C4B9' : '#DFDAD0'}
        roughness={0.82}
        metalness={0.04}
        transparent={wallOpacity < 0.99}
        opacity={wallOpacity}
        clippingPlanes={clippingPlanes}
        side={wallOpacity < 0.99 ? THREE.DoubleSide : THREE.FrontSide}
      />
    </mesh>
  );
}

function RoomFurniture({ room }: { room: FlatRoomDef }) {
  const rx = room.x;
  const rz = room.z;
  const rw = room.widthM;
  const rd = room.depthM;

  if (room.kind === 'master_bedroom' || room.kind === 'bedroom') {
    const bedW = Math.min(1.65, rw * 0.56);
    const bedD = Math.min(1.95, rd * 0.56);
    return (
      <group position={[rx, 0, rz]}>
        {/* Bed frame + mattress */}
        <mesh position={[0, 0.24, -rd * 0.14]} castShadow receiveShadow>
          <boxGeometry args={[bedW, 0.34, bedD]} />
          <meshStandardMaterial color="#8E6F4E" roughness={0.72} />
        </mesh>
        <mesh position={[0, 0.44, -rd * 0.14]} castShadow receiveShadow>
          <boxGeometry args={[bedW - 0.08, 0.14, bedD - 0.08]} />
          <meshStandardMaterial color="#F2EDE4" roughness={0.9} />
        </mesh>
        {/* Pillows */}
        <mesh position={[-bedW * 0.24, 0.54, -rd * 0.14 - bedD * 0.35]} castShadow>
          <boxGeometry args={[bedW * 0.34, 0.1, 0.34]} />
          <meshStandardMaterial color="#D6C9B4" roughness={0.9} />
        </mesh>
        <mesh position={[bedW * 0.24, 0.54, -rd * 0.14 - bedD * 0.35]} castShadow>
          <boxGeometry args={[bedW * 0.34, 0.1, 0.34]} />
          <meshStandardMaterial color="#D6C9B4" roughness={0.9} />
        </mesh>
        {/* Wardrobe */}
        <mesh position={[rw * 0.34, 1.0, rd * 0.2]} castShadow receiveShadow>
          <boxGeometry args={[Math.min(0.6, rw * 0.2), 1.98, Math.min(1.5, rd * 0.42)]} />
          <meshStandardMaterial color="#9F8160" roughness={0.62} />
        </mesh>
      </group>
    );
  }

  if (room.kind === 'living') {
    return (
      <group position={[rx, 0, rz]}>
        {/* Area Rug */}
        <mesh position={[0, 0.045, 0]} receiveShadow>
          <boxGeometry args={[Math.min(2.6, rw * 0.72), 0.02, Math.min(1.8, rd * 0.52)]} />
          <meshStandardMaterial color="#C8B698" roughness={0.95} />
        </mesh>
        {/* Sofa */}
        <mesh position={[0, 0.26, -rd * 0.26]} castShadow receiveShadow>
          <boxGeometry args={[Math.min(2.1, rw * 0.65), 0.42, 0.74]} />
          <meshStandardMaterial color="#46635A" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.56, -rd * 0.26 - 0.28]} castShadow>
          <boxGeometry args={[Math.min(2.1, rw * 0.65), 0.38, 0.18]} />
          <meshStandardMaterial color="#38524A" roughness={0.85} />
        </mesh>
        {/* Coffee Table */}
        <mesh position={[0, 0.24, 0.12]} castShadow receiveShadow>
          <boxGeometry args={[0.95, 0.36, 0.52]} />
          <meshStandardMaterial color="#6F563C" roughness={0.48} />
        </mesh>
      </group>
    );
  }

  if (room.kind === 'dining') {
    return (
      <group position={[rx, 0, rz]}>
        <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
          <boxGeometry args={[Math.min(1.5, rw * 0.62), 0.08, Math.min(0.95, rd * 0.44)]} />
          <meshStandardMaterial color="#7B5E42" roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.22, 0]} castShadow>
          <boxGeometry args={[0.26, 0.4, 0.52]} />
          <meshStandardMaterial color="#584330" roughness={0.6} />
        </mesh>
        {[-0.55, 0.55].map((cx) =>
          [-0.52, 0.52].map((cz) => (
            <mesh key={`${cx}-${cz}`} position={[cx, 0.24, cz]} castShadow>
              <boxGeometry args={[0.36, 0.42, 0.36]} />
              <meshStandardMaterial color="#9E8264" roughness={0.65} />
            </mesh>
          ))
        )}
      </group>
    );
  }

  if (room.kind === 'kitchen') {
    return (
      <group position={[rx, 0, rz]}>
        {/* Kitchen Counter */}
        <mesh position={[0, 0.45, rd * 0.32]} castShadow receiveShadow>
          <boxGeometry args={[Math.min(rw - 0.3, 2.4), 0.84, 0.62]} />
          <meshStandardMaterial color="#3A403E" roughness={0.32} metalness={0.18} />
        </mesh>
        <mesh position={[0, 0.88, rd * 0.32]} castShadow>
          <boxGeometry args={[Math.min(rw - 0.28, 2.44), 0.05, 0.66]} />
          <meshStandardMaterial color="#1F2423" roughness={0.22} metalness={0.35} />
        </mesh>
        {/* Hob */}
        <mesh position={[-0.38, 0.92, rd * 0.32]}>
          <boxGeometry args={[0.56, 0.03, 0.42]} />
          <meshStandardMaterial color="#111827" roughness={0.18} metalness={0.6} />
        </mesh>
        {/* Sink */}
        <mesh position={[0.45, 0.91, rd * 0.32]}>
          <boxGeometry args={[0.52, 0.03, 0.38]} />
          <meshStandardMaterial color="#94A3B8" roughness={0.2} metalness={0.85} />
        </mesh>
      </group>
    );
  }

  if (room.kind === 'bathroom') {
    return (
      <group position={[rx, 0, rz]}>
        {/* WC */}
        <mesh position={[-rw * 0.18, 0.24, -rd * 0.22]} castShadow>
          <boxGeometry args={[0.38, 0.42, 0.56]} />
          <meshStandardMaterial color="#F1F5F9" roughness={0.18} metalness={0.05} />
        </mesh>
        {/* Basin */}
        <mesh position={[rw * 0.2, 0.42, rd * 0.22]} castShadow>
          <boxGeometry args={[0.46, 0.16, 0.38]} />
          <meshStandardMaterial color="#E2E8F0" roughness={0.18} metalness={0.08} />
        </mesh>
        {/* Shower glass screen */}
        <mesh position={[rw * 0.05, 0.95, -rd * 0.12]}>
          <boxGeometry args={[0.04, 1.85, rd * 0.42]} />
          <meshPhysicalMaterial
            color="#BAE6FD"
            transparent
            opacity={0.32}
            roughness={0.08}
            metalness={0.0}
          />
        </mesh>
      </group>
    );
  }

  if (room.kind === 'balcony') {
    return (
      <group position={[rx, 0, rz]}>
        {/* Planter Box */}
        <mesh position={[0, 0.22, -rd * 0.34]} castShadow>
          <boxGeometry args={[Math.min(1.0, rw * 0.72), 0.36, 0.34]} />
          <meshStandardMaterial color="#8B5A2B" roughness={0.78} />
        </mesh>
        <mesh position={[0, 0.58, -rd * 0.34]} castShadow>
          <sphereGeometry args={[0.28, 12, 10]} />
          <meshStandardMaterial color="#3F7D42" roughness={0.85} />
        </mesh>
        {/* Balcony Railing */}
        <mesh position={[rw * 0.45, 0.55, 0]}>
          <boxGeometry args={[0.05, 1.05, rd - 0.1]} />
          <meshPhysicalMaterial
            color="#7DD3FC"
            transparent
            opacity={0.28}
            roughness={0.1}
          />
        </mesh>
      </group>
    );
  }

  return null;
}

function CeilingFanNode({
  component,
  selected,
  animateFans,
  prefersReducedMotion,
  onSelect,
}: {
  component: FlatMEPEAComponent;
  selected: boolean;
  animateFans: boolean;
  prefersReducedMotion: boolean;
  onSelect: () => void;
}) {
  const bladesRef = useRef<THREE.Group>(null);
  useFrame((_, rawDelta) => {
    if (!bladesRef.current || !animateFans || prefersReducedMotion) return;
    bladesRef.current.rotation.y += Math.min(rawDelta, 0.05) * 7.5;
  });

  const color = selected ? '#FFFFFF' : '#F59E0B';
  return (
    <group
      position={[component.x, component.y, component.z]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {/* Downrod */}
      <mesh position={[0, 0.18, 0]}>
        <cylinderGeometry args={[0.02, 0.02, 0.36, 10]} />
        <meshStandardMaterial color={selected ? '#FFFFFF' : '#334155'} metalness={0.7} roughness={0.3} />
      </mesh>
      <group ref={bladesRef}>
        <mesh>
          <cylinderGeometry args={[0.11, 0.11, 0.07, 16]} />
          <meshStandardMaterial
            color={color}
            emissive={selected ? '#F59E0B' : '#000000'}
            emissiveIntensity={selected ? 0.65 : 0}
            metalness={0.45}
            roughness={0.32}
          />
        </mesh>
        {[0, (2 * Math.PI) / 3, (4 * Math.PI) / 3].map((ang) => (
          <mesh key={ang} rotation={[0, ang, 0]} position={[Math.sin(ang) * 0.32, 0, Math.cos(ang) * 0.32]}>
            <boxGeometry args={[0.11, 0.015, 0.56]} />
            <meshStandardMaterial color={selected ? '#FDE68A' : '#D97706'} roughness={0.35} metalness={0.4} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function MEPEAComponentNode({
  component,
  selected,
  animateFans,
  prefersReducedMotion,
  onSelect,
}: {
  component: FlatMEPEAComponent;
  selected: boolean;
  animateFans: boolean;
  prefersReducedMotion: boolean;
  onSelect: (c: FlatMEPEAComponent) => void;
}) {
  const handleSelect = () => onSelect(component);

  // Linear pipes / conduits / ducts
  if (component.pathPoints && component.pathPoints.length >= 2) {
    const pts = component.pathPoints.map((p) => new THREE.Vector3(p.x, p.y, p.z));
    let lineColor = MEPEA_LAYER_COLOR_MAP[component.layer];
    if (component.layer === 'P') {
      lineColor = PIPE_COLORS[component.subtype || 'cw'] || '#3B82F6';
    } else if (component.layer === 'M') {
      lineColor = '#06B6D4';
    } else if (component.layer === 'E') {
      lineColor = '#F59E0B';
    }
    const radius = component.layer === 'M' ? 0.095 : component.subtype === 'drain' ? 0.048 : 0.032;

    return (
      <group
        onClick={(e) => {
          e.stopPropagation();
          handleSelect();
        }}
      >
        <Line points={pts} color={selected ? '#FFFFFF' : lineColor} lineWidth={selected ? 5 : 3} />
        {pts.slice(0, -1).map((p1, idx) => {
          const p2 = pts[idx + 1];
          const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
          const dir = new THREE.Vector3().subVectors(p2, p1);
          const len = Math.max(0.05, dir.length());
          const quat = new THREE.Quaternion().setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            dir.clone().normalize()
          );
          return (
            <mesh key={`${component.id}-seg-${idx}`} position={mid} quaternion={quat}>
              {component.layer === 'M' ? (
                <boxGeometry args={[radius * 2.6, len, radius * 1.4]} />
              ) : (
                <cylinderGeometry args={[radius, radius, len, 10]} />
              )}
              <meshStandardMaterial
                color={selected ? '#FFFFFF' : lineColor}
                emissive={selected ? lineColor : '#000000'}
                emissiveIntensity={selected ? 0.65 : 0}
                roughness={0.35}
                metalness={component.layer === 'M' ? 0.6 : 0.25}
              />
            </mesh>
          );
        })}
      </group>
    );
  }

  if (component.kind === 'ceiling_fan') {
    return (
      <CeilingFanNode
        component={component}
        selected={selected}
        animateFans={animateFans}
        prefersReducedMotion={prefersReducedMotion}
        onSelect={handleSelect}
      />
    );
  }

  const baseColor =
    component.layer === 'P'
      ? PIPE_COLORS[component.subtype || 'cw'] || '#3B82F6'
      : MEPEA_LAYER_COLOR_MAP[component.layer];

  const isCylinder =
    component.kind === 'led_light' ||
    component.kind === 'smoke_detector' ||
    component.kind === 'wifi_ap' ||
    component.kind === 'extinguisher';

  return (
    <group
      position={[component.x, component.y, component.z]}
      rotation={[0, component.rotationY || 0, 0]}
      onClick={(e) => {
        e.stopPropagation();
        handleSelect();
      }}
    >
      <mesh castShadow>
        {isCylinder ? (
          <cylinderGeometry
            args={[
              Math.max(0.08, component.widthM / 2),
              Math.max(0.08, component.widthM / 2),
              Math.max(0.05, component.heightM),
              16,
            ]}
          />
        ) : (
          <boxGeometry
            args={[
              Math.max(0.12, component.widthM),
              Math.max(0.08, component.heightM),
              Math.max(0.12, component.depthM),
            ]}
          />
        )}
        <meshStandardMaterial
          color={
            selected
              ? '#FFFFFF'
              : component.kind === 'exit_sign'
              ? '#10B981'
              : component.kind === 'ac_split'
              ? '#E0F2FE'
              : component.kind === 'extinguisher'
              ? '#DC2626'
              : component.kind === 'led_light'
              ? '#FEF08A'
              : component.kind === 'wc'
              ? '#F1F5F9'
              : baseColor
          }
          emissive={
            selected
              ? baseColor
              : component.kind === 'led_light'
              ? '#FDE047'
              : component.kind === 'exit_sign'
              ? '#10B981'
              : '#000000'
          }
          emissiveIntensity={
            selected ? 0.75 : component.kind === 'led_light' ? 0.65 : component.kind === 'exit_sign' ? 0.55 : 0
          }
          roughness={0.32}
          metalness={component.layer === 'M' || component.kind === 'mdb' ? 0.5 : 0.18}
        />
      </mesh>

      {/* CCTV translucent viewing cone */}
      {component.kind === 'cctv' && (
        <mesh position={[0, -0.75, 0.7]} rotation={[Math.PI * 0.34, 0, 0]}>
          <coneGeometry args={[0.72, 1.55, 16, 1, true]} />
          <meshBasicMaterial
            color="#EF4444"
            transparent
            opacity={0.14}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      )}
    </group>
  );
}

interface FloorInterior3DProps {
  layout: FloorLayoutSpec;
  selectedFlatId: string | null;
  activeLayers: Record<MEPEALayerKey, boolean>;
  showRoomLabels: boolean;
  onSelectFlat: (flatId: string) => void;
}

export const FloorInterior3D: React.FC<FloorInterior3DProps> = ({
  layout,
  selectedFlatId,
  activeLayers,
  showRoomLabels,
  onSelectFlat,
}) => {
  const [hoveredFlatId, setHoveredFlatId] = useState<string | null>(null);
  const y = layout.elevationMeters;

  return (
    <group position={[0, y, 0]} name={`floor-interior-${layout.floorNumber}`}>
      {/* Floor Structural Slab */}
      <mesh position={[0, -0.1, 0]} receiveShadow>
        <boxGeometry args={[layout.footprintWidthM, 0.2, layout.footprintDepthM]} />
        <meshStandardMaterial color="#8F948F" roughness={0.86} />
      </mesh>

      {/* Common Corridor / Passage */}
      <mesh position={[layout.corridor.x, 0.015, layout.corridor.z]} receiveShadow>
        <boxGeometry args={[layout.corridor.widthM, 0.03, layout.corridor.depthM]} />
        <meshStandardMaterial color="#D8D2C5" roughness={0.74} />
      </mesh>

      {/* Lift Core */}
      <group position={[layout.liftCore.x, 0, layout.liftCore.z]}>
        <mesh position={[0, 1.35, 0]} castShadow receiveShadow>
          <boxGeometry args={[layout.liftCore.widthM, 2.7, layout.liftCore.depthM]} />
          <meshStandardMaterial color="#475569" roughness={0.62} />
        </mesh>
        <mesh position={[0, 1.05, layout.liftCore.depthM / 2 + 0.02]}>
          <boxGeometry args={[layout.liftCore.widthM * 0.62, 2.1, 0.04]} />
          <meshStandardMaterial color="#CBD5E1" metalness={0.78} roughness={0.28} />
        </mesh>
        {showRoomLabels && (
          <Html position={[0, 2.95, 0]} center distanceFactor={28}>
            <div className="px-1.5 py-0.5 rounded bg-[#062B23] text-[#E8C58C] border border-[#B99A65]/60 text-[9px] font-bold whitespace-nowrap pointer-events-none">
              Lift Core ({layout.liftCore.cars} Cars)
            </div>
          </Html>
        )}
      </group>

      {/* Staircase */}
      <group position={[layout.staircase.x, 0, layout.staircase.z]}>
        {Array.from({ length: 10 }).map((_, idx) => (
          <mesh
            key={`step-${idx}`}
            position={[
              -layout.staircase.widthM * 0.42 + (idx / 9) * layout.staircase.widthM * 0.84,
              0.12 + idx * 0.16,
              0,
            ]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[0.26, 0.12, layout.staircase.depthM * 0.82]} />
            <meshStandardMaterial color="#94A3B8" roughness={0.72} />
          </mesh>
        ))}
        {showRoomLabels && (
          <Html position={[0, 2.35, 0]} center distanceFactor={28}>
            <div className="px-1.5 py-0.5 rounded bg-[#062B23] text-white border border-[#2C4B42] text-[9px] font-semibold whitespace-nowrap pointer-events-none">
              Staircase
            </div>
          </Html>
        )}
      </group>

      {/* Every Flat on the Floor */}
      {layout.flats.map((flat) => {
        const isSel = selectedFlatId === flat.id;
        const isHov = hoveredFlatId === flat.id;
        return (
          <group
            key={flat.id}
            position={[flat.offsetX, 0, flat.offsetZ]}
            onPointerOver={(e) => {
              e.stopPropagation();
              setHoveredFlatId(flat.id);
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
              setHoveredFlatId(null);
              document.body.style.cursor = 'auto';
            }}
            onClick={(e) => {
              e.stopPropagation();
              onSelectFlat(flat.id);
            }}
          >
            {/* Room floor tiles */}
            {flat.rooms.map((rm) => (
              <mesh key={rm.id} position={[rm.x, 0.025, rm.z]} receiveShadow>
                <boxGeometry args={[rm.widthM, 0.04, rm.depthM]} />
                <meshStandardMaterial
                  color={isSel ? '#F0DFBA' : isHov ? '#EBE0C8' : rm.floorColor}
                  emissive={isSel ? '#B99A65' : isHov ? '#B99A65' : '#000000'}
                  emissiveIntensity={isSel ? 0.18 : isHov ? 0.08 : 0}
                  roughness={0.68}
                />
              </mesh>
            ))}

            {/* Walls (only if A layer visible) */}
            {activeLayers.A &&
              flat.walls.map((w) => (
                <WallMesh
                  key={w.id}
                  wall={w}
                  wallOpacity={isSel || isHov ? 0.88 : 0.74}
                  highlight={isSel}
                />
              ))}

            {/* Compact furniture silhouettes */}
            {activeLayers.A && flat.rooms.map((rm) => <RoomFurniture key={`furn-${rm.id}`} room={rm} />)}

            {/* Flat Selection Badge */}
            <Html position={[0, 3.05, 0]} center distanceFactor={28}>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectFlat(flat.id);
                }}
                className={`px-2 py-0.5 rounded border text-[10px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  isSel
                    ? 'bg-[#B99A65] text-[#062B23] border-white'
                    : 'bg-[#062B23] text-[#F4EEE4] border-[#B99A65]/70 hover:bg-[#0D3C30]'
                }`}
              >
                Flat {flat.flatNumber} · {flat.unitType}
              </button>
            </Html>
          </group>
        );
      })}
    </group>
  );
};

interface FlatInterior3DProps {
  flat: FlatInteriorSpec;
  elevationMeters: number;
  components: FlatMEPEAComponent[];
  activeLayers: Record<MEPEALayerKey, boolean>;
  selectedComponentId: string | null;
  wallOpacity: number;
  showCeiling: boolean;
  showRoomLabels: boolean;
  animateFans: boolean;
  sectionCutActive: boolean;
  sectionCutRatio: number;
  prefersReducedMotion: boolean;
  onSelectComponent: (c: FlatMEPEAComponent) => void;
}

export const FlatInterior3D: React.FC<FlatInterior3DProps> = ({
  flat,
  elevationMeters,
  components,
  activeLayers,
  selectedComponentId,
  wallOpacity,
  showCeiling,
  showRoomLabels,
  animateFans,
  sectionCutActive,
  sectionCutRatio,
  prefersReducedMotion,
  onSelectComponent,
}) => {
  const clipPlane = useMemo(() => {
    if (!sectionCutActive) return null;
    const cutY = elevationMeters + 0.35 + sectionCutRatio * (flat.heightM - 0.3);
    return new THREE.Plane(new THREE.Vector3(0, -1, 0), cutY);
  }, [sectionCutActive, sectionCutRatio, elevationMeters, flat.heightM]);

  return (
    <group
      position={[flat.offsetX, elevationMeters, flat.offsetZ]}
      name={`flat-interior-${flat.flatNumber}`}
    >
      {/* Flat Structural Slab */}
      <mesh position={[0, -0.1, 0]} receiveShadow>
        <boxGeometry args={[flat.widthM + 0.2, 0.2, flat.depthM + 0.2]} />
        <meshStandardMaterial color="#8A8F89" roughness={0.85} />
      </mesh>

      {/* Architectural Layer: Rooms, Flooring, Walls, Openings, Furniture */}
      {activeLayers.A && (
        <group>
          {flat.rooms.map((rm) => (
            <group key={rm.id}>
              <mesh position={[rm.x, 0.02, rm.z]} receiveShadow>
                <boxGeometry args={[rm.widthM, 0.04, rm.depthM]} />
                <meshStandardMaterial color={rm.floorColor} roughness={0.62} />
              </mesh>
              <RoomFurniture room={rm} />
              {showRoomLabels && (
                <Html position={[rm.x, 0.14, rm.z]} center distanceFactor={16}>
                  <div className="px-1.5 py-0.5 rounded bg-[#062B23] text-[#F4EEE4] border border-[#B99A65]/50 text-[9px] font-semibold whitespace-nowrap pointer-events-none">
                    {rm.name}
                  </div>
                </Html>
              )}
            </group>
          ))}

          {flat.walls.map((w) => (
            <WallMesh
              key={w.id}
              wall={w}
              wallOpacity={wallOpacity}
              clipPlane={clipPlane}
            />
          ))}

          {/* Doors & Windows */}
          {flat.openings.map((op) => (
            <mesh
              key={op.id}
              position={[op.x, op.sillY + op.heightM / 2, op.z]}
              rotation={[0, op.rotationY, 0]}
              castShadow
            >
              <boxGeometry args={[op.widthM, op.heightM, op.kind === 'door' ? 0.08 : 0.14]} />
              {op.kind === 'door' ? (
                <meshStandardMaterial
                  color="#6B4423"
                  roughness={0.55}
                  transparent={wallOpacity < 0.99}
                  opacity={Math.min(1, wallOpacity + 0.15)}
                  clippingPlanes={clipPlane ? [clipPlane] : undefined}
                />
              ) : (
                <meshPhysicalMaterial
                  color="#93C5FD"
                  transparent
                  opacity={0.38}
                  roughness={0.08}
                  metalness={0.05}
                  clippingPlanes={clipPlane ? [clipPlane] : undefined}
                />
              )}
            </mesh>
          ))}

          {/* Toggleable Ceiling Slab */}
          {showCeiling && (
            <mesh position={[0, flat.heightM - 0.14, 0]}>
              <boxGeometry args={[flat.widthM + 0.1, 0.08, flat.depthM + 0.1]} />
              <meshStandardMaterial
                color="#ECE8DF"
                transparent
                opacity={0.35}
                roughness={0.85}
                side={THREE.DoubleSide}
                clippingPlanes={clipPlane ? [clipPlane] : undefined}
              />
            </mesh>
          )}
        </group>
      )}

      {/* MEPEA Components (Baseline + AI-Drawing Generated, Strictly This Flat) */}
      {components
        .filter((c) => activeLayers[c.layer] && c.kind !== 'wall_group' && c.kind !== 'flooring' && c.kind !== 'door')
        .map((c) => (
          <MEPEAComponentNode
            key={c.id}
            component={c}
            selected={selectedComponentId === c.id}
            animateFans={animateFans}
            prefersReducedMotion={prefersReducedMotion}
            onSelect={onSelectComponent}
          />
        ))}
    </group>
  );
};
