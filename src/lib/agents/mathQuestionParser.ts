import {
  numberToHands,
  solve,
  type FingerArray,
  type Operation,
  type PoseStep,
  type Solution,
} from '../jarimatika';

const FIST: FingerArray = [false, false, false, false, false];
const OPEN_FIVE: FingerArray = [true, true, true, true, true];

export interface ResolvedMathQuestion {
  opId: Operation;
  levelId: string;
  problem: { a: number; b: number; variant?: string };
  label: string;
  answerDisplay: string;
  solution: Solution;
  explanationText: string;
  isCustomSolution: boolean;
}

function formatSigned(n: number): string {
  return n < 0 ? `−${Math.abs(n)}` : String(n);
}

function toSpokenNumber(n: number): string {
  return n < 0 ? `negatif ${Math.abs(n)}` : String(n);
}

function buildGenericJarimatikaSolution(
  expressionLabel: string,
  result: number,
  explainSteps: string[],
): Solution {
  const abs = Math.abs(Math.round(result));
  const clamped = Math.min(99, abs);
  const resHands =
    abs === 0
      ? { left: FIST, right: FIST }
      : abs <= 99
        ? numberToHands(clamped)
        : { left: OPEN_FIVE, right: OPEN_FIVE };

  const tensVal = Math.floor(clamped / 10) * 10;
  const unitsVal = clamped % 10;
  const signPrefix = result < 0 ? '−' : '';

  const steps: PoseStep[] = [
    {
      left: FIST,
      right: FIST,
      text: `Posisi awal untuk ${expressionLabel}: kepalkan kedua tangan (0). Tangan kiri untuk puluhan dan tangan kanan untuk satuan.`,
      highlight: 'both',
      leftLabel: '0',
      rightLabel: '0',
    },
    ...explainSteps.map((txt, idx) => ({
      left: idx === explainSteps.length - 1 ? resHands.left : FIST,
      right: idx === explainSteps.length - 1 ? resHands.right : FIST,
      text: txt,
      highlight: 'both' as const,
      leftLabel: idx === explainSteps.length - 1 ? `${signPrefix}${tensVal}` : '…',
      rightLabel: idx === explainSteps.length - 1 ? String(unitsVal) : '…',
    })),
    {
      left: resHands.left,
      right: resHands.right,
      text:
        abs <= 99
          ? `Hasil akhir ${expressionLabel} = ${formatSigned(result)}. Pada jari Jarimatika, ditunjukkan nilai ${abs} (${tensVal} di kiri + ${unitsVal} di kanan)${result < 0 ? ' dengan tanda negatif (−)' : ''}.`
          : `Hasil akhir ${expressionLabel} = ${formatSigned(result)}. Karena angkanya lebih dari 99, gunakan puluhan & satuan berulang sesuai nilai tempatnya.`,
      highlight: 'both',
      leftLabel: abs <= 99 ? `${signPrefix}${tensVal}` : `${formatSigned(result)}`,
      rightLabel: abs <= 99 ? String(unitsVal) : 'Ratusan+',
    },
  ];

  return {
    result,
    answerDisplay: String(result),
    answerType: 'number',
    steps,
  };
}

