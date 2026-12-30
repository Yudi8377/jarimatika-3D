import { useEffect, useMemo, useRef, useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import { LEVELS, getLevel, getOperation, generateProblem, type OperationDef } from '../lib/levels';
import {
  solve,
  formatProblem,
  getHandLabels,
  fingersToDigit,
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
import { buildMistakeAnalysis } from '../lib/agents/mistakeCoach';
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
const OPEN_FIVE: FingerArray = [true, true, true, true, true];
const FINGER_SHORT = ['Jempol', 'Telunjuk', 'Tengah', 'Manis', 'Kelingking'] as const;

function defaultScratchPose(op: Operation): { left: FingerArray; right: FingerArray } {
  if (
    op === 'multiplication' ||
    op === 'multiplication_11_15' ||
    op === 'multiplication_16_20' ||
    op === 'division'
  ) {
    return { left: [...OPEN_FIVE], right: [...OPEN_FIVE] };
  }
  if (op === 'trig_finger') {
    return { left: [...OPEN_FIVE], right: [...FIST] };
  }
  return { left: [...FIST], right: [...FIST] };
}

function formatScratchHand(
  op: Operation,
  fingers: FingerArray,
  side: 'left' | 'right',
): string {
  const up = fingers.filter(Boolean).length;
  const folded = 5 - up;
  if (op === 'multiplication') {
    return folded > 0 ? `Angka ${5 + folded}` : '5';
  }
  if (op === 'multiplication_11_15') {
    return folded > 0 ? `Angka ${10 + folded}` : '10';
  }
  if (op === 'multiplication_16_20') {
    return folded > 0 ? `Angka ${15 + folded}` : '15';
  }
  if (op === 'trig_finger' && side === 'left') {
    const angles = [90, 60, 45, 30, 0];
    const bentIdx = fingers.findIndex((u) => !u);
    return bentIdx >= 0 ? `Sudut ${angles[bentIdx]}°` : '0°–90°';
  }
  if (op === 'integers') {
    const val = fingersToDigit(fingers);
    return side === 'left' ? (val > 0 ? `−${val}` : '0') : val > 0 ? `+${val}` : '0';
  }
  if (op === 'calculus_derivative' || op === 'calculus_integral') {
    return side === 'left' ? `Pangkat ${up}` : `Koef ${up}`;
  }
  const canonical = fingersToDigit(fingers);
  if (side === 'left') {
    return canonical > 0 ? String(canonical * 10) : up > 0 ? `${up} jari` : '';
  }
  return canonical > 0 ? String(canonical) : up > 0 ? `${up} jari` : '';
}

export function Practice() {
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

  const [practiceLeft, setPracticeLeft] = useState<FingerArray>(
    () => defaultScratchPose(validOp).left,
  );
  const [practiceRight, setPracticeRight] = useState<FingerArray>(
    () => defaultScratchPose(validOp).right,
  );

  const [stepIndex, setStepIndex] = useState(0);
  const [isReviewPlaying, setIsReviewPlaying] = useState(false);
  const [reviewNonce, setReviewNonce] = useState(0);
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
  const suppressCleanupStopRef = useRef(false);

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
      const pose = defaultScratchPose(validOp);
      setPracticeLeft(pose.left);
      setPracticeRight(pose.right);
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

  const mistakeAnalysis = useMemo(() => {
    if (!answered) return null;
    return buildMistakeAnalysis(
      validOp,
      level.id,
      problem,
      solution,
      chosenText,
      correct,
      opDef?.templateKind,
    );
  }, [answered, validOp, level.id, problem, solution, chosenText, correct, opDef?.templateKind]);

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
      chosenAnswer: chosenText,
      isWrongAttempt: answered && !correct,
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
      chosenText,
      answered,
      correct,
    ],
  );

  // Synchronized post-answer Pembahasan animation + voice loop
  useEffect(() => {
    if (!answered || !isReviewPlaying) return;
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
        const delayMs = safeIdx === 0 ? 1100 : 1650;
        await new Promise<void>((r) => window.setTimeout(r, delayMs));
      }

      if (cancelled) return;
      if (safeIdx < solution.steps.length - 1) {
        setStepIndex((i) => Math.min(solution.steps.length - 1, i + 1));
      } else {
        setIsReviewPlaying(false);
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
  }, [answered, isReviewPlaying, safeIdx, autoGuide, solution.steps.length, reviewNonce, voiceMode, voicePace]);

  function resetRound(nextProblem: { a: number; b: number; variant?: string }, targetOp = validOp) {
    voiceDirector.stop();
    const pose = defaultScratchPose(targetOp);
    setPracticeLeft(pose.left);
    setPracticeRight(pose.right);
    setProblem(nextProblem);
    setStepIndex(0);
    setIsReviewPlaying(false);
    setAnswered(false);
    setGiven('');
    setChosenText('');
    setSaved(null);
    setTab('companion');
  }

  function loadProblem() {
    resetRound(generateProblem(level.id, validOp, extraOps));
  }

  function changeOp(op: Operation) {
    setOp(op);
    resetRound(generateProblem(level.id, op, extraOps), op);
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
    resetRound(generateProblem(id, nextOp, lvlExtras), nextOp);
  }

  function finalizeAnswer(isCorrect: boolean, numericVal: number | null, displayGiven: string) {
    const ms = Date.now() - startTime.current;
    const nextCorrectStreak = isCorrect ? streakCorrect + 1 : 0;
    const nextWrongStreak = isCorrect ? 0 : streakWrong + 1;
    const analysis = buildMistakeAnalysis(
      validOp,
      level.id,
      problem,
      solution,
      displayGiven,
      isCorrect,
      opDef?.templateKind,
    );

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
      chosenAnswer: displayGiven,
      isWrongAttempt: !isCorrect,
      sessionScore: {
        correct: score.correct + (isCorrect ? 1 : 0),
        total: score.total + 1,
      },
    };
    setReactionMsg(createPracticeReaction(nextCtx, isCorrect, displayGiven, analysis));

    if (!isCorrect) {
      // Open detailed Pembahasan & Trick immediately and animate from Step 1
      setTab('steps');
      setStepIndex(0);
      setIsReviewPlaying(true);
      setReviewNonce((n) => n + 1);
    }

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

  function toggleLeftFinger(idx: number) {
    setPracticeLeft((prev) => {
      const next: FingerArray = [...prev];
      next[idx] = !next[idx];
      return next;
    });
  }

  function toggleRightFinger(idx: number) {
    setPracticeRight((prev) => {
      const next: FingerArray = [...prev];
      next[idx] = !next[idx];
      return next;
    });
  }

  const showPreviewPoseBeforeAnswer = validOp === 'counting' || validOp === 'angle_classify';
  const interactiveScratchActive = !answered && !showPreviewPoseBeforeAnswer;
  const step: PoseStep | null = answered ? solution.steps[safeIdx] : null;
  const leftFingers = step
    ? step.left
    : showPreviewPoseBeforeAnswer
      ? lastStep.left
      : practiceLeft;
  const rightFingers = step
    ? step.right
    : showPreviewPoseBeforeAnswer
      ? lastStep.right
      : practiceRight;

  const labels = step
    ? getHandLabels(validOp, problem.a, problem.b, step, safeIdx)
    : validOp === 'angle_classify'
      ? { leftLabel: '', rightLabel: `${problem.a}°` }
      : showPreviewPoseBeforeAnswer
        ? { leftLabel: '', rightLabel: '' }
        : {
            leftLabel: formatScratchHand(validOp, practiceLeft, 'left'),
            rightLabel: formatScratchHand(validOp, practiceRight, 'right'),
          };

  const accuracy = score.total ? Math.round((score.correct / score.total) * 100) : 0;

  function speakCurrentStep() {
    if (isReviewPlaying) suppressCleanupStopRef.current = true;
    setIsReviewPlaying(false);
    const narration = orchestrateStepTutorial(agentContext, voicePace);
    voiceDirector.playNarration(narration, { voiceMode, pace: voicePace, cloudConfig });
  }

  function speakMistakeSummary() {
    if (!mistakeAnalysis) return;
    if (isReviewPlaying) suppressCleanupStopRef.current = true;
    setIsReviewPlaying(false);
    const text = `${mistakeAnalysis.headline}. ${mistakeAnalysis.diagnosis} ${mistakeAnalysis.memoryTrick} ${mistakeAnalysis.exampleSimilar}`;
    voiceDirector.speakPlain(text, 'raka', { voiceMode, pace: voicePace, cloudConfig });
  }

  function toggleReviewPlayback() {
    if (isReviewPlaying) {
      voiceDirector.stop();
      setIsReviewPlaying(false);
      return;
    }
    if (safeIdx >= solution.steps.length - 1) {
      setStepIndex(0);
    }
    setIsReviewPlaying(true);
    setReviewNonce((n) => n + 1);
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
                  ? `Tangan Kiri (Langkah ${safeIdx + 1}/${solution.steps.length})`
                  : showPreviewPoseBeforeAnswer
                    ? 'Tangan Kiri (Perhatikan Jari)'
                    : 'Tangan Kiri (Klik Jari)'
              }
              rightTitle={
                answered
                  ? `Tangan Kanan (Langkah ${safeIdx + 1}/${solution.steps.length})`
                  : showPreviewPoseBeforeAnswer
                    ? 'Tangan Kanan (Perhatikan Jari)'
                    : 'Tangan Kanan (Klik Jari)'
              }
              leftHighlight={step ? step.highlight === 'left' || step.highlight === 'both' : false}
              rightHighlight={step ? step.highlight === 'right' || step.highlight === 'both' : false}
              interactive={interactiveScratchActive}
              onToggleLeftFinger={toggleLeftFinger}
              onToggleRightFinger={toggleRightFinger}
            />
          </div>

          {/* Interactive Finger Pad Quick Bar (syncs live with 3D fingers!) */}
          {interactiveScratchActive && (
            <div className="mt-3 rounded-xl border border-cyan-400/20 bg-slate-950/60 p-2.5 text-[11px]">
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-cyan-200">
                  🖐️ Alat Bantu Jari Interaktif — klik jari 3D di atas atau tombol cepat:
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setPracticeLeft([...OPEN_FIVE]);
                      setPracticeRight([...OPEN_FIVE]);
                    }}
                    className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-medium text-slate-200 transition hover:bg-white/20"
                  >
                    🖐️ Buka Semua
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPracticeLeft([...FIST]);
                      setPracticeRight([...FIST]);
                    }}
                    className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-medium text-slate-200 transition hover:bg-white/20"
                  >
                    ✊ Kepal Semua
                  </button>
                </div>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="flex flex-wrap items-center gap-1">
                  <span className="mr-1 font-semibold text-slate-400">Kiri:</span>
                  {FINGER_SHORT.map((name, i) => (
                    <button
                      key={`l-${name}`}
                      type="button"
                      onClick={() => toggleLeftFinger(i)}
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-medium transition ${
                        practiceLeft[i]
                          ? 'bg-amber-500/25 text-amber-200 ring-1 ring-amber-400/50'
                          : 'bg-white/5 text-slate-400 hover:bg-white/10'
                      }`}
                    >
                      {name}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  <span className="mr-1 font-semibold text-slate-400">Kanan:</span>
                  {FINGER_SHORT.map((name, i) => (
                    <button
                      key={`r-${name}`}
                      type="button"
                      onClick={() => toggleRightFinger(i)}
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-medium transition ${
                        practiceRight[i]
                          ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/50'
                          : 'bg-white/5 text-slate-400 hover:bg-white/10'
                      }`}
                    >
                      {name}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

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

              {step && (
                <div className="rounded-xl border border-amber-400/25 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-50">
                  <span className="mr-1.5 font-bold text-amber-300">
                    Langkah {safeIdx + 1}/{solution.steps.length}:
                  </span>
                  {step.text}
                </div>
              )}

              {!correct && mistakeAnalysis && (
                <div className="space-y-2 rounded-xl border border-rose-400/30 bg-rose-500/10 p-3 text-xs text-slate-100">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-rose-200">
                      🔍 Penjelasan Kesalahan &amp; Trik Mengingat
                    </span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={speakMistakeSummary}
                        className="rounded-md border border-white/15 bg-white/10 px-2 py-1 text-[11px] font-semibold text-white hover:bg-white/20"
                      >
                        🔊 Dengarkan Trik
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setTab('steps');
                          toggleReviewPlayback();
                        }}
                        className="rounded-md bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-400"
                      >
                        {isReviewPlaying ? '⏸ Jeda 3D' : '▶ Putar Pembahasan 3D'}
                      </button>
                    </div>
                  </div>
                  <p className="leading-relaxed text-rose-50">{mistakeAnalysis.diagnosis}</p>
                  <p className="rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-2.5 py-1.5 leading-relaxed text-cyan-100">
                    <strong className="text-cyan-200">💡 Trik Serupa: </strong>
                    {mistakeAnalysis.memoryTrick}
                  </p>
                </div>
              )}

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

        {/* Multi-Agent AI Companion + Detailed Pembahasan & Tricks */}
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
              📋 Pembahasan &amp; Trik ({solution.steps.length})
            </button>
          </div>

          <div className="flex-1">
            {tab === 'companion' ? (
              <AICompanionPanel
                context={agentContext}
                externalMessage={reactionMsg}
                externalAutoVoice={isReviewPlaying}
                suppressAutoGuide={!answered}
              />
            ) : answered ? (
              <StepPanel
                steps={solution.steps}
                current={safeIdx}
                onSelect={(idx) => {
                  if (isReviewPlaying && autoGuide) suppressCleanupStopRef.current = true;
                  setIsReviewPlaying(false);
                  setStepIndex(idx);
                  if (autoGuide) {
                    const targetStep = solution.steps[idx];
                    const ctx: AgentContext = { ...agentContext, stepIndex: idx, step: targetStep };
                    const narration = orchestrateStepTutorial(ctx, voicePace);
                    voiceDirector.playNarration(narration, { voiceMode, pace: voicePace, cloudConfig });
                  } else {
                    voiceDirector.stop();
                  }
                }}
                onSpeakCurrent={speakCurrentStep}
                onSpeakAnalysis={speakMistakeSummary}
                analysis={mistakeAnalysis}
                isWrong={!correct}
                isAutoPlaying={isReviewPlaying}
                onToggleAutoPlay={toggleReviewPlayback}
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center text-center text-slate-400">
                <div className="text-4xl">🖐️</div>
                <p className="mt-3 text-sm leading-relaxed">
                  Gunakan jari 3D interaktif di sebelah kiri (klik langsung jari untuk menekuk atau
                  membuka) untuk membantumu menghitung, lalu isi jawabanmu!
                </p>
                <p className="mt-2 text-xs text-slate-500">
                  Setelah memeriksa jawaban, pembahasan langkah demi langkah serta trik cepatnya akan
                  muncul lengkap di sini.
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
          resetRound(generateProblem(targetLvl, mod.slug, [moduleToOperationDef(mod)]), mod.slug);
        }}
      />
    </div>
  );
}
