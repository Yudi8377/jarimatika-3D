import {
  binaryToHands,
  digitToFingers,
  gcd,
  numberToHands,
  solve,
  type DynamicTemplateKind,
  type FingerArray,
  type Operation,
  type PoseStep,
  type Solution,
} from '../jarimatika';

const FIST: FingerArray = [false, false, false, false, false];
const OPEN_FIVE: FingerArray = [true, true, true, true, true];

export interface MathCaptureCandidate {
  slug: string;
  existingVaultSlug?: string;
  title: string;
  suggestedTemplate: DynamicTemplateKind;
  formulaNotation: string;
  keywords: string[];
  summary: string;
  whyExplanation: string;
  stepGuide: string;
}

export interface ResolvedMathQuestion {
  opId: Operation;
  levelId: string;
  problem: { a: number; b: number; variant?: string };
  label: string;
  answerDisplay: string;
  solution: Solution;
  explanationText: string;
  isCustomSolution: boolean;
  isOutOfModule?: boolean;
  captureCandidate?: MathCaptureCandidate;
}

function formatSigned(n: number): string {
  const rounded = Math.abs(n - Math.round(n)) < 1e-9 ? Math.round(n) : Number(n.toFixed(6));
  const txt = Number.isInteger(rounded)
    ? String(Math.abs(rounded))
    : String(Math.abs(rounded)).replace('.', ',');
  return rounded < 0 ? `−${txt}` : txt;
}

function formatAnswerDisplay(n: number): string {
  const rounded = Math.abs(n - Math.round(n)) < 1e-9 ? Math.round(n) : Number(n.toFixed(6));
  const safe = Object.is(rounded, -0) ? 0 : rounded;
  if (Number.isInteger(safe)) return String(safe);
  return String(safe).replace('.', ',');
}

function toSpokenNumber(n: number): string {
  const absStr = formatAnswerDisplay(Math.abs(n));
  return n < 0 ? `negatif ${absStr}` : absStr;
}

function handsForAnyNumber(result: number): { left: FingerArray; right: FingerArray } {
  const abs = Math.abs(Math.round(result));
  if (abs === 0) return { left: FIST, right: FIST };
  if (abs <= 99) return numberToHands(abs);
  return {
    left: digitToFingers(Math.min(9, Math.floor((abs % 100) / 10))),
    right: digitToFingers(abs % 10),
  };
}

