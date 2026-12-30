// ============================================================================
// Jarimatika & Kurikulum Merdeka 3D Math Engine
// ----------------------------------------------------------------------------
// Pure, framework-agnostic functions covering canonical Jarimatika plus
// Kurikulum Merdeka math operations (SD, SMP, SMA, Umum) and extensible
// templates managed by the Multi-Agent Curriculum Updater.
// ============================================================================

// Index order is always: [thumb, index, middle, ring, pinky]
export type FingerArray = [boolean, boolean, boolean, boolean, boolean];

const FIST: FingerArray = [false, false, false, false, false];
const OPEN_FIVE: FingerArray = [true, true, true, true, true];

export interface PoseStep {
  /** Fingers (up = true) on the LEFT hand. */
  left: FingerArray;
  /** Fingers (up = true) on the RIGHT hand. */
  right: FingerArray;
  /** Indonesian narration for this step. */
  text: string;
  /** Which hand to highlight for this step. */
  highlight?: 'left' | 'right' | 'both' | null;
  /** Optional explicit hand badge labels for specialized topics (angles, trig, calculus, negatives). */
  leftLabel?: string | number;
  rightLabel?: string | number;
}

export type BuiltinOperation =
  | 'counting'
  | 'addition'
  | 'subtraction'
  | 'multiplication'
  | 'multiplication_11_15'
  | 'multiplication_16_20'
  | 'division'
  | 'kpk_fpb'
  | 'fraction_percent'
  | 'angle_classify'
  | 'integers'
  | 'power_root'
  | 'linear_algebra'
  | 'angle_geometry'
  | 'trig_finger'
  | 'exponent_log'
  | 'calculus_derivative'
  | 'calculus_integral';

export type DynamicTemplateKind =
  | 'limit_poly'
  | 'factorial_perm'
  | 'arith_seq'
  | 'radian_deg'
  | 'percent_discount';

export type Operation = BuiltinOperation | string;

export interface Problem {
  a: number;
  b: number;
  variant?: string;
}

export interface Solution {
  result: number;
  answerDisplay: string;
  answerType: 'number' | 'choice';
  choices?: string[];
  steps: PoseStep[];
}

// ---------------------------------------------------------------------------
// Finger encodings
// ---------------------------------------------------------------------------

/** SATUAN encoding: map a single digit (0-9) to the fingers that are UP. */
export function digitToFingers(d: number): FingerArray {
  const up: FingerArray = [false, false, false, false, false];
  const clamped = Math.max(0, Math.min(9, Math.floor(d)));
  if (clamped <= 0) return up;
  if (clamped <= 4) {
    for (let i = 1; i <= clamped; i++) up[i] = true;
    return up;
  }
  up[0] = true; // thumb = 5
  const rest = clamped - 5;
  for (let i = 1; i <= rest; i++) up[i] = true;
  return up;
}

/** Inverse of digitToFingers. */
export function fingersToDigit(up: FingerArray): number {
  if (!up[0] && !up[1] && !up[2] && !up[3] && !up[4]) return 0;
  if (up[0]) {
    let rest = 0;
    for (let i = 1; i <= 4; i++) if (up[i]) rest++;
    return 5 + rest;
  }
  let count = 0;
  for (let i = 1; i <= 4; i++) if (up[i]) count++;
  return count;
}

/** Show integer 0..99 on left (tens) + right (units) hands. */
function numberToHands(n: number): { left: FingerArray; right: FingerArray } {
  const clamped = Math.max(0, Math.min(99, Math.abs(Math.round(n))));
  return {
    left: digitToFingers(Math.floor(clamped / 10)),
    right: digitToFingers(clamped % 10),
  };
}

/** Fold `foldCount` (0..5) fingers starting from the pinky. */
function foldFromPinky(foldCount: number): FingerArray {
  const up: FingerArray = [true, true, true, true, true];
  const fold = Math.max(0, Math.min(5, Math.floor(foldCount)));
  for (let k = 0; k < fold; k++) up[4 - k] = false;
  return up;
}

export function multiplyToFingers(n: number): FingerArray {
  return foldFromPinky(n - 5);
}

export function fingersToMultiplyValue(up: FingerArray): number {
  const standing = up.filter(Boolean).length;
  return 10 - standing;
}

export function multiply11_15ToFingers(n: number): FingerArray {
  return foldFromPinky(n - 10);
}

export function multiply16_20ToFingers(n: number): FingerArray {
  return foldFromPinky(n - 15);
}

// ---------------------------------------------------------------------------
// Core & Kurikulum Merdeka Solvers
// ---------------------------------------------------------------------------

function describeRightDigit(d: number): string {
  switch (d) {
    case 1:
      return 'jari telunjuk';
    case 2:
      return 'jari telunjuk dan tengah';
    case 3:
      return 'jari telunjuk, tengah, dan manis';
    case 4:
      return 'empat jari selain ibu jari';
    case 5:
      return 'ibu jari saja';
    case 6:
      return 'ibu jari dan telunjuk';
    case 7:
      return 'ibu jari, telunjuk, dan tengah';
    case 8:
      return 'ibu jari, telunjuk, tengah, dan manis';
    case 9:
      return 'semua lima jari tangan kanan';
    default:
      return 'tangan tertutup';
  }
}

function wrapNum(result: number, steps: PoseStep[]): Solution {
  return {
    result,
    answerDisplay: String(result),
    answerType: 'number',
    steps,
  };
}

export function solveCounting(n: number): Solution {
  const clamped = Math.max(1, Math.min(10, Math.floor(n)));
  if (clamped === 10) {
    return wrapNum(10, [
      {
        left: FIST,
        right: FIST,
        text: 'Posisi awal: kedua tangan terkepal (0). Tangan kanan untuk satuan (1–9), tangan kiri untuk puluhan (10–90).',
        highlight: 'both',
        leftLabel: '0',
        rightLabel: '0',
      },
      {
        left: FIST,
        right: digitToFingers(9),
        text: 'Tangan kanan hanya bisa menunjukkan sampai 9 (semua 5 jari terbuka).',
        highlight: 'right',
      },
      {
        left: digitToFingers(1),
        right: FIST,
        text: 'Untuk angka 10, tutup tangan kanan (0) dan buka jari telunjuk tangan kiri (puluhan = 10).',
        highlight: 'left',
      },
    ]);
  }
  return wrapNum(clamped, [
    {
      left: FIST,
      right: FIST,
      text: 'Posisi awal: kedua tangan terkepal (0). Siapkan tangan kanan untuk satuan.',
      highlight: 'right',
      leftLabel: '0',
      rightLabel: '0',
    },
    {
      left: FIST,
      right: digitToFingers(clamped),
      text: `Hitung ${clamped}. Buka ${describeRightDigit(clamped)} untuk menunjukkan angka ${clamped}.`,
      highlight: 'right',
    },
  ]);
}

