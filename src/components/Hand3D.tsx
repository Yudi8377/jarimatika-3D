import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { FingerArray } from '../lib/jarimatika';
import { getHandSkinTextures, type HandTextureSet } from '../lib/handSkinTextures';

// ---------------------------------------------------------------------------
// Bone hierarchy & cached template loader for sculpted WebXR human hands
// ---------------------------------------------------------------------------

const FINGER_CHAINS: string[][] = [
  ['wrist', 'thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'],
  [
    'wrist',
    'index-finger-metacarpal',
    'index-finger-phalanx-proximal',
    'index-finger-phalanx-intermediate',
    'index-finger-phalanx-distal',
    'index-finger-tip',
  ],
  [
    'wrist',
    'middle-finger-metacarpal',
    'middle-finger-phalanx-proximal',
    'middle-finger-phalanx-intermediate',
    'middle-finger-phalanx-distal',
    'middle-finger-tip',
  ],
  [
    'wrist',
    'ring-finger-metacarpal',
    'ring-finger-phalanx-proximal',
    'ring-finger-phalanx-intermediate',
    'ring-finger-phalanx-distal',
    'ring-finger-tip',
  ],
  [
    'wrist',
    'pinky-finger-metacarpal',
    'pinky-finger-phalanx-proximal',
    'pinky-finger-phalanx-intermediate',
    'pinky-finger-phalanx-distal',
    'pinky-finger-tip',
  ],
];

const FINGER_NAMES = ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'] as const;

interface LoadedHandTemplate {
  scene: THREE.Object3D;
  restQuats: Map<string, THREE.Quaternion>;
  textures: HandTextureSet | null;
}

const TEMPLATE_PROMISES = new Map<'left' | 'right', Promise<LoadedHandTemplate>>();
const TEMPLATE_RESOLVED = new Map<'left' | 'right', LoadedHandTemplate>();

function reparentHandSkeleton(root: THREE.Object3D) {
  for (const chain of FINGER_CHAINS) {
    for (let i = 0; i < chain.length - 1; i++) {
      const parent = root.getObjectByName(chain[i]);
      const child = root.getObjectByName(chain[i + 1]);
      if (parent && child && child.parent !== parent) {
        parent.attach(child);
      }
    }
  }
  root.updateMatrixWorld(true);
}

function loadHandTemplate(side: 'left' | 'right'): Promise<LoadedHandTemplate> {
  const existing = TEMPLATE_PROMISES.get(side);
  if (existing) return existing;

  const loader = new GLTFLoader();
  const base = import.meta.env.BASE_URL || '/';
  const url = `${base.endsWith('/') ? base : `${base}/`}models/hand-${side}.glb`;
  const promise = new Promise<LoadedHandTemplate>((resolve, reject) => {
    loader.load(
      url,
      (gltf) => {
        const root = gltf.scene;
        reparentHandSkeleton(root);

        const mesh = root.getObjectByProperty('type', 'SkinnedMesh') as THREE.SkinnedMesh | undefined;
        const restQuats = new Map<string, THREE.Quaternion>();
        let textures: HandTextureSet | null = null;

        if (mesh) {
          mesh.frustumCulled = false;
          mesh.skeleton.bones.forEach((b) => {
            restQuats.set(b.name, b.quaternion.clone());
          });
          textures = getHandSkinTextures(mesh, side);
        }

        const tpl: LoadedHandTemplate = { scene: root, restQuats, textures };
        TEMPLATE_RESOLVED.set(side, tpl);
        resolve(tpl);
      },
      undefined,
      (err) => reject(err),
    );
  });

  TEMPLATE_PROMISES.set(side, promise);
  return promise;
}

// Preload both 92 KB local GLB hand models immediately
if (typeof window !== 'undefined') {
  void loadHandTemplate('left').catch(() => {});
  void loadHandTemplate('right').catch(() => {});
}

// ---------------------------------------------------------------------------
// Pre-allocated math helpers for zero-GC useFrame bone animation
// ---------------------------------------------------------------------------

const AXIS_X = new THREE.Vector3(1, 0, 0);
const TMP_QUAT = new THREE.Quaternion();
const TMP_EULER = new THREE.Euler();

function getBaseQuaternion(mirror: boolean): THREE.Quaternion {
  // Orient raw WebXR hand (fingers -Y, wrist +Y, left palm +X / right palm -X)
  // -> palm facing camera (+Z), fingers pointing up (+Y), thumbs outward.
  const basis = mirror
    ? new THREE.Matrix4().makeBasis(
        new THREE.Vector3(0, 0, -1),
        new THREE.Vector3(0, -1, 0),
        new THREE.Vector3(-1, 0, 0),
      )
    : new THREE.Matrix4().makeBasis(
        new THREE.Vector3(0, 0, 1),
        new THREE.Vector3(0, -1, 0),
        new THREE.Vector3(1, 0, 0),
      );
  const qBase = new THREE.Quaternion().setFromRotationMatrix(basis);
  // Subtle natural 3/4 turn inward & gentle backward tilt so palm/thumb depth shines
  const tilt = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(-0.07, mirror ? -0.14 : 0.14, 0, 'YXZ'),
  );
  return tilt.multiply(qBase);
}

// ---------------------------------------------------------------------------
// Hand3D Component
// ---------------------------------------------------------------------------

interface HandProps {
  fingers: FingerArray;
  mirror?: boolean;
  color?: string;
  highlight?: boolean;
}

