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

const SUPERSCRIPT_MAP: Record<string, string> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
  '+': '⁺',
  '-': '⁻',
  '−': '⁻',
  n: 'ⁿ',
};

export function toSuperscript(expr: string | number): string {
  return String(expr)
    .split('')
    .map((ch) => SUPERSCRIPT_MAP[ch] ?? ch)
    .join('');
}

export function formatTerm(coef: number, pow: number, omitOne = true): string {
  const cStr = omitOne && coef === 1 ? '' : String(coef);
  if (pow === 0) return String(coef);
  if (pow === 1) return `${cStr}x`;
  return `${cStr}x${toSuperscript(pow)}`;
}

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
  | 'percent_discount'
  | 'mixed_expression'
  | 'jarimatika_advanced'
  | 'binary_finger'
  | 'divisibility_mental';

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
export function numberToHands(n: number): { left: FingerArray; right: FingerArray } {
  const clamped = Math.max(0, Math.min(99, Math.abs(Math.round(n))));
  return {
    left: digitToFingers(Math.floor(clamped / 10)),
    right: digitToFingers(clamped % 10),
  };
}

const FINGER_UNIT_NAMES = ['ibu jari', 'telunjuk', 'jari tengah', 'jari manis', 'kelingking'] as const;

function describeDigitAction(d: number, hand: 'kanan' | 'kiri'): string {
  const unitVal = hand === 'kiri' ? 10 : 1;
  const thumbVal = hand === 'kiri' ? 50 : 5;
  if (d <= 0) return `kepalkan semua jari tangan ${hand} (0)`;
  if (d <= 4) {
    const names = FINGER_UNIT_NAMES.slice(1, 1 + d).join(', ');
    return `angkat ${d} jari kecil tangan ${hand} (${names}), masing-masing bernilai ${unitVal}`;
  }
  if (d === 5) {
    return `angkat ibu jari tangan ${hand} saja (bernilai ${thumbVal})`;
  }
  const extra = d - 5;
  const extraNames = FINGER_UNIT_NAMES.slice(1, 1 + extra).join(', ');
  return `angkat ibu jari tangan ${hand} (${thumbVal}) ditambah ${extra} jari kecil (${extraNames} = ${extra * unitVal})`;
}

