import type { Operation } from './jarimatika';
import type { ResolvedCurriculumUnit } from './structuredCurriculum';

export type LearningPatternId =
  | 'paud_sensory_play'
  | 'mastery_3_step'
  | 'differentiated_block'
  | 'rkh_tematik_harian';

export interface LearningPatternMeta {
  id: LearningPatternId;
  label: string;
  shortDesc: string;
  recommendedLevels: string[];
  sessionMinutes: number;
  defaultSessionsPerWeek: number;
  phasesLabel: [string, string, string];
}

export const LEARNING_PATTERNS: LearningPatternMeta[] = [
  {
    id: 'paud_sensory_play',
    label: 'Pola Sensori-Motorik & Bermain Jari 3D (PAUD / TK)',
    shortDesc: 'Durasi singkat 15–20 menit, fokus senam kepal-buka jari, lagu/cerita Kak Nara, dan observasi tanpa tekanan.',
    recommendedLevels: ['paud'],
    sessionMinutes: 20,
    defaultSessionsPerWeek: 3,
    phasesLabel: ['Orientasi & Senam Jari', 'Eksplorasi Pose 3D Bermain', 'Refleksi Lembut'],
  },
  {
    id: 'rkh_tematik_harian',
    label: 'Pola RKH Tematik Harian (TK Kelompok A/B & SD Awal)',
    shortDesc: 'Struktur Rencana Kegiatan Harian (RKH) lengkap: Pemantik, Kegiatan Inti Jari 3D, Penilaian Ceklis, & Tindak Lanjut Orang Tua.',
    recommendedLevels: ['paud', 'sd'],
    sessionMinutes: 25,
    defaultSessionsPerWeek: 5,
    phasesLabel: ['Pemantik & Apersepsi', 'Kegiatan Inti Jarimatika 3D', 'Asesmen & Pesan Rumah'],
  },
  {
    id: 'mastery_3_step',
    label: 'Pola 3-Step Mastery (Demonstrasi 3D → Terbimbing → Mandiri)',
    shortDesc: 'Cocok untuk SD–SMA: Kak Raka memperagakan 3D di proyektor, siswa menirukan bersama, lalu kuis target KKM.',
    recommendedLevels: ['sd', 'smp', 'sma', 'umum'],
    sessionMinutes: 35,
    defaultSessionsPerWeek: 2,
    phasesLabel: ['Demonstrasi Proyektor 3D', 'Praktik Terbimbing 2 Tangan', 'Kuis Mandiri & Evaluasi'],
  },
  {
    id: 'differentiated_block',
    label: 'Pola Blok Diferensiasi 3 Kelompok (Pengayaan / Reguler / Remedial)',
    shortDesc: 'Membagi kelas ke 3 kelompok belajar otomatis berdasar akurasi agar siswa cepat tidak bosan dan siswa pelan terbantu.',
    recommendedLevels: ['sd', 'smp', 'sma'],
    sessionMinutes: 40,
    defaultSessionsPerWeek: 2,
    phasesLabel: ['Konsep Inti Bersama', 'Stasiun Kelompok A/B/C', 'Uji Ketuntasan Individu'],
  },
];

export interface AutoCurriculumInput {
  unit?: ResolvedCurriculumUnit | null;
  educationLevel: string;
  faseLabel?: string;
  gradeLabel?: string;
  targetObjective: string;
  learningPattern: LearningPatternId;
  durationWeeks: number;
  sessionsPerWeek: number;
  targetAccuracy: number;
  minPracticeCount: number;
  classroomName?: string;
  students?: Array<{
    key: string;
    name: string;
    nisn: string;
    classroom_code: string;
    education_level: string;
    guardian_name: string;
    guardian_phone: string;
    total_attempts: number;
    correct_attempts: number;
    avg_ms: number;
  }>;
}

export interface AutoScheduleSlot {
  week: number;
  sessionNumber: number;
  dayLabel: string;
  topic: string;
  focusSkill: string;
  durationMinutes: number;
  targetExerciseCount: number;
  phaseType: 'Pengenalan' | 'Penguatan' | 'Latihan Mandiri' | 'Asesmen Sumatif';
}