export function Hand3D({ fingers, mirror = false, highlight }: HandProps) {
  const side: 'left' | 'right' = mirror ? 'right' : 'left';
  const [template, setTemplate] = useState<LoadedHandTemplate | null>(
    () => TEMPLATE_RESOLVED.get(side) ?? null,
  );
  const floatRef = useRef<THREE.Group>(null!);
  const curlsRef = useRef<number[]>(fingers.map((up) => (up ? 0 : 1)));
  const materialRef = useRef<THREE.MeshPhysicalMaterial | null>(null);

  useEffect(() => {
    let active = true;
    if (!template) {
      loadHandTemplate(side)
        .then((tpl) => {
          if (active) setTemplate(tpl);
        })
        .catch((err) => {
          console.error(`Gagal memuat model tangan ${side}:`, err);
        });
    }
    return () => {
      active = false;
    };
  }, [side, template]);

  const cloned = useMemo(() => {
    if (!template) return null;
    const obj = SkeletonUtils.clone(template.scene);
    const mesh = obj.getObjectByProperty('type', 'SkinnedMesh') as THREE.SkinnedMesh | undefined;
    if (mesh) {
      mesh.frustumCulled = false;
      const mat = new THREE.MeshPhysicalMaterial({
        color: '#ffffff',
        map: template.textures?.map ?? null,
        roughnessMap: template.textures?.roughnessMap ?? null,
        bumpMap: template.textures?.bumpMap ?? null,
        bumpScale: 0.0012,
        roughness: 0.96,
        metalness: 0.0,
        sheen: 0.45,
        sheenRoughness: 0.65,
        sheenColor: new THREE.Color('#ffd3bc'),
        clearcoat: 0.1,
        clearcoatRoughness: 0.42,
        envMapIntensity: 0.85,
        emissive: new THREE.Color('#ffaa7a'),
        emissiveIntensity: highlight ? 0.1 : 0.0,
      });
      mesh.material = mat;
      materialRef.current = mat;
    }

    const boneMap = new Map<string, THREE.Object3D>();
    obj.traverse((child) => {
      if (child.name) boneMap.set(child.name, child);
    });

    return { obj, boneMap, restQuats: template.restQuats };
  }, [template]); // eslint-disable-line react-hooks/exhaustive-deps

  // Update highlight without rebuilding skeleton clone
  useEffect(() => {
    if (materialRef.current) {
      materialRef.current.emissiveIntensity = highlight ? 0.11 : 0.0;
    }
  }, [highlight]);

  const baseQuat = useMemo(() => getBaseQuaternion(mirror), [mirror]);

  useFrame((state, dt) => {
    if (!cloned || !floatRef.current) return;

    const t = state.clock.elapsedTime;
    const phase = mirror ? 1.4 : 0;
    floatRef.current.position.y = -0.48 + Math.sin(t * 1.4 + phase) * 0.032;
    floatRef.current.rotation.z = Math.sin(t * 0.85 + phase) * 0.015;

    const { boneMap, restQuats } = cloned;
    const s = mirror ? -1 : 1;

    // Smoothly interpolate each finger curl [0 = open, 1 = curled]
    for (let i = 0; i < 5; i++) {
      const target = fingers[i] ? 0 : 1;
      curlsRef.current[i] = THREE.MathUtils.lerp(
        curlsRef.current[i],
        target,
        Math.min(1, dt * 9.0),
      );
    }

    // Thumb (i = 0)
    {
      const c = curlsRef.current[0];
      const tMeta = boneMap.get('thumb-metacarpal');
      const tProx = boneMap.get('thumb-phalanx-proximal');
      const tDist = boneMap.get('thumb-phalanx-distal');
      if (tMeta) {
        const rq = restQuats.get('thumb-metacarpal');
        if (rq) {
          TMP_EULER.set(-0.32 * c, -0.22 * s * c, 0);
          TMP_QUAT.setFromEuler(TMP_EULER);
          tMeta.quaternion.copy(rq).multiply(TMP_QUAT);
        }
      }
      if (tProx) {
        const rq = restQuats.get('thumb-phalanx-proximal');
        if (rq) {
          TMP_EULER.set(-0.88 * c, -0.18 * s * c, 0);
          TMP_QUAT.setFromEuler(TMP_EULER);
          tProx.quaternion.copy(rq).multiply(TMP_QUAT);
        }
      }
      if (tDist) {
        const rq = restQuats.get('thumb-phalanx-distal');
        if (rq) {
          TMP_QUAT.setFromAxisAngle(AXIS_X, -0.78 * c);
          tDist.quaternion.copy(rq).multiply(TMP_QUAT);
        }
      }
    }

    // Index, Middle, Ring, Pinky (i = 1..4)
    FINGER_NAMES.forEach((fname, idx) => {
      const c = curlsRef.current[idx + 1];
      const proxName = `${fname}-phalanx-proximal`;
      const interName = `${fname}-phalanx-intermediate`;
      const distName = `${fname}-phalanx-distal`;

      const prox = boneMap.get(proxName);
      const inter = boneMap.get(interName);
      const dist = boneMap.get(distName);

      if (prox) {
        const rq = restQuats.get(proxName);
        if (rq) {
          TMP_QUAT.setFromAxisAngle(AXIS_X, -1.18 * c);
          prox.quaternion.copy(rq).multiply(TMP_QUAT);
        }
      }
      if (inter) {
        const rq = restQuats.get(interName);
        if (rq) {
          TMP_QUAT.setFromAxisAngle(AXIS_X, -1.36 * c);
          inter.quaternion.copy(rq).multiply(TMP_QUAT);
        }
      }
      if (dist) {
        const rq = restQuats.get(distName);
        if (rq) {
          TMP_QUAT.setFromAxisAngle(AXIS_X, -0.88 * c);
          dist.quaternion.copy(rq).multiply(TMP_QUAT);
        }
      }
    });
  });

  if (!cloned) return null;

  return (
    <group ref={floatRef} position={[0, -0.48, 0.22]}>
      <primitive object={cloned.obj} quaternion={baseQuat} scale={15.5} />
    </group>
  );
}