export function solveAddition(a: number, b: number): Solution {
  const steps: PoseStep[] = [];
  let tens = Math.floor(a / 10);
  let units = a % 10;

  steps.push({
    left: FIST,
    right: FIST,
    text: `Posisi awal penjumlahan ${a} + ${b}: kedua tangan terkepal (0). Tangan kiri = puluhan, tangan kanan = satuan.`,
    highlight: 'both',
    leftLabel: '0',
    rightLabel: '0',
  });

  steps.push({
    left: digitToFingers(tens),
    right: digitToFingers(units),
    text: `Tunjukkan bilangan ${a}: tangan kiri ${tens ? tens * 10 : 'kosong'} dan tangan kanan ${units}.`,
    highlight: 'both',
  });

  const bTens = Math.floor(b / 10);
  const bUnits = b % 10;
  const result = a + b;

  if (bTens > 0) {
    const prevTens = tens;
    tens += bTens;
    steps.push({
      left: digitToFingers(tens),
      right: digitToFingers(units),
      text: `Tambahkan ${bTens * 10} di tangan kiri: ${prevTens * 10} + ${bTens * 10} = ${tens * 10}.${bUnits === 0 ? ` Hasilnya ${a} + ${b} = ${result}.` : ''}`,
      highlight: 'left',
    });
  }

  if (bUnits > 0) {
    const sum = units + bUnits;
    if (sum >= 10) {
      const carryResult = sum - 10;
      tens += 1;
      steps.push({
        left: digitToFingers(tens),
        right: digitToFingers(carryResult),
        text: `Tambahkan ${bUnits} di tangan kanan: ${units} + ${bUnits} = ${sum}. Simpan 10 ke tangan kiri (${tens * 10}) dan sisakan ${carryResult} di tangan kanan → hasilnya ${a} + ${b} = ${result}.`,
        highlight: 'both',
      });
      units = carryResult;
    } else {
      const prevUnits = units;
      units = sum;
      steps.push({
        left: digitToFingers(tens),
        right: digitToFingers(units),
        text: `Tambahkan ${bUnits} di tangan kanan: ${prevUnits} + ${bUnits} = ${units}. Hasilnya ${a} + ${b} = ${result}.`,
        highlight: 'both',
      });
    }
  }

  return wrapNum(result, steps);
}

export function solveSubtraction(a: number, b: number): Solution {
  const steps: PoseStep[] = [];
  let tens = Math.floor(a / 10);
  let units = a % 10;

  steps.push({
    left: FIST,
    right: FIST,
    text: `Posisi awal pengurangan ${a} − ${b}: kedua tangan terkepal (0). Tangan kiri = puluhan, tangan kanan = satuan.`,
    highlight: 'both',
    leftLabel: '0',
    rightLabel: '0',
  });

  steps.push({
    left: digitToFingers(tens),
    right: digitToFingers(units),
    text: `Tunjukkan bilangan ${a}: tangan kiri ${tens ? tens * 10 : 'kosong'} dan tangan kanan ${units}.`,
    highlight: 'both',
  });

  const bTens = Math.floor(b / 10);
  const bUnits = b % 10;
  const result = a - b;

  if (bTens > 0) {
    const prevTens = tens;
    tens -= bTens;
    steps.push({
      left: digitToFingers(tens),
      right: digitToFingers(units),
      text: `Kurangi ${bTens * 10} di tangan kiri: ${prevTens * 10} − ${bTens * 10} = ${tens * 10}.${bUnits === 0 ? ` Hasilnya ${a} − ${b} = ${result}.` : ''}`,
      highlight: 'left',
    });
  }

  if (bUnits > 0) {
    const diff = units - bUnits;
    if (diff < 0) {
      const borrowed = units + 10 - bUnits;
      tens -= 1;
      steps.push({
        left: digitToFingers(tens),
        right: digitToFingers(borrowed),
        text: `Kurangi ${bUnits} di tangan kanan: ${units} − ${bUnits} tidak cukup. Pinjam 10 dari tangan kiri (sisa ${tens * 10}), lalu ${units + 10} − ${bUnits} = ${borrowed} → hasilnya ${a} − ${b} = ${result}.`,
        highlight: 'both',
      });
      units = borrowed;
    } else {
      const prevUnits = units;
      units = diff;
      steps.push({
        left: digitToFingers(tens),
        right: digitToFingers(units),
        text: `Kurangi ${bUnits} di tangan kanan: ${prevUnits} − ${bUnits} = ${units}. Hasilnya ${a} − ${b} = ${result}.`,
        highlight: 'both',
      });
    }
  }

  return wrapNum(result, steps);
}

export function solveMultiplication(a: number, b: number): Solution {
  const leftPose = multiplyToFingers(a);
  const rightPose = multiplyToFingers(b);
  const foldedA = a - 5;
  const foldedB = b - 5;
  const upA = 10 - a;
  const upB = 10 - b;
  const tensDigit = foldedA + foldedB;
  const unitsDigit = upA * upB;
  const result = tensDigit * 10 + unitsDigit;
  const resultHands = result < 100 ? numberToHands(result) : { left: leftPose, right: rightPose };

  return wrapNum(result, [
    {
      left: OPEN_FIVE,
      right: OPEN_FIVE,
      text: `Posisi awal perkalian 6–10: buka kelima jari kedua tangan (masing-masing tangan mulai dari nilai 5).`,
      highlight: 'both',
      leftLabel: '5',
      rightLabel: '5',
    },
    {
      left: leftPose,
      right: OPEN_FIVE,
      text: `Bentuk ${a} di tangan kiri: lipat ${foldedA} jari dari kelingking (${a} − 5 = ${foldedA}).`,
      highlight: 'left',
      leftLabel: a,
      rightLabel: '5',
    },
    {
      left: leftPose,
      right: rightPose,
      text: `Bentuk ${b} di tangan kanan: lipat ${foldedB} jari (${b} − 5 = ${foldedB}). Terlipat: (${foldedA}+${foldedB})×10 = ${tensDigit * 10}; berdiri: ${upA}×${upB} = ${unitsDigit}.`,
      highlight: 'both',
      leftLabel: a,
      rightLabel: b,
    },
    {
      left: resultHands.left,
      right: resultHands.right,
      text: `Gabungkan hasilnya: ${tensDigit * 10} + ${unitsDigit} = ${result}. Jadi ${a} × ${b} = ${result}.`,
      highlight: 'both',
      leftLabel: result < 100 ? Math.floor(result / 10) * 10 || '' : a,
      rightLabel: result < 100 ? result % 10 : b,
    },
  ]);
}