function buildGenericJarimatikaSolution(
  expressionLabel: string,
  result: number,
  explainSteps: string[],
  customAnswerDisplay?: string,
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
  const disp = customAnswerDisplay ?? formatAnswerDisplay(result);

  const steps: PoseStep[] = [
    {
      left: FIST,
      right: FIST,
      text: `Posisi awal untuk ${expressionLabel}: kepalkan kedua tangan (0). Tangan kiri untuk puluhan dan tangan kanan untuk satuan.`,
      highlight: 'both',
      leftLabel: '0',
      rightLabel: '0',
    },
    ...explainSteps.map((txt, idx) => {
      const isLastExplain = idx === explainSteps.length - 1;
      return {
        left: isLastExplain ? resHands.left : FIST,
        right: isLastExplain ? resHands.right : FIST,
        text: txt,
        highlight: 'both' as const,
        leftLabel: isLastExplain ? `${signPrefix}${tensVal}` : `Langkah ${idx + 1}`,
        rightLabel: isLastExplain ? String(unitsVal) : 'Proses',
      };
    }),
    {
      left: resHands.left,
      right: resHands.right,
      text:
        abs <= 99 && Number.isInteger(result)
          ? `Hasil akhir ${expressionLabel} = ${formatSigned(result)}. Pada jari Jarimatika, ditunjukkan nilai ${abs} (${tensVal} di kiri + ${unitsVal} di kanan)${result < 0 ? ' dengan tanda negatif (−)' : ''}.`
          : `Hasil akhir ${expressionLabel} = ${formatSigned(result)}.`,
      highlight: 'both',
      leftLabel: abs <= 99 && Number.isInteger(result) ? `${signPrefix}${tensVal}` : formatSigned(result),
      rightLabel:
        abs <= 99 && Number.isInteger(result)
          ? String(unitsVal)
          : Number.isInteger(result)
            ? 'Ratusan+'
            : 'Desimal',
    },
  ];

  return {
    result,
    answerDisplay: disp,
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

// ---------------------------------------------------------------------------
// Exact Rational + Multi-Step KABATAKU / PEMDAS Parser & Evaluator
// ---------------------------------------------------------------------------

interface ExactVal {
  num: number;
  den: number; // > 0; if irrational/float fallback, den = 1 and approx holds float
  approx: number;
  isExactRational: boolean;
  display: string;
}

function makeRational(num: number, den = 1): ExactVal {
  if (den === 0) throw new Error('Pembagian dengan nol tidak terdefinisi.');
  if (!Number.isInteger(num) || !Number.isInteger(den)) {
    const approx = num / den;
    const clean = Number(approx.toFixed(8));
    return {
      num: clean,
      den: 1,
      approx: clean,
      isExactRational: false,
      display: formatAnswerDisplay(clean),
    };
  }
  const sign = den < 0 ? -1 : 1;
  const n = num * sign;
  const d = Math.abs(den);
  const g = gcd(Math.abs(n), d) || 1;
  const rn = n / g;
  const rd = d / g;
  const approx = rn / rd;
  const display =
    rd === 1
      ? String(rn)
      : Math.abs(approx - Number(approx.toFixed(6))) < 1e-9
        ? `${formatAnswerDisplay(Number(approx.toFixed(6)))} (pecahan ${rn}/${rd})`
        : `${rn}/${rd} (≈ ${formatAnswerDisplay(Number(approx.toFixed(4)))})`;
  return {
    num: rn,
    den: rd,
    approx,
    isExactRational: true,
    display,
  };
}

function makeFloat(val: number): ExactVal {
  const clean = Number(val.toFixed(8));
  return {
    num: clean,
    den: 1,
    approx: clean,
    isExactRational: false,
    display: formatAnswerDisplay(clean),
  };
}

function addExact(a: ExactVal, b: ExactVal): ExactVal {
  if (a.isExactRational && b.isExactRational) {
    const num = a.num * b.den + b.num * a.den;
    const den = a.den * b.den;
    if (Number.isSafeInteger(num) && Number.isSafeInteger(den)) {
      return makeRational(num, den);
    }
  }
  return makeFloat(a.approx + b.approx);
}

function subExact(a: ExactVal, b: ExactVal): ExactVal {
  if (a.isExactRational && b.isExactRational) {
    const num = a.num * b.den - b.num * a.den;
    const den = a.den * b.den;
    if (Number.isSafeInteger(num) && Number.isSafeInteger(den)) {
      return makeRational(num, den);
    }
  }
  return makeFloat(a.approx - b.approx);
}

function mulExact(a: ExactVal, b: ExactVal): ExactVal {
  if (a.isExactRational && b.isExactRational) {
    const num = a.num * b.num;
    const den = a.den * b.den;
    if (Number.isSafeInteger(num) && Number.isSafeInteger(den)) {
      return makeRational(num, den);
    }
  }
  return makeFloat(a.approx * b.approx);
}

function divExact(a: ExactVal, b: ExactVal): ExactVal {
  if (b.approx === 0) throw new Error('Pembagian dengan nol tidak terdefinisi.');
  if (a.isExactRational && b.isExactRational) {
    const num = a.num * b.den;
    const den = a.den * b.num;
    if (Number.isSafeInteger(num) && Number.isSafeInteger(den)) {
      return makeRational(num, den);
    }
  }
  return makeFloat(a.approx / b.approx);
}

function powExact(a: ExactVal, b: ExactVal): ExactVal {
  if (a.isExactRational && b.isExactRational && b.den === 1 && Math.abs(b.num) <= 12) {
    const exp = b.num;
    if (exp === 0) return makeRational(1, 1);
    if (exp > 0) {
      const n = Math.pow(a.num, exp);
      const d = Math.pow(a.den, exp);
      if (Number.isSafeInteger(n) && Number.isSafeInteger(d)) return makeRational(n, d);
    } else {
      const n = Math.pow(a.den, -exp);
      const d = Math.pow(a.num, -exp);
      if (d !== 0 && Number.isSafeInteger(n) && Number.isSafeInteger(d)) return makeRational(n, d);
    }
  }
  return makeFloat(Math.pow(a.approx, b.approx));
}

function shortRationalStr(v: ExactVal): string {
  if (v.isExactRational && v.den !== 1) {
    const dec = Number(v.approx.toFixed(6));
    if (Math.abs(v.approx - dec) < 1e-9 && String(dec).length <= 8) {
      return `${formatAnswerDisplay(dec)}`;
    }
    return `${v.num}/${v.den}`;
  }
  return formatAnswerDisplay(v.approx);
}

type ExprToken =
  | { type: 'num'; val: ExactVal; raw: string }
  | { type: 'op'; op: '+' | '-' | '*' | '/' | '^' }
  | { type: 'unary'; kind: '-' | '+' | 'sqrt' | 'cbrt' }
  | { type: 'pct' }
  | { type: 'lparen' }
  | { type: 'rparen' };

function decimalStringToExact(raw: string): ExactVal {
  if (!raw.includes('.')) {
    return makeRational(parseInt(raw, 10), 1);
  }
  const [intPart, decPart] = raw.split('.');
  const den = Math.pow(10, decPart.length);
  const num = parseInt(intPart + decPart, 10);
  if (Number.isSafeInteger(num) && Number.isSafeInteger(den)) {
    return makeRational(num, den);
  }
  return makeFloat(parseFloat(raw));
}

function extractNormalizedExpression(raw: string): string | null {
  let s = raw
    .replace(/[−–—]/g, '-')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/(\d+)\s*:\s*(\d+)/g, '$1 / $2')
    .replace(/(\d+)\s*x\s*(\d+)/gi, '$1 * $2')
    .replace(/(\d+|\))\s*x\s*(\(|-?\d+|√|∛)/gi, '$1 * $2')
    .replace(/%\s*(?:dari|kali)\s*/gi, '% * ')
    .replace(/\b(?:minus|negatif|min)\s+(\d+)/gi, '-$1')
    .replace(/\b(?:ditambah|tambah|plus)\b/gi, ' + ')
    .replace(/\b(?:dikurangi|dikurang|kurang)\b/gi, ' - ')
    .replace(/\b(?:dikali|kali)\b/gi, ' * ')
    .replace(/\b(?:dibagi|bagi)\b/gi, ' / ')
    .replace(/\bper\b/gi, '/')
    .replace(/\bpangkat\b/gi, '^')
    .replace(/\bpersen\b/gi, '%')
    .replace(/(\d+),(\d+)/g, '$1.$2');

  // Remove question wrapper phrases while preserving leading negative sign "-"
  s = s
    .replace(/^(?:(?:halo|hai|tolong|kak\s*(?:nara|raka)|coba)[\s,:-]*)+/i, '')
    .replace(/^[\s,:]+/, '')
    .replace(/\b(?:berapa|berapakah|hasil|hasilnya|dari|nilai|hitung|hitunglah|tentukan|selesaikan|jawab|jawaban|sama dengan|adalah|ya|dong|nih|kah)\b/gi, ' ')
    .replace(/[?!=]/g, ' ');

  // Convert mixed fractions like "2 1/2" into "(2+1/2)" ONLY when separated by spaces without operators
  s = s.replace(/\b(\d+)\s+(\d+)\s*\/\s*(\d+)\b/g, '($1+$2/$3)');

  // Strip lingering stray words if an arithmetic expression still remains inside
  const candidateMatch = s.match(
    /(?:[+\-()]|√|∛|\d)[\d\s.+\-*/^()%√∛]+/,
  );
  if (!candidateMatch) return null;

  const cleaned = candidateMatch[0].replace(/\s+/g, ' ').trim();
  if (!/[+\-*/^√∛]/.test(cleaned)) return null;
  return cleaned;
}

function tokenizeExpression(expr: string): ExprToken[] | null {
  const tokens: ExprToken[] = [];
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i];
    if (ch === ' ') {
      i++;
      continue;
    }

    if (ch === '(' || ch === '[') {
      tokens.push({ type: 'lparen' });
      i++;
      continue;
    }
    if (ch === ')' || ch === ']') {
      tokens.push({ type: 'rparen' });
      i++;
      continue;
    }
    if (ch === '√') {
      tokens.push({ type: 'unary', kind: 'sqrt' });
      i++;
      continue;
    }
    if (ch === '∛') {
      tokens.push({ type: 'unary', kind: 'cbrt' });
      i++;
      continue;
    }
    if (ch === '%') {
      tokens.push({ type: 'pct' });
      i++;
      continue;
    }

    // Tight fraction literal like "4/5" (no spaces around /, not followed immediately by another /)
    const tightFrac = expr.slice(i).match(/^(\d+)\/(\d+)(?!\s*\/)/);
    const prevTok = tokens[tokens.length - 1];
    const expectsValue =
      !prevTok ||
      prevTok.type === 'op' ||
      prevTok.type === 'unary' ||
      prevTok.type === 'lparen';

    if (tightFrac && expectsValue) {
      const n = parseInt(tightFrac[1], 10);
      const d = parseInt(tightFrac[2], 10);
      if (d === 0) return null;
      tokens.push({
        type: 'num',
        val: makeRational(n, d),
        raw: `${n}/${d}`,
      });
      i += tightFrac[0].length;
      continue;
    }

    const numMatch = expr.slice(i).match(/^\d+(?:\.\d+)?/);
    if (numMatch) {
      tokens.push({
        type: 'num',
        val: decimalStringToExact(numMatch[0]),
        raw: numMatch[0],
      });
      i += numMatch[0].length;
      continue;
    }

    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^') {
      if ((ch === '-' || ch === '+') && expectsValue) {
        tokens.push({ type: 'unary', kind: ch });
      } else {
        tokens.push({ type: 'op', op: ch });
      }
      i++;
      continue;
    }

    return null;
  }

  return tokens.length >= 2 ? tokens : null;
}

