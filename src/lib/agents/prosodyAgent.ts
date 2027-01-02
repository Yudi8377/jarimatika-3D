import type { DiagnosticReport, SpeechSegment, VoicePace } from './types';

const SUPERSCRIPT_DECODE: Record<string, string> = {
  '⁰': '0',
  '¹': '1',
  '²': '2',
  '³': '3',
  '⁴': '4',
  '⁵': '5',
  '⁶': '6',
  '⁷': '7',
  '⁸': '8',
  '⁹': '9',
  '⁺': ' plus ',
  '⁻': ' minus ',
  'ⁿ': 'n',
};

function decodeSuperscript(sup: string): string {
  return sup
    .split('')
    .map((c) => SUPERSCRIPT_DECODE[c] ?? c)
    .join('')
    .trim();
}

/**
 * Remove all punctuation and non-alphanumeric characters for TTS playback
 * so speech synthesis engines never read ".", ",", ":", ";", "-", quotes, etc. aloud.
 */
export function sanitizeSpeechForTTS(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/([a-zA-Z]+)[–-]([a-zA-Z0-9]+)/g, '$1 $2')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Normalize mathematical symbols and shorthand into natural spoken Indonesian
 * so neither neural TTS nor fallback synthesis reads raw punctuation or symbols.
 */
export function normalizeIndonesianMathSpeech(raw: string): string {
  if (!raw) return '';
  return (
    raw
      .replace(/Jarimatika\s*3D/gi, 'Jarimatika tiga D')
      .replace(/PAUD\s*\/\s*TK/gi, 'PAUD dan TK')
      .replace(/\bs\.d\./gi, 'sampai dengan')
      .replace(/\bdll\./gi, 'dan lain lain')
      .replace(/\bdsb\./gi, 'dan sebagainya')
      .replace(/\bsin\s*\/\s*cos/gi, 'sinus dan kosinus')
      // Calculus, limit & logarithm notation first
      .replace(/\bturunan\s*\(?\s*f'\(([^)]+)\)\s*\)?/gi, 'turunan f aksen $1')
      .replace(/f'\(([^)]+)\)/gi, 'turunan f aksen $1')
      .replace(/f\(([^)]+)\)/gi, 'fungsi f $1')
      .replace(/\blim\s+x\s*→\s*(\d+)(?:\s+dari)?/gi, 'limit x mendekati $1 dari')
      .replace(/\bintegral\s*∫\s*/gi, 'integral ')
      .replace(/∫\s*/g, 'integral ')
      .replace(/\bdx\b/gi, 'd x')
      .replace(/\+\s*C\b/g, ' ditambah konstanta C')
      .replace(/\blogaritma\s+([⁰¹²³⁴⁵⁶⁷⁸⁹]+)log\(([^)]+)\)/gi, (_m, baseSup, arg) => {
        return `logaritma basis ${decodeSuperscript(baseSup)} dari ${arg}`;
      })
      .replace(/([⁰¹²³⁴⁵⁶⁷⁸⁹]+)log\(([^)]+)\)/g, (_m, baseSup, arg) => {
        return `logaritma basis ${decodeSuperscript(baseSup)} dari ${arg}`;
      })
      .replace(/log([₀₁₂₃₄₅₆₇₈₉]+)\(([^)]+)\)/gi, (_m, sub, arg) => {
        const mapped = sub.replace(/[₀₁₂₃₄₅₆₇₈₉]/g, (d: string) =>
          String('₀₁₂₃₄₅₆₇₈₉'.indexOf(d)),
        );
        return `logaritma basis ${mapped} dari ${arg}`;
      })
      .replace(/\bU([₀₁₂₃₄₅₆₇₈₉ₙ]+)/g, (_m, sub) => {
        const mapped = sub.replace(/[₀₁₂₃₄₅₆₇₈₉]/g, (d: string) =>
          String('₀₁₂₃₄₅₆₇₈₉'.indexOf(d)),
        );
        return mapped === 'ₙ' ? 'suku ke n' : `suku ke ${mapped}`;
      })
      // Powers & superscripts: 7², 2⁴, 3x⁴, xⁿ
      .replace(/(\d+)x\b/gi, '$1 x')
      .replace(
        /([a-zA-Z0-9)])([⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻ⁿ]+)/g,
        (_m, base: string, sup: string) => {
          const decoded = decodeSuperscript(sup);
          if (decoded === '2' && /\d$/.test(base)) {
            return `${base} kuadrat`;
          }
          return `${base} pangkat ${decoded}`;
        },
      )
      // Trig, fractions & roots
      .replace(/⅓\s*√(\d+)/g, 'sepertiga akar $1')
      .replace(/½\s*√(\d+)/g, 'setengah akar $1')
      .replace(/½/g, 'setengah')
      .replace(/⅓/g, 'sepertiga')
      .replace(/∛(\d+)/g, 'akar pangkat tiga dari $1')
      .replace(/∛/g, 'akar pangkat tiga ')
      .replace(/√(\d+)/g, 'akar kuadrat dari $1')
      .replace(/√/g, 'akar ')
      .replace(/\bsin\s+/gi, 'sinus ')
      .replace(/\bcos\s+/gi, 'kosinus ')
      .replace(/\btan\s+/gi, 'tangen ')
      .replace(/(\d+)\s*°/g, '$1 derajat')
      .replace(/π\s*\/\s*(\d+)/g, 'pi per $1')
      .replace(/(\d+)\s*π/g, '$1 pi ')
      .replace(/π/g, ' pi ')
      .replace(/\brad\b/gi, 'radian')
      .replace(/\bRp\s*(\d)/gi, 'rupiah $1')
      .replace(/(\d+)\s*rb\b/gi, '$1 ribu')
      .replace(/(\d+)\s*%/g, '$1 persen')
      .replace(/±/g, ' positif negatif ')
      // Remove Indonesian thousand-grouping dots (e.g. 50.000 -> 50000) before decimal conversion
      .replace(/\b(\d{1,3})\.(\d{3})(?:\.(\d{3}))?\b/g, (_m, a, b, c) =>
        c ? `${a}${b}${c}` : `${a}${b}`,
      )
      // True decimal digits before stripping dots/commas
      .replace(/(\d+)[.,](\d+)/g, '$1 koma $2')
      // Ranges & negative numbers before binary minus replacement
      .replace(/(\d+)\s*[–-]\s*(\d+)/g, '$1 sampai $2')
      .replace(/\(\s*([−-])(\d+)\s*\)/g, 'negatif $2')
      .replace(/(^|[\s,=])[−-](\d+)/g, '$1negatif $2')
      // Fractions and word slashes (e.g., 3/10 -> 3 per 10, kiri/kanan -> kiri atau kanan)
      .replace(/(\d+)\s*\/\s*(\d+)/g, '$1 per $2')
      .replace(/([a-zA-Z]+)\s*\/\s*([a-zA-Z]+)/g, '$1 atau $2')
      // Parenthesized expressions & arithmetic operators
      .replace(/−\s*\(\s*−\s*\)/g, 'tanda kurang bertemu negatif')
      .replace(/×\s*[….]+\s*×/g, ' dikali hingga dikali ')
      .replace(/\bmenjadi\s*→\s*/gi, 'menjadi ')
      .replace(/→\s*menjadi\b/gi, ', menjadi')
      .replace(/\bsama\s+dengan\s*=\s*/gi, 'sama dengan ')
      .replace(/=\s*sama\s+dengan\b/gi, ', sama dengan')
      .replace(/\(\s*(\d+)\s*[−-]\s*(\d+)\s*\)/g, ', yaitu $1 dikurangi $2,')
      .replace(/\(\s*(\d+)\s*\+\s*(\d+)\s*\)/g, ', yaitu $1 ditambah $2,')
      .replace(/(\d+)\s*×\s*(\d+)/g, '$1 dikali $2')
      .replace(/(\d+)\s*÷\s*(\d+)/g, '$1 dibagi $2')
      .replace(/(\d+)\s+−\s+(\d+)/g, '$1 dikurangi $2')
      .replace(/(\S)\s+[−-]\s+(\S)/g, '$1 dikurangi $2')
      .replace(/(\d+)\s*\+\s*(\d+)/g, '$1 ditambah $2')
      .replace(/×/g, ' dikali ')
      .replace(/÷/g, ' dibagi ')
      .replace(/−/g, ' dikurangi ')
      .replace(/\+/g, ' ditambah ')
      .replace(/≥/g, ' lebih dari atau sama dengan ')
      .replace(/≤/g, ' kurang dari atau sama dengan ')
      .replace(/</g, ' lebih kecil dari ')
      .replace(/>/g, ' lebih besar dari ')
      .replace(/=/g, ', sama dengan ')
      .replace(/→/g, ', menjadi ')
      .replace(/\b([a-zA-Z]{2,})[,\s]+\1\b/gi, '$1')
      .replace(/([a-zA-Z]+)[–-]([a-zA-Z0-9]+)/g, '$1 $2')
      .replace(/[()]/g, ', ')
      .replace(/\s*—\s*/g, '. ')
      .replace(/\s*:\s*/g, '. ')
      .replace(/\.{2,}|…/g, ', ')
      .replace(/\s+([,.!?;:])/g, '$1')
      .replace(/,\s*,+/g, ',')
      .replace(/\.\s*\.+/g, '.')
      .replace(/\s+/g, ' ')
      .trim()
  );
}

