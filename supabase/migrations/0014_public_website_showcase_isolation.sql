-- ============================================================================
-- 0014_public_website_showcase_isolation.sql
-- Strict Public Website Showcase Isolation:
-- - Remove all interactive learning (/learn), practice (/practice), progress
--   (/profile), and top-level /school/ links from public website CMS sections.
-- - Convert public website copy & CTAs toward 14-day Trial, App Login/Install,
--   and School/Personal Package Conversion.
-- - Restrict cms_menus guest role strictly to home ('/').
-- ============================================================================

UPDATE public.cms_website_sections
SET
  badge = 'Kurikulum Merdeka · Tangan 3D & AI Pendamping',
  title = 'Berhitung Jari 3D untuk Semua',
  subtitle = 'PAUD · SD · SMP · SMA · Umum & Sekolah',
  body = 'Kenali cara baru belajar matematika menggunakan model tangan 3D anatomis interaktif dan suara lembut Kak Nara. Didesain menarik untuk pelajar mandiri, keluarga, hingga manajemen kelas sekolah mitra.',
  cta_label = 'Daftar Trial Gratis 14 Hari',
  cta_path = '/auth?mode=signup',
  accent_color = '#d54ab6',
  metadata = '{"secondaryCtaLabel":"Masuk Aplikasi User","secondaryCtaPath":"/auth","pricingCtaLabel":"Lihat Paket Harga","pricingCtaPath":"#harga"}'::jsonb,
  updated_at = now()
WHERE section_key = 'hero-main';

UPDATE public.cms_website_sections
SET
  badge = 'Aplikasi Belajar Interaktif',
  title = 'Pelajar & Anak (PAUD – SMA)',
  subtitle = 'Materi Terstruktur Sesuai Jenjang',
  body = 'Belajar konsep hitung jari 3D dengan suara ramah Kak Nara & panduan visual langkah demi langkah Kak Raka tepat sesuai jenjang pendidikan anak.',
  cta_label = 'Coba Trial 14 Hari →',
  cta_path = '/auth?mode=signup',
  accent_color = '#c14000',
  metadata = '{"emoji":"🎓"}'::jsonb,
  updated_at = now()
WHERE section_key = 'audience-public';

UPDATE public.cms_website_sections
SET
  badge = 'Akun Mandiri & Keluarga',
  title = 'Orang Tua & Pembelajar Umum',
  subtitle = 'Pantau Akurasi & Progres Cloud',
  body = 'Akses seluruh materi berhitung cepat dari dasar hingga lanjutan, AI Tutor tanya soal bebas, serta laporan riwayat latihan anak lintas perangkat.',
  cta_label = 'Lihat Paket Personal →',
  cta_path = '#harga',
  accent_color = '#009988',
  metadata = '{"emoji":"👪"}'::jsonb,
  updated_at = now()
WHERE section_key = 'audience-personal';

UPDATE public.cms_website_sections
SET
  badge = 'Edisi Manajemen Sekolah',
  title = 'Sekolah & Yayasan Mitra',
  subtitle = 'Kurikulum Kelas, KKM & Rapor A4',
  body = 'Kelola ruang kelas, akun guru & wali murid, standar ketuntasan KKM sekolah, materi berjenjang sesuai paket, serta cetak rapor resmi berkop surat.',
  cta_label = 'Lihat Paket Sekolah →',
  cta_path = '#harga',
  accent_color = '#ffa500',
  metadata = '{"emoji":"🏫"}'::jsonb,
  updated_at = now()
WHERE section_key = 'audience-school';

UPDATE public.cms_website_sections
SET
  badge = 'Pratinjau Teknologi 3D & Suara Alami',
  title = 'Belajar Berhitung Tanpa Rasa Cemas',
  subtitle = 'Model Tangan 3D + Audio Studio Neural',
  body = 'Di dalam aplikasi Jarimatika 3D, Kak Nara terlebih dahulu menyapa siswa dengan namanya secara tenang sebelum Kak Raka memandu gerakan ruas jari langkah demi langkah. Coba putar contoh pose 3D di samping.',
  cta_label = 'Daftar Trial 14 Hari',
  cta_path = '/auth?mode=signup',
  accent_color = '#009988',
  updated_at = now()
WHERE section_key = 'spotlight-studio';

UPDATE public.cms_website_sections
SET
  badge = 'TEKNOLOGI 3D',
  title = 'Perkalian & Hitung Jari 3D',
  subtitle = 'Visualisasi dua tangan anatomis ber-rig halus',
  body = 'Trik ikonik Jarimatika untuk penjumlahan, pengurangan, pembagian, hingga perkalian puluhan diperagakan langsung oleh tangan 3D di dalam aplikasi.',
  cta_label = 'Coba Gratis 14 Hari di Aplikasi →',
  cta_path = '/auth?mode=signup',
  accent_color = '#c14000',
  metadata = '{"row":"top","demoIndex":0,"formula":"Tersedia Lengkap di Aplikasi User"}'::jsonb,
  updated_at = now()
WHERE section_key = 'gallery-mul';

UPDATE public.cms_website_sections
SET
  badge = '5 JENJANG PENDIDIKAN',
  title = 'Kurikulum PAUD, SD, SMP, SMA & Umum',
  subtitle = 'Materi bertahap sesuai fase Kurikulum Merdeka',
  body = 'Setiap akun otomatis fokus pada jenjang yang dipilih: mulai mengenal angka 1–100 di PAUD/SD, aljabar & bilangan bulat SMP, hingga trigonometri & kalkulus SMA.',
  cta_label = 'Coba Gratis 14 Hari di Aplikasi →',
  cta_path = '/auth?mode=signup',
  accent_color = '#009988',
  metadata = '{"row":"top","demoIndex":1,"formula":"Terbuka via Trial & Langganan"}'::jsonb,
  updated_at = now()
