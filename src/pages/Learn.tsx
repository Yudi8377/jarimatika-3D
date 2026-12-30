import { useEffect, useMemo, useState } from 'react';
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
import { voiceDirector } from '../lib/agents/voiceDirector';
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

export function Learn() {
  const levelId = useAppStore((s) => s.levelId);
  const opId = useAppStore((s) => s.opId);
  const voiceMode = useAppStore((s) => s.voiceMode);
  const voicePace = useAppStore((s) => s.voicePace);
  const cloudConfig = useAppStore((s) => s.cloudConfig);
  const dynamicModules = useAppStore((s) => s.dynamicModules);
  const syncDynamicModules = useAppStore((s) => s.syncDynamicModules);
  const setLevel = useAppStore((s) => s.setLevel);
  const setOp = useAppStore((s) => s.setOp);

  const { user } = useSession();
  const [progressHistory, setProgressHistory] = useState<ProgressRow[]>([]);
  const [userName, setUserName] = useState<string | null>(null);
  const [tab, setTab] = useState<'companion' | 'steps'>('companion');
  const [updaterOpen, setUpdaterOpen] = useState(false);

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
      setOp(validOp);
      setProblem(generateProblem(level.id, validOp, extraOps));
    }
  }, [validOp, opId, level.id, extraOps, setOp]);

  const solution = useMemo(
    () => solve(validOp, problem.a, problem.b, problem.variant, opDef?.templateKind),
    [validOp, problem, opDef?.templateKind],
  );

  useEffect(() => {
    setStepIndex(0);
    voiceDirector.stop();
  }, [problem, validOp]);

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

  function newProblem() {
    setProblem(generateProblem(level.id, validOp, extraOps));
  }
  function changeOp(op: Operation) {
    setOp(op);
    setProblem(generateProblem(level.id, op, extraOps));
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
    setProblem(generateProblem(id, nextOp, lvlExtras));
  }

  function speakCurrentStep() {
    const narration = orchestrateStepTutorial(agentContext, voicePace);
    voiceDirector.playNarration(narration, { voiceMode, pace: voicePace, cloudConfig });
  }

  const { leftLabel, rightLabel } = getHandLabels(validOp, problem.a, problem.b, step, safeIdx);
  const problemText = formatProblem(
    validOp,
    problem.a,
    problem.b,
    validOp !== 'counting' && validOp !== 'angle_classify' && validOp !== 'linear_algebra',
    problem.variant,
    opDef?.templateKind,
  );

  const isMultOrDiv =
    validOp === 'multiplication' ||
    validOp === 'multiplication_11_15' ||
    validOp === 'multiplication_16_20' ||
    validOp === 'division';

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
        <p className="mb-5 text-sm text-slate-400">
          <span className="mr-2 rounded bg-white/10 px-1.5 py-0.5 text-[11px] font-semibold text-slate-200">
            {opDef.fase} · {opDef.category}
          </span>
          💡 <span className="text-slate-300">{opDef.hint}</span>
        </p>
      )}

      <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
        {/* 3D + controls */}
        <div className="glass rounded-2xl p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <p className="text-xs uppercase tracking-wide text-slate-400">Soal</p>
              <p className="text-2xl font-extrabold text-white">{problemText}</p>
            </div>
            {isLast && (
              <div className="rounded-xl bg-emerald-500/15 px-3 py-1 text-sm font-bold text-emerald-300">
                Jawab: {solution.answerDisplay}
              </div>
            )}
          </div>

          <div className="scene-canvas h-[390px] border border-white/10 bg-black/20">
            <Scene3D
              left={step.left}
              right={step.right}
              leftLabel={leftLabel}
              rightLabel={rightLabel}
              leftTitle={
                validOp === 'trig_finger'
                  ? 'Tangan Kiri (Sudut 0°–90°)'
                  : validOp === 'integers'
                    ? 'Tangan Kiri (Negatif −)'
                    : isMultOrDiv
                      ? validOp === 'division'
                        ? 'Tangan Kiri (Hasil)'
                        : 'Tangan Kiri'
                      : 'Tangan Kiri (Puluhan)'
              }
              rightTitle={
                validOp === 'trig_finger'
                  ? 'Tangan Kanan (Jari Rumus)'
                  : validOp === 'integers'
                    ? 'Tangan Kanan (Positif +)'
                    : isMultOrDiv
                      ? validOp === 'division'
                        ? 'Tangan Kanan (Pembagi)'
                        : 'Tangan Kanan'
                      : 'Tangan Kanan (Satuan)'
              }
              leftHighlight={step.highlight === 'left' || step.highlight === 'both'}
              rightHighlight={step.highlight === 'right' || step.highlight === 'both'}
            />
          </div>

          {/* Active step pill */}
          <div className="mt-3 rounded-xl border border-amber-400/25 bg-amber-500/10 px-3.5 py-2.5 text-sm text-amber-50">
            <span className="mr-2 font-bold text-amber-300">
              Langkah {safeIdx + 1}/{solution.steps.length}:
            </span>
            {step.text}
          </div>

          <p className="mt-2 text-center text-xs text-slate-400">
            {getLegend(validOp, opDef?.addedByAgent)}
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <button
              onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
              disabled={safeIdx === 0}
              className="rounded-lg border border-white/10 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-white/5 disabled:opacity-40"
            >
              ← Sebelumnya
            </button>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setStepIndex(0);
                  voiceDirector.stop();
                }}
                className="rounded-lg border border-white/10 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-white/5"
              >
                ↺ Ulangi
              </button>
              <button
                onClick={newProblem}
                className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-400"
              >
                Soal Baru
              </button>
            </div>
            <button
              onClick={() => setStepIndex((i) => Math.min(solution.steps.length - 1, i + 1))}
              disabled={isLast}
              className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-amber-400 disabled:opacity-40"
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
              <AICompanionPanel context={agentContext} />
            ) : (
              <StepPanel
                steps={solution.steps}
                current={safeIdx}
                onSelect={setStepIndex}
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
