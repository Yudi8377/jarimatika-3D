import { supabase } from './supabaseClient';

export interface CMSMenu {
  id: string;
  slug: string;
  label: string;
  path: string;
  icon: string;
  allowed_roles: string[];
  allowed_levels: string[];
  sort_order: number;
  is_active: boolean;
}

export interface CMSFeatureFlag {
  id: string;
  feature_key: string;
  name: string;
  description: string;
  category: string;
  enabled: boolean;
  allowed_roles: string[];
  allowed_levels: string[];
}

export interface SoftwareRelease {
  id: string;
  version: string;
  channel: 'stable' | 'beta' | 'enterprise';
  title: string;
  changelog: string[];
  rollout_percent: number;
  is_mandatory: boolean;
  status: 'Published' | 'Staged' | 'Archived';
  released_at: string;
}

export const DEFAULT_CMS_MENUS: CMSMenu[] = [
  {
    id: 'menu-home',
    slug: 'home',
    label: 'Beranda',
    path: '/',
    icon: '🏠',
    allowed_roles: ['guest', 'student', 'parent', 'general', 'teacher', 'school_admin'],
    allowed_levels: ['paud', 'sd', 'smp', 'sma', 'umum'],
    sort_order: 1,
    is_active: true,
  },
  {
    id: 'menu-learn',
    slug: 'learn',
    label: 'Belajar',
    path: '/learn',
    icon: '🖐️',
    allowed_roles: ['guest', 'student', 'parent', 'general', 'teacher', 'school_admin'],
    allowed_levels: ['paud', 'sd', 'smp', 'sma', 'umum'],
    sort_order: 2,
    is_active: true,
  },
  {
    id: 'menu-practice',
    slug: 'practice',
    label: 'Latihan',
    path: '/practice',
    icon: '🎯',
    allowed_roles: ['guest', 'student', 'parent', 'general', 'teacher', 'school_admin'],
    allowed_levels: ['paud', 'sd', 'smp', 'sma', 'umum'],
    sort_order: 3,
    is_active: true,
  },
  {
    id: 'menu-profile',
    slug: 'profile',
    label: 'Progres',
    path: '/profile',
    icon: '📊',
    allowed_roles: ['student', 'parent', 'general', 'teacher', 'school_admin'],
    allowed_levels: ['paud', 'sd', 'smp', 'sma', 'umum'],
    sort_order: 4,
    is_active: true,
  },
  {
    id: 'menu-school-panel',
    slug: 'school-panel',
    label: 'Portal SIM Sekolah',
    path: '/school',
    icon: '🏫',
    allowed_roles: ['teacher', 'school_admin', 'enterprise_admin'],
    allowed_levels: ['paud', 'sd', 'smp', 'sma', 'umum'],
    sort_order: 5,
    is_active: true,
  },
  {
    id: 'menu-school-portal',
    slug: 'school-portal',
    label: 'Portal Sekolah',
    path: '/school-portal',
    icon: '📑',
    allowed_roles: ['teacher', 'school_admin', 'enterprise_admin'],
    allowed_levels: ['paud', 'sd', 'smp', 'sma', 'umum'],
    sort_order: 6,
    is_active: false,
  },
];

export const DEFAULT_CMS_FEATURES: CMSFeatureFlag[] = [
  {
    id: 'feat-1',
    feature_key: 'webgl_3d_hands',
    name: 'Tangan 3D Anatomis WebGL',
    description: 'Render tangan manusia 3D ber-rig skeletal dengan tekstur kulit & kuku realistis.',
    category: '3D Engine',
    enabled: true,
    allowed_roles: ['guest', 'student', 'parent', 'general', 'teacher', 'school_admin'],
    allowed_levels: ['paud', 'sd', 'smp', 'sma', 'umum'],
  },
  {
    id: 'feat-2',
    feature_key: 'ai_companion_studio',
    name: 'AI Companion Kak Nara & Raka',
    description: 'Suara studio neural bahasa Indonesia alami dengan jeda tenang & dukungan belajar.',
    category: 'AI & Suara',
    enabled: true,
    allowed_roles: ['guest', 'student', 'parent', 'general', 'teacher', 'school_admin'],
    allowed_levels: ['paud', 'sd', 'smp', 'sma', 'umum'],
  },
  {
    id: 'feat-3',
    feature_key: 'ai_cloud_tts',
    name: 'Cloud Neural TTS & LLM Dinamis',
    description: 'Penjelasan AI adaptif real-time melalui Supabase Edge Function.',
    category: 'AI & Suara',
    enabled: true,
    allowed_roles: ['student', 'parent', 'general', 'teacher', 'school_admin'],
    allowed_levels: ['smp', 'sma', 'umum'],
  },
  {
    id: 'feat-4',
    feature_key: 'curriculum_updater',
    name: 'Agen Pembaru Kurikulum',
    description: 'Penambahan operasi matematika terbaru ke jenjang Kurikulum Merdeka.',
    category: 'Kurikulum',
    enabled: true,
    allowed_roles: ['teacher', 'school_admin', 'parent', 'general', 'student'],
    allowed_levels: ['sd', 'smp', 'sma', 'umum'],
  },
  {
    id: 'feat-5',
    feature_key: 'parent_analytics',
    name: 'Dasbor Progres Siswa & Orang Tua',
    description: 'Pelacakan ketepatan & kecepatan jawaban tersimpan ke profil pengguna.',
    category: 'Analitik',
    enabled: true,
    allowed_roles: ['student', 'parent', 'general', 'teacher', 'school_admin'],
    allowed_levels: ['paud', 'sd', 'smp', 'sma', 'umum'],
  },
];