export interface AutoStudentGroup {
  groupCode: 'A' | 'B' | 'C';
  name: string;
  badge: string;
  criteria: string;
  strategy: string;
  targetPracticePerSession: number;
  studentNames: string[];
}

export interface AutoAssessmentParameter {
  aspect: string;
  weightPct: number;
  indicator: string;
  instrument: string;
}

export interface AutoRubricBand {
  code: string;
  label: string;
  minScore: number;
  maxScore: number;
  descriptionTemplate: string;
}

export interface AutoRkhItem {
  rkhCode: string;
  week: number;
  sessionNumber: number;
  dayLabel: string;
  title: string;
  alokasiWaktu: string;
  pembukaan: string;
  kegiatanInti3D: string;
  asesmenFormatif: string;
  penutupDanRumah: string;
  toolsNeeded: string[];
}

export interface GeneratedCurriculumPackage {
  id: string;
  createdAt: string;
  title: string;
  unitCode: string;
  educationLevel: string;
  faseLabel: string;
  gradeLabel: string;
  operationId: Operation;
  targetObjective: string;
  learningPattern: LearningPatternId;
  patternLabel: string;
  durationWeeks: number;
  sessionsPerWeek: number;
  totalSessions: number;
  targetAccuracy: number;
  minPracticeCount: number;
  classroomName: string;
  schedule: AutoScheduleSlot[];
  groups: AutoStudentGroup[];
  assessmentParameters: AutoAssessmentParameter[];
  rubricScale: AutoRubricBand[];
  rkhList: AutoRkhItem[];
  homeGuideSummary: string;
}

export interface AutoStudentRaporRow {
  studentKey: string;
  studentName: string;
  nisn: string;
  classroomCode: string;
  educationLevel: string;
  guardianName: string;
  guardianPhone: string;
  totalAttempts: number;
  correctAttempts: number;
  accuracyPct: number;
  avgSec: string;
  kkmTarget: number;
  isTuntas: boolean;
  rubricCode: string;
  rubricLabel: string;
  groupAssigned: 'A' | 'B' | 'C';
  unitScores: Array<{
    unitCode: string;
    title: string;
    targetPct: number;
    estimatedScore: number;
    status: string;
  }>;
  autoNarrative: string;
  homeRecommendation: string;
}

const DAY_NAMES_BY_FREQ: Record<number, string[]> = {
  1: ['Senin'],
  2: ['Senin', 'Kamis'],
  3: ['Senin', 'Rabu', 'Jumat'],
  4: ['Senin', 'Selasa', 'Kamis', 'Jumat'],
  5: ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'],
};

function inferOperationFromText(text: string, fallback: Operation = 'counting'): Operation {
  const q = text.toLowerCase();
  if (/(trigonometri|sin|cos|tan|radian)/.test(q)) return 'trig_finger';
  if (/(turunan|integral|limit|kalkulus)/.test(q)) return 'calculus_derivative';
  if (/(perkalian.*11|belasan|11.*15)/.test(q)) return 'multiplication_11_15';
  if (/(perkalian.*16|16.*20)/.test(q)) return 'multiplication_16_20';
  if (/(kali|perkalian|6.*10|7.*8)/.test(q)) return 'multiplication';
  if (/(bagi|pembagian)/.test(q)) return 'division';
  if (/(kurang|pengurangan|pinjam|lipat)/.test(q)) return 'subtraction';
  if (/(tambah|penjumlahan|kawan kecil|kawan besar)/.test(q)) return 'addition';
  if (/(kpk|fpb)/.test(q)) return 'kpk_fpb';
  if (/(persen|pecahan)/.test(q)) return 'fraction_percent';
  if (/(bulat|negatif)/.test(q)) return 'integers';
  if (/(aljabar|linear)/.test(q)) return 'linear_algebra';
  if (/(kepal|nol|1-5|1–5|1-9|1–9|1-100|1–100|berhitung|counting)/.test(q)) return 'counting';
  return fallback;
}