interface EvalTraceStep {
  desc: string;
  intermediate: ExactVal;
}

function evaluateExpressionTokens(tokens: ExprToken[]): {
  value: ExactVal;
  traces: EvalTraceStep[];
  opCount: number;
} | null {
  let pos = 0;
  const traces: EvalTraceStep[] = [];
  let opCount = 0;

  function peek(): ExprToken | undefined {
    return tokens[pos];
  }
  function consume(): ExprToken {
    return tokens[pos++];
  }

  function parseExpr(): ExactVal {
    let left = parseMulDiv();
    while (true) {
      const t = peek();
      if (t?.type === 'op' && (t.op === '+' || t.op === '-')) {
        consume();
        opCount++;
        const right = parseMulDiv();
        const res = t.op === '+' ? addExact(left, right) : subExact(left, right);
        const sym = t.op === '+' ? '+' : '−';
        traces.push({
          desc: `Hitung ${t.op === '+' ? 'penjumlahan' : 'pengurangan'} ${shortRationalStr(left)} ${sym} ${shortRationalStr(right)} = ${shortRationalStr(res)}`,
          intermediate: res,
        });
        left = res;
      } else {
        break;
      }
    }
    return left;
  }

  function parseMulDiv(): ExactVal {
    let left = parseUnary();
    while (true) {
      const t = peek();
      if (t?.type === 'op' && (t.op === '*' || t.op === '/')) {
        consume();
        opCount++;
        const right = parseUnary();
        const res = t.op === '*' ? mulExact(left, right) : divExact(left, right);
        const sym = t.op === '*' ? '×' : '÷';
        traces.push({
          desc: `Prioritaskan ${t.op === '*' ? 'perkalian' : 'pembagian'}: ${shortRationalStr(left)} ${sym} ${shortRationalStr(right)} = ${shortRationalStr(res)}`,
          intermediate: res,
        });
        left = res;
      } else {
        break;
      }
    }
    return left;
  }

  function parseUnary(): ExactVal {
    const t = peek();
    if (t?.type === 'unary') {
      consume();
      const inner = parseUnary();
      if (t.kind === '+') return inner;
      if (t.kind === '-') {
        return inner.isExactRational
          ? makeRational(-inner.num, inner.den)
          : makeFloat(-inner.approx);
      }
      if (t.kind === 'sqrt') {
        if (inner.approx < 0) throw new Error('Akar kuadrat bilangan negatif tidak riil.');
        opCount++;
        const r = Math.sqrt(inner.approx);
        const res = Number.isInteger(Math.round(r)) && Math.abs(r * r - inner.approx) < 1e-9
          ? makeRational(Math.round(r), 1)
          : makeFloat(r);
        traces.push({
          desc: `Hitung akar kuadrat √${shortRationalStr(inner)} = ${shortRationalStr(res)}`,
          intermediate: res,
        });
        return res;
      }
      if (t.kind === 'cbrt') {
        opCount++;
        const r = Math.cbrt(inner.approx);
        const res = Math.abs(Math.pow(Math.round(r), 3) - inner.approx) < 1e-9
          ? makeRational(Math.round(r), 1)
          : makeFloat(r);
        traces.push({
          desc: `Hitung akar pangkat tiga ∛${shortRationalStr(inner)} = ${shortRationalStr(res)}`,
          intermediate: res,
        });
        return res;
      }
    }
    return parsePow();
  }

  function parsePow(): ExactVal {
    const base = parsePostfix();
    const t = peek();
    if (t?.type === 'op' && t.op === '^') {
      consume();
      opCount++;
      const exp = parseUnary();
      const res = powExact(base, exp);
      traces.push({
        desc: `Hitung perpangkatan ${shortRationalStr(base)}^${shortRationalStr(exp)} = ${shortRationalStr(res)}`,
        intermediate: res,
      });
      return res;
    }
    return base;
  }

  function parsePostfix(): ExactVal {
    let val = parseAtom();
    while (peek()?.type === 'pct') {
      consume();
      opCount++;
      val = divExact(val, makeRational(100, 1));
    }
    return val;
  }

  function parseAtom(): ExactVal {
    const t = peek();
    if (!t) throw new Error('Ekspresi tidak lengkap');
    if (t.type === 'num') {
      consume();
      return t.val;
    }
    if (t.type === 'lparen') {
      consume();
      const inner = parseExpr();
      if (peek()?.type === 'rparen') consume();
      return inner;
    }
    throw new Error('Token tidak terduga');
  }

  try {
    const value = parseExpr();
    if (pos !== tokens.length) return null;
    if (opCount === 0) return null;
    return { value, traces, opCount };
  } catch {
    return null;
  }
}

