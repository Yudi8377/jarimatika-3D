import { useEffect, useMemo, useRef, useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import { LEVELS, getLevel, getOperation, generateProblem, type OperationDef } from '../lib/levels';
import {
  solve,
  formatProblem,
  getHandLabels,
  type FingerArray,
  type Operation,
  type PoseStep,
} from '../lib/jarimatika';
import { Scene3D } from '../components/Scene3D';
import { StepPanel } from '../components/StepPanel';
import { AICompanionPanel } from '../components/AICompanionPanel';
import { CurriculumUpdaterModal } from '../components/CurriculumUpdaterModal';
import { useSession, saveProgress, fetchProgress, fetchProfile, type ProgressRow } from '../lib/auth';
import { createPracticeReaction, orchestrateStepTutorial } from '../lib/agents/companionAgent';
import { moduleToOperationDef } from '../lib/agents/curriculumUpdaterAgent';
import { voiceDirector } from '../lib/agents/voiceDirector';
import type { AgentContext, CompanionMessage } from '../lib/agents/types';

const ACCENT: Record<string, string> = {
  rose: 'bg-rose-500',
  amber: 'bg-amber-500',
  emerald: 'bg-emerald-500',
  violet: 'bg-violet-500',
  cyan: 'bg-cyan-500',
};

const FIST: FingerArray = [false, false, false, false, false];

export function Practice() {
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
  const solution = useMemo(
    () => solve(validOp, problem.a, problem.b, problem.variant, opDef?.templateKind),
    [validOp, problem, opDef?.templateKind],
  );

  const [stepIndex, setStepIndex] = useState(0);
  const [answered, setAnswered] = useState(false);
  const [given, setGiven] = useState('');
  const [chosenText, setChosenText] = useState('');
  const [correct, setCorrect] = useState(false);
  const [score, setScore] = useState({ correct: 0, total: 0 });
  const [streakCorrect, setStreakCorrect] = useState(0);
  const [streakWrong, setStreakWrong] = useState(0);
  const [saved, setSaved] = useState<null | boolean>(null);
  const [progressHistory, setProgressHistory] = useState<ProgressRow[]>([]);
  const [userName, setUserName] = useState<string | null>(null);
  const [reactionMsg, setReactionMsg] = useState<CompanionMessage | null>(null);
  const [tab, setTab] = useState<'companion' | 'steps'>('companion');
  const [updaterOpen, setUpdaterOpen] = useState(false);
  const startTime = useRef<number>(Date.now());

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

  useEffect(() => {
    startTime.current = Date.now();
  }, [problem]);

  useEffect(() => () => voiceDirector.stop(), []);

  const safeIdx = Math.min(stepIndex, solution.steps.length - 1);
  const lastStep = solution.steps[solution.steps.length - 1];
  const currentStep = solution.steps[safeIdx];
  const problemText = formatProblem(
    validOp,
    problem.a,
    problem.b,
    false,
    problem.variant,
    opDef?.templateKind,
  );

  const agentContext: AgentContext = useMemo(
    () => ({
      levelId: level.id,
      levelName: level.name,
      opId: validOp,
      problem,
      solution,
      stepIndex: safeIdx,
      step: currentStep,
      sessionScore: score,
      streakWrong,
      streakCorrect,
      progressHistory,
      userName,
    }),
    [
      level.id,
      level.name,
      validOp,
      problem,
      solution,
      safeIdx,
      currentStep,
      score,
      streakWrong,
      streakCorrect,
      progressHistory,
      userName,
    ],
  );

  function resetRound(nextProblem: { a: number; b: number; variant?: string }) {
    setProblem(nextProblem);
    setStepIndex(0);
    setAnswered(false);
    setGiven('');
    setChosenText('');
    setSaved(null);
    setTab('companion');
    voiceDirector.stop();
  }

  function loadProblem() {
    resetRound(generateProblem(level.id, validOp, extraOps));
  }

  function changeOp(op: Operation) {
    setOp(op);
    resetRound(generateProblem(level.id, op, extraOps));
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
    resetRound(generateProblem(id, nextOp, lvlExtras));
  }

  function finalizeAnswer(isCorrect: boolean, numericVal: number | null, displayGiven: string) {
    const ms = Date.now() - startTime.current;
    const nextCorrectStreak = isCorrect ? streakCorrect + 1 : 0;
    const nextWrongStreak = isCorrect ? 0 : streakWrong + 1;

    setAnswered(true);
    setCorrect(isCorrect);
    setChosenText(displayGiven);
    setStreakCorrect(nextCorrectStreak);
    setStreakWrong(nextWrongStreak);
    setScore((s) => ({ correct: s.correct + (isCorrect ? 1 : 0), total: s.total + 1 }));

    const nextCtx: AgentContext = {
      ...agentContext,
      streakCorrect: nextCorrectStreak,
      streakWrong: nextWrongStreak,
      sessionScore: {
        correct: score.correct + (isCorrect ? 1 : 0),
        total: score.total + 1,
      },
    };
    setReactionMsg(createPracticeReaction(nextCtx, isCorrect));
    if (!isCorrect) setTab('companion');

    if (user) {
      setSaved(null);
      saveProgress({
        level: level.id,
        operation: validOp,
        problem: solution.answerType === 'choice' ? `${problemText} [${displayGiven}]` : problemText,
        given_answer: numericVal,
        correct: isCorrect,
        answer_ms: ms,
      })
        .then(() => {
          setSaved(true);
          fetchProgress(user.id).then(setProgressHistory);
        })
        .catch(() => setSaved(false));
    }
  }

  function submitNumeric() {
    const ans = parseInt(given, 10);
    if (Number.isNaN(ans)) return;
    finalizeAnswer(ans === solution.result, ans, String(ans));
  }

  function submitChoice(choice: string, idx: number) {
    if (answered) return;
    finalizeAnswer(choice === solution.answerDisplay, idx, choice);
  }

  const step: PoseStep | null = answered ? solution.steps[safeIdx] : null;
  const showPreviewPoseBeforeAnswer = validOp === 'counting' || validOp === 'angle_classify';
  const leftFingers = step
    ? step.left
    : showPreviewPoseBeforeAnswer
      ? lastStep.left
      : FIST;
  const rightFingers = step
    ? step.right
    : showPreviewPoseBeforeAnswer
      ? lastStep.right
      : FIST;
  const labels = step
    ? getHandLabels(validOp, problem.a, problem.b, step, safeIdx)
    : validOp === 'angle_classify'
      ? { leftLabel: '', rightLabel: `${problem.a}°` }
      : { leftLabel: '', rightLabel: '' };

  const accuracy = score.total ? Math.round((score.correct / score.total) * 100) : 0;

  function speakCurrentStep() {
    const narration = orchestrateStepTutorial(agentContext, voicePace);
    voiceDirector.playNarration(narration, { voiceMode, pace: voicePace, cloudConfig });
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      {/* Selectors */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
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
          className="rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25"
        >
          🔄 Update Kurikulum AI
        </button>
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <span className="text-sm text-slate-400">Operasi:</span>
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
        <span className="ml-auto rounded-lg bg-white/5 px-3 py-1.5 text-sm font-semibold text-slate-200">
          Skor: {score.correct}/{score.total} ({accuracy}%)
        </span>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
        <div className="glass rounded-2xl p-4">
          <div className="mb-3 text-center">
            <p className="text-xs uppercase tracking-wide text-slate-400">
              {validOp === 'counting'
                ? 'Hitung jari di bawah ini'
                : validOp === 'angle_classify'
                  ? 'Termasuk jenis sudut apakah ini?'
                  : 'Berapa hasilnya?'}
            </p>
            <p className="text-3xl font-extrabold text-white sm:text-4xl">
              {validOp === 'counting' ? (
                answered ? (
                  <>Angka: {problem.a}</>
                ) : (
                  <span className="text-brand-300">Angka berapa ini?</span>
                )
              ) : (
                <>
                  {problemText}{' '}
                  {validOp !== 'angle_classify' && validOp !== 'linear_algebra' && (
                    <span className="text-slate-500">= ?</span>
                  )}
                </>
              )}
            </p>
          </div>

          <div className="scene-canvas h-[360px] border border-white/10 bg-black/20">
            <Scene3D
              left={leftFingers}
              right={rightFingers}
              leftLabel={labels.leftLabel}
              rightLabel={labels.rightLabel}
              leftTitle={
                answered
                  ? 'Tangan Kiri (Pembahasan)'
                  : showPreviewPoseBeforeAnswer
                    ? 'Tangan Kiri (Perhatikan Jari)'
                    : 'Tangan Kiri (Kepalan Siap)'
              }
              rightTitle={
                answered
                  ? 'Tangan Kanan (Pembahasan)'
                  : showPreviewPoseBeforeAnswer
                    ? 'Tangan Kanan (Perhatikan Jari)'
                    : 'Tangan Kanan (Kepalan Siap)'
              }
              leftHighlight={step ? step.highlight === 'left' || step.highlight === 'both' : false}
              rightHighlight={step ? step.highlight === 'right' || step.highlight === 'both' : false}
            />
          </div>

          {!answered ? (
            solution.answerType === 'choice' && solution.choices ? (
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                {solution.choices.map((c, idx) => (
                  <button
                    key={c}
                    onClick={() => submitChoice(c, idx)}
                    className="rounded-xl border border-slate-600 bg-slate-900/70 px-4 py-3 text-base font-bold text-white transition hover:border-brand-400 hover:bg-brand-500/20"
                  >
                    {c}
                  </button>
                ))}
              </div>
            ) : (
              <div className="mt-4 flex items-center gap-2">
                <input
                  autoFocus
                  type="number"
                  inputMode="numeric"
                  value={given}
                  onChange={(e) => setGiven(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && submitNumeric()}
                  placeholder="Tulis jawaban…"
                  className="flex-1 rounded-lg border border-slate-600 bg-slate-900/60 px-4 py-3 text-lg text-white outline-none focus:border-brand-400"
                />
                <button
                  onClick={submitNumeric}
                  className="rounded-lg bg-brand-500 px-6 py-3 text-lg font-semibold text-white transition hover:bg-brand-400"
                >
                  Periksa
                </button>
              </div>
            )
          ) : (
            <div className="mt-4 space-y-3">
              <div
                className={`rounded-xl px-4 py-3 text-center text-lg font-bold ${
                  correct ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'
                }`}
              >
                {correct
                  ? `🎉 Benar! (${solution.answerDisplay})`
                  : `Belum tepat (${chosenText}). Jawaban yang benar: ${solution.answerDisplay}`}
              </div>
              {user ? (
                <p className="text-center text-sm text-slate-400">
                  {saved === true
                    ? '✓ Progres disimpan ke akunmu.'
                    : saved === false
                      ? 'Gagal menyimpan progres (cek koneksi).'
                      : 'Menyimpan progres…'}
                </p>
              ) : (
                <p className="text-center text-sm text-slate-400">
                  Masuk untuk menyimpan progres latihanmu.
                </p>
              )}
              <button
                onClick={loadProblem}
                className="w-full rounded-lg bg-brand-500 py-3 text-lg font-semibold text-white transition hover:bg-brand-400"
              >
                Soal Berikutnya →
              </button>
            </div>
          )}
        </div>

        {/* Multi-Agent AI Companion + Step Panel */}
        <div className="glass flex flex-col rounded-2xl p-4">
          <div className="mb-3 flex rounded-xl bg-white/5 p-1 text-xs font-semibold">
            <button
              onClick={() => setTab('companion')}
              className={`flex-1 rounded-lg py-2 transition ${
                tab === 'companion' ? 'bg-brand-500 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              ✨ AI Companion
            </button>
            <button
              onClick={() => setTab('steps')}
              className={`flex-1 rounded-lg py-2 transition ${
                tab === 'steps' ? 'bg-amber-500 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              📋 Pembahasan ({solution.steps.length})
            </button>
          </div>

          <div className="flex-1">
            {tab === 'companion' ? (
              <AICompanionPanel
                context={agentContext}
                externalMessage={reactionMsg}
                suppressAutoGuide={!answered}
              />
            ) : answered ? (
              <StepPanel
                steps={solution.steps}
                current={safeIdx}
                onSelect={setStepIndex}
                onSpeakCurrent={speakCurrentStep}
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center text-center text-slate-400">
                <div className="text-4xl">🤔</div>
                <p className="mt-3 text-sm">
                  Jawab soalnya dulu, lalu kita lihat langkah perhitungannya dengan jari bersama Kak
                  Raka. Kamu tetap bisa bertanya tips ke Kak Nara di tab AI Companion!
                </p>
              </div>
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
          resetRound(generateProblem(targetLvl, mod.slug, [moduleToOperationDef(mod)]));
        }}
      />
    </div>
  );
}