function buildWhyExplanation(
  label: string,
  opId: Operation,
  a: number,
  b: number,
  variant: string | undefined,
  sol: Solution,
): string {
  const spokenAnswer = toSpokenNumber(sol.result);
  const coreSteps = sol.steps
    .slice(1)
    .map((s) => s.text)
    .join(' ');

  if (opId === 'integers') {
    const bEff = variant === 'sub' ? -b : b;
    const isOpposite = (a < 0 && bEff > 0) || (a > 0 && bEff < 0);
    const reason = isOpposite
      ? `Mengapa hasilnya ${spokenAnswer}? Karena tandanya berlawanan (${toSpokenNumber(a)} dan ${toSpokenNumber(bEff)}): bayangkan nilai negatif sebagai utang atau langkah mundur dan positif sebagai bayar atau langkah maju, sehingga saling mengurangi (${Math.max(Math.abs(a), Math.abs(bEff))} dikurangi ${Math.min(Math.abs(a), Math.abs(bEff))} = ${Math.abs(sol.result)}) dan tanda akhirnya mengikuti angka yang lebih besar.`
      : `Mengapa tandanya tetap ${sol.result < 0 ? 'negatif' : 'positif'}? Karena keduanya punya arah yang sama (${toSpokenNumber(a)} dan ${toSpokenNumber(bEff)}), jadi besar langkahnya tinggal dijumlahkan.`;
    return `Hasil dari ${label} adalah ${sol.answerDisplay}. ${reason} ${sol.steps[1]?.text ?? ''} ${sol.steps[sol.steps.length - 1]?.text ?? ''} Lihat animasi jari 3D langkah demi langkah di layar ya!`;
  }

  return `Hasil dari ${label} adalah ${sol.answerDisplay} (${spokenAnswer}). Ini penjelasannya langkah demi langkah: ${coreSteps} Amati langsung animasi jari 3D-nya di layar ya!`;
}

/**
 * Parse natural Indonesian math questions (e.g. "berapa hasil dari -10 +4",
 * "38 + 31", "7 x 8", "sin 30", "30% dari 40", "kpk 6 dan 8", "turunan 3x^4")
 * into an exact answer, why-focused explanation, and playable 3D hand animation.
 */