export function solveMultiplication11_15(a: number, b: number): Solution {
  const leftPose = multiply11_15ToFingers(a);
  const rightPose = multiply11_15ToFingers(b);
  const foldedA = a - 10;
  const foldedB = b - 10;
  const tensVal = (foldedA + foldedB) * 10;
  const unitsVal = foldedA * foldedB;
  const result = 100 + tensVal + unitsVal;

  return wrapNum(result, [
    {
      left: OPEN_FIVE,
      right: OPEN_FIVE,
      text: `Posisi awal perkalian belasan 11–15: buka 5 jari di kedua tangan dan simpan angka dasar 100 di ingatan.`,
      highlight: 'both',
      leftLabel: '10',
      rightLabel: '10',
    },
    {
      left: leftPose,
      right: OPEN_FIVE,
      text: `Bentuk ${a} di tangan kiri: lipat ${foldedA} jari dari kelingking (${a} − 10 = ${foldedA}).`,
      highlight: 'left',
      leftLabel: a,
      rightLabel: '10',
    },
    {
      left: leftPose,
      right: rightPose,
      text: `Lipat ${foldedB} jari di tangan kanan (${b} − 10). Puluhan = (${foldedA}+${foldedB})×10 = ${tensVal}; satuan = ${foldedA}×${foldedB} = ${unitsVal}. Total = 100 + ${tensVal} + ${unitsVal} = ${result}.`,
      highlight: 'both',
      leftLabel: a,
      rightLabel: b,
    },
  ]);
}

export function solveMultiplication16_20(a: number, b: number): Solution {
  const leftPose = multiply16_20ToFingers(a);
  const rightPose = multiply16_20ToFingers(b);
  const foldedA = a - 15;
  const foldedB = b - 15;
  const upA = 20 - a;
  const upB = 20 - b;
  const twentiesVal = (foldedA + foldedB) * 20;
  const unitsVal = upA * upB;
  const result = 200 + twentiesVal + unitsVal;

  return wrapNum(result, [
    {
      left: OPEN_FIVE,
      right: OPEN_FIVE,
      text: `Posisi awal perkalian 16–20: buka 5 jari di kedua tangan dan simpan angka dasar 200 di ingatan.`,
      highlight: 'both',
      leftLabel: '15',
      rightLabel: '15',
    },
    {
      left: leftPose,
      right: OPEN_FIVE,
      text: `Bentuk ${a} di tangan kiri: lipat ${foldedA} jari dari kelingking (${a} − 15 = ${foldedA}, tiap jari terlipat = 20).`,
      highlight: 'left',
      leftLabel: a,
      rightLabel: '15',
    },
    {
      left: leftPose,
      right: rightPose,
      text: `Lipat ${foldedB} jari di tangan kanan (${b} − 15). Terlipat: (${foldedA}+${foldedB})×20 = ${twentiesVal}; berdiri: ${upA}×${upB} = ${unitsVal}. Total = 200 + ${twentiesVal} + ${unitsVal} = ${result}.`,
      highlight: 'both',
      leftLabel: a,
      rightLabel: b,
    },
  ]);
}

export function solveDivision(dividend: number, divisor: number): Solution {
  const quotient = Math.round(dividend / divisor);
  const leftPose = multiplyToFingers(quotient);
  const rightPose = multiplyToFingers(divisor);
  const foldedQ = quotient - 5;
  const foldedD = divisor - 5;
  const upQ = 10 - quotient;
  const upD = 10 - divisor;
  const tensPart = (foldedQ + foldedD) * 10;
  const unitsPart = upQ * upD;

  return wrapNum(quotient, [
    {
      left: FIST,
      right: OPEN_FIVE,
      text: `Posisi awal pembagian ${dividend} ÷ ${divisor}: buka 5 jari tangan kanan untuk membentuk pembagi ${divisor}.`,
      highlight: 'right',
      leftLabel: '?',
      rightLabel: '5',
    },
    {
      left: FIST,
      right: rightPose,
      text: `Tunjukkan pembagi ${divisor} di tangan kanan (lipat ${foldedD} jari dari kelingking, berdiri ${upD}).`,
      highlight: 'right',
      leftLabel: '?',
      rightLabel: divisor,
    },
    {
      left: leftPose,
      right: rightPose,
      text: `Pasangkan tangan kiri dengan melipat ${foldedQ} jari (berdiri ${upQ}) → angka ${quotient}. Cek: (${foldedQ}+${foldedD})×10 + (${upQ}×${upD}) = ${tensPart} + ${unitsPart} = ${dividend}. Jadi ${dividend} ÷ ${divisor} = ${quotient}.`,
      highlight: 'both',
      leftLabel: quotient,
      rightLabel: divisor,
    },
  ]);
}

// ---------------------------------------------------------------------------
// Kurikulum Merdeka Extensions (SD Fase B-C, SMP Fase D, SMA Fase E-F)
// ---------------------------------------------------------------------------

function gcd(x: number, y: number): number {
  let a = Math.abs(x);
  let b = Math.abs(y);
  while (b !== 0) {
    const t = a % b;
    a = b;
    b = t;
  }
  return a;
}

