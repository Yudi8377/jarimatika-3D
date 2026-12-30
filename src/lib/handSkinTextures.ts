import * as THREE from 'three';

export interface HandTextureSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

const TEX_CACHE = new Map<'left' | 'right', HandTextureSet>();

const FINGER_GROUPS = [
  { name: 'thumb', distal: 'thumb-phalanx-distal', tip: 'thumb-tip', nailWidth: 0.0068 },
  {
    name: 'index',
    distal: 'index-finger-phalanx-distal',
    tip: 'index-finger-tip',
    nailWidth: 0.0056,
  },
  {
    name: 'middle',
    distal: 'middle-finger-phalanx-distal',
    tip: 'middle-finger-tip',
    nailWidth: 0.0058,
  },
  {
    name: 'ring',
    distal: 'ring-finger-phalanx-distal',
    tip: 'ring-finger-tip',
    nailWidth: 0.0055,
  },
  {
    name: 'pinky',
    distal: 'pinky-finger-phalanx-distal',
    tip: 'pinky-finger-tip',
    nailWidth: 0.0046,
  },
] as const;

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

// Fast deterministic 3D hash for seamless skin micro-pores across UV borders
function hash3(x: number, y: number, z: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

// Distance from point (py, pz) to quadratic Bezier curve in palm space
function distToQuadCurve(
  py: number,
  pz: number,
  y0: number,
  z0: number,
  cy: number,
  cz: number,
  y1: number,
  z1: number,
): number {
  let minD2 = 1e9;
  for (let s = 0; s <= 12; s++) {
    const t = s / 12;
    const mt = 1 - t;
    const by = mt * mt * y0 + 2 * mt * t * cy + t * t * y1;
    const bz = mt * mt * z0 + 2 * mt * t * cz + t * t * z1;
    const dy = py - by;
    const dz = pz - bz;
    const d2 = dy * dy + dz * dz;
    if (d2 < minD2) minD2 = d2;
  }
  return Math.sqrt(minD2);
}

/**
 * Generates realistic UV-baked 512x512 albedo, roughness, and bump CanvasTextures
 * directly from the 3D vertex/bone/normal layout of the sculpted GLB hand mesh.
 */
export function getHandSkinTextures(
  mesh: THREE.SkinnedMesh,
  side: 'left' | 'right',
): HandTextureSet | null {
  if (typeof document === 'undefined') return null;
  const cached = TEX_CACHE.get(side);
  if (cached) return cached;

  const geo = mesh.geometry;
  const posAttr = geo.getAttribute('position');
  const normAttr = geo.getAttribute('normal');
  const uvAttr = geo.getAttribute('uv');
  const skinIdx = geo.getAttribute('skinIndex');
  const skinWt = geo.getAttribute('skinWeight');
  const indexAttr = geo.getIndex();
  if (!posAttr || !normAttr || !uvAttr || !skinIdx || !skinWt || !indexAttr) return null;

  const bones = mesh.skeleton.bones;
  const palmSign = side === 'left' ? 1 : -1;

  // Locate distal & tip bone world-rest positions + dorsal axes for fingernails
  const boneWorldPos = new Map<string, THREE.Vector3>();
  const boneDorsal = new Map<string, THREE.Vector3>();
  const boneMap = new Map<string, THREE.Bone>();
  bones.forEach((b) => {
    boneMap.set(b.name, b);
    const wp = new THREE.Vector3();
    const q = new THREE.Quaternion();
    b.getWorldPosition(wp);
    b.getWorldQuaternion(q);
    boneWorldPos.set(b.name, wp);
    boneDorsal.set(b.name, new THREE.Vector3(0, 1, 0).applyQuaternion(q).normalize());
  });

  // Joint positions for natural flexion crease bands
  const jointCenters: THREE.Vector3[] = [];
  for (const b of bones) {
    if (
      b.name.includes('phalanx-proximal') ||
      b.name.includes('phalanx-intermediate') ||
      b.name.includes('phalanx-distal')
    ) {
      const wp = boneWorldPos.get(b.name);
      if (wp) jointCenters.push(wp);
    }
  }

  const size = 512;
  const albedoData = new Uint8ClampedArray(size * size * 4);
  const roughData = new Uint8ClampedArray(size * size * 4);
  const bumpData = new Uint8ClampedArray(size * size * 4);
  const covered = new Uint8Array(size * size);

  // Pre-fill base warm skin color in case any outer pixel stays uncovered
  for (let p = 0; p < size * size; p++) {
    const o = p * 4;
    albedoData[o] = 226;
    albedoData[o + 1] = 175;
    albedoData[o + 2] = 144;
    albedoData[o + 3] = 255;
    roughData[o] = roughData[o + 1] = roughData[o + 2] = 142;
    roughData[o + 3] = 255;
    bumpData[o] = bumpData[o + 1] = bumpData[o + 2] = 128;
    bumpData[o + 3] = 255;
  }

  // Precompute per-vertex fingernail & skin warmth metadata
  const vCount = posAttr.count;
  const vPos = new Array<number>(vCount * 3);
  const vNorm = new Array<number>(vCount * 3);
  const vJointNear = new Float32Array(vCount);
  const vKnuckleBlush = new Float32Array(vCount);
  const vFingerIdx = new Int8Array(vCount).fill(-1);

  for (let i = 0; i < vCount; i++) {
    const px = posAttr.getX(i);
    const py = posAttr.getY(i);
    const pz = posAttr.getZ(i);
    const nx = normAttr.getX(i);
    const ny = normAttr.getY(i);
    const nz = normAttr.getZ(i);
    vPos[i * 3] = px;
    vPos[i * 3 + 1] = py;
    vPos[i * 3 + 2] = pz;
    vNorm[i * 3] = nx;
    vNorm[i * 3 + 1] = ny;
    vNorm[i * 3 + 2] = nz;

    // Dominant bone
    let bestW = -1;
    let bestName = '';
    for (let k = 0; k < 4; k++) {
      const w = skinWt.getComponent(i, k);
      if (w > bestW) {
        bestW = w;
        const bi = skinIdx.getComponent(i, k);
        bestName = bones[bi]?.name ?? '';
      }
    }

    FINGER_GROUPS.forEach((fg, idx) => {
      if (bestName === fg.distal || bestName === fg.tip) {
        vFingerIdx[i] = idx;
      }
    });

    // Proximity to finger joints for natural knuckle tint & flexion creases
    let minJD = 1;
    for (const jc of jointCenters) {
      const d = Math.hypot(px - jc.x, py - jc.y, pz - jc.z);
      if (d < minJD) minJD = d;
    }
    vJointNear[i] = 1 - smoothstep(0.002, 0.011, minJD);
    vKnuckleBlush[i] = 1 - smoothstep(0.004, 0.018, minJD);
  }

  // Precompute distal nail frames
  const nailFrames = FINGER_GROUPS.map((fg) => {
    const dp = boneWorldPos.get(fg.distal) ?? new THREE.Vector3();
    const tp = boneWorldPos.get(fg.tip) ?? new THREE.Vector3();
    const dir = new THREE.Vector3().subVectors(tp, dp);
    const len = Math.max(0.005, dir.length());
    dir.normalize();
    const dorsal = boneDorsal.get(fg.distal) ?? new THREE.Vector3(-palmSign, 0, 0);
    // Re-orthogonalize dorsal relative to finger axis
    const lat = new THREE.Vector3().crossVectors(dir, dorsal).normalize();
    const orthoDorsal = new THREE.Vector3().crossVectors(lat, dir).normalize();
    return { dp, dir, len, dorsal: orthoDorsal, lat, nailWidth: fg.nailWidth };
  });

  const indices = indexAttr.array;

  // Rasterize all 2,314 triangles in UV space
  for (let t = 0; t < indices.length; t += 3) {
    const i0 = indices[t];
    const i1 = indices[t + 1];
    const i2 = indices[t + 2];

    const u0 = uvAttr.getX(i0) * size;
    const v0 = (1 - uvAttr.getY(i0)) * size;
    const u1 = uvAttr.getX(i1) * size;
    const v1 = (1 - uvAttr.getY(i1)) * size;
    const u2 = uvAttr.getX(i2) * size;
    const v2 = (1 - uvAttr.getY(i2)) * size;

    const area = (u1 - u0) * (v2 - v0) - (u2 - u0) * (v1 - v0);
    if (Math.abs(area) < 1e-4) continue;

    const minX = Math.max(0, Math.floor(Math.min(u0, u1, u2)) - 1);
    const maxX = Math.min(size - 1, Math.ceil(Math.max(u0, u1, u2)) + 1);
    const minY = Math.max(0, Math.floor(Math.min(v0, v1, v2)) - 1);
    const maxY = Math.min(size - 1, Math.ceil(Math.max(v0, v1, v2)) + 1);

    // Check if triangle lies on any distal finger segment
    const fi = vFingerIdx[i0] >= 0 ? vFingerIdx[i0] : vFingerIdx[i1] >= 0 ? vFingerIdx[i1] : vFingerIdx[i2];

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const px = x + 0.5;
        const py = y + 0.5;
        const w0 = ((u1 - px) * (v2 - py) - (u2 - px) * (v1 - py)) / area;
        const w1 = ((u2 - px) * (v0 - py) - (u0 - px) * (v2 - py)) / area;
        const w2 = 1 - w0 - w1;
        if (w0 < -0.02 || w1 < -0.02 || w2 < -0.02) continue;

        const cw0 = clamp01(w0);
        const cw1 = clamp01(w1);
        const cw2 = clamp01(w2);
        const sum = cw0 + cw1 + cw2 || 1;
        const b0 = cw0 / sum;
        const b1 = cw1 / sum;
        const b2 = cw2 / sum;

        // Interpolated 3D position & normal
        const wx = vPos[i0 * 3] * b0 + vPos[i1 * 3] * b1 + vPos[i2 * 3] * b2;
        const wy = vPos[i0 * 3 + 1] * b0 + vPos[i1 * 3 + 1] * b1 + vPos[i2 * 3 + 1] * b2;
        const wz = vPos[i0 * 3 + 2] * b0 + vPos[i1 * 3 + 2] * b1 + vPos[i2 * 3 + 2] * b2;

        const nx = vNorm[i0 * 3] * b0 + vNorm[i1 * 3] * b1 + vNorm[i2 * 3] * b2;
        const ny = vNorm[i0 * 3 + 1] * b0 + vNorm[i1 * 3 + 1] * b1 + vNorm[i2 * 3 + 1] * b2;
        const nz = vNorm[i0 * 3 + 2] * b0 + vNorm[i1 * 3 + 2] * b1 + vNorm[i2 * 3 + 2] * b2;
        const nLen = Math.hypot(nx, ny, nz) || 1;
        const unx = nx / nLen;
        const uny = ny / nLen;
        const unz = nz / nLen;

        // Palmar (+1) vs Dorsal (-1) blend
        const palmBlend = smoothstep(-0.35, 0.45, unx * palmSign);
        const dorsalBlend = 1 - palmBlend;

        // Wrist subtle tan shading near forearm cuff (wy > 0.035)
        const wristShade = 1 - smoothstep(0.032, 0.075, wy) * 0.09;

        // Base natural skin tones: dorsal warm golden-tan -> palmar lighter rosy-peach
        let r = (216 * dorsalBlend + 240 * palmBlend) * wristShade;
        let g = (162 * dorsalBlend + 196 * palmBlend) * wristShade;
        let b = (130 * dorsalBlend + 170 * palmBlend) * wristShade;

        // Subsurface rosy warmth on palm hypothenar/thenar/knuckles
        const knuckleW = vKnuckleBlush[i0] * b0 + vKnuckleBlush[i1] * b1 + vKnuckleBlush[i2] * b2;
        r += knuckleW * (dorsalBlend * 10 + palmBlend * 6);
        g -= knuckleW * 3;
        b -= knuckleW * 4;

        // Micro skin pore & epidermis grain (seamless 3D hash)
        const pore = hash3(Math.round(wx * 900), Math.round(wy * 900), Math.round(wz * 900));
        const macro =
          Math.sin(wx * 180 + wy * 140) * Math.cos(wz * 170) * 0.5 + 0.5;
        r += (pore - 0.5) * 7 + (macro - 0.5) * 5;
        g += (pore - 0.5) * 6 + (macro - 0.5) * 4;
        b += (pore - 0.5) * 5 + (macro - 0.5) * 3;

        let rough = 152 - palmBlend * 16 + (pore - 0.5) * 14;
        let bump = 128 + (pore - 0.5) * 18;

        // Joint flexion creases (palmar & dorsal micro-lines)
        const jNear = vJointNear[i0] * b0 + vJointNear[i1] * b1 + vJointNear[i2] * b2;
        if (jNear > 0.35 && wy < 0.015) {
          const ripple = Math.sin(wy * 1650 + wz * 260) * 0.5 + 0.5;
          const crease = smoothstep(0.35, 0.9, jNear) * smoothstep(0.68, 0.96, ripple);
          r -= crease * 20;
          g -= crease * 19;
          b -= crease * 15;
          bump -= crease * 26;
        }

        // Authentic Palmar Flexion Lines (Life line, Head line, Heart line, Wrist crease)
        if (palmBlend > 0.55 && wy > -0.032 && wy < 0.055) {
          const dLife = distToQuadCurve(wy, wz, -0.012, -0.022, 0.008, -0.010, 0.036, -0.004);
          const dHead = distToQuadCurve(wy, wz, -0.006, -0.018, 0.002, 0.004, 0.012, 0.026);
          const dHeart = distToQuadCurve(wy, wz, -0.018, 0.034, -0.014, 0.014, -0.004, -0.006);
          const dWrist = Math.abs(wy - 0.043) + Math.abs(wz - 0.005) * 0.08;

          const lineDist = Math.min(dLife, dHead, dHeart, dWrist * 1.15);
          const lineStrength = (1 - smoothstep(0.0005, 0.0024, lineDist)) * palmBlend;
          if (lineStrength > 0.01) {
            r -= lineStrength * 26;
            g -= lineStrength * 24;
            b -= lineStrength * 20;
            bump -= lineStrength * 34;
            rough += lineStrength * 14;
          }
        }

        // Photorealistic Dorsal Fingernails + Rosy Fingertip Pads
        if (fi >= 0) {
          const nf = nailFrames[fi];
          const rx = wx - nf.dp.x;
          const ry = wy - nf.dp.y;
          const rz = wz - nf.dp.z;
          const along = (rx * nf.dir.x + ry * nf.dir.y + rz * nf.dir.z) / nf.len;
          const lat = Math.abs(rx * nf.lat.x + ry * nf.lat.y + rz * nf.lat.z);
          const dorsalAlign = unx * nf.dorsal.x + uny * nf.dorsal.y + unz * nf.dorsal.z;

          // Rosy fingertip pad blush on palmar distal side
          if (palmBlend > 0.35 && along > 0.25 && along < 1.1) {
            const padBlush = smoothstep(0.25, 0.85, along) * palmBlend;
            r += padBlush * 8;
            g -= padBlush * 4;
            b -= padBlush * 2;
          }

          // Rounded oval fingernail plate on dorsal side
          if (dorsalAlign > 0.42 && along > 0.14 && along < 0.96) {
            const uAlong = (along - 0.54) / 0.38; // [-1 .. +1] from cuticle to tip
            const uLat = lat / nf.nailWidth;
            // Squircle-oval nail silhouette
            const ovalR = Math.pow(Math.abs(uAlong), 2.3) + Math.pow(uLat, 2.2);
            if (ovalR < 1.28) {
              const nailMask = 1 - smoothstep(0.84, 1.04, ovalR);
              const cuticleRing = smoothstep(0.82, 1.02, ovalR) * (1 - smoothstep(1.02, 1.26, ovalR));

              // Nail plate colors: subtle lunula crescent near base, rosy nail bed, creamy free edge
              const lunula = 1 - smoothstep(0.15, 0.55, Math.hypot(uAlong + 0.65, uLat * 0.75));
              const freeEdge = smoothstep(0.55, 0.86, uAlong);

              let nr = 236 + lunula * 14 + freeEdge * 14;
              let ng = 176 + lunula * 42 + freeEdge * 54;
              let nb = 166 + lunula * 46 + freeEdge * 52;

              // Cuticle subtle crease shadow
              r -= cuticleRing * 20;
              g -= cuticleRing * 18;
              b -= cuticleRing * 15;
              bump -= cuticleRing * 24;

              // Blend glossy nail plate
              r = r * (1 - nailMask) + nr * nailMask;
              g = g * (1 - nailMask) + ng * nailMask;
              b = b * (1 - nailMask) + nb * nailMask;
              rough = rough * (1 - nailMask) + 36 * nailMask; // low roughness -> crisp glossy shine!
              bump = bump * (1 - nailMask) + (146 + freeEdge * 8) * nailMask;
            }
          }
        }

        const idx = (y * size + x) * 4;
        albedoData[idx] = Math.max(0, Math.min(255, r));
        albedoData[idx + 1] = Math.max(0, Math.min(255, g));
        albedoData[idx + 2] = Math.max(0, Math.min(255, b));
        albedoData[idx + 3] = 255;

        const rVal = Math.max(20, Math.min(240, rough));
        roughData[idx] = roughData[idx + 1] = roughData[idx + 2] = rVal;
        roughData[idx + 3] = 255;

        const bVal = Math.max(0, Math.min(255, bump));
        bumpData[idx] = bumpData[idx + 1] = bumpData[idx + 2] = bVal;
        bumpData[idx + 3] = 255;

        covered[y * size + x] = 1;
      }
    }
  }

  // 2-pass UV bleed dilation so mipmaps never pull background color at UV seams
  for (let pass = 0; pass < 2; pass++) {
    const nextCov = new Uint8Array(covered);
    for (let y = 1; y < size - 1; y++) {
      for (let x = 1; x < size - 1; x++) {
        const p = y * size + x;
        if (covered[p]) continue;
        const neighbors = [p - 1, p + 1, p - size, p + size];
        for (const np of neighbors) {
          if (covered[np]) {
            const o = p * 4;
            const no = np * 4;
            albedoData[o] = albedoData[no];
            albedoData[o + 1] = albedoData[no + 1];
            albedoData[o + 2] = albedoData[no + 2];
            roughData[o] = roughData[o + 1] = roughData[o + 2] = roughData[no];
            bumpData[o] = bumpData[o + 1] = bumpData[o + 2] = bumpData[no];
            nextCov[p] = 1;
            break;
          }
        }
      }
    }
    covered.set(nextCov);
  }

  function makeCanvasTex(data: Uint8ClampedArray, srgb: boolean): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    const img = ctx.createImageData(size, size);
    img.data.set(data);
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    // We rasterized at canvas y = (1 - uv.y) * size, so Three.js flipY=true aligns v=1 to row 0
    tex.flipY = true;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  }

  const set: HandTextureSet = {
    map: makeCanvasTex(albedoData, true),
    roughnessMap: makeCanvasTex(roughData, false),
    bumpMap: makeCanvasTex(bumpData, false),
  };
  TEX_CACHE.set(side, set);
  return set;
}
