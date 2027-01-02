export type UserRole =
  | 'guest'
  | 'student'
  | 'parent'
  | 'general'
  | 'teacher'
  | 'school_admin'
  | 'enterprise_admin'
  | 'admin';

export type AccountType = 'school' | 'personal';

export type EducationLevelId = 'paud' | 'sd' | 'smp' | 'sma' | 'umum';

export interface AccountCategorySpec {
  type: AccountType;
  title: string;
  emoji: string;
  subtitle: string;
  loginMethods: string[];
  roles: Array<{
    id: Extract<UserRole, 'student' | 'parent' | 'general' | 'teacher' | 'school_admin'>;
    label: string;
    description: string;
    rights: string[];
  }>;
  highlights: string[];
}

export const APK_ACCOUNT_CATEGORIES: AccountCategorySpec[] = [
  {
    type: 'school',
    title: 'Akun Sekolah',
    emoji: '🏫',
    subtitle: 'Untuk SD, SMP, SMA, PAUD/TK, Bimbel, & Yayasan Pendidikan',
    loginMethods: ['Email Resmi Sekolah (.sch.id / .ac.id)', 'Akun Gmail Guru / Operator', 'Kode Lisensi Sekolah'],
    roles: [
      {
        id: 'student',
        label: 'Siswa Sekolah',
        description: 'Belajar & latihan terstruktur sesuai jenjang kelas dan tugas guru.',
        rights: [
          'Akses materi Kurikulum Merdeka sesuai jenjang sekolah',
          'Simpan nilai latihan & kecepatan berhitung otomatis',
          'Bimbingan Kak Nara AI & Tangan 3D interaktif',
        ],
      },
      {
        id: 'teacher',
        label: 'Guru / Tutor',
        description: 'Mengajar di kelas dengan operasi sesuai jenjang sekolah berlisensi.',
        rights: [
          'Buka materi Kurikulum Merdeka sesuai jenjang pada lisensi sekolah',
          'Tambah topik Kurikulum Merdeka terbaru via AI Updater',
          'Mode presentasi 3D & Cloud Neural TTS',
        ],
      },
      {
        id: 'school_admin',
        label: 'Admin Sekolah / Operator',
        description: 'Mengelola aktivasi kode lisensi sekolah, guru, dan kelas.',
        rights: [
          'Aktivasi & pantau kuota kursi lisensi sekolah',
          'Akses penuh materi & SIM sesuai paket jenjang sekolah',
          'Koordinasi akun siswa & guru dalam satu instansi',
        ],
      },
    ],
    highlights: [
      'Verifikasi Kode Lisensi Sekolah',
      'Dukungan Jenjang PAUD hingga SMA',
      'Progres Belajar Tersinkronisasi Cloud',
    ],
  },
  {
    type: 'personal',
    title: 'User Personal',
    emoji: '👤',
    subtitle: 'Untuk Pelajar Mandiri, Rumah Tangga, & Orang Tua / Wali',
    loginMethods: ['Akun Gmail (@gmail.com / Google)', 'Email Pribadi'],
    roles: [
      {
        id: 'student',
        label: 'Pelajar Mandiri',
        description: 'Belajar mandiri dengan tangan 3D & kuis cepat sesuai jenjang.',
        rights: [
          'Akses Belajar & Latihan sesuai jenjang yang dipilih',
          'Audio Studio Kak Nara & Kak Raka siap pakai',
          'Pelacakan akurasi & riwayat jawaban pribadi',
        ],
      },
      {
        id: 'parent',
        label: 'Orang Tua / Wali',
        description: 'Mendampingi anak belajar aman & memantau perkembangan nilai.',
        rights: [
          'Dampingi belajar anak sesuai jenjang aktif (buka multi-jenjang dengan Paket Family)',
          'Pantau laporan ketepatan & durasi latihan anak',
          'Atur tempo suara tenang & pendampingan aman bagi anak',
        ],
      },
      {
        id: 'general',
        label: 'Pengguna Umum / Dewasa',
        description: 'Mahasiswa, persiapan tes TPA/CPNS/UTBK, profesional, atau tutor privat.',
        rights: [
          'Latihan fokus materi Umum & tes cepat (atau lintas fase dengan Paket Pro)',
          'Latihan kecepatan berhitung untuk ujian TPA, CPNS, BUMN, & UTBK',
          'AI Companion Kak Nara & Kak Raka untuk tanya jawab konsep cepat',
        ],
      },
    ],
    highlights: [
      'Daftar Cepat dengan Akun Gmail',
      'Cocok untuk Pelajar, Orang Tua, & Umum/TPA',
      'Progres Tersimpan di Akun Pribadi',
    ],
  },
];

