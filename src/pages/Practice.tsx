import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppStore } from '../store/useAppStore';
import {
  LEVELS,
  PUBLIC_BASIC_OPERATIONS,
  getLevel,
  getOperation,
  generateProblem,
  type OperationDef,
} from '../lib/levels';
import {
  solve,
  formatProblem,
  getHandLabels,
  formatFingerPadLabel,
  type FingerArray,
  type Operation,
  type PoseStep,
} from '../lib/jarimatika';
import { Scene3D } from '../components/Scene3D';
import { StepPanel } from '../components/StepPanel';
import { AICompanionPanel } from '../components/AICompanionPanel';
import { CurriculumUpdaterModal } from '../components/CurriculumUpdaterModal';
import {
  useSession,
  saveProgress,
  fetchProgress,
  fetchProfile,
  fetchActiveUserLicense,
  type ProgressRow,
  type Profile,
} from '../lib/auth';
import { resolveApkLevelScope, type ScopedLicenseInfo } from '../lib/levelScope';
import { loadGuestProgress, saveGuestProgress } from '../lib/guestProgress';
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

function getPracticeHandTitles(
  opId: Operation,
  stepIndex: number,
  result: number,
  totalSteps: number,
  opDef?: OperationDef,
): { leftTitle: string; rightTitle: string } {
  const suffix = `(${stepIndex + 1}/${totalSteps})`;
  if (opDef?.templateKind) {
    switch (opDef.templateKind) {
      case 'limit_poly':
        return stepIndex <= 1
          ? { leftTitle: `Tangan Kiri · Koefisien b ${suffix}`, rightTitle: `Tangan Kanan · Nilai x ${suffix}` }
          : { leftTitle: `Tangan Kiri · Puluhan ${suffix}`, rightTitle: `Tangan Kanan · Satuan ${suffix}` };
      case 'factorial_perm':
        return stepIndex <= 1
          ? { leftTitle: `Tangan Kiri · Puluhan ${suffix}`, rightTitle: `Tangan Kanan · Faktor n ${suffix}` }
          : { leftTitle: `Tangan Kiri · Puluhan ${suffix}`, rightTitle: `Tangan Kanan · Satuan ${suffix}` };
      case 'arith_seq':
        return stepIndex <= 1
          ? { leftTitle: `Tangan Kiri · Suku a ${suffix}`, rightTitle: `Tangan Kanan · Beda b ${suffix}` }
          : { leftTitle: `Tangan Kiri · Puluhan ${suffix}`, rightTitle: `Tangan Kanan · Satuan ${suffix}` };
      case 'radian_deg':
        return { leftTitle: `Tangan Kiri · Puluhan ° ${suffix}`, rightTitle: `Tangan Kanan · Satuan ° ${suffix}` };
      case 'percent_discount':
        return stepIndex === 1
          ? { leftTitle: `Tangan Kiri · Harga Awal ${suffix}`, rightTitle: `Tangan Kanan · Diskon % ${suffix}` }
          : { leftTitle: `Tangan Kiri · Puluhan ${suffix}`, rightTitle: `Tangan Kanan · Satuan ${suffix}` };
      case 'mixed_expression':
        return { leftTitle: `Tangan Kiri · Bertanda ${suffix}`, rightTitle: `Tangan Kanan · Nilai ${suffix}` };
      case 'jarimatika_advanced':
        return { leftTitle: `Tangan Kiri · Basis ${suffix}`, rightTitle: `Tangan Kanan · Satuan ${suffix}` };
      case 'binary_finger':
        return { leftTitle: `Tangan Kiri · Bit 512..32 ${suffix}`, rightTitle: `Tangan Kanan · Bit 16..1 ${suffix}` };
      case 'divisibility_mental':
        return { leftTitle: `Tangan Kiri · Bagi ${suffix}`, rightTitle: `Tangan Kanan · Hasil ${suffix}` };
    }
  }
  switch (opId) {
    case 'calculus_derivative':
      if (stepIndex >= 3 && result >= 10) {
        return { leftTitle: `Tangan Kiri · Puluhan ${suffix}`, rightTitle: `Tangan Kanan · Satuan ${suffix}` };
      }
      return { leftTitle: `Tangan Kiri · Pangkat n ${suffix}`, rightTitle: `Tangan Kanan · Koefisien a ${suffix}` };
    case 'calculus_integral':
      return { leftTitle: `Tangan Kiri · Pangkat n ${suffix}`, rightTitle: `Tangan Kanan · Koefisien ${suffix}` };
    case 'trig_finger':
      return { leftTitle: `Tangan Kiri · Sudut 0°–90° ${suffix}`, rightTitle: `Tangan Kanan · Jari Rumus ${suffix}` };
    case 'integers':
      return { leftTitle: `Tangan Kiri · Negatif (−) ${suffix}`, rightTitle: `Tangan Kanan · Positif (+) ${suffix}` };
    case 'division':
      return { leftTitle: `Tangan Kiri · Hasil ${suffix}`, rightTitle: `Tangan Kanan · Pembagi ${suffix}` };
    case 'multiplication':
    case 'multiplication_11_15':
    case 'multiplication_16_20':
      return { leftTitle: `Tangan Kiri · Bilangan 1 ${suffix}`, rightTitle: `Tangan Kanan · Bilangan 2 ${suffix}` };
    case 'angle_classify':
      return { leftTitle: `Tangan Kiri · Pembanding ${suffix}`, rightTitle: `Tangan Kanan · Bentuk Sudut ${suffix}` };
    default:
      return { leftTitle: `Tangan Kiri · Puluhan ${suffix}`, rightTitle: `Tangan Kanan · Satuan ${suffix}` };
  }
}