export function solveKpkFpb(a: number, b: number, variant = 'kpk'): Solution {
  const mode = variant === 'fpb' ? 'fpb' : 'kpk';
  const g = gcd(a, b);
  const l = Math.round((a * b) / g);
  const result = mode === 'kpk' ? l : g;
  const finalHands = numberToHands(result);

  if (mode === 'kpk') {
    const multA = Array.from({ length: Math.min(6, Math.ceil(l / a)) }, (_, i) => a * (i + 1)).join(', ');
    const multB = Array.from({ length: Math.min(6, Math.ceil(l / b)) }, (_, i) => b * (i + 1)).join(', ');
    return wrapNum(result, [
      {
        left: digitToFingers(Math.min(9, a)),
        right: digitToFingers(Math.min(9, b)),
        text: `Cari KPK dari ${a} dan ${b}. Tunjukkan bilangan ${a} di kiri dan ${b} di kanan.`,
        highlight: 'both',
        leftLabel: a,
        rightLabel: b,
      },
      {
        left: digitToFingers(Math.min(9, a)),
        right: digitToFingers(Math.min(9, b)),
        text: `Daftar kelipatan ${a}: ${multA}. Daftar kelipatan ${b}: ${multB}. Bilangan persekutuan terkecil yang sama adalah ${l}.`,
        highlight: 'both',
        leftLabel: a,
        rightLabel: b,
      },
      {
        left: finalHands.left,
        right: finalHands.right,
        text: `Tunjukkan hasil KPK = ${l} dengan formasi puluhan-satuan Jarimatika.`,
        highlight: 'both',
      },
    ]);
  }

  return wrapNum(result, [
    {
      left: digitToFingers(Math.min(9, a)),
      right: digitToFingers(Math.min(9, b)),
      text: `Cari FPB dari ${a} dan ${b}. Bandingkan kedua bilangan pada tangan kiri (${a}) dan kanan (${b}).`,
      highlight: 'both',
      leftLabel: a,
      rightLabel: b,
    },
    {
      left: finalHands.left,
      right: finalHands.right,
      text: `Pembagi terbesar yang sama-sama habis membagi ${a} dan ${b} adalah ${g}. Jadi FPB(${a}, ${b}) = ${g}.`,
      highlight: 'both',
    },
  ]);
}

export function solveFractionPercent(a: number, b: number): Solution {
  // a in 1..9 represents a*10% (or a/10), b is a multiple of 10 (10..90).
  const pct = a * 10;
  const result = Math.round((pct * b) / 100);
  const finalHands = numberToHands(result);

  return wrapNum(result, [
    {
      left: digitToFingers(a),
      right: digitToFingers(Math.floor(b / 10)),
      text: `Hitung ${pct}% dari ${b}. Bayangkan 10 jari penuh = 100%, jadi tiap 1 jari bernilai 10%. Buka ${a} jari kiri untuk ${pct}%, dan ${Math.floor(b / 10)} jari kanan untuk ${b}.`,
      highlight: 'both',
      leftLabel: `${pct}%`,
      rightLabel: b,
    },
    {
      left: digitToFingers(a),
      right: digitToFingers(Math.floor(b / 10)),
      text: `Karena ${pct}% sama dengan ${a} per 10, kalikan ${a} × ${Math.floor(b / 10)} = ${result}.`,
      highlight: 'both',
      leftLabel: `${a}/10`,
      rightLabel: b,
    },
    {
      left: finalHands.left,
      right: finalHands.right,
      text: `Hasilnya ${pct}% dari ${b} = ${result}.`,
      highlight: 'both',
    },
  ]);
}

export function solveAngleClassify(deg: number): Solution {
  const choices = ['Sudut Lancip', 'Sudut Siku-siku', 'Sudut Tumpul', 'Sudut Lurus'];
  let answer = 'Sudut Lancip';
  let poseLeft: FingerArray = [false, true, false, false, false];
  let poseRight: FingerArray = [false, true, false, false, false];

  if (deg < 90) {
    answer = 'Sudut Lancip';
    poseLeft = [false, false, false, false, false];
    poseRight = [false, true, true, false, false]; // narrow two fingers
  } else if (deg === 90) {
    answer = 'Sudut Siku-siku';
    poseLeft = [false, false, false, false, false];
    poseRight = [true, true, false, false, false]; // thumb + index form 90 deg L-shape
  } else if (deg < 180) {
    answer = 'Sudut Tumpul';
    poseLeft = [true, false, false, false, false];
    poseRight = [false, true, true, true, false]; // wide spread
  } else {
    answer = 'Sudut Lurus';
    poseLeft = [true, true, true, true, true];
    poseRight = [true, true, true, true, true];
  }

  return {
    result: deg,
    answerDisplay: answer,
    answerType: 'choice',
    choices,
    steps: [
      {
        left: poseLeft,
        right: poseRight,
        text: `Perhatikan besar sudut ${deg}°. Gunakan patokan sudut siku-siku (90°), seperti bentuk huruf L antara ibu jari dan telunjuk.`,
        highlight: 'right',
        leftLabel: deg >= 120 ? 'Terbuka' : '',
        rightLabel: `${deg}°`,
      },
      {
        left: poseLeft,
        right: poseRight,
        text:
          deg < 90
            ? `Karena ${deg}° lebih kecil dari 90°, sudut ini disebut Sudut Lancip.`
            : deg === 90
              ? `Karena tepat 90°, sudut ini membentuk siku tegak lurus dan disebut Sudut Siku-siku.`
              : deg < 180
                ? `Karena ${deg}° lebih besar dari 90° dan kurang dari 180°, disebut Sudut Tumpul.`
                : `Karena tepat 180° membentuk garis lurus datar, disebut Sudut Lurus.`,
        highlight: 'both',
        leftLabel: '',
        rightLabel: answer,
      },
    ],
  };
}

export function solveIntegers(a: number, b: number, variant = 'add'): Solution {
  // Tangan kanan = nilai positif (+), tangan kiri = nilai negatif (-)
  const isSub = variant === 'sub';
  const result = isSub ? a - b : a + b;
  const posPart = Math.max(0, a) + (!isSub && b > 0 ? b : 0) + (isSub && b < 0 ? -b : 0);
  const negPart = Math.max(0, -a) + (!isSub && b < 0 ? -b : 0) + (isSub && b > 0 ? b : 0);

  const absRes = Math.abs(result);
  const finalLeft = result < 0 ? digitToFingers(Math.min(9, absRes)) : digitToFingers(0);
  const finalRight = result > 0 ? digitToFingers(Math.min(9, absRes)) : digitToFingers(0);
  const opStr = isSub ? '−' : '+';
  const bStr = b < 0 ? `(${b})` : `${b}`;

  return wrapNum(result, [
    {
      left: digitToFingers(Math.min(9, negPart)),
      right: digitToFingers(Math.min(9, posPart)),
      text: `Hitung ${a} ${opStr} ${bStr}. Ingat aturan jari bilangan bulat: tangan kanan untuk positif (+${posPart}), tangan kiri untuk negatif (−${negPart}).`,
      highlight: 'both',
      leftLabel: negPart > 0 ? `−${negPart}` : '0',
      rightLabel: posPart > 0 ? `+${posPart}` : '0',
    },
    {
      left: finalLeft,
      right: finalRight,
      text: `Pasangkan sisi positif dan negatif agar saling meniadakan: ${posPart} − ${negPart} = ${result}.`,
      highlight: result < 0 ? 'left' : result > 0 ? 'right' : 'both',
      leftLabel: result < 0 ? result : '0',
      rightLabel: result > 0 ? result : '0',
    },
    {
      left: finalLeft,
      right: finalRight,
      text: `Jadi ${a} ${opStr} ${bStr} = ${result}.`,
      highlight: 'both',
      leftLabel: result < 0 ? result : '',
      rightLabel: result >= 0 ? result : '',
    },
  ]);
}

