import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { ProjectBuildingRecord } from '../../types/erp';
import {
  BIMModelVersion,
  BuildingElement,
  BuildingFloor,
  CameraPreset,
  Project3DConfig,
} from '../../types/bim3d';
import { BIM_STATUS_COLORS } from '../../utils/bimAnalytics';

type Vec3 = [number, number, number];

interface ProjectedFace {
  pts: Array<[number, number]>;
  depth: number;
  fill: string;
  stroke?: string;
  alpha: number;
  floorId?: string;
  elementId?: string;
  buildingCode?: string;
  worldCenter: Vec3;
}

const DEFAULT_TOWERS = [
  { code: 'BLD-A', name: 'Tower A – Oakwood', x: -34, z: -28, w: 18, d: 14, floors: 11, progress: 88 },
  { code: 'BLD-B', name: 'Tower B – Cedar', x: 0, z: -30, w: 18, d: 14, floors: 11, progress: 74 },
  { code: 'BLD-C', name: 'Tower C – Pinecrest', x: 34, z: -28, w: 18, d: 14, floors: 11, progress: 62 },
  { code: 'BLD-D', name: 'Tower D – Willow', x: -34, z: 26, w: 18, d: 14, floors: 11, progress: 48 },
  { code: 'BLD-E', name: 'Tower E – Maple', x: 0, z: 28, w: 18, d: 14, floors: 11, progress: 36 },
  { code: 'BLD-F', name: 'Tower F – Cypress', x: 34, z: 26, w: 18, d: 14, floors: 11, progress: 18 },
];

const VILLA_COORDS: Array<[number, number]> = [
  [-64, -36],
  [-64, -22],
  [-64, -8],
  [-64, 8],
  [-64, 22],
  [-64, 36],
  [64, -36],
  [64, -22],
  [64, -8],
  [64, 8],
  [64, 22],
  [64, 36],
];

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function shadeHex(hex: string, factor: number): string {
  const [r, g, b] = hexToRgb(hex);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return `rgb(${clamp(r * factor)},${clamp(g * factor)},${clamp(b * factor)})`;
}

