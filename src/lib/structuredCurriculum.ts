import type { DynamicTemplateKind, Operation } from './jarimatika';
import { getOperationValidation, type OperationValidationMeta } from './levels';
import type { ProgressRow } from './auth';

export interface StructuredCurriculumTemplate {
  unitCode: string;
  educationLevel: 'paud' | 'sd' | 'smp' | 'sma' | 'umum';
  faseLabel: string;
  gradeLabel: string;
  orderIndex: number;
  title: string;
  objective: string;
  operationId: Operation;
  templateKind?: DynamicTemplateKind;
  problemVariant?: string;
  initialA: number;
  initialB: number;
  prerequisiteUnitCode?: string;
  targetAccuracy: number;
  minPracticeCount: number;
  requiresEntitlement?: string;
}

export interface SchoolCurriculumUnitOverride {
  id?: string;
  school_license_code?: string;
  unit_code: string;
  education_level: string;
  fase_label: string;
  grade_label: string;
  order_index: number;
  title: string;
  operation_id: string;
  problem_variant: string;
  prerequisite_unit_code: string;
  target_accuracy: number;
  min_practice_count: number;
  teacher_notes: string;
  is_enabled: boolean;
}

export interface ResolvedCurriculumUnit extends StructuredCurriculumTemplate {
  validation: OperationValidationMeta;
  isEnabled: boolean;
  teacherNotes: string;
  attempts: number;
  correctCount: number;
  accuracyPct: number;
  unlockedByPrereq: boolean;
  completed: boolean;
  status: 'completed' | 'current' | 'locked' | 'disabled';
}