function buildRubricScale(educationLevel: string, targetAccuracy: number): AutoRubricBand[] {
  const isPaud = educationLevel.toLowerCase() === 'paud';
  if (isPaud) {
    return [
      {
        code: 'BSB',
        label: 'Berkembang Sangat Baik',
        minScore: Math.max(90, targetAccuracy + 12),
        maxScore: 100,
        descriptionTemplate:
          'Anak sangat antusias dan mampu membentuk posisi jari secara mandiri, konsisten, serta membantu teman sebaya.',
      },
      {
        code: 'BSH',
        label: 'Berkembang Sesuai Harapan',
        minScore: targetAccuracy,
        maxScore: Math.max(89, targetAccuracy + 11),
        descriptionTemplate:
          'Anak sudah mampu mengikuti posisi nol (kepal) hingga target hitung jari dengan tepat sesuai harapan fase fondasi.',
      },
      {
        code: 'MB',
        label: 'Mulai Berkembang',
        minScore: Math.max(45, targetAccuracy - 20),
        maxScore: Math.max(45, targetAccuracy - 1),
        descriptionTemplate:
          'Anak mulai mengenal bentuk jari dan dapat menghitung dengan pendampingan visual tangan 3D atau aba-aba Kak Nara.',
      },
      {
        code: 'BB',
        label: 'Belum Berkembang',
        minScore: 0,
        maxScore: Math.max(44, targetAccuracy - 21),
        descriptionTemplate:
          'Anak masih memerlukan bimbingan langsung guru & orang tua untuk mengkoordinasikan kepal dan buka jari satu per satu.',
      },
    ];
  }

  return [
    {
      code: 'A',
      label: 'Sangat Baik (Pengayaan)',
      minScore: Math.max(90, targetAccuracy + 12),
      maxScore: 100,
      descriptionTemplate:
        'Menguasai teknik formasi jari kiri dan kanan dengan sangat akurat, cepat, dan siap ke unit tantangan berikutnya.',
    },
    {
      code: 'B',
      label: 'Baik (Tuntas KKM)',
      minScore: targetAccuracy,
      maxScore: Math.max(89, targetAccuracy + 11),
      descriptionTemplate:
        'Memenuhi ketuntasan belajar (KKM) dengan formasi jari yang benar pada soal latihan terbimbing maupun mandiri.',
    },
    {
      code: 'C',
      label: 'Cukup (Perlu Penguatan)',
      minScore: Math.max(55, targetAccuracy - 18),
      maxScore: Math.max(55, targetAccuracy - 1),
      descriptionTemplate:
        'Memahami konsep dasar gerakan jari namun sesekali masih keliru saat perpindahan puluhan/satuan; perlu latihan rutin.',
    },
    {
      code: 'D',
      label: 'Perlu Bimbingan Khusus',
      minScore: 0,
      maxScore: Math.max(54, targetAccuracy - 19),
      descriptionTemplate:
        'Membutuhkan pendampingan bertahap menggunakan peraga Studio Mengajar 3D tempo pelan dan latihan 3–5 soal harian.',
    },
  ];
}