export const APK_ROLES_ONLY = [
  'student',
  'parent',
  'general',
  'teacher',
  'school_admin',
] as const;

export interface RoleMeta {
  id: UserRole;
  label: string;
  badge: string;
  emoji: string;
  summary: string;
  allowedLevels: EducationLevelId[];
  permissions: string[];
  accentClass: string;
}

export const ROLES: RoleMeta[] = [
  {
    id: 'guest',
    label: 'Pengunjung (Uji Coba)',
    badge: 'Free Trial',
    emoji: '👀',
    summary: 'Mencoba tangan 3D & latihan dasar tanpa akun.',
    allowedLevels: ['paud', 'sd', 'smp', 'sma', 'umum'],
    permissions: ['Tangan 3D WebGL/Canvas', 'Audio Studio Kak Nara & Raka', 'Preview Materi Dasar'],
    accentClass: 'border-slate-500/40 bg-slate-500/10 text-slate-200',
  },
  {
    id: 'student',
    label: 'Siswa / Pelajar',
    badge: 'Per Jenjang',
    emoji: '🎓',
    summary: 'Akses belajar & latihan interaktif sesuai jenjang + riwayat progres pribadi.',
    allowedLevels: ['paud', 'sd', 'smp', 'sma', 'umum'],
    permissions: [
      'Materi Kurikulum Merdeka sesuai jenjang',
      'Tangan 3D & AI Companion Kak Nara',
      'Simpan Riwayat & Akurasi ke Supabase',
    ],
    accentClass: 'border-amber-400/40 bg-amber-500/10 text-amber-200',
  },
  {
    id: 'parent',
    label: 'Orang Tua / Wali',
    badge: 'Family Pro',
    emoji: '👨‍👩‍👧',
    summary: 'Memantau progres anak, akurasi harian, dan membuka multi-jenjang pada Paket Family.',
    allowedLevels: ['paud', 'sd', 'smp', 'sma', 'umum'],
    permissions: [
      'Akses fokus jenjang anak (atau lintas jenjang dengan Paket Family)',
      'Laporan Progres & Kecepatan Anak',
      'Kontrol Tempo Suara & AI Companion',
    ],
    accentClass: 'border-rose-400/40 bg-rose-500/10 text-rose-200',
  },
  {
    id: 'general',
    label: 'Pengguna Umum / Dewasa',
    badge: 'Umum & TPA',
    emoji: '🌟',
    summary: 'Mahasiswa, persiapan tes CPNS/TPA/UTBK, pembelajar dewasa, atau tutor mandiri.',
    allowedLevels: ['paud', 'sd', 'smp', 'sma', 'umum'],
    permissions: [
      'Akses penuh Perkalian Cepat, Logaritma, Trigonometri & Kalkulus',
      'Latihan Kecepatan Berhitung (ms) untuk Tes TPA / CPNS / SNBT',
      'AI Companion Kak Nara & Pembaruan Modul Belajar',
    ],
    accentClass: 'border-cyan-400/40 bg-cyan-500/10 text-cyan-200',
  },
  {
    id: 'teacher',
    label: 'Guru / Tutor',
    badge: 'Pendidik',
    emoji: '👩‍🏫',
    summary: 'Mengajar di kelas sesuai jenjang lisensi sekolah dengan Cloud AI & Agen Pembaru Kurikulum.',
    allowedLevels: ['paud', 'sd', 'smp', 'sma', 'umum'],
    permissions: [
      'Akses jenjang sesuai lisensi sekolah',
      'Tambah Operasi via Agen Kurikulum AI',
      'Cloud Neural TTS & Mode Presentasi Kelas',
    ],
    accentClass: 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200',
  },
  {
    id: 'school_admin',
    label: 'Admin Sekolah / Yayasan',
    badge: 'B2B School',
    emoji: '🏫',
    summary: 'Mengelola aktivasi lisensi sekolah, guru, siswa, & kelas sesuai paket jenjang.',
    allowedLevels: ['paud', 'sd', 'smp', 'sma', 'umum'],
    permissions: [
      'Aktivasi & Verifikasi Lisensi Sekolah',
      'Koordinasi Akun Guru & Siswa',
      'Akses SIM & Kurikulum Merdeka sesuai paket',
    ],
    accentClass: 'border-violet-400/40 bg-violet-500/10 text-violet-200',
  },
];

