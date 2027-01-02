import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Hand3D } from './Hand3D';
import { HandFallback2D } from './HandFallback2D';
import { PixarMenuIcon } from './PixarMenuIcon';
import type { FingerArray } from '../lib/jarimatika';

interface SceneProps {
  left: FingerArray;
  right: FingerArray;
  leftLabel?: string | number;
  rightLabel?: string | number;
  leftTitle?: string;
  rightTitle?: string;
  leftHighlight?: boolean;
  rightHighlight?: boolean;
  interactive?: boolean;
  onToggleLeftFinger?: (index: number) => void;
  onToggleRightFinger?: (index: number) => void;
}

function detectWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext('webgl', { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext('experimental-webgl');
    return Boolean(gl);
  } catch {
    return false;
  }
}

class CanvasErrorBoundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: React.ReactNode; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(err: unknown) {
    console.warn('WebGL scene fallback triggered:', err);
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function StudioEnvironment() {
  const { gl, scene } = useThree();

  useEffect(() => {
    let envTex: THREE.Texture | null = null;
    try {
      const pmrem = new THREE.PMREMGenerator(gl);
      pmrem.compileEquirectangularShader();
      const room = new RoomEnvironment();
      envTex = pmrem.fromScene(room, 0.04).texture;
      scene.environment = envTex;
      room.dispose();
      pmrem.dispose();
    } catch {
      // Fall back silently to 3-point + hemisphere lights on restricted WebGL drivers
    }
    return () => {
      if (envTex) {
        if (scene.environment === envTex) scene.environment = null;
        envTex.dispose();
      }
    };
  }, [gl, scene]);

  return null;
}

function CameraRig({ resetSignal }: { resetSignal: number }) {
  const { camera, gl } = useThree();
  const controlsRef = useRef<OrbitControls | null>(null);

  useEffect(() => {
    const controls = new OrbitControls(camera, gl.domElement);
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 4.0;
    controls.maxDistance = 10.0;
    controls.maxPolarAngle = Math.PI / 1.7;
    controls.minPolarAngle = Math.PI / 5.5;
    controls.target.set(0, 0.05, 0);
    controls.update();
    controlsRef.current = controls;
    return () => {
      controls.dispose();
    };
  }, [camera, gl]);

  useEffect(() => {
    if (resetSignal === 0) return;
    camera.position.set(0, 0.25, 6.0);
    controlsRef.current?.target.set(0, 0.05, 0);
    controlsRef.current?.update();
  }, [resetSignal, camera]);

  useFrame(() => {
    controlsRef.current?.update();
  });

  return null;
}

function SoftFloorShadow({
  position,
  highlight,
}: {
  position: [number, number, number];
  highlight?: boolean;
}) {
  const tex = useMemo(() => {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    if (ctx) {
      const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
      g.addColorStop(0, highlight ? 'rgba(251, 191, 36, 0.34)' : 'rgba(0, 0, 0, 0.44)');
      g.addColorStop(0.55, highlight ? 'rgba(251, 191, 36, 0.10)' : 'rgba(0, 0, 0, 0.14)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [highlight]);

  return (
    <mesh position={position} rotation={[-Math.PI / 2, 0, 0]}>
      <circleGeometry args={[1.65, 32]} />
      <meshBasicMaterial map={tex} transparent depthWrite={false} />
    </mesh>
  );
}

export function Scene3D({
  left,
  right,
  leftLabel,
  rightLabel,
  leftTitle = 'Tangan Kiri',
  rightTitle = 'Tangan Kanan',
  leftHighlight,
  rightHighlight,
  interactive = false,
  onToggleLeftFinger,
  onToggleRightFinger,
}: SceneProps) {
  const [webglOk, setWebglOk] = useState(() => detectWebGL());
  const [resetSignal, setResetSignal] = useState(0);

  const fallbackView = (
    <HandFallback2D
      left={left}
      right={right}
      leftHighlight={leftHighlight}
      rightHighlight={rightHighlight}
      interactive={interactive}
      onToggleLeftFinger={onToggleLeftFinger}
      onToggleRightFinger={onToggleRightFinger}
    />
  );

  return (
    <div
      style={{ width: '100%', height: '100%', minHeight: 280 }}
      className="relative h-full w-full select-none overflow-hidden rounded-2xl bg-[#0b1220]"
    >
      {webglOk ? (
        <CanvasErrorBoundary fallback={fallbackView}>
          <Canvas
            dpr={[1, 2]}
            camera={{ position: [0, 0.25, 6.0], fov: 40 }}
            gl={{
              antialias: true,
              alpha: true,
              powerPreference: 'default',
              failIfMajorPerformanceCaveat: false,
            }}
            style={{ width: '100%', height: '100%', display: 'block' }}
            onCreated={({ gl }) => {
              gl.toneMapping = THREE.ACESFilmicToneMapping;
              gl.toneMappingExposure = 1.05;
              gl.domElement.addEventListener('webglcontextlost', (e) => {
                e.preventDefault();
                setWebglOk(false);
              });
            }}
            className="h-full w-full"
          >
            <color attach="background" args={['#0b1220']} />
            <StudioEnvironment />
            <hemisphereLight args={['#f0f5ff', '#1b263b', 0.55]} />
            <directionalLight position={[4.5, 6.5, 7.5]} intensity={1.4} color="#fff2e4" />
            <directionalLight position={[-6.0, 3.0, 5.0]} intensity={0.62} color="#c4dbff" />
            <directionalLight position={[0, 4.0, -7.0]} intensity={0.85} color="#ffd0a6" />

            <group position={[-1.72, 0.08, 0]}>
              <Hand3D
                fingers={left}
                highlight={leftHighlight}
                interactive={interactive}
                onToggleFinger={onToggleLeftFinger}
              />
            </group>
            <group position={[1.72, 0.08, 0]}>
              <Hand3D
                fingers={right}
                mirror
                highlight={rightHighlight}
                interactive={interactive}
                onToggleFinger={onToggleRightFinger}
              />
            </group>

            <SoftFloorShadow position={[-1.72, -1.52, 0]} highlight={leftHighlight} />
            <SoftFloorShadow position={[1.72, -1.52, 0]} highlight={rightHighlight} />

            <CameraRig resetSignal={resetSignal} />
          </Canvas>
        </CanvasErrorBoundary>
      ) : (
        fallbackView
      )}

      {/* Top HUD Value Badges */}
      <div className="pointer-events-none absolute inset-x-0 top-3 grid grid-cols-2 px-4">
        <div className="flex justify-center">
          {leftLabel !== undefined && leftLabel !== '' && (
            <span className="hand-label text-base sm:text-lg">{leftLabel}</span>
          )}
        </div>
        <div className="flex justify-center">
          {rightLabel !== undefined && rightLabel !== '' && (
            <span className="hand-label text-base sm:text-lg">{rightLabel}</span>
          )}
        </div>
      </div>

      {interactive && (
        <div
          className={`pointer-events-none absolute inset-x-0 flex justify-center ${
            leftLabel !== undefined && leftLabel !== '' ||
            (rightLabel !== undefined && rightLabel !== '')
              ? 'top-10'
              : 'top-2.5'
          }`}
        >
          <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/40 bg-slate-900/80 px-3 py-0.5 text-[10px] font-semibold text-cyan-200 backdrop-blur sm:text-[11px]">
            <PixarMenuIcon name="demo3d" size={14} className="rounded-full" />
            <span>Klik langsung jari 3D untuk menekuk / membuka</span>
          </span>
        </div>
      )}

      {/* Bottom Hand Role Captions */}
      <div className="pointer-events-none absolute inset-x-0 bottom-3 grid grid-cols-2 px-4">
        <div className="flex justify-center">
          {leftTitle && (
            <span
              className={`rounded-full px-3 py-0.5 text-[11px] font-semibold tracking-wide ring-1 whitespace-nowrap ${
                leftHighlight
                  ? 'bg-amber-400/20 text-amber-200 ring-amber-400/50'
                  : 'bg-slate-900/75 text-slate-300 ring-white/15'
              }`}
            >
              {leftTitle}
            </span>
          )}
        </div>
        <div className="flex justify-center">
          {rightTitle && (
            <span
              className={`rounded-full px-3 py-0.5 text-[11px] font-semibold tracking-wide ring-1 whitespace-nowrap ${
                rightHighlight
                  ? 'bg-amber-400/20 text-amber-200 ring-amber-400/50'
                  : 'bg-slate-900/75 text-slate-300 ring-white/15'
              }`}
            >
              {rightTitle}
            </span>
          )}
        </div>
      </div>

      {/* Corner controls */}
      {webglOk && (
        <div className="absolute right-2.5 top-2.5 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setResetSignal((s) => s + 1)}
            className="rounded-lg bg-slate-900/75 px-2 py-1 text-[10px] font-medium text-slate-300 ring-1 ring-white/15 transition hover:bg-slate-800 hover:text-white"
            title="Kembalikan posisi kamera"
          >
            ↺ Reset Kamera
          </button>
        </div>
      )}
    </div>
  );
}