export function generateAutoCurriculumPackage(
  input: AutoCurriculumInput,
): GeneratedCurriculumPackage {
  const patternMeta =
    LEARNING_PATTERNS.find((p) => p.id === input.learningPattern) ?? LEARNING_PATTERNS[0];
  const level = (input.unit?.educationLevel || input.educationLevel || 'sd').toLowerCase();
  const unitCode =
    input.unit?.unitCode ||
    `${level.toUpperCase()}-AUTO-${String(Math.floor(Math.random() * 90) + 10)}`;
  const opId: Operation =
    input.unit?.operationId ?? inferOperationFromText(input.targetObjective, 'counting');
  const title =
    input.unit?.title ||
    (input.targetObjective.trim().length > 68
      ? `${input.targetObjective.trim().slice(0, 65)}…`
      : input.targetObjective.trim() || 'Program Terstruktur Jarimatika 3D');
  const faseLabel =
    input.faseLabel ||
    input.unit?.faseLabel ||
    (level === 'paud'
      ? 'Fase Fondasi'
      : level === 'sd'
        ? 'Fase A–C'
        : level === 'smp'
          ? 'Fase D'
          : level === 'sma'
            ? 'Fase E–F'
            : 'Mandiri');
  const gradeLabel =
    input.gradeLabel ||
    input.unit?.gradeLabel ||
    (level === 'paud' ? 'TK Kelompok A–B' : `Jenjang ${level.toUpperCase()}`);
  const weeks = Math.max(1, Math.min(16, input.durationWeeks || 4));
  const perWeek = Math.max(1, Math.min(5, input.sessionsPerWeek || patternMeta.defaultSessionsPerWeek));
  const totalSessions = weeks * perWeek;
  const targetAcc = Math.max(50, Math.min(100, input.targetAccuracy || 75));
  const minPractice = Math.max(2, Math.min(30, input.minPracticeCount || 3));
  const days = DAY_NAMES_BY_FREQ[perWeek] ?? DAY_NAMES_BY_FREQ[3];

  const isPaudCounting = level === 'paud' || opId === 'counting';
  const stageDescriptions = isPaudCounting
    ? [
        'Pengenalan Posisi Nol (Kepal Penuh) & Buka Ibu Jari (1) dengan Lagu/Cerita Kak Nara',
        'Eksplorasi Angka 1–3 pada Tangan Kanan Secara Perlahan & Sentuh Jari 3D',
        'Koordinasi Angka 1–5 (Semua 5 Jari Terbuka) & Tebak Pose Berpasangan',
        'Penguatan Transisi Kepal ↔ 1–5 Tanpa Ragu & Mini Tantangan 3 Soal',
        'Review Menyenangkan & Asesmen Ceklis Observasi Kematangan Hitung Jari',
      ]
    : [
        `Pengenalan Konsep Inti & Aturan Tangan Kiri-Kanan untuk ${title}`,
        'Praktik Terbimbing Bersama Peraga Studio 3D (Tempo Pelan Kak Raka)',
        'Latihan Variasi Soal Bertahap & Koreksi Kesalahan Otomatis',
        'Penguatan Kecepatan & Ketepatan Formasi Jari (Kelompok Diferensiasi)',
        'Evaluasi Sumatif Pencapaian Target KKM & Refleksi Kelas',
      ];

  // 1. Auto Schedule + RKH
  const schedule: AutoScheduleSlot[] = [];
  const rkhList: AutoRkhItem[] = [];
  let seq = 0;

  for (let w = 1; w <= weeks; w++) {
    for (let s = 1; s <= perWeek; s++) {
      seq += 1;
      const progressRatio = seq / totalSessions;
      const phaseType: AutoScheduleSlot['phaseType'] =
        seq === totalSessions || (w === weeks && s === perWeek)
          ? 'Asesmen Sumatif'
          : progressRatio <= 0.34
            ? 'Pengenalan'
            : progressRatio <= 0.72
              ? 'Penguatan'
              : 'Latihan Mandiri';
      const stageIdx = Math.min(
        stageDescriptions.length - 1,
        Math.floor(progressRatio * (stageDescriptions.length - 0.01)),
      );
      const dayLabel = days[(s - 1) % days.length];
      const topic = `${stageDescriptions[stageIdx]} (Sesi ${seq})`;
      const sessionExerciseTarget =
        phaseType === 'Pengenalan'
          ? Math.max(2, Math.round(minPractice * 0.7))
          : phaseType === 'Asesmen Sumatif'
            ? minPractice + 2
            : minPractice;

      schedule.push({
        week: w,
        sessionNumber: seq,
        dayLabel: `Pekan ${w} · ${dayLabel}`,
        topic,
        focusSkill:
          phaseType === 'Pengenalan'
            ? 'Kelenturan jari & visualisasi pose dasar'
            : phaseType === 'Asesmen Sumatif'
              ? `Uji ketuntasan target ${targetAcc}% (${sessionExerciseTarget} soal)`
              : `Konsistensi akurasi & kecepatan (${sessionExerciseTarget} soal)`,
        durationMinutes: patternMeta.sessionMinutes,
        targetExerciseCount: sessionExerciseTarget,
        phaseType,
      });

      rkhList.push({
        rkhCode: `RKH-${unitCode}-P${w}S${s}`,
        week: w,
        sessionNumber: seq,
        dayLabel: `Pekan ${w} (${dayLabel})`,
        title: topic,
        alokasiWaktu: `${patternMeta.sessionMinutes} Menit`,
        pembukaan:
          level === 'paud'
            ? `Guru menyapa hangat siswa bersama suara Kak Nara (5 mnt), mengajak senam kepal-buka jari kanan, dan mengaitkan target: "${input.targetObjective}".`
            : `Apersepsi & pemanasan formasi jari (5 mnt): Guru memutar sapaan Kak Nara, mereview prasyarat singkat, dan menyampaikan target KKM ${targetAcc}%.`,
        kegiatanInti3D:
          `(${Math.max(8, patternMeta.sessionMinutes - 10)} mnt) Guru membuka Studio Mengajar 3D pada unit ${unitCode} dengan mode "${patternMeta.phasesLabel[1]}". Siswa menirukan gerakan jari tangan kiri & kanan secara sinkron mengikuti aba-aba langkah demi langkah Kak Raka, dilanjutkan latihan ${sessionExerciseTarget} soal sesuai kelompok A/B/C.`,
        asesmenFormatif:
          phaseType === 'Asesmen Sumatif'
            ? `Observasi langsung & pengerjaan ${sessionExerciseTarget} soal evaluasi di Aplikasi APK HP dengan target ketuntasan ≥ ${targetAcc}% (rubrik ${level === 'paud' ? 'BB/MB/BSH/BSB' : 'A/B/C/D'}).`
            : `Ceklis ketepatan lipatan jari (35%), ketepatan jawaban ${sessionExerciseTarget} soal (40%), dan kemandirian (25%).`,
        penutupDanRumah:
          `Refleksi singkat + pujian Kak Nara (3 mnt). Pesan tindak lanjut dikirim ke orang tua via WA/SMS agar mengulang 3 soal ringan bersama anak di rumah.`,
        toolsNeeded: [
          'Proyektor / Layar Kelas (Studio Mengajar 3D)',
          'HP Siswa dengan Aplikasi APK Jarimatika 3D',
          'Lembar Observasi / Ceklis Rubrik Guru',
        ],
      });
    }
  }

  // 2. Auto Student Differentiation Groups (uses real students when available!)
  const realStudents = input.students ?? [];
  const groupANames: string[] = [];
  const groupBNames: string[] = [];
  const groupCNames: string[] = [];

  for (const st of realStudents) {
    const acc = st.total_attempts > 0 ? Math.round((st.correct_attempts / st.total_attempts) * 100) : -1;
    if (acc >= targetAcc + 10) groupANames.push(`${st.name} (${acc}%)`);
    else if (acc >= targetAcc) groupBNames.push(`${st.name} (${acc}%)`);
    else groupCNames.push(acc >= 0 ? `${st.name} (${acc}%)` : `${st.name} (Baru)`);
  }

  const groups: AutoStudentGroup[] = [
    {
      groupCode: 'A',
      name: 'Kelompok Pengayaan & Tutor Sebaya',
      badge: `Akurasi ≥ ${Math.min(100, targetAcc + 10)}%`,
      criteria: `Siswa cepat tangkap yang melampaui target ${targetAcc}% + 10%.`,
      strategy:
        level === 'paud'
          ? 'Tebak posisi jari acak 1–5 & bantu membimbing teman sebelah.'
          : 'Tantangan waktu cepat (mode Normal) & variasi soal kombinasi.',
      targetPracticePerSession: minPractice + 2,
      studentNames: groupANames,
    },
    {
      groupCode: 'B',
      name: 'Kelompok Reguler (Mandiri Terbimbing)',
      badge: `Akurasi ${targetAcc}% – ${Math.min(99, targetAcc + 9)}%`,
      criteria: `Siswa stabil pada batas ketuntasan KKM ${targetAcc}%.`,
      strategy:
        'Latihan rutin menggunakan tempo Kalem Kak Raka + pengulangan pose kunci sebelum kuis.',
      targetPracticePerSession: minPractice,
      studentNames: groupBNames,
    },
    {
      groupCode: 'C',
      name: 'Kelompok Pendampingan Intensif (Scaffolding 3D)',
      badge: `Akurasi < ${targetAcc}% / Belum Latihan`,
      criteria: 'Siswa membutuhkan bimbingan motorik jari & pengulangan bertahap.',
      strategy:
        'Gunakan Studio Mengajar 3D tempo Pelan, sentuh langsung jari per ruas, dan batasi 2–3 soal fokus per sesi.',
      targetPracticePerSession: Math.max(2, minPractice - 1),
      studentNames: groupCNames,
    },
  ];

  // 3. Assessment Parameters
  const assessmentParameters: AutoAssessmentParameter[] = [
    {
      aspect: 'Ketepatan Formasi & Koordinasi Jari (Psikomotor)',
      weightPct: 35,
      indicator:
        level === 'paud'
          ? 'Mampu menutup penuh (kepal = 0) dan membuka ibu jari hingga 5 jari kanan secara urut.'
          : 'Posisi jari tangan kiri (puluhan) & kanan (satuan) tepat mengikuti kaidah unit.',
      instrument: 'Lembar Ceklis Observasi Guru + Simulasi Studio 3D',
    },
    {
      aspect: 'Akurasi Jawaban Latihan (Kognitif)',
      weightPct: 45,
      indicator: `Mencapai akurasi minimal ${targetAcc}% dari minimal ${minPractice} soal pada Aplikasi APK HP.`,
      instrument: 'Log Skor Otomatis Aplikasi APK & Analitik SIM Sekolah',
    },
    {
      aspect: 'Kemandirian, Antusiasme & Tempo (Afektif)',
      weightPct: 20,
      indicator: 'Berani mencoba tanpa cemas, merespons sapaan Kak Nara, dan menyelesaikan tugas tepat waktu.',
      instrument: 'Catatan Anekdot Harian Guru (RKH)',
    },
  ];

  const rubricScale = buildRubricScale(level, targetAcc);
  const homeGuideSummary =
    level === 'paud'
      ? `Luangkan 5 menit di rumah bermain tebak kepal (=0) dan buka 1 sampai 5 jari tangan kanan bersama ananda menggunakan APK Jarimatika 3D.`
      : `Dampingi ananda mengulang ${minPractice} soal latihan ${title} dengan tempo kalem di Aplikasi APK HP hingga stabil ≥ ${targetAcc}%.`;

  return {
    id: `autogen-${Date.now()}`,
    createdAt: new Date().toISOString(),
    title,
    unitCode,
    educationLevel: level,
    faseLabel,
    gradeLabel,
    operationId: opId,
    targetObjective: input.targetObjective.trim(),
    learningPattern: input.learningPattern,
    patternLabel: patternMeta.label,
    durationWeeks: weeks,
    sessionsPerWeek: perWeek,
    totalSessions,
    targetAccuracy: targetAcc,
    minPracticeCount: minPractice,
    classroomName: input.classroomName || 'Semua Kelas Jenjang Terpilih',
    schedule,
    groups,
    assessmentParameters,
    rubricScale,
    rkhList,
    homeGuideSummary,
  };
}

