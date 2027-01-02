import { supabase } from './supabaseClient';

export type WebsiteSectionType =
  | 'hero'
  | 'spotlight'
  | 'audience_card'
  | 'gallery_item'
  | 'faq'
  | 'banner'
  | 'cta_footer';

export interface WebsiteSection {
  id: string;
  section_key: string;
  section_type: WebsiteSectionType;
  badge: string;
  title: string;
  subtitle: string;
  body: string;
  cta_label: string;
  cta_path: string;
  accent_color: string;
  metadata: Record<string, unknown>;
  sort_order: number;
  is_published: boolean;
  updated_at?: string;
}

export interface WebsiteInquiry {
  id: string;
  inquiry_type: 'newsletter' | 'school_demo' | 'general_contact';
  sender_name: string;
  sender_email: string;
  organization: string;
  message: string;
  status: 'New' | 'Contacted' | 'Converted_CRM' | 'Archived';
  created_at: string;
}

export const DEFAULT_WEBSITE_SECTIONS: WebsiteSection[] = [
  {
    id: 'sec-hero-main',
    section_key: 'hero-main',
    section_type: 'hero',
    badge: 'Kurikulum Merdeka · Tangan 3D & AI Pendamping',
    title: 'Berhitung Jari 3D untuk Semua',
    subtitle: 'PAUD · SD · SMP · SMA · Umum & Sekolah',
    body: 'Kenali cara baru belajar matematika menggunakan model tangan 3D anatomis interaktif dan suara lembut Kak Nara. Didesain menarik untuk pelajar mandiri, keluarga, hingga paket lengkap Dashboard Sekolah + Aplikasi User (APK) bagi sekolah mitra.',
    cta_label: 'Minta Installer APK & Trial',
    cta_path: '#kontak',
    accent_color: '#d54ab6',
    metadata: {
      pricingCtaLabel: 'Lihat Paket Harga',
      pricingCtaPath: '#harga',
    },
    sort_order: 1,
    is_published: true,
  },
  {
    id: 'sec-aud-pub',
    section_key: 'audience-public',
    section_type: 'audience_card',
    badge: 'Aplikasi User (APK Khusus HP)',
    title: 'Pelajar & Anak (PAUD – SMA)',
    subtitle: 'Materi Terstruktur Sesuai Jenjang',
    body: 'Belajar konsep hitung jari 3D dengan suara ramah Kak Nara & panduan visual langkah demi langkah Kak Raka di Aplikasi APK HP sesuai jenjang anak.',
    cta_label: 'Minta Installer APK →',
    cta_path: '#kontak',
    accent_color: '#c14000',
    metadata: { iconName: 'student' },
    sort_order: 10,
    is_published: true,
  },
  {
    id: 'sec-aud-pers',
    section_key: 'audience-personal',
    section_type: 'audience_card',
    badge: 'Lisensi Mandiri & Keluarga (APK)',
    title: 'Orang Tua & Pembelajar Umum',
    subtitle: 'Pantau Akurasi & Progres Cloud',
    body: 'Dapatkan installer Aplikasi User (APK) sesuai kebutuhan keluarga, akses penuh AI Tutor tanya soal bebas, serta laporan akurasi belajar anak.',
    cta_label: 'Lihat Paket Personal →',
    cta_path: '#harga',
    accent_color: '#009988',
    metadata: { iconName: 'family' },
    sort_order: 11,
    is_published: true,
  },
  {
    id: 'sec-aud-sch',
    section_key: 'audience-school',
    section_type: 'audience_card',
    badge: 'Dashboard Sekolah + Aplikasi User APK',
    title: 'Sekolah & Yayasan Mitra',
    subtitle: 'Kurikulum Kelas, KKM & Rapor A4',
    body: 'Paket institusi terpadu mencakup Dashboard Manajemen Sekolah (kelas, guru, KKM, rapor kop surat A4) sekaligus installer Aplikasi User (APK) untuk siswa.',
    cta_label: 'Lihat Paket Sekolah →',
    cta_path: '#harga',
    accent_color: '#ffa500',
    metadata: { iconName: 'school' },
    sort_order: 12,
    is_published: true,
  },
  {
    id: 'sec-spotlight',
    section_key: 'spotlight-studio',
    section_type: 'spotlight',
    badge: 'Pratinjau Teknologi 3D & Suara Alami',
    title: 'Belajar Berhitung Tanpa Rasa Cemas',
    subtitle: 'Model Tangan 3D + Audio Studio Neural',
    body: 'Di dalam Aplikasi User (APK HP) Jarimatika 3D, Kak Nara terlebih dahulu menyapa siswa dengan namanya secara tenang sebelum Kak Raka memandu gerakan ruas jari langkah demi langkah. Coba putar contoh pose 3D di samping.',
    cta_label: 'Minta Installer APK & Demo',
    cta_path: '#kontak',
    accent_color: '#009988',
    metadata: {},
    sort_order: 20,
    is_published: true,
  },
  {
    id: 'sec-gal-1',
    section_key: 'gallery-mul',
    section_type: 'gallery_item',
    badge: 'TEKNOLOGI 3D',
    title: 'Perkalian & Hitung Jari 3D',
    subtitle: 'Visualisasi dua tangan anatomis ber-rig halus',
    body: 'Trik ikonik Jarimatika untuk penjumlahan, pengurangan, pembagian, hingga perkalian puluhan diperagakan langsung oleh tangan 3D di dalam Aplikasi User (APK HP).',
    cta_label: 'Minta Installer APK & Demo →',
    cta_path: '#kontak',
    accent_color: '#c14000',
    metadata: { row: 'top', demoIndex: 0, formula: 'Tersedia di Aplikasi User (APK HP)' },
    sort_order: 30,
    is_published: true,
  },
  {
    id: 'sec-gal-2',
    section_key: 'gallery-count',
    section_type: 'gallery_item',
    badge: '5 JENJANG PENDIDIKAN',
    title: 'Kurikulum PAUD, SD, SMP, SMA & Umum',
    subtitle: 'Materi bertahap sesuai fase Kurikulum Merdeka',
    body: 'Setiap lisensi APK otomatis disesuaikan jenjang yang dibutuhkan: mulai mengenal angka 1–100 di PAUD/SD, aljabar SMP, hingga trigonometri & kalkulus SMA.',
    cta_label: 'Minta Installer APK & Demo →',
    cta_path: '#kontak',
    accent_color: '#009988',
    metadata: { row: 'top', demoIndex: 1, formula: 'Disesuaikan Kebutuhan Paket' },
    sort_order: 31,
    is_published: true,
  },
  {
    id: 'sec-gal-3',
    section_key: 'gallery-add',
    section_type: 'gallery_item',
    badge: 'AI TUTOR BEBAS',
    title: 'Tanya Soal & Simulasi Otomatis',
    subtitle: 'Ketik soal matematika langsung di Aplikasi APK',
    body: 'Siswa dapat menuliskan pertanyaan soal secara bebas di AI Companion dan langsung menyaksikan peragaan jari 3D langkah demi langkah di HP.',
    cta_label: 'Minta Installer APK & Demo →',
    cta_path: '#kontak',
    accent_color: '#ffa500',
    metadata: { row: 'top', demoIndex: 2, formula: 'Eksklusif di Aplikasi User (APK HP)' },
    sort_order: 32,
    is_published: true,
  },
  {
    id: 'sec-gal-4',
    section_key: 'gallery-voice',
    section_type: 'gallery_item',
    badge: 'SUARA PEMANDU',
    title: 'Panduan Suara Kak Nara & Kak Raka',
    subtitle: 'Narasi bahasa Indonesia alami selaras gerakan 3D',
    body: 'Suara hangat Kak Nara menyapa nama siswa dan suara tegas Kak Raka memandu gerakan tangan dengan pilihan tempo pelan, kalem, atau normal.',
    cta_label: 'Minta Installer APK & Demo →',
    cta_path: '#kontak',
    accent_color: '#d54ab6',
    metadata: { row: 'bottom', demoIndex: 0, formula: 'Sapaan Nama · Tempo Nyaman' },
    sort_order: 33,
    is_published: true,
  },
  {
    id: 'sec-gal-5',
    section_key: 'gallery-practice',
    section_type: 'gallery_item',
    badge: 'LATIHAN ADAPTIF',
    title: 'Kuis Interaktif & Diagnosis Kesalahan',
    subtitle: 'Pembahasan 3D otomatis setiap jawaban',
    body: 'Di dalam Aplikasi APK HP, siswa dapat mengerjakan kuis interaktif dengan jari 3D, mendapatkan analisis kesalahan otomatis, dan trik cepat mengingat.',
    cta_label: 'Minta Installer APK & Demo →',
    cta_path: '#kontak',
    accent_color: '#009988',
    metadata: { row: 'bottom', demoIndex: 3, formula: 'Fitur Aplikasi User (APK HP)' },
    sort_order: 34,
    is_published: true,
  },
  {
    id: 'sec-gal-6',
    section_key: 'gallery-full',
    section_type: 'gallery_item',
    badge: 'PROGRES CLOUD',
    title: 'Pantau Nilai & Akurasi Real-Time',
    subtitle: 'Tersinkron ke Dashboard Sekolah & Orang Tua',
    body: 'Setiap latihan di Aplikasi APK HP tercatat otomatis ke cloud agar perkembangan akurasi siswa tampil real-time di Dashboard Sekolah.',
    cta_label: 'Minta Installer APK & Demo →',
    cta_path: '#kontak',
    accent_color: '#c14000',
    metadata: { row: 'bottom', demoIndex: 1, formula: 'Sinkronisasi APK → Dashboard' },
    sort_order: 35,
    is_published: true,
  },
  {
    id: 'sec-gal-7',
    section_key: 'gallery-sim',
    section_type: 'gallery_item',
    badge: 'PAKET SEKOLAH',
    title: 'Dashboard Sekolah + Aplikasi APK + Rapor A4',
    subtitle: 'Paket lengkap untuk sekolah & yayasan mitra',
    body: 'Klien sekolah mendapatkan Dashboard Sekolah terintegrasi (data siswa, guru, standar KKM, kop surat & rapor A4) bersama installer Aplikasi User (APK) untuk HP.',
    cta_label: 'Lihat Paket Sekolah →',
    cta_path: '#harga',
    accent_color: '#ffa500',
    metadata: { row: 'bottom', demoIndex: 0, formula: 'Dashboard Sekolah + APK User' },
    sort_order: 36,
    is_published: true,
  },
  {
    id: 'sec-faq-1',
    section_key: 'faq-1',
    section_type: 'faq',
    badge: 'Metode',
    title: 'Apakah semua materi di Jarimatika 3D memakai rumus asli Jarimatika?',
    subtitle: '',
    body: 'Kami menjaga kejujuran metode secara ketat. Berhitung 1–100, penjumlahan, pengurangan, perkalian 6–10/11–15/16–20, perkalian kelas 21–100, serta pembagian memakai metode Jarimatika Indonesia teruji. Trik 5 Jari Trigonometri & Jari Biner adalah metode jari internasional terverifikasi, sementara Aljabar, Sudut, dan Kalkulus diberi label jelas sebagai Visualisasi Jari Kurikulum Merdeka untuk membantu pemahaman siswa.',
    cta_label: '',
    cta_path: '',
    accent_color: '#009988',
    metadata: {},
    sort_order: 40,
    is_published: true,
  },
  {
    id: 'sec-faq-2',
    section_key: 'faq-2',
    section_type: 'faq',
    badge: 'Suara AI',
    title: 'Bagaimana peran Kak Nara dan Kak Raka saat anak belajar?',
    subtitle: '',
    body: 'Saat masuk aplikasi, Kak Nara menyapa pengguna dengan namanya secara hangat terlebih dahulu. Setelah siap, Kak Raka memandu pose jari 3D langkah demi langkah selaras antara gerakan tangan dan suara.',
    cta_label: '',
    cta_path: '',
    accent_color: '#d54ab6',
    metadata: {},
    sort_order: 41,
    is_published: true,
  },
  {
    id: 'sec-faq-3',
    section_key: 'faq-3',
    section_type: 'faq',
    badge: 'Akses',
    title: 'Bagaimana cara mendapatkan Aplikasi User Jarimatika 3D?',
    subtitle: '',
    body: 'Website ini khusus menampilkan informasi umum program, 1 demo tangan 3D interaktif, dan pilihan paket. Aplikasi User hanya berbentuk installer APK khusus untuk HP agar pengalaman belajar anak optimal. Hubungi tim kami melalui formulir di bawah untuk memperoleh file installer APK sesuai kebutuhan Anda.',
    cta_label: '',
    cta_path: '',
    accent_color: '#ffa500',
    metadata: {},
    sort_order: 42,
    is_published: true,
  },
  {
    id: 'sec-faq-4',
    section_key: 'faq-4',
    section_type: 'faq',
    badge: 'Sekolah',
    title: 'Apa saja yang didapatkan oleh klien Sekolah saat berlangganan atau uji coba?',
    subtitle: '',
    body: 'Klien sekolah mendapatkan paket terpadu: Portal Dashboard Sekolah (manajemen kelas, guru, siswa, standar KKM, kop surat & cetak rapor PDF A4) sekaligus installer Aplikasi User (APK HP) untuk perangkat siswa & guru. Hubungi tim kami di form kontak untuk paket Trial Sekolah maupun pengadaan BOS.',
    cta_label: '',
    cta_path: '',
    accent_color: '#009988',
    metadata: {},
    sort_order: 43,
    is_published: true,
  },
  {
    id: 'sec-footer',
    section_key: 'footer-contact',
    section_type: 'cta_footer',
    badge: 'Kontak Resmi',
    title: 'Jarimatika 3D Indonesia',
    subtitle: 'hello@jarimatika3d.id',
    body: 'Platform pembelajaran matematika jari 3D Kurikulum Merdeka untuk PAUD, SD, SMP, SMA, Umum, serta manajemen kelas sekolah terintegrasi.',
    cta_label: 'Konsultasi Sekolah',
    cta_path: '#kontak',
    accent_color: '#d54ab6',
    metadata: {},
    sort_order: 99,
    is_published: true,
  },
];

