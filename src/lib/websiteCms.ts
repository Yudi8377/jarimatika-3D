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
    title: 'Jarimatika 3D & Kak Nara AI',
    subtitle: 'selamat datang di',
    body: 'Studio edukasi hitung jari 3D interaktif — menyelaraskan gerakan tangan presisi dan panduan suara hangat Kak Nara, mulai dari pengenalan dasar gratis untuk umum hingga kurikulum lengkap akun & sekolah.',
    cta_label: 'Mulai Belajar Dasar Gratis',
    cta_path: '/learn',
    accent_color: '#d54ab6',
    metadata: {},
    sort_order: 1,
    is_published: true,
  },
  {
    id: 'sec-aud-pub',
    section_key: 'audience-public',
    section_type: 'audience_card',
    badge: 'Terbuka Tanpa Login',
    title: 'Pengunjung Umum (Gratis)',
    subtitle: 'Dasar Jarimatika 1–99 & Kali 6–10',
    body: 'Mengenal konsep dasar hitung jari Jarimatika: angka dua tangan, penjumlahan, pengurangan, dan perkalian dasar 6–10 lewat simulasi 3D interaktif.',
    cta_label: 'Coba Belajar Dasar →',
    cta_path: '/learn',
    accent_color: '#c14000',
    metadata: { emoji: '🌐' },
    sort_order: 10,
    is_published: true,
  },
  {
    id: 'sec-aud-pers',
    section_key: 'audience-personal',
    section_type: 'audience_card',
    badge: 'Aplikasi Belajar Lengkap',
    title: 'Akun Siswa & Orang Tua',
    subtitle: 'PAUD, SD, SMP, SMA & Umum',
    body: 'Materi bertahap sesuai jenjang pendidikan yang dipilih, pendamping AI interaktif, latihan adaptif, dan pencatatan progres cloud.',
    cta_label: 'Daftar Akun Belajar →',
    cta_path: '/auth?mode=signup',
    accent_color: '#009988',
    metadata: { emoji: '🎓' },
    sort_order: 11,
    is_published: true,
  },
  {
    id: 'sec-aud-sch',
    section_key: 'audience-school',
    section_type: 'audience_card',
    badge: 'Portal SIM Terpadu (/school/)',
    title: 'Sekolah & Yayasan Mitra',
    subtitle: 'Khusus Sekolah Berlangganan',
    body: 'Kelola seluruh ruang kelas, akun guru & wali murid, standar ketuntasan sekolah, kurikulum berjenjang sesuai paket, serta cetak rapor resmi berkop surat.',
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
    badge: 'Studio Belajar 3D & Suara Alami',
    title: 'Studio Belajar & Metode Jujur',
    subtitle: 'Model Tangan 3D + Audio Studio Neural',
    body: 'Saat anak masuk ke Jarimatika 3D, Kak Nara terlebih dahulu menyapa namanya secara tenang sebelum Kak Raka memperagakan gerakan ruas jari kiri dan kanan langkah demi langkah.',
    cta_label: 'Pelajari Lebih Lanjut',
    cta_path: '#kurikulum',
    accent_color: '#009988',
    metadata: {},
    sort_order: 20,
    is_published: true,
  },
  {
    id: 'sec-gal-1',
    section_key: 'gallery-mul',
    section_type: 'gallery_item',
    badge: 'DASAR · PERKALIAN',
    title: 'Perkalian Jarimatika 6–10',
    subtitle: 'Trik ikonik dua tangan dalam tampilan 3D',
    body: 'Representasi standar Jarimatika Indonesia untuk perkalian 6 sampai 10 yang mudah dipraktikkan siapa saja tanpa perlu menghafal kaku.',
    cta_label: 'Coba Praktik Belajar 3D →',
    cta_path: '/learn',
    accent_color: '#c14000',
    metadata: { row: 'top', demoIndex: 0, formula: 'Puluhan Terlipat + Satuan Berdiri' },
    sort_order: 30,
    is_published: true,
  },
  {
    id: 'sec-gal-2',
    section_key: 'gallery-count',
    section_type: 'gallery_item',
    badge: 'DASAR · ANGKA 1–99',
    title: 'Mengenal Nilai Tempat Dua Tangan',
    subtitle: 'Tangan kiri puluhan, tangan kanan satuan',
    body: 'Fondasi penting Jarimatika untuk mengenali nilai tempat angka 1–99 secara visual menggunakan sepuluh jari tangan.',
    cta_label: 'Coba Praktik Belajar 3D →',
    cta_path: '/learn',
    accent_color: '#009988',
    metadata: { row: 'top', demoIndex: 1, formula: 'Kiri (Puluhan) + Kanan (Satuan)' },
    sort_order: 31,
    is_published: true,
  },
  {
    id: 'sec-gal-3',
    section_key: 'gallery-add',
    section_type: 'gallery_item',
    badge: 'DASAR · TAMBAH & KURANG',
    title: 'Penjumlahan & Pengurangan 3D',
    subtitle: 'Langkah demi langkah membuka & menutup jari',
    body: 'Setiap soal penjumlahan dan pengurangan diperagakan secara bertahap dengan sorotan warna pada jari yang digerakkan.',
    cta_label: 'Coba Praktik Belajar 3D →',
    cta_path: '/learn',
    accent_color: '#ffa500',
    metadata: { row: 'top', demoIndex: 2, formula: 'Arah Gerak Jari Real-Time' },
    sort_order: 32,
    is_published: true,
  },
  {
    id: 'sec-gal-4',
    section_key: 'gallery-voice',
    section_type: 'gallery_item',
    badge: 'SUARA PEMANDU',
    title: 'Panduan Suara Kak Nara',
    subtitle: 'Narasi ramah selaras gerakan 3D',
    body: 'Suara hangat yang membimbing pemula dan anak-anak mengenali setiap gerakan tangan dengan tempo yang nyaman.',
    cta_label: 'Coba Praktik Belajar 3D →',
    cta_path: '/learn',
    accent_color: '#d54ab6',
    metadata: { row: 'bottom', demoIndex: 0, formula: 'Sapaan · Panduan Langkah · Jeda' },
    sort_order: 33,
    is_published: true,
  },
  {
    id: 'sec-gal-5',
    section_key: 'gallery-practice',
    section_type: 'gallery_item',
    badge: 'LATIHAN UMUM',
    title: 'Uji Coba Latihan Dasar',
    subtitle: 'Coba langsung tanpa wajib daftar',
    body: 'Pengunjung umum bisa langsung menguji pemahamannya pada materi dasar Jarimatika lengkap dengan pembahasan langkah 3D.',
    cta_label: 'Coba Latihan Dasar →',
    cta_path: '/practice',
    accent_color: '#009988',
    metadata: { row: 'bottom', demoIndex: 3, formula: '4 Topik Dasar + Skor Sesi' },
    sort_order: 34,
    is_published: true,
  },
  {
    id: 'sec-gal-6',
    section_key: 'gallery-full',
    section_type: 'gallery_item',
    badge: 'AKUN LENGKAP',
    title: 'Kurikulum Lengkap Sesuai Jenjang',
    subtitle: 'PAUD, SD, SMP, SMA hingga Umum',
    body: 'Setiap akun pengguna belajar tepat sesuai jenjang pendidikan yang dipilih dengan materi lanjutan, AI Tutor tanya soal bebas, serta riwayat nilai cloud.',
    cta_label: 'Daftar Akun →',
    cta_path: '/auth?mode=signup',
    accent_color: '#c14000',
    metadata: { row: 'bottom', demoIndex: 1, formula: 'Tersedia di Aplikasi Pengguna' },
    sort_order: 35,
    is_published: true,
  },
  {
    id: 'sec-gal-7',
    section_key: 'gallery-sim',
    section_type: 'gallery_item',
    badge: 'PORTAL SEKOLAH',
    title: 'SIM Sekolah & Cetak Rapor',
    subtitle: 'Portal khusus di /school/',
    body: 'Portal terpadu untuk sekolah berlangganan mengelola data kelas, guru, standar KKM, kop surat resmi, dan laporan siswa sesuai jenjang dan paket sekolah.',
    cta_label: 'Buka SIM Sekolah →',
    cta_path: '/school/',
    accent_color: '#ffa500',
    metadata: { row: 'bottom', demoIndex: 0, formula: 'Manajemen Kelas · Guru · PDF A4' },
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
    title: 'Apa perbedaan Website Umum, Aplikasi User (APK), dan Dashboard Sekolah?',
    subtitle: '',
    body: 'Website ini (/) berisi informasi umum & 4 latihan dasar gratis untuk masyarakat. Aplikasi User (APK) setelah login fokus pada jenjang pendidikan yang Anda pilih (PAUD, SD, SMP, SMA, atau Umum) lengkap dengan progres cloud. Sedangkan Dashboard Sekolah (/school/) khusus untuk sekolah berlangganan dan dibatasi sesuai jenjang dan paket yang dipilih sekolah.',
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
    body: 'Ya! Tersedia paket Trial Sekolah gratis untuk 30 kursi selama 30 hari serta paket Sekolah BOS-Friendly mulai Rp 7.500/kursi/bulan atau Paket Flat Rp 12 juta/tahun untuk 160 kursi (150 siswa + 10 guru). Sekolah mitra yang telah memiliki kode lisensi dapat langsung masuk di Portal SIM Sekolah (/school/).',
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
    body: 'Platform pembelajaran matematika jari 3D Kurikulum Merdeka untuk PAUD, SD, SMP, SMA, Umum, serta Portal SIM Sekolah terintegrasi.',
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