export function Practice() {
  const levelId = useAppStore((s) => s.levelId);
  const opId = useAppStore((s) => s.opId);
  const autoGuide = useAppStore((s) => s.autoGuide);
  const voiceMode = useAppStore((s) => s.voiceMode);
  const voicePace = useAppStore((s) => s.voicePace);
  const cloudConfig = useAppStore((s) => s.cloudConfig);
  const dynamicModules = useAppStore((s) => s.dynamicModules);
  const knowledgeBase = useAppStore((s) => s.knowledgeBase);
  const syncDynamicModules = useAppStore((s) => s.syncDynamicModules);
  const setLevel = useAppStore((s) => s.setLevel);
  const setOp = useAppStore((s) => s.setOp);
  const { user } = useSession();
  const isPublicMode = !user;
  const [profile, setProfile] = useState<Profile | null>(null);
  const [activeLicense, setActiveLicense] = useState<ScopedLicenseInfo | null>(null);

  const levelScope = useMemo(
    () => resolveApkLevelScope(profile, activeLicense),
    [profile, activeLicense],
  );
  const scopedLevels = useMemo(() => {
    if (isPublicMode || !levelScope.allowedLevels.length) return [];
    return LEVELS.filter((l) =>
      levelScope.allowedLevels.includes(l.id as (typeof levelScope.allowedLevels)[number]),
    );
  }, [isPublicMode, levelScope.allowedLevels]);

  const effectiveLevelId = useMemo(() => {
    if (isPublicMode) return 'sd';
    if (
      levelScope.allowedLevels.length > 0 &&
      !levelScope.allowedLevels.includes(levelId as (typeof levelScope.allowedLevels)[number])
    ) {
      return levelScope.primaryLevel;
    }
    return levelId;
  }, [isPublicMode, levelScope, levelId]);

  const level = getLevel(effectiveLevelId) ?? LEVELS[1];
  const extraOps: OperationDef[] = useMemo(
    () =>
      isPublicMode
        ? PUBLIC_BASIC_OPERATIONS
        : dynamicModules
            .filter((m) => m.levelIds.includes(level.id))
            .map(moduleToOperationDef),
    [isPublicMode, dynamicModules, level.id],
  );
  const allOperations: OperationDef[] = useMemo(
    () => (isPublicMode ? PUBLIC_BASIC_OPERATIONS : [...level.operations, ...extraOps]),
    [isPublicMode, level.operations, extraOps],
  );

  const validOp: Operation = allOperations.some((o) => o.id === opId)
    ? opId
    : isPublicMode
      ? 'counting'
      : allOperations[0].id;
  const opDef = isPublicMode
    ? PUBLIC_BASIC_OPERATIONS.find((o) => o.id === validOp) ?? getOperation(level.id, validOp, extraOps)
    : getOperation(level.id, validOp, extraOps);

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
  const [showRuleHint, setShowRuleHint] = useState(false);
  const [tab, setTab] = useState<'companion' | 'steps'>('companion');
  const [updaterOpen, setUpdaterOpen] = useState(false);
  const startTime = useRef<number>(Date.now());
  const inputRef = useRef<HTMLInputElement | null>(null);
  const suppressCleanupStopRef = useRef(false);

  useEffect(() => {
    syncDynamicModules();
  }, [syncDynamicModules]);

  useEffect(() => {
    if (!user) {
      setProfile(null);
      setActiveLicense(null);
      setProgressHistory(loadGuestProgress());
      setUserName(null);
      return;
    }
    let active = true;
    fetchProgress(user.id).then((rows) => active && setProgressHistory(rows));
    fetchProfile(user.id).then(async (p) => {
      if (!active) return;
      setProfile(p);
      setUserName(p?.display_name ?? null);
      if (p) {
        const lic = await fetchActiveUserLicense(p, user.email);
        if (!active) return;
        setActiveLicense(lic);
        const scope = resolveApkLevelScope(p, lic);
        if (!scope.allowedLevels.includes(useAppStore.getState().levelId as (typeof scope.allowedLevels)[number])) {
          setLevel(scope.primaryLevel);
        }
      }
    });
    return () => {
      active = false;
    };
  }, [user, setLevel]);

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
      problem: { ...problem, templateKind: opDef?.templateKind },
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
      knowledgeEntries: knowledgeBase,
    }),
    [
      level.id,
      level.name,
      validOp,
      problem,
      opDef?.templateKind,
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
      knowledgeBase,
    ],
  );

  // Synchronized post-answer Pembahasan animation + voice loop (settle 3D pose first!)
  useEffect(() => {
    if (!answered || !isReviewPlaying) return;
    let cancelled = false;
    const startStopSeq = voiceDirector.getStopSeq();

    const runStep = async () => {
      if (autoGuide) {
        await new Promise<void>((r) => window.setTimeout(r, 260));
        if (cancelled || voiceDirector.getStopSeq() !== startStopSeq) return;
        const narration = orchestrateStepTutorial(agentContext, voicePace);
        await voiceDirector.playNarration(narration, {
          voiceMode,
          pace: voicePace,
          cloudConfig,
          preferStudioClip: false,
        });
        if (cancelled || voiceDirector.getStopSeq() !== startStopSeq) return;
        const afterVoiceMs = voicePace === 'slow' ? 520 : voicePace === 'normal' ? 240 : 360;
        await new Promise<void>((r) => window.setTimeout(r, afterVoiceMs));
      } else {
        const delayMs = safeIdx === 0 ? 1100 : 1650;
        await new Promise<void>((r) => window.setTimeout(r, delayMs));
      }

      if (cancelled || voiceDirector.getStopSeq() !== startStopSeq) return;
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
  }, [answered, isReviewPlaying, safeIdx, autoGuide, solution.steps.length, reviewNonce, voiceMode, voicePace, cloudConfig]);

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
    setReactionMsg(null);
    setTab('companion');
  }

  function loadProblem() {
    resetRound(generateProblem(level.id, validOp, extraOps));
    window.setTimeout(() => inputRef.current?.focus(), 30);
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
    } else {
      const updated = saveGuestProgress({
        level: level.id,
        operation: validOp,
        problem: solution.answerType === 'choice' ? `${problemText} [${displayGiven}]` : problemText,
        given_answer: numericVal,
        correct: isCorrect,
        answer_ms: ms,
      });
      setProgressHistory(updated);
      setSaved(true);
    }
  }

  function submitNumeric() {
    const cleaned = given.trim().replace(/[−–—]/g, '-').replace(',', '.');
    if (!cleaned) return;
    let parsed: number = NaN;
    const fracMatch = cleaned.match(/^(-?\d+(?:\.\d+)?)\s*\/\s*(-?\d+(?:\.\d+)?)$/);
    if (fracMatch) {
      const den = Number(fracMatch[2]);
      if (den !== 0) parsed = Number(fracMatch[1]) / den;
    } else {
      parsed = Number(cleaned);
    }
    if (!Number.isFinite(parsed)) return;
    const ans = Object.is(parsed, -0) ? 0 : Number(parsed.toFixed(4));
    const isCorrect = Math.abs(ans - solution.result) < 1e-3;
    finalizeAnswer(isCorrect, ans, cleaned.replace('.', ','));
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
            leftLabel: formatFingerPadLabel(validOp, practiceLeft, 'left'),
            rightLabel: formatFingerPadLabel(validOp, practiceRight, 'right'),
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
      {/* Public Basic Practice Header vs Full Account Level Selectors */}
      {isPublicMode ? (
        <div className="onetel-card mb-5 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-[#009988]/20 px-3 py-1 text-[11px] font-semibold text-[#5eead4]">
                🎯 Latihan Dasar Umum · Gratis Tanpa Akun
              </span>
              <h1 className="mt-2.5 text-2xl font-extrabold text-white sm:text-3xl">
                Coba Latihan Dasar Jarimatika 3D
              </h1>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-neutral-300 sm:text-sm">
                Uji pemahaman dasar berhitung jari (Angka 1–99, Tambah, Kurang, &amp; Perkalian
                6–10). Latihan lengkap lintas jenjang pendidikan serta penyimpanan progres cloud
                tersedia untuk pengguna berakun dan sekolah mitra.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to="/auth?mode=signup" className="onetel-btn-magenta px-5 py-2.5">
                Simpan Progres &amp; Buka Semua
              </Link>
              <Link
                to="/learn"
                className="rounded-full bg-white/[0.08] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#009988]"
              >
                ← Belajar Dasar Dulu
              </Link>
            </div>
          </div>
        </div>
      ) : (
        <div className="mb-4 space-y-2.5">
          {levelScope.subscriptionExpired && (
            <div className="rounded-xl border border-amber-400/40 bg-amber-500/15 px-3.5 py-2 text-xs text-amber-100">
              ⚠️ <b>Langganan Sekolah Berakhir/Nonaktif:</b> {levelScope.subscriptionReason}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            {scopedLevels.length > 1 ? (
              <div className="flex flex-wrap gap-2">
                {scopedLevels.map((l) => (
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
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-bold text-white ${ACCENT[level.accent]}`}
                >
                  {level.emoji} Fokus Jenjang: {level.name} ({level.fase})
                </span>
                {levelScope.mode === 'personal' && (
                  <Link
                    to="/profile"
                    className="rounded-lg bg-white/5 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-white/10 hover:text-white"
                  >
                    ⚙️ Ubah di Profil
                  </Link>
                )}
              </div>
            )}

            {(profile?.role === 'teacher' ||
              profile?.role === 'school_admin' ||
              profile?.role === 'enterprise_admin' ||
              profile?.role === 'admin') && (
              <button
                onClick={() => setUpdaterOpen(true)}
                className="rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25"
              >
                🔄 Update Kurikulum AI
              </button>
            )}
          </div>
        </div>
      )}

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="text-sm text-slate-400">
          {isPublicMode ? 'Latihan Dasar:' : 'Operasi:'}
        </span>
        {allOperations.map((op) => (
          <button
            key={op.id}
            onClick={() => changeOp(op.id)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition sm:text-sm ${
              op.id === validOp
                ? 'bg-[#009988] text-white'
                : op.addedByAgent && !isPublicMode
                  ? 'border border-cyan-400/30 bg-cyan-500/10 text-cyan-100 hover:bg-cyan-500/20'
                  : 'bg-white/[0.06] text-slate-200 hover:bg-white/[0.12]'
            }`}
          >
            {op.symbol} {op.label}
          </button>
        ))}
        <span className="ml-auto rounded-full bg-white/[0.07] px-3.5 py-1.5 text-xs font-semibold text-slate-200">
          Skor: {score.correct}/{score.total} ({accuracy}%)
        </span>
      </div>

      {opDef && (
        <div className="mb-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <span>
              <span className="mr-2 rounded bg-white/10 px-1.5 py-0.5 text-[11px] font-semibold text-slate-200">
                {opDef.fase} · {opDef.category}
              </span>
              {!isPublicMode && level.grade}
            </span>
            <button
              type="button"
              onClick={() => setShowRuleHint((v) => !v)}
              className="rounded-lg border border-amber-400/35 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-200 transition hover:bg-amber-500/20"
            >
              {showRuleHint ? '💡 Sembunyikan Aturan Jari' : '💡 Lihat Aturan Jari'}
            </button>
          </div>
          {showRuleHint && (
            <div className="mt-2 rounded-xl border border-amber-400/25 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-100">
              <strong className="text-amber-300">Aturan Metode {opDef.label}: </strong>
              {opDef.hint}
            </div>
          )}
        </div>
      )}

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

          {(() => {
            const postTitles = getPracticeHandTitles(
              validOp,
              safeIdx,
              solution.result,
              solution.steps.length,
              opDef,
            );
            return (
              <div className="scene-canvas h-[360px] border border-white/10 bg-black/20">
                <Scene3D
                  left={leftFingers}
                  right={rightFingers}
                  leftLabel={labels.leftLabel}
                  rightLabel={labels.rightLabel}
                  leftTitle={
                    answered
                      ? postTitles.leftTitle
                      : showPreviewPoseBeforeAnswer
                        ? 'Tangan Kiri (Perhatikan Jari)'
                        : 'Tangan Kiri (Klik Jari)'
                  }
                  rightTitle={
                    answered
                      ? postTitles.rightTitle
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
            );
          })()}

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
                  ref={inputRef}
                  type="text"
                  inputMode="decimal"
                  value={given}
                  onChange={(e) => setGiven(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && submitNumeric()}
                  placeholder="Tulis jawaban (cth: 42 atau -55,6)…"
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

              {correct && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-400/20 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-100">
                  <span>Ingin melihat ulang gerakan jari &amp; pembahasan 3D-nya?</span>
                  <button
                    type="button"
                    onClick={() => {
                      setTab('steps');
                      setStepIndex(0);
                      setIsReviewPlaying(true);
                      setReviewNonce((n) => n + 1);
                    }}
                    className="rounded-md bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 transition hover:bg-emerald-400"
                  >
                    {isReviewPlaying ? '⏸ Jeda 3D' : '▶ Putar Pembahasan 3D'}
                  </button>
                </div>
              )}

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
        <div className="onetel-card flex flex-col rounded-2xl p-4 lg:max-h-[700px]">
          <div className="mb-3 flex shrink-0 rounded-full bg-white/[0.05] p-1 text-xs font-semibold">
            <button
              onClick={() => setTab('companion')}
              className={`flex-1 rounded-full py-2 transition ${
                tab === 'companion' ? 'bg-[#d54ab6] text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              {isPublicMode ? '🌿 Panduan Kak Nara' : '✨ AI Companion'}
            </button>
            <button
              onClick={() => setTab('steps')}
              className={`flex-1 rounded-full py-2 transition ${
                tab === 'steps' ? 'bg-[#ffa500] text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              📋 Pembahasan &amp; Trik ({solution.steps.length})
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
            {tab === 'companion' ? (
              isPublicMode ? (
                <div className="space-y-4 p-1 text-xs">
                  <div className="rounded-2xl bg-white/[0.04] p-4">
                    <span className="font-bold text-[#5eead4]">
                      🌿 Kak Nara · Pendamping Latihan Dasar
                    </span>
                    <p className="mt-2 leading-relaxed text-neutral-200">
                      {reactionMsg
                        ? reactionMsg.text
                        : 'Coba hitung menggunakan tangan 3D di sebelah kiri, lalu masukkan jawabanmu. Setelah memeriksa jawaban, pembahasan langkah jari 3D akan langsung terbuka.'}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          void voiceDirector.speakPlain(
                            reactionMsg?.text ||
                              'Ayo coba hitung pelan-pelan memakai jari tangan tiga dimensi di sebelah kiri, lalu periksa jawabanmu!',
                            'nara',
                            { voiceMode, pace: voicePace, cloudConfig },
                          );
                        }}
                        className="rounded-full bg-[#009988] px-3.5 py-1.5 font-semibold text-white transition hover:brightness-110"
                      >
                        🎙️ Dengar Bimbingan
                      </button>
                      {answered && (
                        <button
                          type="button"
                          onClick={() => {
                            setTab('steps');
                            toggleReviewPlayback();
                          }}
                          className="rounded-full bg-[#ffa500] px-3.5 py-1.5 font-semibold text-slate-950 transition hover:brightness-110"
                        >
                          ▶ Putar Pembahasan 3D
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#d54ab6]/30 bg-[#d54ab6]/[0.07] p-4">
                    <p className="font-bold text-white">
                      Buka Latihan Lengkap Lintas Jenjang &amp; Rapor Nilai
                    </p>
                    <p className="mt-1.5 leading-relaxed text-neutral-300">
                      Masuk dengan akun belajar atau akun sekolah untuk membuka seluruh latihan
                      berjenjang, pendamping AI adaptif, serta menyimpan riwayat akurasi ke cloud
                      secara permanen.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Link to="/auth?mode=signup" className="onetel-btn-magenta px-4 py-2">
                        Daftar Akun Gratis
                      </Link>
                      <Link
                        to="/profile"
                        className="rounded-full bg-white/[0.08] px-4 py-2 font-semibold text-white hover:bg-[#009988]"
                      >
                        Lihat Progres Sesi
                      </Link>
                    </div>
                  </div>
                </div>
              ) : (
                <AICompanionPanel
                  context={agentContext}
                  externalMessage={reactionMsg}
                  externalAutoVoice={isReviewPlaying}
                  suppressAutoGuide={!answered || !isReviewPlaying}
                  onStopPlayback={() => setIsReviewPlaying(false)}
                />
              )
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
              <div className="flex h-full flex-col items-center justify-center p-4 text-center text-slate-400">
                <div className="text-4xl">🖐️</div>
                <p className="mt-3 text-sm leading-relaxed">
                  {showPreviewPoseBeforeAnswer
                    ? 'Amati formasi jari 3D di sebelah kiri dengan saksama, lalu pilih atau tulis jawabanmu!'
                    : 'Gunakan jari 3D interaktif di sebelah kiri (klik langsung jari untuk menekuk atau membuka) untuk membantumu menghitung, lalu isi jawabanmu!'}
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

      {!isPublicMode && (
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
      )}
    </div>
  );
}