function buildMultiStepSolution(
  label: string,
  value: ExactVal,
  traces: EvalTraceStep[],
): Solution {
  const numVal = Number(value.approx.toFixed(6));
  const ansDisp = formatAnswerDisplay(numVal);

  const steps: PoseStep[] = [
    {
      left: FIST,
      right: FIST,
      text: `Posisi awal untuk ${label}: kepalkan kedua tangan (0). Kita pakai prioritas KABATAKU (Kurung → Pangkat/Akar → Kali/Bagi → Tambah/Kurang).`,
      highlight: 'both',
      leftLabel: 'KABATAKU',
      rightLabel: 'Mulai 0',
    },
    ...traces.map((tr, idx) => {
      const h = handsForAnyNumber(tr.intermediate.approx);
      const valStr = shortRationalStr(tr.intermediate);
      return {
        left: h.left,
        right: h.right,
        text: `Langkah ${idx + 1}: ${tr.desc}.`,
        highlight: 'both' as const,
        leftLabel: `Tahap ${idx + 1}`,
        rightLabel: valStr,
      };
    }),
  ];

  const finalHands = handsForAnyNumber(numVal);
  const absInt = Math.abs(Math.round(numVal));
  const fracNote =
    value.isExactRational && value.den !== 1
      ? ` (atau bentuk pecahan eksak ${value.num}/${value.den})`
      : '';
  steps.push({
    left: finalHands.left,
    right: finalHands.right,
    text: `Hasil akhir ${label} = ${ansDisp}${fracNote}.`,
    highlight: 'both',
    leftLabel: absInt <= 99 && Number.isInteger(numVal)
      ? `${numVal < 0 ? '−' : ''}${Math.floor(absInt / 10) * 10}`
      : ansDisp,
    rightLabel: absInt <= 99 && Number.isInteger(numVal)
      ? String(absInt % 10)
      : value.den !== 1
        ? `${value.num}/${value.den}`
        : 'Hasil',
  });

  return {
    result: numVal,
    answerDisplay: ansDisp,
    answerType: 'number',
    steps,
  };
}