export const STRUCTURED_CURRICULUM_BLUEPRINT: StructuredCurriculumTemplate[] = [
  // ===================== PAUD / TK (FASE FONDASI) =====================
  {
    unitCode: 'PAUD-01',
    educationLevel: 'paud',
    faseLabel: 'Fase Fondasi',
    gradeLabel: 'TK Kelompok A (3–4 Thn)',
    orderIndex: 1,
    title: 'Kenal Posisi Nol (Kepal) & Berhitung 1–5',
    objective: 'Mengenal kepal tangan = 0 dan membuka ibu jari hingga 5 jari tangan kanan secara bertahap.',
    operationId: 'counting',
    initialA: 5,
    initialB: 0,
    targetAccuracy: 80,
    minPracticeCount: 3,
  },
  {
    unitCode: 'PAUD-02',
    educationLevel: 'paud',
    faseLabel: 'Fase Fondasi',
    gradeLabel: 'TK Kelompok A–B',
    orderIndex: 2,
    title: 'Berhitung Satuan 1–9 & Lompat ke 10',
    objective: 'Memahami aturan biquinary Jarimatika: ibu jari kanan bernilai 5 dan angka 10 pindah ke tangan kiri.',
    operationId: 'counting',
    initialA: 10,
    initialB: 0,
    prerequisiteUnitCode: 'PAUD-01',
    targetAccuracy: 75,
    minPracticeCount: 4,
  },
  {
    unitCode: 'PAUD-03',
    educationLevel: 'paud',
    faseLabel: 'Fase Fondasi',
    gradeLabel: 'TK Kelompok B (5–6 Thn)',
    orderIndex: 3,
    title: 'Penjumlahan Sederhana Tanpa Simpan',
    objective: 'Menjumlahkan dua bilangan dasar (hasil ≤ 10) dengan membuka jari berurutan.',
    operationId: 'addition',
    initialA: 3,
    initialB: 4,
    prerequisiteUnitCode: 'PAUD-02',
    targetAccuracy: 75,
    minPracticeCount: 5,
  },
  {
    unitCode: 'PAUD-04',
    educationLevel: 'paud',
    faseLabel: 'Fase Fondasi',
    gradeLabel: 'TK Kelompok B (5–6 Thn)',
    orderIndex: 4,
    title: 'Pengurangan Sederhana dengan Melipat Jari',
    objective: 'Mengurangi bilangan kecil dengan melipat jari dari kelingking atau membuka pecah jempol.',
    operationId: 'subtraction',
    initialA: 7,
    initialB: 3,
    prerequisiteUnitCode: 'PAUD-03',
    targetAccuracy: 75,
    minPracticeCount: 5,
  },
  {
    unitCode: 'PAUD-05',
    educationLevel: 'paud',
    faseLabel: 'Fase Fondasi',
    gradeLabel: 'TK B Persiapan SD',
    orderIndex: 5,
    title: 'Eksplorasi Puluhan & Berhitung 1–100',
    objective: 'Mengenal tangan kiri sebagai puluhan (10–90) dan tangan kanan satuan hingga 100.',
    operationId: 'counting',
    problemVariant: 'tens',
    initialA: 100,
    initialB: 0,
    prerequisiteUnitCode: 'PAUD-04',
    targetAccuracy: 75,
    minPracticeCount: 5,
  },

  // ===================== SD / MI (FASE A, B, C) =====================
  {
    unitCode: 'SD-01',
    educationLevel: 'sd',
    faseLabel: 'Fase A',
    gradeLabel: 'Kelas 1 SD',
    orderIndex: 1,
    title: 'Nilai Tempat Jarimatika 1–100 (Kiri Puluhan · Kanan Satuan)',
    objective: 'Menguasai seluruh formasi angka 1–100 pada kedua tangan sebagai pondasi hitung cepat.',
    operationId: 'counting',
    problemVariant: 'full100',
    initialA: 100,
    initialB: 0,
    targetAccuracy: 80,
    minPracticeCount: 5,
  },
  {
    unitCode: 'SD-02',
    educationLevel: 'sd',
    faseLabel: 'Fase A',
    gradeLabel: 'Kelas 1–2 SD',
    orderIndex: 2,
    title: 'Penjumlahan Kawan Kecil (±5) & Kawan Besar (±10)',
    objective: 'Menghitung penjumlahan bertingkat dua digit dengan teknik simpan 10 ke tangan kiri.',
    operationId: 'addition',
    initialA: 27,
    initialB: 16,
    prerequisiteUnitCode: 'SD-01',
    targetAccuracy: 75,
    minPracticeCount: 6,
  },
  {
    unitCode: 'SD-03',
    educationLevel: 'sd',
    faseLabel: 'Fase A',
    gradeLabel: 'Kelas 2 SD',
    orderIndex: 3,
    title: 'Pengurangan Simpan-Pinjam Puluhan',
    objective: 'Melakukan pengurangan dua digit menggunakan aturan pecah jempol dan pinjam 10 dari kiri.',
    operationId: 'subtraction',
    initialA: 43,
    initialB: 18,
    prerequisiteUnitCode: 'SD-02',
    targetAccuracy: 75,
    minPracticeCount: 6,
  },
  {
    unitCode: 'SD-04',
    educationLevel: 'sd',
    faseLabel: 'Fase B',
    gradeLabel: 'Kelas 3–4 SD',
    orderIndex: 4,
    title: 'Perkalian Jarimatika Klasik 6–10',
    objective: 'Menghitung 6×6 sampai 10×10 tanpa hafalan lewat rumus lipat puluhan + kali jari berdiri.',
    operationId: 'multiplication',
    initialA: 7,
    initialB: 8,
    prerequisiteUnitCode: 'SD-03',
    targetAccuracy: 80,
    minPracticeCount: 8,
  },
  {
    unitCode: 'SD-05',
    educationLevel: 'sd',
    faseLabel: 'Fase B',
    gradeLabel: 'Kelas 4 SD',
    orderIndex: 5,
    title: 'Pembagian Jarimatika (Kebalikan 6–10)',
    objective: 'Menemukan hasil bagi sebagai operasi kebalikan dari perkalian jari 6–10.',
    operationId: 'division',
    initialA: 56,
    initialB: 8,
    prerequisiteUnitCode: 'SD-04',
    targetAccuracy: 75,
    minPracticeCount: 6,
  },
  {
    unitCode: 'SD-06',
    educationLevel: 'sd',
    faseLabel: 'Fase B',
    gradeLabel: 'Kelas 4 SD',
    orderIndex: 6,
    title: 'Mengenal Sudut Lancip, Siku-siku 90°, Tumpul & Lurus',
    objective: 'Menggunakan sudut L (ibu jari + telunjuk = 90°) sebagai alat peraga geometri.',
    operationId: 'angle_classify',
    initialA: 90,
    initialB: 0,
    prerequisiteUnitCode: 'SD-04',
    targetAccuracy: 75,
    minPracticeCount: 5,
  },
  {
    unitCode: 'SD-07',
    educationLevel: 'sd',
    faseLabel: 'Fase C',
    gradeLabel: 'Kelas 5 SD',
    orderIndex: 7,
    title: 'Kelipatan & Faktor Bilangan (KPK & FPB)',
    objective: 'Menemukan KPK dan FPB dua bilangan dengan bantuan tampilan angka pada tangan 3D.',
    operationId: 'kpk_fpb',
    problemVariant: 'kpk',
    initialA: 4,
    initialB: 6,
    prerequisiteUnitCode: 'SD-05',
    targetAccuracy: 75,
    minPracticeCount: 5,
  },
  {
    unitCode: 'SD-08',
    educationLevel: 'sd',
    faseLabel: 'Fase C',
    gradeLabel: 'Kelas 5–6 SD',
    orderIndex: 8,
    title: 'Persentase & Pecahan 10 Jari = 100%',
    objective: 'Memodelkan kelipatan 10% (1 jari = 10%) untuk menghitung persentase bilangan.',
    operationId: 'fraction_percent',
    initialA: 3,
    initialB: 40,
    prerequisiteUnitCode: 'SD-07',
    targetAccuracy: 75,
    minPracticeCount: 5,
  },

  // ===================== SMP / MTs (FASE D) =====================
  {
    unitCode: 'SMP-01',
    educationLevel: 'smp',
    faseLabel: 'Fase D',
    gradeLabel: 'Kelas 7 SMP',
    orderIndex: 1,
    title: 'Bilangan Bulat Positif (+) & Negatif (−) Dua Tangan',
    objective: 'Membedakan tanda berlawanan (kanan positif, kiri negatif) serta operasi tambah/kurang bilangan bulat.',
    operationId: 'integers',
    problemVariant: 'add',
    initialA: -7,
    initialB: 4,
    targetAccuracy: 75,
    minPracticeCount: 6,
  },
  {
    unitCode: 'SMP-02',
    educationLevel: 'smp',
    faseLabel: 'Fase D',
    gradeLabel: 'Kelas 7 SMP',
    orderIndex: 2,
    title: 'Penguatan Perkalian & Pembagian Jarimatika Cepat',
    objective: 'Memantapkan kecepatan dan akurasi perkalian 6–10 serta pembagian balik.',
    operationId: 'multiplication',
    initialA: 8,
    initialB: 9,
    prerequisiteUnitCode: 'SMP-01',
    targetAccuracy: 85,
    minPracticeCount: 6,
  },
  {
    unitCode: 'SMP-03',
    educationLevel: 'smp',
    faseLabel: 'Fase D',
    gradeLabel: 'Kelas 8 SMP',
    orderIndex: 3,
    title: 'Perkalian Belasan Basis 100 (11×11 s.d. 15×15)',
    objective: 'Menguasai teknik Jarimatika belasan dengan simpan 100 + puluhan jumlah jari terbuka.',
    operationId: 'multiplication_11_15',
    initialA: 12,
    initialB: 14,
    prerequisiteUnitCode: 'SMP-02',
    targetAccuracy: 80,
    minPracticeCount: 6,
  },
  {
    unitCode: 'SMP-04',
    educationLevel: 'smp',
    faseLabel: 'Fase D',
    gradeLabel: 'Kelas 8 SMP',
    orderIndex: 4,
    title: 'Kuadrat & Akar Kuadrat Jarimatika',
    objective: 'Menghitung kuadrat kembar dan mencari akar kuadrat sempurna menggunakan pola jari.',
    operationId: 'power_root',
    problemVariant: 'square',
    initialA: 8,
    initialB: 0,
    prerequisiteUnitCode: 'SMP-03',
    targetAccuracy: 75,
    minPracticeCount: 5,
  },
  {
    unitCode: 'SMP-05',
    educationLevel: 'smp',
    faseLabel: 'Fase D',
    gradeLabel: 'Kelas 8 SMP',
    orderIndex: 5,
    title: 'Relasi Sudut Penyiku (90°) & Pelurus (180°)',
    objective: 'Menentukan besar sudut komplemen dan suplemen secara visual pada jari 3D.',
    operationId: 'angle_geometry',
    problemVariant: 'komplemen',
    initialA: 35,
    initialB: 0,
    prerequisiteUnitCode: 'SMP-01',
    targetAccuracy: 75,
    minPracticeCount: 5,
  },
  {
    unitCode: 'SMP-06',
    educationLevel: 'smp',
    faseLabel: 'Fase D',
    gradeLabel: 'Kelas 9 SMP',
    orderIndex: 6,
    title: 'Persamaan Aljabar Linear Satu Variabel (ax + b = c)',
    objective: 'Memisahkan koefisien dan konstanta langkah demi langkah dengan tangan kiri & kanan.',
    operationId: 'linear_algebra',
    initialA: 2,
    initialB: 3,
    prerequisiteUnitCode: 'SMP-04',
    targetAccuracy: 75,
    minPracticeCount: 5,
  },
  {
    unitCode: 'SMP-07',
    educationLevel: 'smp',
    faseLabel: 'Fase D+',
    gradeLabel: 'Kelas 9 Pengayaan',
    orderIndex: 7,
    title: 'Jarimatika Lanjut 21–100 & Nikhilam Basis 100',
    objective: 'Menghitung perkalian kelas 21–100 serta bilangan mendekati 100 secara mental.',
    operationId: 'jarimatika_advanced',
    templateKind: 'jarimatika_advanced',
    initialA: 23,
    initialB: 24,
    prerequisiteUnitCode: 'SMP-06',
    targetAccuracy: 75,
    minPracticeCount: 5,
    requiresEntitlement: 'curriculum_pro',
  },

  // ===================== SMA / MA / SMK (FASE E & F) =====================
  {
    unitCode: 'SMA-01',
    educationLevel: 'sma',
    faseLabel: 'Fase E',
    gradeLabel: 'Kelas 10 SMA',
    orderIndex: 1,
    title: 'Perkalian Jarimatika Basis 200 (16×16 s.d. 20×20)',
    objective: 'Menghitung cepat perkalian 16–20 dengan basis 200 + 20×jari lipat + kali jari berdiri.',
    operationId: 'multiplication_16_20',
    initialA: 17,
    initialB: 18,
    targetAccuracy: 80,
    minPracticeCount: 6,
  },
  {
    unitCode: 'SMA-02',
    educationLevel: 'sma',
    faseLabel: 'Fase E',
    gradeLabel: 'Kelas 10 SMA',
    orderIndex: 2,
    title: 'Eksponen Berpangkat (2ⁿ) & Logaritma (²log)',
    objective: 'Melacak penggandaan basis 2 dan kebalikan logaritmanya menggunakan indeks jari.',
    operationId: 'exponent_log',
    problemVariant: 'pow2',
    initialA: 4,
    initialB: 0,
    prerequisiteUnitCode: 'SMA-01',
    targetAccuracy: 75,
    minPracticeCount: 5,
  },
  {
    unitCode: 'SMA-03',
    educationLevel: 'sma',
    faseLabel: 'Fase E',
    gradeLabel: 'Kelas 10 SMA',
    orderIndex: 3,
    title: 'Trik 5 Jari Trigonometri (sin, cos, tan 0°–90°)',
    objective: 'Menguasai sudut istimewa trigonometri seketika lewat pemetaan kelingking 0° s.d. ibu jari 90°.',
    operationId: 'trig_finger',
    problemVariant: 'sin',
    initialA: 30,
    initialB: 0,
    prerequisiteUnitCode: 'SMA-01',
    targetAccuracy: 80,
    minPracticeCount: 8,
    requiresEntitlement: 'trigonometry_calc',
  },
  {
    unitCode: 'SMA-04',
    educationLevel: 'sma',
    faseLabel: 'Fase F',
    gradeLabel: 'Kelas 11–12 SMA',
    orderIndex: 4,
    title: 'Kalkulus Diferensial: Aturan Pangkat Turunan f\'(x)',
    objective: 'Memvisualisasikan penurunan pangkat (kiri) dan perkalian koefisien (kanan) untuk polinomial.',
    operationId: 'calculus_derivative',
    initialA: 3,
    initialB: 2,
    prerequisiteUnitCode: 'SMA-03',
    targetAccuracy: 75,
    minPracticeCount: 6,
    requiresEntitlement: 'trigonometry_calc',
  },
  {
    unitCode: 'SMA-05',
    educationLevel: 'sma',
    faseLabel: 'Fase F',
    gradeLabel: 'Kelas 11–12 SMA',
    orderIndex: 5,
    title: 'Kalkulus Integral: Antiturunan ∫ kxⁿ dx + C',
    objective: 'Memvisualisasikan kenaikan pangkat (kiri) dan pembagian koefisien baru (kanan).',
    operationId: 'calculus_integral',
    initialA: 3,
    initialB: 2,
    prerequisiteUnitCode: 'SMA-04',
    targetAccuracy: 75,
    minPracticeCount: 6,
    requiresEntitlement: 'trigonometry_calc',
  },

  // ===================== UMUM / AKSELERASI =====================
  {
    unitCode: 'UMUM-01',
    educationLevel: 'umum',
    faseLabel: 'Lintas Fase',
    gradeLabel: 'Fondasi Cepat',
    orderIndex: 1,
    title: 'Aritmatika Jarimatika 6–20 (Basis 10, 100, & 200)',
    objective: 'Menguasai perkalian cepat 6–20 tanpa kalkulator untuk kebutuhan kerja dan ujian.',
    operationId: 'multiplication_16_20',
    initialA: 17,
    initialB: 19,
    targetAccuracy: 80,
    minPracticeCount: 5,
  },
  {
    unitCode: 'UMUM-02',
    educationLevel: 'umum',
    faseLabel: 'Lintas Fase',
    gradeLabel: 'Tes TPA / CPNS',
    orderIndex: 2,
    title: 'Persentase Cepat 10 Jari & Bilangan Bulat',
    objective: 'Menghitung diskon, pajak, dan persentase kelipatan 10% dengan cepat.',
    operationId: 'fraction_percent',
    initialA: 3,
    initialB: 60,
    prerequisiteUnitCode: 'UMUM-01',
    targetAccuracy: 80,
    minPracticeCount: 5,
  },
  {
    unitCode: 'UMUM-03',
    educationLevel: 'umum',
    faseLabel: 'Lintas Fase',
    gradeLabel: 'UTBK / SNBT',
    orderIndex: 3,
    title: 'Trik 5 Jari Trigonometri & Jari Biner 0–1.023',
    objective: 'Menjawab soal sudut istimewa dan konversi biner dalam hitungan detik.',
    operationId: 'trig_finger',
    problemVariant: 'sin',
    initialA: 45,
    initialB: 0,
    prerequisiteUnitCode: 'UMUM-02',
    targetAccuracy: 80,
    minPracticeCount: 5,
  },
  {
    unitCode: 'UMUM-04',
    educationLevel: 'umum',
    faseLabel: 'Lintas Fase',
    gradeLabel: 'Kalkulus Terapan',
    orderIndex: 4,
    title: 'Turunan Polinomial Cepat f\'(x)',
    objective: 'Menerapkan aturan pangkat turunan secara intuitif untuk persiapan kuliah & SNBT.',
    operationId: 'calculus_derivative',
    initialA: 4,
    initialB: 3,
    prerequisiteUnitCode: 'UMUM-03',
    targetAccuracy: 75,
    minPracticeCount: 5,
  },
];