WHERE section_key = 'gallery-count';

UPDATE public.cms_website_sections
SET
  badge = 'AI TUTOR BEBAS',
  title = 'Tanya Soal & Simulasi Otomatis',
  subtitle = 'Ketik soal matematika langsung di aplikasi',
  body = 'Siswa dapat menuliskan pertanyaan soal secara bebas di AI Companion dan langsung menyaksikan peragaan jari 3D langkah demi langkah.',
  cta_label = 'Coba Gratis 14 Hari di Aplikasi →',
  cta_path = '/auth?mode=signup',
  accent_color = '#ffa500',
  metadata = '{"row":"top","demoIndex":2,"formula":"Eksklusif di Aplikasi Jarimatika 3D"}'::jsonb,
  updated_at = now()
WHERE section_key = 'gallery-add';

UPDATE public.cms_website_sections
SET
  badge = 'SUARA PEMANDU',
  title = 'Panduan Suara Kak Nara & Kak Raka',
  subtitle = 'Narasi bahasa Indonesia alami selaras gerakan 3D',
  body = 'Suara hangat yang menyapa nama siswa dan memandu gerakan tangan dengan pilihan tempo pelan, kalem, atau normal.',
  cta_label = 'Coba Gratis 14 Hari di Aplikasi →',
  cta_path = '/auth?mode=signup',
  accent_color = '#d54ab6',
  metadata = '{"row":"bottom","demoIndex":0,"formula":"Sapaan Nama · Tempo Nyaman"}'::jsonb,
  updated_at = now()
WHERE section_key = 'gallery-voice';

UPDATE public.cms_website_sections
SET
  badge = 'LATIHAN ADAPTIF',
  title = 'Kuis Interaktif & Diagnosis Kesalahan',
  subtitle = 'Pembahasan 3D otomatis setiap jawaban',
  body = 'Di dalam aplikasi, siswa dapat mengerjakan kuis interaktif dengan jari 3D, mendapatkan analisis kesalahan otomatis, dan trik cepat mengingat.',
  cta_label = 'Coba Gratis 14 Hari di Aplikasi →',
  cta_path = '/auth?mode=signup',
  accent_color = '#009988',
  metadata = '{"row":"bottom","demoIndex":3,"formula":"Fitur Aplikasi User"}'::jsonb,
  updated_at = now()
WHERE section_key = 'gallery-practice';

UPDATE public.cms_website_sections
SET
  badge = 'PROGRES CLOUD',
  title = 'Pantau Nilai & Akurasi Real-Time',
  subtitle = 'Tersimpan aman untuk siswa, orang tua & guru',
  body = 'Setiap latihan di aplikasi tercatat otomatis ke cloud agar perkembangan akurasi dan topik yang perlu pendampingan langsung terlihat.',
  cta_label = 'Coba Gratis 14 Hari di Aplikasi →',
  cta_path = '/auth?mode=signup',
  accent_color = '#c14000',
  metadata = '{"row":"bottom","demoIndex":1,"formula":"Sinkronisasi Lintas Perangkat"}'::jsonb,
  updated_at = now()
WHERE section_key = 'gallery-full';

UPDATE public.cms_website_sections
SET
  badge = 'EDISI SEKOLAH',
  title = 'Manajemen Kelas & Rapor PDF A4',
  subtitle = 'Khusus sekolah & yayasan mitra berlangganan',
  body = 'Portal terpadu bagi sekolah mitra untuk mengelola data siswa, guru, standar KKM, kop surat resmi, dan cetak rapor siswa.',
  cta_label = 'Lihat Paket Sekolah →',
  cta_path = '#harga',
  accent_color = '#ffa500',
  metadata = '{"row":"bottom","demoIndex":0,"formula":"Kelas · Guru · Rapor Resmi A4"}'::jsonb,
  updated_at = now()
WHERE section_key = 'gallery-sim';

UPDATE public.cms_website_sections
SET
  title = 'Bagaimana cara mulai mencoba atau memakai Aplikasi Jarimatika 3D?',
  body = 'Website ini menampilkan informasi umum program, 1 pratinjau demo tangan 3D, dan pilihan paket. Untuk menggunakan seluruh studio belajar interaktif, latihan adaptif, AI Tutor, dan pelacakan progres, cukup daftar akun dan aktifkan Trial Gratis 14 Hari di dalam Aplikasi Jarimatika 3D.',
  updated_at = now()
WHERE section_key = 'faq-3';

UPDATE public.cms_website_sections
SET
  title = 'Apakah sekolah bisa mencoba dulu sebelum berlangganan?',
  body = 'Ya! Tersedia paket Trial Sekolah gratis untuk 30 kursi serta paket Sekolah BOS-Friendly mulai Rp 7.500/kursi/bulan atau Paket Flat Rp 12 juta/tahun untuk 160 kursi (150 siswa + 10 guru). Hubungi tim kami melalui form kontak atau daftar akun sekolah untuk mulai uji coba.',
  updated_at = now()
WHERE section_key = 'faq-4';

UPDATE public.cms_website_sections
SET
  body = 'Platform pembelajaran matematika jari 3D Kurikulum Merdeka untuk PAUD, SD, SMP, SMA, Umum, serta manajemen kelas sekolah terintegrasi.',
  metadata = '{}'::jsonb,
  updated_at = now()
WHERE section_key = 'footer-contact';

UPDATE public.cms_menus
SET allowed_roles = array_remove(allowed_roles, 'guest')
WHERE path IN ('/learn', '/practice', '/profile', '/school', '/school-portal');
