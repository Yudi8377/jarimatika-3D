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
    body: 'Kenali cara baru belajar matematika menggunakan model tangan 3D anatomis interaktif dan suara lembut Kak Nara. Didesain menarik untuk pelajar mandiri, keluarga, hingga manajemen kelas sekolah mitra.',
    cta_label: 'Daftar Trial Gratis 14 Hari',
    cta_path: '/auth?mode=signup',
    accent_color: '#d54ab6',
    metadata: {
      secondaryCtaLabel: 'Masuk Aplikasi User',
      secondaryCtaPath: '/auth',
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
    badge: 'Aplikasi Belajar Interaktif',
    title: 'Pelajar & Anak (PAUD – SMA)',
    subtitle: 'Materi Terstruktur Sesuai Jenjang',
    body: 'Belajar konsep hitung jari 3D dengan suara ramah Kak Nara & panduan visual langkah demi langkah Kak Raka tepat sesuai jenjang pendidikan anak.',
    cta_label: 'Coba Trial 14 Hari →',
    cta_path: '/auth?mode=signup',
    accent_color: '#c14000',
    metadata: { emoji: '🎓' },
    sort_order: 10,
    is_published: true,
  },
  {
    id: 'sec-aud-pers',
    section_key: 'audience-personal',
    section_type: 'audience_card',
    badge: 'Akun Mandiri & Keluarga',
    title: 'Orang Tua & Pembelajar Umum',
    subtitle: 'Pantau Akurasi & Progres Cloud',
    body: 'Akses seluruh materi berhitung cepat dari dasar hingga lanjutan, AI Tutor tanya soal bebas, serta laporan riwayat latihan anak lintas perangkat.',
    cta_label: 'Lihat Paket Personal →',
    cta_path: '#harga',
    accent_color: '#009988',
    metadata: { emoji: '👪' },
    sort_order: 11,
    is_published: true,
  },
  {
    id: 'sec-aud-sch',
    section_key: 'audience-school',
    section_type: 'audience_card',
    badge: 'Edisi Manajemen Sekolah',
    title: 'Sekolah & Yayasan Mitra',
    subtitle: 'Kurikulum Kelas, KKM & Rapor A4',
    body: 'Kelola ruang kelas, akun guru & wali murid, standar ketuntasan KKM sekolah, materi berjenjang sesuai paket, serta cetak rapor resmi berkop surat.',
    cta_label: 'Lihat Paket Sekolah →',
    cta_path: '#harga',
    accent_color: '#ffa500',
    metadata: { emoji: '🏫' },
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
    body: 'Di dalam aplikasi Jarimatika 3D, Kak Nara terlebih dahulu menyapa siswa dengan namanya secara tenang sebelum Kak Raka memandu gerakan ruas jari langkah demi langkah. Coba putar contoh pose 3D di samping.',
    cta_label: 'Daftar Trial 14 Hari',
    cta_path: '/auth?mode=signup',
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
    body: 'Trik ikonik Jarimatika untuk penjumlahan, pengurangan, pembagian, hingga perkalian puluhan diperagakan langsung oleh tangan 3D di dalam aplikasi.',
    cta_label: 'Coba Gratis 14 Hari di Aplikasi →',
    cta_path: '/auth?mode=signup',
    accent_color: '#c14000',
    metadata: { row: 'top', demoIndex: 0, formula: 'Tersedia Lengkap di Aplikasi User' },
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
    body: 'Setiap akun otomatis fokus pada jenjang yang dipilih: mulai mengenal angka 1–100 di PAUD/SD, aljabar & bilangan bulat SMP, hingga trigonometri & kalkulus SMA.',
    cta_label: 'Coba Gratis 14 Hari di Aplikasi →',
    cta_path: '/auth?mode=signup',
    accent_color: '#009988',
    metadata: { row: 'top', demoIndex: 1, formula: 'Terbuka via Trial & Langganan' },
    sort_order: 31,
    is_published: true,
  },
  {
    id: 'sec-gal-3',
    section_key: 'gallery-add',
    section_type: 'gallery_item',
    badge: 'AI TUTOR BEBAS',
    title: 'Tanya Soal & Simulasi Otomatis',
    subtitle: 'Ketik soal matematika langsung di aplikasi',
    body: 'Siswa dapat menuliskan pertanyaan soal secara bebas di AI Companion dan langsung menyaksikan peragaan jari 3D langkah demi langkah.',
    cta_label: 'Coba Gratis 14 Hari di Aplikasi →',
    cta_path: '/auth?mode=signup',
    accent_color: '#ffa500',
    metadata: { row: 'top', demoIndex: 2, formula: 'Eksklusif di Aplikasi Jarimatika 3D' },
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
    body: 'Suara hangat yang menyapa nama siswa dan memandu gerakan tangan dengan pilihan tempo pelan, kalem, atau normal.',
    cta_label: 'Coba Gratis 14 Hari di Aplikasi →',
    cta_path: '/auth?mode=signup',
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
    body: 'Di dalam aplikasi, siswa dapat mengerjakan kuis interaktif dengan jari 3D, mendapatkan analisis kesalahan otomatis, dan trik cepat mengingat.',
    cta_label: 'Coba Gratis 14 Hari di Aplikasi →',
    cta_path: '/auth?mode=signup',
    accent_color: '#009988',
    metadata: { row: 'bottom', demoIndex: 3, formula: 'Fitur Aplikasi User' },
    sort_order: 34,
    is_published: true,
  },
  {
    id: 'sec-gal-6',
    section_key: 'gallery-full',
    section_type: 'gallery_item',
    badge: 'PROGRES CLOUD',
    title: 'Pantau Nilai & Akurasi Real-Time',
    subtitle: 'Tersimpan aman untuk siswa, orang tua & guru',
    body: 'Setiap latihan di aplikasi tercatat otomatis ke cloud agar perkembangan akurasi dan topik yang perlu pendampingan langsung terlihat.',
    cta_label: 'Coba Gratis 14 Hari di Aplikasi →',
    cta_path: '/auth?mode=signup',
    accent_color: '#c14000',
    metadata: { row: 'bottom', demoIndex: 1, formula: 'Sinkronisasi Lintas Perangkat' },
    sort_order: 35,
    is_published: true,
  },
  {
    id: 'sec-gal-7',
    section_key: 'gallery-sim',
    section_type: 'gallery_item',
    badge: 'EDISI SEKOLAH',
    title: 'Manajemen Kelas & Rapor PDF A4',
    subtitle: 'Khusus sekolah & yayasan mitra berlangganan',
    body: 'Portal terpadu bagi sekolah mitra untuk mengelola data siswa, guru, standar KKM, kop surat resmi, dan cetak rapor siswa.',
    cta_label: 'Lihat Paket Sekolah →',
    cta_path: '#harga',
    accent_color: '#ffa500',
    metadata: { row: 'bottom', demoIndex: 0, formula: 'Kelas · Guru · Rapor Resmi A4' },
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
    title: 'Bagaimana cara mulai mencoba atau memakai Aplikasi Jarimatika 3D?',
    subtitle: '',
    body: 'Website ini menampilkan informasi umum program, 1 pratinjau demo tangan 3D, dan pilihan paket. Untuk menggunakan seluruh studio belajar interaktif, latihan adaptif, AI Tutor, dan pelacakan progres, cukup daftar akun dan aktifkan Trial Gratis 14 Hari di dalam Aplikasi Jarimatika 3D.',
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
    title: 'Apakah sekolah bisa mencoba dulu sebelum berlangganan?',
    subtitle: '',
    body: 'Ya! Tersedia paket Trial Sekolah gratis untuk 30 kursi serta paket Sekolah BOS-Friendly mulai Rp 7.500/kursi/bulan atau Paket Flat Rp 12 juta/tahun untuk 160 kursi (150 siswa + 10 guru). Hubungi tim kami melalui form kontak atau daftar akun sekolah untuk mulai uji coba.',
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
