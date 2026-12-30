import type { DiagnosticReport, SpeechSegment, VoicePace } from './types';

/**
 * Normalize mathematical symbols and shorthand into natural spoken Indonesian
 * so neither neural TTS nor fallback synthesis reads raw punctuation or symbols.
 */
export function normalizeIndonesianMathSpeech(raw: string): string {
  return raw
    .replace(/Jarimatika\s*3D/gi, 'Jarimatika tiga D')
    .replace(/PAUD\s*\/\s*TK/gi, 'PAUD dan TK')
    .replace(/(\d+)\s*[–-]\s*(\d+)/g, '$1 sampai $2')
    .replace(/\(\s*(\d+)\s*[−-]\s*(\d+)\s*\)/g, ', yaitu $1 dikurangi $2,')
    .replace(/\(\s*(\d+)\s*\+\s*(\d+)\s*\)/g, ', yaitu $1 ditambah $2,')
    .replace(/(\d+)\s*×\s*(\d+)/g, '$1 dikali $2')
    .replace(/(\d+)\s*÷\s*(\d+)/g, '$1 dibagi $2')
    .replace(/(\d+)\s*[−-]\s*(\d+)/g, '$1 dikurangi $2')
    .replace(/(\d+)\s*\+\s*(\d+)/g, '$1 ditambah $2')
    .replace(/×/g, ' dikali ')
    .replace(/÷/g, ' dibagi ')
    .replace(/−/g, ' dikurangi ')
    .replace(/\+/g, ' ditambah ')
    .replace(/=/g, ', sama dengan ')
    .replace(/→/g, ', menjadi ')
    .replace(/[()]/g, ', ')
    .replace(/\s*—\s*/g, '. ')
    .replace(/\s*:\s*/g, '. ')
    .replace(/\s+/g, ' ')
    .replace(/,\s*,+/g, ',')
    .trim();
}

/**
 * Split natural Indonesian text into breath-sized clauses with calibrated silent
 * pauses and subtle pitch/rate contours for calm, guiding prosody.
 */
export function buildProsodySegments(
  text: string,
  pace: VoicePace = 'calm',
  diagnosticPace: DiagnosticReport['pace'] = 'steady',
): SpeechSegment[] {
  const spoken = normalizeIndonesianMathSpeech(text);
  if (!spoken) return [];

  const paceMultiplier = pace === 'slow' ? 0.88 : pace === 'normal' ? 1.04 : 0.96;
  const pauseMultiplier =
    diagnosticPace === 'gentle' || pace === 'slow' ? 1.35 : pace === 'normal' ? 0.85 : 1.05;

  // Break into sentence chunks first, keeping punctuation
  const sentences = spoken
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const rawClauses: Array<{ text: string; isSentenceEnd: boolean }> = [];

  for (const sentence of sentences) {
    const words = sentence.split(/\s+/);
    if (words.length <= 10) {
      rawClauses.push({ text: sentence, isSentenceEnd: true });
      continue;
    }

    // Split longer sentences at commas/ellipsis into gentle breath groups
    const subParts = sentence
      .split(/(?<=[,;…])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);

    subParts.forEach((part, idx) => {
      rawClauses.push({
        text: part,
        isSentenceEnd: idx === subParts.length - 1,
      });
    });
  }

  return rawClauses.map((clause, idx) => {
    const isFirst = idx === 0;
    const isLast = idx === rawClauses.length - 1;
    const hasNumber = /\d/.test(clause.text);

    // Subtle intonation arc: gentle lift at start, steady on numbers, soft cadence at end
    const pitchScale = isFirst ? 1.03 : isLast ? 0.96 : hasNumber ? 1.0 : 1.01;
    const rateScale = (hasNumber ? 0.9 : isLast ? 0.94 : 0.97) * paceMultiplier;

    const basePause = clause.isSentenceEnd ? 380 : 210;
    const pauseAfterMs = isLast ? 120 : Math.round(basePause * pauseMultiplier);

    return {
      text: clause.text,
      pauseAfterMs,
      rateScale,
      pitchScale,
    };
  });
}