export function solvePowerRoot(a: number, _b: number, variant = 'square'): Solution {
  if (variant === 'root') {
    const sq = a * a;
    const pose = a >= 6 && a <= 10 ? multiplyToFingers(a) : digitToFingers(Math.min(9, a));
    return wrapNum(a, [
      {
        left: digitToFingers(Math.floor(sq / 10) % 10),
        right: digitToFingers(sq % 10),
        text: `Hitung akar kuadrat √${sq}. Cari bilangan yang jika dikalikan dengan dirinya sendiri menghasilkan ${sq}.`,
        highlight: 'both',
        leftLabel: `√${sq}`,
        rightLabel: '?',
      },
      {
        left: pose,
        right: pose,
        text: `Dengan formasi jari kembar ${a} × ${a} = ${sq}, maka akar kuadrat √${sq} = ${a}.`,
        highlight: 'both',
        leftLabel: a,
        rightLabel: a,
      },
    ]);
  }

  const sq = a * a;
  if (a >= 6 && a <= 10) {
    const base = solveMultiplication(a, a);
    return wrapNum(sq, [
      {
        ...base.steps[0],
        text: `Hitung ${a}² (kuadrat dari ${a}, sama dengan ${a} × ${a}). Lipat ${a - 5} jari di kiri dan ${a - 5} jari di kanan.`,
      },
      ...base.steps.slice(1),
    ]);
  }

  if (a >= 11 && a <= 15) {
    const base = solveMultiplication11_15(a, a);
    return wrapNum(sq, [
      {
        ...base.steps[0],
        text: `Hitung ${a}² (${a} × ${a}) dengan trik belasan 11–15: simpan 100, lipat ${a - 10} jari di masing-masing tangan.`,
      },
      ...base.steps.slice(1),
    ]);
  }

  const hands = numberToHands(sq);
  return wrapNum(sq, [
    {
      left: digitToFingers(a),
      right: digitToFingers(a),
      text: `Hitung ${a}² = ${a} × ${a}.`,
      highlight: 'both',
      leftLabel: a,
      rightLabel: a,
    },
    {
      left: hands.left,
      right: hands.right,
      text: `Hasil ${a}² = ${sq}.`,
      highlight: 'both',
    },
  ]);
}

export function solveLinearAlgebra(a: number, b: number, variant = '3'): Solution {
  // Equation: a * x + b = c, where x is passed in variant (1..9)
  const x = Math.max(1, Math.min(9, parseInt(variant, 10) || 3));
  const c = a * x + b;
  const rhs = c - b;
  const rhsHands = numberToHands(rhs);

  return wrapNum(x, [
    {
      left: digitToFingers(a),
      right: digitToFingers(b),
      text: `Selesaikan persamaan ${a}x + ${b} = ${c}. Koefisien x adalah ${a} (kiri) dan konstanta ${b} (kanan).`,
      highlight: 'both',
      leftLabel: `${a}x`,
      rightLabel: `+${b} = ${c}`,
    },
    {
      left: rhsHands.left,
      right: rhsHands.right,
      text: `Pindahkan ${b} ke kanan: ${c} − ${b} = ${rhs}. Tampilkan ${rhs} dengan jari Jarimatika.`,
      highlight: 'both',
    },
    {
      left: digitToFingers(a),
      right: digitToFingers(x),
      text: `Bagi dengan ${a}: x = ${rhs} ÷ ${a} = ${x}. Tangan kanan menunjukkan nilai x = ${x}.`,
      highlight: 'right',
      leftLabel: `÷ ${a}`,
      rightLabel: `x = ${x}`,
    },
  ]);
}

export function solveAngleGeometry(alpha: number, _b: number, variant = 'komplemen'): Solution {
  const isSuplemen = variant === 'suplemen';
  const total = isSuplemen ? 180 : 90;
  const result = total - alpha;
  const handsRes = numberToHands(result);

  return wrapNum(result, [
    {
      left: digitToFingers(Math.floor(total / 10) > 9 ? 9 : Math.floor(total / 10)),
      right: digitToFingers(alpha % 10),
      text: isSuplemen
        ? `Sudut berpelurus berjumlah 180°. Jika satu sudut ${alpha}°, kita hitung 180° − ${alpha}°.`
        : `Sudut berpenyiku berjumlah 90°. Jika satu sudut ${alpha}°, kita hitung 90° − ${alpha}°.`,
      highlight: 'both',
      leftLabel: `${total}°`,
      rightLabel: `−${alpha}°`,
    },
    {
      left: handsRes.left,
      right: handsRes.right,
      text: `${total}° − ${alpha}° = ${result}°. Tunjukkan hasil ${result} pada kedua tangan.`,
      highlight: 'both',
      leftLabel: Math.floor(result / 10) * 10 || '',
      rightLabel: result % 10 || '',
    },
  ]);
}

