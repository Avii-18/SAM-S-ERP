import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import { ProjectBuildingRecord } from '../../types/erp';
import {
  BuildingElement,
  BuildingFloor,
  Generated3DSceneSpec,
} from '../../types/bim3d';
import { BIM_STATUS_COLORS } from '../../utils/bimAnalytics';

// =========================================================================
// TOWNSHIP MASTERPLAN 3D SCENE (SAMS GREEN VALLEY & MULTI-BUILDING SITES)
// Includes: 6 Apartment Towers (BLD-A..BLD-F), 12 Villas, Garden, Playground,
// Jogging Track, Clubhouse, Swimming Pool, Community Hall, Fountain, Seating,
// Instanced Trees & Streetlights (Day/Night glow), Roads, Footpaths, Parking,
// Utility Zone, Boundary Wall, Main Arch Gate, Site Office, Material Yard, Fire/Waste
// =========================================================================

const DEFAULT_TOWERS: Array<{
  code: string;
  name: string;
  x: number;
  z: number;
  w: number;
  d: number;
  floors: number;
  progress: number;
}> = [
  { code: 'BLD-A', name: 'Tower A – Oakwood', x: -34, z: -28, w: 18, d: 14, floors: 11, progress: 88 },
  { code: 'BLD-B', name: 'Tower B – Cedar', x: 0, z: -30, w: 18, d: 14, floors: 11, progress: 74 },
  { code: 'BLD-C', name: 'Tower C – Pinecrest', x: 34, z: -28, w: 18, d: 14, floors: 11, progress: 62 },
  { code: 'BLD-D', name: 'Tower D – Willow', x: -34, z: 26, w: 18, d: 14, floors: 11, progress: 48 },
  { code: 'BLD-E', name: 'Tower E – Maple', x: 0, z: 28, w: 18, d: 14, floors: 11, progress: 36 },
  { code: 'BLD-F', name: 'Tower F – Cypress', x: 34, z: 26, w: 18, d: 14, floors: 11, progress: 18 },
];

const VILLA_COORDS: Array<[number, number, number]> = [
  [-64, -36, 0],
  [-64, -22, 0],
  [-64, -8, 0],
  [-64, 8, 0],
  [-64, 22, 0],
  [-64, 36, 0],
  [64, -36, Math.PI],
  [64, -22, Math.PI],
  [64, -8, Math.PI],
  [64, 8, Math.PI],
  [64, 22, Math.PI],
  [64, 36, Math.PI],
];

const _dummy = new THREE.Object3D();
const _tint = new THREE.Color();

interface InstancedFoliageProps {
  treeCoords: Array<[number, number, number]>;
  isNight: boolean;
}

