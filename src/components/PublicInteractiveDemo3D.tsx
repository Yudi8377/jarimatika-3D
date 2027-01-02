import { useMemo, useState } from 'react';
import { Scene3D } from './Scene3D';
import { PixarMenuIcon } from './PixarMenuIcon';
import {
  digitToFingers,
  fingersToDigit,
  fingersToMultiplyValue,
  multiplyToFingers,
  type FingerArray,
} from '../lib/jarimatika';
import { voiceDirector } from '../lib/agents/voiceDirector';

const FIST: FingerArray = [false, false, false, false, false];
const OPEN_FIVE: FingerArray = [true, true, true, true, true];
const FINGER_NAMES = ['Jempol', 'Telunjuk', 'Tengah', 'Manis', 'Kelingking'] as const;

type DemoMode = 'mult6_10' | 'counting_0_99';

export function PublicInteractiveDemo3D() {
  const [mode, setMode] = useState<DemoMode>('mult6_10');
  // Initial canonical pose: 7 × 8 = 56
  const [left, setLeft] = useState<FingerArray>(() => multiplyToFingers(7));
  const [right, setRight] = useState<FingerArray>(() => multiplyToFingers(8));

  function switchMode(next: DemoMode) {
    setMode(next);
    if (next === 'mult6_10') {
      setLeft(multiplyToFingers(7));
      setRight(multiplyToFingers(8));
    } else {
      setLeft(digitToFingers(2));
      setRight(digitToFingers(7));
    }
  }

  function toggleLeftFinger(idx: number) {
    setLeft((prev) => {
      const next: FingerArray = [...prev] as FingerArray;
      next[idx] = !next[idx];
      return next;
    });
  }

  function toggleRightFinger(idx: number) {
    setRight((prev) => {
      const next: FingerArray = [...prev] as FingerArray;
      next[idx] = !next[idx];
      return next;
    });
  }

  const stats = useMemo(() => {
    if (mode === 'mult6_10') {
      const a = fingersToMultiplyValue(left);
      const b = fingersToMultiplyValue(right);
      const foldedLeft = 5 - left.filter(Boolean).length;
      const foldedRight = 5 - right.filter(Boolean).length;
      const standingLeft = 5 - foldedLeft;
      const standingRight = 5 - foldedRight;
      const puluhan = (foldedLeft + foldedRight) * 10;
      const satuan = standingLeft * standingRight;
      const total = puluhan + satuan;
      return {
        headline: `${a} × ${b} = ${total}`,
        leftLabel: a,
        rightLabel: b,
        leftTitle: `Kiri ${a} (${foldedLeft} lipat)`,
        rightTitle: `Kanan ${b} (${foldedRight} lipat)`,
        explanation: `Lipat (${foldedLeft}+${foldedRight})×10 = ${puluhan}  +  Berdiri (${standingLeft}×${standingRight}) = ${satuan}  →  Total ${total}`,
        speechText: `Saat ini tangan kiri membentuk angka ${a} dan tangan kanan membentuk angka ${b}. Jari yang dilipat ada ${foldedLeft} ditambah ${foldedRight} menjadi puluhan ${puluhan}. Jari yang berdiri ${standingLeft} dikali ${standingRight} sama dengan ${satuan}. Jadi ${a} kali ${b} sama dengan ${total}.`,
      };
    }

    const tensDigit = fingersToDigit(left);
    const unitsDigit = fingersToDigit(right);
    const total = tensDigit * 10 + unitsDigit;
    return {
      headline: `Nilai Jari = ${total}`,
      leftLabel: tensDigit * 10,
      rightLabel: unitsDigit,
      leftTitle: `Kiri · Puluhan (${tensDigit * 10})`,
      rightTitle: `Kanan · Satuan (${unitsDigit})`,
      explanation: `Tangan Kiri (Jempol=50, Jari Kecil=10) = ${tensDigit * 10}  +  Tangan Kanan (Jempol=5, Jari Kecil=1) = ${unitsDigit}  →  ${total}`,
      speechText: `Tangan kiri menunjukkan puluhan ${tensDigit * 10} dan tangan kanan menunjukkan satuan ${unitsDigit}, sehingga nilai total pada kedua tangan adalah ${total}.`,
    };
  }, [mode, left, right]);

  return (
    <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
      {/* Mode & Preset Bar */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => switchMode('mult6_10')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-bold transition ${
              mode === 'mult6_10'
                ? 'bg-[#009988] text-white'
                : 'bg-white/[0.06] text-neutral-300 hover:bg-white/[0.12]'
            }`}
          >
            <PixarMenuIcon name="multiply" size={16} className="rounded-md" />
            <span>Perkalian 6–10</span>
          </button>
          <button
            type="button"
            onClick={() => switchMode('counting_0_99')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-bold transition ${
              mode === 'counting_0_99'
                ? 'bg-[#d54ab6] text-white'
                : 'bg-white/[0.06] text-neutral-300 hover:bg-white/[0.12]'
            }`}
          >
            <PixarMenuIcon name="demo3d" size={16} className="rounded-md" />
            <span>Hitung 0–99</span>
          </button>
        </div>

        <span className="rounded-full bg-[#ffa500]/15 px-3 py-1 font-extrabold text-[#ffa500]">
          {stats.headline}
        </span>
      </div>

      {/* Quick Presets */}
      <div className="mb-2.5 flex flex-wrap items-center gap-1.5 text-[10px]">
        <span className="text-neutral-400">Contoh Cepat:</span>
        {mode === 'mult6_10' ? (
          <>
            {[
              [6, 7],
              [7, 8],
              [8, 9],
              [9, 9],
            ].map(([a, b]) => (
              <button
                key={`${a}x${b}`}
                type="button"
                onClick={() => {
                  setLeft(multiplyToFingers(a));
                  setRight(multiplyToFingers(b));
                }}
                className="rounded-md bg-white/[0.07] px-2 py-0.5 font-semibold text-neutral-200 hover:bg-[#009988] hover:text-white"
              >
                {a}×{b}
              </button>
            ))}
          </>
        ) : (
          <>
            {[15, 27, 58, 99].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => {
                  setLeft(digitToFingers(Math.floor(num / 10)));
                  setRight(digitToFingers(num % 10));
                }}
                className="rounded-md bg-white/[0.07] px-2 py-0.5 font-semibold text-neutral-200 hover:bg-[#d54ab6] hover:text-white"
              >
                {num}
              </button>
            ))}
          </>
        )}

        <div className="ml-auto flex gap-1.5">
          <button
            type="button"
            onClick={() => {
              setLeft([...OPEN_FIVE]);
              setRight([...OPEN_FIVE]);
            }}
            className="inline-flex items-center gap-1 rounded bg-white/[0.08] px-2 py-0.5 text-neutral-200 hover:bg-white/[0.18]"
          >
            <PixarMenuIcon name="demo3d" size={14} className="rounded" />
            <span>Buka</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setLeft([...FIST]);
              setRight([...FIST]);
            }}
            className="inline-flex items-center gap-1 rounded bg-white/[0.08] px-2 py-0.5 text-neutral-200 hover:bg-white/[0.18]"
          >
            <PixarMenuIcon name="fist" size={14} className="rounded" />
            <span>Kepal</span>
          </button>
        </div>
      </div>

      {/* Interactive 3D WebGL Canvas (Direct Finger Touch/Click Enabled) */}
      <div className="h-[300px] overflow-hidden rounded-xl border border-white/10 bg-[#0a0a0a]">
        <Scene3D
          left={left}
          right={right}
          leftLabel={stats.leftLabel}
          rightLabel={stats.rightLabel}
          leftTitle={stats.leftTitle}
          rightTitle={stats.rightTitle}
          leftHighlight
          rightHighlight
          interactive
          onToggleLeftFinger={toggleLeftFinger}
          onToggleRightFinger={toggleRightFinger}
        />
      </div>

      {/* Tactile Finger Controls + Live Readout */}
      <div className="mt-3 space-y-2 rounded-xl border border-white/10 bg-white/[0.04] p-3 text-[11px]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-bold text-[#5eead4]">
            <PixarMenuIcon name="demo3d" size={16} className="rounded" />
            <span>Sentuh langsung jari 3D di atas atau tombol di bawah:</span>
          </span>
          <button
            type="button"
            onClick={() => {
              const isDemo7x8 = mode === 'mult6_10' && stats.headline === '7 × 8 = 56';
              void voiceDirector.speakPlain(stats.speechText, 'raka', {
                pace: 'normal',
                voiceMode: 'auto',
                studioClip: isDemo7x8 ? '/audio/raka-demo-7x8.mp3' : undefined,
                preferStudioClip: isDemo7x8,
              });
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#009988]/25 px-2.5 py-0.5 text-[10px] font-bold text-[#5eead4] hover:bg-[#009988] hover:text-white"
          >
            <PixarMenuIcon name="speaker" size={15} className="rounded-full" />
            <span>Suara Kak Raka</span>
          </button>
        </div>

        <div className="grid gap-1.5 sm:grid-cols-2">
          <div className="flex flex-wrap items-center gap-1">
            <span className="mr-0.5 font-semibold text-neutral-400">Kiri:</span>
            {FINGER_NAMES.map((fn, i) => (
              <button
                key={`pub-l-${fn}`}
                type="button"
                onClick={() => toggleLeftFinger(i)}
                className={`rounded px-1.5 py-0.5 text-[10px] font-semibold transition ${
                  left[i]
                    ? 'bg-[#ffa500]/25 text-[#ffd27d] ring-1 ring-[#ffa500]/50'
                    : 'bg-white/[0.05] text-neutral-400 hover:bg-white/[0.12]'
                }`}
              >
                {fn}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <span className="mr-0.5 font-semibold text-neutral-400">Kanan:</span>
            {FINGER_NAMES.map((fn, i) => (
              <button
                key={`pub-r-${fn}`}
                type="button"
                onClick={() => toggleRightFinger(i)}
                className={`rounded px-1.5 py-0.5 text-[10px] font-semibold transition ${
                  right[i]
                    ? 'bg-[#009988]/30 text-[#5eead4] ring-1 ring-[#009988]/60'
                    : 'bg-white/[0.05] text-neutral-400 hover:bg-white/[0.12]'
                }`}
              >
                {fn}
              </button>
            ))}
          </div>
        </div>

        <p className="flex items-start gap-2 border-t border-white/10 pt-2 text-[11px] leading-relaxed text-white">
          <PixarMenuIcon name="bulb" size={18} className="mt-0.5 rounded" />
          <span>
            <b>{stats.explanation}</b> — materi lengkap tersedia di Aplikasi User (APK HP) via{' '}
            <a href="#kontak" className="font-bold text-[#ffa500] hover:underline">
              Minta Installer APK
            </a>
            .
          </span>
        </p>
      </div>
    </div>
  );
}