function describeFoldedNames(foldCount: number): string {
  if (foldCount <= 0) return 'tidak ada jari';
  const folded: string[] = [];
  for (let k = 0; k < Math.min(5, foldCount); k++) {
    folded.push(FINGER_UNIT_NAMES[4 - k]);
  }
  if (folded.length === 1) return folded[0];
  return `${folded.slice(0, -1).join(', ')} dan ${folded[folded.length - 1]}`;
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

function wrapNum(result: number, steps: PoseStep[]): Solution {
  return {
    result,
    answerDisplay: String(result),
    answerType: 'number',
    steps,
  };
}

function makeCountingPose(k: number, isEnd = false): PoseStep {
  if (k === 0) {
    return {
      left: FIST,
      right: FIST,
      text: 'Posisi awal angka 0: kepalkan kedua tangan. Mengapa tangan kiri puluhan dan tangan kanan satuan? Karena saat menulis angka (misalnya 38), puluhan (30) berada di kiri dan satuan (8) di kanan — sama persis dengan posisi tangan kita! Dan mengapa 5 jari di satu tangan bisa menghitung sampai 9? Karena 4 jari kecil bernilai 1, sedangkan 1 ibu jari yang besar dijadikan nilai 5.',
      highlight: 'both',
      leftLabel: '0',
      rightLabel: '0',
    };
  }
  if (k === 100) {
    return {
      left: FIST,
      right: FIST,
      text: 'Angka 100: kedua tangan sudah penuh maksimal di 99 (90 di kiri + 9 di kanan). Karena jari puluhan dan satuan sudah penuh semua, kita tutup kedua tangan sebagai tanda masuk ke ratusan baru yaitu 100.',
      highlight: 'both',
      leftLabel: '100',
      rightLabel: '1 Ratusan',
    };
  }
  const t = Math.floor(k / 10);
  const u = k % 10;
  const hands = numberToHands(k);
  const leftLabel = t > 0 ? String(t * 10) : '';
  const rightLabel = String(u);

  const unitDescriptions: Record<number, string> = {
    1: 'Angka 1: angkat jari telunjuk tangan kanan. Mengapa mulai dari telunjuk (bukan jempol atau kelingking)? Karena telunjuk paling lentur menunjuk 1 benda tanpa menarik jari lain, sedangkan ibu jari kita simpan terakhir sebagai nilai 5.',
    2: 'Angka 2: tambah jari tengah tangan kanan sebelah telunjuk, sehingga 2 jari kecil terbuka (= 2).',
    3: 'Angka 3: tambah jari manis tangan kanan, sehingga 3 jari kecil terbuka (= 3).',
    4: 'Angka 4: tambah jari kelingking tangan kanan, sehingga keempat jari kecil (= 4) terbuka penuh.',
    5: 'Angka 5: tutup keempat jari kecil lalu angkat ibu jari kanan saja! Mengapa tidak membuka 5 jari sekaligus? Karena kalau 5 jari dibuka semua, jari kita habis dan tidak bisa menghitung 6 sampai 9. Dengan menukar 4 jari kecil ke ibu jari (= 5), empat jari kecil siap dipakai lagi untuk menghitung 6, 7, 8, dan 9!',
    6: 'Angka 6: ibu jari kanan (bernilai 5) tetap terbuka, lalu tambah telunjuk kanan (+1) sehingga 5 + 1 = 6.',
    7: 'Angka 7: ibu jari (5) tetap terbuka, tambah jari tengah tangan kanan sehingga menjadi 5 + 2 = 7.',
    8: 'Angka 8: ibu jari (5) tetap terbuka, tambah jari manis tangan kanan sehingga menjadi 5 + 3 = 8.',
    9: 'Angka 9: tambah jari kelingking sehingga kelima jari kanan terbuka penuh (5 + 4 = 9). Ini batas terbesar tangan kanan.',
  };

  let text = '';
  let highlight: 'left' | 'right' | 'both' = t > 0 && u > 0 ? 'both' : t > 0 ? 'left' : 'right';

  if (k <= 9) {
    text = unitDescriptions[k];
  } else if (k === 10) {
    text =
      'Angka 10: mengapa tangan kanan ditutup ke 0 lalu telunjuk kiri naik? Karena tangan kanan mentok di 9. Saat ditambah 1 menjadi 10, kita pindahkan 10 itu ke 1 jari tangan kiri (= 10) agar tangan kanan kosong lagi untuk menghitung 11 sampai 19.';
    highlight = 'both';
  } else if (u === 0) {
    if (t === 5) {
      text =
        'Angka 50: mengapa ibu jari kiri saja yang naik untuk 50? Sama seperti di tangan kanan, empat jari kecil kiri sudah mentok di 40 (10+10+10+10), maka ditukar ke ibu jari kiri (= 50) agar jari kecil bisa dipakai lagi untuk 60 sampai 90.';
    } else {
      text = `Angka ${k}: tutup jari kanan ke 0 lalu tambah satu jari puluhan di tangan kiri sehingga menjadi ${k}.`;
    }
    highlight = 'left';
  } else if (u === 1) {
    text = `Angka ${k}: puluhan kiri tetap ${t * 10}, lalu angkat telunjuk kanan (+1).`;
    highlight = 'right';
  } else if (u === 2) {
    text = `Angka ${k}: tambah jari tengah tangan kanan (satuan jadi 2).`;
    highlight = 'right';
  } else if (u === 3) {
    text = `Angka ${k}: tambah jari manis tangan kanan (satuan jadi 3).`;
    highlight = 'right';
  } else if (u === 4) {
    text = `Angka ${k}: tambah jari kelingking tangan kanan (satuan jadi 4).`;
    highlight = 'right';
  } else if (u === 5) {
    text = `Angka ${k}: tutup empat jari kecil kanan lalu angkat ibu jari kanan (= 5), karena ibu jari bernilai 5 agar jari kecil siap menghitung 6 sampai 9.`;
    highlight = 'right';
  } else if (u === 6) {
    text = `Angka ${k}: ibu jari kanan (5) tetap terbuka, tambah telunjuk kanan sehingga 5 + 1 = 6.`;
    highlight = 'right';
  } else if (u === 7) {
    text = `Angka ${k}: tambah jari tengah tangan kanan sehingga 5 + 2 = 7.`;
    highlight = 'right';
  } else if (u === 8) {
    text = `Angka ${k}: tambah jari manis tangan kanan sehingga 5 + 3 = 8.`;
    highlight = 'right';
  } else {
    text = `Angka ${k}: tambah jari kelingking hingga lima jari kanan terbuka penuh (5 + 4 = 9).`;
    highlight = 'right';
  }

  if (isEnd && k > 10 && k < 100 && u > 0) {
    text += ` Totalnya ${t * 10} di kiri ditambah ${u} di kanan menjadi ${k}.`;
  }

  return {
    left: hands.left,
    right: hands.right,
    text,
    highlight,
    leftLabel,
    rightLabel,
  };
}

export function solveCounting(n: number, variant?: string): Solution {
  if (variant === 'tens') {
    const steps: PoseStep[] = [makeCountingPose(0)];
    for (let t = 1; t <= 9; t++) {
      const val = t * 10;
      const hands = numberToHands(val);
      const tenMsg: Record<number, string> = {
        10: 'Puluhan 10: angkat jari telunjuk tangan kiri.',
        20: 'Puluhan 20: tambah jari tengah tangan kiri.',
        30: 'Puluhan 30: tambah jari manis tangan kiri.',
        40: 'Puluhan 40: tambah jari kelingking tangan kiri.',
        50: 'Puluhan 50: tutup empat jari kecil kiri, lalu angkat ibu jari kiri saja bernilai 50.',
        60: 'Puluhan 60: ibu jari kiri bernilai 50 tetap terbuka, tambah telunjuk kiri.',
        70: 'Puluhan 70: tambah jari tengah tangan kiri.',
        80: 'Puluhan 80: tambah jari manis tangan kiri.',
        90: 'Puluhan 90: tambah jari kelingking hingga kelima jari kiri terbuka penuh.',
      };
      steps.push({
        left: hands.left,
        right: FIST,
        text: tenMsg[val],
        highlight: 'left',
        leftLabel: String(val),
        rightLabel: '0',
      });
    }
    steps.push(makeCountingPose(100, true));
    return wrapNum(100, steps);
  }

  if (variant === 'full100') {
    const steps: PoseStep[] = [makeCountingPose(0)];
    for (let k = 1; k <= 100; k++) {
      steps.push(makeCountingPose(k, k === 100));
    }
    return wrapNum(100, steps);
  }

  if (variant && variant.startsWith('decade:')) {
    const startRaw = parseInt(variant.slice('decade:'.length), 10);
    const start = Number.isFinite(startRaw) ? Math.max(1, Math.min(91, startRaw)) : 11;
    const end = Math.min(100, start + 9);
    const baseTen = Math.max(0, start - 1);
    const steps: PoseStep[] = [];
    if (baseTen === 0) {
      steps.push(makeCountingPose(0));
    } else {
      const h = numberToHands(baseTen);
      steps.push({
        left: h.left,
        right: h.right,
        text: `Mulai dari angka ${baseTen}: tangan kiri menunjukkan puluhan ${baseTen}, tangan kanan tertutup.`,
        highlight: 'left',
        leftLabel: String(baseTen),
        rightLabel: '0',
      });
    }
    for (let k = start; k <= end; k++) {
      steps.push(makeCountingPose(k, k === end));
    }
    return wrapNum(end, steps);
  }

  const clamped = Math.max(1, Math.min(100, Math.floor(n)));
  const steps: PoseStep[] = [makeCountingPose(0)];

  if (clamped <= 10) {
    for (let k = 1; k <= clamped; k++) {
      steps.push(makeCountingPose(k, k === clamped));
    }
    return wrapNum(clamped, steps);
  }

  if (clamped === 100) {
    for (let t = 1; t <= 9; t++) {
      const val = t * 10;
      const hands = numberToHands(val);
      steps.push({
        left: hands.left,
        right: FIST,
        text:
          t === 5
            ? 'Puluhan 50: tutup 4 jari kecil kiri, lalu angkat ibu jari kiri saja bernilai 50.'
            : t > 5
              ? `Puluhan ${val}: tambah 10 di tangan kiri (${describeDigitAction(t, 'kiri')}).`
              : `Puluhan ${val}: tambah 10 di tangan kiri (${describeDigitAction(t, 'kiri')}).`,
        highlight: 'left',
        leftLabel: String(val),
        rightLabel: '0',
      });
    }
    for (let u = 1; u <= 9; u++) {
      const k = 90 + u;
      steps.push(makeCountingPose(k, false));
    }
    steps.push(makeCountingPose(100, true));
    return wrapNum(100, steps);
  }

  const t = Math.floor(clamped / 10);
  const u = clamped % 10;

  // Langkah puluhan bertahap (+10 per langkah) agar pemula melihat transisi 10..40 -> 50 -> 60..90
  for (let stepTen = 1; stepTen <= t; stepTen++) {
    const val = stepTen * 10;
    const hands = numberToHands(val);
    let msg = `Langkah puluhan (+10 → ${val}): ${describeDigitAction(stepTen, 'kiri')}.`;
    if (stepTen === 5) {
      msg =
        'Langkah puluhan (+10 → 50): tutup keempat jari kecil kiri, lalu angkat ibu jari kiri saja bernilai 50.';
    } else if (stepTen === 6) {
      msg =
        'Langkah puluhan (+10 → 60): ibu jari kiri (50) tetap terbuka, angkat telunjuk kiri (+10) menjadi 60.';
    }
    steps.push({
      left: hands.left,
      right: FIST,
      text: msg + (stepTen === t && u === 0 ? ` Selesai di angka ${clamped}!` : ''),
      highlight: 'left',
      leftLabel: String(val),
      rightLabel: '0',
    });
  }

  // Langkah satuan bertahap (+1 per langkah) hingga angka target
  for (let stepUnit = 1; stepUnit <= u; stepUnit++) {
    const cur = t * 10 + stepUnit;
    steps.push(makeCountingPose(cur, stepUnit === u));
  }

  return wrapNum(clamped, steps);
}

export function solveAddition(a: number, b: number): Solution {
  const steps: PoseStep[] = [];
  let tens = Math.floor(a / 10);
  let units = a % 10;

  steps.push({
    left: FIST,
    right: FIST,
    text: `Posisi awal penjumlahan ${a} + ${b}: kepalkan kedua tangan di angka 0. Mengapa tangan kiri untuk puluhan dan tangan kanan untuk satuan? Karena cara membaca angka dari kiri ke kanan (puluhan di kiri, satuan di kanan). Dan mengapa 1 tangan cukup untuk angka 1 sampai 9? Karena 4 jari kecil bernilai 1 (atau 10 di kiri), sedangkan ibu jari yang besar dijadikan nilai 5 (atau 50 di kiri).`,
    highlight: 'both',
    leftLabel: '0',
    rightLabel: '0',
  });

  const bTens = Math.floor(b / 10);
  const bUnits = b % 10;
  const result = a + b;

  // For small PAUD/fondasi sums (a <= 9, b <= 5, result <= 10), count up finger-by-finger!
  if (a <= 9 && b <= 5 && result <= 10) {
    steps.push({
      left: FIST,
      right: digitToFingers(units),
      text: `Langkah pertama, bentuk angka ${a}: ${describeDigitAction(units, 'kanan')}. Mengapa dimulai dari jari telunjuk, bukan ibu jari? Karena telunjuk paling lincah menunjuk angka kecil 1–4, sementara ibu jari kita simpan untuk angka 5.`,
      highlight: 'right',
      leftLabel: '0',
      rightLabel: String(units),
    });
    for (let k = a + 1; k <= result; k++) {
      const h = numberToHands(k);
      let msg = `Tambah 1 jari kanan (${FINGER_UNIT_NAMES[k <= 4 ? k : k - 5]}) menjadi ${k}.`;
      if (k === 5) {
        msg = 'Tambah 1 jadi 5! Tutup 4 jari kecil lalu angkat ibu jari kanan saja. Mengapa ditutup? Agar keempat jari kecil kembali kosong dan bisa dipakai menghitung 6 sampai 9!';
      } else if (k === 10) {
        msg = 'Tambah 1 jadi 10! Tangan kanan mentok di 9, maka kita tutup semua jari kanan dan pindahkan 10 itu ke jari telunjuk tangan kiri (= 10).';
      }
      if (k === result) {
        msg += ` Jadi ${a} + ${b} = ${result}.`;
      }
      steps.push({
        left: h.left,
        right: h.right,
        text: msg,
        highlight: k === 10 ? 'both' : 'right',
        leftLabel: k === 10 ? '10' : '0',
        rightLabel: String(k === 10 ? 0 : k),
      });
    }
    return wrapNum(result, steps);
  }

  // Langkah bentuk bilangan pertama `a`: puluhan di kiri (jika ada), lalu satuan di kanan
  if (tens > 0) {
    steps.push({
      left: digitToFingers(tens),
      right: FIST,
      text: `Bentuk bilangan pertama ${a}${units > 0 ? ` (${tens * 10} + ${units})` : ''}: ${describeDigitAction(tens, 'kiri')}. Mengapa puluhan ditaruh di tangan kiri dan dimulai dari telunjuk? Karena puluhan selalu tertulis di sebelah kiri, dan telunjuk paling mudah dibuka dulu sebelum jari lain.`,
      highlight: 'left',
      leftLabel: String(tens * 10),
      rightLabel: '0',
    });
    if (units > 0) {
      steps.push({
        left: digitToFingers(tens),
        right: digitToFingers(units),
        text: `Lengkapi satuan ${units} pada bilangan ${a}: ${describeDigitAction(units, 'kanan')}. ${
          units >= 5
            ? `Mengapa angka ${units} memakai ibu jari? Karena ibu jari kanan bernilai 5, sehingga sisa ${units - 5} tinggal ditambah jari kecil.`
            : 'Mengapa tidak memakai ibu jari? Karena angkanya masih di bawah 5, cukup pakai jari kecil yang masing-masing bernilai 1.'
        } Sekarang tangan kiri = ${tens * 10} dan kanan = ${units} (total ${a}).`,
        highlight: 'right',
        leftLabel: String(tens * 10),
        rightLabel: String(units),
      });
    }
  } else {
    steps.push({
      left: FIST,
      right: digitToFingers(units),
      text: `Bentuk bilangan pertama ${a}: ${describeDigitAction(units, 'kanan')}. Mengapa di tangan kanan mulai dari telunjuk? Karena tangan kanan untuk satuan, dan telunjuk paling mudah digerakkan satu per satu.`,
      highlight: 'right',
      leftLabel: '0',
      rightLabel: String(units),
    });
  }

  // Langkah tambah puluhan `bTens` satu per satu (+10 per langkah)
  for (let stepTen = 1; stepTen <= bTens; stepTen++) {
    const prevTens = tens;
    tens += 1;
    const totalSoFar = tens * 10 + units;
    if (tens >= 10) {
      steps.push({
        left: FIST,
        right: digitToFingers(units),
        text: `Tambah 10 (langkah puluhan ${stepTen}/${bTens}): tangan kiri sudah penuh di 90! Karena jari puluhan habis, kedua tangan ditutup sebagai tanda mencapai 100${units > 0 ? ` ditambah ${units}` : ''}, total sementara = ${totalSoFar}.`,
        highlight: 'left',
        leftLabel: '100',
        rightLabel: String(units),
      });
    } else if (prevTens === 4 && tens === 5) {
      steps.push({
        left: digitToFingers(tens),
        right: digitToFingers(units),
        text: `Tambah 10 (langkah puluhan ${stepTen}/${bTens}, 40 → 50): tutup keempat jari kecil kiri lalu angkat ibu jari kiri saja (= 50)! Mengapa harus ditukar ke ibu jari? Karena keempat jari kecil kiri sudah habis di 40, dengan menyimpannya ke ibu jari (= 50) jari kecil menjadi kosong lagi untuk menghitung 60 sampai 90. Total sementara = ${totalSoFar}.`,
        highlight: 'left',
        leftLabel: '50',
        rightLabel: String(units),
      });
    } else if (prevTens === 5 && tens === 6) {
      steps.push({
        left: digitToFingers(tens),
        right: digitToFingers(units),
        text: `Tambah 10 (langkah puluhan ${stepTen}/${bTens}, 50 → 60): ibu jari kiri (= 50) tetap terbuka, lalu angkat jari telunjuk kiri (+10) karena jari kecil sekarang bebas dipakai lagi. Total sementara = ${totalSoFar}.`,
        highlight: 'left',
        leftLabel: '60',
        rightLabel: String(units),
      });
    } else {
      const addedFinger = FINGER_UNIT_NAMES[tens <= 4 ? tens : tens - 5];
      steps.push({
        left: digitToFingers(tens),
        right: digitToFingers(units),
        text: `Tambah 10 (langkah puluhan ${stepTen}/${bTens}, ${prevTens * 10} → ${tens * 10}): angkat ${addedFinger} tangan kiri (+10) sehingga puluhan menjadi ${tens * 10}. Total sementara = ${totalSoFar}.`,
        highlight: 'left',
        leftLabel: String(tens * 10),
        rightLabel: String(units),
      });
    }
  }

  // Langkah tambah satuan `bUnits` satu per satu (+1 per langkah) dengan animasi 5 & simpan 10!
  for (let stepUnit = 1; stepUnit <= bUnits; stepUnit++) {
    const prevUnits = units;
    const nextUnits = prevUnits + 1;
    if (nextUnits >= 10) {
      units = 0;
      const prevTens = tens;
      tens += 1;
      const totalSoFar = tens * 10;
      const carryMsg =
        tens >= 10
          ? `Tambah 1 satuan (langkah ${stepUnit}/${bUnits}): tangan kanan penuh di 9, tutup semua jari dan genapkan puluhan menjadi 100!`
          : prevTens === 4 && tens === 5
            ? `Tambah 1 satuan (langkah ${stepUnit}/${bUnits}): mengapa tangan kanan ditutup semua menjadi 0 lalu ibu jari kiri dibuka? Karena tangan kanan mentok di 9; saat ditambah 1 menjadi 10, nilainya ditabung ke tangan kiri (dari 40 jadi ibu jari = 50) agar tangan kanan kembali kosong dari 0. Total sementara = ${totalSoFar}.`
            : `Tambah 1 satuan (langkah ${stepUnit}/${bUnits}): mengapa tangan kanan ditutup ke 0 lalu tangan kiri bertambah 1 jari? Karena tangan kanan maksimal 9; saat menyentuh 10, sepuluh satuan itu dipindahkan ke 1 jari puluhan di kiri (${prevTens * 10} → ${tens * 10}). Total sementara = ${totalSoFar}.`;
      steps.push({
        left: tens >= 10 ? FIST : digitToFingers(tens),
        right: FIST,
        text: carryMsg,
        highlight: 'both',
        leftLabel: tens >= 10 ? '100' : String(tens * 10),
        rightLabel: '0',
      });
    } else if (prevUnits === 4 && nextUnits === 5) {
      units = 5;
      steps.push({
        left: tens >= 10 ? FIST : digitToFingers(tens),
        right: digitToFingers(units),
        text: `Tambah 1 satuan (langkah ${stepUnit}/${bUnits}, 4 → 5): tutup keempat jari kecil kanan dan angkat ibu jari kanan saja (= 5)! Mengapa tidak tetap membuka 5 jari semua? Supaya 4 jari kecil kosong lagi kalau nanti masih perlu menambah 6, 7, 8, atau 9. Total sementara = ${tens * 10 + units}.`,
        highlight: 'right',
        leftLabel: tens >= 10 ? '100' : tens > 0 ? String(tens * 10) : '0',
        rightLabel: '5',
      });
    } else {
      units = nextUnits;
      const addedFinger = FINGER_UNIT_NAMES[units <= 4 ? units : units - 5];
      steps.push({
        left: tens >= 10 ? FIST : digitToFingers(tens),
        right: digitToFingers(units),
        text: `Tambah 1 satuan (langkah ${stepUnit}/${bUnits}, ${prevUnits} → ${units}): angkat ${addedFinger} tangan kanan (+1) sehingga satuan menjadi ${units}. Total sementara = ${tens * 10 + units}.`,
        highlight: 'right',
        leftLabel: tens >= 10 ? '100' : tens > 0 ? String(tens * 10) : '0',
        rightLabel: String(units),
      });
    }
  }

  // Langkah penutup pembacaan akhir
  const resTens = Math.floor(result / 10);
  const resUnits = result % 10;
  steps.push({
    left: result >= 100 ? FIST : digitToFingers(resTens),
    right: digitToFingers(resUnits),
    text:
      result >= 100
        ? `Baca hasil akhir: nilai mencapai ${result} (ratusan). Jadi ${a} + ${b} = ${result}!`
        : `Baca hasil akhir kedua tangan: tangan kiri menunjukkan puluhan ${resTens * 10} dan tangan kanan menunjukkan satuan ${resUnits}. Jadi ${a} + ${b} = ${result}!`,
    highlight: 'both',
    leftLabel: result >= 100 ? '100' : resTens > 0 ? String(resTens * 10) : '0',
    rightLabel: String(resUnits),
  });

  return wrapNum(result, steps);
}

export function solveSubtraction(a: number, b: number): Solution {
  if (a < b) {
    return solveIntegers(a, b, 'sub');
  }

  const steps: PoseStep[] = [];
  let hundreds = Math.floor(a / 100);
  let tens = Math.floor((a % 100) / 10);
  let units = a % 10;

  const formatLeft = (h: number, t: number) =>
    h > 0 ? `${h * 100}${t > 0 ? ` + ${t * 10}` : ''}` : t > 0 ? String(t * 10) : '0';

  steps.push({
    left: FIST,
    right: FIST,
    text: `Posisi awal pengurangan ${a} − ${b}: kepalkan kedua tangan di angka 0. Mengapa tangan kiri puluhan dan tangan kanan satuan? Karena saat membaca angka dari kiri ke kanan, puluhan selalu di kiri dan satuan di kanan. Empat jari kecil bernilai 1 (atau 10 di kiri), sedangkan ibu jari yang besar bernilai 5 (atau 50 di kiri).`,
    highlight: 'both',
    leftLabel: '0',
    rightLabel: '0',
  });

  const bTens = Math.floor(b / 10);
  const bUnits = b % 10;
  const result = a - b;

  // For small PAUD/fondasi subtraction (a <= 10, b <= 5), count down finger-by-finger!
  if (a <= 10 && b <= 5) {
    steps.push({
      left: digitToFingers(tens),
      right: digitToFingers(units),
      text:
        a === 10
          ? 'Langkah pertama, bentuk angka 10: angkat telunjuk tangan kiri (= 10) dan kepalkan tangan kanan. Mengapa pakai tangan kiri? Karena tangan kanan paling banyak hanya 9!'
          : `Langkah pertama, bentuk angka ${a}: ${describeDigitAction(units, 'kanan')}. Mengapa dimulai dari telunjuk? Karena telunjuk paling lentur menunjuk angka kecil sebelum ibu jari (= 5).`,
      highlight: a === 10 ? 'left' : 'right',
      leftLabel: tens > 0 ? String(tens * 10) : '0',
      rightLabel: String(units),
    });
    for (let k = a - 1; k >= result; k--) {
      const prev = k + 1;
      const h = numberToHands(k);
      let msg = `Kurangi 1 jari kanan (${FINGER_UNIT_NAMES[prev <= 4 ? prev : prev - 5]}) hingga tersisa ${k}.`;
      if (prev === 10 && k === 9) {
        msg = 'Kurangi 1 dari 10 menjadi 9: tutup telunjuk kiri dan buka kelima jari tangan kanan! Mengapa semua jari kanan dibuka? Karena 1 puluhan (= 10) ditukar kembali menjadi 9 satuan (10 − 1 = 9).';
      } else if (prev === 5 && k === 4) {
        msg = 'Kurangi 1 dari 5 menjadi 4: tutup ibu jari kanan lalu buka keempat jari kecil! Mengapa 4 jari kecil dibuka lagi? Karena nilai 5 pada ibu jari kita pecah kembali menjadi 4 jari kecil (5 − 1 = 4).';
      } else if (k === 0) {
        msg = 'Kurangi 1 lagi menjadi 0, semua jari habis dan kedua tangan kembali terkepal.';
      }
      if (k === result) {
        msg += ` Jadi ${a} − ${b} = ${result}.`;
      }
      steps.push({
        left: h.left,
        right: h.right,
        text: msg,
        highlight: prev === 10 ? 'both' : 'right',
        leftLabel: '0',
        rightLabel: String(k),
      });
    }
    return wrapNum(result, steps);
  }

  // Bentuk bilangan pertama `a`: simpan ratusan (jika >= 100), puluhan di kiri, satuan di kanan
  if (hundreds > 0 || tens > 0) {
    steps.push({
      left: digitToFingers(tens),
      right: FIST,
      text:
        hundreds > 0
          ? `Bentuk bilangan awal ${a}: simpan nilai ratusan ${hundreds * 100} di ingatan${tens > 0 ? ` dan ${describeDigitAction(tens, 'kiri')}` : ' sementara kedua tangan siap di posisi 0'}.`
          : `Bentuk bilangan awal ${a}${units > 0 ? ` (${tens * 10} + ${units})` : ''}: ${describeDigitAction(tens, 'kiri')}. Mengapa puluhan di tangan kiri? Karena letak puluhan selalu di sebelah kiri.`,
      highlight: 'left',
      leftLabel: formatLeft(hundreds, tens),
      rightLabel: '0',
    });
    if (units > 0) {
      steps.push({
        left: digitToFingers(tens),
        right: digitToFingers(units),
        text: `Lengkapi satuan ${units} pada bilangan ${a}: ${describeDigitAction(units, 'kanan')}. Sekarang tangan menunjukkan ${a}.`,
        highlight: 'right',
        leftLabel: formatLeft(hundreds, tens),
        rightLabel: String(units),
      });
    }
  } else {
    steps.push({
      left: FIST,
      right: digitToFingers(units),
      text: `Bentuk bilangan awal ${a}: ${describeDigitAction(units, 'kanan')}. Mengapa mulai dari telunjuk? Karena telunjuk paling bebas digerakkan sebelum ibu jari.`,
      highlight: 'right',
      leftLabel: '0',
      rightLabel: String(units),
    });
  }

  // Kurangi puluhan `bTens` satu per satu (-10 per langkah)
  for (let stepTen = 1; stepTen <= bTens; stepTen++) {
    const prevTens = tens;
    if (prevTens === 0 && hundreds > 0) {
      hundreds -= 1;
      tens = 9;
      const totalSoFar = hundreds * 100 + tens * 10 + units;
      steps.push({
        left: digitToFingers(tens),
        right: digitToFingers(units),
        text: `Kurangi 10 (langkah puluhan ${stepTen}/${bTens}): karena puluhan di tangan kiri sedang 0, tukar 1 ratusan (= 100) dari ingatan lalu kurangi 10 sehingga tangan kiri membuka penuh 90! Sisa sementara = ${totalSoFar}.`,
        highlight: 'left',
        leftLabel: formatLeft(hundreds, tens),
        rightLabel: String(units),
      });
    } else {
      tens -= 1;
      const totalSoFar = hundreds * 100 + tens * 10 + units;
      if (prevTens === 5 && tens === 4) {
        steps.push({
          left: digitToFingers(tens),
          right: digitToFingers(units),
          text: `Kurangi 10 (langkah puluhan ${stepTen}/${bTens}, 50 → 40): tutup ibu jari kiri (50) dan buka kembali keempat jari kecil kiri (= 40)! Mengapa dibuka lagi? Karena nilai 50 pada ibu jari dipecah kembali menjadi empat puluhan (50 − 10 = 40). Sisa sementara = ${totalSoFar}.`,
          highlight: 'left',
          leftLabel: formatLeft(hundreds, tens),
          rightLabel: String(units),
        });
      } else if (prevTens === 6 && tens === 5) {
        steps.push({
          left: digitToFingers(tens),
          right: digitToFingers(units),
          text: `Kurangi 10 (langkah puluhan ${stepTen}/${bTens}, 60 → 50): tutup telunjuk kiri sehingga tinggal ibu jari kiri saja (= 50). Sisa sementara = ${totalSoFar}.`,
          highlight: 'left',
          leftLabel: formatLeft(hundreds, tens),
          rightLabel: String(units),
        });
      } else {
        const closedFinger = FINGER_UNIT_NAMES[prevTens <= 4 ? prevTens : prevTens - 5];
        steps.push({
          left: digitToFingers(tens),
          right: digitToFingers(units),
          text: `Kurangi 10 (langkah puluhan ${stepTen}/${bTens}, ${prevTens * 10} → ${tens * 10}): tutup ${closedFinger} tangan kiri (−10) sehingga puluhan menjadi ${tens * 10}. Sisa sementara = ${totalSoFar}.`,
          highlight: 'left',
          leftLabel: formatLeft(hundreds, tens),
          rightLabel: String(units),
        });
      }
    }
  }

  // Kurangi satuan `bUnits` satu per satu (-1 per langkah), dengan animasi 5->4 & pinjam 10 / 100!
  for (let stepUnit = 1; stepUnit <= bUnits; stepUnit++) {
    const prevUnits = units;
    if (prevUnits === 0) {
      if (tens === 0 && hundreds > 0) {
        hundreds -= 1;
        tens = 9;
        units = 9;
        const totalSoFar = hundreds * 100 + tens * 10 + units;
        steps.push({
          left: digitToFingers(tens),
          right: digitToFingers(units),
          text: `Kurangi 1 satuan (langkah ${stepUnit}/${bUnits}): satuan & puluhan sedang 0, tukar 1 ratusan (= 100) menjadi 90 di kiri dan 9 di kanan (100 − 1 = 99). Sisa sementara = ${totalSoFar}.`,
          highlight: 'both',
          leftLabel: formatLeft(hundreds, tens),
          rightLabel: '9',
        });
      } else {
        const prevTens = tens;
        tens -= 1;
        units = 9;
        const totalSoFar = hundreds * 100 + tens * 10 + units;
        steps.push({
          left: digitToFingers(tens),
          right: digitToFingers(units),
          text: `Kurangi 1 satuan (langkah ${stepUnit}/${bUnits}): mengapa pinjam dari tangan kiri dan membuka semua jari kanan? Karena satuan kanan sudah 0 (habis)! Maka 1 jari puluhan (= 10) di tangan kiri diturunkan (${prevTens * 10} → ${tens * 10}${
            prevTens === 5 ? ', tutup ibu jari kiri dan buka 4 jari kecil' : ''
          }), lalu dikurangi 1 sehingga sisa 9 dibuka penuh di tangan kanan. Sisa sementara = ${totalSoFar}.`,
          highlight: 'both',
          leftLabel: formatLeft(hundreds, tens),
          rightLabel: '9',
        });
      }
    } else if (prevUnits === 5) {
      units = 4;
      steps.push({
        left: digitToFingers(tens),
        right: digitToFingers(units),
        text: `Kurangi 1 satuan (langkah ${stepUnit}/${bUnits}, 5 → 4): tutup ibu jari kanan (5) dan buka keempat jari kecil kanan (= 4)! Mengapa keempat jari kecil dibuka? Karena nilai 5 pada ibu jari dipecah menjadi 4 satuan setelah dikurangi 1. Sisa sementara = ${hundreds * 100 + tens * 10 + units}.`,
        highlight: 'right',
        leftLabel: formatLeft(hundreds, tens),
        rightLabel: '4',
      });
    } else {
      units = prevUnits - 1;
      const closedFinger = FINGER_UNIT_NAMES[prevUnits <= 4 ? prevUnits : prevUnits - 5];
      steps.push({
        left: digitToFingers(tens),
        right: digitToFingers(units),
        text: `Kurangi 1 satuan (langkah ${stepUnit}/${bUnits}, ${prevUnits} → ${units}): tutup ${closedFinger} tangan kanan (−1) sehingga satuan menjadi ${units}. Sisa sementara = ${hundreds * 100 + tens * 10 + units}.`,
        highlight: 'right',
        leftLabel: formatLeft(hundreds, tens),
        rightLabel: String(units),
      });
    }
  }

  const resHundreds = Math.floor(result / 100);
  const resTens = Math.floor((result % 100) / 10);
  const resUnits = result % 10;
  steps.push({
    left: digitToFingers(resTens),
    right: digitToFingers(resUnits),
    text:
      resHundreds > 0
        ? `Baca hasil akhir: ratusan di ingatan = ${resHundreds * 100}, tangan kiri = ${resTens * 10}, dan tangan kanan = ${resUnits}. Jadi ${a} − ${b} = ${result}!`
        : `Baca hasil akhir kedua tangan: tangan kiri = ${resTens * 10} dan tangan kanan = ${resUnits}. Jadi ${a} − ${b} = ${result}!`,
    highlight: 'both',
    leftLabel: formatLeft(resHundreds, resTens),
    rightLabel: String(resUnits),
  });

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
  const resultHands = result < 100 ? numberToHands(result) : { left: FIST, right: FIST };

  const steps: PoseStep[] = [
    {
      left: OPEN_FIVE,
      right: OPEN_FIVE,
      text: `Posisi awal perkalian 6–10 untuk ${a} × ${b}: buka kelima jari di kedua tangan. Mengapa dimulai dengan 5 jari terbuka (bukan kepal 0)? Karena angka 6 ke atas sudah melewati 5, jadi tiap tangan dianggap punya modal awal 5! Jari yang dilipat nanti menjadi puluhan (×10) dan jari yang masih berdiri dikalikan jadi satuan.`,
      highlight: 'both',
      leftLabel: '5',
      rightLabel: '5',
    },
    {
      left: leftPose,
      right: OPEN_FIVE,
      text: `Bentuk angka ${a} di tangan kiri: lipat ${foldedA} jari dari kelingking (${describeFoldedNames(foldedA)}), tersisa ${upA} jari berdiri. Mengapa melipat ${foldedA} jari? Karena angka ${a} lebihnya ${foldedA} dari modal 5 (${a} − 5 = ${foldedA}). Dan mengapa mulai dari kelingking? Karena otot kelingking paling nyaman ditekuk sementara ibu jari dan telunjuk tetap tegak lurus.`,
      highlight: 'left',
      leftLabel: a,
      rightLabel: '5',
    },
    {
      left: leftPose,
      right: rightPose,
      text: `Bentuk angka ${b} di tangan kanan: lipat ${foldedB} jari dari kelingking (${describeFoldedNames(foldedB)}) karena ${b} lebihnya ${foldedB} dari 5 (${b} − 5 = ${foldedB}), tersisa ${upB} jari berdiri di kanan.`,
      highlight: 'right',
      leftLabel: a,
      rightLabel: b,
    },
    {
      left: leftPose,
      right: rightPose,
      text: `Hitung puluhan (dari jari TERLIPAT): ada ${foldedA} jari terlipat di kiri + ${foldedB} di kanan = ${tensDigit} jari terlipat. Mengapa yang terlipat bernilai puluhan? Karena setiap jari terlipat mewakili kelebihan menuju angka 10, sehingga ${tensDigit} × 10 = ${tensDigit * 10}.`,
      highlight: 'both',
      leftLabel: `${foldedA} lipat`,
      rightLabel: `${foldedB} lipat (= ${tensDigit * 10})`,
    },
    {
      left: leftPose,
      right: rightPose,
      text: `Hitung satuan (dari jari BERDIRI): kalikan sisa jari yang masih berdiri (${upA} di kiri × ${upB} di kanan = ${unitsDigit}). Mengapa jari berdiri dikalikan? Karena sisa jari berdiri menunjukkan jarak masing-masing angka ke 10 (10−${a}=${upA} dan 10−${b}=${upB}).`,
      highlight: 'both',
      leftLabel: `${upA} berdiri`,
      rightLabel: `${upB} berdiri (= ${unitsDigit})`,
    },
    {
      left: resultHands.left,
      right: resultHands.right,
      text:
        result >= 100
          ? `Gabungkan hasilnya: ${tensDigit * 10} + ${unitsDigit} = 100 (kedua tangan tertutup menandai ratusan 100). Jadi ${a} × ${b} = 100!`
          : `Gabungkan puluhan dan satuan: ${tensDigit * 10} + ${unitsDigit} = ${result}. Pada formasi baca hasil, tangan kiri = ${Math.floor(result / 10) * 10} dan kanan = ${result % 10}. Jadi ${a} × ${b} = ${result}!`,
      highlight: 'both',
      leftLabel: result >= 100 ? '100' : Math.floor(result / 10) * 10 || '0',
      rightLabel: result >= 100 ? '1 Ratusan' : result % 10,
    },
  ];

  return wrapNum(result, steps);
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
      text: `Posisi awal perkalian 11–15 untuk ${a} × ${b}: buka 5 jari kedua tangan (patokan dasar tiap tangan = 10), lalu simpan angka 100 di ingatan.`,
      highlight: 'both',
      leftLabel: '10',
      rightLabel: '10',
    },
    {
      left: leftPose,
      right: OPEN_FIVE,
      text: `Bentuk angka ${a} di tangan kiri: lipat ${foldedA} jari dari kelingking (${describeFoldedNames(foldedA)}), karena ${a} − 10 = ${foldedA}.`,
      highlight: 'left',
      leftLabel: a,
      rightLabel: '10',
    },
    {
      left: leftPose,
      right: rightPose,
      text: `Bentuk angka ${b} di tangan kanan: lipat ${foldedB} jari dari kelingking (${describeFoldedNames(foldedB)}), karena ${b} − 10 = ${foldedB}.`,
      highlight: 'right',
      leftLabel: a,
      rightLabel: b,
    },
    {
      left: leftPose,
      right: rightPose,
      text: `Hitung puluhan (dari jari TERLIPAT): (${foldedA} + ${foldedB}) × 10 = ${tensVal}. Simpan bersama dasar 100 menjadi ${100 + tensVal}.`,
      highlight: 'both',
      leftLabel: `${foldedA} lipat`,
      rightLabel: `${foldedB} lipat (= +${tensVal})`,
    },
    {
      left: leftPose,
      right: rightPose,
      text: `Hitung satuan (kalikan jari TERLIPAT kiri × kanan): ${foldedA} × ${foldedB} = ${unitsVal}. Total = 100 + ${tensVal} + ${unitsVal} = ${result}. Jadi ${a} × ${b} = ${result}!`,
      highlight: 'both',
      leftLabel: a,
      rightLabel: `= ${result}`,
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
      text: `Posisi awal perkalian 16–20 untuk ${a} × ${b}: buka 5 jari kedua tangan (patokan dasar tiap tangan = 15), lalu simpan angka 200 di ingatan.`,
      highlight: 'both',
      leftLabel: '15',
      rightLabel: '15',
    },
    {
      left: leftPose,
      right: OPEN_FIVE,
      text: `Bentuk angka ${a} di tangan kiri: lipat ${foldedA} jari dari kelingking (${describeFoldedNames(foldedA)}), karena ${a} − 15 = ${foldedA}. Setiap jari terlipat bernilai 20.`,
      highlight: 'left',
      leftLabel: a,
      rightLabel: '15',
    },
    {
      left: leftPose,
      right: rightPose,
      text: `Bentuk angka ${b} di tangan kanan: lipat ${foldedB} jari dari kelingking (${describeFoldedNames(foldedB)}), karena ${b} − 15 = ${foldedB}.`,
      highlight: 'right',
      leftLabel: a,
      rightLabel: b,
    },
    {
      left: leftPose,
      right: rightPose,
      text: `Hitung kelipatan 20 (dari jari TERLIPAT): (${foldedA} + ${foldedB}) × 20 = ${twentiesVal}. Ditambah dasar 200 menjadi ${200 + twentiesVal}.`,
      highlight: 'both',
      leftLabel: `${foldedA} lipat`,
      rightLabel: `${foldedB} lipat (= +${twentiesVal})`,
    },
    {
      left: leftPose,
      right: rightPose,
      text: `Hitung satuan (kalikan jari BERDIRI kiri × kanan): ${upA} × ${upB} = ${unitsVal}. Total = 200 + ${twentiesVal} + ${unitsVal} = ${result}. Jadi ${a} × ${b} = ${result}!`,
      highlight: 'both',
      leftLabel: a,
      rightLabel: `= ${result}`,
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
  const finalHands = numberToHands(quotient);

  return wrapNum(quotient, [
    {
      left: OPEN_FIVE,
      right: OPEN_FIVE,
      text: `Posisi awal pembagian ${dividend} ÷ ${divisor}: buka 5 jari di kedua tangan. Mengapa pembagian memakai formasi 6–10 yang sama? Karena pembagian hanyalah membalik soal perkalian — jika 1 tangan memegang pembagi, pasangan jari di tangan lain langsung menunjukkan jawabannya.`,
      highlight: 'both',
      leftLabel: '5',
      rightLabel: '5',
    },
    {
      left: OPEN_FIVE,
      right: rightPose,
      text: `Tunjukkan pembagi ${divisor} di tangan kanan: lipat ${foldedD} jari dari kelingking (${describeFoldedNames(foldedD)}) sehingga tersisa ${upD} jari berdiri.`,
      highlight: 'right',
      leftLabel: '?',
      rightLabel: divisor,
    },
    {
      left: leftPose,
      right: rightPose,
      text: `Cari pasangan di tangan kiri dengan melipat ${foldedQ} jari (${describeFoldedNames(foldedQ)}, berdiri ${upQ}) → angka ${quotient}. Cek: (${foldedQ}+${foldedD})×10 + (${upQ}×${upD}) = ${tensPart} + ${unitsPart} = ${dividend}.`,
      highlight: 'both',
      leftLabel: quotient,
      rightLabel: divisor,
    },
    {
      left: finalHands.left,
      right: finalHands.right,
      text: `Tunjukkan hasil akhir ${quotient}: ${quotient === 10 ? 'angkat telunjuk kiri bernilai 10' : describeDigitAction(quotient, 'kanan')}. Jadi ${dividend} ÷ ${divisor} = ${quotient}!`,
      highlight: quotient === 10 ? 'left' : 'right',
      leftLabel: quotient === 10 ? '10' : '0',
      rightLabel: quotient === 10 ? '0' : String(quotient),
    },
  ]);
}

// ---------------------------------------------------------------------------
// Kurikulum Merdeka Extensions (SD Fase B-C, SMP Fase D, SMA Fase E-F)
// ---------------------------------------------------------------------------

export function gcd(x: number, y: number): number {
  let a = Math.abs(Math.floor(x));
  let b = Math.abs(Math.floor(y));
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 1;
  while (b !== 0) {
    const t = a % b;
    a = b;
    b = t;
  }
  return a || 1;
}

export function solveKpkFpb(a: number, b: number, variant = 'kpk'): Solution {
  const mode = variant === 'fpb' ? 'fpb' : 'kpk';
  const g = gcd(a, b);
  const l = Math.round((a * b) / g);
  const result = mode === 'kpk' ? l : g;
  const finalHands = numberToHands(result);
  const aHands = numberToHands(a);
  const bHands = numberToHands(b);

  if (mode === 'kpk') {
    const multA = Array.from({ length: Math.min(6, Math.ceil(l / a)) }, (_, i) => a * (i + 1)).join(', ');
    const multB = Array.from({ length: Math.min(6, Math.ceil(l / b)) }, (_, i) => b * (i + 1)).join(', ');
    return wrapNum(result, [
      {
        left: FIST,
        right: FIST,
        text: `Posisi awal mencari KPK(${a}, ${b}): kedua tangan terkepal (0).`,
        highlight: 'both',
        leftLabel: '0',
        rightLabel: '0',
      },
      {
        left: aHands.left,
        right: aHands.right,
        text: `Bilangan pertama = ${a}. Daftar kelipatan ${a} yaitu ${multA}.`,
        highlight: 'left',
        leftLabel: a >= 10 ? Math.floor(a / 10) * 10 : '',
        rightLabel: a >= 10 ? a % 10 : a,
      },
      {
        left: bHands.left,
        right: bHands.right,
        text: `Bilangan kedua = ${b} (kelipatan ${b} yaitu ${multB}). Kelipatan persekutuan terkecil yang sama adalah ${l}.`,
        highlight: 'both',
        leftLabel: b >= 10 ? Math.floor(b / 10) * 10 : '',
        rightLabel: b >= 10 ? b % 10 : b,
      },
      {
        left: finalHands.left,
        right: finalHands.right,
        text:
          l >= 100
            ? `Tunjukkan hasil KPK(${a}, ${b}) = ${l}: simpan ratusan ${Math.floor(l / 100) * 100} di ingatan dan bentuk sisa ${l % 100} di kedua tangan Jarimatika.`
            : `Tunjukkan hasil KPK(${a}, ${b}) = ${l} dengan formasi puluhan-satuan Jarimatika.`,
        highlight: 'both',
        leftLabel:
          l >= 100
            ? `${Math.floor(l / 100) * 100}${Math.floor((l % 100) / 10) > 0 ? ` + ${Math.floor((l % 100) / 10) * 10}` : ''}`
            : l >= 10
              ? String(Math.floor(l / 10) * 10)
              : '0',
        rightLabel: String(l % 10),
      },
    ]);
  }

  const listFactors = (n: number) =>
    Array.from({ length: n }, (_, i) => i + 1)
      .filter((k) => n % k === 0)
      .join(', ');

  return wrapNum(result, [
    {
      left: FIST,
      right: FIST,
      text: `Posisi awal mencari FPB(${a}, ${b}): kedua tangan terkepal (0).`,
      highlight: 'both',
      leftLabel: '0',
      rightLabel: '0',
    },
    {
      left: aHands.left,
      right: aHands.right,
      text: `Bilangan pertama = ${a}. Faktor pembagi habis dari ${a} yaitu ${listFactors(a)}.`,
      highlight: 'left',
      leftLabel: a >= 10 ? Math.floor(a / 10) * 10 : '',
      rightLabel: a >= 10 ? a % 10 : a,
    },
    {
      left: bHands.left,
      right: bHands.right,
      text: `Bilangan kedua = ${b} (faktor ${b} yaitu ${listFactors(b)}). Pembagi bersama terbesar yang sama adalah ${g}.`,
      highlight: 'both',
      leftLabel: b >= 10 ? Math.floor(b / 10) * 10 : '',
      rightLabel: b >= 10 ? b % 10 : b,
    },
    {
      left: finalHands.left,
      right: finalHands.right,
      text: `Tunjukkan hasil FPB(${a}, ${b}) = ${g} pada jari Jarimatika.`,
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
      left: FIST,
      right: FIST,
      text: `Posisi awal menghitung ${pct}% dari ${b}: kedua tangan terkepal (0).`,
      highlight: 'both',
      leftLabel: '0',
      rightLabel: '0',
    },
    {
      left: digitToFingers(a),
      right: digitToFingers(Math.floor(b / 10)),
      text: `Buka ${a} jari kiri (${pct}% = ${a}/10) dan ${Math.floor(b / 10)} jari kanan (mewakili ${b}). Mengapa 1 jari = 10%? Karena manusia memiliki total 10 jari = 100%, sehingga 1 jari pas 10%! Kalikan ${a} × ${Math.floor(b / 10)} = ${result}.`,
      highlight: 'both',
      leftLabel: `${pct}%`,
      rightLabel: b,
    },
    {
      left: finalHands.left,
      right: finalHands.right,
      text: `Tunjukkan hasilnya: ${pct}% dari ${b} = ${result}.`,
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
        left: FIST,
        right: FIST,
        text: `Posisi awal mengenal jenis sudut ${deg}°: kepalkan kedua tangan dulu di posisi 0.`,
        highlight: 'both',
        leftLabel: '0',
        rightLabel: '0',
      },
      {
        left: FIST,
        right: [true, true, false, false, false],
        text: `Buat patokan utama 90°: buka ibu jari dan telunjuk kanan membentuk huruf L siku-siku tepat 90°.`,
        highlight: 'right',
        leftLabel: 'Patokan',
        rightLabel: '90° (Siku-siku)',
      },
      {
        left: poseLeft,
        right: poseRight,
        text:
          deg < 90
            ? `Bandingkan dengan huruf L: buka jari lebih sempit (< 90°). Karena ${deg}° lebih kecil dari 90°, sudut ini disebut Sudut Lancip.`
            : deg === 90
              ? `Bukaan huruf L tegak lurus antara ibu jari dan telunjuk tepat 90°, disebut Sudut Siku-siku.`
              : deg < 180
                ? `Bandingkan dengan huruf L: buka jari lebih lebar (> 90° dan < 180°). Karena ${deg}° di antara 90° dan 180°, disebut Sudut Tumpul.`
                : `Rentangkan semua jari membentuk garis lurus datar tepat 180°, disebut Sudut Lurus.`,
        highlight: 'both',
        leftLabel: deg >= 120 ? 'Terbuka' : '',
        rightLabel: answer,
      },
    ],
  };
}

function physicalCountOneHand(k: number): FingerArray {
  const clamped = Math.max(0, Math.min(5, k));
  return [
    clamped >= 1,
    clamped >= 2,
    clamped >= 3,
    clamped >= 4,
    clamped >= 5,
  ];
}

function physicalTenPose(k: number, isNegative: boolean): { left: FingerArray; right: FingerArray } {
  const clamped = Math.max(0, Math.min(10, k));
  if (isNegative) {
    if (clamped <= 5) {
      return { left: physicalCountOneHand(clamped), right: FIST };
    }
    return { left: OPEN_FIVE, right: physicalCountOneHand(clamped - 5) };
  }
  if (clamped <= 5) {
    return { left: FIST, right: physicalCountOneHand(clamped) };
  }
  return { left: physicalCountOneHand(clamped - 5), right: OPEN_FIVE };
}

export function solveIntegers(a: number, b: number, variant = 'add'): Solution {
  // Tangan kanan = nilai positif (+), tangan kiri = nilai negatif (-)
  const isSub = variant === 'sub';
  const result = isSub ? a - b : a + b;
  const posPart = Math.max(0, a) + (!isSub && b > 0 ? b : 0) + (isSub && b < 0 ? -b : 0);
  const negPart = Math.max(0, -a) + (!isSub && b < 0 ? -b : 0) + (isSub && b > 0 ? b : 0);
  const absRes = Math.abs(result);
  const opStr = isSub ? '−' : '+';
  const bStr = b < 0 ? `(${b})` : `${b}`;

  // Kasus istimewa bilangan 10 dengan langkah 1-per-1 (mis. -10 + 4 = -6 atau 10 - 14 = -4):
  // Tunjukkan 10 jari fisik terlebih dahulu agar pemula langsung paham 1 jari = 1 langkah utang/tabungan!
  const effectiveDelta = isSub ? -b : b;
  if (
    (Math.abs(a) === 10 || negPart === 10 || posPart === 10) &&
    Math.abs(a) <= 10 &&
    Math.abs(effectiveDelta) <= 10 &&
    absRes <= 10 &&
    a !== 0 &&
    b !== 0 &&
    ((a < 0 && effectiveDelta > 0) || (a > 0 && effectiveDelta < 0))
  ) {
    const steps: PoseStep[] = [
      {
        left: FIST,
        right: FIST,
        text: `Posisi awal hitung ${a} ${opStr} ${bStr}: kepalkan kedua tangan (0). Mengapa kita membedakan negatif dan positif? Negatif (−) adalah utang atau langkah mundur, sedangkan positif (+) adalah tabungan atau langkah maju — keduanya saling meniadakan satu per satu.`,
        highlight: 'both',
        leftLabel: '0',
        rightLabel: '0',
      },
    ];

    const startNeg = a < 0;
    const startAbs = Math.abs(a);
    const startPose = physicalTenPose(startAbs, startNeg);
    steps.push({
      left: startPose.left,
      right: startPose.right,
      text:
        startAbs === 10
          ? `Bentuk nilai awal ${a}: buka penuh semua 10 jari di kedua tangan (${startNeg ? '10 langkah negatif / utang' : '10 langkah positif'}). Mengapa dibuka 10 jari penuh? Karena jumlah jari kedua tangan kita pas 10 sehingga setiap 1 jari mewakili 1 langkah!`
          : `Bentuk nilai awal ${a > 0 ? `+${a}` : a}: buka ${startAbs} jari (${startNeg ? 'utang/negatif' : 'tabungan/positif'}).`,
      highlight: startAbs > 5 ? 'both' : startNeg ? 'left' : 'right',
      leftLabel: startNeg ? `${a}` : startAbs > 5 ? `+${startAbs - 5}` : '0',
      rightLabel: startNeg ? (startAbs > 5 ? 'Total 10 jari' : '0') : `+${a}`,
    });

    const stepSign = effectiveDelta > 0 ? 1 : -1;
    const stepCount = Math.abs(effectiveDelta);
    let curr = a;
    for (let s = 1; s <= stepCount; s++) {
      curr += stepSign;
      const currAbs = Math.abs(curr);
      const currNeg = curr < 0;
      const pose = physicalTenPose(currAbs, currNeg);
      const actionVerb =
        stepSign > 0
          ? curr <= 0
            ? 'bayar/maju +1 (tutup 1 jari utang)'
            : 'maju +1 ke kanan (buka 1 jari positif)'
          : curr >= 0
            ? 'kurangi/mundur −1 (tutup 1 jari positif)'
            : 'mundur −1 ke kiri (buka 1 jari negatif)';
      steps.push({
        left: pose.left,
        right: pose.right,
        text: `Langkah ${s}/${stepCount} (${effectiveDelta > 0 ? `+1` : '−1'} → ${curr}): ${actionVerb}. Sisa sementara = ${curr}.`,
        highlight: curr === 0 ? 'both' : currAbs > 5 ? 'both' : currNeg ? 'left' : 'right',
        leftLabel: curr < 0 ? `${curr}` : curr > 5 ? `+${curr - 5}` : '0',
        rightLabel: curr === 0 ? '0' : curr < 0 ? (currAbs > 5 ? `${currAbs} jari` : '0') : `+${curr}`,
      });
    }

    const finalLeft =
      result < 0 ? digitToFingers(Math.min(9, absRes)) : FIST;
    const finalRight =
      result > 0 ? digitToFingers(Math.min(9, absRes)) : FIST;
    const canonLeft = result === -10 ? [false, true, false, false, false] as FingerArray : finalLeft;
    const canonRight = result === 10 ? [false, true, false, false, false] as FingerArray : finalRight;
    steps.push({
      left: canonLeft,
      right: canonRight,
      text:
        result === 0
          ? `Utang dan tabungan impas! Jadi ${a} ${opStr} ${bStr} = 0.`
          : `Formasi akhir Jarimatika untuk ${result}: karena ${
              result < 0 ? 'nilai negatif lebih besar' : 'nilai positif lebih besar'
            }, hasilnya bertanda ${result < 0 ? 'negatif (−)' : 'positif (+)'} di ${
              result < 0 ? 'tangan kiri' : 'tangan kanan'
            }. Jadi ${a} ${opStr} ${bStr} = ${result}!`,
      highlight: result < 0 ? 'left' : result > 0 ? 'right' : 'both',
      leftLabel: result < 0 ? `${result}` : '0',
      rightLabel: result > 0 ? `+${result}` : '0',
    });

    return wrapNum(result, steps);
  }

  // Kasus bilangan bulat besar (> 9) menggunakan puluhan-satuan Jarimatika + aturan tanda
  if (Math.abs(a) > 9 || Math.abs(b) > 9 || negPart > 9 || posPart > 9) {
    const aHands = numberToHands(Math.min(99, Math.abs(a)));
    const bHands = numberToHands(Math.min(99, Math.abs(b)));
    const resHands = numberToHands(Math.min(99, absRes));
    const aSign = a < 0 ? '−' : '+';
    const bEff = isSub ? -b : b;
    const bSign = bEff < 0 ? '−' : '+';
    const rSign = result < 0 ? '−' : result > 0 ? '+' : '';

    return wrapNum(result, [
      {
        left: FIST,
        right: FIST,
        text: `Posisi awal hitung ${a} ${opStr} ${bStr}: kepalkan kedua tangan (0). Mengapa pakai dua tahap? Karena angkanya lebih dari 9, kita gunakan formasi puluhan kiri + satuan kanan sambil membandingkan nilai positif dan negatif.`,
        highlight: 'both',
        leftLabel: '0',
        rightLabel: '0',
      },
      {
        left: aHands.left,
        right: aHands.right,
        text: `Bentuk nilai awal ${a}: ${Math.abs(a)} ditampilkan pada jari (${a < 0 ? 'bertanda negatif/utang' : 'bertanda positif/tabungan'}).`,
        highlight: 'both',
        leftLabel: `${aSign}${Math.floor(Math.abs(a) / 10) * 10}`,
        rightLabel: `${Math.abs(a) % 10}`,
      },
      {
        left: bHands.left,
        right: bHands.right,
        text: `Gabungkan suku kedua ${bEff >= 0 ? `+${bEff}` : bEff}: ${
          (a < 0) === (bEff < 0)
            ? `karena tandanya sama, besar angkanya dijumlahkan (${Math.abs(a)} + ${Math.abs(bEff)} = ${absRes}) dan tanda tetap ${aSign}.`
            : `karena tandanya berlawanan, hitung selisihnya (${Math.max(Math.abs(a), Math.abs(bEff))} − ${Math.min(Math.abs(a), Math.abs(bEff))} = ${absRes}) dan ikuti tanda angka yang lebih besar (${result < 0 ? 'negatif' : 'positif'}).`
        }`,
        highlight: 'both',
        leftLabel: `${bSign}${Math.floor(Math.abs(bEff) / 10) * 10}`,
        rightLabel: `${Math.abs(bEff) % 10}`,
      },
      {
        left: absRes <= 9 && result < 0 ? digitToFingers(absRes) : resHands.left,
        right: absRes <= 9 && result < 0 ? FIST : resHands.right,
        text: `Hasil akhir ${a} ${opStr} ${bStr} = ${result}.`,
        highlight: absRes <= 9 && result < 0 ? 'left' : absRes <= 9 && result > 0 ? 'right' : 'both',
        leftLabel: absRes <= 9 && result < 0 ? `${result}` : `${rSign}${Math.floor(absRes / 10) * 10}`,
        rightLabel: absRes <= 9 && result < 0 ? '0' : `${absRes % 10}`,
      },
    ]);
  }

  // Kasus standar SMP (semua suku & total <= 9): Tangan Kiri = Negatif (-), Tangan Kanan = Positif (+)
  const finalLeft = result < 0 ? digitToFingers(absRes) : FIST;
  const finalRight = result > 0 ? digitToFingers(absRes) : FIST;
  const step2Left = a < 0 ? digitToFingers(Math.abs(a)) : FIST;
  const step2Right = a >= 0 ? digitToFingers(a) : FIST;
  const step3Left = negPart > 0 ? digitToFingers(negPart) : FIST;
  const step3Right = posPart > 0 ? digitToFingers(posPart) : FIST;

  return wrapNum(result, [
    {
      left: FIST,
      right: FIST,
      text: `Posisi awal hitung ${a} ${opStr} ${bStr}: kepalkan kedua tangan (0). Mengapa tangan kanan positif (+) dan tangan kiri negatif (−)? Supaya kedua arah berlawanan terlihat jelas dan saling meniadakan satu pasang demi satu pasang.`,
      highlight: 'both',
      leftLabel: '0',
      rightLabel: '0',
    },
    {
      left: step2Left,
      right: step2Right,
      text:
        a < 0
          ? `Tunjukkan bilangan pertama ${a}: karena negatif, ${describeDigitAction(Math.abs(a), 'kiri')}.`
          : `Tunjukkan bilangan pertama +${a}: karena positif, ${describeDigitAction(a, 'kanan')}.`,
      highlight: a < 0 ? 'left' : 'right',
      leftLabel: a < 0 ? a : '0',
      rightLabel: a >= 0 ? `+${a}` : '0',
    },
    {
      left: step3Left,
      right: step3Right,
      text: isSub
        ? `Ubah operasi kurangi ${bStr} menjadi penggabungan berlawanan: terkumpul total positif +${posPart} di tangan kanan dan negatif −${negPart} di tangan kiri.`
        : `Gabungkan suku kedua ${bStr}: sekarang terkumpul positif +${posPart} di tangan kanan dan negatif −${negPart} di tangan kiri.`,
      highlight: 'both',
      leftLabel: negPart > 0 ? `−${negPart}` : '0',
      rightLabel: posPart > 0 ? `+${posPart}` : '0',
    },
    {
      left: finalLeft,
      right: finalRight,
      text: `Setiap 1 jari positif dan 1 jari negatif saling menghilangkan: ${posPart} − ${negPart} = ${result}. Jadi ${a} ${opStr} ${bStr} = ${result}!`,
      highlight: result < 0 ? 'left' : result > 0 ? 'right' : 'both',
      leftLabel: result < 0 ? result : '0',
      rightLabel: result >= 0 ? `+${result}` : '0',
    },
  ]);
}

export function solvePowerRoot(a: number, _b: number, variant = 'square'): Solution {
  if (variant === 'root') {
    const sq = a * a;
    const isHundredPlus = sq >= 100;
    const aHands = numberToHands(a);
    const poseLeft = isHundredPlus
      ? aHands.left
      : a >= 6 && a <= 10
        ? multiplyToFingers(a)
        : digitToFingers(Math.min(9, a));
    const poseRight = isHundredPlus
      ? aHands.right
      : a >= 6 && a <= 10
        ? multiplyToFingers(a)
        : digitToFingers(Math.min(9, a));
    return wrapNum(a, [
      {
        left: FIST,
        right: FIST,
        text: `Posisi awal mencari √${sq}: kedua tangan terkepal (0).`,
        highlight: 'both',
        leftLabel: '0',
        rightLabel: '0',
      },
      {
        left: isHundredPlus ? OPEN_FIVE : digitToFingers(Math.floor(sq / 10) % 10),
        right: isHundredPlus ? OPEN_FIVE : digitToFingers(sq % 10),
        text: `Tunjukkan nilai ${sq}. Cari bilangan yang bila dikalikan dirinya sendiri menghasilkan ${sq}.`,
        highlight: 'both',
        leftLabel: `√${sq}`,
        rightLabel: '?',
      },
      {
        left: poseLeft,
        right: poseRight,
        text: `Karena ${a} × ${a} = ${sq}, maka akar kuadrat √${sq} = ${a}.`,
        highlight: 'both',
        leftLabel: isHundredPlus ? Math.floor(a / 10) * 10 : a,
        rightLabel: isHundredPlus ? a % 10 : a,
      },
    ]);
  }

  const sq = a * a;
  if (a >= 6 && a <= 10) {
    const base = solveMultiplication(a, a);
    return wrapNum(sq, [
      {
        ...base.steps[0],
        text: `Posisi awal kuadrat ${a}² (${a} × ${a}): buka semua 5 jari di kedua tangan.`,
      },
      ...base.steps.slice(1),
    ]);
  }

  if (a >= 11 && a <= 15) {
    const base = solveMultiplication11_15(a, a);
    return wrapNum(sq, [
      {
        ...base.steps[0],
        text: `Posisi awal kuadrat ${a}² (${a} × ${a}) dengan trik belasan: buka penuh 5 jari di kedua tangan dan simpan nilai dasar 100.`,
      },
      ...base.steps.slice(1),
    ]);
  }

  const hands = numberToHands(sq);
  return wrapNum(sq, [
    {
      left: FIST,
      right: FIST,
      text: `Posisi awal menghitung ${a}² (${a} × ${a}): kedua tangan terkepal (0).`,
      highlight: 'both',
      leftLabel: '0',
      rightLabel: '0',
    },
    {
      left: digitToFingers(a),
      right: digitToFingers(a),
      text: `Buka ${a} jari di tangan kiri dan ${a} jari di tangan kanan untuk menghitung ${a} × ${a}.`,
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
      left: FIST,
      right: FIST,
      text: `Posisi awal persamaan ${a}x + ${b} = ${c}: kedua tangan terkepal (0).`,
      highlight: 'both',
      leftLabel: '0',
      rightLabel: '0',
    },
    {
      left: digitToFingers(a),
      right: digitToFingers(b),
      text: `Tampilkan koefisien ${a} di tangan kiri dan konstanta ${b} di tangan kanan dari persamaan ${a}x + ${b} = ${c}.`,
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
      left: FIST,
      right: FIST,
      text: isSuplemen
        ? `Posisi awal sudut berpelurus (total 180°): kedua tangan terkepal (0).`
        : `Posisi awal sudut berpenyiku (total 90°): kedua tangan terkepal (0).`,
      highlight: 'both',
      leftLabel: '0',
      rightLabel: '0',
    },
    {
      left: isSuplemen ? OPEN_FIVE : digitToFingers(9),
      right: isSuplemen ? OPEN_FIVE : FIST,
      text: isSuplemen
        ? `Sudut berpelurus berjumlah 180° (kedua tangan terbuka penuh). Jika satu sudut ${alpha}°, kita hitung 180° − ${alpha}°.`
        : `Sudut berpenyiku berjumlah 90° (tangan kiri menunjukkan 90). Jika satu sudut ${alpha}°, kita hitung 90° − ${alpha}°.`,
      highlight: 'both',
      leftLabel: `${total}°`,
      rightLabel: `Target −${alpha}°`,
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
    30: '½',
    45: '½√2',
    60: '½√3',
    90: '1',
  };
  const cosMap: Record<number, string> = {
    0: '1',
    30: '½√3',
    45: '½√2',
    60: '½',
    90: '0',
  };
  const tanMap: Record<number, string> = {
    0: '0',
    30: '⅓√3',
    45: '1',
    60: '√3',
    90: 'Tak terdefinisi',
  };

  const answer = fn === 'sin' ? sinMap[deg] : fn === 'cos' ? cosMap[deg] : tanMap[deg];
  const rawPool =
    fn === 'tan'
      ? ['0', '⅓√3', '1', '√3', 'Tak terdefinisi']
      : ['0', '½', '½√2', '½√3', '1'];
  const distractors = rawPool.filter((v) => v !== answer).slice(0, 3);
  const choices = rawPool.filter((v) => v === answer || distractors.includes(v));

  const countUsed = fn === 'cos' ? info.above : info.below;
  const bentFingerName = FINGER_UNIT_NAMES[info.idx];
  const bentFingerPhrase = bentFingerName.startsWith('jari ')
    ? bentFingerName
    : `jari ${bentFingerName}`;

  return {
    result: deg,
    answerDisplay: answer,
    answerType: 'choice',
    choices,
    steps: [
      {
        left: FIST,
        right: FIST,
        text: `Posisi awal Trik 5 Jari Trigonometri (${fn} ${deg}°): kepalkan kedua tangan di posisi 0 sebelum membuka peta sudut tangan kiri.`,
        highlight: 'both',
        leftLabel: '0',
        rightLabel: '0',
      },
      {
        left: OPEN_FIVE,
        right: FIST,
        text: `Buka semua 5 jari tangan kiri sebagai peta sudut istimewa: kelingking = 0°, jari manis = 30°, jari tengah = 45°, telunjuk = 60°, hingga ibu jari = 90°. Mengapa urutannya dari kelingking 0° ke ibu jari 90°? Karena lima jari kiri membentuk kipas seperempat lingkaran dari jari paling kecil (0°) sampai ibu jari yang tegak lurus (90°)!`,
        highlight: 'left',
        leftLabel: '0°–90°',
        rightLabel: '0',
      },
      {
        left: leftPose,
        right: FIST,
        text: `Tekuk ${bentFingerPhrase} di tangan kiri (mewakili sudut ${deg}°). Mengapa ${bentFingerPhrase} ditekuk? Untuk memisahkan secara nyata jumlah jari di bawahnya (arah kelingking untuk Sinus) dan jari di atasnya (arah ibu jari untuk Kosinus).`,
        highlight: 'left',
        leftLabel: `${deg}°`,
        rightLabel: '0',
      },
      {
        left: leftPose,
        right: digitToFingers(fn === 'tan' ? info.below : countUsed),
        text:
          fn === 'sin'
            ? `Hitung jari berdiri di bawah (arah kelingking): ada ${info.below} jari → masukkan rumus ½√${info.below} = ${answer}. Jadi sin ${deg}° = ${answer}!`
            : fn === 'cos'
              ? `Hitung jari berdiri di atas (arah ibu jari): ada ${info.above} jari → masukkan rumus ½√${info.above} = ${answer}. Jadi cos ${deg}° = ${answer}!`
              : deg === 90
                ? `Bandingkan jari bawah (${info.below}) dan jari atas (${info.above}): √${info.below} ÷ √0 tidak dapat dilakukan → tan 90° = Tak terdefinisi.`
                : `Bandingkan jari bawah (${info.below}) dan jari atas (${info.above}): √${info.below} ÷ √${info.above} → tan ${deg}° = ${answer}!`,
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
  const expSup = toSuperscript(n);

  if (variant === 'log2') {
    const steps: PoseStep[] = [
      {
        left: FIST,
        right: FIST,
        text: `Posisi awal ²log(${val}): kedua tangan terkepal (0). Kita akan menghitung berapa jari yang dibuka untuk melipatgandakan 2 hingga ${val}.`,
        highlight: 'both',
        leftLabel: '0',
        rightLabel: '0',
      },
      {
        left: valHands.left,
        right: valHands.right,
        text: `Target nilai adalah ${val}, ditunjukkan oleh ${Math.floor(val / 10) ? `${Math.floor(val / 10) * 10} di kiri dan ` : ''}${val % 10} di kanan. Mulai kalikan 2 sambil mengangkat 1 jari per langkah.`,
        highlight: 'both',
        leftLabel: `²log(${val})`,
        rightLabel: '?',
      },
    ];
    for (let k = 1; k <= n; k++) {
      const cur = Math.pow(2, k);
      steps.push({
        left: FIST,
        right: digitToFingers(k),
        text:
          k === n
            ? `Jari ke-${k}: ${cur} (tepat mencapai ${val}!). Jadi ²log(${val}) = ${n}.`
            : `Jari ke-${k}: 2${toSuperscript(k)} = ${cur} (kalikan 2 lagi).`,
        highlight: 'right',
        leftLabel: `2${toSuperscript(k)}=${cur}`,
        rightLabel: k,
      });
    }
    return wrapNum(n, steps);
  }

  const steps: PoseStep[] = [
    {
      left: FIST,
      right: FIST,
      text: `Posisi awal eksponen 2${expSup}: kedua tangan terkepal (0). Setiap 1 jari yang dibuka mewakili perkalian × 2.`,
      highlight: 'both',
      leftLabel: '0',
      rightLabel: '0',
    },
  ];
  for (let k = 1; k <= n; k++) {
    const cur = Math.pow(2, k);
    steps.push({
      left: FIST,
      right: digitToFingers(k),
      text: `Buka jari ke-${k}: 2${toSuperscript(k)} = ${cur}.`,
      highlight: 'right',
      leftLabel: 'Basis 2',
      rightLabel: `2${toSuperscript(k)}=${cur}`,
    });
  }
  steps.push({
    left: valHands.left,
    right: valHands.right,
    text: `Hasil akhir 2${expSup} = ${val}, ditunjukkan sebagai ${Math.floor(val / 10) ? `${Math.floor(val / 10) * 10} di kiri + ` : ''}${val % 10} di kanan.`,
    highlight: 'both',
  });
  return wrapNum(val, steps);
}

export function solveCalculusDerivative(a: number, n: number): Solution {
  const newCoeff = a * n;
  const newPow = n - 1;
  const origTerm = formatTerm(a, n, false);
  const answer = formatTerm(newCoeff, newPow, false);
  const powLbl = (p: number) =>
    p === 0 ? 'Konstanta' : p === 1 ? 'x' : `x${toSuperscript(p)}`;
  const choices = Array.from(
    new Set([
      answer,
      formatTerm(a + n, newPow, false),
      formatTerm(newCoeff, n, false),
      formatTerm(a, newPow, false),
      formatTerm(newCoeff + 1, newPow, false),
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
        text: `Posisi awal: kedua tangan terkepal (0). Pada metode jari turunan f(x) = ${origTerm}, tangan kiri memegang pangkat (n) dan tangan kanan memegang koefisien (a).`,
        highlight: 'both',
        leftLabel: '0',
        rightLabel: '0',
      },
      {
        left: digitToFingers(n),
        right: digitToFingers(a),
        text: `Bentuk soal f(x) = ${origTerm}: buka ${n} jari tangan kiri (pangkat awal ${n}) dan ${a} jari tangan kanan (koefisien awal ${a}).`,
        highlight: 'both',
        leftLabel: powLbl(n),
        rightLabel: `Koef ${a}`,
      },
      {
        left: digitToFingers(newPow),
        right: digitToFingers(a),
        text: `Aturan turunan (1) — turunkan pangkat: lipat 1 jari di tangan kiri sehingga pangkat berkurang satu tingkat (${n} − 1 = ${newPow} → ${powLbl(newPow)}).`,
        highlight: 'left',
        leftLabel: powLbl(newPow),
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
        leftLabel: newCoeff >= 10 ? Math.floor(newCoeff / 10) * 10 : powLbl(newPow),
        rightLabel: newCoeff >= 10 ? `${newCoeff % 10} (=${answer})` : `${a}×${n}=${newCoeff}`,
      },
    ],
  };
}

export function solveCalculusIntegral(m: number, n: number): Solution {
  // Integrand coefficient k = m * (n + 1), so integral is m · x^(n+1) + C
  const newPow = n + 1;
  const k = m * newPow;
  const integrandTerm = formatTerm(k, n, false);
  const answer = `${formatTerm(m, newPow, true)} + C`;
  const powLbl = (p: number) => (p === 1 ? 'x' : `x${toSuperscript(p)}`);
  const choices = Array.from(
    new Set([
      answer,
      `${formatTerm(k, newPow, true)} + C`,
      `${formatTerm(m, n, true)} + C`,
      `${formatTerm(m + 1, newPow, true)} + C`,
      `${formatTerm(Math.max(1, k - 1), newPow, true)} + C`,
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
        text: `Posisi awal ∫ ${integrandTerm} dx: kedua tangan terkepal pada angka 0. Tangan kiri untuk pangkat, tangan kanan untuk koefisien hasil.`,
        highlight: 'both',
        leftLabel: '0',
        rightLabel: '0',
      },
      {
        left: digitToFingers(n),
        right: FIST,
        text: `Buka ${n} jari di tangan kiri untuk pangkat awal ${powLbl(n)} (dengan koefisien soal ${k}).`,
        highlight: 'left',
        leftLabel: powLbl(n),
        rightLabel: `Koef ${k}`,
      },
      {
        left: digitToFingers(newPow),
        right: FIST,
        text: `Aturan integral (1) — naikkan pangkat satu tingkat: buka 1 jari lagi di tangan kiri (${n} + 1 = ${newPow} → ${powLbl(newPow)}).`,
        highlight: 'left',
        leftLabel: powLbl(newPow),
        rightLabel: `Koef ${k}`,
      },
      {
        left: digitToFingers(newPow),
        right: digitToFingers(m),
        text: `Aturan integral (2) — bagi koefisien dengan pangkat baru (${k} ÷ ${newPow} = ${m}) di tangan kanan, lalu tambah + C → ${answer}.`,
        highlight: 'both',
        leftLabel: powLbl(newPow),
        rightLabel: answer,
      },
    ],
  };
}

// ---------------------------------------------------------------------------
// Dynamic AI-Updated Curriculum Templates (managed by CurriculumUpdaterAgent)
// ---------------------------------------------------------------------------

export function binaryToHands(value: number): {
  left: FingerArray;
  right: FingerArray;
  bits: number[];
} {
  const clamped = Math.max(0, Math.min(1023, Math.floor(Math.abs(value))));
  const right: FingerArray = [false, false, false, false, false];
  const left: FingerArray = [false, false, false, false, false];
  const bits: number[] = [];
  for (let i = 0; i < 10; i++) {
    const bitOn = Boolean((clamped >> i) & 1);
    if (bitOn) bits.push(1 << i);
    if (i < 5) right[i] = bitOn;
    else left[i - 5] = bitOn;
  }
  return { left, right, bits };
}

export function solveDynamicTemplate(
  templateKind: DynamicTemplateKind,
  a: number,
  b: number,
  variant?: string,
): Solution {
  switch (templateKind) {
    case 'mixed_expression': {
      // Operasi bertingkat KABATAKU: (-a) + b × (num/5), cth -74 + 23 × 4/5 = -55.6
      const negA = -Math.abs(a || 74);
      const mulB = Math.abs(b || 23);
      const fracNum = Math.max(1, Math.min(4, parseInt(variant || '4', 10) || 4));
      const stepMul = Number(((mulB * fracNum) / 5).toFixed(2));
      const finalVal = Number((negA + stepMul).toFixed(2));
      const finalDisp = Number.isInteger(finalVal)
        ? String(finalVal)
        : String(finalVal).replace('.', ',');
      const mulHands = numberToHands(Math.min(99, Math.round(stepMul)));
      const absFinalRounded = Math.min(99, Math.abs(Math.round(finalVal)));
      const resHands =
        finalVal < 0
          ? { left: digitToFingers(Math.min(9, Math.floor(absFinalRounded / 10))), right: digitToFingers(absFinalRounded % 10) }
          : numberToHands(absFinalRounded);
      return {
        result: finalVal,
        answerDisplay: finalDisp,
        answerType: 'number',
        steps: [
          {
            left: FIST,
            right: FIST,
            text: `Posisi awal hitung bertingkat ${negA} + ${mulB} × ${fracNum}/5: kepal kedua tangan (0). Ingat aturan KABATAKU: kerjakan × dan ÷ sebelum + dan −!`,
            highlight: 'both',
            leftLabel: '0',
            rightLabel: '0',
          },
          {
            left: mulHands.left,
            right: mulHands.right,
            text: `Langkah 1 (Prioritas Kali & Pecahan): hitung ${mulB} × ${fracNum}/5 = ${mulB * fracNum}/5 = ${String(stepMul).replace('.', ',')}.`,
            highlight: 'right',
            leftLabel: `${mulB}×${fracNum}/5`,
            rightLabel: String(stepMul).replace('.', ','),
          },
          {
            left: resHands.left,
            right: resHands.right,
            text: `Langkah 2 (Penjumlahan Bertanda): gabungkan ${negA} + ${String(stepMul).replace('.', ',')} = ${finalDisp} (utang ${Math.abs(negA)} dibayar ${String(stepMul).replace('.', ',')}, tersisa ${finalDisp}).`,
            highlight: 'both',
            leftLabel: finalVal < 0 ? `−${Math.abs(Math.trunc(finalVal))}` : String(Math.trunc(finalVal)),
            rightLabel: finalVal % 1 === 0 ? '0' : `${finalDisp}`,
          },
        ],
      };
    }
    case 'jarimatika_advanced': {
      // Perkalian Jarimatika Lanjut: 21–25 (basis 400) atau 26–30 (basis 600) atau 91–95 (basis 8100)
      const x = Math.max(21, Math.min(99, a || 23));
      const y = Math.max(21, Math.min(99, b || 24));
      const product = x * y;
      const units = product % 10;
      const tens = Math.floor((product % 100) / 10);
      const finalHands = numberToHands(Math.min(99, product % 100));

      if (x >= 21 && x <= 25 && y >= 21 && y <= 25) {
        const t1 = x - 20;
        const t2 = y - 20;
        return wrapNum(product, [
          {
            left: FIST,
            right: FIST,
            text: `Perkalian Jarimatika Kelas 21–25 untuk ${x} × ${y}: simpan basis 400 di ingatan.`,
            highlight: 'both',
            leftLabel: 'Basis 400',
            rightLabel: '0',
          },
          {
            left: digitToFingers(t1),
            right: digitToFingers(t2),
            text: `Buka selisih dari 20: ${t1} jari kiri (${x}−20) dan ${t2} jari kanan (${y}−20). Puluhan tambahan = 20 × (${t1}+${t2}) = ${20 * (t1 + t2)}.`,
            highlight: 'both',
            leftLabel: `T₁=${t1}`,
            rightLabel: `T₂=${t2}`,
          },
          {
            left: finalHands.left,
            right: finalHands.right,
            text: `Gabungkan: 400 + ${20 * (t1 + t2)} + (${t1}×${t2}) = ${product}!`,
            highlight: 'both',
            leftLabel: `${Math.floor(product / 100)}00+`,
            rightLabel: `${tens}${units}`,
          },
        ]);
      }

      // Same half-decade upper class [10m-4 .. 10m], e.g. 26–30, 36–40, 46–50, ..., 96–100
      const classLowX = Math.floor((x - 1) / 5) * 5 + 1;
      const classLowY = Math.floor((y - 1) / 5) * 5 + 1;
      if (classLowX === classLowY) {
        const classHigh = classLowX + 4;
        const isUpperHalf = classLowX % 10 === 6; // 26..30, 36..40, ..., 96..100
        if (isUpperHalf) {
          const m = classHigh / 10; // e.g. 3 for 26..30, 10 for 96..100
          const basis = 100 * m * (m - 1); // 600, 1200, 2000, ..., 9000
          const t1 = x - (classLowX - 1); // folded 1..5
          const t2 = y - (classLowY - 1);
          const s1 = classHigh - x; // standing 4..0
          const s2 = classHigh - y;
          const mult = 10 * m; // 30, 40, ..., 100
          return wrapNum(product, [
            {
              left: OPEN_FIVE,
              right: OPEN_FIVE,
              text: `Jarimatika Kelas ${classLowX}–${classHigh} untuk ${x} × ${y}: buka 5 jari kedua tangan dan simpan basis ${basis}.`,
              highlight: 'both',
              leftLabel: `Basis ${basis}`,
              rightLabel: `Patokan ${classLowX - 1}`,
            },
            {
              left: foldFromPinky(t1),
              right: foldFromPinky(t2),
              text: `Lipat dari kelingking: T₁ = ${t1} (${x}−${classLowX - 1}) di kiri & T₂ = ${t2} (${y}−${classLowY - 1}) di kanan. Tersisa berdiri S₁ = ${s1} dan S₂ = ${s2}.`,
              highlight: 'both',
              leftLabel: `Lipat ${t1} / Berdiri ${s1}`,
              rightLabel: `Lipat ${t2} / Berdiri ${s2}`,
            },
            {
              left: finalHands.left,
              right: finalHands.right,
              text: `Hitung eksak: ${basis} + ${mult}×(${t1}+${t2}) + (${s1}×${s2}) = ${basis} + ${mult * (t1 + t2)} + ${s1 * s2} = ${product}!`,
              highlight: 'both',
              leftLabel: String(Math.floor(product / 100) * 100),
              rightLabel: String(product % 100).padStart(2, '0'),
            },
          ]);
        } else {
          // Lower half-decade [10k+1 .. 10k+5], e.g. 31..35, 41..45, ..., 91..95
          const k = (classLowX - 1) / 10; // 3 for 31..35, 9 for 91..95
          const basis = 100 * k * k; // 900, 1600, ..., 8100
          const t1 = x - (classLowX - 1); // 1..5
          const t2 = y - (classLowY - 1);
          const mult = 10 * k; // 30, 40, ..., 90
          return wrapNum(product, [
            {
              left: FIST,
              right: FIST,
              text: `Jarimatika Kelas ${classLowX}–${classHigh} untuk ${x} × ${y}: simpan basis ${basis} di ingatan.`,
              highlight: 'both',
              leftLabel: `Basis ${basis}`,
              rightLabel: `Patokan ${classLowX - 1}`,
            },
            {
              left: digitToFingers(t1),
              right: digitToFingers(t2),
              text: `Tampilkan selisih atas patokan ${classLowX - 1}: T₁ = ${t1} di kiri & T₂ = ${t2} di kanan. Tambahan = ${mult}×(${t1}+${t2}) = ${mult * (t1 + t2)}.`,
              highlight: 'both',
              leftLabel: `T₁=${t1}`,
              rightLabel: `T₂=${t2}`,
            },
            {
              left: finalHands.left,
              right: finalHands.right,
              text: `Gabungkan eksak: ${basis} + ${mult * (t1 + t2)} + (${t1}×${t2}) = ${product}!`,
              highlight: 'both',
              leftLabel: String(Math.floor(product / 100) * 100),
              rightLabel: String(product % 100).padStart(2, '0'),
            },
          ]);
        }
      }

      // General / Nikhilam near 100 (e.g. 98×97) or distributive split for cross-group pairs
      const d1 = Math.abs(100 - x);
      const d2 = Math.abs(100 - y);
      const useNikhilam = x >= 85 && y >= 85;
      const yTens = Math.floor(y / 10) * 10;
      const yUnits = y % 10;
      return wrapNum(product, [
        {
          left: FIST,
          right: FIST,
          text: useNikhilam
            ? `Nikhilam Basis 100 untuk ${x} × ${y}: simpan selisih tiap bilangan dari 100.`
            : `Perkalian Lintas Kelompok ${x} × ${y}: pecah ${y} menjadi (${yTens} + ${yUnits}) agar mudah dihitung bertahap.`,
          highlight: 'both',
          leftLabel: useNikhilam ? 'Basis 100' : String(x),
          rightLabel: useNikhilam ? 'Selisih' : `${yTens}+${yUnits}`,
        },
        {
          left: digitToFingers(Math.min(9, useNikhilam ? d1 : Math.floor(x / 10))),
          right: digitToFingers(Math.min(9, useNikhilam ? d2 : yUnits)),
          text: useNikhilam
            ? `Tampilkan selisih ${d1} di kiri (100−${x}) dan ${d2} di kanan (100−${y}). Bagian depan = ${x} − ${d2} = ${x - d2} (ratusan); belakang = ${d1} × ${d2} = ${d1 * d2}.`
            : `Hitung distributif: (${x} × ${yTens} = ${x * yTens}) + (${x} × ${yUnits} = ${x * yUnits}) = ${product}.`,
          highlight: 'both',
          leftLabel: useNikhilam ? `d₁=${d1}` : `${x}×${yTens}`,
          rightLabel: useNikhilam ? `d₂=${d2}` : `${x}×${yUnits}`,
        },
        {
          left: finalHands.left,
          right: finalHands.right,
          text: `Hasil akhir ${x} × ${y} = ${product}.`,
          highlight: 'both',
          leftLabel: String(Math.floor(product / 100) * 100),
          rightLabel: String(product % 100).padStart(2, '0'),
        },
      ]);
    }
    case 'binary_finger': {
      // Konversi angka desimal (0..1023) ke Jari Biner 10-bit
      const target = Math.max(0, Math.min(1023, Math.floor(Math.abs(a || 42))));
      const binStr = target.toString(2).padStart(10, '0');
      const { left, right, bits } = binaryToHands(target);
      const rightOnly = binaryToHands(target & 31);
      return wrapNum(target, [
        {
          left: FIST,
          right: FIST,
          text: `Jari Biner (0–1.023) untuk angka ${target}: mulai dengan kepal penuh (00000 00000). Bobot kanan = 1, 2, 4, 8, 16; bobot kiri = 32, 64, 128, 256, 512.`,
          highlight: 'both',
          leftLabel: '0 (512..32)',
          rightLabel: '0 (16..1)',
        },
        {
          left: FIST,
          right: rightOnly.right,
          text: `Aktifkan bit 0–4 pada tangan kanan untuk nilai ${target & 31} (${rightOnly.bits.length ? rightOnly.bits.join(' + ') : '0'}).`,
          highlight: 'right',
          leftLabel: 'Menunggu kiri',
          rightLabel: binStr.slice(5),
        },
        {
          left,
          right,
          text: `Aktifkan seluruh bit pada kedua tangan: ${bits.length ? bits.join(' + ') : '0'} = ${target} (biner: ${binStr.slice(0, 5)} ${binStr.slice(5)}).`,
          highlight: 'both',
          leftLabel: `${binStr.slice(0, 5)} (${target & 992})`,
          rightLabel: `${binStr.slice(5)} (${target & 31})`,
        },
      ]);
    }
    case 'divisibility_mental': {
      // Trik mental cepat: misal a × 25 = (a ÷ 4) × 100
      const base = Math.max(4, Math.min(96, a || 24));
      const factor = b === 125 ? 125 : 25;
      const divBy = factor === 125 ? 8 : 4;
      const mult10 = factor === 125 ? 1000 : 100;
      const ans = base * factor;
      const qDisplay = String(Number((base / divBy).toFixed(3))).replace('.', ',');
      const qHands = numberToHands(Math.min(99, Math.floor(base / divBy)));
      return wrapNum(ans, [
        {
          left: FIST,
          right: FIST,
          text: `Trik Cepat ${base} × ${factor}: jangan dikali susun panjang! Ubah ${factor} menjadi ${mult10} ÷ ${divBy}.`,
          highlight: 'both',
          leftLabel: String(base),
          rightLabel: `×${factor}`,
        },
        {
          left: qHands.left,
          right: qHands.right,
          text: `Langkah 1: bagi ${base} dengan ${divBy} menggunakan jari → hasilnya ${qDisplay}.`,
          highlight: 'both',
          leftLabel: `${base}÷${divBy}`,
          rightLabel: qDisplay,
        },
        {
          left: qHands.left,
          right: qHands.right,
          text: `Langkah 2: kalikan dengan ${mult10} → hasil akhir ${base} × ${factor} = ${ans}!`,
          highlight: 'both',
          leftLabel: String(ans),
          rightLabel: `×${mult10}`,
        },
      ]);
    }
    case 'limit_poly': {
      // lim x→a (b*x + 3) = b*a + 3
      const val = b * a + 3;
      const hands = numberToHands(val);
      return wrapNum(val, [
        {
          left: FIST,
          right: FIST,
          text: `Posisi awal lim x→${a} (${b}x + 3): kedua tangan terkepal (0).`,
          highlight: 'both',
          leftLabel: '0',
          rightLabel: '0',
        },
        {
          left: digitToFingers(Math.min(9, b)),
          right: digitToFingers(Math.min(9, a)),
          text: `Substitusi langsung x = ${a} pada tangan kanan dan koefisien ${b} pada tangan kiri.`,
          highlight: 'both',
          leftLabel: `×${b}`,
          rightLabel: `x = ${a}`,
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
      // a! where a in 3..4 (6, 24)
      const n = Math.max(3, Math.min(4, a));
      const res = n === 3 ? 6 : 24;
      const hands = numberToHands(res);
      return wrapNum(res, [
        {
          left: FIST,
          right: FIST,
          text: `Posisi awal menghitung faktorial ${n}!: kedua tangan terkepal (0).`,
          highlight: 'both',
          leftLabel: '0',
          rightLabel: '0',
        },
        {
          left: digitToFingers(0),
          right: digitToFingers(n),
          text: `Buka ${n} jari tangan kanan untuk menghitung perkalian mundur ${Array.from({ length: n }, (_, i) => n - i).join(' × ')}.`,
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
      // Barisan aritmatika: Uₙ = a + (n − 1) × b, dengan n = 4
      const n = 4;
      const res = a + (n - 1) * b;
      const hands = numberToHands(res);
      return wrapNum(res, [
        {
          left: FIST,
          right: FIST,
          text: `Posisi awal mencari suku ke-${n} barisan aritmatika: kedua tangan terkepal (0).`,
          highlight: 'both',
          leftLabel: '0',
          rightLabel: '0',
        },
        {
          left: digitToFingers(Math.min(9, a)),
          right: digitToFingers(Math.min(9, b)),
          text: `Buka suku awal a = ${a} di tangan kiri dan beda b = ${b} di tangan kanan.`,
          highlight: 'both',
          leftLabel: `a = ${a}`,
          rightLabel: `b = ${b}`,
        },
        {
          left: hands.left,
          right: hands.right,
          text: `Gunakan rumus U₄ = ${a} + (${n} − 1) × ${b} = ${a} + ${3 * b} = ${res}.`,
          highlight: 'both',
        },
      ]);
    }
    case 'radian_deg': {
      // Konversi π/a rad -> 180/a derajat (a in [2, 3, 4, 6])
      const deg = Math.round(180 / a);
      const hands = numberToHands(deg);
      return wrapNum(deg, [
        {
          left: FIST,
          right: FIST,
          text: `Posisi awal konversi π/${a} radian ke derajat: kedua tangan terkepal (0).`,
          highlight: 'both',
          leftLabel: '0',
          rightLabel: '0',
        },
        {
          left: digitToFingers(9),
          right: digitToFingers(a),
          text: `Ingat π rad = 180°. Bagi 180° dengan ${a} untuk mengubah π/${a} radian menjadi derajat.`,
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
          left: FIST,
          right: FIST,
          text: `Posisi awal hitung harga diskon ${a * 10}% dari ${b} ribu: kedua tangan terkepal (0).`,
          highlight: 'both',
          leftLabel: '0',
          rightLabel: '0',
        },
        {
          left: digitToFingers(Math.floor(b / 10)),
          right: digitToFingers(a),
          text: `Buka ${Math.floor(b / 10)} jari kiri (${b} ribu) dan ${a} jari kanan (${a * 10}%). Potongan = ${a * 10}% × ${b} = ${disc}.`,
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
    return solveDynamicTemplate(templateKind, a, b, variant);
  }
  switch (op) {
    case 'counting':
      return solveCounting(a, variant);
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
      case 'mixed_expression': {
        const num = parseInt(variant || '4', 10) || 4;
        return `−${Math.abs(a)} + ${Math.abs(b)} × ${num}/5${eq}`;
      }
      case 'jarimatika_advanced':
        return `${a} × ${b}${eq}`;
      case 'binary_finger':
        return `Biner Jari(${a})${eq}`;
      case 'divisibility_mental':
        return `${a} × ${b === 125 ? 125 : 25}${eq}`;
    }
  }
  switch (op) {
    case 'counting': {
      if (variant === 'tens') return 'Puluhan 10–100';
      if (variant === 'full100') return 'Berhitung 1–100';
      if (variant?.startsWith('decade:')) {
        const start = parseInt(variant.slice('decade:'.length), 10) || 11;
        return `Berhitung ${start}–${Math.min(100, start + 9)}`;
      }
      return `Hitung: ${a}`;
    }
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
      return variant === 'log2'
        ? `²log(${Math.pow(2, a)})${eq}`
        : `2${toSuperscript(a)}${eq}`;
    case 'calculus_derivative':
      return `f(x) = ${formatTerm(a, b, false)} → f'(x)${eq}`;
    case 'calculus_integral':
      return `∫ ${formatTerm(a * (b + 1), b, false)} dx${eq}`;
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

export function formatFingerPadLabel(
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
  if (op === 'division') {
    return folded > 0 ? `Angka ${5 + folded}` : '5';
  }
  if (op === 'trig_finger') {
    if (side === 'left') {
      const angles = [90, 60, 45, 30, 0];
      const bentIndices = fingers.map((u, idx) => (!u ? idx : -1)).filter((i) => i >= 0);
      if (bentIndices.length === 0) return '0°–90°';
      if (bentIndices.length === 1) return `Sudut ${angles[bentIndices[0]]}°`;
      return 'Tekuk 1 jari sudut';
    }
    return up > 0 ? `${up} jari (½√${Math.min(4, up)})` : '0 jari';
  }
  if (op === 'integers') {
    const val = fingersToDigit(fingers);
    return side === 'left' ? (val > 0 ? `−${val}` : '0') : val > 0 ? `+${val}` : '0';
  }
  if (op === 'calculus_derivative' || op === 'calculus_integral') {
    const val = fingersToDigit(fingers) || up;
    return side === 'left' ? `Pangkat ${val}` : `Koef ${val}`;
  }
  if (op === 'binary_finger') {
    const weights = side === 'left' ? [32, 64, 128, 256, 512] : [1, 2, 4, 8, 16];
    const sum = fingers.reduce((acc, on, i) => (on ? acc + weights[i] : acc), 0);
    return `Bit ${sum}`;
  }
  const canonical = fingersToDigit(fingers);
  if (side === 'left') {
    return canonical > 0 ? String(canonical * 10) : up > 0 ? `${up} jari` : '';
  }
  return canonical > 0 ? String(canonical) : up > 0 ? `${up} jari` : '';
}