const InstancedTreesAndLights: React.FC<InstancedFoliageProps> = ({ treeCoords, isNight }) => {
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const canopyRef = useRef<THREE.InstancedMesh>(null);
  const lampPostRef = useRef<THREE.InstancedMesh>(null);
  const lampBulbRef = useRef<THREE.InstancedMesh>(null);

  const lampPositions = useMemo<Array<[number, number]>>(() => {
    const pts: Array<[number, number]> = [];
    for (let x = -54; x <= 54; x += 18) {
      pts.push([x, -12.5]);
      pts.push([x, 12.5]);
    }
    for (let z = -42; z <= 42; z += 21) {
      pts.push([-19.5, z]);
      pts.push([19.5, z]);
    }
    return pts;
  }, []);

  useEffect(() => {
    if (trunkRef.current && canopyRef.current) {
      treeCoords.forEach(([tx, tz, s], idx) => {
        _dummy.position.set(tx, 1.3 * s, tz);
        _dummy.rotation.set(0, idx * 0.7, 0);
        _dummy.scale.set(s, s, s);
        _dummy.updateMatrix();
        trunkRef.current!.setMatrixAt(idx, _dummy.matrix);

        _dummy.position.set(tx, 3.2 * s, tz);
        _dummy.scale.set(s * 1.05, s * 1.15, s * 1.05);
        _dummy.updateMatrix();
        canopyRef.current!.setMatrixAt(idx, _dummy.matrix);

        _tint.set(idx % 3 === 0 ? '#2D6A4F' : idx % 3 === 1 ? '#40916C' : '#1B4332');
        canopyRef.current!.setColorAt(idx, _tint);
      });
      trunkRef.current.instanceMatrix.needsUpdate = true;
      canopyRef.current.instanceMatrix.needsUpdate = true;
      if (canopyRef.current.instanceColor) canopyRef.current.instanceColor.needsUpdate = true;
      trunkRef.current.computeBoundingSphere();
      canopyRef.current.computeBoundingSphere();
    }

    if (lampPostRef.current && lampBulbRef.current) {
      lampPositions.forEach(([lx, lz], idx) => {
        _dummy.position.set(lx, 2.2, lz);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        lampPostRef.current!.setMatrixAt(idx, _dummy.matrix);

        _dummy.position.set(lx, 4.5, lz);
        _dummy.updateMatrix();
        lampBulbRef.current!.setMatrixAt(idx, _dummy.matrix);
      });
      lampPostRef.current.instanceMatrix.needsUpdate = true;
      lampBulbRef.current.instanceMatrix.needsUpdate = true;
      lampPostRef.current.computeBoundingSphere();
      lampBulbRef.current.computeBoundingSphere();
    }
  }, [treeCoords, lampPositions]);

  return (
    <group name="Township_Instanced_Foliage_And_Streetlights">
      <instancedMesh ref={trunkRef} args={[undefined, undefined, treeCoords.length]} castShadow>
        <cylinderGeometry args={[0.24, 0.34, 2.6, 7]} />
        <meshStandardMaterial color="#5C4033" roughness={0.92} />
      </instancedMesh>
      <instancedMesh ref={canopyRef} args={[undefined, undefined, treeCoords.length]} castShadow>
        <dodecahedronGeometry args={[1.65, 1]} />
        <meshStandardMaterial roughness={0.82} metalness={0.02} />
      </instancedMesh>

      <instancedMesh ref={lampPostRef} args={[undefined, undefined, lampPositions.length]}>
        <cylinderGeometry args={[0.1, 0.14, 4.4, 6]} />
        <meshStandardMaterial color="#334155" roughness={0.45} metalness={0.75} />
      </instancedMesh>
      <instancedMesh ref={lampBulbRef} args={[undefined, undefined, lampPositions.length]}>
        <sphereGeometry args={[0.32, 10, 10]} />
        <meshStandardMaterial
          color={isNight ? '#FEF08A' : '#E2E8F0'}
          emissive={isNight ? '#FBBF24' : '#000000'}
          emissiveIntensity={isNight ? 2.1 : 0}
          roughness={0.2}
        />
      </instancedMesh>
    </group>
  );
};

interface TownshipScene3DProps {
  buildings: ProjectBuildingRecord[];
  floors: BuildingFloor[];
  elements: BuildingElement[];
  focusedBuildingCode: string | null;
  selectedFloorId: string | null;
  explodedGap: number;
  dayNight: 'day' | 'night';
  isLowPower?: boolean;
  prefersReducedMotion?: boolean;
  onSelectBuilding: (buildingCode: string) => void;
  onSelectFloor: (floorId: string) => void;
  onPointClick?: (point: THREE.Vector3) => void;
}