function normalize3(v: Vec3): Vec3 {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

function cross3(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function dot3(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function pointInPoly(px: number, py: number, poly: Array<[number, number]>): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

interface CameraBasis {
  eye: Vec3;
  right: Vec3;
  up: Vec3;
  forward: Vec3;
  focal: number;
  cx: number;
  cy: number;
}

function buildCameraBasis(
  width: number,
  height: number,
  target: Vec3,
  yaw: number,
  pitch: number,
  dist: number,
  fovDeg = 42
): CameraBasis {
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const sy = Math.sin(yaw);
  const cy = Math.cos(yaw);
  const eye: Vec3 = [
    target[0] + dist * cp * sy,
    target[1] + dist * sp,
    target[2] + dist * cp * cy,
  ];
  const forward = normalize3([target[0] - eye[0], target[1] - eye[1], target[2] - eye[2]]);
  const worldUp: Vec3 = Math.abs(forward[1]) > 0.985 ? [0, 0, -1] : [0, 1, 0];
  const right = normalize3(cross3(forward, worldUp));
  const up = normalize3(cross3(right, forward));
  const focal = (height * 0.5) / Math.tan((fovDeg * Math.PI) / 360);
  return {
    eye,
    right,
    up,
    forward,
    focal,
    cx: width * 0.5,
    cy: height * 0.5,
  };
}

function projectPoint(pt: Vec3, cam: CameraBasis): { x: number; y: number; z: number } | null {
  const rel: Vec3 = [pt[0] - cam.eye[0], pt[1] - cam.eye[1], pt[2] - cam.eye[2]];
  const z = dot3(rel, cam.forward);
  if (z <= 0.35) return null;
  const x = dot3(rel, cam.right);
  const y = dot3(rel, cam.up);
  const invZ = cam.focal / z;
  return {
    x: cam.cx + x * invZ,
    y: cam.cy - y * invZ,
    z,
  };
}

const SUN_DIR = normalize3([0.55, 0.82, 0.42]);

const BOX_FACES: Array<{ idx: [number, number, number, number]; normal: Vec3 }> = [
  { idx: [0, 1, 2, 3], normal: [0, 0, -1] }, // back (-Z)
  { idx: [4, 5, 6, 7], normal: [0, 0, 1] }, // front (+Z)
  { idx: [3, 2, 6, 7], normal: [0, 1, 0] }, // top (+Y)
  { idx: [0, 1, 5, 4], normal: [0, -1, 0] }, // bottom (-Y)
  { idx: [1, 2, 6, 5], normal: [1, 0, 0] }, // right (+X)
  { idx: [0, 3, 7, 4], normal: [-1, 0, 0] }, // left (-X)
];

function emitBoxFaces(
  facesOut: ProjectedFace[],
  cam: CameraBasis,
  center: Vec3,
  size: Vec3,
  colorHex: string,
  opts?: {
    rotY?: number;
    alpha?: number;
    stroke?: string;
    isNight?: boolean;
    emissiveHighlight?: boolean;
    floorId?: string;
    elementId?: string;
    buildingCode?: string;
  }
) {
  const [cx, cy, cz] = center;
  const hx = size[0] * 0.5;
  const hy = size[1] * 0.5;
  const hz = size[2] * 0.5;
  const rotY = opts?.rotY || 0;
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);

  const localVerts: Vec3[] = [
    [-hx, -hy, -hz],
    [hx, -hy, -hz],
    [hx, hy, -hz],
    [-hx, hy, -hz],
    [-hx, -hy, hz],
    [hx, -hy, hz],
    [hx, hy, hz],
    [-hx, hy, hz],
  ];

  const worldVerts: Vec3[] = localVerts.map(([lx, ly, lz]) =>
    rotY !== 0
      ? [cx + lx * cosR - lz * sinR, cy + ly, cz + lx * sinR + lz * cosR]
      : [cx + lx, cy + ly, cz + lz]
  );

  const projVerts = worldVerts.map((v) => projectPoint(v, cam));

  for (const f of BOX_FACES) {
    const n: Vec3 =
      rotY !== 0
        ? [f.normal[0] * cosR - f.normal[2] * sinR, f.normal[1], f.normal[0] * sinR + f.normal[2] * cosR]
        : f.normal;

    const faceCenter: Vec3 = [
      (worldVerts[f.idx[0]][0] + worldVerts[f.idx[2]][0]) * 0.5,
      (worldVerts[f.idx[0]][1] + worldVerts[f.idx[2]][1]) * 0.5,
      (worldVerts[f.idx[0]][2] + worldVerts[f.idx[2]][2]) * 0.5,
    ];
    const toEye: Vec3 = [
      cam.eye[0] - faceCenter[0],
      cam.eye[1] - faceCenter[1],
      cam.eye[2] - faceCenter[2],
    ];
    if (dot3(n, toEye) <= 0) continue;

    const p0 = projVerts[f.idx[0]];
    const p1 = projVerts[f.idx[1]];
    const p2 = projVerts[f.idx[2]];
    const p3 = projVerts[f.idx[3]];
    if (!p0 || !p1 || !p2 || !p3) continue;

    const sunLit = Math.max(0, dot3(n, SUN_DIR));
    const ambientBase = opts?.isNight ? 0.38 : 0.54;
    const shade = ambientBase + (opts?.isNight ? 0.34 : 0.48) * sunLit;
    const fillHex = opts?.emissiveHighlight ? '#FBBF24' : colorHex;

    facesOut.push({
      pts: [
        [p0.x, p0.y],
        [p1.x, p1.y],
        [p2.x, p2.y],
        [p3.x, p3.y],
      ],
      depth: (p0.z + p1.z + p2.z + p3.z) * 0.25,
      fill: shadeHex(fillHex, opts?.emissiveHighlight ? Math.min(1.15, shade + 0.18) : shade),
      stroke: opts?.stroke,
      alpha: opts?.alpha ?? 1,
      floorId: opts?.floorId,
      elementId: opts?.elementId,
      buildingCode: opts?.buildingCode,
      worldCenter: faceCenter,
    });
  }
}

function drawProjectedScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cam: CameraBasis,
  faces: ProjectedFace[]
) {
  faces.sort((a, b) => b.depth - a.depth);
  for (let i = 0; i < faces.length; i++) {
    const f = faces[i];
    const pts = f.pts;
    if (
      pts.every((p) => p[0] < -40 || p[0] > width + 40) ||
      pts.every((p) => p[1] < -40 || p[1] > height + 40)
    ) {
      continue;
    }
    ctx.globalAlpha = f.alpha;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let k = 1; k < pts.length; k++) {
      ctx.lineTo(pts[k][0], pts[k][1]);
    }
    ctx.closePath();
    ctx.fillStyle = f.fill;
    ctx.fill();
    if (f.stroke) {
      ctx.strokeStyle = f.stroke;
      ctx.lineWidth = 0.75;
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

// =========================================================================
// 1. LIGHTWEIGHT ZERO-WEBGL 3D CARD PREVIEW (For Project Portfolio Cards)
// =========================================================================
interface SoftwareCard3DCanvasProps {
  isTownship: boolean;
  floors: number;
  progressPct: number;
  buildingType: string;
  playing: boolean;
  accentHex: string;
}

export const SoftwareCard3DCanvas: React.FC<SoftwareCard3DCanvasProps> = ({
  isTownship,
  floors,
  progressPct,
  buildingType,
  playing,
  accentHex,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const yawRef = useRef<number>(0.72);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let rafId = 0;
    let lastTime = performance.now();

    const render = (now: number) => {
      const dt = Math.min(0.08, (now - lastTime) / 1000);
      lastTime = now;
      if (playing) {
        yawRef.current += dt * 0.28;
      }

      const rect = canvas.getBoundingClientRect();
      const w = Math.max(240, Math.round(rect.width || 320));
      const h = Math.max(140, Math.round(rect.height || 192));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#041C16');
      grad.addColorStop(1, '#0C342A');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      const bobPitch = 0.56 + Math.sin(yawRef.current * 1.4) * 0.05;
      const cam = buildCameraBasis(
        w,
        h,
        [0, isTownship ? 1.5 : 2.8, 0],
        yawRef.current,
        bobPitch,
        isTownship ? 17.5 : 14.5,
        38
      );
      const faces: ProjectedFace[] = [];

      if (isTownship) {
        emitBoxFaces(faces, cam, [0, -0.05, 0], [14, 0.12, 12], '#173A30', { stroke: '#2C4B42' });
        emitBoxFaces(faces, cam, [0, 0.03, 0], [12.8, 0.05, 1.1], '#2C3E38');
        emitBoxFaces(faces, cam, [0, 0.03, 0], [1.1, 0.05, 10.8], '#2C3E38');
        emitBoxFaces(faces, cam, [0, 0.07, 0], [3.4, 0.08, 2.8], '#27865A');
        emitBoxFaces(faces, cam, [1.4, 0.1, 0], [1.1, 0.06, 0.85], '#38BDF8');
        emitBoxFaces(faces, cam, [-1.2, 0.4, 0.8], [1.2, 0.7, 0.9], '#E8C58C');

        const towerCoords: Array<[number, number, number]> = [
          [-4.2, -3.2, 0.88],
          [0, -3.5, 0.74],
          [4.2, -3.2, 0.62],
          [-4.2, 3.2, 0.48],
          [0, 3.5, 0.36],
          [4.2, 3.2, 0.2],
        ];
        towerCoords.forEach(([tx, tz, p]) => {
          const th = 3.8;
          const doneH = Math.max(0.45, th * p);
          const remH = Math.max(0.15, th - doneH);
          const col = p > 0.7 ? '#27865A' : p > 0.35 ? '#3B82F6' : '#D69A28';
          emitBoxFaces(faces, cam, [tx, doneH * 0.5, tz], [1.6, doneH, 1.2], col, {
            stroke: 'rgba(232,197,140,0.28)',
          });
          if (remH > 0.2) {
            emitBoxFaces(faces, cam, [tx, doneH + remH * 0.5, tz], [1.56, remH, 1.16], '#94A3B8', {
              alpha: 0.45,
              stroke: 'rgba(255,255,255,0.2)',
            });
          }
        });

        [-3.2, -1.6, 1.6, 3.2].forEach((vx) => {
          emitBoxFaces(faces, cam, [vx, 0.35, -5.1], [0.9, 0.6, 0.8], '#F8F5EF');
          emitBoxFaces(faces, cam, [vx, 0.8, -5.1], [1.0, 0.35, 0.9], '#B99A65');
        });
      } else {
        emitBoxFaces(faces, cam, [0, -0.05, 0], [9, 0.12, 9], '#133A2F', { stroke: '#2C4B42' });
        const stackCount = Math.max(2, Math.min(12, floors));
        const completedFloors = Math.max(1, Math.round((progressPct / 100) * stackCount));
        const floorH = buildingType === 'Industrial' ? 1.25 : 0.48;
        const bw = buildingType === 'Industrial' ? 5.5 : buildingType === 'Villa' ? 3.8 : 3.6;
        const bd = buildingType === 'Industrial' ? 3.2 : 2.8;

        for (let idx = 0; idx < stackCount; idx++) {
          const y = idx * floorH + floorH * 0.5;
          const isDone = idx < completedFloors;
          const isActive = idx === completedFloors;
          const col = isDone ? accentHex || '#27865A' : isActive ? '#3B82F6' : '#64748B';
          emitBoxFaces(faces, cam, [0, y, 0], [bw, floorH * 0.84, bd], col, {
            alpha: !isDone && !isActive ? 0.45 : 1,
            stroke: 'rgba(232,197,140,0.28)',
          });
        }
        if (buildingType === 'Villa') {
          emitBoxFaces(faces, cam, [0, stackCount * floorH + 0.45, 0], [bw * 1.06, 0.8, bd * 1.06], '#B99A65');
        }
      }

      drawProjectedScene(ctx, w, h, cam, faces);

      if (playing) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [isTownship, floors, progressPct, buildingType, playing, accentHex]);

  return <canvas ref={canvasRef} className="w-full h-full block" />;
};

// =========================================================================
// 2. FULL INTERACTIVE ZERO-WEBGL 3D BIM WORKSPACE VIEWPORT
// Works on ALL OSes (Windows 7, old macOS, Linux, VDI, non-WebGL browsers)
// =========================================================================
interface Software3DBIMViewportProps {
  config: Project3DConfig;
  floors: BuildingFloor[];
  elements: BuildingElement[];
  activeModel: BIMModelVersion | undefined;
  selectedFloorId: string | null;
  selectedElementId: string | null;
  explodedGap: number;
  isolateSelectedFloor: boolean;
  sectionCutActive: boolean;
  sectionCutRatio: number;
  cranesCount: number;
  dayNight: 'day' | 'night';
  buildings: ProjectBuildingRecord[];
  focusedBuildingCode: string | null;
  measureMode: boolean;
  measurePoints: Vec3[];
  preset: CameraPreset;
  presetTrigger: number;
  fitTrigger: number;
  zoomDeltaRequest: { seq: number; factor: number };
  prefersReducedMotion?: boolean;
  onMeasurePoint: (pt: Vec3) => void;
  onSelectBuilding: (buildingCode: string) => void;
  onSelectFloor: (floorId: string) => void;
  onSelectElement: (elementId: string, floorId: string) => void;
}

export const Software3DBIMViewport: React.FC<Software3DBIMViewportProps> = ({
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
  dayNight,
  buildings,
  focusedBuildingCode,
  measureMode,
  measurePoints,
  preset,
  presetTrigger,
  fitTrigger,
  zoomDeltaRequest,
  prefersReducedMotion = false,
  onMeasurePoint,
  onSelectBuilding,
  onSelectFloor,
  onSelectElement,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hitFacesRef = useRef<ProjectedFace[]>([]);
  const dragRef = useRef<{ active: boolean; lastX: number; lastY: number; moved: boolean }>({
    active: false,
    lastX: 0,
    lastY: 0,
    moved: false,
  });

  const minY = floors[0]?.elevationMeters ?? -4;
  const topFloor = floors[floors.length - 1];
  const rawMaxY = (topFloor?.elevationMeters ?? 28) + (topFloor?.heightMeters ?? 3);
  const effectiveHeight = Math.max(6, rawMaxY - minY + explodedGap * Math.max(0, floors.length - 1));
  const widthM = config.isTownship ? 120 : config.footprintWidthM;
  const depthM = config.isTownship ? 95 : config.footprintDepthM;
  const maxDim = Math.max(widthM, depthM, effectiveHeight * 0.9, 18);
  const baseDist = maxDim * 1.45;
  const centerY = minY + effectiveHeight * 0.48;

  const camStateRef = useRef<{
    yaw: number;
    pitch: number;
    dist: number;
    target: Vec3;
    goalYaw: number;
    goalPitch: number;
    goalDist: number;
    goalTarget: Vec3;
    transitioning: boolean;
  }>({
    yaw: 0.78,
    pitch: 0.46,
    dist: baseDist,
    target: [0, centerY, 0],
    goalYaw: 0.78,
    goalPitch: 0.46,
    goalDist: baseDist,
    goalTarget: [0, centerY, 0],
    transitioning: false,
  });

  const keysRef = useRef<Record<string, boolean>>({});
  const lastZoomSeqRef = useRef<number>(0);

  // Sync preset / fit triggers
  useEffect(() => {
    const s = camStateRef.current;
    const selectedFl = floors.find((f) => f.id === selectedFloorId);
    const flY = selectedFl ? selectedFl.elevationMeters + selectedFl.heightMeters * 0.5 : centerY;

    switch (preset) {
      case 'top':
        s.goalYaw = 0.01;
        s.goalPitch = 1.46;
        s.goalDist = baseDist * 1.15;
        s.goalTarget = [0, centerY * 0.5, 0];
        break;
      case 'front':
        s.goalYaw = 0;
        s.goalPitch = 0.14;
        s.goalDist = baseDist * 1.15;
        s.goalTarget = [0, centerY, 0];
        break;
      case 'rear':
        s.goalYaw = Math.PI;
        s.goalPitch = 0.14;
        s.goalDist = baseDist * 1.15;
        s.goalTarget = [0, centerY, 0];
        break;
      case 'left':
        s.goalYaw = -Math.PI * 0.5;
        s.goalPitch = 0.14;
        s.goalDist = baseDist * 1.15;
        s.goalTarget = [0, centerY, 0];
        break;
      case 'right':
        s.goalYaw = Math.PI * 0.5;
        s.goalPitch = 0.14;
        s.goalDist = baseDist * 1.15;
        s.goalTarget = [0, centerY, 0];
        break;
      case 'exterior':
        s.goalYaw = 0.76;
        s.goalPitch = 0.38;
        s.goalDist = baseDist * 1.22;
        s.goalTarget = [0, centerY * 0.85, 0];
        break;
      case 'interior':
        s.goalYaw = -0.65;
        s.goalPitch = 0.12;
        s.goalDist = Math.max(10, Math.min(widthM, depthM) * 0.72);
        s.goalTarget = [0, Math.max(2, flY), 0];
        break;
      case 'walkthrough':
        s.goalYaw = 0.05;
        s.goalPitch = 0.05;
        s.goalDist = Math.min(46, baseDist * 0.65);
        s.goalTarget = [0, 1.85, 0];
        break;
      case 'ground':
        s.goalYaw = 0.74;
        s.goalPitch = 0.06;
        s.goalDist = baseDist * 0.95;
        s.goalTarget = [0, Math.min(centerY, minY + effectiveHeight * 0.4), 0];
        break;
      case 'floor':
        s.goalYaw = 0.78;
        s.goalPitch = 0.54;
        s.goalDist = Math.max(widthM, depthM, 16) * 1.45;
        s.goalTarget = [0, flY, 0];
        break;
      case 'section':
        s.goalYaw = 0.8;
        s.goalPitch = 0.44;
        s.goalDist = baseDist * 1.05;
        s.goalTarget = [0, centerY, 0];
        break;
      default:
        s.goalYaw = 0.78;
        s.goalPitch = 0.46;
        s.goalDist = baseDist;
        s.goalTarget = [0, centerY, 0];
        break;
    }
    if (prefersReducedMotion) {
      s.yaw = s.goalYaw;
      s.pitch = s.goalPitch;
      s.dist = s.goalDist;
      s.target = [...s.goalTarget];
      s.transitioning = false;
    } else {
      s.transitioning = true;
    }
  }, [preset, presetTrigger, fitTrigger, baseDist, centerY, minY, effectiveHeight, widthM, depthM, floors, selectedFloorId, prefersReducedMotion]);

  useEffect(() => {
    if (zoomDeltaRequest.seq === lastZoomSeqRef.current) return;
    lastZoomSeqRef.current = zoomDeltaRequest.seq;
    const s = camStateRef.current;
    s.goalDist = Math.max(6, Math.min(baseDist * 3.2, s.goalDist * zoomDeltaRequest.factor));
    if (prefersReducedMotion) {
      s.dist = s.goalDist;
      s.transitioning = false;
    } else {
      s.transitioning = true;
    }
  }, [zoomDeltaRequest, baseDist, prefersReducedMotion]);

  const cutLimitY = useMemo(() => {
    if (!sectionCutActive) return Infinity;
    return minY + (rawMaxY - minY) * Math.max(0.08, Math.min(1, sectionCutRatio));
  }, [sectionCutActive, sectionCutRatio, minY, rawMaxY]);

  const drawScene = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(320, Math.round(rect.width || 640));
    const h = Math.max(240, Math.round(rect.height || 480));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isNight = dayNight === 'night';
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, isNight ? '#030E0B' : '#08201A');
    bgGrad.addColorStop(1, isNight ? '#071B15' : '#0F2E26');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    const s = camStateRef.current;
    const cam = buildCameraBasis(w, h, s.target, s.yaw, s.pitch, s.dist, 42);
    const faces: ProjectedFace[] = [];

    const showDrawingGenerated =
      activeModel &&
      (activeModel.format === 'Drawing3D' || activeModel.format === 'DXF') &&
      Boolean(activeModel.generatedScene);
    const showUploadedIFC =
      activeModel &&
      activeModel.format === 'IFC' &&
      Boolean(activeModel.ifcSummary && activeModel.ifcSummary.meshElements.length > 0);
    const showTownship = Boolean(config.isTownship) && !showDrawingGenerated && !showUploadedIFC;

    if (showTownship) {
      // Extended Township Ground & Cross Roads
      emitBoxFaces(faces, cam, [0, -0.1, 0], [164, 0.2, 114], isNight ? '#112922' : '#254238', {
        isNight,
        stroke: 'rgba(185,154,101,0.16)',
      });
      emitBoxFaces(faces, cam, [0, 0.06, 0], [146, 0.08, 7.4], '#334155', { isNight });
      emitBoxFaces(faces, cam, [0, 0.06, 0], [7.4, 0.08, 100], '#334155', { isNight });
      emitBoxFaces(faces, cam, [0, 0.06, -41], [124, 0.08, 5.2], '#334155', { isNight });
      emitBoxFaces(faces, cam, [0, 0.06, 41], [124, 0.08, 5.2], '#334155', { isNight });

      // Central Green Garden, Swimming Pool & Clubhouse
      emitBoxFaces(faces, cam, [0, 0.14, 0], [26, 0.14, 22], '#27865A', { isNight });
      emitBoxFaces(faces, cam, [16, 0.22, 9], [9.5, 0.14, 6.2], '#06B6D4', { isNight });
      emitBoxFaces(faces, cam, [16, 2.5, -9.5], [10.5, 4.8, 7.5], '#F8F5EF', {
        isNight,
        stroke: 'rgba(6,43,35,0.28)',
      });
      emitBoxFaces(faces, cam, [16, 5.1, -9.5], [11.6, 0.45, 8.6], '#062B23', { isNight });

      const towerList =
        buildings.length > 0
          ? buildings
              .filter((b) => !b.buildingType?.toLowerCase().includes('villa'))
              .map((b, i) => ({
                code: b.buildingCode || `BLD-${i + 1}`,
                x: b.positionX ?? DEFAULT_TOWERS[i % DEFAULT_TOWERS.length].x,
                z: b.positionZ ?? DEFAULT_TOWERS[i % DEFAULT_TOWERS.length].z,
                w: b.widthM || 18,
                d: b.depthM || 14,
                floors: b.floors || 11,
                progress: b.progressPct ?? 60,
              }))
          : DEFAULT_TOWERS;

      towerList.forEach((tw) => {
        const isFocused = !focusedBuildingCode || focusedBuildingCode === tw.code;
        const alphaBase = isFocused ? 1 : 0.25;
        const floorH = 3.1;
        const completedCount = Math.round((tw.progress / 100) * tw.floors);

        emitBoxFaces(faces, cam, [tw.x, 0.35, tw.z], [tw.w + 2, 0.7, tw.d + 2], '#475569', {
          alpha: alphaBase,
          isNight,
          buildingCode: tw.code,
        });

        for (let flIdx = 0; flIdx < tw.floors; flIdx++) {
          const fy = 0.7 + flIdx * (floorH + explodedGap * 0.45);
          if (fy > cutLimitY) continue;
          const isDone = flIdx < completedCount;
          const isActive = flIdx === completedCount;
          const matchedFloor = floors[flIdx + 1];
          const isSelFl = Boolean(matchedFloor && matchedFloor.id === selectedFloorId);
          const col = isDone
            ? BIM_STATUS_COLORS.Completed.hex
            : isActive
            ? BIM_STATUS_COLORS['In Progress'].hex
            : '#94A3B8';

          emitBoxFaces(
            faces,
            cam,
            [tw.x, fy + 0.18, tw.z],
            [tw.w, 0.36, tw.d],
            col,
            {
              alpha: !isFocused ? alphaBase : !isDone && !isActive ? 0.5 : 0.96,
              stroke: 'rgba(6,43,35,0.28)',
              isNight,
              emissiveHighlight: isSelFl,
              buildingCode: tw.code,
              floorId: matchedFloor?.id,
            }
          );

          if (isDone || isActive) {
            emitBoxFaces(
              faces,
              cam,
              [tw.x, fy + floorH * 0.5, tw.z],
              [tw.w * 0.88, floorH - 0.4, tw.d * 0.86],
              isNight ? '#FDE68A' : isDone ? '#E8DFD2' : '#93C5FD',
              {
                alpha: isFocused ? 0.82 : 0.2,
                stroke: 'rgba(185,154,101,0.25)',
                isNight,
                buildingCode: tw.code,
                floorId: matchedFloor?.id,
              }
            );
          }
        }
      });

      VILLA_COORDS.forEach(([vx, vz], idx) => {
        const code = `VILLA-${String(idx + 1).padStart(2, '0')}`;
        emitBoxFaces(faces, cam, [vx, 2.2, vz], [7.2, 4.2, 6.2], '#F8F5EF', {
          isNight,
          buildingCode: code,
          stroke: 'rgba(6,43,35,0.22)',
        });
        emitBoxFaces(faces, cam, [vx, 4.9, vz], [7.8, 1.3, 6.8], '#B45309', {
          isNight,
          buildingCode: code,
        });
      });
    } else if (showDrawingGenerated && activeModel?.generatedScene) {
      const spec = activeModel.generatedScene;
      const totalFloors = Math.max(1, spec.floors || 1);
      const floorH = Math.max(2.6, spec.floorHeightM || 3.2);
      const sw = Math.max(10, spec.totalWidthM || 24);
      const sd = Math.max(10, spec.totalDepthM || 18);

      emitBoxFaces(faces, cam, [0, -0.08, 0], [sw * 2.5, 0.16, sd * 2.5], '#1D332B', {
        isNight,
        stroke: 'rgba(185,154,101,0.18)',
      });

      for (let flIdx = 0; flIdx < totalFloors; flIdx++) {
        const yBase = flIdx * (floorH + explodedGap);
        if (yBase > cutLimitY) continue;
        const mappedFloor = floors[flIdx + 1] || floors[flIdx];
        const isSel = Boolean(mappedFloor && mappedFloor.id === selectedFloorId);
        const stHex = mappedFloor ? BIM_STATUS_COLORS[mappedFloor.status].hex : '#3B82F6';
        emitBoxFaces(faces, cam, [0, yBase + 0.18, 0], [sw, 0.36, sd], stHex, {
          isNight,
          emissiveHighlight: isSel,
          floorId: mappedFloor?.id,
          stroke: 'rgba(6,43,35,0.35)',
        });

        spec.walls.slice(0, 60).forEach((wall) => {
          const dx = wall.x2 - wall.x1;
          const dz = wall.z2 - wall.z1;
          const len = Math.max(0.4, Math.hypot(dx, dz));
          const angle = Math.atan2(dz, dx);
          const mx = (wall.x1 + wall.x2) * 0.5;
          const mz = (wall.z1 + wall.z2) * 0.5;
          const wh = Math.min(floorH - 0.34, wall.heightM || floorH - 0.34);
          emitBoxFaces(
            faces,
            cam,
            [mx, yBase + 0.34 + wh * 0.5, mz],
            [len, wh, Math.max(0.24, wall.thicknessM || 0.24)],
            '#EDE6DC',
            {
              rotY: -angle,
              isNight,
              floorId: mappedFloor?.id,
            }
          );
        });
      }
    } else {
      // Parametric Single Building / Tower / Villa / Industrial / Uploaded IFC fallback
      const bw = config.footprintWidthM;
      const bd = config.footprintDepthM;
      const span = Math.max(bw, bd, 24);
      emitBoxFaces(faces, cam, [0, -0.1, 0], [span * 3.4, 0.18, span * 3.4], '#1D332B', {
        isNight,
        stroke: 'rgba(185,154,101,0.18)',
      });

      floors.forEach((floor, idx) => {
        const yBase = floor.elevationMeters + idx * explodedGap;
        if (yBase > cutLimitY) return;
        const floorEls = elements.filter((e) => e.floorId === floor.id);
        const slabEl = floorEls.find((e) => e.category === 'Slab') || floorEls[0];
        const facadeEl = floorEls.find((e) => e.category === 'Facade');
        const colEl = floorEls.find((e) => e.category === 'Columns');
        const isSelFloor = floor.id === selectedFloorId;
        const isDimmed = isolateSelectedFloor && Boolean(selectedFloorId) && !isSelFloor;
        const alpha = isDimmed ? 0.16 : 1;

        const floorColor = BIM_STATUS_COLORS[floor.status].hex;
        const fw = floor.floorNumber === 0 ? bw * 1.08 : floor.floorNumber < 0 ? bw * 1.05 : bw;
        const fd = floor.floorNumber === 0 ? bd * 1.08 : floor.floorNumber < 0 ? bd * 1.05 : bd;
        const fh = floor.heightMeters;

        if (floor.floorNumber === -99) {
          emitBoxFaces(faces, cam, [0, yBase + fh * 0.5, 0], [bw + 2.4, fh, bd + 2.4], floorColor, {
            alpha,
            isNight,
            emissiveHighlight: isSelFloor,
            floorId: floor.id,
            elementId: slabEl?.id,
            stroke: 'rgba(6,43,35,0.35)',
          });
          return;
        }

        if (floor.floorNumber === 999) {
          emitBoxFaces(faces, cam, [0, yBase + 0.25, 0], [bw + 0.4, 0.45, bd + 0.4], floorColor, {
            alpha,
            isNight,
            emissiveHighlight: isSelFloor,
            floorId: floor.id,
            elementId: slabEl?.id,
          });
          emitBoxFaces(faces, cam, [-bw * 0.18, yBase + 1.15, 0], [bw * 0.24, 1.4, bd * 0.28], '#64748B', {
            alpha,
            isNight,
            floorId: floor.id,
          });
          return;
        }

        // Floor Structural Slab
        emitBoxFaces(
          faces,
          cam,
          [0, yBase + 0.2, 0],
          [fw, 0.38, fd],
          slabEl ? BIM_STATUS_COLORS[slabEl.status].hex : floorColor,
          {
            alpha: isDimmed ? 0.14 : slabEl?.progressPct === 0 ? 0.42 : 0.98,
            isNight,
            emissiveHighlight: isSelFloor || (slabEl && slabEl.id === selectedElementId) || false,
            floorId: floor.id,
            elementId: slabEl?.id,
            stroke: 'rgba(6,43,35,0.35)',
          }
        );

        // Central Shear Core
        emitBoxFaces(
          faces,
          cam,
          [0, yBase + fh * 0.5, 0],
          [fw * 0.26, fh - 0.2, fd * 0.28],
          colEl ? BIM_STATUS_COLORS[colEl.status].hex : floorColor,
          {
            alpha: isDimmed ? 0.14 : 0.9,
            isNight,
            floorId: floor.id,
            elementId: colEl?.id,
          }
        );

        // Facade Glazing Envelope
        if (!facadeEl || facadeEl.progressPct > 0) {
          const facRatio = facadeEl ? Math.max(0.25, facadeEl.progressPct / 100) : 0.6;
          const facColor = facadeEl ? BIM_STATUS_COLORS[facadeEl.status].hex : floorColor;
          emitBoxFaces(
            faces,
            cam,
            [0, yBase + 0.38 + (fh - 0.45) * facRatio * 0.5, 0],
            [fw * 0.95, (fh - 0.45) * facRatio, fd * 0.93],
            isNight ? '#FDE68A' : facColor,
            {
              alpha: isDimmed ? 0.08 : 0.48,
              isNight,
              floorId: floor.id,
              elementId: facadeEl?.id,
              stroke: 'rgba(232,197,140,0.22)',
            }
          );
        }

        // Residential Balconies
        if (config.buildingType === 'Residential' && floor.floorNumber >= 1) {
          emitBoxFaces(faces, cam, [0, yBase + 0.24, fd * 0.5 + 0.7], [fw * 0.6, 0.22, 1.4], '#E8DFD2', {
            alpha,
            isNight,
            floorId: floor.id,
          });
        }
      });

      // Site Tower Crane
      if (cranesCount > 0 && config.buildingType !== 'Villa') {
        const craneX = bw * 0.72 + 4.5;
        const craneZ = -bd * 0.25;
        const craneH = Math.max(16, effectiveHeight + 8);
        const jibLen = Math.max(18, bw * 0.85);
        emitBoxFaces(faces, cam, [craneX, craneH * 0.5, craneZ], [1.4, craneH, 1.4], '#D97706', {
          isNight,
        });
        emitBoxFaces(
          faces,
          cam,
          [craneX + jibLen * 0.3, craneH + 0.9, craneZ],
          [jibLen, 0.85, 0.95],
          '#D97706',
          { isNight }
        );
      }
    }

    hitFacesRef.current = faces;
    drawProjectedScene(ctx, w, h, cam, faces);

    // Draw 2-Point Distance Measurement Overlay
    if (measurePoints.length > 0) {
      const pA = projectPoint(measurePoints[0], cam);
      const pB = measurePoints.length === 2 ? projectPoint(measurePoints[1], cam) : null;
      if (pA) {
        ctx.fillStyle = '#E8C58C';
        ctx.beginPath();
        ctx.arc(pA.x, pA.y, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      if (pA && pB) {
        ctx.strokeStyle = '#E8C58C';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(pA.x, pA.y);
        ctx.lineTo(pB.x, pB.y);
        ctx.stroke();

        ctx.fillStyle = '#E8C58C';
        ctx.beginPath();
        ctx.arc(pB.x, pB.y, 5, 0, Math.PI * 2);
        ctx.fill();

        const dist = Math.hypot(
          measurePoints[1][0] - measurePoints[0][0],
          measurePoints[1][1] - measurePoints[0][1],
          measurePoints[1][2] - measurePoints[0][2]
        );
        const mx = (pA.x + pB.x) * 0.5;
        const my = (pA.y + pB.y) * 0.5 - 14;
        ctx.fillStyle = '#062B23';
        ctx.fillRect(mx - 32, my - 10, 64, 20);
        ctx.strokeStyle = '#B99A65';
        ctx.lineWidth = 1;
        ctx.strokeRect(mx - 32, my - 10, 64, 20);
        ctx.fillStyle = '#E8C58C';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${dist.toFixed(2)} m`, mx, my + 4);
      }
    }
  }, [
    config,
    floors,
    elements,
    activeModel,
    selectedFloorId,
    selectedElementId,
    explodedGap,
    isolateSelectedFloor,
    cutLimitY,
    cranesCount,
    dayNight,
    buildings,
    focusedBuildingCode,
    measurePoints,
  ]);

  // Animation / transition loop (runs only during transitions or WASD movement — 0% CPU when idle!)
  useEffect(() => {
    let rafId = 0;
    let cancelled = false;

    const tick = () => {
      if (cancelled) return;
      const s = camStateRef.current;
      let needsMore = false;

      if (preset === 'walkthrough' || preset === 'interior') {
        const keys = keysRef.current;
        const speed = 0.65;
        const fx = -Math.sin(s.yaw);
        const fz = -Math.cos(s.yaw);
        const rx = Math.cos(s.yaw);
        const rz = -Math.sin(s.yaw);
        if (keys['w'] || keys['arrowup']) {
          s.target[0] += fx * speed;
          s.target[2] += fz * speed;
          s.goalTarget = [...s.target];
          needsMore = true;
        }
        if (keys['s'] || keys['arrowdown']) {
          s.target[0] -= fx * speed;
          s.target[2] -= fz * speed;
          s.goalTarget = [...s.target];
          needsMore = true;
        }
        if (keys['d'] || keys['arrowright']) {
          s.target[0] += rx * speed;
          s.target[2] += rz * speed;
          s.goalTarget = [...s.target];
          needsMore = true;
        }
        if (keys['a'] || keys['arrowleft']) {
          s.target[0] -= rx * speed;
          s.target[2] -= rz * speed;
          s.goalTarget = [...s.target];
          needsMore = true;
        }
      }

      if (s.transitioning) {
        const k = 0.22;
        s.yaw += (s.goalYaw - s.yaw) * k;
        s.pitch += (s.goalPitch - s.pitch) * k;
        s.dist += (s.goalDist - s.dist) * k;
        s.target[0] += (s.goalTarget[0] - s.target[0]) * k;
        s.target[1] += (s.goalTarget[1] - s.target[1]) * k;
        s.target[2] += (s.goalTarget[2] - s.target[2]) * k;

        if (
          Math.abs(s.goalYaw - s.yaw) < 0.005 &&
          Math.abs(s.goalPitch - s.pitch) < 0.005 &&
          Math.abs(s.goalDist - s.dist) < 0.08 &&
          Math.hypot(
            s.goalTarget[0] - s.target[0],
            s.goalTarget[1] - s.target[1],
            s.goalTarget[2] - s.target[2]
          ) < 0.08
        ) {
          s.yaw = s.goalYaw;
          s.pitch = s.goalPitch;
          s.dist = s.goalDist;
          s.target = [...s.goalTarget];
          s.transitioning = false;
        } else {
          needsMore = true;
        }
      }

      drawScene();
      if (needsMore) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);

    const onResize = () => drawScene();
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      keysRef.current[e.key.toLowerCase()] = true;
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(tick);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };

    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [drawScene, preset, presetTrigger, fitTrigger, zoomDeltaRequest]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const s = camStateRef.current;
      s.transitioning = false;
      const factor = e.deltaY > 0 ? 1.1 : 0.9;
      s.dist = Math.max(6, Math.min(baseDist * 3.2, s.dist * factor));
      s.goalDist = s.dist;
      drawScene();
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      canvas.removeEventListener('wheel', onWheel);
    };
  }, [baseDist, drawScene]);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-full block touch-none cursor-grab active:cursor-grabbing select-none"
      onPointerDown={(e) => {
        dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY, moved: false };
        (e.currentTarget as HTMLCanvasElement).setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!dragRef.current.active) return;
        const dx = e.clientX - dragRef.current.lastX;
        const dy = e.clientY - dragRef.current.lastY;
        if (Math.abs(dx) > 2 || Math.abs(dy) > 2) dragRef.current.moved = true;
        dragRef.current.lastX = e.clientX;
        dragRef.current.lastY = e.clientY;
        const s = camStateRef.current;
        s.transitioning = false;
        s.yaw -= dx * 0.008;
        s.pitch = Math.max(-0.08, Math.min(1.48, s.pitch + dy * 0.007));
        s.goalYaw = s.yaw;
        s.goalPitch = s.pitch;
        drawScene();
      }}
      onPointerUp={(e) => {
        const wasMoved = dragRef.current.moved;
        dragRef.current.active = false;
        try {
          (e.currentTarget as HTMLCanvasElement).releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        if (wasMoved) return;

        // 3D Hit-testing on click
        const canvas = canvasRef.current;
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        const faces = hitFacesRef.current;
        for (let i = faces.length - 1; i >= 0; i--) {
          const f = faces[i];
          if (pointInPoly(px, py, f.pts)) {
            if (measureMode) {
              onMeasurePoint([
                Number(f.worldCenter[0].toFixed(2)),
                Number(f.worldCenter[1].toFixed(2)),
                Number(f.worldCenter[2].toFixed(2)),
              ]);
              return;
            }
            if (f.buildingCode) onSelectBuilding(f.buildingCode);
            if (f.elementId && f.floorId) {
              onSelectElement(f.elementId, f.floorId);
              return;
            }
            if (f.floorId) {
              onSelectFloor(f.floorId);
              return;
            }
            if (f.buildingCode) return;
          }
        }
      }}
    />
  );
};