export function solveTrigFinger(deg: number, _b: number, variant = 'sin'): Solution {
  // Five-finger left-hand rule (palm facing viewer):
  // pinky(4)=0°, ring(3)=30°, middle(2)=45°, index(1)=60°, thumb(0)=90°
  const angleMap: Record<number, { idx: number; below: number; above: number }> = {
    0: { idx: 4, below: 0, above: 4 },
    30: { idx: 3, below: 1, above: 3 },
    45: { idx: 2, below: 2, above: 2 },
    60: { idx: 1, below: 3, above: 1 },
    90: { idx: 0, below: 4, above: 0 },
  };
  const info = angleMap[deg] ?? angleMap[30];
  const leftPose: FingerArray = [true, true, true, true, true];
  leftPose[info.idx] = false; // fold ONLY the chosen angle finger

  const fn = variant === 'cos' ? 'cos' : variant === 'tan' ? 'tan' : 'sin';
  const sinMap: Record<number, string> = {
    0: '0',
    30: '1/2',
    45: '1/2 √2',
    60: '1/2 √3',
    90: '1',
  };
  const cosMap: Record<number, string> = {
    0: '1',
    30: '1/2 √3',
    45: '1/2 √2',
    60: '1/2',
    90: '0',
  };
  const tanMap: Record<number, string> = {
    0: '0',
    30: '1/3 √3',
    45: '1',
    60: '√3',
    90: 'Tak terdefinisi',
  };

  const answer = fn === 'sin' ? sinMap[deg] : fn === 'cos' ? cosMap[deg] : tanMap[deg];
  const choices =
    fn === 'tan'
      ? ['0', '1/3 √3', '1', '√3', 'Tak terdefinisi'].filter((v, _, arr) => v === answer || arr.indexOf(v) < 4).slice(0, 4)
      : ['0', '1/2', '1/2 √2', '1/2 √3', '1'].filter((v) => v === answer || v !== (answer === '0' ? '1' : '0')).slice(0, 4);
  if (!choices.includes(answer)) {
    choices[choices.length - 1] = answer;
  }

  const countUsed = fn === 'cos' ? info.above : info.below;

  return {
    result: deg,
    answerDisplay: answer,
    answerType: 'choice',
    choices,
    steps: [
      {
        left: OPEN_FIVE,
        right: FIST,
        text: `Posisi awal Trik 5 Jari Trigonometri: buka semua 5 jari tangan kiri (kelingking = 0°, manis = 30°, tengah = 45°, telunjuk = 60°, ibu jari = 90°).`,
        highlight: 'left',
        leftLabel: '0°–90°',
        rightLabel: '',
      },
      {
        left: leftPose,
        right: FIST,
        text: `Tekuk jari sudut ${deg}° di tangan kiri untuk memisahkan jari bagian bawah (Sinus) dan atas (Kosinus).`,
        highlight: 'left',
        leftLabel: `${deg}°`,
        rightLabel: '',
      },
      {
        left: leftPose,
        right: digitToFingers(fn === 'tan' ? info.below : countUsed),
        text:
          fn === 'sin'
            ? `Hitung jari berdiri di bawah (arah kelingking): ada ${info.below} jari → rumus ½ √${info.below} = ${answer}. Jadi sin ${deg}° = ${answer}.`
            : fn === 'cos'
              ? `Hitung jari berdiri di atas (arah ibu jari): ada ${info.above} jari → rumus ½ √${info.above} = ${answer}. Jadi cos ${deg}° = ${answer}.`
              : `Bandingkan jari bawah dan atas: √${info.below} / √${info.above} → tan ${deg}° = ${answer}.`,
        highlight: 'both',
        leftLabel: `${fn} ${deg}°`,
        rightLabel: answer,
      },
    ],
  };
}

export function solveExponentLog(exp: number, _b: number, variant = 'pow2'): Solution {
  const n = Math.max(1, Math.min(6, exp));
  const val = Math.pow(2, n);
  const valHands = numberToHands(val);

  if (variant === 'log2') {
    return wrapNum(n, [
      {
        left: FIST,
        right: FIST,
        text: `Posisi awal ²log(${val}): kedua tangan terkepal (0). Kita akan menghitung pangkat dari basis 2.`,
        highlight: 'both',
        leftLabel: '0',
        rightLabel: '0',
      },
      {
        left: valHands.left,
        right: valHands.right,
        text: `Tunjukkan nilai ${val} dengan Jarimatika (${Math.floor(val / 10) * 10} di kiri, ${val % 10} di kanan), lalu hitung berapa kali 2 dikalikan hingga ${val}.`,
        highlight: 'both',
        leftLabel: `²log(${val})`,
        rightLabel: '?',
      },
      {
        left: FIST,
        right: digitToFingers(n),
        text: `Angkat 1 jari tiap kali mengalikan 2 (2, 4, 8… hingga ${val}). Dibutuhkan ${n} jari → ²log(${val}) = ${n}.`,
        highlight: 'right',
        leftLabel: `2^${n}`,
        rightLabel: n,
      },
    ]);
  }

  return wrapNum(val, [
    {
      left: FIST,
      right: FIST,
      text: `Posisi awal eksponen 2^${n}: kedua tangan terkepal (0). Setiap 1 jari yang dibuka mewakili perkalian × 2.`,
      highlight: 'both',
      leftLabel: '0',
      rightLabel: '0',
    },
    {
      left: FIST,
      right: digitToFingers(n),
      text: `Buka ${n} jari di tangan kanan untuk pangkat ${n} (basis 2 dikalikan berturut-turut ${n} kali).`,
      highlight: 'right',
      leftLabel: 'Basis 2',
      rightLabel: `Pangkat ${n}`,
    },
    {
      left: valHands.left,
      right: valHands.right,
      text: `Hasil 2^${n} = ${val}, ditunjukkan sebagai ${Math.floor(val / 10) ? `${Math.floor(val / 10) * 10} di kiri + ` : ''}${val % 10} di kanan.`,
      highlight: 'both',
    },
  ]);
}

export function solveCalculusDerivative(a: number, n: number): Solution {
  const newCoeff = a * n;
  const newPow = n - 1;
  const answer = newPow === 1 ? `${newCoeff}x` : `${newCoeff}x^${newPow}`;
  const choices = Array.from(
    new Set([
      answer,
      `${a + n}x^${newPow}`,
      `${newCoeff}x^${n}`,
      `${a}x^${newPow}`,
      `${newCoeff + 1}x^${newPow}`,
    ]),
  ).slice(0, 4);

  const coeffHands = numberToHands(newCoeff);

  return {
    result: newCoeff,
    answerDisplay: answer,
    answerType: 'choice',
    choices,
    steps: [
      {
        left: FIST,
        right: FIST,
        text: `Posisi awal: kedua tangan terkepal (0). Pada metode jari turunan f(x) = ${a}x^${n}, tangan kiri memegang pangkat (n) dan tangan kanan memegang koefisien (a).`,
        highlight: 'both',
        leftLabel: '0',
        rightLabel: '0',
      },
      {
        left: digitToFingers(n),
        right: digitToFingers(a),
        text: `Bentuk soal f(x) = ${a}x^${n}: buka ${n} jari tangan kiri (pangkat awal ${n}) dan ${a} jari tangan kanan (koefisien awal ${a}).`,
        highlight: 'both',
        leftLabel: `x^${n}`,
        rightLabel: `Koef ${a}`,
      },
      {
        left: digitToFingers(newPow),
        right: digitToFingers(a),
        text: `Aturan turunan (1) — turunkan pangkat: lipat 1 jari di tangan kiri sehingga pangkat berkurang satu tingkat (${n} − 1 = ${newPow} → x^${newPow}).`,
        highlight: 'left',
        leftLabel: `x^${newPow}`,
        rightLabel: `Koef ${a}`,
      },
      {
        left: newCoeff >= 10 ? coeffHands.left : digitToFingers(newPow),
        right: newCoeff >= 10 ? coeffHands.right : digitToFingers(newCoeff),
        text: `Aturan turunan (2) — kalikan koefisien awal dengan pangkat awal: ${a} × ${n} = ${newCoeff}${
          newCoeff >= 10
            ? ` (tampil Jarimatika ${Math.floor(newCoeff / 10) * 10} di kiri + ${newCoeff % 10} di kanan)`
            : ' di tangan kanan'
        }. Jadi f'(x) = ${answer}.`,
        highlight: newCoeff >= 10 ? 'both' : 'right',
        leftLabel: newCoeff >= 10 ? Math.floor(newCoeff / 10) * 10 : `x^${newPow}`,
        rightLabel: newCoeff >= 10 ? `${newCoeff % 10} (=${answer})` : `${a}×${n}=${newCoeff}`,
      },
    ],
  };
}