export const DEFAULT_RELEASES: SoftwareRelease[] = [
  {
    id: 'rel-250',
    version: 'v2.5.0',
    channel: 'stable',
    title: 'Peran Umum, Panel Guru & Operator Sekolah, serta Paket Harga Baru',
    changelog: [
      'Menambahkan peran Pengguna Umum / Dewasa pada jalur User Personal',
      'Panel Kelas Guru & Panel Lisensi Operator Sekolah terintegrasi di APK',
      'Penyesuaian paket harga premium & Paket Sekolah Flat 160 kursi',
    ],
    rollout_percent: 100,
    is_mandatory: false,
    status: 'Published',
    released_at: '2026-12-30T03:00:00Z',
  },
  {
    id: 'rel-240',
    version: 'v2.4.0',
    channel: 'stable',
    title: 'Gerbang Akun Sekolah/Gmail & Paket Harga Berjenjang',
    changelog: [
      'Gerbang Sign Up / Sign In Gmail & Akun Sekolah dengan View Password & Lupa Password',
      'Paket Harga per jenjang PAUD–SMA serta pembayaran BCA, SeaBank, GoPay/QRIS',
      'Tangan 3D skeletal realistis bertekstur kulit & kuku',
    ],
    rollout_percent: 100,
    is_mandatory: false,
    status: 'Published',
    released_at: '2026-12-29T09:00:00Z',
  },
  {
    id: 'rel-235',
    version: 'v2.3.5',
    channel: 'stable',
    title: 'Kurikulum Merdeka Fase Fondasi–F + WebXR Hand Rigging',
    changelog: [
      'Upgrade tangan 3D anatomis skeletal dengan RoomEnvironment studio',
      '5 operasi dinamis AI & 15 klip suara studio Kak Nara dan Kak Raka',
    ],
    rollout_percent: 100,
    is_mandatory: false,
    status: 'Archived',
    released_at: '2026-12-20T09:00:00Z',
  },
];

export async function fetchPublicCMSConfig(): Promise<{
  menus: CMSMenu[];
  features: CMSFeatureFlag[];
  releases: SoftwareRelease[];
}> {
  try {
    const [mRes, fRes, rRes] = await Promise.all([
      supabase.from('cms_menus').select('*').order('sort_order', { ascending: true }),
      supabase.from('cms_features').select('*').order('feature_key', { ascending: true }),
      supabase.from('software_releases').select('*').order('released_at', { ascending: false }),
    ]);

    const rawMenus = !mRes.error && mRes.data?.length ? (mRes.data as CMSMenu[]) : DEFAULT_CMS_MENUS;
    return {
      menus: rawMenus.filter((m) => m.path !== '/admin' && m.slug !== 'admin'),
      features:
        !fRes.error && fRes.data?.length ? (fRes.data as CMSFeatureFlag[]) : DEFAULT_CMS_FEATURES,
      releases: !rRes.error && rRes.data?.length ? (rRes.data as SoftwareRelease[]) : DEFAULT_RELEASES,
    };
  } catch {
    return {
      menus: DEFAULT_CMS_MENUS,
      features: DEFAULT_CMS_FEATURES,
      releases: DEFAULT_RELEASES,
    };
  }
}
