import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CameraPreset } from '../../types/bim3d';

export interface WebGLSupportInfo {
  supported: boolean;
  version: 0 | 1 | 2;
  isSoftwareGl: boolean;
  isLegacyGpu: boolean;
  supportsPmrem: boolean;
  rendererName: string;
}

let cachedWebGLSupport: WebGLSupportInfo | null = null;

export function checkWebGLSupport(forceReprobe = false): WebGLSupportInfo {
  if (cachedWebGLSupport !== null && !forceReprobe) return cachedWebGLSupport;
  if (typeof document === 'undefined') {
    return {
      supported: true,
      version: 2,
      isSoftwareGl: false,
      isLegacyGpu: false,
      supportsPmrem: true,
      rendererName: 'SSR',
    };
  }
  let gl: WebGLRenderingContext | WebGL2RenderingContext | null = null;
  let version: 0 | 1 | 2 = 0;
  try {
    const canvas = document.createElement('canvas');
    const gl2 = canvas.getContext('webgl2', {
      failIfMajorPerformanceCaveat: false,
      antialias: false,
    }) as WebGL2RenderingContext | null;
    if (gl2) {
      gl = gl2;
      version = 2;
    } else {
      const gl1 = (canvas.getContext('webgl', {
        failIfMajorPerformanceCaveat: false,
        antialias: false,
      }) ||
        canvas.getContext('experimental-webgl', {
          failIfMajorPerformanceCaveat: false,
          antialias: false,
        })) as WebGLRenderingContext | null;
      if (gl1) {
        gl = gl1;
        version = 1;
      }
    }

    if (!gl || version === 0) {
      cachedWebGLSupport = {
        supported: false,
        version: 0,
        isSoftwareGl: true,
        isLegacyGpu: true,
        supportsPmrem: false,
        rendererName: 'Unavailable',
      };
      return cachedWebGLSupport;
    }

    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererName = ext
      ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '')
      : String(gl.getParameter(gl.RENDERER) || '');

    const maxTexSize = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE) || 0);
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render|GDI Generic|Mesa OffScreen|VMware|VirtualBox|Parallels/i.test(
      rendererName
    );
    const isOldDriver =
      /Direct3D9|D3D9|Intel\(R\) HD Graphics\s*(2000|3000|4000)?\b|Mali-400|Adreno \(TM\) 3|PowerVR SGX/i.test(
        rendererName
      ) ||
      maxTexSize < 2048 ||
      version === 1;

    const isLegacyGpu = isSoftwareGl || isOldDriver;
    const hasHalfFloatFbo =
      version === 2 ||
      Boolean(
        gl.getExtension('OES_texture_half_float') &&
          (gl.getExtension('EXT_color_buffer_half_float') || gl.getExtension('WEBGL_color_buffer_float'))
      );

    const supportsPmrem = !isLegacyGpu && hasHalfFloatFbo;

    cachedWebGLSupport = {
      supported: true,
      version,
      isSoftwareGl,
      isLegacyGpu,
      supportsPmrem,
      rendererName: rendererName || `WebGL ${version}`,
    };
    return cachedWebGLSupport;
  } catch {
    cachedWebGLSupport = {
      supported: false,
      version: 0,
      isSoftwareGl: true,
      isLegacyGpu: true,
      supportsPmrem: false,
      rendererName: 'Unavailable',
    };
    return cachedWebGLSupport;
  } finally {
    try {
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {
      // ignore probe cleanup errors
    }
  }
}

export function detectSoftwareWebGL(): boolean {
  return checkWebGLSupport().isSoftwareGl;
}

interface StudioEnvironmentProps {
  isSoftwareGl: boolean;
  isLegacyGpu?: boolean;
  supportsPmrem?: boolean;
  footprintWidth: number;
  footprintDepth: number;
  maxHeight: number;
  dayNight?: 'day' | 'night';
}