export interface EducationTierAccess {
  levelId: EducationLevelId;
  levelName: string;
  fase: string;
  ageRange: string;
  primaryRole: string;
  unlockedOps: string;
  voiceStyle: string;
  accessScope: string;
  canUseCloudAI: string;
}

export const EDUCATION_ACCESS_MATRIX: EducationTierAccess[] = [
  {
    levelId: 'paud',
    levelName: 'PAUD / TK',
    fase: 'Fase Fondasi',
    ageRange: '4–6 tahun',
    primaryRole: 'Siswa PAUD & Orang Tua',
    unlockedOps: 'Berhitung 1–100, Tambah & Kurang Dasar (≤10)',
    voiceStyle: 'Suara lambat & sangat lembut (Kak Nara)',
    accessScope: 'Terpandu (aman untuk anak, tanpa fitur admin/billing)',
    canUseCloudAI: 'Audio Studio Terverifikasi',
  },
  {
    levelId: 'sd',
    levelName: 'SD',
    fase: 'Fase A–C',
    ageRange: '7–12 tahun',
    primaryRole: 'Siswa SD, Orang Tua, & Guru SD',
    unlockedOps: 'Simpan-Pinjam, Kali 6–10, Bagi, KPK/FPB, Pecahan, Sudut',
    voiceStyle: 'Step-by-step kalem + jingle motivasi',
    accessScope: 'Latihan terstruktur + progres tersimpan',
    canUseCloudAI: 'Studio + Opsional Guru',
  },
  {
    levelId: 'smp',
    levelName: 'SMP',
    fase: 'Fase D',
    ageRange: '13–15 tahun',
    primaryRole: 'Siswa SMP & Guru Matematika',
    unlockedOps: 'Kali 11–15 (Basis 100), Bilangan Bulat, Akar, Aljabar Linear, Sudut',
    voiceStyle: 'Tempo terukur + tanya jawab konsep',
    accessScope: 'Latihan cepat + diagnostik kelemahan',
    canUseCloudAI: 'Studio + Cloud AI (Lisensi)',
  },
  {
    levelId: 'sma',
    levelName: 'SMA',
    fase: 'Fase E–F',
    ageRange: '16–18 tahun',
    primaryRole: 'Siswa SMA & Guru Peminatan',
    unlockedOps: 'Kali 16–20 (Basis 200), Trigonometri 5 Jari 0°–90°, Logaritma, Kalkulus',
    voiceStyle: 'Penjelasan ringkas & presisi konsep',
    accessScope: 'Persiapan UTBK/SNBT + simulasi kalkulus',
    canUseCloudAI: 'Penuh (Pro / Sekolah)',
  },
  {
    levelId: 'umum',
    levelName: 'Umum & Pengajar',
    fase: 'Lintas Fase',
    ageRange: '18+ / Tutor',
    primaryRole: 'Pelajar Umum, Tutor, & Admin',
    unlockedOps: 'Seluruh 18+ operasi Kurikulum Merdeka + Modul Tambahan CMS',
    voiceStyle: 'Bebas pilih Kak Nara / Kak Raka / Cloud AI',
    accessScope: 'Akses penuh lintas jenjang & kustomisasi modul',
    canUseCloudAI: 'Penuh + Update Kurikulum AI',
  },
];

export function getRoleMeta(role: string | null | undefined): RoleMeta {
  const normalized = role === 'admin' ? 'school_admin' : role;
  return ROLES.find((r) => r.id === normalized) ?? ROLES[1];
}

export function formatIDR(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

export function isFeatureEnabled(
  features: Array<{
    feature_key: string;
    enabled: boolean;
    allowed_roles: string[];
    allowed_levels: string[];
  }>,
  key: string,
  role: string,
  levelId: string,
): boolean {
  const f = features.find((x) => x.feature_key === key);
  if (!f) return true;
  if (!f.enabled) return false;
  const roleOk = !f.allowed_roles?.length || f.allowed_roles.includes(role);
  const levelOk = !f.allowed_levels?.length || f.allowed_levels.includes(levelId);
  return roleOk && levelOk;
}