export function generateAutoStudentRapors(params: {
  pkg: GeneratedCurriculumPackage;
  students: NonNullable<AutoCurriculumInput['students']>;
  curriculumUnits: ResolvedCurriculumUnit[];
}): AutoStudentRaporRow[] {
  const { pkg, students, curriculumUnits } = params;
  const levelUnits = curriculumUnits.filter(
    (u) => u.educationLevel === pkg.educationLevel && u.isEnabled,
  );
  const activeUnits = levelUnits.length ? levelUnits.slice(0, 5) : curriculumUnits.slice(0, 4);

  return students.map((st) => {
    const acc =
      st.total_attempts > 0 ? Math.round((st.correct_attempts / st.total_attempts) * 100) : 0;
    const band =
      pkg.rubricScale.find((b) => acc >= b.minScore && acc <= b.maxScore) ??
      pkg.rubricScale[pkg.rubricScale.length - 1];
    const isTuntas = st.total_attempts > 0 && acc >= pkg.targetAccuracy;
    const groupAssigned: 'A' | 'B' | 'C' =
      acc >= pkg.targetAccuracy + 10 ? 'A' : acc >= pkg.targetAccuracy ? 'B' : 'C';

    const unitScores = activeUnits.map((u, idx) => {
      // Derive consistent per-unit visual estimate anchored on student's real progress + unit difficulty
      const base = st.total_attempts > 0 ? acc : 0;
      const offset = idx === 0 ? 4 : idx === activeUnits.length - 1 ? -4 : 0;
      const est = st.total_attempts > 0 ? Math.max(0, Math.min(100, base + offset)) : 0;
      return {
        unitCode: u.unitCode,
        title: u.title,
        targetPct: u.unitCode === pkg.unitCode ? pkg.targetAccuracy : u.targetAccuracy,
        estimatedScore: est,
        status:
          st.total_attempts === 0
            ? 'Belum Latihan'
            : est >= (u.unitCode === pkg.unitCode ? pkg.targetAccuracy : u.targetAccuracy)
              ? 'Tuntas'
              : 'Perlu Penguatan',
      };
    });

    const autoNarrative =
      st.total_attempts === 0
        ? `Ananda ${st.name} terdaftar pada program "${pkg.title}" (${pkg.faseLabel} · ${pkg.gradeLabel}). Data latihan di Aplikasi APK HP belum masuk; disarankan memulai sesi perdana bersama Kak Nara (Kelompok ${groupAssigned}).`
        : `Berdasarkan hasil evaluasi pada kurikulum "${pkg.title}" (${pkg.faseLabel} · ${pkg.gradeLabel}), ananda ${st.name} menyelesaikan ${st.correct_attempts}/${st.total_attempts} soal latihan dengan akurasi ${acc}% (KKM ${pkg.targetAccuracy}%) dan masuk kategori ${band.code} (${band.label}). ${band.descriptionTemplate}`;

    const homeRecommendation =
      groupAssigned === 'A'
        ? `Pertahankan prestasi ananda ${st.name}! Orang tua dapat mengajak ananda mencoba variasi soal lebih cepat atau menjadi tutor sebaya di rumah.`
        : groupAssigned === 'B'
          ? `Capaian ananda ${st.name} sudah tuntas sesuai target. Ulangi ${pkg.minPracticeCount} soal setiap 2 hari di Aplikasi APK HP agar semakin lancar.`
          : pkg.homeGuideSummary;

    return {
      studentKey: st.key,
      studentName: st.name,
      nisn: st.nisn,
      classroomCode: st.classroom_code,
      educationLevel: st.education_level,
      guardianName: st.guardian_name,
      guardianPhone: st.guardian_phone,
      totalAttempts: st.total_attempts,
      correctAttempts: st.correct_attempts,
      accuracyPct: acc,
      avgSec: st.avg_ms > 0 ? `${(st.avg_ms / 1000).toFixed(1)} dtk` : '—',
      kkmTarget: pkg.targetAccuracy,
      isTuntas,
      rubricCode: band.code,
      rubricLabel: band.label,
      groupAssigned,
      unitScores,
      autoNarrative,
      homeRecommendation,
    };
  });
}

const AUTOGEN_KEY_PREFIX = 'jrm_school_autogen_pkg_';

export function saveGeneratedCurriculumPackage(
  licenseKey: string,
  pkg: GeneratedCurriculumPackage,
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${AUTOGEN_KEY_PREFIX}${licenseKey}`, JSON.stringify(pkg));
  } catch {
    // ignore storage errors
  }
}

export function loadGeneratedCurriculumPackage(
  licenseKey: string,
): GeneratedCurriculumPackage | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${AUTOGEN_KEY_PREFIX}${licenseKey}`);
    return raw ? (JSON.parse(raw) as GeneratedCurriculumPackage) : null;
  } catch {
    return null;
  }
}
