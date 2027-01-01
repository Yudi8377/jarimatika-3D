import type { Operation } from '../jarimatika';
import type { AgentContext, DiagnosticReport } from './types';

export function getLevelStudioClip(levelId: string): string {
  switch (levelId) {
    case 'paud':
      return '/audio/nara-level-paud.mp3';
    case 'sd':
      return '/audio/nara-level-sd.mp3';
    case 'smp':
    case 'sma':
      return '/audio/nara-level-smp-sma.mp3';
    default:
      return '/audio/nara-level-umum.mp3';
  }
}

export function getMethodStudioClip(opId: Operation): string {
  switch (opId) {
    case 'multiplication':
    case 'division':
      return '/audio/raka-method-mult6-10.mp3';
    case 'multiplication_11_15':
    case 'multiplication_16_20':
      return '/audio/raka-method-mult11-20.mp3';
    case 'trig_finger':
    case 'ai_radian_deg':
      return '/audio/raka-method-trig.mp3';
    case 'calculus_derivative':
    case 'calculus_integral':
    case 'ai_limit_poly':
      return '/audio/raka-method-calculus.mp3';
    case 'integers':
    case 'power_root':
    case 'linear_algebra':
    case 'angle_geometry':
    case 'exponent_log':
    case 'ai_arith_seq':
    case 'ai_factorial_perm':
      return '/audio/raka-method-smp.mp3';
    case 'kpk_fpb':
    case 'fraction_percent':
    case 'angle_classify':
    case 'ai_percent_discount':
    case 'mixed_expression':
      return '/audio/raka-method-sd-lanjutan.mp3';
    case 'jarimatika_advanced':
      return '/audio/raka-method-mult11-20.mp3';
    case 'binary_finger':
    case 'divisibility_mental':
      return '/audio/raka-method-smp.mp3';
    default:
      return '/audio/raka-method-satuan.mp3';
  }
}

export function runCurriculumAgent(ctx: AgentContext): DiagnosticReport {
  const opRows = ctx.progressHistory.filter((r) => r.operation === ctx.opId);
  const recentRows = opRows.slice(0, 12);
  const totalAttempts = opRows.length;
  const recentAccuracy =
    recentRows.length > 0
      ? Math.round((recentRows.filter((r) => r.correct).length / recentRows.length) * 100)
      : null;

  let pace: DiagnosticReport['pace'] = 'steady';
  if (ctx.levelId === 'paud' || ctx.streakWrong >= 2 || (recentAccuracy !== null && recentAccuracy < 60)) {
    pace = 'gentle';
  } else if (
    (ctx.levelId === 'sma' || ctx.levelId === 'umum') &&
    ctx.streakCorrect >= 3 &&
    (recentAccuracy === null || recentAccuracy >= 85)
  ) {
    pace = 'challenging';
  }

  let advice = 'Tempo belajar stabil. Ikuti jeda antar langkah dengan tenang.';
  if (pace === 'gentle') {
    advice =
      ctx.levelId === 'paud'
        ? 'Mode ekstra lembut untuk PAUD/TK: jeda panjang dan kalimat sederhana.'
        : 'Tempo diperlambat agar konsep formasi jari lebih mudah diserap tanpa terburu-buru.';
  } else if (pace === 'challenging') {
    advice = 'Penguasaanmu sangat baik! Coba fokus pada kecepatan melihat pola jari.';
  }

  return {
    pace,
    recentAccuracy,
    totalAttempts,
    streakWrong: ctx.streakWrong,
    streakCorrect: ctx.streakCorrect,
    advice,
    recommendedStudioClip: getLevelStudioClip(ctx.levelId),
  };
}
