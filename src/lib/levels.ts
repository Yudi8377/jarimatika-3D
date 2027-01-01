import type { DynamicTemplateKind, Operation, Problem } from './jarimatika';

export interface OperationDef {
  id: Operation;
  label: string;
  symbol: string;
  fase: string;
  category: 'Bilangan' | 'Aljabar' | 'Geometri & Sudut' | 'Trigonometri' | 'Kalkulus' | 'AI Update';
  hint: string;
  range: { a: [number, number]; b: [number, number] };
  filter?: (a: number, b: number) => boolean;
  templateKind?: DynamicTemplateKind;
  addedByAgent?: boolean;
}

export interface LevelDef {
  id: string;
  name: string;
  grade: string;
  fase: string;
  emoji: string;
  description: string;
  accent: string;
  operations: OperationDef[];
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export const LEVELS: LevelDef[] = [
  {
    id: 'paud',
    name: 'PAUD / TK',
    grade: 'Usia 3–6 tahun',
    fase: 'Fase Fondasi',
    emoji: '🖐️',
    description:
      'Kenali angka 1–100 serta penjumlahan dan pengurangan dasar menggunakan jari untuk melatih motorik halus.',
    accent: 'rose',
    operations: [
      {
        id: 'counting',
        label: 'Menghitung',
        symbol: '🔢',
        fase: 'Fondasi',
        category: 'Bilangan',
        hint: 'Tunjukkan banyaknya jari untuk satuan 1–9, puluhan 10–90, hingga 100.',
        range: { a: [1, 99], b: [0, 0] },
      },
      {
        id: 'addition',
        label: 'Penjumlahan',
        symbol: '+',
        fase: 'Fondasi',
        category: 'Bilangan',
        hint: 'Jumlahkan dua bilangan kecil, hasil maksimal 10.',
        range: { a: [1, 5], b: [1, 5] },
        filter: (a, b) => a + b <= 10,
      },
      {
        id: 'subtraction',
        label: 'Pengurangan',
        symbol: '−',
        fase: 'Fondasi',
        category: 'Bilangan',
        hint: 'Kurangi bilangan kecil 1–10 dengan jari.',
        range: { a: [2, 9], b: [1, 5] },
        filter: (a, b) => a - b >= 0,
      },
    ],
  },
  {
    id: 'sd',
    name: 'SD',
    grade: 'Kelas 1–6',
    fase: 'Fase A–C',
    emoji: '✏️',
    description:
      'Kurikulum Merdeka Fase A–C: bilangan cacah, perkalian 6–10, pembagian, KPK & FPB, pecahan/persen, dan pengenalan sudut.',
    accent: 'amber',
    operations: [
      {
        id: 'addition',
        label: 'Penjumlahan',
        symbol: '+',
        fase: 'Fase A–B',
        category: 'Bilangan',
        hint: 'Penjumlahan bilangan cacah dua angka (dengan penyimpanan puluhan).',
        range: { a: [10, 60], b: [5, 39] },
        filter: (a, b) => a + b <= 99,
      },
      {
        id: 'subtraction',
        label: 'Pengurangan',
        symbol: '−',
        fase: 'Fase A–B',
        category: 'Bilangan',
        hint: 'Pengurangan dua angka (dengan teknik meminjam).',
        range: { a: [15, 70], b: [5, 39] },
        filter: (a, b) => a - b >= 0,
      },
      {
        id: 'multiplication',
        label: 'Perkalian 6–10',
        symbol: '×',
        fase: 'Fase B',
        category: 'Bilangan',
        hint: 'Trik jari untuk perkalian 6–10.',
        range: { a: [6, 10], b: [6, 10] },
      },
      {
        id: 'division',
        label: 'Pembagian',
        symbol: '÷',
        fase: 'Fase B',
        category: 'Bilangan',
        hint: 'Kebalikan trik jari perkalian 6–10.',
        range: { a: [6, 10], b: [6, 10] },
      },
      {
        id: 'kpk_fpb',
        label: 'KPK & FPB',
        symbol: '🔗',
        fase: 'Fase B–C',
        category: 'Bilangan',
        hint: 'Tentukan Kelipatan Persekutuan Terkecil (KPK) dan Faktor Persekutuan Terbesar (FPB).',
        range: { a: [3, 9], b: [4, 12] },
        filter: (a, b) => a !== b,
      },
      {
        id: 'fraction_percent',
        label: 'Pecahan & Persen',
        symbol: '%',
        fase: 'Fase B–C',
        category: 'Bilangan',
        hint: 'Hitung persentase puluhan (10%–90%) dengan prinsip 10 jari = 100%.',
        range: { a: [1, 9], b: [1, 9] },
      },
      {
        id: 'angle_classify',
        label: 'Jenis Sudut',
        symbol: '📐',
        fase: 'Fase C',
        category: 'Geometri & Sudut',
        hint: 'Kenali sudut lancip, siku-siku (90°), tumpul, dan lurus dengan formasi jari.',
        range: { a: [15, 180], b: [0, 0] },
      },
    ],
  },
  {
    id: 'smp',
    name: 'SMP',
    grade: 'Kelas 7–9',
    fase: 'Fase D',
    emoji: '📐',
    description:
      'Kurikulum Merdeka Fase D: bilangan bulat negatif, perkalian 11–15, pangkat & akar kuadrat, aljabar linear, dan relasi sudut.',
    accent: 'emerald',
    operations: [
      {
        id: 'multiplication',
        label: 'Perkalian 6–10',
        symbol: '×',
        fase: 'Fase D',
        category: 'Bilangan',
        hint: 'Trik jari cepat untuk perkalian 6–10.',
        range: { a: [6, 10], b: [6, 10] },
      },
      {
        id: 'multiplication_11_15',
        label: 'Perkalian 11–15',
        symbol: '×',
        fase: 'Fase D',
        category: 'Bilangan',
        hint: 'Formasi jari belasan 11–15 dengan angka dasar 100.',
        range: { a: [11, 15], b: [11, 15] },
      },
      {
        id: 'division',
        label: 'Pembagian',
        symbol: '÷',
        fase: 'Fase D',
        category: 'Bilangan',
        hint: 'Pembagian cepat kebalikan perkalian 6–10.',
        range: { a: [6, 10], b: [6, 10] },
      },
      {
        id: 'integers',
        label: 'Bilangan Bulat (±)',
        symbol: '±',
        fase: 'Fase D',
        category: 'Bilangan',
        hint: 'Tangan kanan = positif (+), tangan kiri = negatif (−).',
        range: { a: [-9, 9], b: [1, 9] },
      },
      {
        id: 'power_root',
        label: 'Pangkat & Akar (²/√)',
        symbol: 'x²',
        fase: 'Fase D',
        category: 'Bilangan',
        hint: 'Hitung kuadrat (6²–15²) dan akar kuadrat dengan jari kembar.',
        range: { a: [4, 15], b: [0, 0] },
      },
      {
        id: 'linear_algebra',
        label: 'Aljabar (ax+b=c)',
        symbol: 'x',
        fase: 'Fase D',
        category: 'Aljabar',
        hint: 'Cari nilai x pada persamaan linear sederhana.',
        range: { a: [2, 5], b: [1, 9] },
      },
      {
        id: 'angle_geometry',
        label: 'Sudut Penyiku/Pelurus',
        symbol: '∠',
        fase: 'Fase D',
        category: 'Geometri & Sudut',
        hint: 'Hitung sudut berpenyiku (90°) dan berpelurus (180°).',
        range: { a: [15, 165], b: [0, 0] },
      },
    ],
  },
  {
    id: 'sma',
    name: 'SMA',
    grade: 'Kelas 10–12',
    fase: 'Fase E–F',
    emoji: '🎓',
    description:
      'Kurikulum Merdeka Fase E–F: perkalian 16–20, trik 5 jari trigonometri sudut istimewa, eksponen/logaritma, serta kalkulus turunan & integral.',
    accent: 'violet',
    operations: [
      {
        id: 'multiplication_11_15',
        label: 'Perkalian 11–15',
        symbol: '×',
        fase: 'Fase E',
        category: 'Bilangan',
        hint: 'Formasi jari belasan 11–15 (basis 100).',
        range: { a: [11, 15], b: [11, 15] },
      },
      {
        id: 'multiplication_16_20',
        label: 'Perkalian 16–20',
        symbol: '×',
        fase: 'Fase E',
        category: 'Bilangan',
        hint: 'Formasi jari 16–20 (basis 200, tiap jari terlipat = 20).',
        range: { a: [16, 20], b: [16, 20] },
      },
      {
        id: 'trig_finger',
        label: 'Sudut Trigonometri',
        symbol: 'sin/cos',
        fase: 'Fase E',
        category: 'Trigonometri',
        hint: 'Trik 5 jari sudut istimewa 0°, 30°, 45°, 60°, 90° untuk sin, cos, dan tan.',
        range: { a: [0, 90], b: [0, 0] },
      },
      {
        id: 'exponent_log',
        label: 'Eksponen & Log (2ⁿ)',
        symbol: '2ⁿ',
        fase: 'Fase E',
        category: 'Aljabar',
        hint: 'Hitung perpangkatan basis 2 dan ²log dengan hitungan jari.',
        range: { a: [1, 6], b: [0, 0] },
      },
      {
        id: 'calculus_derivative',
        label: 'Kalkulus: Turunan',
        symbol: "f'(x)",
        fase: 'Fase F',
        category: 'Kalkulus',
        hint: 'Turunan polinomial (a·xⁿ): tangan kiri pangkat, tangan kanan koefisien.',
        range: { a: [1, 5], b: [2, 5] },
      },
      {
        id: 'calculus_integral',
        label: 'Kalkulus: Integral',
        symbol: '∫ dx',
        fase: 'Fase F',
        category: 'Kalkulus',
        hint: 'Integral tak tentu ∫ kxⁿ dx dengan menaikkan pangkat di tangan kiri.',
        range: { a: [1, 5], b: [1, 4] },
      },
    ],
  },
  {
    id: 'umum',
    name: 'Umum',
    grade: 'Remaja & Dewasa',
    fase: 'Lintas Fase & Terapan',
    emoji: '⚡',
    description:
      'Semua teknik berhitung praktis: aritmatika cepat, persen, bilangan bulat, trigonometri 5 jari, hingga dasar kalkulus.',
    accent: 'cyan',
    operations: [
      {
        id: 'addition',
        label: 'Penjumlahan',
        symbol: '+',
        fase: 'Umum',
        category: 'Bilangan',
        hint: 'Penjumlahan cepat bilangan dua angka.',
        range: { a: [20, 89], b: [10, 59] },
        filter: (a, b) => a + b <= 99,
      },
      {
        id: 'subtraction',
        label: 'Pengurangan',
        symbol: '−',
        fase: 'Umum',
        category: 'Bilangan',
        hint: 'Pengurangan cepat bilangan dua angka.',
        range: { a: [30, 99], b: [10, 59] },
        filter: (a, b) => a - b >= 0,
      },
      {
        id: 'multiplication',
        label: 'Perkalian 6–10',
        symbol: '×',
        fase: 'Umum',
        category: 'Bilangan',
        hint: 'Trik jari untuk perkalian 6–10.',
        range: { a: [6, 10], b: [6, 10] },
      },
      {
        id: 'multiplication_11_15',
        label: 'Perkalian 11–15',
        symbol: '×',
        fase: 'Umum',
        category: 'Bilangan',
        hint: 'Trik jari belasan 11–15 (basis 100).',
        range: { a: [11, 15], b: [11, 15] },
      },
      {
        id: 'multiplication_16_20',
        label: 'Perkalian 16–20',
        symbol: '×',
        fase: 'Umum',
        category: 'Bilangan',
        hint: 'Trik jari 16–20 (basis 200).',
        range: { a: [16, 20], b: [16, 20] },
      },
      {
        id: 'division',
        label: 'Pembagian',
        symbol: '÷',
        fase: 'Umum',
        category: 'Bilangan',
        hint: 'Pembagian cepat kebalikan perkalian 6–10.',
        range: { a: [6, 10], b: [6, 10] },
      },
      {
        id: 'fraction_percent',
        label: 'Pecahan & Persen',
        symbol: '%',
        fase: 'Terapan',
        category: 'Bilangan',
        hint: 'Hitung cepat persentase sehari-hari dengan 10 jari.',
        range: { a: [1, 9], b: [1, 9] },
      },
      {
        id: 'integers',
        label: 'Bilangan Bulat (±)',
        symbol: '±',
        fase: 'Terapan',
        category: 'Bilangan',
        hint: 'Operasi bilangan positif dan negatif.',
        range: { a: [-9, 9], b: [1, 9] },
      },
      {
        id: 'power_root',
        label: 'Pangkat & Akar',
        symbol: 'x²',
        fase: 'Terapan',
        category: 'Bilangan',
        hint: 'Kuadrat dan akar kuadrat cepat.',
        range: { a: [4, 15], b: [0, 0] },
      },
      {
        id: 'trig_finger',
        label: 'Trigonometri 5 Jari',
        symbol: 'sin/cos',
        fase: 'Lanjut',
        category: 'Trigonometri',
        hint: 'Nilai sin, cos, tan sudut istimewa 0°–90°.',
        range: { a: [0, 90], b: [0, 0] },
      },
      {
        id: 'calculus_derivative',
        label: 'Kalkulus: Turunan',
        symbol: "f'(x)",
        fase: 'Lanjut',
        category: 'Kalkulus',
        hint: 'Aturan pangkat turunan polinomial.',
        range: { a: [1, 5], b: [2, 5] },
      },
    ],
  },
];

export function getLevel(id: string): LevelDef | undefined {
  return LEVELS.find((l) => l.id === id);
}

export function getOperation(
  levelId: string,
  opId: Operation,
  extraOps: OperationDef[] = [],
): OperationDef | undefined {
  const builtin = getLevel(levelId)?.operations.find((o) => o.id === opId);
  if (builtin) return builtin;
  return extraOps.find((o) => o.id === opId);
}

export function generateProblem(
  levelId: string,
  op: Operation,
  extraOps: OperationDef[] = [],
): Problem {
  const def = getOperation(levelId, op, extraOps);

  if (def?.templateKind) {
    switch (def.templateKind) {
      case 'limit_poly':
        return { a: randInt(1, 5), b: randInt(2, 6) };
      case 'factorial_perm':
        return { a: pick([3, 4]), b: 0 };
      case 'arith_seq':
        return { a: randInt(2, 9), b: randInt(2, 8) };
      case 'radian_deg':
        return { a: pick([2, 3, 4, 6]), b: 0 };
      case 'percent_discount':
        return { a: randInt(1, 5), b: pick([20, 30, 40, 50, 60, 80, 90]) };
      case 'mixed_expression':
        return { a: pick([24, 38, 45, 62, 74]), b: pick([15, 20, 23, 25]), variant: String(pick([2, 3, 4])) };
      case 'jarimatika_advanced': {
        const useNikhilam = Math.random() < 0.45;
        return useNikhilam
          ? { a: randInt(91, 99), b: randInt(91, 99) }
          : { a: randInt(21, 25), b: randInt(21, 25) };
      }
      case 'binary_finger':
        return { a: pick([13, 25, 42, 57, 85, 117, 179, 255, 341]), b: 0 };
      case 'divisibility_mental': {
        const use125 = Math.random() < 0.4;
        return use125
          ? { a: pick([8, 16, 24, 32, 48, 64, 88]), b: 125 }
          : { a: pick([12, 16, 24, 28, 36, 48, 64]), b: 25 };
      }
    }
  }

  switch (op) {
    case 'counting': {
      const r = Math.random();
      const a = r < 0.45 ? randInt(1, 10) : r < 0.8 ? randInt(11, 50) : randInt(51, 99);
      return { a, b: 0 };
    }
    case 'division': {
      const q = randInt(6, 10);
      const divisor = randInt(6, 10);
      return { a: q * divisor, b: divisor };
    }
    case 'kpk_fpb': {
      const pairs: [number, number][] = [
        [4, 6],
        [6, 8],
        [3, 5],
        [6, 9],
        [4, 10],
        [8, 12],
        [6, 12],
        [9, 12],
      ];
      const [a, b] = pick(pairs);
      return { a, b, variant: Math.random() < 0.5 ? 'kpk' : 'fpb' };
    }
    case 'fraction_percent': {
      const a = randInt(1, 9);
      const b = randInt(1, 9) * 10;
      return { a, b };
    }
    case 'angle_classify': {
      const deg = pick([30, 45, 60, 75, 90, 110, 120, 135, 150, 180]);
      return { a: deg, b: 0 };
    }
    case 'integers': {
      for (let attempt = 0; attempt < 40; attempt++) {
        const a = pick([-8, -7, -6, -5, -4, -3, 2, 4, 5, 7, 8]);
        const b = randInt(1, 9) * (Math.random() < 0.4 ? -1 : 1);
        const variant = Math.random() < 0.5 ? 'add' : 'sub';
        const res = variant === 'sub' ? a - b : a + b;
        if (b !== 0 && res >= -9 && res <= 9) {
          return { a, b, variant };
        }
      }
      return { a: -4, b: 7, variant: 'add' };
    }
    case 'power_root': {
      const isRoot = Math.random() < 0.45;
      const a = isRoot ? randInt(4, 12) : randInt(6, 15);
      return { a, b: 0, variant: isRoot ? 'root' : 'square' };
    }
    case 'linear_algebra': {
      const a = randInt(2, 5);
      const b = randInt(1, 9);
      const x = randInt(1, 9);
      return { a, b, variant: String(x) };
    }
    case 'angle_geometry': {
      const isSuplemen = Math.random() < 0.5;
      const alpha = isSuplemen
        ? pick([85, 90, 105, 120, 135, 150])
        : pick([15, 25, 30, 35, 45, 55, 60, 70, 75]);
      return { a: alpha, b: 0, variant: isSuplemen ? 'suplemen' : 'komplemen' };
    }
    case 'trig_finger': {
      const deg = pick([0, 30, 45, 60, 90]);
      const fn = pick(['sin', 'cos', 'tan']);
      return { a: deg, b: 0, variant: fn };
    }
    case 'exponent_log': {
      const exp = randInt(1, 6);
      const variant = Math.random() < 0.45 ? 'log2' : 'pow2';
      return { a: exp, b: 0, variant };
    }
    case 'calculus_derivative': {
      return { a: randInt(1, 5), b: randInt(2, 5) };
    }
    case 'calculus_integral': {
      return { a: randInt(1, 5), b: randInt(1, 4) };
    }
    default: {
      if (!def) {
        if (op === 'counting') return { a: 5, b: 0 };
        if (op === 'addition') return { a: 24, b: 15 };
        if (op === 'subtraction') return { a: 35, b: 12 };
        if (op === 'multiplication_11_15') return { a: 12, b: 13 };
        if (op === 'multiplication_16_20') return { a: 16, b: 17 };
        return { a: 7, b: 8 };
      }
      const [aMin, aMax] = def.range.a;
      const [bMin, bMax] = def.range.b;
      for (let attempt = 0; attempt < 80; attempt++) {
        const a = randInt(aMin, aMax);
        const b = randInt(bMin, bMax);
        if (!def.filter || def.filter(a, b)) return { a, b };
      }
      if (op === 'subtraction') return { a: aMax, b: bMin };
      if (op === 'addition') return { a: aMin, b: bMin };
      return { a: aMin, b: bMin };
    }
  }
}
