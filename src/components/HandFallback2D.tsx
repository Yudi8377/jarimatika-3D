import { useEffect, useRef } from 'react';
import type { FingerArray } from '../lib/jarimatika';

interface FallbackProps {
  left: FingerArray;
  right: FingerArray;
  leftHighlight?: boolean;
  rightHighlight?: boolean;
  interactive?: boolean;
  onToggleLeftFinger?: (index: number) => void;
  onToggleRightFinger?: (index: number) => void;
}

interface FingerHitSegment {
  hand: 'left' | 'right';
  fingerIndex: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

function pointToSegmentDist(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

// Anatomical Canvas 2D fallback renderer with soft skin shading, palmar creases,
// finger webbing, articulated phalanx creases, interactive 3D-like tilt, and clickable fingers.
export function HandFallback2D({
  left,
  right,
  leftHighlight,
  rightHighlight,
  interactive = false,
  onToggleLeftFinger,
  onToggleRightFinger,
}: FallbackProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const leftCurRef = useRef<number[]>(left.map((u) => (u ? 0 : 1)));
  const rightCurRef = useRef<number[]>(right.map((u) => (u ? 0 : 1)));
  const targetRef = useRef({ left, right, leftHighlight, rightHighlight });
  const rotRef = useRef({
    yaw: 0,
    pitch: 0,
    dragging: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
  });
  const hitSegsRef = useRef<FingerHitSegment[]>([]);
  const interactiveRef = useRef({ interactive, onToggleLeftFinger, onToggleRightFinger });

  targetRef.current = { left, right, leftHighlight, rightHighlight };
  interactiveRef.current = { interactive, onToggleLeftFinger, onToggleRightFinger };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    function drawFingerSegment(
      c: CanvasRenderingContext2D,
      bx: number,
      by: number,
      angle: number,
      len: number,
      wBase: number,
      curl: number,
      handSide: 'left' | 'right',
      fingerIndex: number,
      dprVal: number,
    ) {
      c.save();
      c.translate(bx, by);
      c.rotate(angle);

      // Apparent shortening & forward curl perspective
      const projLen = len * (1 - curl * 0.66);
      const wMid = wBase * 0.88;
      const wTip = wBase * 0.72;
      const tipY = -projLen;

      // Record CSS-pixel hit segment in canvas space for interactive clicking
      if (typeof c.getTransform === 'function') {
        const m = c.getTransform();
        const x1 = m.e / dprVal;
        const y1 = m.f / dprVal;
        const p2 = m.transformPoint(new DOMPoint(0, tipY));
        hitSegsRef.current.push({
          hand: handSide,
          fingerIndex,
          x1,
          y1,
          x2: p2.x / dprVal,
          y2: p2.y / dprVal,
        });
      }

      // Cast shadow on palm beneath curled finger
      if (curl > 0.2) {
        c.fillStyle = `rgba(60, 26, 12, ${Math.min(0.32, curl * 0.34)})`;
        c.beginPath();
        c.ellipse(2, tipY + 12, wBase * 0.62, wBase * 0.85, 0, 0, Math.PI * 2);
        c.fill();
      }

      // Organic contoured phalanges (slight joint widening at PIP & DIP)
      const grad = c.createLinearGradient(-wBase * 0.6, 0, wBase * 0.6, tipY);
      grad.addColorStop(0, curl > 0.55 ? '#c88460' : '#eac0a2');
      grad.addColorStop(0.45, curl > 0.55 ? '#de9e7a' : '#f4cfb3');
      grad.addColorStop(0.85, '#eab897');
      grad.addColorStop(1, '#d99874');

      c.fillStyle = grad;
      c.strokeStyle = 'rgba(128, 68, 40, 0.28)';
      c.lineWidth = 1;

      c.beginPath();
      c.moveTo(-wBase * 0.52, 2);
      c.bezierCurveTo(-wBase * 0.54, tipY * 0.35, -wMid * 0.52, tipY * 0.65, -wTip * 0.48, tipY + 4);
      c.arc(0, tipY + 4, wTip * 0.48, Math.PI, 0, false);
      c.bezierCurveTo(wMid * 0.52, tipY * 0.65, wBase * 0.54, tipY * 0.35, wBase * 0.52, 2);
      c.closePath();
      c.fill();
      c.stroke();

      // Side cylinder shading for 3D cylindrical volume
      const cylShade = c.createLinearGradient(-wBase * 0.52, 0, wBase * 0.52, 0);
      cylShade.addColorStop(0, 'rgba(130, 68, 40, 0.18)');
      cylShade.addColorStop(0.35, 'rgba(255, 232, 214, 0.18)');
      cylShade.addColorStop(0.7, 'rgba(255, 224, 200, 0.05)');
      cylShade.addColorStop(1, 'rgba(110, 54, 30, 0.22)');
      c.fillStyle = cylShade;
      c.fill();

      if (curl < 0.6) {
        // Palmar PIP & DIP horizontal joint flexion creases
        c.strokeStyle = 'rgba(132, 70, 44, 0.32)';
        c.lineWidth = 1.1;
        for (const frac of [0.38, 0.68]) {
          const cy = tipY * frac;
          const cw = wBase * (0.38 - frac * 0.08);
          c.beginPath();
          c.moveTo(-cw, cy);
          c.quadraticCurveTo(0, cy + 1.5, cw, cy);
          c.stroke();
        }
        // Subtle rosy fingertip pad highlight
        const padGrad = c.createRadialGradient(0, tipY + 5, 1, 0, tipY + 5, wTip * 0.55);
        padGrad.addColorStop(0, 'rgba(244, 178, 158, 0.45)');
        padGrad.addColorStop(1, 'rgba(244, 178, 158, 0)');
        c.fillStyle = padGrad;
        c.beginPath();
        c.arc(0, tipY + 5, wTip * 0.55, 0, Math.PI * 2);
        c.fill();
      } else {
        // Folded distal pad + dorsal fingernail glimpsed on curled finger
        c.fillStyle = '#cf8c68';
        c.beginPath();
        c.ellipse(0, tipY + 6, wBase * 0.48, wBase * 0.56, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#f2dcd4';
        c.beginPath();
        c.ellipse(0, tipY + 9, wBase * 0.30, wBase * 0.22, 0, 0, Math.PI * 2);
        c.fill();
      }

      c.restore();
    }

    function drawHand(
      cx: number,
      cy: number,
      scale: number,
      mirror: boolean,
      curls: number[],
      highlight: boolean,
      yaw: number,
      pitch: number,
      dprVal: number,
    ) {
      if (!ctx) return;
      ctx.save();
      ctx.translate(cx, cy);
      const xScale = scale * (mirror ? -1 : 1) * (1 - Math.abs(yaw) * 0.14);
      const yScale = scale * (1 - Math.abs(pitch) * 0.08);
      ctx.scale(xScale, yScale);
      ctx.transform(1, pitch * 0.12, yaw * 0.12 * (mirror ? -1 : 1), 1, 0, 0);

      if (highlight) {
        const halo = ctx.createRadialGradient(0, -10, 18, 0, -10, 128);
        halo.addColorStop(0, 'rgba(255, 200, 130, 0.26)');
        halo.addColorStop(1, 'rgba(255, 200, 130, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, -10, 128, 0, Math.PI * 2);
        ctx.fill();
      }

      // Ground drop shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.beginPath();
      ctx.ellipse(0, 118, 56, 13, 0, 0, Math.PI * 2);
      ctx.fill();

      // Forearm & wrist with subtle flexor tendon highlights
      const wristGrad = ctx.createLinearGradient(-34, 48, 34, 114);
      wristGrad.addColorStop(0, '#dca07c');
      wristGrad.addColorStop(0.45, '#ebc1a2');
      wristGrad.addColorStop(1, '#c78864');
      ctx.fillStyle = wristGrad;
      ctx.beginPath();
      ctx.moveTo(-33, 46);
      c_wrist: {
        ctx.quadraticCurveTo(-30, 82, -28, 112);
        ctx.quadraticCurveTo(0, 118, 28, 112);
        ctx.quadraticCurveTo(30, 82, 33, 46);
        break c_wrist;
      }
      ctx.closePath();
      ctx.fill();

      // Wrist creases
      ctx.strokeStyle = 'rgba(130, 70, 44, 0.28)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-28, 56);
      ctx.quadraticCurveTo(0, 61, 28, 56);
      ctx.stroke();

      // Anatomical palm contour with interdigital webbing bridges
      const palmGrad = ctx.createRadialGradient(-8, -6, 10, 0, 4, 84);
      palmGrad.addColorStop(0, '#f5cbb0');
      palmGrad.addColorStop(0.6, '#e7ae8b');
      palmGrad.addColorStop(1, '#c88965');
      ctx.fillStyle = palmGrad;
      ctx.strokeStyle = 'rgba(128, 68, 40, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-36, 52);
      ctx.bezierCurveTo(-55, 34, -59, 4, -47, -26); // thumb web
      ctx.bezierCurveTo(-40, -39, -22, -42, -10, -42); // index-middle arch
      ctx.bezierCurveTo(6, -43, 24, -38, 38, -28); // ring-pinky slope
      ctx.bezierCurveTo(50, -18, 53, 18, 35, 52); // hypothenar curve
      ctx.quadraticCurveTo(0, 62, -36, 52);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Thenar & hypothenar muscle depth + center palm concavity
      const cupGrad = ctx.createRadialGradient(2, 4, 4, 2, 4, 34);
      cupGrad.addColorStop(0, 'rgba(165, 96, 62, 0.20)');
      cupGrad.addColorStop(1, 'rgba(165, 96, 62, 0)');
      ctx.fillStyle = cupGrad;
      ctx.beginPath();
      ctx.ellipse(2, 4, 28, 32, 0, 0, Math.PI * 2);
      ctx.fill();

      const thenar = ctx.createRadialGradient(-24, 18, 4, -24, 18, 30);
      thenar.addColorStop(0, 'rgba(255, 226, 204, 0.45)');
      thenar.addColorStop(1, 'rgba(204, 142, 106, 0)');
      ctx.fillStyle = thenar;
      ctx.beginPath();
      ctx.ellipse(-24, 20, 20, 27, -0.32, 0, Math.PI * 2);
      ctx.fill();

      // Natural palm lines (life, head, heart)
      ctx.strokeStyle = 'rgba(136, 74, 46, 0.30)';
      ctx.lineWidth = 1.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-36, -12);
      ctx.bezierCurveTo(-16, 4, -10, 24, -12, 47);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-35, -14);
      ctx.quadraticCurveTo(-4, -10, 28, 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(41, -14);
      ctx.quadraticCurveTo(10, -14, -16, -26);
      ctx.stroke();

      // Fingers: index, middle, ring, pinky
      const handSide: 'left' | 'right' = mirror ? 'right' : 'left';
      const fingers = [
        { x: -32, y: -33, angle: -0.09, len: 68, w: 14 },
        { x: -11, y: -38, angle: -0.02, len: 76, w: 14.5 },
        { x: 11, y: -35, angle: 0.05, len: 69, w: 13.8 },
        { x: 32, y: -25, angle: 0.13, len: 55, w: 12 },
      ];
      fingers.forEach((f, idx) => {
        drawFingerSegment(
          ctx,
          f.x,
          f.y,
          f.angle,
          f.len,
          f.w,
          curls[idx + 1],
          handSide,
          idx + 1,
          dprVal,
        );
      });

      // Articulated Thumb (opposes across palm when curled)
      {
        const tCurl = curls[0];
        const angle = -0.72 + tCurl * 1.18;
        drawFingerSegment(ctx, -43, 18, angle, 56, 16.5, tCurl * 0.38, handSide, 0, dprVal);
      }

      ctx.restore();
    }

    function render(now: number) {
      if (!canvas || !ctx) return;
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(300, Math.round(rect.width));
      const h = Math.max(260, Math.round(rect.height));
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      hitSegsRef.current = [];

      const bg = ctx.createRadialGradient(w * 0.5, h * 0.35, 30, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
      bg.addColorStop(0, '#16233d');
      bg.addColorStop(1, '#0b1220');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const { left: lTarget, right: rTarget, leftHighlight: lh, rightHighlight: rh } = targetRef.current;
      for (let i = 0; i < 5; i++) {
        leftCurRef.current[i] += ((lTarget[i] ? 0 : 1) - leftCurRef.current[i]) * Math.min(1, dt * 9);
        rightCurRef.current[i] += ((rTarget[i] ? 0 : 1) - rightCurRef.current[i]) * Math.min(1, dt * 9);
      }

      const handScale = Math.min(w / 460, h / 290) * 1.15;
      const floatY = Math.sin(now * 0.0018) * 3;
      const { yaw, pitch } = rotRef.current;

      drawHand(w * 0.31, h * 0.54 + floatY, handScale, false, leftCurRef.current, Boolean(lh), yaw, pitch, dpr);
      drawHand(w * 0.69, h * 0.54 - floatY, handScale, true, rightCurRef.current, Boolean(rh), yaw, pitch, dpr);

      rafId = requestAnimationFrame(render);
    }

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  function findHitFinger(clientX: number, clientY: number): { hand: 'left' | 'right'; idx: number } | null {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    let best: { hand: 'left' | 'right'; idx: number; dist: number } | null = null;
    for (const seg of hitSegsRef.current) {
      const dist = pointToSegmentDist(px, py, seg.x1, seg.y1, seg.x2, seg.y2);
      if (dist <= 22 && (!best || dist < best.dist)) {
        best = { hand: seg.hand, idx: seg.fingerIndex, dist };
      }
    }
    return best ? { hand: best.hand, idx: best.idx } : null;
  }

  return (
    <canvas
      ref={canvasRef}
      style={{ width: '100%', height: '100%', display: 'block' }}
      className={`h-full w-full ${interactive ? 'cursor-pointer' : 'cursor-grab'} active:cursor-grabbing`}
      onPointerDown={(e) => {
        rotRef.current.dragging = true;
        rotRef.current.startX = e.clientX;
        rotRef.current.startY = e.clientY;
        rotRef.current.lastX = e.clientX;
        rotRef.current.lastY = e.clientY;
      }}
      onPointerMove={(e) => {
        if (rotRef.current.dragging) {
          const dx = (e.clientX - rotRef.current.lastX) * 0.008;
          const dy = (e.clientY - rotRef.current.lastY) * 0.008;
          rotRef.current.yaw = Math.max(-0.9, Math.min(0.9, rotRef.current.yaw + dx));
          rotRef.current.pitch = Math.max(-0.6, Math.min(0.6, rotRef.current.pitch + dy));
          rotRef.current.lastX = e.clientX;
          rotRef.current.lastY = e.clientY;
          return;
        }
        if (interactiveRef.current.interactive && canvasRef.current) {
          const hit = findHitFinger(e.clientX, e.clientY);
          canvasRef.current.style.cursor = hit ? 'pointer' : 'grab';
        }
      }}
      onPointerUp={(e) => {
        const moved = Math.hypot(
          e.clientX - rotRef.current.startX,
          e.clientY - rotRef.current.startY,
        );
        rotRef.current.dragging = false;
        if (interactiveRef.current.interactive && moved < 8) {
          const hit = findHitFinger(e.clientX, e.clientY);
          if (hit) {
            if (hit.hand === 'left') interactiveRef.current.onToggleLeftFinger?.(hit.idx);
            else interactiveRef.current.onToggleRightFinger?.(hit.idx);
          }
        }
      }}
      onPointerLeave={() => {
        rotRef.current.dragging = false;
      }}
    />
  );
}