/**
 * Split natural Indonesian text into breath-sized clauses with calibrated silent
 * pauses and subtle pitch/rate contours for calm, guiding prosody.
 * Each segment carries a punctuation-free `spokenText` so TTS never reads "." or "," aloud.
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

  // Break into sentence chunks first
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

    // Split longer sentences at commas/ellipsis/semicolons into gentle breath groups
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

  return rawClauses
    .map((clause, idx): SpeechSegment | null => {
      const cleanDisplay = clause.text
        .replace(/[,.;:!?…]+$/g, '')
        .replace(/^[,.;:!?…]+/g, '')
        .trim();
      const pureSpoken = sanitizeSpeechForTTS(clause.text);
      if (!pureSpoken) return null;

      const isFirst = idx === 0;
      const isLast = idx === rawClauses.length - 1;
      const hasNumber = /\d/.test(pureSpoken);

      // Subtle intonation arc: gentle lift at start, steady on numbers, soft cadence at end
      const pitchScale = isFirst ? 1.03 : isLast ? 0.96 : hasNumber ? 1.0 : 1.01;
      const rateScale = (hasNumber ? 0.9 : isLast ? 0.94 : 0.97) * paceMultiplier;

      const basePause = clause.isSentenceEnd ? 380 : 210;
      const pauseAfterMs = isLast ? 120 : Math.round(basePause * pauseMultiplier);

      return {
        text: cleanDisplay || pureSpoken,
        spokenText: pureSpoken,
        pauseAfterMs,
        rateScale,
        pitchScale,
      };
    })
    .filter((seg): seg is SpeechSegment => seg !== null);
}