export const StudioEnvironment: React.FC<StudioEnvironmentProps> = ({
  isSoftwareGl,
  isLegacyGpu = false,
  supportsPmrem = true,
  footprintWidth,
  footprintDepth,
  maxHeight,
  dayNight = 'day',
}) => {
  const { gl, scene } = useThree();
  const isNight = dayNight === 'night';
  const lowPower = isSoftwareGl || isLegacyGpu;

  useEffect(() => {
    const rawCtx = gl.getContext?.();
    if (!rawCtx || rawCtx.isContextLost?.()) return;

    gl.outputColorSpace = THREE.SRGBColorSpace;
    gl.toneMapping = lowPower ? THREE.LinearToneMapping : THREE.ACESFilmicToneMapping;
    gl.localClippingEnabled = true;
    if (gl.shadowMap) {
      gl.shadowMap.enabled = !lowPower;
      gl.shadowMap.type = THREE.PCFShadowMap;
      gl.shadowMap.needsUpdate = true;
    }

    if (!supportsPmrem || lowPower) {
      return;
    }

    let envTarget: THREE.WebGLRenderTarget | null = null;
    let pmrem: THREE.PMREMGenerator | null = null;
    let roomEnv: RoomEnvironment | null = null;
    try {
      pmrem = new THREE.PMREMGenerator(gl);
      roomEnv = new RoomEnvironment();
      envTarget = pmrem.fromScene(roomEnv, 0.04);
      scene.environment = envTarget.texture;
    } catch {
      // Fallback safely to scene lights if environment prefiltering fails on older drivers
    } finally {
      roomEnv?.dispose();
      pmrem?.dispose();
    }

    return () => {
      if (envTarget && scene.environment === envTarget.texture) {
        scene.environment = null;
      }
      envTarget?.dispose();
    };
  }, [gl, scene, lowPower, supportsPmrem]);

  useEffect(() => {
    gl.toneMappingExposure = isNight ? 0.92 : 1.05;
  }, [gl, isNight]);

  const span = Math.max(footprintWidth, footprintDepth, maxHeight * 0.7, 25);
  const bgHex = isNight ? '#04120E' : '#0D2620';
  const fillBoost = !supportsPmrem || lowPower ? 0.3 : 0;

  return (
    <>
      <color attach="background" args={[bgHex]} />
      <fog attach="fog" args={[bgHex, span * 3.0, span * 7.8]} />

      <hemisphereLight
        args={[
          isNight ? '#3B5998' : '#DDE9F7',
          isNight ? '#111827' : '#2B241B',
          (isNight ? 0.36 : 0.52) + fillBoost,
        ]}
      />

      {/* Primary Key Light (Sun in Day, Cool Moon + Warm Rim in Night) */}
      <directionalLight
        position={[span * 1.15, Math.max(28, maxHeight * 1.35), span * 0.95]}
        intensity={(isNight ? 0.65 : 2.15) + fillBoost * 0.5}
        color={isNight ? '#93C5FD' : '#FFF5E6'}
        castShadow={!lowPower}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
        shadow-camera-left={-span}
        shadow-camera-right={span}
        shadow-camera-top={Math.max(span, maxHeight * 1.1)}
        shadow-camera-bottom={-span * 0.6}
        shadow-camera-near={1}
        shadow-camera-far={span * 5}
      />

      {/* Rear Rim Light */}
      <directionalLight
        position={[-span * 1.1, Math.max(18, maxHeight * 0.8), -span * 1.0]}
        intensity={(isNight ? 0.45 : 0.72) + fillBoost * 0.6}
        color={isNight ? '#FDE68A' : '#A5C8E4'}
      />
    </>
  );
};

export interface CameraFocusTarget {
  x: number;
  y: number;
  z: number;
  span: number;
  height: number;
  mode: 'floor' | 'flat';
}

interface CameraRig3DProps {
  preset: CameraPreset;
  presetTrigger: number;
  fitTrigger: number;
  zoomDeltaRequest: { seq: number; factor: number };
  buildingBounds: {
    width: number;
    depth: number;
    minY: number;
    maxY: number;
  };
  selectedFloorElevation: number | null;
  selectedFloorHeight: number;
  explodedGap: number;
  totalFloorsCount: number;
  isSoftwareGl: boolean;
  prefersReducedMotion?: boolean;
  focusTarget?: CameraFocusTarget | null;
}

const _goalPos = new THREE.Vector3();
const _goalTarget = new THREE.Vector3();
const _offsetVec = new THREE.Vector3();
const _walkForward = new THREE.Vector3();
const _walkRight = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);