function solveSpecialAdvancedMath(
  rawQuestion: string,
  lower: string,
  hasAskCue: boolean,
): ResolvedMathQuestion | null {
  // A. Finger Binary conversion: "biner 42", "jari biner 179", "42 dalam biner"
  const binMatch =
    lower.match(/\b(?:jari\s*)?biner\s*(?:dari|angka)?\s*(\d{1,4})\b/) ||
    lower.match(/\b(\d{1,4})\s*(?:dalam|ke)\s*(?:jari\s*)?biner\b/);
  if (binMatch) {
    const val = parseInt(binMatch[1], 10);
    if (val >= 0 && val <= 1023) {
      const sol = solve('binary_finger', val, 0, undefined, 'binary_finger');
      const { bits } = binaryToHands(val);
      const binStr = val.toString(2).padStart(10, '0');
      const explain = `Angka ${val} dalam sistem Jari Biner (0–1.023) diwakili pola bit ${binStr.slice(0, 5)} ${binStr.slice(5)} (${bits.length ? bits.join(' + ') : '0'}). Tangan kanan memegang bobot 1, 2, 4, 8, 16 dan tangan kiri 32, 64, 128, 256, 512. Lihat animasi jari binernya di layar ya!`;
      return {
        opId: 'binary_finger',
        levelId: 'sma',
        problem: { a: val, b: 0 },
        label: `Jari Biner(${val})`,
        answerDisplay: `${binStr.slice(0, 5)} ${binStr.slice(5)}`,
        solution: { ...sol, answerDisplay: `${binStr.slice(0, 5)} ${binStr.slice(5)}` },
        explanationText: explain,
        isCustomSolution: true,
        isOutOfModule: true,
        captureCandidate: {
          slug: 'vault-biner-0-1023-dan-dyadic',
          existingVaultSlug: 'vault-biner-0-1023-dan-dyadic',
          title: 'Jari Biner (0–1.023)',
          suggestedTemplate: 'binary_finger',
          formulaNotation: 'N = ∑ bᵢ·2ⁱ (0..1023)',
          keywords: ['biner', 'binary', '1023', 'bit'],
          summary: explain,
          whyExplanation: 'Setiap jari menjadi sakelar bit pangkat dua sehingga 10 jari menampung hingga 1.023.',
          stepGuide: 'Angkat hanya jari yang bobot pangkat duanya dijumlahkan menjadi angka target.',
        },
      };
    }
  }

  // B. Cube root (Vilokanam): "akar pangkat 3 dari 175616", "∛175616"
  const cbrtMatch = lower.match(/(?:akar\s*(?:pangkat\s*(?:3|tiga)|kubik)\s*(?:dari)?|∛)\s*(\d{1,6})\b/);
  if (cbrtMatch) {
    const n = parseInt(cbrtMatch[1], 10);
    const r = Math.round(Math.cbrt(n));
    if (r >= 1 && r <= 99 && r * r * r === n) {
      const label = `∛${n}`;
      const rightGroup = String(n).padStart(3, '0').slice(-3);
      const leftGroup = Math.floor(n / 1000);
      const explain = `Hasil akar pangkat tiga ${label} adalah ${r}! Trik cepat Vilokanam: kelompokkan 3 digit dari kanan (${leftGroup || 0} | ${rightGroup}). Ekor ${n % 10} memberi satuan ${r % 10} (hanya pasangan 2↔8 dan 3↔7 yang bertukar), sedangkan kubik terbesar ≤ ${leftGroup || 0} adalah ${Math.floor(r / 10)}³ = ${Math.pow(Math.floor(r / 10), 3)}. Jadi jawabannya ${r}!`;
      const sol = buildGenericJarimatikaSolution(label, r, [
        `Pisah 3 digit kanan (${rightGroup}) → ekor ${n % 10} menghasilkan satuan ${r % 10}.`,
        `Cari kubik terbesar ≤ ${leftGroup} → puluhan = ${Math.floor(r / 10)}, hasil = ${r}.`,
      ]);
      return {
        opId: 'divisibility_mental',
        levelId: 'smp',
        problem: { a: r, b: 0 },
        label,
        answerDisplay: String(r),
        solution: sol,
        explanationText: explain,
        isCustomSolution: true,
        isOutOfModule: true,
        captureCandidate: {
          slug: 'vault-akar-kuadrat-kubik-niteni',
          existingVaultSlug: 'vault-akar-kuadrat-kubik-niteni',
          title: 'Akar Pangkat Tiga (∛) Kilat Vilokanam',
          suggestedTemplate: 'divisibility_mental',
          formulaNotation: '∛(ABC|DEF): satuan map₃(F) [2↔8, 3↔7]',
          keywords: ['akar pangkat 3', 'akar kubik', 'vilokanam', '∛'],
          summary: explain,
          whyExplanation: 'Digit satuan bilangan kubik 0–9 bersifat unik satu-ke-satu sehingga langsung terbaca tanpa pembagian panjang.',
          stepGuide: 'Pisah 3 digit dari kanan, petakan satuan (2↔8, 3↔7), lalu ambil akar pangkat 3 dari sisa digit kiri.',
        },
      };
    }
  }

  // C. Digital Root (Mod 9): "digital root 4567"
  const drMatch = lower.match(/\bdigital\s*root\s*(?:dari)?\s*(\d+)\b/);
  if (drMatch) {
    const numStr = drMatch[1];
    const n = parseInt(numStr, 10);
    const dr = n === 0 ? 0 : 1 + ((n - 1) % 9);
    const sumSteps = numStr.split('').join(' + ');
    const explain = `Digital root dari ${numStr} adalah ${dr}. Caranya dengan jari: jumlahkan digitnya (${sumSteps} = ${numStr.split('').reduce((s, d) => s + Number(d), 0)}) sambil membuang kelipatan 9 hingga tersisa satu angka yaitu ${dr}!`;
    const sol = buildGenericJarimatikaSolution(`Digital Root(${numStr})`, dr, [
      `Jumlahkan digit ${sumSteps} dan buang setiap kelipatan 9 di jari hingga tersisa ${dr}.`,
    ]);
    return {
      opId: 'divisibility_mental',
      levelId: 'smp',
      problem: { a: dr, b: 0 },
      label: `Digital Root(${numStr})`,
      answerDisplay: String(dr),
      solution: sol,
      explanationText: explain,
      isCustomSolution: true,
      isOutOfModule: true,
      captureCandidate: {
        slug: 'vault-digital-root-osculator-doomsday',
        existingVaultSlug: 'vault-digital-root-osculator-doomsday',
        title: 'Digital Root (Mod 9) & Uji Keterbagian Prima',
        suggestedTemplate: 'divisibility_mental',
        formulaNotation: 'dr(n) = 1 + ((n − 1) mod 9)',
        keywords: ['digital root', 'mod 9', 'casting out nines'],
        summary: explain,
        whyExplanation: 'Karena 10 ≡ 1 (mod 9), setiap bilangan kongruen dengan jumlah digitnya modulo 9.',
        stepGuide: 'Jumlahkan seluruh digit di jari dan buang kelipatan 9 hingga tersisa 1 digit.',
      },
    };
  }

  // D. Prime Divisibility check / Modulo: "apakah 238 habis dibagi 7", "125 mod 7", "50 dibagi 8 bersisa"
  const divCheckMatch =
    lower.match(/(?:apakah\s*)?(\d+)\s*(?:habis\s*dibagi|kelipatan)\s*(\d+)/) ||
    lower.match(/\b(\d+)\s*(?:mod|modulo)\s*(\d+)\b/);
  if (divCheckMatch) {
    const n = parseInt(divCheckMatch[1], 10);
    const d = parseInt(divCheckMatch[2], 10);
    if (d > 0) {
      const rem = n % d;
      const q = Math.floor(n / d);
      const isModWord = /\b(mod|modulo)\b/.test(lower);
      const label = isModWord ? `${n} mod ${d}` : `${n} ÷ ${d}`;
      const explain = isModWord
        ? `Hasil ${n} mod ${d} adalah ${rem}, karena ${n} = ${q} × ${d} + ${rem}.`
        : rem === 0
          ? `Ya, ${n} habis dibagi ${d} (${n} ÷ ${d} = ${q}, sisa 0).${d === 7 ? ` Dengan uji osculator ÷7: ${Math.floor(n / 10)} − 2×(${n % 10}) = ${Math.floor(n / 10) - 2 * (n % 10)} yang juga habis dibagi 7!` : ''}`
          : `Tidak, ${n} tidak habis dibagi ${d} karena ${n} = ${q} × ${d} dengan sisa ${rem}.`;
      const ansNum = isModWord ? rem : q;
      const sol = buildGenericJarimatikaSolution(
        label,
        ansNum,
        [explain],
        isModWord ? String(rem) : rem === 0 ? `${q} (Habis)` : `${q} sisa ${rem}`,
      );
      return {
        opId: 'divisibility_mental',
        levelId: 'smp',
        problem: { a: n, b: d },
        label,
        answerDisplay: sol.answerDisplay,
        solution: sol,
        explanationText: explain,
        isCustomSolution: true,
        isOutOfModule: true,
        captureCandidate: {
          slug: 'vault-digital-root-osculator-doomsday',
          existingVaultSlug: 'vault-digital-root-osculator-doomsday',
          title: 'Uji Keterbagian Prima & Modulo Jari',
          suggestedTemplate: 'divisibility_mental',
          formulaNotation: '7 | (10a+b) ⇔ 7 | (a−2b)',
          keywords: ['keterbagian', 'modulo', 'mod', 'habis dibagi'],
          summary: explain,
          whyExplanation: 'Osculator mengubah uji keterbagian bilangan besar menjadi operasi satuan kecil di jari.',
          stepGuide: 'Pisahkan satuan kanan, kalikan faktor osculator, lalu gabungkan ke sisa digit kiri.',
        },
      };
    }
  }

  // Guard: ignore pedagogical range literals like "6-10", "21-25" unless explicitly asking calculation
  if (!hasAskCue && /\b(?:\d{1,3}-\d{1,3})\b/.test(rawQuestion) && !/[+*/×÷^()]/.test(rawQuestion)) {
    return null;
  }

  return null;
}

/**
 * Parse natural Indonesian math questions — including multi-step KABATAKU expressions
 * like "-74 +23 x 4/5", fractions, powers, roots, percentages, negative numbers,
 * binary fingers, cube roots, and Vedic/Jarimatika advanced operations.
 */