export function buildStructuredCurriculum(params: {
  educationLevels?: string[];
  entitlements?: string[];
  overrides?: SchoolCurriculumUnitOverride[];
  progressRows?: ProgressRow[];
  defaultKkm?: number;
}): ResolvedCurriculumUnit[] {
  const levelsFilter = params.educationLevels?.length
    ? new Set(params.educationLevels.map((l) => l.toLowerCase()))
    : null;
  const entSet = new Set((params.entitlements ?? ['3d_hands', 'ai_companion', 'curriculum_pro']).map((e) => e.toLowerCase()));
  const hasPro = entSet.has('curriculum_pro') || entSet.has('all_levels') || entSet.size === 0;
  const overrideMap = new Map(
    (params.overrides ?? []).map((o) => [o.unit_code, o]),
  );

  const filtered = STRUCTURED_CURRICULUM_BLUEPRINT.filter((u) => {
    if (levelsFilter && !levelsFilter.has(u.educationLevel)) return false;
    if (u.requiresEntitlement && !hasPro && !entSet.has(u.requiresEntitlement.toLowerCase())) {
      return false;
    }
    return true;
  });

  // First pass: merge overrides and compute per-unit practice stats
  const prelim = filtered.map((tpl) => {
    const ov = overrideMap.get(tpl.unitCode);
    const targetAcc = ov?.target_accuracy ?? params.defaultKkm ?? tpl.targetAccuracy;
    const minPractice = ov?.min_practice_count ?? tpl.minPracticeCount;
    const isEnabled = ov?.is_enabled ?? true;
    const orderIndex = ov?.order_index ?? tpl.orderIndex;

    const matchingProgress = (params.progressRows ?? []).filter(
      (p) =>
        p.operation === tpl.operationId &&
        (!p.level || p.level.toLowerCase() === tpl.educationLevel),
    );
    const attempts = matchingProgress.length;
    const correctCount = matchingProgress.filter((p) => p.correct).length;
    const accuracyPct = attempts > 0 ? Math.round((correctCount / attempts) * 100) : 0;
    const completed = attempts >= minPractice && accuracyPct >= targetAcc;

    return {
      ...tpl,
      orderIndex,
      targetAccuracy: targetAcc,
      minPracticeCount: minPractice,
      isEnabled,
      teacherNotes: ov?.teacher_notes ?? '',
      validation: getOperationValidation(tpl.operationId, tpl.templateKind),
      attempts,
      correctCount,
      accuracyPct,
      completed,
    };
  });

  // Sort cleanly by education level order + orderIndex
  const lvlWeight: Record<string, number> = { paud: 1, sd: 2, smp: 3, sma: 4, umum: 5 };
  prelim.sort(
    (a, b) =>
      (lvlWeight[a.educationLevel] ?? 9) - (lvlWeight[b.educationLevel] ?? 9) ||
      a.orderIndex - b.orderIndex,
  );

  const completionMap = new Map(prelim.map((u) => [u.unitCode, u.completed]));
  let foundCurrent = false;

  return prelim.map((u) => {
    const prereqDone =
      !u.prerequisiteUnitCode ||
      !completionMap.has(u.prerequisiteUnitCode) ||
      Boolean(completionMap.get(u.prerequisiteUnitCode));

    let status: ResolvedCurriculumUnit['status'] = 'locked';
    if (!u.isEnabled) {
      status = 'disabled';
    } else if (u.completed) {
      status = 'completed';
    } else if (prereqDone && !foundCurrent) {
      status = 'current';
      foundCurrent = true;
    } else if (prereqDone) {
      status = 'current';
    }

    return {
      ...u,
      unlockedByPrereq: prereqDone,
      status,
    };
  });
}