export const TownshipScene3D: React.FC<TownshipScene3DProps> = ({
  buildings,
  floors,
  elements,
  focusedBuildingCode,
  selectedFloorId,
  explodedGap,
  dayNight,
  isLowPower = false,
  prefersReducedMotion = false,
  onSelectBuilding,
  onSelectFloor,
  onPointClick,
}) => {
  const isNight = dayNight === 'night';
  const poolRef = useRef<THREE.Mesh>(null);
  const shimmerElapsedRef = useRef<number>(0);
  const [hoveredTower, setHoveredTower] = useState<string | null>(null);
  const shimmerActive = !isNight && !isLowPower && !prefersReducedMotion;

  useEffect(() => {
    if (poolRef.current && !shimmerActive) {
      const mat = poolRef.current.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = isNight ? 0.35 : 0.1;
    }
  }, [isNight, shimmerActive]);

  useFrame((_, rawDelta) => {
    if (!poolRef.current) return;
    const mat = poolRef.current.material as THREE.MeshStandardMaterial;
    if (isNight) {
      mat.emissiveIntensity = 0.35;
      return;
    }
    if (!shimmerActive) {
      mat.emissiveIntensity = 0.1;
      return;
    }
    shimmerElapsedRef.current += Math.min(rawDelta, 0.05);
    mat.emissiveIntensity = 0.08 + Math.sin(shimmerElapsedRef.current * 1.8) * 0.04;
  });

  const towerList = useMemo(() => {
    if (buildings.length > 0) {
      return buildings
        .filter((b) => !b.buildingType?.toLowerCase().includes('villa'))
        .map((b, i) => ({
          code: b.buildingCode || `BLD-${i + 1}`,
          name: b.name,
          x: b.positionX ?? DEFAULT_TOWERS[i % DEFAULT_TOWERS.length].x,
          z: b.positionZ ?? DEFAULT_TOWERS[i % DEFAULT_TOWERS.length].z,
          w: b.widthM || 18,
          d: b.depthM || 14,
          floors: b.floors || 11,
          progress: b.progressPct ?? 60,
        }));
    }
    return DEFAULT_TOWERS;
  }, [buildings]);

  const treeCoords = useMemo<Array<[number, number, number]>>(() => {
    const pts: Array<[number, number, number]> = [];
    // Central garden ring & avenues
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      pts.push([Math.cos(a) * 14.5, Math.sin(a) * 10.5, 0.85 + (i % 3) * 0.15]);
    }
    // Perimeter tree belt
    for (let x = -72; x <= 72; x += 12) {
      pts.push([x, -50, 1.0]);
      pts.push([x, 50, 0.95]);
    }
    for (let z = -40; z <= 40; z += 16) {
      pts.push([-75, z, 1.1]);
      pts.push([75, z, 1.05]);
    }
    return pts;
  }, []);

  const handleGroundOrMeshPoint = (e: ThreeEvent<MouseEvent>) => {
    if (onPointClick) {
      e.stopPropagation();
      onPointClick(e.point.clone());
    }
  };

  return (
    <group name="SAMS_Green_Valley_Township" onClick={handleGroundOrMeshPoint}>
      {/* Extended Horizon Site Terrain */}
      <mesh position={[0, -0.1, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[280, 240]} />
        <meshStandardMaterial color={isNight ? '#0B241D' : '#1E3F33'} roughness={0.95} />
      </mesh>

      {/* Township Campus Base Pad */}
      <mesh position={[0, 0, 0]} receiveShadow>
        <boxGeometry args={[158, 0.2, 108]} />
        <meshStandardMaterial color={isNight ? '#152F27' : '#2C493E'} roughness={0.92} />
      </mesh>

      {/* Asphalt Internal Road Network (Main Cross + Perimeter Loop) */}
      <group position={[0, 0.12, 0]}>
        <mesh receiveShadow>
          <boxGeometry args={[144, 0.08, 7.2]} />
          <meshStandardMaterial color="#334155" roughness={0.88} />
        </mesh>
        <mesh receiveShadow>
          <boxGeometry args={[7.2, 0.08, 98]} />
          <meshStandardMaterial color="#334155" roughness={0.88} />
        </mesh>
        {/* Inner avenue loops */}
        <mesh position={[0, 0, -41]} receiveShadow>
          <boxGeometry args={[124, 0.08, 5.2]} />
          <meshStandardMaterial color="#334155" roughness={0.88} />
        </mesh>
        <mesh position={[0, 0, 41]} receiveShadow>
          <boxGeometry args={[124, 0.08, 5.2]} />
          <meshStandardMaterial color="#334155" roughness={0.88} />
        </mesh>
        {/* Road center dashed divider strips */}
        {[-52, -36, -20, 20, 36, 52].map((rx) => (
          <mesh key={`dash-x-${rx}`} position={[rx, 0.05, 0]}>
            <boxGeometry args={[5.5, 0.02, 0.25]} />
            <meshStandardMaterial color="#F8FAFC" roughness={0.5} />
          </mesh>
        ))}
        {/* Footpaths / Interlocking Paver Walkways */}
        <mesh position={[0, 0.02, -4.6]} receiveShadow>
          <boxGeometry args={[136, 0.09, 1.8]} />
          <meshStandardMaterial color="#B8A99A" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.02, 4.6]} receiveShadow>
          <boxGeometry args={[136, 0.09, 1.8]} />
          <meshStandardMaterial color="#B8A99A" roughness={0.85} />
        </mesh>
      </group>

      {/* Central Landscaped Garden, Jogging Track, Fountain & Playground */}
      <group position={[0, 0.16, 0]}>
        {/* Turf oval lawn */}
        <mesh receiveShadow>
          <cylinderGeometry args={[13.5, 13.5, 0.14, 32]} />
          <meshStandardMaterial color="#27865A" roughness={0.88} />
        </mesh>
        {/* Jogging track ring */}
        <mesh position={[0, 0.09, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[10.5, 12.6, 36]} />
          <meshStandardMaterial color="#C86D51" roughness={0.84} />
        </mesh>
        {/* Decorative Central Water Fountain */}
        <mesh position={[0, 0.35, 0]} castShadow>
          <cylinderGeometry args={[2.8, 3.1, 0.65, 20]} />
          <meshStandardMaterial color="#E8DFD2" roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.68, 0]}>
          <cylinderGeometry args={[2.4, 2.4, 0.1, 20]} />
          <meshStandardMaterial color="#0EA5E9" roughness={0.1} metalness={0.3} emissive="#0284C7" emissiveIntensity={0.25} />
        </mesh>
        <mesh position={[0, 1.35, 0]}>
          <cylinderGeometry args={[0.3, 0.55, 1.4, 12]} />
          <meshStandardMaterial color="#D6CEC2" roughness={0.4} />
        </mesh>
        {/* Outdoor Seating Benches */}
        {[0, Math.PI / 2, Math.PI, -Math.PI / 2].map((ang, i) => (
          <mesh
            key={`bench-${i}`}
            position={[Math.cos(ang) * 7.2, 0.35, Math.sin(ang) * 7.2]}
            rotation={[0, -ang, 0]}
            castShadow
          >
            <boxGeometry args={[0.6, 0.45, 2.1]} />
            <meshStandardMaterial color="#92400E" roughness={0.7} />
          </mesh>
        ))}
      </group>

      {/* Clubhouse, Community Hall & Swimming Pool Zone (East Plaza) */}
      <group position={[16, 0.16, 0]} name="Clubhouse_Pool_Zone">
        {/* Clubhouse 2-storey glass pavilion */}
        <mesh position={[0, 2.6, -9.5]} castShadow receiveShadow>
          <boxGeometry args={[10.5, 5.2, 7.5]} />
          <meshStandardMaterial color="#F8F5EF" roughness={0.55} />
        </mesh>
        <mesh position={[0, 2.7, -5.7]}>
          <boxGeometry args={[8.5, 3.6, 0.18]} />
          <meshStandardMaterial
            color="#38BDF8"
            roughness={0.12}
            metalness={0.7}
            emissive={isNight ? '#FDE68A' : '#000000'}
            emissiveIntensity={isNight ? 0.5 : 0}
          />
        </mesh>
        <mesh position={[0, 5.45, -9.5]} castShadow>
          <boxGeometry args={[11.6, 0.45, 8.6]} />
          <meshStandardMaterial color="#062B23" roughness={0.45} metalness={0.25} />
        </mesh>

        {/* Swimming Pool + Timber Deck */}
        <mesh position={[0, 0.08, 9]} receiveShadow>
          <boxGeometry args={[11, 0.18, 8.2]} />
          <meshStandardMaterial color="#B99A65" roughness={0.75} />
        </mesh>
        <mesh ref={poolRef} position={[0, 0.19, 9]}>
          <boxGeometry args={[8.4, 0.08, 5.4]} />
          <meshStandardMaterial
            color="#06B6D4"
            roughness={0.08}
            metalness={0.4}
            emissive="#0891B2"
            emissiveIntensity={0.15}
          />
        </mesh>

        {/* Community Hall */}
        <mesh position={[-32, 2.1, 0]} castShadow receiveShadow>
          <boxGeometry args={[9.5, 4.2, 6.8]} />
          <meshStandardMaterial color="#E8DFD2" roughness={0.62} />
        </mesh>
        <mesh position={[-32, 4.45, 0]} castShadow>
          <boxGeometry args={[10.4, 0.45, 7.6]} />
          <meshStandardMaterial color="#263C34" roughness={0.5} />
        </mesh>
      </group>

      {/* Children's Playground Zone (West Central Plaza) */}
      <group position={[-17, 0.16, -9.5]} name="Childrens_Playground">
        <mesh receiveShadow>
          <boxGeometry args={[9, 0.12, 7]} />
          <meshStandardMaterial color="#E07A5F" roughness={0.88} />
        </mesh>
        {/* Slide structure */}
        <mesh position={[-2, 1.3, 0]} castShadow>
          <boxGeometry args={[1.4, 2.4, 1.4]} />
          <meshStandardMaterial color="#F59E0B" roughness={0.5} />
        </mesh>
        <mesh position={[-0.2, 1.1, 0]} rotation={[0, 0, -0.58]} castShadow>
          <boxGeometry args={[2.8, 0.18, 0.9]} />
          <meshStandardMaterial color="#3B82F6" roughness={0.35} />
        </mesh>
        {/* Swing frame */}
        <mesh position={[2.4, 1.4, 0]} castShadow>
          <boxGeometry args={[2.4, 0.16, 0.25]} />
          <meshStandardMaterial color="#DC5555" roughness={0.5} />
        </mesh>
      </group>

      {/* 6 Selectable Apartment Towers (BLD-A..BLD-F, G+10 = 11 Floors Each) */}
      {towerList.map((tw) => {
        const isFocused = !focusedBuildingCode || focusedBuildingCode === tw.code;
        const isHovered = hoveredTower === tw.code;
        const opacity = isFocused ? 1 : 0.22;
        const floorH = 3.1;
        const completedCount = Math.round((tw.progress / 100) * tw.floors);

        return (
          <group
            key={tw.code}
            position={[tw.x, 0.12, tw.z]}
            name={tw.code}
            onClick={(e) => {
              e.stopPropagation();
              onSelectBuilding(tw.code);
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              setHoveredTower(tw.code);
            }}
            onPointerOut={() => setHoveredTower(null)}
          >
            {/* Foundation podium */}
            <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
              <boxGeometry args={[tw.w + 2.2, 0.7, tw.d + 2.2]} />
              <meshStandardMaterial
                color="#475569"
                roughness={0.85}
                transparent={!isFocused}
                opacity={opacity}
              />
            </mesh>

            {/* Stacked Individual Selectable Floors */}
            {Array.from({ length: tw.floors }).map((_, flIdx) => {
              const targetY = 0.7 + flIdx * (floorH + explodedGap * 0.45);
              const isDone = flIdx < completedCount;
              const isActive = flIdx === completedCount;
              const matchedFloor = floors[flIdx + 1];
              const isSelectedFl = matchedFloor && matchedFloor.id === selectedFloorId;
              const floorColor = isDone
                ? BIM_STATUS_COLORS.Completed.hex
                : isActive
                ? BIM_STATUS_COLORS['In Progress'].hex
                : '#94A3B8';

              return (
                <group
                  key={`${tw.code}-F${flIdx}`}
                  position={[0, targetY, 0]}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectBuilding(tw.code);
                    if (matchedFloor) onSelectFloor(matchedFloor.id);
                  }}
                >
                  {/* Slab */}
                  <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
                    <boxGeometry args={[tw.w, 0.28, tw.d]} />
                    <meshStandardMaterial
                      color={floorColor}
                      roughness={0.68}
                      metalness={0.1}
                      transparent={!isFocused || (!isDone && !isActive)}
                      opacity={!isFocused ? opacity : !isDone && !isActive ? 0.48 : 0.96}
                      emissive={isSelectedFl ? '#FBBF24' : isHovered ? '#B99A65' : '#000000'}
                      emissiveIntensity={isSelectedFl ? 0.35 : isHovered ? 0.18 : 0}
                    />
                  </mesh>
                  {/* Structural core & glazing */}
                  {(isDone || isActive) && (
                    <mesh position={[0, floorH * 0.5, 0]} castShadow>
                      <boxGeometry args={[tw.w * 0.9, floorH - 0.34, tw.d * 0.88]} />
                      <meshStandardMaterial
                        color={isNight ? '#FDE68A' : isDone ? '#E8DFD2' : '#93C5FD'}
                        emissive={isNight && isDone ? '#F59E0B' : '#000000'}
                        emissiveIntensity={isNight && isDone ? 0.42 : 0}
                        roughness={0.35}
                        metalness={0.25}
                        transparent
                        opacity={isFocused ? 0.82 : 0.18}
                      />
                    </mesh>
                  )}
                  {/* Protruding Residential Balconies */}
                  {flIdx >= 1 && isDone && (
                    <mesh position={[0, 0.18, tw.d * 0.5 + 0.55]}>
                      <boxGeometry args={[tw.w * 0.56, 0.2, 1.1]} />
                      <meshStandardMaterial color="#F8F5EF" roughness={0.65} transparent={!isFocused} opacity={opacity} />
                    </mesh>
                  )}
                </group>
              );
            })}

            {/* Rooftop Lift Headroom & Solar Crown */}
            <mesh
              position={[0, 0.7 + tw.floors * (floorH + explodedGap * 0.45) + 1.1, 0]}
              castShadow
            >
              <boxGeometry args={[tw.w * 0.36, 2.2, tw.d * 0.36]} />
              <meshStandardMaterial color="#062B23" roughness={0.5} transparent={!isFocused} opacity={opacity} />
            </mesh>
          </group>
        );
      })}

      {/* 12 Pitched-Roof Residential Villas (6 West + 6 East Row) */}
      <group name="Township_Villas_Row">
        {VILLA_COORDS.map(([vx, vz, rotY], idx) => (
          <group
            key={`villa-${idx}`}
            position={[vx, 0.12, vz]}
            rotation={[0, rotY, 0]}
            onClick={(e) => {
              e.stopPropagation();
              onSelectBuilding(`VILLA-${String(idx + 1).padStart(2, '0')}`);
            }}
          >
            {/* Plot turf base */}
            <mesh position={[0, 0.04, 0]} receiveShadow>
              <boxGeometry args={[11.5, 0.08, 10.5]} />
              <meshStandardMaterial color="#34A853" roughness={0.9} />
            </mesh>
            {/* 2-storey Villa body */}
            <mesh position={[0, 2.3, 0]} castShadow receiveShadow>
              <boxGeometry args={[7.2, 4.4, 6.2]} />
              <meshStandardMaterial
                color="#F8F5EF"
                emissive={isNight ? '#FDE68A' : '#000000'}
                emissiveIntensity={isNight ? 0.22 : 0}
                roughness={0.65}
              />
            </mesh>
            {/* Pitched terracotta hip roof */}
            <mesh position={[0, 5.65, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
              <coneGeometry args={[5.8, 2.4, 4]} />
              <meshStandardMaterial color="#B45309" roughness={0.62} />
            </mesh>
            {/* Villa car porch */}
            <mesh position={[4.5, 1.35, 1.8]} castShadow>
              <boxGeometry args={[2.2, 2.5, 2.8]} />
              <meshStandardMaterial color="#CBD5E1" roughness={0.7} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Surface Parking Zone + Underground Ramp Portals + Parked Vehicles */}
      <group position={[0, 0.14, 46]} name="Surface_Parking_And_Ramp">
        <mesh receiveShadow>
          <boxGeometry args={[48, 0.08, 8.5]} />
          <meshStandardMaterial color="#1E293B" roughness={0.88} />
        </mesh>
        {[-18, -12, -6, 6, 12, 18].map((cx, i) => (
          <group key={`car-${i}`} position={[cx, 0.65, 0]}>
            <mesh castShadow>
              <boxGeometry args={[2.1, 0.85, 4.1]} />
              <meshStandardMaterial color={i % 2 === 0 ? '#E2E8F0' : '#B99A65'} roughness={0.35} metalness={0.55} />
            </mesh>
            <mesh position={[0, 0.55, -0.2]}>
              <boxGeometry args={[1.8, 0.55, 2.2]} />
              <meshStandardMaterial color="#0F172A" roughness={0.2} metalness={0.7} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Main Entry Arch Gate, Security Cabins, Site Office & Utility Zone (South Entrance) */}
      <group position={[0, 0.14, -49]} name="Entry_Gate_And_Utilities">
        {/* Arch Gate Pillars + Crown */}
        <mesh position={[-5.2, 3.2, 0]} castShadow>
          <boxGeometry args={[1.8, 6.4, 1.8]} />
          <meshStandardMaterial color="#062B23" roughness={0.5} />
        </mesh>
        <mesh position={[5.2, 3.2, 0]} castShadow>
          <boxGeometry args={[1.8, 6.4, 1.8]} />
          <meshStandardMaterial color="#062B23" roughness={0.5} />
        </mesh>
        <mesh position={[0, 6.1, 0]} castShadow>
          <boxGeometry args={[13.2, 1.3, 2.4]} />
          <meshStandardMaterial color="#B99A65" roughness={0.38} metalness={0.35} />
        </mesh>

        {/* Security Cabin */}
        <mesh position={[-9.5, 1.5, 1.2]} castShadow>
          <boxGeometry args={[3.6, 3.0, 3.2]} />
          <meshStandardMaterial color="#F8F5EF" roughness={0.6} />
        </mesh>

        {/* Site Office Modular Block & Material Storage Yard */}
        <mesh position={[-24, 1.7, 2]} castShadow>
          <boxGeometry args={[11, 3.4, 5.2]} />
          <meshStandardMaterial color="#0B382D" roughness={0.55} />
        </mesh>
        <mesh position={[-42, 0.85, 2]} castShadow>
          <boxGeometry args={[14, 1.6, 5.6]} />
          <meshStandardMaterial color="#D97706" roughness={0.75} />
        </mesh>

        {/* STP / Substation Utility Block & Waste Yard */}
        <mesh position={[28, 1.8, 2]} castShadow>
          <boxGeometry args={[12, 3.6, 5.5]} />
          <meshStandardMaterial color="#475569" roughness={0.72} />
        </mesh>
        <mesh position={[44, 1.2, 2]} castShadow>
          <boxGeometry args={[7, 2.4, 4.8]} />
          <meshStandardMaterial color="#334155" roughness={0.8} />
        </mesh>
      </group>

      {/* Compound Perimeter Boundary Wall */}
      <group position={[0, 1.25, 0]} name="Compound_Boundary_Wall">
        <mesh position={[-78.5, 0, 0]} castShadow>
          <boxGeometry args={[0.6, 2.4, 108]} />
          <meshStandardMaterial color="#D6CEC2" roughness={0.85} />
        </mesh>
        <mesh position={[78.5, 0, 0]} castShadow>
          <boxGeometry args={[0.6, 2.4, 108]} />
          <meshStandardMaterial color="#D6CEC2" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0, 53.8]} castShadow>
          <boxGeometry args={[158, 2.4, 0.6]} />
          <meshStandardMaterial color="#D6CEC2" roughness={0.85} />
        </mesh>
        <mesh position={[-44, 0, -53.8]} castShadow>
          <boxGeometry args={[70, 2.4, 0.6]} />
          <meshStandardMaterial color="#D6CEC2" roughness={0.85} />
        </mesh>
        <mesh position={[44, 0, -53.8]} castShadow>
          <boxGeometry args={[70, 2.4, 0.6]} />
          <meshStandardMaterial color="#D6CEC2" roughness={0.85} />
        </mesh>
      </group>

      {/* Instanced Trees & Day/Night Streetlights */}
      <InstancedTreesAndLights treeCoords={treeCoords} isNight={isNight} />
    </group>
  );
};

// =========================================================================
// GENERATED 3D SCENE RENDERER (FROM DXF / IFC / DWG / PDF / IMAGE ANALYSIS)
// =========================================================================

export const DrawingGeneratedScene3D: React.FC<{
  spec: Generated3DSceneSpec;
  elements: BuildingElement[];
  floors: BuildingFloor[];
  selectedFloorId: string | null;
  explodedGap: number;
  clippingPlane: THREE.Plane | null;
  dayNight: 'day' | 'night';
  onSelectFloor: (floorId: string) => void;
  onPointClick?: (point: THREE.Vector3) => void;
}> = ({
  spec,
  floors,
  selectedFloorId,
  explodedGap,
  clippingPlane,
  dayNight,
  onSelectFloor,
  onPointClick,
}) => {
  const isNight = dayNight === 'night';
  const totalFloors = Math.max(1, spec.floors || 1);
  const floorH = Math.max(2.6, spec.floorHeightM || 3.2);
  const w = Math.max(10, spec.totalWidthM || 24);
  const d = Math.max(10, spec.totalDepthM || 18);
  const clipPlanes = useMemo(() => (clippingPlane ? [clippingPlane] : []), [clippingPlane]);

  return (
    <group
      name="Drawing_Generated_3D_Model"
      onClick={(e) => {
        if (onPointClick) {
          e.stopPropagation();
          onPointClick(e.point.clone());
        }
      }}
    >
      {spec.hasRoads && (
        <mesh position={[0, 0.04, d * 0.78]} receiveShadow>
          <boxGeometry args={[w * 2.4, 0.08, 6.2]} />
          <meshStandardMaterial color="#334155" roughness={0.88} />
        </mesh>
      )}
      {spec.hasGarden && (
        <mesh position={[-w * 0.78, 0.05, 0]} receiveShadow>
          <boxGeometry args={[w * 0.4, 0.1, d * 0.92]} />
          <meshStandardMaterial color="#27865A" roughness={0.86} />
        </mesh>
      )}
      {spec.hasParking && (
        <mesh position={[w * 0.78, 0.05, 0]} receiveShadow>
          <boxGeometry args={[w * 0.4, 0.1, d * 0.85]} />
          <meshStandardMaterial color="#475569" roughness={0.85} />
        </mesh>
      )}

      {Array.from({ length: totalFloors }).map((_, flIdx) => {
        const yBase = flIdx * (floorH + explodedGap);
        const mappedFloor = floors[flIdx + 1] || floors[flIdx];
        const isSel = mappedFloor && mappedFloor.id === selectedFloorId;
        const stHex = mappedFloor
          ? BIM_STATUS_COLORS[mappedFloor.status].hex
          : '#3B82F6';

        return (
          <group
            key={`gen-fl-${flIdx}`}
            position={[0, yBase, 0]}
            onClick={(e) => {
              e.stopPropagation();
              if (mappedFloor) onSelectFloor(mappedFloor.id);
              if (onPointClick) onPointClick(e.point.clone());
            }}
          >
            {/* Floor Slab */}
            <mesh position={[0, 0.16, 0]} castShadow receiveShadow>
              <boxGeometry args={[w, 0.32, d]} />
              <meshStandardMaterial
                color={stHex}
                roughness={0.78}
                metalness={0.08}
                emissive={isSel ? '#FBBF24' : '#000000'}
                emissiveIntensity={isSel ? 0.28 : 0}
                clippingPlanes={clipPlanes}
              />
            </mesh>

            {/* Extruded Walls from Drawing Segments */}
            {spec.walls.slice(0, 140).map((wall, wi) => {
              const dx = wall.x2 - wall.x1;
              const dz = wall.z2 - wall.z1;
              const len = Math.max(0.4, Math.hypot(dx, dz));
              const angle = Math.atan2(dz, dx);
              const mx = (wall.x1 + wall.x2) * 0.5;
              const mz = (wall.z1 + wall.z2) * 0.5;
              const wh = Math.min(floorH - 0.32, wall.heightM || floorH - 0.32);

              return (
                <mesh
                  key={`gen-w-${flIdx}-${wi}`}
                  position={[mx, 0.32 + wh * 0.5, mz]}
                  rotation={[0, -angle, 0]}
                  castShadow
                  receiveShadow
                >
                  <boxGeometry args={[len, wh, Math.max(0.2, wall.thicknessM || 0.23)]} />
                  <meshStandardMaterial
                    color={isNight ? '#D9CFC1' : '#EDE6DC'}
                    emissive={isNight ? '#FDE68A' : '#000000'}
                    emissiveIntensity={isNight ? 0.15 : 0}
                    roughness={0.68}
                    clippingPlanes={clipPlanes}
                  />
                </mesh>
              );
            })}

            {/* Structural Columns */}
            {spec.columns.slice(0, 48).map((col, ci) => (
              <mesh
                key={`gen-c-${flIdx}-${ci}`}
                position={[col.x, floorH * 0.5, col.z]}
                castShadow
                receiveShadow
              >
                <boxGeometry args={[col.sizeM || 0.55, floorH, col.sizeM || 0.55]} />
                <meshStandardMaterial
                  color="#B99A65"
                  roughness={0.45}
                  metalness={0.3}
                  clippingPlanes={clipPlanes}
                />
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
};