export const CameraRig3D: React.FC<CameraRig3DProps> = ({
  preset,
  presetTrigger,
  fitTrigger,
  zoomDeltaRequest,
  buildingBounds,
  selectedFloorElevation,
  selectedFloorHeight,
  explodedGap,
  totalFloorsCount,
  isSoftwareGl,
  prefersReducedMotion = false,
  focusTarget = null,
}) => {
  const controlsRef = useRef<React.ComponentRef<typeof OrbitControls>>(null);
  const { camera, invalidate } = useThree();
  const transitioningRef = useRef<boolean>(false);
  const lastZoomSeqRef = useRef<number>(0);
  const keysPressedRef = useRef<Record<string, boolean>>({});

  // Keyboard listener for Walkthrough WASD / Arrow navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      keysPressedRef.current[e.key.toLowerCase()] = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysPressedRef.current[e.key.toLowerCase()] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const effectiveHeight = Math.max(
    6,
    buildingBounds.maxY - buildingBounds.minY + explodedGap * Math.max(0, totalFloorsCount - 1)
  );
  const centerY = buildingBounds.minY + effectiveHeight * 0.48;
  const maxDim = Math.max(buildingBounds.width, buildingBounds.depth, effectiveHeight * 0.9, 18);
  const dist = maxDim * 1.38;

  // Apply Camera Preset or Fit Model
  useEffect(() => {
    const cx = 0;
    const cz = 0;
    let cy = centerY;

    if (focusTarget) {
      const fx = focusTarget.x;
      const fy = focusTarget.y + focusTarget.height * 0.42;
      const fz = focusTarget.z;
      const fDist = Math.max(8, focusTarget.span * (focusTarget.mode === 'flat' ? 1.18 : 1.08));

      switch (preset) {
        case 'top':
          _goalTarget.set(fx, focusTarget.y + 0.5, fz);
          _goalPos.set(fx, focusTarget.y + fDist * 1.15, fz + 0.08);
          break;
        case 'front':
          _goalTarget.set(fx, fy, fz);
          _goalPos.set(fx, fy + fDist * 0.28, fz + fDist * 1.05);
          break;
        case 'rear':
          _goalTarget.set(fx, fy, fz);
          _goalPos.set(fx, fy + fDist * 0.28, fz - fDist * 1.05);
          break;
        case 'left':
          _goalTarget.set(fx, fy, fz);
          _goalPos.set(fx - fDist * 1.05, fy + fDist * 0.28, fz);
          break;
        case 'right':
          _goalTarget.set(fx, fy, fz);
          _goalPos.set(fx + fDist * 1.05, fy + fDist * 0.28, fz);
          break;
        case 'interior':
        case 'walkthrough':
          _goalTarget.set(fx + focusTarget.span * 0.14, focusTarget.y + 1.35, fz - focusTarget.span * 0.12);
          _goalPos.set(fx - focusTarget.span * 0.18, focusTarget.y + 1.75, fz + focusTarget.span * 0.22);
          break;
        case 'section':
          _goalTarget.set(fx, fy, fz);
          _goalPos.set(fx + fDist * 0.72, focusTarget.y + fDist * 0.62, fz + fDist * 0.72);
          break;
        default:
          _goalTarget.set(fx, fy, fz);
          _goalPos.set(fx + fDist * 0.72, focusTarget.y + fDist * 0.76, fz + fDist * 0.76);
          break;
      }
    } else {
      switch (preset) {
        case 'top':
          _goalTarget.set(cx, cy * 0.5, cz);
          _goalPos.set(cx, buildingBounds.minY + effectiveHeight + dist * 0.95, 0.05);
          break;
        case 'front':
          _goalTarget.set(cx, cy, cz);
          _goalPos.set(cx, cy, dist * 1.18);
          break;
        case 'rear':
          _goalTarget.set(cx, cy, cz);
          _goalPos.set(cx, cy, -dist * 1.18);
          break;
        case 'left':
          _goalTarget.set(cx, cy, cz);
          _goalPos.set(-dist * 1.18, cy, cz);
          break;
        case 'right':
          _goalTarget.set(cx, cy, cz);
          _goalPos.set(dist * 1.18, cy, cz);
          break;
        case 'exterior':
          _goalTarget.set(cx, cy * 0.85, cz);
          _goalPos.set(dist * 1.08, cy + dist * 0.34, dist * 1.12);
          break;
        case 'interior': {
          const floorY =
            selectedFloorElevation !== null
              ? Math.max(1.8, selectedFloorElevation + 1.7)
              : Math.max(2.0, buildingBounds.minY + 4.5);
          _goalTarget.set(buildingBounds.width * 0.25, floorY, 0);
          _goalPos.set(-buildingBounds.width * 0.22, floorY + 0.4, buildingBounds.depth * 0.22);
          break;
        }
        case 'walkthrough':
          _goalTarget.set(0, 1.8, 0);
          _goalPos.set(0, 1.85, Math.min(48, dist * 0.65));
          break;
        case 'ground':
          cy = Math.min(centerY, buildingBounds.minY + effectiveHeight * 0.42);
          _goalTarget.set(cx, cy, cz);
          _goalPos.set(dist * 0.85, 2.2, dist * 0.95);
          break;
        case 'section':
          _goalTarget.set(cx, cy, cz);
          _goalPos.set(dist * 0.95, cy + dist * 0.42, dist * 0.92);
          break;
        case 'floor': {
          const floorY =
            selectedFloorElevation !== null
              ? selectedFloorElevation + selectedFloorHeight * 0.5
              : cy;
          _goalTarget.set(cx, floorY, cz);
          const floorSpan = Math.max(buildingBounds.width, buildingBounds.depth, 16) * 1.45;
          _goalPos.set(floorSpan * 0.9, floorY + selectedFloorHeight * 2.2, floorSpan * 0.95);
          break;
        }
        case 'orbit':
        case 'isometric':
        default:
          _goalTarget.set(cx, cy, cz);
          _goalPos.set(dist * 0.9, cy + dist * 0.48, dist * 0.95);
          break;
      }
    }

    if (prefersReducedMotion) {
      camera.position.copy(_goalPos);
      const ctrl = controlsRef.current;
      if (ctrl) {
        ctrl.target.copy(_goalTarget);
        ctrl.update();
      } else {
        camera.lookAt(_goalTarget);
      }
      transitioningRef.current = false;
      invalidate();
      return;
    }

    transitioningRef.current = true;
    invalidate();
  }, [
    preset,
    presetTrigger,
    fitTrigger,
    selectedFloorElevation,
    selectedFloorHeight,
    buildingBounds.width,
    buildingBounds.depth,
    buildingBounds.minY,
    effectiveHeight,
    centerY,
    dist,
    camera,
    prefersReducedMotion,
    invalidate,
    focusTarget?.x,
    focusTarget?.y,
    focusTarget?.z,
    focusTarget?.span,
    focusTarget?.height,
    focusTarget?.mode,
  ]);

  // Programmatic Zoom In / Zoom Out buttons
  useEffect(() => {
    if (zoomDeltaRequest.seq === lastZoomSeqRef.current) return;
    lastZoomSeqRef.current = zoomDeltaRequest.seq;
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    _offsetVec.copy(camera.position).sub(ctrl.target);
    const currentLen = _offsetVec.length();
    const nextLen = Math.max(4, Math.min(dist * 3.5, currentLen * zoomDeltaRequest.factor));
    _offsetVec.normalize().multiplyScalar(nextLen);
    _goalTarget.copy(ctrl.target);
    _goalPos.copy(ctrl.target).add(_offsetVec);
    if (prefersReducedMotion) {
      camera.position.copy(_goalPos);
      ctrl.target.copy(_goalTarget);
      ctrl.update();
      transitioningRef.current = false;
      invalidate();
      return;
    }
    transitioningRef.current = true;
    invalidate();
  }, [zoomDeltaRequest, camera, dist, prefersReducedMotion, invalidate]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const ctrl = controlsRef.current;
    if (!ctrl) return;

    // WASD / Arrow movement in Walkthrough or Interior exploration
    if (preset === 'walkthrough' || preset === 'interior') {
      const keys = keysPressedRef.current;
      const moveSpeed = 16 * dt;
      let moved = false;
      camera.getWorldDirection(_walkForward);
      _walkForward.y = 0;
      if (_walkForward.lengthSq() > 0.0001) _walkForward.normalize();
      _walkRight.crossVectors(_walkForward, _worldUp).normalize();

      if (keys['w'] || keys['arrowup']) {
        camera.position.addScaledVector(_walkForward, moveSpeed);
        ctrl.target.addScaledVector(_walkForward, moveSpeed);
        moved = true;
      }
      if (keys['s'] || keys['arrowdown']) {
        camera.position.addScaledVector(_walkForward, -moveSpeed);
        ctrl.target.addScaledVector(_walkForward, -moveSpeed);
        moved = true;
      }
      if (keys['d'] || keys['arrowright']) {
        camera.position.addScaledVector(_walkRight, moveSpeed);
        ctrl.target.addScaledVector(_walkRight, moveSpeed);
        moved = true;
      }
      if (keys['a'] || keys['arrowleft']) {
        camera.position.addScaledVector(_walkRight, -moveSpeed);
        ctrl.target.addScaledVector(_walkRight, -moveSpeed);
        moved = true;
      }
      if (moved) {
        transitioningRef.current = false;
        ctrl.update();
        invalidate();
      }
    }

    if (transitioningRef.current) {
      if (prefersReducedMotion) {
        camera.position.copy(_goalPos);
        ctrl.target.copy(_goalTarget);
        ctrl.update();
        transitioningRef.current = false;
        invalidate();
        return;
      }
      const alpha = 1 - Math.exp(-6.5 * dt);
      camera.position.lerp(_goalPos, alpha);
      ctrl.target.lerp(_goalTarget, alpha);
      ctrl.update();

      if (
        camera.position.distanceTo(_goalPos) < 0.08 &&
        ctrl.target.distanceTo(_goalTarget) < 0.08
      ) {
        camera.position.copy(_goalPos);
        ctrl.target.copy(_goalTarget);
        ctrl.update();
        transitioningRef.current = false;
      }
      invalidate();
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping={!isSoftwareGl && !prefersReducedMotion}
      dampingFactor={0.08}
      minDistance={focusTarget || preset === 'interior' || preset === 'walkthrough' ? 1.5 : 6}
      maxDistance={Math.max(220, dist * 3.8)}
      maxPolarAngle={Math.PI * 0.495}
      onStart={() => {
        transitioningRef.current = false;
      }}
    />
  );
};