export function parseMathQuestion(rawQuestion: string): ResolvedMathQuestion | null {
  const original = rawQuestion.trim();
  if (!original) return null;

  const lower = original.toLowerCase();
  const hasExplicitAskCue =
    /\b(berapa|berapakah|hasil|hasilnya|hitung|hitunglah|jawab|jawaban)\b/.test(lower) ||
    lower.includes('=');

  // Skip concept/why questions about number ranges (e.g. "kenapa perkalian 6-10 harus melipat?")
  if (
    /\b(kenapa|mengapa)\b/.test(lower) &&
    !hasExplicitAskCue &&
    /\b(perkalian|berhitung|rentang|langkah|aturan|jari)\b/.test(lower)
  ) {
    return null;
  }

  // 1. Trig finger: sin/cos/tan 0/30/45/60/90
  const trigMatch = lower.match(/\b(sinus|sin|kosinus|cos|tangen|tan)\s*(?:dari\s*)?(0|30|45|60|90)\s*(?:°|derajat)?\b/);
  if (trigMatch) {
    const fnRaw = trigMatch[1];
    const fn = fnRaw.startsWith('sin') ? 'sin' : fnRaw.startsWith('cos') || fnRaw.startsWith('kos') ? 'cos' : 'tan';
    const deg = parseInt(trigMatch[2], 10);
    const sol = solve('trig_finger', deg, 0, fn);
    const label = `${fn} ${deg}°`;
    return {
      opId: 'trig_finger',
      levelId: 'sma',
      problem: { a: deg, b: 0, variant: fn },
      label,
      answerDisplay: sol.answerDisplay,
      solution: sol,
      explanationText: `Hasil dari ${label} adalah ${sol.answerDisplay}. ${sol.steps.map((s) => s.text).join(' ')}`,
      isCustomSolution: false,
    };
  }

  // 2. Calculus: turunan ax^n / integral kx^n
  const derivMatch = lower.match(/\bturunan\s*(?:dari\s*)?(\d+)\s*x\s*(?:\^|pangkat)?\s*(\d+)/);
  if (derivMatch) {
    const a = Math.max(1, Math.min(9, parseInt(derivMatch[1], 10)));
    const n = Math.max(1, Math.min(5, parseInt(derivMatch[2], 10)));
    const sol = solve('calculus_derivative', a, n);
    const label = `turunan ${a}x^${n}`;
    return {
      opId: 'calculus_derivative',
      levelId: 'sma',
      problem: { a, b: n },
      label,
      answerDisplay: sol.answerDisplay,
      solution: sol,
      explanationText: `Turunan dari ${a}x pangkat ${n} adalah ${sol.answerDisplay}. ${sol.steps.slice(1).map((s) => s.text).join(' ')}`,
      isCustomSolution: false,
    };
  }

  const integMatch = lower.match(/\bintegral\s*(?:dari\s*)?(\d+)\s*x\s*(?:\^|pangkat)?\s*(\d+)/);
  if (integMatch) {
    const k = Math.max(1, parseInt(integMatch[1], 10));
    const n = Math.max(1, Math.min(4, parseInt(integMatch[2], 10)));
    if (k % (n + 1) === 0 && k / (n + 1) <= 9) {
      const m = k / (n + 1);
      const sol = solve('calculus_integral', m, n);
      const label = `integral ${k}x^${n} dx`;
      return {
        opId: 'calculus_integral',
        levelId: 'sma',
        problem: { a: m, b: n },
        label,
        answerDisplay: sol.answerDisplay,
        solution: sol,
        explanationText: `Integral dari ${k}x pangkat ${n} dx adalah ${sol.answerDisplay}. ${sol.steps.slice(1).map((s) => s.text).join(' ')}`,
        isCustomSolution: false,
      };
    }
  }

  // 3. KPK / FPB
  const kpkMatch = lower.match(/\b(kpk|fpb)\s*(?:dari\s*)?(\d+)\s*(?:dan|,|&)\s*(\d+)/);
  if (kpkMatch) {
    const variant = kpkMatch[1] === 'fpb' ? 'fpb' : 'kpk';
    const a = Math.max(1, Math.min(50, parseInt(kpkMatch[2], 10)));
    const b = Math.max(1, Math.min(50, parseInt(kpkMatch[3], 10)));
    const sol = solve('kpk_fpb', a, b, variant);
    const label = `${variant.toUpperCase()}(${a}, ${b})`;
    return {
      opId: 'kpk_fpb',
      levelId: 'sd',
      problem: { a, b, variant },
      label,
      answerDisplay: sol.answerDisplay,
      solution: sol,
      explanationText: `Hasil ${label} adalah ${sol.answerDisplay}. ${sol.steps.slice(1).map((s) => s.text).join(' ')}`,
      isCustomSolution: false,
    };
  }

  // 4. Percentage: "30% dari 40" or "30 persen dari 40"
  const pctMatch = lower.match(/(\d+)\s*(?:%|persen)\s*(?:dari|kali)?\s*(\d+)/);
  if (pctMatch) {
    const pct = parseInt(pctMatch[1], 10);
    const base = parseInt(pctMatch[2], 10);
    if (pct >= 10 && pct <= 90 && pct % 10 === 0 && base >= 10 && base <= 90 && base % 10 === 0) {
      const a = pct / 10;
      const sol = solve('fraction_percent', a, base);
      const label = `${pct}% dari ${base}`;
      return {
        opId: 'fraction_percent',
        levelId: 'sd',
        problem: { a, b: base },
        label,
        answerDisplay: sol.answerDisplay,
        solution: sol,
        explanationText: `Hasil ${label} adalah ${sol.answerDisplay}. ${sol.steps.slice(1).map((s) => s.text).join(' ')}`,
        isCustomSolution: false,
      };
    }
    const exact = (pct * base) / 100;
    const label = `${pct}% dari ${base}`;
    const sol = buildGenericJarimatikaSolution(label, Math.round(exact), [
      `Hitung ${pct} per 100 dikali ${base} = ${exact}. Mengapa dibagi 100? Karena persen artinya "per seratus" bagian utuh.`,
    ]);
    return {
      opId: 'fraction_percent',
      levelId: 'sd',
      problem: { a: Math.max(1, Math.min(9, Math.round(pct / 10))), b: Math.max(10, Math.min(90, base)) },
      label,
      answerDisplay: String(exact),
      solution: { ...sol, answerDisplay: String(exact), result: exact },
      explanationText: `Hasil dari ${label} adalah ${exact}. Caranya: kalikan ${pct} dengan ${base} menjadi ${pct * base}, lalu bagi dengan 100 karena arti persen adalah per seratus.`,
      isCustomSolution: true,
    };
  }

  // 5. Roots & powers: "akar 64", "√64", "7 kuadrat", "7^2", "2^5", "2log 16"
  const rootMatch = lower.match(/(?:akar(?:\s*kuadrat)?(?:\s*dari)?|√)\s*(\d+)/);
  if (rootMatch) {
    const sq = parseInt(rootMatch[1], 10);
    const rt = Math.round(Math.sqrt(sq));
    if (rt * rt === sq && rt >= 2 && rt <= 15) {
      const sol = solve('power_root', rt, 0, 'root');
      const label = `√${sq}`;
      return {
        opId: 'power_root',
        levelId: 'smp',
        problem: { a: rt, b: 0, variant: 'root' },
        label,
        answerDisplay: sol.answerDisplay,
        solution: sol,
        explanationText: `Akar kuadrat dari ${sq} adalah ${rt}, karena ${rt} dikali ${rt} sama dengan ${sq}.`,
        isCustomSolution: false,
      };
    }
  }

  const logMatch = lower.match(/(?:²log|2log|log\s*2)\s*\(?\s*(\d+)\s*\)?/);
  if (logMatch) {
    const val = parseInt(logMatch[1], 10);
    const exp = Math.round(Math.log2(val));
    if (Math.pow(2, exp) === val && exp >= 1 && exp <= 6) {
      const sol = solve('exponent_log', exp, 0, 'log2');
      const label = `²log(${val})`;
      return {
        opId: 'exponent_log',
        levelId: 'sma',
        problem: { a: exp, b: 0, variant: 'log2' },
        label,
        answerDisplay: sol.answerDisplay,
        solution: sol,
        explanationText: `Hasil ${label} adalah ${exp}. ${sol.steps.slice(1).map((s) => s.text).join(' ')}`,
        isCustomSolution: false,
      };
    }
  }

  const pow2Match = lower.match(/\b2\s*(?:\^|pangkat)\s*([1-6])\b/);
  if (pow2Match) {
    const exp = parseInt(pow2Match[1], 10);
    const sol = solve('exponent_log', exp, 0, 'pow2');
    const label = `2^${exp}`;
    return {
      opId: 'exponent_log',
      levelId: 'sma',
      problem: { a: exp, b: 0, variant: 'pow2' },
      label,
      answerDisplay: sol.answerDisplay,
      solution: sol,
      explanationText: `Hasil 2 pangkat ${exp} adalah ${sol.answerDisplay}. ${sol.steps.slice(1).map((s) => s.text).join(' ')}`,
      isCustomSolution: false,
    };
  }

  const sqMatch = lower.match(/\b(\d+)\s*(?:kuadrat|²|\^\s*2)\b/);
  if (sqMatch) {
    const a = parseInt(sqMatch[1], 10);
    if (a >= 2 && a <= 15) {
      const sol = solve('power_root', a, 0, 'square');
      const label = `${a}²`;
      return {
        opId: 'power_root',
        levelId: 'smp',
        problem: { a, b: 0, variant: 'square' },
        label,
        answerDisplay: sol.answerDisplay,
        solution: sol,
        explanationText: `Hasil ${a} kuadrat (${a} dikali ${a}) adalah ${sol.answerDisplay}. ${sol.steps.slice(1).map((s) => s.text).join(' ')}`,
        isCustomSolution: false,
      };
    }
  }

  // 6. Counting single number: "cara jari angka 47", "tunjukkan angka 85"
  const countMatch = lower.match(/\b(?:bentuk|tunjukkan|cara\s*jari|posisi\s*jari|angka)\s*(\d{1,3})\b/);
  if (countMatch && !/[+\-*/×÷]/.test(lower)) {
    const n = parseInt(countMatch[1], 10);
    if (n >= 1 && n <= 100) {
      const sol = solve('counting', n, 0);
      return {
        opId: 'counting',
        levelId: 'paud',
        problem: { a: n, b: 0 },
        label: `Angka ${n}`,
        answerDisplay: String(n),
        solution: sol,
        explanationText: `Cara membentuk angka ${n} dengan jari: ${sol.steps.slice(1).map((s) => s.text).join(' ')}`,
        isCustomSolution: false,
      };
    }
  }

  // 7. Binary arithmetic expressions (including negative integers like "-10 +4", "-10 + 4", "38 + 31", "7 x 8", "56 / 8")
  let normalized = lower
    .replace(/[−–—]/g, '-')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/\b(\d+)\s*:\s*(\d+)\b/g, '$1 / $2')
    .replace(/\b(\d+)\s*x\s*(\d+)\b/gi, '$1 * $2')
    .replace(/\b(?:minus|negatif|min)\s+(\d+)/g, '-$1')
    .replace(/\b(?:ditambah|tambah|plus)\b/g, ' + ')
    .replace(/\b(?:dikurangi|dikurang|kurang)\b/g, ' - ')
    .replace(/\b(?:dikali|kali)\b/g, ' * ')
    .replace(/\b(?:dibagi|bagi)\b/g, ' / ')
    .replace(/\(\s*(-?\d+)\s*\)/g, ' $1 ');

  // Support "( -10 ) + 4" or "-10 +4"
  const binMatch = normalized.match(/(-?\d+)\s*([+\-*/])\s*(-?\d+)/);
  if (!binMatch) return null;

  const a = parseInt(binMatch[1], 10);
  const sym = binMatch[2];
  const b = parseInt(binMatch[3], 10);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;

  // Guard: ignore pedagogical range literals like "6-10", "11-15", "16-20", "1-100", "1-9" when user wasn't asking for calculation
  if (
    sym === '-' &&
    !hasExplicitAskCue &&
    /\b(?:6-10|11-15|16-20|1-100|1-9)\b/.test(original)
  ) {
    return null;
  }

  if (sym === '+' || sym === '-') {
    const isSub = sym === '-';
    const result = isSub ? a - b : a + b;
    const label = `${a} ${isSub ? '−' : '+'} ${b < 0 ? `(${b})` : b}`;

    // Negative numbers or negative results -> Jarimatika Integers!
    if (a < 0 || b < 0 || result < 0) {
      if (Math.abs(a) <= 99 && Math.abs(b) <= 99 && Math.abs(result) <= 99) {
        const variant = isSub ? 'sub' : 'add';
        const sol = solve('integers', a, b, variant);
        return {
          opId: 'integers',
          levelId: 'smp',
          problem: { a, b, variant },
          label,
          answerDisplay: sol.answerDisplay,
          solution: sol,
          explanationText: buildWhyExplanation(label, 'integers', a, b, variant, sol),
          isCustomSolution: false,
        };
      }
      const sol = buildGenericJarimatikaSolution(label, result, [
        `Hitung ${label} = ${result}. Ingat: tanda negatif berarti utang/arah kiri dan positif berarti tabungan/arah kanan.`,
      ]);
      return {
        opId: 'integers',
        levelId: 'smp',
        problem: { a, b, variant: isSub ? 'sub' : 'add' },
        label,
        answerDisplay: String(result),
        solution: sol,
        explanationText: `Hasil dari ${label} adalah ${result}. Caranya, bandingkan besar nilai positif dan negatifnya lalu ikuti tanda angka yang lebih besar.`,
        isCustomSolution: true,
      };
    }

    // Whole numbers addition / subtraction
    if (!isSub && a >= 0 && b >= 0 && result <= 99) {
      const sol = solve('addition', a, b);
      return {
        opId: 'addition',
        levelId: result <= 10 ? 'paud' : 'sd',
        problem: { a, b },
        label,
        answerDisplay: sol.answerDisplay,
        solution: sol,
        explanationText: buildWhyExplanation(label, 'addition', a, b, undefined, sol),
        isCustomSolution: false,
      };
    }

    if (isSub && a >= b && a <= 99) {
      const sol = solve('subtraction', a, b);
      return {
        opId: 'subtraction',
        levelId: a <= 10 ? 'paud' : 'sd',
        problem: { a, b },
        label,
        answerDisplay: sol.answerDisplay,
        solution: sol,
        explanationText: buildWhyExplanation(label, 'subtraction', a, b, undefined, sol),
        isCustomSolution: false,
      };
    }

    const sol = buildGenericJarimatikaSolution(label, result, [
      `Uraikan nilai ratusan, puluhan di kiri, dan satuan di kanan untuk menghitung ${label} = ${result}.`,
    ]);
    return {
      opId: isSub ? 'subtraction' : 'addition',
      levelId: 'umum',
      problem: { a, b },
      label,
      answerDisplay: String(result),
      solution: sol,
      explanationText: `Hasil dari ${label} adalah ${result}. Kita jumlahkan atau kurangkan mulai dari satuan kanan lalu puluhan kiri.`,
      isCustomSolution: true,
    };
  }

  if (sym === '*') {
    const result = a * b;
    const label = `${a} × ${b}`;
    if (a >= 6 && a <= 10 && b >= 6 && b <= 10) {
      const sol = solve('multiplication', a, b);
      return {
        opId: 'multiplication',
        levelId: 'sd',
        problem: { a, b },
        label,
        answerDisplay: sol.answerDisplay,
        solution: sol,
        explanationText: buildWhyExplanation(label, 'multiplication', a, b, undefined, sol),
        isCustomSolution: false,
      };
    }
    if (a >= 11 && a <= 15 && b >= 11 && b <= 15) {
      const sol = solve('multiplication_11_15', a, b);
      return {
        opId: 'multiplication_11_15',
        levelId: 'sd',
        problem: { a, b },
        label,
        answerDisplay: sol.answerDisplay,
        solution: sol,
        explanationText: buildWhyExplanation(label, 'multiplication_11_15', a, b, undefined, sol),
        isCustomSolution: false,
      };
    }
    if (a >= 16 && a <= 20 && b >= 16 && b <= 20) {
      const sol = solve('multiplication_16_20', a, b);
      return {
        opId: 'multiplication_16_20',
        levelId: 'umum',
        problem: { a, b },
        label,
        answerDisplay: sol.answerDisplay,
        solution: sol,
        explanationText: buildWhyExplanation(label, 'multiplication_16_20', a, b, undefined, sol),
        isCustomSolution: false,
      };
    }
    const sol = buildGenericJarimatikaSolution(label, result, [
      `Perkalian ${a} × ${b} berarti menjumlahkan angka ${b} berulang sebanyak ${a} kali, sehingga didapat ${result}.`,
    ]);
    return {
      opId: result < 0 ? 'integers' : 'multiplication',
      levelId: 'sd',
      problem: { a, b },
      label,
      answerDisplay: String(result),
      solution: sol,
      explanationText: `Hasil dari ${a} dikali ${b} adalah ${result}, karena penjumlahan berulang ${b} sebanyak ${a} kali menghasilkan ${result}.`,
      isCustomSolution: true,
    };
  }

  if (sym === '/' && b !== 0) {
    const exact = a / b;
    const isExactInt = Math.abs(exact - Math.round(exact)) < 1e-9;
    const result = isExactInt ? Math.round(exact) : Number(exact.toFixed(2));
    const label = `${a} ÷ ${b}`;
    if (isExactInt && b >= 6 && b <= 10 && result >= 6 && result <= 10) {
      const sol = solve('division', a, b);
      return {
        opId: 'division',
        levelId: 'sd',
        problem: { a, b },
        label,
        answerDisplay: sol.answerDisplay,
        solution: sol,
        explanationText: buildWhyExplanation(label, 'division', a, b, undefined, sol),
        isCustomSolution: false,
      };
    }
    const sol = buildGenericJarimatikaSolution(label, Math.round(result), [
      `Membagi ${a} menjadi ${b} kelompok yang sama besar menghasilkan ${result} di tiap kelompok.`,
    ]);
    return {
      opId: 'division',
      levelId: 'sd',
      problem: { a, b },
      label,
      answerDisplay: String(result),
      solution: { ...sol, result, answerDisplay: String(result) },
      explanationText: `Hasil dari ${a} dibagi ${b} adalah ${result}. Artinya, jika ${a} benda dibagi rata ke ${b} kelompok, setiap kelompok mendapat ${result}.`,
      isCustomSolution: true,
    };
  }

  return null;
}