export async function fetchPublishedWebsiteSections(): Promise<WebsiteSection[]> {
  try {
    const { data, error } = await supabase
      .from('cms_website_sections')
      .select('*')
      .eq('is_published', true)
      .order('sort_order', { ascending: true });
    if (error || !data?.length) return DEFAULT_WEBSITE_SECTIONS;
    return data as WebsiteSection[];
  } catch {
    return DEFAULT_WEBSITE_SECTIONS;
  }
}

export async function fetchAllWebsiteSectionsAdmin(): Promise<WebsiteSection[]> {
  try {
    const { data, error } = await supabase
      .from('cms_website_sections')
      .select('*')
      .order('sort_order', { ascending: true });
    if (error || !data?.length) return DEFAULT_WEBSITE_SECTIONS;
    return data as WebsiteSection[];
  } catch {
    return DEFAULT_WEBSITE_SECTIONS;
  }
}

export async function upsertWebsiteSection(
  section: Omit<WebsiteSection, 'id' | 'updated_at'> & { id?: string },
): Promise<WebsiteSection> {
  const payload = {
    section_key: section.section_key.trim(),
    section_type: section.section_type,
    badge: section.badge.trim(),
    title: section.title.trim(),
    subtitle: section.subtitle.trim(),
    body: section.body.trim(),
    cta_label: section.cta_label.trim(),
    cta_path: section.cta_path.trim(),
    accent_color: section.accent_color || '#009988',
    metadata: section.metadata ?? {},
    sort_order: Number(section.sort_order) || 1,
    is_published: section.is_published,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('cms_website_sections')
    .upsert(payload, { onConflict: 'section_key' })
    .select()
    .single();
  if (error) throw error;
  return data as WebsiteSection;
}

export async function deleteWebsiteSection(id: string): Promise<void> {
  const { error } = await supabase.from('cms_website_sections').delete().eq('id', id);
  if (error) throw error;
}

export async function submitWebsiteInquiry(params: {
  inquiryType: 'newsletter' | 'school_demo' | 'general_contact';
  senderName?: string;
  senderEmail: string;
  organization?: string;
  message?: string;
}): Promise<void> {
  const { error } = await supabase.from('website_inquiries').insert({
    inquiry_type: params.inquiryType,
    sender_name: (params.senderName ?? '').trim(),
    sender_email: params.senderEmail.trim(),
    organization: (params.organization ?? '').trim(),
    message: (params.message ?? '').trim(),
    status: 'New',
  });
  if (error) throw error;
}

export async function fetchWebsiteInquiriesAdmin(): Promise<WebsiteInquiry[]> {
  try {
    const { data, error } = await supabase
      .from('website_inquiries')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200);
    if (error || !data) return [];
    return data as WebsiteInquiry[];
  } catch {
    return [];
  }
}

export async function updateWebsiteInquiryStatus(
  id: string,
  status: WebsiteInquiry['status'],
): Promise<void> {
  const { error } = await supabase
    .from('website_inquiries')
    .update({ status })
    .eq('id', id);
  if (error) throw error;
}