export function solveCalculusIntegral(m: number, n: number): Solution {
  // Integrand coefficient k = m * (n + 1), so integral is m * x^(n+1) + C
  const newPow = n + 1;
  const k = m * newPow;
  const answer = `${m === 1 ? '' : m}x^${newPow} + C`;
  const choices = Array.from(
    new Set([
      answer,
      `${k}x^${newPow} + C`,
      `${m === 1 ? '' : m}x^${n} + C`,
      `${m + 1}x^${newPow} + C`,
      `${Math.max(1, k - 1)}x^${newPow} + C`,
    ]),
  ).slice(0, 4);

  return {
    result: m,
    answerDisplay: answer,
    answerType: 'choice',
    choices,
    steps: [
      {
        left: FIST,
        right: FIST,
        text: `Posisi awal integral ∫ ${k}x^${n} dx: kedua tangan terkepal (0). Tangan kiri untuk pangkat, tangan kanan untuk koefisien hasil.`,
        highlight: 'both',
        leftLabel: '0',
        rightLabel: '0',
      },
      {
        left: digitToFingers(n),
        right: FIST,
        text: `Buka ${n} jari di tangan kiri untuk pangkat awal x^${n} (dengan koefisien soal ${k}).`,
        highlight: 'left',
        leftLabel: `x^${n}`,
        rightLabel: `Koef ${k}`,
      },
      {
        left: digitToFingers(newPow),
        right: FIST,
        text: `Aturan integral (1) — naikkan pangkat satu tingkat: buka 1 jari lagi di tangan kiri (${n} + 1 = ${newPow} → x^${newPow}).`,
        highlight: 'left',
        leftLabel: `x^${newPow}`,
        rightLabel: `Koef ${k}`,
      },
      {
        left: digitToFingers(newPow),
        right: digitToFingers(m),
        text: `Aturan integral (2) — bagi koefisien dengan pangkat baru (${k} ÷ ${newPow} = ${m}) di tangan kanan, lalu tambah + C → ${answer}.`,
        highlight: 'both',
        leftLabel: `x^${newPow}`,
        rightLabel: answer,
      },
    ],
  };
}

// ---------------------------------------------------------------------------
// Dynamic AI-Updated Curriculum Templates (managed by CurriculumUpdaterAgent)
// ---------------------------------------------------------------------------

export function solveDynamicTemplate(
  templateKind: DynamicTemplateKind,
  a: number,
  b: number,
): Solution {
  switch (templateKind) {
    case 'limit_poly': {
      // lim x->a (b*x + 3) = b*a + 3
      const val = b * a + 3;
      const hands = numberToHands(val);
      return wrapNum(val, [
        {
          left: digitToFingers(Math.min(9, b)),
          right: digitToFingers(Math.min(9, a)),
          text: `Hitung lim x→${a} dari (${b}x + 3). Substitusi langsung x = ${a} pada tangan kanan, koefisien ${b} pada tangan kiri.`,
          highlight: 'both',
          leftLabel: `×${b}`,
          rightLabel: `x=${a}`,
        },
        {
          left: hands.left,
          right: hands.right,
          text: `Hitung (${b} × ${a}) + 3 = ${b * a} + 3 = ${val}. Tunjukkan ${val} di kedua tangan.`,
          highlight: 'both',
        },
      ]);
    }
    case 'factorial_perm': {
      // a! where a in 3..4 (6, 24) or simple P(a,2) = a*(a-1)
      const n = Math.max(3, Math.min(4, a));
      const res = n === 3 ? 6 : 24;
      const hands = numberToHands(res);
      return wrapNum(res, [
        {
          left: digitToFingers(0),
          right: digitToFingers(n),
          text: `Hitung faktorial ${n}!. Buka ${n} jari tangan kanan untuk menghitung perkalian mundur ${n} × ${n - 1} × … × 1.`,
          highlight: 'right',
          leftLabel: '',
          rightLabel: `${n}!`,
        },
        {
          left: hands.left,
          right: hands.right,
          text: `${n === 3 ? '3 × 2 × 1 = 6' : '4 × 3 × 2 × 1 = 24'}. Jadi ${n}! = ${res}.`,
          highlight: 'both',
        },
      ]);
    }
    case 'arith_seq': {
      // Barisan aritmatika: U_n = a + (n-1)*b, with n=4
      const n = 4;
      const res = a + (n - 1) * b;
      const hands = numberToHands(res);
      return wrapNum(res, [
        {
          left: digitToFingers(Math.min(9, a)),
          right: digitToFingers(Math.min(9, b)),
          text: `Barisan aritmatika dengan suku awal ${a} (kiri) dan beda ${b} (kanan). Cari suku ke-${n}.`,
          highlight: 'both',
          leftLabel: `a=${a}`,
          rightLabel: `b=${b}`,
        },
        {
          left: hands.left,
          right: hands.right,
          text: `Gunakan Un = ${a} + (${n} − 1) × ${b} = ${a} + ${3 * b} = ${res}.`,
          highlight: 'both',
        },
      ]);
    }
    case 'radian_deg': {
      // Convert 1/a π rad -> 180/a deg (a in [2, 3, 4, 6])
      const deg = Math.round(180 / a);
      const hands = numberToHands(deg);
      return wrapNum(deg, [
        {
          left: digitToFingers(9),
          right: digitToFingers(a),
          text: `Konversi π/${a} radian ke derajat. Ingat π rad = 180°. Bagi 180° dengan ${a}.`,
          highlight: 'both',
          leftLabel: '180°',
          rightLabel: `÷ ${a}`,
        },
        {
          left: hands.left,
          right: hands.right,
          text: `180° ÷ ${a} = ${deg}°. Jadi π/${a} rad = ${deg}°.`,
          highlight: 'both',
          leftLabel: Math.floor(deg / 10) * 10 || '',
          rightLabel: deg % 10 || '',
        },
      ]);
    }
    case 'percent_discount': {
      // Diskon a*10% dari harga b (b in 20..90) -> harga akhir
      const disc = Math.round((a * b) / 10);
      const finalPrice = b - disc;
      const hands = numberToHands(finalPrice);
      return wrapNum(finalPrice, [
        {
          left: digitToFingers(Math.floor(b / 10)),
          right: digitToFingers(a),
          text: `Harga ${b} ribu didiskon ${a * 10}%. Hitung potongan: ${a * 10}% × ${b} = ${disc}.`,
          highlight: 'both',
          leftLabel: `${b}rb`,
          rightLabel: `−${a * 10}%`,
        },
        {
          left: hands.left,
          right: hands.right,
          text: `Kurangi harga awal dengan diskon: ${b} − ${disc} = ${finalPrice} (ribu).`,
          highlight: 'both',
        },
      ]);
    }
  }
}