export function parseMathQuestion(rawQuestion: string): ResolvedMathQuestion | null {
  const original = rawQuestion.trim();
  if (!original) return null;

  const lower = original.toLowerCase();
  const hasExplicitAskCue =
    /\b(berapa|berapakah|hasil|hasilnya|hitung|hitunglah|jawab|jawaban|tentukan|selesaikan|nilai)\b/.test(lower) ||
    lower.includes('=');

  // Skip concept/why questions about number ranges (e.g. "kenapa perkalian 6-10 harus melipat?")
  if (
    /\b(kenapa|mengapa|apa itu|bagaimana cara|jelaskan)\b/.test(lower) &&
    !hasExplicitAskCue &&
    /\b(perkalian|berhitung|rentang|langkah|aturan|jari|filosofi|trachtenberg|chisanbop|nikhilam)\b/.test(lower)
  ) {
    return null;
  }

  // 1. Trig finger: sin/cos/tan 0/30/45/60/90
  const trigMatch = lower.match(/\b(sinus|sin|kosinus|cos|tangen|tan)\s*(?:dari\s*)?(0|30|45|60|90)\s*(?:°|derajat)?\b/);
  if (trigMatch && !/[+\-*/×÷]/.test(lower.replace(trigMatch[0], ''))) {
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

  // 4. Advanced special recognizers (Binary fingers, Cube roots, Digital root, Modulo / Divisibility)
  const special = solveSpecialAdvancedMath(original, lower, hasExplicitAskCue);
  if (special) return special;

  // 5. Simple Percentage without extra chain operators: "30% dari 40"
  const pctMatch = lower.match(/^\s*(?:berapa\s*(?:hasil\s*(?:dari\s*)?)?)?(\d+)\s*(?:%|persen)\s*(?:dari|kali)\s*(\d+)\s*\??\s*$/);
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
    const sol = buildGenericJarimatikaSolution(label, exact, [
      `Hitung ${pct} per 100 dikali ${base} = ${formatAnswerDisplay(exact)}. Mengapa dibagi 100? Karena persen artinya "per seratus" bagian utuh.`,
    ]);
    return {
      opId: 'fraction_percent',
      levelId: 'sd',
      problem: { a: Math.max(1, Math.min(9, Math.round(pct / 10))), b: Math.max(10, Math.min(90, base)) },
      label,
      answerDisplay: formatAnswerDisplay(exact),
      solution: sol,
      explanationText: `Hasil dari ${label} adalah ${formatAnswerDisplay(exact)}. Caranya: kalikan ${pct} dengan ${base} menjadi ${pct * base}, lalu bagi dengan 100 karena arti persen adalah per seratus.`,
      isCustomSolution: true,
    };
  }

  // 6. Simple square root / log2 / 2^n / single-number square (when no multi-step operators follow)
  const simpleRootMatch = lower.match(/^\s*(?:berapa\s*)?(?:akar(?:\s*kuadrat)?(?:\s*dari)?|√)\s*(\d+)\s*\??\s*$/);
  if (simpleRootMatch) {
    const sq = parseInt(simpleRootMatch[1], 10);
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

  const simplePow2Match = lower.match(/^\s*(?:berapa\s*)?2\s*(?:\^|pangkat)\s*([1-6])\s*\??\s*$/);
  if (simplePow2Match) {
    const exp = parseInt(simplePow2Match[1], 10);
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

  const simpleSqMatch = lower.match(/^\s*(?:berapa\s*)?(\d+)\s*(?:kuadrat|²|\^\s*2)\s*\??\s*$/);
  if (simpleSqMatch) {
    const a = parseInt(simpleSqMatch[1], 10);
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
    if (a > 15 && a <= 999) {
      const res = a * a;
      const trickNote =
        a % 10 === 5
          ? ` Trik cepat Ekadhikena akhiran 5: kalikan ${Math.floor(a / 10)} × ${Math.floor(a / 10) + 1} = ${Math.floor(a / 10) * (Math.floor(a / 10) + 1)} lalu tempelkan 25 → ${res}!`
          : a >= 85 && a <= 115
            ? ` Trik Yavadunam (basis 100): selisih dari 100 adalah ${a - 100}, sehingga bagian depan = ${a + (a - 100)} dan kuadrat selisih = ${(a - 100) ** 2} → ${res}.`
            : '';
      const sol = buildGenericJarimatikaSolution(`${a}²`, res, [
        `Hitung ${a} × ${a} = ${res}.${trickNote}`,
      ]);
      return {
        opId: 'jarimatika_advanced',
        levelId: 'smp',
        problem: { a, b: a },
        label: `${a}²`,
        answerDisplay: String(res),
        solution: sol,
        explanationText: `Hasil ${a} kuadrat (${a}²) adalah ${res}.${trickNote}`,
        isCustomSolution: true,
        isOutOfModule: true,
        captureCandidate: {
          slug: 'vault-kuadrat-ekhiran5-yavadunam',
          existingVaultSlug: 'vault-kuadrat-ekhiran5-yavadunam',
          title: 'Kuadrat Kilat Berakhiran 5 & Yavadunam Basis 100',
          suggestedTemplate: 'jarimatika_advanced',
          formulaNotation: '(10n+5)² = 100·n(n+1) + 25',
          keywords: ['kuadrat', '75 kuadrat', '88 kuadrat', 'yavadunam'],
          summary: `Kuadrat cepat untuk ${a}² = ${res}.${trickNote}`,
          whyExplanation: 'Identitas aljabar (10n+5)² dan (100±d)² memisahkan bagian ratusan dan kuadrat satuannya.',
          stepGuide: 'Tentukan selisih/basis di tangan kiri lalu tempelkan kuadrat satuan di kanan.',
        },
      };
    }
  }

  // 7. Counting single number: "cara jari angka 47", "tunjukkan angka 85"
  const countMatch = lower.match(/\b(?:bentuk|tunjukkan|cara\s*jari|posisi\s*jari|angka)\s*(\d{1,3})\b/);
  if (countMatch && !/[+\-*/×÷^]/.test(lower)) {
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

  // Guard: ignore pedagogical range literals like "6-10", "11-15", "16-20", "21-25" in concept questions
  if (
    (/\b(?:kenapa|mengapa|bagaimana|apa\s+itu|jelaskan|filosofi|aturan|rumus)\b/.test(lower) ||
      !hasExplicitAskCue) &&
    /\b(?:1-9|1-10|1-100|6-10|11-15|16-20|21-25|26-30|31-50|51-100|91-95|96-100)\b/.test(original) &&
    !/[+*/×÷^()=]/.test(original)
  ) {
    return null;
  }

  // 8. Check exact simple 2-operand integer arithmetic FIRST for built-in Jarimatika 3D steps
  const cleanBinaryCheck = original
    .toLowerCase()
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
    .replace(/\(\s*(-?\d+)\s*\)/g, ' $1 ')
    .replace(/\b(?:berapa|berapakah|hasil|hasilnya|dari|hitung|hitunglah|jawab|jawaban)\b/gi, ' ')
    .replace(/[?=]/g, ' ')
    .trim();

  const pureBinary = cleanBinaryCheck.match(/^(-?\d+)\s*([+\-*/])\s*(-?\d+)$/);
  if (pureBinary) {
    const a = parseInt(pureBinary[1], 10);
    const sym = pureBinary[2];
    const b = parseInt(pureBinary[3], 10);
    if (Number.isFinite(a) && Number.isFinite(b)) {
      if (sym === '+' || sym === '-') {
        const isSub = sym === '-';
        const result = isSub ? a - b : a + b;
        const label = `${a} ${isSub ? '−' : '+'} ${b < 0 ? `(${b})` : b}`;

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
        } else if (!isSub && result <= 99) {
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
        } else if (isSub && a >= b && a <= 99) {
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

        // Large subtraction from power of 10 (e.g. 1000 - 364) or multi-digit addition/subtraction
        const isPower10Sub = isSub && /^10+$/.test(String(a)) && a >= 100 && b < a;
        const extraNote = isPower10Sub
          ? ` Trik cepat komplemen basis 10 (All from 9, Last from 10): kurangkan tiap digit ${b} dari 9 dan digit terakhir dari 10 → ${result}!`
          : '';
        const sol = buildGenericJarimatikaSolution(label, result, [
          `Hitung ${label} = ${result} per nilai tempat puluhan kiri & satuan kanan.${extraNote}`,
        ]);
        return {
          opId: isSub ? 'subtraction' : 'addition',
          levelId: 'umum',
          problem: { a, b },
          label,
          answerDisplay: formatAnswerDisplay(result),
          solution: sol,
          explanationText: `Hasil dari ${label} adalah ${result}.${extraNote}`,
          isCustomSolution: true,
          isOutOfModule: Math.abs(a) > 99 || Math.abs(b) > 99 || Math.abs(result) > 99,
          captureCandidate:
            Math.abs(a) > 99 || Math.abs(b) > 99
              ? {
                  slug: isPower10Sub ? 'vault-komplemen-basis-10n' : 'vault-aha-pelangi-6digit',
                  existingVaultSlug: isPower10Sub ? 'vault-komplemen-basis-10n' : 'vault-aha-pelangi-6digit',
                  title: isPower10Sub
                    ? 'Pengurangan Komplementer Basis 10ⁿ (All from 9, Last from 10)'
                    : 'Operasi Penjumlahan/Pengurangan Bilangan Besar',
                  suggestedTemplate: isPower10Sub ? 'divisibility_mental' : 'mixed_expression',
                  formulaNotation: isPower10Sub ? '10ⁿ − d₁..dₖ = (9−d₁)..(10−dₖ)' : 'A ± B per zona nilai tempat',
                  keywords: ['komplemen', 'basis 10', 'bilangan besar'],
                  summary: `Hasil ${label} = ${result}.${extraNote}`,
                  whyExplanation: 'Nilai tempat di atas 99 dapat diselesaikan memakai komplemen basis 10 atau carry zona AHA.',
                  stepGuide: 'Proses satuan, puluhan, ratusan, dan carry antar zona.',
                }
              : undefined,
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
        // Advanced multiplication (e.g. 23×24, 98×97, 43×47, 36×44, 74×11, 24×25, 456×258)
        let trickHint = `Perkalian ${a} × ${b} = ${result}.`;
        let vaultSlug = 'vault-perkalian-21-25';
        let tpl: DynamicTemplateKind = 'jarimatika_advanced';
        if (a >= 21 && a <= 25 && b >= 21 && b <= 25) {
          const t1 = a - 20;
          const t2 = b - 20;
          trickHint = `Jarimatika Kelas 21–25: simpan 400 + 20(${t1}+${t2}) + (${t1}×${t2}) = 400 + ${20 * (t1 + t2)} + ${t1 * t2} = ${result}!`;
          vaultSlug = 'vault-perkalian-21-25';
        } else if (a >= 26 && a <= 30 && b >= 26 && b <= 30) {
          const t1 = a - 25;
          const t2 = b - 25;
          const s1 = 30 - a;
          const s2 = 30 - b;
          trickHint = `Jarimatika Kelas 26–30: simpan 600 + 30(${t1}+${t2}) + (${s1}×${s2}) = 600 + ${30 * (t1 + t2)} + ${s1 * s2} = ${result}!`;
          vaultSlug = 'vault-perkalian-26-30';
        } else if (a >= 85 && a <= 115 && b >= 85 && b <= 115) {
          const d1 = 100 - a;
          const d2 = 100 - b;
          const front = a - d2;
          const back = d1 * d2;
          trickHint =
            back < 0
              ? `Trik Nikhilam Basis 100 (beda tanda): selisih (${d1}) & (${d2}) dari 100 → (${front} × 100) − ${Math.abs(back)} = ${front * 100} − ${Math.abs(back)} = ${result}!`
              : back >= 100
                ? `Trik Nikhilam Basis 100 (dengan simpan): selisih (${d1}) & (${d2}) → depan ${front}×100 + (${d1}×${d2} = ${back}) = ${result}!`
                : `Trik Nikhilam Basis 100: selisih (${d1}) & (${d2}) dari 100 → depan = ${front}, belakang = ${d1}×${d2} = ${String(back).padStart(2, '0')} → ${result}!`;
          vaultSlug = 'vault-nikhilam-basis-100-1000';
        } else if (b === 11 || a === 11) {
          vaultSlug = 'vault-perkalian-11-dan-kembar-10';
          trickHint = `Trik Kilat ×11: jumlahkan digit bersebelahan dan sisipkan di tengah (dengan carry jika ≥10) → ${result}!`;
        } else if (b === 25 || b === 125 || b === 5 || b === 50 || a === 25 || a === 125) {
          vaultSlug = 'vault-trik-faktor-5-25-125';
          tpl = 'divisibility_mental';
          trickHint = `Trik Faktor Kelipatan 10: ubah ×25=(÷4)×100 atau ×125=(÷8)×1.000 → ${result}!`;
        } else if (a >= 100 || b >= 100) {
          vaultSlug = 'vault-perkalian-silang-butterfly';
          trickHint = `Perkalian Silang Vertically & Crosswise (Butterfly): kalikan silang per kolom nilai tempat sambil menyimpan carry di jari → ${result}!`;
        } else if (
          Math.floor(a / 10) === Math.floor(b / 10) &&
          (a % 10) + (b % 10) === 10 &&
          a > 10
        ) {
          const p = Math.floor(a / 10);
          vaultSlug = 'vault-perkalian-11-dan-kembar-10';
          trickHint = `Trik Puluhan Kembar & Satuan Jumlah 10: depan = ${p}×${p + 1} = ${p * (p + 1)}, belakang = ${a % 10}×${b % 10} = ${(a % 10) * (b % 10)} → ${result}!`;
        }

        const sol = buildGenericJarimatikaSolution(label, result, [trickHint]);
        return {
          opId: result < 0 ? 'integers' : 'jarimatika_advanced',
          levelId: a > 20 || b > 20 ? 'smp' : 'sd',
          problem: { a, b },
          label,
          answerDisplay: formatAnswerDisplay(result),
          solution: sol,
          explanationText: `Hasil dari ${label} adalah ${result}. ${trickHint}`,
          isCustomSolution: true,
          isOutOfModule: a > 20 || b > 20 || a < 1 || b < 1,
          captureCandidate:
            a > 20 || b > 20
              ? {
                  slug: vaultSlug,
                  existingVaultSlug: vaultSlug,
                  title: `Perkalian Lanjut Jarimatika (${label})`,
                  suggestedTemplate: tpl,
                  formulaNotation: `${label} = ${result}`,
                  keywords: ['perkalian lanjut', String(a), String(b)],
                  summary: trickHint,
                  whyExplanation: 'Memanfaatkan basis puluhan/ratusan dan selisih jari agar tidak perlu menghafal perkalian besar.',
                  stepGuide: trickHint,
                }
              : undefined,
        };
      }

      if (sym === '/' && b !== 0) {
        const exact = a / b;
        const isExactInt = Math.abs(exact - Math.round(exact)) < 1e-9;
        const result = isExactInt ? Math.round(exact) : Number(exact.toFixed(4));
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
        const rem = a % b;
        const q = Math.floor(a / b);
        const remNote = !isExactInt && Number.isInteger(a) && Number.isInteger(b)
          ? ` (atau ${q} sisa ${rem}, pecahan ${a / (gcd(a, b) || 1)}/${b / (gcd(a, b) || 1)})`
          : '';
        const sol = buildGenericJarimatikaSolution(label, result, [
          `Membagi ${a} ke ${b} kelompok yang sama menghasilkan ${formatAnswerDisplay(result)}${remNote}.`,
        ]);
        return {
          opId: 'division',
          levelId: 'sd',
          problem: { a, b },
          label,
          answerDisplay: formatAnswerDisplay(result),
          solution: sol,
          explanationText: `Hasil dari ${a} dibagi ${b} adalah ${formatAnswerDisplay(result)}${remNote}.`,
          isCustomSolution: true,
          isOutOfModule: !isExactInt || a > 100,
          captureCandidate:
            !isExactInt || a > 100
              ? {
                  slug: 'vault-pembagian-3digit-dan-sisa',
                  existingVaultSlug: 'vault-pembagian-3digit-dan-sisa',
                  title: 'Pembagian Bersisa & Desimal Lanjut',
                  suggestedTemplate: 'divisibility_mental',
                  formulaNotation: 'N = q·d + r',
                  keywords: ['pembagian bersisa', 'pembagian desimal', String(a), String(b)],
                  summary: `Hasil ${label} = ${formatAnswerDisplay(result)}${remNote}.`,
                  whyExplanation: 'Jika bilangan tidak habis dibagi, sisa pembagian dapat ditulis sebagai pecahan atau desimal.',
                  stepGuide: 'Cari kelipatan pembagi terdekat terlebih dahulu lalu ubah sisanya menjadi pecahan/desimal.',
                }
              : undefined,
        };
      }
    }
  }

  // 9. Multi-step KABATAKU / PEMDAS expression evaluator: e.g. "-74 +23 x 4/5", "(8 - (-13)) * 2", "1/2 + 3/4 * 2/3"
  const exprStr = extractNormalizedExpression(original);
  if (!exprStr) return null;

  const tokens = tokenizeExpression(exprStr);
  if (!tokens) return null;

  const evaluated = evaluateExpressionTokens(tokens);
  if (!evaluated) return null;

  const displayLabel = exprStr
    .replace(/\*/g, '×')
    .replace(/\//g, '/')
    .replace(/ - /g, ' − ');

  const sol = buildMultiStepSolution(displayLabel, evaluated.value, evaluated.traces);
  const ansDisp = sol.answerDisplay;
  const spokenAns = toSpokenNumber(sol.result);
  const exactFracText =
    evaluated.value.isExactRational && evaluated.value.den !== 1
      ? ` (atau dalam pecahan tepat ${evaluated.value.num}/${evaluated.value.den})`
      : '';

  const explainStepsText = evaluated.traces
    .map((t, i) => `Langkah ${i + 1}: ${t.desc}.`)
    .join(' ');

  const explanationText =
    `Hasil dari ${displayLabel} adalah ${ansDisp}${exactFracText} (${spokenAns}). ` +
    `Mengapa urutannya demikian? Karena menurut aturan KABATAKU (Kurung, Pangkat/Akar, Kali/Bagi dari kiri, baru Tambah/Kurang), kita tidak boleh langsung menjumlah atau mengurangi dari kiri ke kanan jika masih ada perkalian, pembagian, atau tanda kurung. ` +
    `${explainStepsText} Perhatikan perubahan langkah jarinya di layar 3D ya!`;

  return {
    opId: 'mixed_expression',
    levelId: evaluated.value.den !== 1 || sol.result < 0 ? 'smp' : 'sd',
    problem: { a: Math.round(sol.result), b: evaluated.opCount },
    label: displayLabel,
    answerDisplay: ansDisp,
    solution: sol,
    explanationText,
    isCustomSolution: true,
    isOutOfModule: true,
    captureCandidate: {
      slug:
        evaluated.opCount === 1 && evaluated.value.den !== 1
          ? 'vault-pecahan-campuran-operasi'
          : 'vault-operasi-bertingkat-kabataku',
      existingVaultSlug:
        evaluated.opCount === 1 && evaluated.value.den !== 1
          ? 'vault-pecahan-campuran-operasi'
          : 'vault-operasi-bertingkat-kabataku',
      title: `Operasi Bertingkat KABATAKU (${displayLabel})`,
      suggestedTemplate: 'mixed_expression',
      formulaNotation: `${displayLabel} = ${ansDisp}${evaluated.value.isExactRational && evaluated.value.den !== 1 ? ` (${evaluated.value.num}/${evaluated.value.den})` : ''}`,
      keywords: ['kabataku', 'pemdas', 'operasi bertingkat', 'pecahan', 'campuran'],
      summary: `${displayLabel} = ${ansDisp}${exactFracText}. ${explainStepsText}`,
      whyExplanation:
        'Aturan KABATAKU mendahulukan kurung, pangkat/akar, lalu perkalian & pembagian sebelum penjumlahan & pengurangan agar nilai pengelompokan terhitung utuh lebih dulu.',
      stepGuide: explainStepsText,
    },
  };
}
