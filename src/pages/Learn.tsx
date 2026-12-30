import { useEffect, useMemo, useRef, useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import { LEVELS, getLevel, getOperation, generateProblem, type OperationDef } from '../lib/levels';
import {
  solve,
  formatProblem,
  getHandLabels,
  type Operation,
  type PoseStep,
} from '../lib/jarimatika';
import { Scene3D } from '../components/Scene3D';
import { StepPanel } from '../components/StepPanel';
import { AICompanionPanel } from '../components/AICompanionPanel';
import { CurriculumUpdaterModal } from '../components/CurriculumUpdaterModal';
import { useSession, fetchProgress, fetchProfile, type ProgressRow } from '../lib/auth';
import { orchestrateStepTutorial } from '../lib/agents/companionAgent';
import { moduleToOperationDef } from '../lib/agents/curriculumUpdaterAgent';
import { voiceDirector, type VoicePlaybackState } from '../lib/agents/voiceDirector';
import type { AgentContext } from '../lib/agents/types';

const ACCENT: Record<string, string> = {
  rose: 'bg-rose-500',
  amber: 'bg-amber-500',
  emerald: 'bg-emerald-500',
  violet: 'bg-violet-500',
  cyan: 'bg-cyan-500',
};

function getLegend(opId: Operation, isDynamic?: boolean): string {
  if (isDynamic) {
    return 'Modul Kurikulum AI: ikuti posisi tangan kiri & kanan langkah demi langkah.';
  }
  switch (opId) {
    case 'multiplication':
      return 'Kiri = bilangan pertama, Kanan = bilangan kedua. Lipat (n − 5) jari dari kelingking.';
    case 'multiplication_11_15':
      return 'Kiri = bilangan pertama, Kanan = bilangan kedua. Dasar 100, lipat (n − 10) jari dari kelingking.';
    case 'multiplication_16_20':
      return 'Kiri = bilangan pertama, Kanan = bilangan kedua. Dasar 200, lipat (n − 15) jari dari kelingking.';
    case 'division':
      return 'Tangan kanan = pembagi, tangan kiri = hasil bagi (kebalikan trik perkalian 6–10).';
    case 'trig_finger':
      return 'Tangan kiri = 5 jari sudut istimewa (kelingking 0° → ibu jari 90°). Tekuk jari sudutnya.';
    case 'integers':
      return 'Tangan kiri = nilai negatif (−), tangan kanan = nilai positif (+).';
    case 'calculus_derivative':
    case 'calculus_integral':
      return 'Tangan kiri = pangkat (n), tangan kanan = koefisien polinomial.';
    case 'angle_classify':
      return 'Gunakan patokan ibu jari & telunjuk (90° siku-siku) untuk membandingkan besar sudut.';
    case 'counting':
      return 'Angka 1–9 di tangan kanan, angka 10 ditunjukkan 1 jari tangan kiri.';
    default:
      return 'Tangan kiri = puluhan (×10), tangan kanan = satuan (1–9).';
  }
}

function getHandTitles(
  opId: Operation,
  stepIndex: number,
  result: number,
  isDynamic?: boolean,
): { leftTitle: string; rightTitle: string } {
  if (isDynamic) {
    return { leftTitle: 'Tangan Kiri', rightTitle: 'Tangan Kanan' };
  }
  switch (opId) {
    case 'calculus_derivative':
      if (stepIndex >= 3 && result >= 10) {
        return { leftTitle: 'Tangan Kiri (Puluhan)', rightTitle: 'Tangan Kanan (Satuan)' };
      }
      return { leftTitle: 'Tangan Kiri (Pangkat n)', rightTitle: 'Tangan Kanan (Koefisien a)' };
    case 'calculus_integral':
      return { leftTitle: 'Tangan Kiri (Pangkat n)', rightTitle: 'Tangan Kanan (Koefisien)' };
    case 'trig_finger':
      return { leftTitle: 'Tangan Kiri (Sudut 0°–90°)', rightTitle: 'Tangan Kanan (Jari Rumus)' };
    case 'integers':
      return { leftTitle: 'Tangan Kiri (Negatif −)', rightTitle: 'Tangan Kanan (Positif +)' };
    case 'division':
      return { leftTitle: 'Tangan Kiri (Hasil)', rightTitle: 'Tangan Kanan (Pembagi)' };
    case 'multiplication':
    case 'multiplication_11_15':
    case 'multiplication_16_20':
      return { leftTitle: 'Tangan Kiri (Bilangan 1)', rightTitle: 'Tangan Kanan (Bilangan 2)' };
    case 'exponent_log':
      return { leftTitle: 'Tangan Kiri (Basis / Puluhan)', rightTitle: 'Tangan Kanan (Pangkat / Satuan)' };
    case 'angle_classify':
      return { leftTitle: 'Tangan Kiri (Pembanding)', rightTitle: 'Tangan Kanan (Bentuk Sudut)' };
    default:
      return { leftTitle: 'Tangan Kiri (Puluhan)', rightTitle: 'Tangan Kanan (Satuan)' };
  }
}

function getMethodTutorial(
  opId: Operation,
  opDef?: OperationDef,
): { title: string; steps: string[] } {
  switch (opId) {
    case 'calculus_derivative':
      return {
        title: "Tutorial Jarimatika Turunan dari Awal: f(x) = a·xⁿ → f'(x) = (a·n)·xⁿ⁻¹",
        steps: [
          '1. Mulai dari kedua tangan terkepal (0). Aturan peran jari: Tangan Kiri = Pangkat (n), Tangan Kanan = Koefisien (a).',
          '2. Buka n jari di Tangan Kiri untuk pangkat awal dan a jari di Tangan Kanan untuk koefisien awal.',
          '3. Lipat 1 jari di Tangan Kiri karena aturan turunan menurunkan pangkat satu tingkat (n → n − 1).',
          '4. Kalikan koefisien awal dengan pangkat awal (a × n) sebagai koefisien baru (jika ≥ 10, tampil sebagai puluhan kiri + satuan kanan).',
        ],
      };
    case 'calculus_integral':
      return {
        title: 'Tutorial Jarimatika Integral dari Awal: ∫ k·xⁿ dx = (k ÷ (n+1))·xⁿ⁺¹ + C',
        steps: [
          '1. Mulai dari kedua tangan terkepal (0). Tangan Kiri = Pangkat (n), Tangan Kanan = Koefisien hasil.',
          '2. Buka n jari di Tangan Kiri untuk menunjukkan pangkat awal sebelum diintegralkan.',
          '3. Buka tambah 1 jari di Tangan Kiri karena integral menaikkan pangkat satu tingkat (n → n + 1).',
          '4. Bagi koefisien soal k dengan pangkat baru (n + 1) di Tangan Kanan, lalu tambahkan konstanta + C.',
        ],
      };
    case 'trig_finger':
      return {
        title: 'Tutorial Trik 5 Jari Trigonometri dari Awal',
        steps: [
          '1. Buka ke-5 jari Tangan Kiri: kelingking = 0°, manis = 30°, tengah = 45°, telunjuk = 60°, ibu jari = 90°.',
          '2. Tekuk 1 jari sesuai sudut soal untuk membagi jari bagian bawah dan bagian atas.',
          '3. Hitung jari bawah (Sinus) atau jari atas (Kosinus) lalu masukkan ke rumus ½√n.',
        ],
      };
    case 'exponent_log':
      return {
        title: 'Tutorial Eksponen (2ⁿ) & Logaritma (²log) dari Awal',
        steps: [
          '1. Mulai dari kedua tangan terkepal (0). Basis perpangkatan adalah 2.',
          '2. Untuk 2ⁿ, buka n jari di Tangan Kanan (setiap 1 jari = dikali 2) lalu tampilkan hasilnya.',
          '3. Untuk ²log(m), tampilkan bilangan m lalu hitung berapa kali 2 dikalikan (n jari) hingga mencapai m.',
        ],
      };
    case 'multiplication':
      return {
        title: 'Tutorial Jarimatika Perkalian 6–10 dari Awal',
        steps: [
          '1. Buka penuh 5 jari di kedua tangan (masing-masing tangan mewakili angka dasar 5).',
          '2. Lipat jari dari kelingking sebanyak (angka − 5) di Tangan Kiri dan Tangan Kanan.',
          '3. Jumlah jari terlipat × 10 menjadi puluhan, lalu kali jari berdiri kiri × kanan sebagai satuan.',
        ],
      };
    case 'multiplication_11_15':
      return {
        title: 'Tutorial Jarimatika Perkalian 11–15 dari Awal (Basis 100)',
        steps: [
          '1. Buka 5 jari kedua tangan dan simpan nilai dasar 100 di ingatan.',
          '2. Lipat dari kelingking sebanyak (angka − 10) pada masing-masing tangan.',
          '3. Jumlah jari terlipat × 10 menjadi puluhan, hasil kali jari terlipat menjadi satuan, lalu tambah 100.',
        ],
      };
    case 'multiplication_16_20':
      return {
        title: 'Tutorial Jarimatika Perkalian 16–20 dari Awal (Basis 200)',
        steps: [
          '1. Buka 5 jari kedua tangan dan simpan nilai dasar 200 di ingatan.',
          '2. Lipat dari kelingking sebanyak (angka − 15); tiap jari terlipat bernilai 20.',
          '3. Kalikan jari berdiri sebagai satuan lalu tambahkan ke 200 + puluhan terlipat.',
        ],
      };
    case 'addition':
    case 'subtraction':
      return {
        title:
          opId === 'addition'
            ? 'Tutorial Jarimatika Penjumlahan dari Awal'
            : 'Tutorial Jarimatika Pengurangan dari Awal',
        steps: [
          '1. Mulai dari posisi tangan kepal (0). Tangan Kanan = Satuan (1–9, jempol = 5), Tangan Kiri = Puluhan (10–90, jempol = 50).',
          '2. Bentuk bilangan pertama pada kedua tangan.',
          opId === 'addition'
            ? '3. Tambahkan puluhan di Tangan Kiri lalu satuan di Tangan Kanan (simpan 10 ke kiri jika satuan ≥ 10).'
            : '3. Kurangi puluhan di Tangan Kiri lalu satuan di Tangan Kanan (pinjam 10 dari kiri jika satuan kurang).',
        ],
      };
    case 'counting':
      return {
        title: 'Tutorial Berhitung Dasar 1–10 dari Awal',
        steps: [
          '1. Mulai dari kepalan tertutup (0).',
          '2. Angka 1–4 pakai telunjuk s.d. kelingking kanan; angka 5 pakai ibu jari kanan; 6–9 gabung ibu jari + jari lainnya.',
          '3. Untuk angka 10, tutup Tangan Kanan (0) dan buka telunjuk Tangan Kiri (10).',
        ],
      };
    default:
      return {
        title: `Tutorial Metode ${opDef?.label ?? 'Jarimatika'} dari Awal`,
        steps: [
          '1. Ikuti posisi awal tangan pada Langkah 1 di layar 3D.',
          '2. Amati perubahan jari Tangan Kiri dan Tangan Kanan pada setiap langkah animasi.',
          '3. Klik "Ulangi dari Awal" kapan saja untuk memutar ulang gerakan jari step-by-step.',
        ],
      };
  }
}

export function Learn() {
  const levelId = useAppStore((s) => s.levelId);
  const opId = useAppStore((s) => s.opId);
  const autoGuide = useAppStore((s) => s.autoGuide);
  const voiceMode = useAppStore((s) => s.voiceMode);
  const voicePace = useAppStore((s) => s.voicePace);
  const cloudConfig = useAppStore((s) => s.cloudConfig);
  const dynamicModules = useAppStore((s) => s.dynamicModules);
  const syncDynamicModules = useAppStore((s) => s.syncDynamicModules);
  const setLevel = useAppStore((s) => s.setLevel);
  const setOp = useAppStore((s) => s.setOp);
  const setAutoGuide = useAppStore((s) => s.setAutoGuide);

  const { user } = useSession();
  const [progressHistory, setProgressHistory] = useState<ProgressRow[]>([]);
  const [userName, setUserName] = useState<string | null>(null);
  const [tab, setTab] = useState<'companion' | 'steps'>('companion');
  const [updaterOpen, setUpdaterOpen] = useState(false);
  const [voiceState, setVoiceState] = useState<VoicePlaybackState>(() => voiceDirector.getState());

  const level = getLevel(levelId) ?? LEVELS[1];

  const extraOps: OperationDef[] = useMemo(
    () =>
      dynamicModules
        .filter((m) => m.levelIds.includes(level.id))
        .map(moduleToOperationDef),
    [dynamicModules, level.id],
  );

  const allOperations: OperationDef[] = useMemo(
    () => [...level.operations, ...extraOps],
    [level.operations, extraOps],
  );

  const validOp: Operation = allOperations.some((o) => o.id === opId)
    ? opId
    : allOperations[0].id;
  const opDef = getOperation(level.id, validOp, extraOps);

  const [problem, setProblem] = useState(() => generateProblem(level.id, validOp, extraOps));
  const [stepIndex, setStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [playbackNonce, setPlaybackNonce] = useState(0);
  const [showGuide, setShowGuide] = useState(true);
  const suppressCleanupStopRef = useRef(false);

  useEffect(() => voiceDirector.subscribe(setVoiceState), []);

  useEffect(() => {
    syncDynamicModules();
  }, [syncDynamicModules]);

  useEffect(() => {
    if (!user) {
      setProgressHistory([]);
      setUserName(null);
      return;
    }
    let active = true;
    fetchProgress(user.id).then((rows) => active && setProgressHistory(rows));
    fetchProfile(user.id).then((p) => active && setUserName(p?.display_name ?? null));
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (validOp !== opId) {
      voiceDirector.stop();
      setStepIndex(0);
      setIsPlaying(true);
      setOp(validOp);
      setProblem(generateProblem(level.id, validOp, extraOps));
    }
  }, [validOp, opId, level.id, extraOps, setOp]);

  const solution = useMemo(
    () => solve(validOp, problem.a, problem.b, problem.variant, opDef?.templateKind),
    [validOp, problem, opDef?.templateKind],
  );

  useEffect(() => () => voiceDirector.stop(), []);

  const safeIdx = Math.min(stepIndex, solution.steps.length - 1);
  const step: PoseStep = solution.steps[safeIdx];
  const isLast = safeIdx >= solution.steps.length - 1;

  const agentContext: AgentContext = useMemo(
    () => ({
      levelId: level.id,
      levelName: level.name,
      opId: validOp,
      problem,
      solution,
      stepIndex: safeIdx,
      step,
      sessionScore: { correct: 0, total: 0 },
      streakWrong: 0,
      streakCorrect: 0,
      progressHistory,
      userName,
    }),
    [level.id, level.name, validOp, problem, solution, safeIdx, step, progressHistory, userName],
  );

  // Lockstep synchronized auto-play: 3D hand animation + AI companion voice run together per step
  useEffect(() => {
    if (!isPlaying) return;
    let cancelled = false;

    const runStep = async () => {
      if (autoGuide) {
        const narration = orchestrateStepTutorial(agentContext, voicePace);
        await voiceDirector.playNarration(narration, {
          voiceMode,
          pace: voicePace,
          cloudConfig,
        });
        if (cancelled) return;
        await new Promise<void>((r) => window.setTimeout(r, 420));
      } else {
        const delayMs = safeIdx === 0 ? 1200 : 1750;
        await new Promise<void>((r) => window.setTimeout(r, delayMs));
      }

      if (cancelled) return;
      if (safeIdx < solution.steps.length - 1) {
        setStepIndex((i) => Math.min(solution.steps.length - 1, i + 1));
      } else {
        setIsPlaying(false);
      }
    };

    void runStep();
    return () => {
      cancelled = true;
      if (suppressCleanupStopRef.current) {
        suppressCleanupStopRef.current = false;
      } else {
        voiceDirector.stop();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, safeIdx, autoGuide, solution.steps.length, validOp, problem, playbackNonce, voiceMode, voicePace]);

  function startFreshProblem(nextProblem: { a: number; b: number; variant?: string }) {
    voiceDirector.stop();
    setStepIndex(0);
    setIsPlaying(true);
    setPlaybackNonce((n) => n + 1);
    setProblem(nextProblem);
  }

  function newProblem() {
    startFreshProblem(generateProblem(level.id, validOp, extraOps));
  }
  function changeOp(op: Operation) {
    setOp(op);
    startFreshProblem(generateProblem(level.id, op, extraOps));
  }
  function changeLevel(id: string) {
    const lvl = getLevel(id);
    if (!lvl) return;
    setLevel(id);
    const lvlExtras = dynamicModules
      .filter((m) => m.levelIds.includes(id))
      .map(moduleToOperationDef);
    const merged = [...lvl.operations, ...lvlExtras];
    const nextOp = merged.some((o) => o.id === validOp) ? validOp : merged[0].id;
    setOp(nextOp);
    startFreshProblem(generateProblem(id, nextOp, lvlExtras));
  }

  function speakCurrentStep() {
    if (isPlaying) suppressCleanupStopRef.current = true;
    setIsPlaying(false);
    const narration = orchestrateStepTutorial(agentContext, voicePace);
    voiceDirector.playNarration(narration, { voiceMode, pace: voicePace, cloudConfig });
  }

  function jumpToStep(idx: number) {
    const bounded = Math.max(0, Math.min(solution.steps.length - 1, idx));
    if (isPlaying && autoGuide) suppressCleanupStopRef.current = true;
    setIsPlaying(false);
    setStepIndex(bounded);
    if (autoGuide) {
      const targetStep = solution.steps[bounded];
      const ctx: AgentContext = { ...agentContext, stepIndex: bounded, step: targetStep };
      const narration = orchestrateStepTutorial(ctx, voicePace);
      voiceDirector.playNarration(narration, { voiceMode, pace: voicePace, cloudConfig });
    } else {
      voiceDirector.stop();
    }
  }

  const { leftLabel, rightLabel } = getHandLabels(validOp, problem.a, problem.b, step, safeIdx);
  const { leftTitle, rightTitle } = getHandTitles(
    validOp,
    safeIdx,
    solution.result,
    opDef?.addedByAgent,
  );
  const methodTutorial = useMemo(() => getMethodTutorial(validOp, opDef), [validOp, opDef]);
  const problemText = formatProblem(
    validOp,
    problem.a,
    problem.b,
    validOp !== 'counting' && validOp !== 'angle_classify' && validOp !== 'linear_algebra',
    problem.variant,
    opDef?.templateKind,
  );

  function replayFromStart() {
    voiceDirector.stop();
    setStepIndex(0);
    setIsPlaying(true);
    setPlaybackNonce((n) => n + 1);
  }

  function togglePlay() {
    if (isPlaying) {
      voiceDirector.stop();
      setIsPlaying(false);
      return;
    }
    if (isLast) {
      setStepIndex(0);
    }
    setIsPlaying(true);
    setPlaybackNonce((n) => n + 1);
  }

  function toggleAutoVoice() {
    const next = !autoGuide;
    setAutoGuide(next);
    if (!next) {
      voiceDirector.stop();
    } else if (!isPlaying) {
      speakCurrentStep();
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      {/* Level selectors */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {LEVELS.map((l) => (
            <button
              key={l.id}
              onClick={() => changeLevel(l.id)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                l.id === level.id
                  ? `${ACCENT[l.accent]} text-white`
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              {l.emoji} {l.name}
            </button>
          ))}
        </div>

        <button
          onClick={() => setUpdaterOpen(true)}
          className="rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-3.5 py-1.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25"
        >
          🔄 Update Kurikulum AI
        </button>
      </div>

      {/* Operation selectors */}
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className="text-sm text-slate-400">Operasi ({level.fase}):</span>
        {allOperations.map((op) => (
          <button
            key={op.id}
            onClick={() => changeOp(op.id)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition sm:text-sm ${
              op.id === validOp
                ? 'border-brand-400 bg-brand-500/25 text-white'
                : op.addedByAgent
                  ? 'border-cyan-400/30 bg-cyan-500/10 text-cyan-100 hover:bg-cyan-500/20'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            {op.symbol} {op.label}
          </button>
        ))}
        <span className="ml-auto text-xs text-slate-400">{level.grade}</span>
      </div>

      {opDef && (
        <div className="mb-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-400">
            <p>
              <span className="mr-2 rounded bg-white/10 px-1.5 py-0.5 text-[11px] font-semibold text-slate-200">
                {opDef.fase} · {opDef.category}
              </span>
              💡 <span className="text-slate-300">{opDef.hint}</span>
            </p>
            <button
              type="button"
              onClick={() => setShowGuide((v) => !v)}
              className="rounded-lg border border-amber-400/35 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/20"
            >
              {showGuide ? '📖 Sembunyikan Tutorial Dasar' : '📖 Lihat Tutorial dari Awal'}
            </button>
          </div>

          {showGuide && (
            <div className="rounded-2xl border border-amber-400/25 bg-amber-500/10 px-4 py-3 text-xs text-slate-200">
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold text-amber-200">📖 {methodTutorial.title}</p>
                <button
                  type="button"
                  onClick={replayFromStart}
                  className="rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 transition hover:bg-amber-400"
                >
                  ▶ Putar Animasi dari Awal
                </button>
              </div>
              <ul className="grid gap-1 sm:grid-cols-2">
                {methodTutorial.steps.map((line) => (
                  <li key={line} className="leading-relaxed text-slate-200/90">
                    {line}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
        {/* 3D + controls */}
        <div className="glass rounded-2xl p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs uppercase tracking-wide text-slate-400">Soal</p>
              <p className="text-2xl font-extrabold text-white">{problemText}</p>
            </div>
            <div className="flex items-center gap-2">
              {isPlaying && (
                <span className="rounded-full bg-amber-500/20 px-2.5 py-1 text-[11px] font-semibold text-amber-200">
                  ▶ {autoGuide ? 'Animasi + Suara' : 'Animasi'} Langkah {safeIdx + 1}/
                  {solution.steps.length}
                </span>
              )}
              {isLast && (
                <div className="rounded-xl bg-emerald-500/15 px-3 py-1 text-sm font-bold text-emerald-300">
                  Jawab: {solution.answerDisplay}
                </div>
              )}
            </div>
          </div>

          <div className="scene-canvas h-[390px] border border-white/10 bg-black/20">
            <Scene3D
              left={step.left}
              right={step.right}
              leftLabel={leftLabel}
              rightLabel={rightLabel}
              leftTitle={leftTitle}
              rightTitle={rightTitle}
              leftHighlight={step.highlight === 'left' || step.highlight === 'both'}
              rightHighlight={step.highlight === 'right' || step.highlight === 'both'}
            />
          </div>

          {/* Step progress dots */}
          <div className="mt-3 flex items-center gap-1.5">
            {solution.steps.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => jumpToStep(idx)}
                title={`Langkah ${idx + 1}`}
                className={`h-2 flex-1 rounded-full transition ${
                  idx === safeIdx
                    ? 'bg-amber-400'
                    : idx < safeIdx
                      ? 'bg-emerald-500/70'
                      : 'bg-white/10 hover:bg-white/25'
                }`}
              />
            ))}
          </div>

          {/* Active step pill */}
          <div className="mt-3 rounded-xl border border-amber-400/25 bg-amber-500/10 px-3.5 py-2.5 text-sm text-amber-50">
            <span className="mr-2 font-bold text-amber-300">
              Langkah {safeIdx + 1}/{solution.steps.length}:
            </span>
            {step.text}
          </div>

          {/* Synchronized Voice + Teleprompter Status Bar */}
          {voiceState.playing && (
            <div className="mt-2 flex items-center gap-2 rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-100">
              <span className="inline-block h-2 w-2 shrink-0 animate-pulse rounded-full bg-emerald-400" />
              <span className="shrink-0 font-semibold text-emerald-300">
                {voiceState.speaker === 'nara' ? 'Kak Nara' : 'Kak Raka'}:
              </span>
              <span className="min-w-0 flex-1 truncate text-emerald-50">
                {voiceState.activeClause || 'Membacakan langkah sesuai animasi…'}
              </span>
              <span className="hidden shrink-0 text-[10px] text-emerald-200/75 sm:inline">
                {voiceState.engineLabel}
              </span>
            </div>
          )}

          <p className="mt-2 text-center text-xs text-slate-400">
            {getLegend(validOp, opDef?.addedByAgent)}
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <button
              onClick={() => jumpToStep(safeIdx - 1)}
              disabled={safeIdx === 0}
              className="rounded-lg border border-white/10 px-3.5 py-2 text-sm font-medium text-slate-200 transition hover:bg-white/5 disabled:opacity-40"
            >
              ← Sebelumnya
            </button>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={togglePlay}
                className={`rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                  isPlaying
                    ? 'border border-amber-400/50 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                    : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                }`}
              >
                {isPlaying ? '⏸ Jeda' : isLast ? '▶ Putar Lagi' : '▶ Putar Otomatis'}
              </button>
              <button
                type="button"
                onClick={toggleAutoVoice}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold transition sm:text-sm ${
                  autoGuide
                    ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                    : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                {autoGuide ? '🔊 Suara + Animasi' : '🔇 Hanya Animasi'}
              </button>
              <button
                onClick={replayFromStart}
                className="rounded-lg border border-white/10 px-3.5 py-2 text-sm font-medium text-slate-200 transition hover:bg-white/5"
              >
                ↺ Ulangi dari Awal
              </button>
              <button
                onClick={newProblem}
                className="rounded-lg bg-brand-500 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-brand-400"
              >
                Soal Baru
              </button>
            </div>
            <button
              onClick={() => jumpToStep(safeIdx + 1)}
              disabled={isLast}
              className="rounded-lg bg-amber-500 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-amber-400 disabled:opacity-40"
            >
              Langkah Berikutnya →
            </button>
          </div>
        </div>

        {/* Multi-Agent AI Companion + Step List */}
        <div className="glass flex flex-col rounded-2xl p-4">
          <div className="mb-3 flex rounded-xl bg-white/5 p-1 text-xs font-semibold">
            <button
              onClick={() => setTab('companion')}
              className={`flex-1 rounded-lg py-2 transition ${
                tab === 'companion' ? 'bg-brand-500 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              ✨ AI Companion &amp; Multi-Agen
            </button>
            <button
              onClick={() => setTab('steps')}
              className={`flex-1 rounded-lg py-2 transition ${
                tab === 'steps' ? 'bg-amber-500 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              📋 Daftar Langkah ({solution.steps.length})
            </button>
          </div>

          <div className="flex-1">
            {tab === 'companion' ? (
              <AICompanionPanel context={agentContext} externalAutoVoice />
            ) : (
              <StepPanel
                steps={solution.steps}
                current={safeIdx}
                onSelect={(idx) => jumpToStep(idx)}
                onSpeakCurrent={speakCurrentStep}
              />
            )}
          </div>
        </div>
      </div>

      <CurriculumUpdaterModal
        open={updaterOpen}
        onClose={() => setUpdaterOpen(false)}
        activeLevelId={level.id}
        onActivated={(mod) => {
          const targetLvl = mod.levelIds.includes(level.id) ? level.id : mod.levelIds[0];
          setLevel(targetLvl);
          setOp(mod.slug);
          setProblem(generateProblem(targetLvl, mod.slug, [moduleToOperationDef(mod)]));
        }}
      />
    </div>
  );
}