// ---------------------------------------------------------------------------
// Unified entrypoints
// ---------------------------------------------------------------------------

export function solve(
  op: Operation,
  a: number,
  b: number,
  variant?: string,
  templateKind?: DynamicTemplateKind,
): Solution {
  if (templateKind) {
    return solveDynamicTemplate(templateKind, a, b);
  }
  switch (op) {
    case 'counting':
      return solveCounting(a);
    case 'addition':
      return solveAddition(a, b);
    case 'subtraction':
      return solveSubtraction(a, b);
    case 'multiplication':
      return solveMultiplication(a, b);
    case 'multiplication_11_15':
      return solveMultiplication11_15(a, b);
    case 'multiplication_16_20':
      return solveMultiplication16_20(a, b);
    case 'division':
      return solveDivision(a, b);
    case 'kpk_fpb':
      return solveKpkFpb(a, b, variant);
    case 'fraction_percent':
      return solveFractionPercent(a, b);
    case 'angle_classify':
      return solveAngleClassify(a);
    case 'integers':
      return solveIntegers(a, b, variant);
    case 'power_root':
      return solvePowerRoot(a, b, variant);
    case 'linear_algebra':
      return solveLinearAlgebra(a, b, variant);
    case 'angle_geometry':
      return solveAngleGeometry(a, b, variant);
    case 'trig_finger':
      return solveTrigFinger(a, b, variant);
    case 'exponent_log':
      return solveExponentLog(a, b, variant);
    case 'calculus_derivative':
      return solveCalculusDerivative(a, b);
    case 'calculus_integral':
      return solveCalculusIntegral(a, b);
    default:
      return solveMultiplication(a, b);
  }
}

export function formatProblem(
  op: Operation,
  a: number,
  b: number,
  withEquals = false,
  variant?: string,
  templateKind?: DynamicTemplateKind,
): string {
  const eq = withEquals ? ' = ?' : '';
  if (templateKind) {
    switch (templateKind) {
      case 'limit_poly':
        return `lim x→${a} (${b}x + 3)${eq}`;
      case 'factorial_perm':
        return `${a}!${eq}`;
      case 'arith_seq':
        return `Suku ke-4 (a=${a}, b=${b})${eq}`;
      case 'radian_deg':
        return `π/${a} rad${withEquals ? ' = …°' : ''}`;
      case 'percent_discount':
        return `${b}rb diskon ${a * 10}%${eq}`;
    }
  }
  switch (op) {
    case 'counting':
      return `Hitung: ${a}`;
    case 'addition':
      return `${a} + ${b}${eq}`;
    case 'subtraction':
      return `${a} − ${b}${eq}`;
    case 'multiplication':
    case 'multiplication_11_15':
    case 'multiplication_16_20':
      return `${a} × ${b}${eq}`;
    case 'division':
      return `${a} ÷ ${b}${eq}`;
    case 'kpk_fpb':
      return `${variant === 'fpb' ? 'FPB' : 'KPK'}(${a}, ${b})${eq}`;
    case 'fraction_percent':
      return `${a * 10}% dari ${b}${eq}`;
    case 'angle_classify':
      return `Jenis sudut ${a}°`;
    case 'integers':
      return `${a} ${variant === 'sub' ? '−' : '+'} ${b < 0 ? `(${b})` : b}${eq}`;
    case 'power_root':
      return variant === 'root' ? `√${a * a}${eq}` : `${a}²${eq}`;
    case 'linear_algebra':
      return `${a}x + ${b} = ${a * (parseInt(variant || '3', 10) || 3) + b} (cari x)`;
    case 'angle_geometry':
      return `${variant === 'suplemen' ? 'Pelurus' : 'Penyiku'} sudut ${a}°${eq}`;
    case 'trig_finger':
      return `${variant || 'sin'} ${a}°${eq}`;
    case 'exponent_log':
      return variant === 'log2' ? `²log(${Math.pow(2, a)})${eq}` : `2^${a}${eq}`;
    case 'calculus_derivative':
      return `d/dx (${a}x^${b})${eq}`;
    case 'calculus_integral':
      return `∫ ${a * (b + 1)}x^${b} dx${eq}`;
    default:
      return `${a} × ${b}${eq}`;
  }
}

export function getHandLabels(
  op: Operation,
  a: number,
  b: number,
  step: PoseStep,
  stepIndex: number,
): { leftLabel: string | number; rightLabel: string | number } {
  if (step.leftLabel !== undefined || step.rightLabel !== undefined) {
    return {
      leftLabel: step.leftLabel ?? '',
      rightLabel: step.rightLabel ?? '',
    };
  }
  if (op === 'multiplication' || op === 'multiplication_11_15' || op === 'multiplication_16_20') {
    return { leftLabel: a, rightLabel: b };
  }
  if (op === 'division') {
    return {
      leftLabel: stepIndex === 0 ? '?' : Math.round(a / b),
      rightLabel: b,
    };
  }
  const lv = fingersToDigit(step.left) * 10;
  const rv = fingersToDigit(step.right);
  return {
    leftLabel: lv === 0 ? '' : lv,
    rightLabel: rv === 0 ? '' : rv,
  };
}
