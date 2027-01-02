-- ============================================================================
-- 0013_tier_isolation_cms_analytics_pricing.sql
-- Comprehensive 4-Tier Isolation, Website CMS, User Activity & Quality Analytics,
-- Strict School & APK Level Enforcement, and Market-Benchmarked Pricing.
-- ============================================================================

-- 1. User Activity Telemetry Columns on public.profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS last_active_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS last_seen_path text NOT NULL DEFAULT '/',
  ADD COLUMN IF NOT EXISTS activity_count int NOT NULL DEFAULT 0;

-- Backfill last_active_at & activity_count from existing progress records
UPDATE public.profiles p
SET
  last_active_at = greatest(
    p.created_at,
    coalesce((SELECT max(pr.created_at) FROM public.progress pr WHERE pr.user_id = p.id), p.created_at)
  ),
  activity_count = greatest(
    p.activity_count,
    coalesce((SELECT count(*)::int FROM public.progress pr WHERE pr.user_id = p.id), 0)
  );

-- Auto-touch profile activity whenever a user submits a practice attempt
CREATE OR REPLACE FUNCTION public.touch_profile_activity_from_progress()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.profiles
  SET last_active_at = now(),
      last_seen_path = '/practice',
      activity_count = coalesce(activity_count, 0) + 1
  WHERE id = new.user_id;
  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS trg_progress_touch_profile_activity ON public.progress;
CREATE TRIGGER trg_progress_touch_profile_activity
  AFTER INSERT ON public.progress
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_profile_activity_from_progress();

-- Lightweight heartbeat RPC called by authenticated APK / School users
CREATE OR REPLACE FUNCTION public.record_user_activity(p_path text DEFAULT '/')
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RETURN;
  END IF;

  UPDATE public.profiles
  SET
    last_active_at = now(),
    last_seen_path = left(coalesce(nullif(trim(p_path), ''), '/'), 80),
    activity_count = CASE
      WHEN last_active_at < (now() - interval '5 minutes') THEN coalesce(activity_count, 0) + 1
      ELSE coalesce(activity_count, 0)
    END
  WHERE id = v_uid;
END;
$$;

REVOKE ALL ON FUNCTION public.record_user_activity(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_user_activity(text) TO authenticated;

-- 2. Website CMS Table (public.cms_website_sections) + Public Inquiries (public.website_inquiries)
CREATE TABLE IF NOT EXISTS public.cms_website_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section_key text UNIQUE NOT NULL,
  section_type text NOT NULL CHECK (
    section_type IN ('hero', 'spotlight', 'audience_card', 'gallery_item', 'faq', 'banner', 'cta_footer')
  ),
  badge text NOT NULL DEFAULT '',
  title text NOT NULL DEFAULT '',
  subtitle text NOT NULL DEFAULT '',
  body text NOT NULL DEFAULT '',
  cta_label text NOT NULL DEFAULT '',
  cta_path text NOT NULL DEFAULT '',
  accent_color text NOT NULL DEFAULT '#009988',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  sort_order int NOT NULL DEFAULT 1,
  is_published boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.website_inquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inquiry_type text NOT NULL CHECK (inquiry_type IN ('newsletter', 'school_demo', 'general_contact')),
  sender_name text NOT NULL DEFAULT '',
  sender_email text NOT NULL,
  organization text NOT NULL DEFAULT '',
  message text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'New' CHECK (status IN ('New', 'Contacted', 'Converted_CRM', 'Archived')),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.cms_website_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.website_inquiries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read published website sections" ON public.cms_website_sections;
CREATE POLICY "Public read published website sections"
  ON public.cms_website_sections FOR SELECT
  USING (is_published = true OR public.is_enterprise_admin());

DROP POLICY IF EXISTS "Enterprise admin manage website sections" ON public.cms_website_sections;
CREATE POLICY "Enterprise admin manage website sections"
  ON public.cms_website_sections FOR ALL
  USING (public.is_enterprise_admin())
  WITH CHECK (public.is_enterprise_admin());

DROP POLICY IF EXISTS "Public submit website inquiries" ON public.website_inquiries;
CREATE POLICY "Public submit website inquiries"
  ON public.website_inquiries FOR INSERT
  TO anon, authenticated
  WITH CHECK (length(trim(sender_email)) >= 5 AND position('@' in sender_email) > 1);

DROP POLICY IF EXISTS "Enterprise admin manage website inquiries" ON public.website_inquiries;
CREATE POLICY "Enterprise admin manage website inquiries"
  ON public.website_inquiries FOR ALL
  USING (public.is_enterprise_admin())
  WITH CHECK (public.is_enterprise_admin());

-- Seed authoritative Public Website sections so `/` is immediately 100% DB-driven & editable via Admin CMS
INSERT INTO public.cms_website_sections
  (section_key, section_type, badge, title, subtitle, body, cta_label, cta_path, accent_color, metadata, sort_order, is_published)
VALUES
  (
    'hero-main',
    'hero',
    'Kurikulum Merdeka · Tangan 3D & AI Pendamping',
    'Berhitung Jari 3D untuk Semua',
    'PAUD · SD · SMP · SMA · Umum & Sekolah',
    'Pelajari konsep hitung jari Jarimatika dengan model tangan 3D anatomis interaktif, suara pemandu Kak Nara yang lembut, serta platform belajar terpadu untuk pelajar mandiri dan sekolah mitra.',
    'Coba Belajar 3D (Gratis)',
    '/learn',
    '#d54ab6',
    '{"secondaryCtaLabel":"Masuk / Daftar Akun","secondaryCtaPath":"/auth","schoolCtaLabel":"Portal SIM Sekolah (/school/)","schoolCtaPath":"/school/"}'::jsonb,
    1,
    true
  ),
  (
    'audience-public',
    'audience_card',
    'Terbuka Tanpa Login',
    'Pengunjung Umum (Gratis)',
    'Dasar Jarimatika 1–99 & Kali 6–10',
    'Mengenal konsep dasar hitung jari Jarimatika: angka dua tangan, penjumlahan, pengurangan, dan perkalian dasar 6–10 lewat simulasi 3D interaktif.',
    'Coba Belajar Dasar →',
    '/learn',
    '#c14000',
    '{"emoji":"🌐"}'::jsonb,
    10,
    true
  ),
  (
    'audience-personal',
    'audience_card',
    'Aplikasi Belajar Lengkap',
    'Akun Siswa & Orang Tua',
    'PAUD, SD, SMP, SMA & Umum',
    'Materi bertahap sesuai jenjang pendidikan yang dipilih, pendamping AI interaktif, latihan adaptif, dan pencatatan progres cloud.',
    'Daftar Akun Belajar →',
    '/auth?mode=signup',
    '#009988',
    '{"emoji":"🎓"}'::jsonb,
    11,
    true
  ),
  (
    'audience-school',
    'audience_card',
    'Portal SIM Terpadu (/school/)',
    'Sekolah & Yayasan Mitra',
    'Khusus Sekolah Berlangganan',
    'Kelola seluruh ruang kelas, akun guru & wali murid, standar ketuntasan sekolah, kurikulum berjenjang sesuai paket, serta cetak rapor resmi berkop surat.',
    'Lihat Paket Sekolah →',
    '#harga',
    '#ffa500',
    '{"emoji":"🏫"}'::jsonb,
    12,
    true
  ),
  (
    'spotlight-studio',
    'spotlight',
    'Studio Belajar 3D & Suara Alami',
    'Belajar Berhitung Tanpa Rasa Cemas',
    'Model Tangan 3D + Audio Studio Neural',
    'Setiap gerakan tangan diselaraskan dengan instruksi suara hangat berjeda tenang, dirancang untuk anak PAUD–SD hingga pembelajar SMP, SMA, & Umum.',
    'Buka Simulasi 3D',
    '/learn',
    '#009988',
    '{}'::jsonb,
    20,
    true
  ),
  (
    'gallery-mul',
    'gallery_item',
    'DASAR · PERKALIAN',
    'Perkalian Jarimatika 6–10',
    'Trik ikonik dua tangan dalam tampilan 3D',
    'Representasi standar Jarimatika Indonesia untuk perkalian 6 sampai 10 yang mudah dipraktikkan siapa saja tanpa perlu menghafal kaku.',
    'Coba Praktik Belajar 3D →',
    '/learn',
    '#c14000',
    '{"row":"top","demoIndex":0,"formula":"Puluhan Terlipat + Satuan Berdiri"}'::jsonb,
    30,
    true
  ),
  (
    'gallery-count',
    'gallery_item',
    'DASAR · ANGKA 1–99',
    'Mengenal Nilai Tempat Dua Tangan',
    'Tangan kiri puluhan, tangan kanan satuan',
    'Fondasi penting Jarimatika untuk mengenali nilai tempat angka 1–99 secara visual menggunakan sepuluh jari tangan.',
    'Coba Praktik Belajar 3D →',
    '/learn',
    '#009988',
    '{"row":"top","demoIndex":1,"formula":"Kiri (Puluhan) + Kanan (Satuan)"}'::jsonb,
    31,
    true
  ),
  (
    'gallery-add',
    'gallery_item',
    'DASAR · TAMBAH & KURANG',
    'Penjumlahan & Pengurangan 3D',
    'Langkah demi langkah membuka & menutup jari',
    'Setiap soal penjumlahan dan pengurangan diperagakan secara bertahap dengan sorotan warna pada jari yang digerakkan.',
    'Coba Praktik Belajar 3D →',
    '/learn',
    '#ffa500',
    '{"row":"top","demoIndex":2,"formula":"Arah Gerak Jari Real-Time"}'::jsonb,
    32,
    true
  ),
  (
    'gallery-voice',
    'gallery_item',
    'SUARA PEMANDU',
    'Panduan Suara Kak Nara',
    'Narasi ramah selaras gerakan 3D',
    'Suara hangat yang membimbing pemula dan anak-anak mengenali setiap gerakan tangan dengan tempo yang nyaman.',
    'Coba Praktik Belajar 3D →',
    '/learn',
    '#d54ab6',
    '{"row":"bottom","demoIndex":0,"formula":"Sapaan · Panduan Langkah · Jeda"}'::jsonb,
    33,
    true
  ),
  (
    'gallery-practice',
    'gallery_item',
    'LATIHAN UMUM',
    'Uji Coba Latihan Dasar',
    'Coba langsung tanpa wajib daftar',
    'Pengunjung umum bisa langsung menguji pemahamannya pada materi dasar Jarimatika lengkap dengan pembahasan langkah 3D.',
    'Coba Latihan Dasar →',
    '/practice',
    '#009988',
    '{"row":"bottom","demoIndex":3,"formula":"4 Topik Dasar + Skor Sesi"}'::jsonb,
    34,
    true
  ),
  (
    'gallery-full',
    'gallery_item',
    'AKUN LENGKAP',
    'Kurikulum Lengkap Sesuai Jenjang',
    'PAUD, SD, SMP, SMA hingga Umum',
    'Setiap akun pengguna belajar tepat sesuai jenjang pendidikan yang dipilih dengan materi lanjutan, AI Tutor tanya soal bebas, serta riwayat nilai cloud.',
    'Daftar Akun →',
    '/auth?mode=signup',
    '#c14000',
    '{"row":"bottom","demoIndex":1,"formula":"Tersedia di Aplikasi Pengguna"}'::jsonb,
    35,
    true
  ),
  (
    'gallery-sim',
    'gallery_item',
    'PORTAL SEKOLAH',
    'SIM Sekolah & Cetak Rapor',
    'Portal khusus di /school/',
    'Portal terpadu untuk sekolah berlangganan mengelola data kelas, guru, standar KKM, kop surat resmi, dan laporan siswa sesuai jenjang dan paket sekolah.',
    'Buka SIM Sekolah →',
    '/school/',
    '#ffa500',
    '{"row":"bottom","demoIndex":0,"formula":"Manajemen Kelas · Guru · PDF A4"}'::jsonb,
    36,
    true
  ),
  (
    'faq-1',
    'faq',
    'Metode',
    'Apakah semua materi di Jarimatika 3D memakai rumus asli Jarimatika?',
    '',
    'Kami menjaga kejujuran metode secara ketat. Berhitung 1–100, penjumlahan, pengurangan, perkalian 6–10/11–15/16–20, perkalian kelas 21–100, serta pembagian memakai metode Jarimatika Indonesia teruji. Trik 5 Jari Trigonometri & Jari Biner adalah metode jari internasional terverifikasi, sementara Aljabar, Sudut, dan Kalkulus diberi label jelas sebagai Visualisasi Jari Kurikulum Merdeka untuk membantu pemahaman siswa.',
    '',
    '',
    '#009988',
    '{}'::jsonb,
    40,
    true
  ),
  (
    'faq-2',
    'faq',
    'Suara AI',
    'Bagaimana peran Kak Nara dan Kak Raka saat anak belajar?',
    '',
    'Saat masuk aplikasi, Kak Nara menyapa pengguna dengan namanya secara hangat terlebih dahulu. Setelah siap, Kak Raka memandu pose jari 3D langkah demi langkah selaras antara gerakan tangan dan suara.',
    '',
    '',
    '#d54ab6',
    '{}'::jsonb,
    41,
    true
  ),
  (
    'faq-3',
    'faq',
    'Akses',
    'Apa perbedaan Website Umum, Aplikasi User (APK), dan Dashboard Sekolah?',
    '',
    'Website ini (/) berisi informasi umum & 4 latihan dasar gratis untuk masyarakat. Aplikasi User (APK) setelah login fokus pada jenjang pendidikan yang Anda pilih (PAUD, SD, SMP, SMA, atau Umum) lengkap dengan progres cloud. Sedangkan Dashboard Sekolah (/school/) khusus untuk sekolah berlangganan dan dibatasi sesuai jenjang dan paket yang dipilih sekolah.',
    '',
    '',
    '#ffa500',
    '{}'::jsonb,
    42,
    true
  ),
  (
    'faq-4',
    'faq',
    'Sekolah',
    'Apakah sekolah bisa mencoba dulu sebelum berlangganan?',
    '',
    'Ya! Tersedia paket Trial Sekolah gratis untuk 30 kursi selama 30 hari serta paket Sekolah BOS-Friendly mulai Rp 7.500/kursi/bulan atau Paket Flat Rp 12 juta/tahun untuk 160 kursi (150 siswa + 10 guru). Sekolah mitra yang telah memiliki kode lisensi dapat langsung masuk di Portal SIM Sekolah (/school/).',
    '',
    '',
    '#009988',
    '{}'::jsonb,
    43,
    true
  ),
  (
    'footer-contact',
    'cta_footer',
    'Kontak Resmi',
    'Jarimatika 3D Indonesia',
    'hello@jarimatika3d.id',
    'Platform pembelajaran matematika jari 3D Kurikulum Merdeka untuk PAUD, SD, SMP, SMA, Umum, serta Portal SIM Sekolah terintegrasi.',
    'Konsultasi Sekolah',
    '#kontak',
    '#d54ab6',
    '{"portalPath":"/school/","enterprisePath":"/enterprise/"}'::jsonb,
    99,
    true
  )
ON CONFLICT (section_key) DO UPDATE SET
  section_type = EXCLUDED.section_type,
  badge = EXCLUDED.badge,
  title = EXCLUDED.title,
  subtitle = EXCLUDED.subtitle,
  body = EXCLUDED.body,
  cta_label = EXCLUDED.cta_label,
  cta_path = EXCLUDED.cta_path,
  accent_color = EXCLUDED.accent_color,
  metadata = EXCLUDED.metadata,
  sort_order = EXCLUDED.sort_order,
  is_published = EXCLUDED.is_published,
  updated_at = now();

-- 3. Strict Tier Integration & Enforcement RPCs

-- 3a. handle_new_user: supports 'general', validates school_license_code, clamps education_level & increments used_seats
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  req_role text;
  safe_role text;
  req_level text;
  safe_level text;
  req_acc_type text;
  safe_acc_type text;
  req_provider text;
  safe_provider text;
  req_lic text;
  safe_lic text := NULL;
  safe_tier text := 'free';
  safe_org text := nullif(trim(coalesce(new.raw_user_meta_data->>'organization', '')), '');
  v_lic record;
BEGIN
  req_role := coalesce(new.raw_user_meta_data->>'role', 'student');
  safe_role := CASE
    WHEN req_role IN ('student', 'parent', 'general', 'teacher', 'school_admin') THEN req_role
    ELSE 'student'
  END;

  req_level := coalesce(
    new.raw_user_meta_data->>'education_level',
    CASE WHEN safe_role = 'general' THEN 'umum' ELSE 'sd' END
  );
  safe_level := CASE
    WHEN req_level IN ('paud', 'sd', 'smp', 'sma', 'umum') THEN req_level
    ELSE 'sd'
  END;

  req_acc_type := coalesce(new.raw_user_meta_data->>'account_type', 'personal');
  safe_acc_type := CASE
    WHEN safe_role IN ('teacher', 'school_admin') THEN 'school'
    WHEN safe_role IN ('parent', 'general') THEN 'personal'
    WHEN req_acc_type IN ('school', 'personal') THEN req_acc_type
    ELSE 'personal'
  END;

  req_provider := coalesce(new.raw_user_meta_data->>'auth_provider_hint', 'email');
  safe_provider := CASE
    WHEN req_provider IN ('gmail', 'school', 'email', 'google') THEN req_provider
    ELSE 'email'
  END;

  req_lic := upper(trim(coalesce(new.raw_user_meta_data->>'school_license_code', '')));
  IF req_lic <> '' THEN
    SELECT * INTO v_lic
    FROM public.licenses
    WHERE upper(trim(license_key)) = req_lic
      AND status IN ('Active', 'Trial')
      AND (expires_at IS NULL OR expires_at >= current_date)
      AND used_seats < max_seats
    FOR UPDATE
    LIMIT 1;

    IF FOUND THEN
      safe_lic := v_lic.license_key;
      safe_acc_type := 'school';
      safe_tier := CASE WHEN v_lic.plan = 'Enterprise' THEN 'enterprise' ELSE 'school' END;
      safe_org := coalesce(safe_org, v_lic.holder_name);
      IF array_length(v_lic.education_levels, 1) > 0 AND NOT (safe_level = ANY(v_lic.education_levels)) THEN
        safe_level := v_lic.education_levels[1];
      END IF;
      UPDATE public.licenses
      SET used_seats = used_seats + 1
      WHERE id = v_lic.id;
    END IF;
  END IF;

  INSERT INTO public.profiles (
    id,
    display_name,
    role,
    education_level,
    organization,
    license_tier,
    account_type,
    auth_provider_hint,
    school_license_code,
    last_active_at,
    last_seen_path,
    activity_count
  )
  VALUES (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data->>'display_name', ''),
      nullif(new.raw_user_meta_data->>'full_name', ''),
      split_part(new.email, '@', 1)
    ),
    safe_role,
    safe_level,
    safe_org,
    safe_tier,
    safe_acc_type,
    safe_provider,
    safe_lic,
    now(),
    '/auth',
    1
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN new;
END;
$$;

-- 3b. Strict School Subscription Check in get_school_panel_overview
CREATE OR REPLACE FUNCTION public.get_school_panel_overview(p_license_code text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_prof record;
  v_target_code text;
  v_lic record;
  v_classrooms jsonb;
  v_members jsonb;
  v_stats jsonb;
  v_guardians jsonb;
  v_roster jsonb;
  v_allocations jsonb;
  v_settings jsonb;
  v_curriculum jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('has_license', false, 'reason', 'Autentikasi diperlukan.');
  END IF;

  SELECT * INTO v_prof FROM public.profiles WHERE id = v_uid;
  IF NOT FOUND OR v_prof.role NOT IN ('teacher', 'school_admin', 'enterprise_admin', 'admin') THEN
    RETURN jsonb_build_object('has_license', false, 'reason', 'Portal SIM Sekolah khusus untuk Guru, Admin Sekolah, atau Enterprise Admin.');
  END IF;

  IF v_prof.role IN ('enterprise_admin', 'admin') AND coalesce(trim(p_license_code), '') <> '' THEN
    v_target_code := upper(trim(p_license_code));
  ELSE
    v_target_code := upper(trim(coalesce(v_prof.school_license_code, '')));
  END IF;

  IF v_target_code = '' AND v_prof.role IN ('enterprise_admin', 'admin') THEN
    SELECT upper(license_key) INTO v_target_code
    FROM public.licenses
    ORDER BY created_at DESC
    LIMIT 1;
  END IF;

  IF coalesce(v_target_code, '') = '' THEN
    RETURN jsonb_build_object('has_license', false, 'reason', 'Akun sekolah ini belum terhubung ke Kode Lisensi Sekolah.');
  END IF;

  SELECT license_key, holder_name, plan, education_levels, entitlements, max_seats, used_seats, status, expires_at
  INTO v_lic
  FROM public.licenses
  WHERE upper(trim(license_key)) = v_target_code
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'has_license', false,
      'reason', 'Kode lisensi ' || v_target_code || ' tidak ditemukan.'
    );
  END IF;

  IF v_prof.role NOT IN ('enterprise_admin', 'admin') THEN
    IF v_lic.status NOT IN ('Active', 'Trial') THEN
      RETURN jsonb_build_object(
        'has_license', false,
        'reason', 'Langganan sekolah berstatus "' || v_lic.status || '". Hubungi pengelola untuk mengaktifkan kembali langganan sekolah.'
      );
    END IF;
    IF v_lic.expires_at IS NOT NULL AND v_lic.expires_at < current_date THEN
      RETURN jsonb_build_object(
        'has_license', false,
        'reason', 'Masa langganan lisensi ' || v_lic.license_key || ' berakhir pada ' || v_lic.expires_at::text || '. Silakan perpanjang paket sekolah.'
      );
    END IF;
  END IF;

  SELECT coalesce(jsonb_agg(to_jsonb(c) ORDER BY c.created_at DESC), '[]'::jsonb)
  INTO v_classrooms
  FROM public.school_classrooms c
  WHERE upper(c.school_license_code) = upper(v_lic.license_key);

  SELECT coalesce(jsonb_agg(
    jsonb_build_object(
      'id', m.id,
      'display_name', coalesce(m.display_name, 'Anggota Sekolah'),
      'role', m.role,
      'education_level', m.education_level,
      'classroom_code', m.classroom_code,
      'created_at', m.created_at,
      'last_active_at', m.last_active_at,
      'total_attempts', coalesce((SELECT count(*) FROM public.progress pr WHERE pr.user_id = m.id), 0),
      'correct_attempts', coalesce((SELECT count(*) FROM public.progress pr WHERE pr.user_id = m.id AND pr.correct = true), 0),
      'avg_ms', coalesce((SELECT round(avg(pr.answer_ms))::int FROM public.progress pr WHERE pr.user_id = m.id AND pr.answer_ms IS NOT NULL), 0)
    ) ORDER BY m.role DESC, m.created_at DESC
  ), '[]'::jsonb)
  INTO v_members
  FROM public.profiles m
  WHERE upper(coalesce(m.school_license_code, '')) = upper(v_lic.license_key);

  SELECT coalesce(jsonb_agg(op_row), '[]'::jsonb)
  INTO v_stats
  FROM (
    SELECT
      pr.operation,
      count(*)::int AS total,
      count(*) FILTER (WHERE pr.correct)::int AS correct,
      coalesce(round(avg(pr.answer_ms))::int, 0) AS avg_ms
    FROM public.progress pr
    JOIN public.profiles mp ON mp.id = pr.user_id
    WHERE upper(coalesce(mp.school_license_code, '')) = upper(v_lic.license_key)
    GROUP BY pr.operation
    ORDER BY total DESC
    LIMIT 25
  ) op_row;

  SELECT coalesce(jsonb_agg(to_jsonb(g) ORDER BY g.full_name ASC), '[]'::jsonb)
  INTO v_guardians
  FROM public.school_guardians g
  WHERE upper(g.school_license_code) = upper(v_lic.license_key);

  SELECT coalesce(jsonb_agg(
    jsonb_build_object(
      'id', r.id,
      'school_license_code', r.school_license_code,
      'member_type', r.member_type,
      'full_name', r.full_name,
      'identity_number', r.identity_number,
      'education_level', r.education_level,
      'classroom_code', r.classroom_code,
      'subject_focus', r.subject_focus,
      'gender', r.gender,
      'guardian_id', r.guardian_id,
      'guardian_name', g.full_name,
      'guardian_phone', g.phone,
      'guardian_relationship', g.relationship,
      'profile_id', r.profile_id,
      'status', r.status,
      'notes', r.notes,
      'created_at', r.created_at,
      'total_attempts', CASE WHEN r.profile_id IS NOT NULL THEN coalesce((SELECT count(*) FROM public.progress pr WHERE pr.user_id = r.profile_id), 0) ELSE 0 END,
      'correct_attempts', CASE WHEN r.profile_id IS NOT NULL THEN coalesce((SELECT count(*) FROM public.progress pr WHERE pr.user_id = r.profile_id AND pr.correct = true), 0) ELSE 0 END,
      'avg_ms', CASE WHEN r.profile_id IS NOT NULL THEN coalesce((SELECT round(avg(pr.answer_ms))::int FROM public.progress pr WHERE pr.user_id = r.profile_id AND pr.answer_ms IS NOT NULL), 0) ELSE 0 END
    ) ORDER BY r.member_type ASC, r.full_name ASC
  ), '[]'::jsonb)
  INTO v_roster
  FROM public.school_roster_entries r
  LEFT JOIN public.school_guardians g ON g.id = r.guardian_id
  WHERE upper(r.school_license_code) = upper(v_lic.license_key);

  SELECT coalesce(jsonb_agg(to_jsonb(a)), '[]'::jsonb)
  INTO v_allocations
  FROM public.school_module_allocations a
  WHERE upper(a.school_license_code) = upper(v_lic.license_key);

  SELECT to_jsonb(s)
  INTO v_settings
  FROM public.school_settings s
  WHERE upper(s.school_license_code) = upper(v_lic.license_key)
  LIMIT 1;

  SELECT coalesce(jsonb_agg(to_jsonb(cu) ORDER BY cu.education_level, cu.order_index ASC), '[]'::jsonb)
  INTO v_curriculum
  FROM public.school_curriculum_units cu
  WHERE upper(cu.school_license_code) = upper(v_lic.license_key);

  RETURN jsonb_build_object(
    'has_license', true,
    'license', to_jsonb(v_lic),
    'classrooms', v_classrooms,
    'members', v_members,
    'operation_stats', v_stats,
    'guardians', v_guardians,
    'roster_entries', v_roster,
    'module_allocations', v_allocations,
    'settings', v_settings,
    'curriculum_units', v_curriculum
  );
END;
$$;

-- 3c. Enforce school licensed levels in create_school_classroom
CREATE OR REPLACE FUNCTION public.create_school_classroom(
  p_class_name text,
  p_education_level text DEFAULT 'sd'
)
RETURNS public.school_classrooms
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_prof record;
  v_lic record;
  v_req_level text;
  v_code text;
  v_row public.school_classrooms;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Autentikasi diperlukan.';
  END IF;

  SELECT * INTO v_prof FROM public.profiles WHERE id = v_uid;
  IF NOT FOUND OR v_prof.role NOT IN ('teacher', 'school_admin', 'enterprise_admin', 'admin') THEN
    RAISE EXCEPTION 'Hanya Guru atau Admin Sekolah yang dapat membuat kelas.';
  END IF;

  IF coalesce(trim(v_prof.school_license_code), '') = '' THEN
    RAISE EXCEPTION 'Akun belum terhubung dengan Kode Lisensi Sekolah.';
  END IF;

  SELECT * INTO v_lic
  FROM public.licenses
  WHERE upper(trim(license_key)) = upper(trim(v_prof.school_license_code))
  LIMIT 1;

  IF NOT FOUND OR v_lic.status NOT IN ('Active', 'Trial') OR (v_lic.expires_at IS NOT NULL AND v_lic.expires_at < current_date) THEN
    RAISE EXCEPTION 'Lisensi sekolah tidak aktif atau telah berakhir.';
  END IF;

  v_req_level := CASE WHEN p_education_level IN ('paud','sd','smp','sma','umum') THEN p_education_level ELSE 'sd' END;
  IF NOT (v_req_level = ANY(v_lic.education_levels)) THEN
    RAISE EXCEPTION 'Jenjang % tidak termasuk dalam paket langganan sekolah ini (%).',
      upper(v_req_level), array_to_string(v_lic.education_levels, ', ');
  END IF;

  v_code := 'KLS-' || upper(left(regexp_replace(v_lic.license_key, '[^A-Za-z0-9]', '', 'g'), 5))
            || '-' || upper(substring(md5(random()::text || clock_timestamp()::text) FROM 1 FOR 4));

  INSERT INTO public.school_classrooms (
    school_license_code, teacher_id, teacher_name, class_name, class_code, education_level
  )
  VALUES (
    upper(trim(v_lic.license_key)),
    v_uid,
    coalesce(nullif(v_prof.display_name, ''), 'Guru Jarimatika'),
    trim(p_class_name),
    v_code,
    v_req_level
  )
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

-- 3d. Enforce school licensed levels in upsert_school_roster_entry
CREATE OR REPLACE FUNCTION public.upsert_school_roster_entry(
  p_id uuid DEFAULT NULL,
  p_school_license_code text DEFAULT NULL,
  p_member_type text DEFAULT 'student',
  p_full_name text DEFAULT '',
  p_identity_number text DEFAULT '',
  p_education_level text DEFAULT 'sd',
  p_classroom_code text DEFAULT '',
  p_subject_focus text DEFAULT '',
  p_gender text DEFAULT 'L',
  p_guardian_id uuid DEFAULT NULL,
  p_status text DEFAULT 'active',
  p_notes text DEFAULT ''
)
RETURNS public.school_roster_entries
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code text := public._resolve_writable_school_code(p_school_license_code);
  v_lic record;
  v_req_level text;
  v_row public.school_roster_entries;
BEGIN
  IF coalesce(trim(p_full_name), '') = '' THEN
    RAISE EXCEPTION 'Nama guru/siswa wajib diisi.';
  END IF;

  SELECT * INTO v_lic FROM public.licenses WHERE upper(trim(license_key)) = v_code LIMIT 1;
  IF NOT FOUND OR v_lic.status NOT IN ('Active', 'Trial') OR (v_lic.expires_at IS NOT NULL AND v_lic.expires_at < current_date) THEN
    RAISE EXCEPTION 'Lisensi sekolah tidak aktif atau telah berakhir.';
  END IF;

  v_req_level := CASE WHEN p_education_level IN ('paud', 'sd', 'smp', 'sma', 'umum') THEN p_education_level ELSE 'sd' END;
  IF NOT (v_req_level = ANY(v_lic.education_levels)) THEN
    RAISE EXCEPTION 'Jenjang % tidak termasuk dalam paket langganan sekolah ini (%).',
      upper(v_req_level), array_to_string(v_lic.education_levels, ', ');
  END IF;

  IF p_id IS NOT NULL THEN
    UPDATE public.school_roster_entries
    SET member_type = CASE WHEN p_member_type IN ('teacher', 'student') THEN p_member_type ELSE 'student' END,
        full_name = trim(p_full_name),
        identity_number = trim(coalesce(p_identity_number, '')),
        education_level = v_req_level,
        classroom_code = trim(coalesce(p_classroom_code, '')),
        subject_focus = trim(coalesce(p_subject_focus, '')),
        gender = CASE WHEN p_gender IN ('L', 'P') THEN p_gender ELSE 'L' END,
        guardian_id = p_guardian_id,
        status = CASE WHEN p_status IN ('active', 'inactive', 'graduated') THEN p_status ELSE 'active' END,
        notes = trim(coalesce(p_notes, ''))
    WHERE id = p_id AND upper(school_license_code) = v_code
    RETURNING * INTO v_row;
    IF FOUND THEN RETURN v_row; END IF;
  END IF;

  INSERT INTO public.school_roster_entries (
    school_license_code, member_type, full_name, identity_number, education_level,
    classroom_code, subject_focus, gender, guardian_id, status, notes
  )
  VALUES (
    v_code,
    CASE WHEN p_member_type IN ('teacher', 'student') THEN p_member_type ELSE 'student' END,
    trim(p_full_name),
    trim(coalesce(p_identity_number, '')),
    v_req_level,
    trim(coalesce(p_classroom_code, '')),
    trim(coalesce(p_subject_focus, '')),
    CASE WHEN p_gender IN ('L', 'P') THEN p_gender ELSE 'L' END,
    p_guardian_id,
    CASE WHEN p_status IN ('active', 'inactive', 'graduated') THEN p_status ELSE 'active' END,
    trim(coalesce(p_notes, ''))
  )
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

-- 3e. Enforce school licensed levels in upsert_school_curriculum_unit
CREATE OR REPLACE FUNCTION public.upsert_school_curriculum_unit(
  p_school_license_code text DEFAULT NULL,
  p_unit_code text DEFAULT '',
  p_education_level text DEFAULT 'sd',
  p_fase_label text DEFAULT '',
  p_grade_label text DEFAULT '',
  p_order_index int DEFAULT 1,
  p_title text DEFAULT '',
  p_operation_id text DEFAULT 'counting',
  p_problem_variant text DEFAULT '',
  p_prerequisite_unit_code text DEFAULT '',
  p_target_accuracy int DEFAULT 75,
  p_min_practice_count int DEFAULT 5,
  p_teacher_notes text DEFAULT '',
  p_is_enabled boolean DEFAULT true
)
RETURNS public.school_curriculum_units
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code text := public._resolve_writable_school_code(p_school_license_code);
  v_lic record;
  v_req_level text;
  v_row public.school_curriculum_units;
BEGIN
  IF coalesce(trim(p_unit_code), '') = '' THEN
    RAISE EXCEPTION 'Kode unit kurikulum wajib diisi.';
  END IF;

  SELECT * INTO v_lic FROM public.licenses WHERE upper(trim(license_key)) = v_code LIMIT 1;
  IF NOT FOUND OR v_lic.status NOT IN ('Active', 'Trial') OR (v_lic.expires_at IS NOT NULL AND v_lic.expires_at < current_date) THEN
    RAISE EXCEPTION 'Lisensi sekolah tidak aktif atau telah berakhir.';
  END IF;

  v_req_level := CASE WHEN p_education_level IN ('paud','sd','smp','sma','umum') THEN p_education_level ELSE 'sd' END;
  IF NOT (v_req_level = ANY(v_lic.education_levels)) THEN
    RAISE EXCEPTION 'Jenjang % tidak termasuk dalam paket langganan sekolah ini.', upper(v_req_level);
  END IF;

  INSERT INTO public.school_curriculum_units (
    school_license_code, unit_code, education_level, fase_label, grade_label,
    order_index, title, operation_id, problem_variant, prerequisite_unit_code,
    target_accuracy, min_practice_count, teacher_notes, is_enabled, updated_at
  )
  VALUES (
    v_code,
    trim(p_unit_code),
    v_req_level,
    trim(coalesce(p_fase_label, '')),
    trim(coalesce(p_grade_label, '')),
    greatest(1, coalesce(p_order_index, 1)),
    trim(coalesce(p_title, '')),
    trim(coalesce(p_operation_id, 'counting')),
    trim(coalesce(p_problem_variant, '')),
    trim(coalesce(p_prerequisite_unit_code, '')),
    greatest(50, least(100, coalesce(p_target_accuracy, 75))),
    greatest(1, least(50, coalesce(p_min_practice_count, 5))),
    trim(coalesce(p_teacher_notes, '')),
    coalesce(p_is_enabled, true),
    now()
  )
  ON CONFLICT (school_license_code, unit_code) DO UPDATE SET
    education_level = EXCLUDED.education_level,
    fase_label = EXCLUDED.fase_label,
    grade_label = EXCLUDED.grade_label,
    order_index = EXCLUDED.order_index,
    title = EXCLUDED.title,
    operation_id = EXCLUDED.operation_id,
    problem_variant = EXCLUDED.problem_variant,
    prerequisite_unit_code = EXCLUDED.prerequisite_unit_code,
    target_accuracy = EXCLUDED.target_accuracy,
    min_practice_count = EXCLUDED.min_practice_count,
    teacher_notes = EXCLUDED.teacher_notes,
    is_enabled = EXCLUDED.is_enabled,
    updated_at = now()
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

-- 3f. Enforce seat quota & active license in join_school_classroom
CREATE OR REPLACE FUNCTION public.join_school_classroom(p_class_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_prof record;
  v_cls record;
  v_lic record;
  v_same_license boolean := false;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Autentikasi diperlukan.';
  END IF;

  SELECT * INTO v_prof FROM public.profiles WHERE id = v_uid;

  SELECT * INTO v_cls
  FROM public.school_classrooms
  WHERE upper(trim(class_code)) = upper(trim(p_class_code))
    AND is_active = true
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('joined', false, 'reason', 'Kode kelas tidak ditemukan atau tidak aktif.');
  END IF;

  SELECT * INTO v_lic
  FROM public.licenses
  WHERE upper(license_key) = upper(v_cls.school_license_code)
  FOR UPDATE
  LIMIT 1;

  IF NOT FOUND OR v_lic.status NOT IN ('Active', 'Trial') OR (v_lic.expires_at IS NOT NULL AND v_lic.expires_at < current_date) THEN
    RETURN jsonb_build_object('joined', false, 'reason', 'Lisensi sekolah untuk kelas ini sedang tidak aktif atau kedaluwarsa.');
  END IF;

  v_same_license := (upper(coalesce(v_prof.school_license_code, '')) = upper(v_lic.license_key));
  IF NOT v_same_license THEN
    IF v_lic.used_seats >= v_lic.max_seats THEN
      RETURN jsonb_build_object('joined', false, 'reason', 'Kuota kursi lisensi sekolah telah penuh (' || v_lic.used_seats || '/' || v_lic.max_seats || ').');
    END IF;
    IF coalesce(v_prof.school_license_code, '') <> '' THEN
      UPDATE public.licenses
      SET used_seats = greatest(0, used_seats - 1)
      WHERE upper(license_key) = upper(v_prof.school_license_code);
    END IF;
    UPDATE public.licenses
    SET used_seats = used_seats + 1
    WHERE id = v_lic.id;
  END IF;

  PERFORM set_config('app.bypass_profile_guard', 'on', true);
  UPDATE public.profiles
  SET account_type = 'school',
      school_license_code = v_cls.school_license_code,
      classroom_code = v_cls.class_code,
      organization = coalesce(v_lic.holder_name, organization),
      education_level = v_cls.education_level,
      license_tier = CASE WHEN v_lic.plan = 'Enterprise' THEN 'enterprise' ELSE 'school' END
  WHERE id = v_uid;
  PERFORM set_config('app.bypass_profile_guard', 'off', true);

  RETURN jsonb_build_object(
    'joined', true,
    'class_name', v_cls.class_name,
    'class_code', v_cls.class_code,
    'school_name', coalesce(v_lic.holder_name, v_cls.school_license_code),
    'school_license_code', v_cls.school_license_code,
    'education_level', v_cls.education_level
  );
END;
$$;

-- 4. Market-Benchmarked Pricing Calibration (Indonesian B2C EdTech & B2B BOS SaaS)
UPDATE public.pricing_plans
SET
  name = 'Sekolah BOS Reguler (PAUD & SD)',
  monthly_idr = 7500,
  annual_idr = 90000,
  per_seat_annual_idr = 90000,
  min_seats = 100,
  max_seats = 1500,
  cogs_ai_monthly_idr = 1000,
  features = ARRAY[
    'Rp 7.500/kursi/bln · Min. 100 kursi siswa + guru',
    'SIM Sekolah, Rapor PDF A4 Kop Surat, & Panel Guru',
    'Faktur resmi BOS + opsi termin DP 50%'
  ]
WHERE code = 'school_sd';

UPDATE public.pricing_plans
SET
  name = 'Sekolah Unggulan & Bimbel Pro (SMP/SMA/Umum)',
  monthly_idr = 15000,
  annual_idr = 180000,
  per_seat_annual_idr = 180000,
  min_seats = 50,
  max_seats = 2000,
  cogs_ai_monthly_idr = 2500,
  features = ARRAY[
    'Rp 15.000/kursi/bln · Min. 50 kursi siswa + guru',
    'Trigonometri 5 Jari, Kalkulus, & Cloud AI Institusional',
    'Gratis 1x pelatihan guru online & SLA prioritas'
  ]
WHERE code = 'school_sma';

UPDATE public.pricing_plans
SET
  name = 'Paket Sekolah Flat (150 Siswa + 10 Guru)',
  monthly_idr = 1000000,
  annual_idr = 12000000,
  per_seat_annual_idr = 12000000,
  min_seats = 1,
  max_seats = 1,
  cogs_ai_monthly_idr = 160000,
  features = ARRAY[
    '1 harga bulat Rp 12 jt/thn untuk 160 kursi (Rp 6.250/kursi/bln)',
    'Sangat mudah disetujui Bendahara BOS / RKAS Yayasan',
    'Termasuk SIM Sekolah, Kurikulum Terstruktur, & Rapor A4'
  ]
WHERE code = 'school_flat';

UPDATE public.pricing_plans
SET
  name = 'Yayasan / Dinas Multi-Sekolah',
  monthly_idr = 6000,
  annual_idr = 72000,
  per_seat_annual_idr = 72000,
  min_seats = 500,
  max_seats = 20000,
  cogs_ai_monthly_idr = 1000,
  features = ARRAY[
    'Rp 6.000/kursi/bln · Min. 500 kursi lintas PAUD–SMA',
    'Termin DP 50% / NET-30 & kontrak institusional',
    'Onboarding guru & dukungan tim khusus'
  ]
WHERE code = 'school_enterprise';

-- Allow billing_orders to store explicit selected_levels chosen by schools/users
ALTER TABLE public.billing_orders
  ADD COLUMN IF NOT EXISTS selected_levels text[] DEFAULT NULL;

-- Overload-compatible submit_billing_order (optional p_selected_levels at tail with DEFAULT NULL)
DROP FUNCTION IF EXISTS public.submit_billing_order(text, text, int, text, text, text, text);
CREATE OR REPLACE FUNCTION public.submit_billing_order(
  p_plan_code text,
  p_billing_cycle text,
  p_seats int,
  p_channel_code text,
  p_buyer_name text,
  p_organization text DEFAULT NULL,
  p_payment_ref text DEFAULT '',
  p_selected_levels text[] DEFAULT NULL
)
RETURNS public.billing_orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_email text;
  v_plan public.pricing_plans%ROWTYPE;
  v_ch public.payment_channels%ROWTYPE;
  v_seats int;
  v_base bigint;
  v_dpp bigint;
  v_ppn bigint;
  v_total bigint;
  v_paid_now bigint;
  v_receivable bigint;
  v_gw_fee bigint;
  v_cogs bigint;
  v_comm bigint := 0;
  v_margin bigint;
  v_inv text;
  v_levels text[];
  v_order public.billing_orders%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT email INTO v_email FROM auth.users WHERE id = v_uid;
  SELECT * INTO v_plan FROM public.pricing_plans WHERE code = p_plan_code AND is_active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pricing plan not found: %', p_plan_code;
  END IF;

  SELECT * INTO v_ch FROM public.payment_channels WHERE channel_code = p_channel_code AND is_active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment channel not found: %', p_channel_code;
  END IF;

  v_seats := greatest(v_plan.min_seats, least(v_plan.max_seats, coalesce(p_seats, v_plan.min_seats)));

  -- Resolve safe selected_levels within package scope
  IF p_selected_levels IS NOT NULL AND array_length(p_selected_levels, 1) > 0 THEN
    SELECT coalesce(array_agg(DISTINCT lvl), '{}'::text[])
    INTO v_levels
    FROM unnest(p_selected_levels) AS lvl
    WHERE lvl IN ('paud', 'sd', 'smp', 'sma', 'umum')
      AND (
        v_plan.code IN ('personal_family', 'school_flat', 'school_enterprise', 'school_sma')
        OR (v_plan.code IN ('personal_sd', 'school_sd') AND lvl IN ('paud', 'sd'))
        OR (v_plan.code = 'personal_sma' AND lvl IN ('smp', 'sma', 'umum'))
        OR lvl = v_plan.education_level
      );
  END IF;

  IF v_levels IS NULL OR array_length(v_levels, 1) IS NULL THEN
    v_levels := CASE
      WHEN v_plan.education_level = 'all' OR v_plan.code IN ('personal_family', 'school_enterprise', 'school_flat')
        THEN ARRAY['paud', 'sd', 'smp', 'sma', 'umum']
      WHEN v_plan.code IN ('personal_sd', 'school_sd')
        THEN ARRAY['paud', 'sd']
      WHEN v_plan.code = 'personal_sma'
        THEN ARRAY['smp', 'sma', 'umum']
      ELSE ARRAY[v_plan.education_level]
    END;
  END IF;

  IF v_plan.account_type = 'school' THEN
    v_base := v_plan.per_seat_annual_idr * v_seats;
    v_dpp := v_base;
    v_ppn := round(v_dpp * 0.11);
    v_total := v_dpp + v_ppn;
    IF p_billing_cycle = 'school_dp50' THEN
      v_paid_now := round(v_total * 0.50);
      v_receivable := v_total - v_paid_now;
    ELSE
      v_paid_now := v_total;
      v_receivable := 0;
    END IF;
    v_cogs := v_plan.cogs_ai_monthly_idr * v_seats * 12;
  ELSE
    IF p_billing_cycle = 'monthly' THEN
      v_total := v_plan.monthly_idr;
      v_cogs := v_plan.cogs_ai_monthly_idr;
    ELSE
      v_total := v_plan.annual_idr;
      v_cogs := v_plan.cogs_ai_monthly_idr * 12;
    END IF;
    v_dpp := round(v_total / 1.11);
    v_ppn := v_total - v_dpp;
    v_paid_now := v_total;
    v_receivable := 0;
  END IF;

  v_gw_fee := round(v_paid_now * (v_ch.mdr_percent / 100.0)) + v_ch.fixed_fee_idr;
  v_margin := v_dpp - v_gw_fee - v_cogs - v_comm;
  v_inv := 'INV-' || to_char(now(), 'YYYYMMDD') || '-' || upper(substr(md5(random()::text), 1, 5));

  INSERT INTO public.billing_orders (
    invoice_no, user_id, buyer_name, buyer_email, organization,
    account_type, education_level, selected_levels, plan_code, billing_cycle, seats,
    dpp_idr, ppn_11_idr, total_billed_idr, paid_now_idr, receivable_due_idr,
    gateway_fee_idr, cogs_ai_reserve_idr, sales_commission_idr, net_margin_idr,
    channel_code, payment_ref, status
  )
  VALUES (
    v_inv, v_uid, coalesce(nullif(trim(p_buyer_name), ''), split_part(v_email, '@', 1)),
    coalesce(v_email, 'user@jarimatika3d.id'), nullif(trim(coalesce(p_organization, '')), ''),
    v_plan.account_type, v_levels[1], v_levels, v_plan.code, p_billing_cycle, v_seats,
    v_dpp, v_ppn, v_total, v_paid_now, v_receivable,
    v_gw_fee, v_cogs, v_comm, v_margin,
    v_ch.channel_code, coalesce(trim(p_payment_ref), ''),
    CASE WHEN length(trim(coalesce(p_payment_ref, ''))) > 0 THEN 'Waiting Verification' ELSE 'Pending' END
  )
  RETURNING * INTO v_order;

  RETURN v_order;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_billing_order(text, text, int, text, text, text, text, text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_billing_order(text, text, int, text, text, text, text, text[]) TO authenticated;

-- Update approve_billing_order to honour selected_levels & complete 5-level 'all' grants
CREATE OR REPLACE FUNCTION public.approve_billing_order(p_order_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ord public.billing_orders;
  v_chan public.payment_channels;
  v_lic_key text;
  v_lic_plan text;
  v_tier text;
  v_levels text[];
  v_new_status text;
  v_acct_name text;
  v_license_seats int;
BEGIN
  IF NOT public.is_enterprise_admin() THEN
    RAISE EXCEPTION 'Hanya Enterprise Admin yang dapat memverifikasi pembayaran.';
  END IF;

  SELECT * INTO v_ord FROM public.billing_orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order tidak ditemukan.';
  END IF;
  IF v_ord.status IN ('Paid', 'DP Paid') THEN
    RETURN jsonb_build_object('already_approved', true, 'license_key', v_ord.issued_license_key);
  END IF;

  SELECT * INTO v_chan FROM public.payment_channels WHERE channel_code = v_ord.channel_code LIMIT 1;
  v_acct_name := coalesce(v_chan.settlement_account, 'Operasional Utama');

  v_lic_plan := CASE
    WHEN v_ord.plan_code IN ('school_enterprise', 'school_flat') THEN 'Enterprise'
    WHEN v_ord.account_type = 'school' THEN 'Sekolah'
    ELSE 'Siswa Pro'
  END;

  v_tier := CASE
    WHEN v_ord.plan_code IN ('school_enterprise', 'school_flat') THEN 'enterprise'
    WHEN v_ord.account_type = 'school' THEN 'school'
    ELSE 'pro'
  END;

  v_license_seats := CASE
    WHEN v_ord.plan_code = 'school_flat' THEN 160
    ELSE greatest(1, v_ord.seats)
  END;

  IF v_ord.selected_levels IS NOT NULL AND array_length(v_ord.selected_levels, 1) > 0 THEN
    v_levels := v_ord.selected_levels;
  ELSE
    v_levels := CASE
      WHEN v_ord.education_level = 'all' OR v_ord.plan_code IN ('personal_family', 'school_enterprise', 'school_flat')
        THEN ARRAY['paud', 'sd', 'smp', 'sma', 'umum']
      WHEN v_ord.plan_code IN ('personal_sd', 'school_sd')
        THEN ARRAY['paud', 'sd']
      WHEN v_ord.education_level = 'umum' OR v_ord.plan_code = 'personal_sma'
        THEN ARRAY['smp', 'sma', 'umum']
      ELSE ARRAY[v_ord.education_level]
    END;
  END IF;

  v_lic_key := (CASE WHEN v_lic_plan = 'Enterprise' THEN 'JRM-ENT-' WHEN v_lic_plan = 'Sekolah' THEN 'JRM-SCH-' ELSE 'JRM-PRO-' END)
               || to_char(current_date, 'YYYY') || '-' || upper(substring(md5(v_ord.id::text || clock_timestamp()::text) FROM 1 FOR 6));

  INSERT INTO public.licenses (
    license_key, holder_name, holder_email, plan, education_levels, max_seats, used_seats, status, expires_at, entitlements
  )
  VALUES (
    v_lic_key,
    coalesce(nullif(v_ord.organization, ''), v_ord.buyer_name),
    v_ord.buyer_email,
    v_lic_plan,
    v_levels,
    v_license_seats,
    1,
    'Active',
    CASE WHEN v_ord.billing_cycle = 'monthly' THEN (current_date + interval '30 days')::date ELSE (current_date + interval '1 year')::date END,
    ARRAY['3d_hands', 'ai_companion', 'ai_cloud_tts', 'curriculum_pro', 'parent_report']
  );

  IF v_ord.user_id IS NOT NULL THEN
    UPDATE public.profiles
    SET license_tier = v_tier,
        school_license_code = CASE WHEN v_ord.account_type = 'school' THEN v_lic_key ELSE school_license_code END
    WHERE id = v_ord.user_id;
  END IF;

  v_new_status := CASE WHEN v_ord.receivable_due_idr > 0 THEN 'DP Paid' ELSE 'Paid' END;

  UPDATE public.billing_orders
  SET status = v_new_status,
      issued_license_key = v_lic_key
  WHERE id = v_ord.id;

  INSERT INTO public.accounting_transactions (
    tx_date, ref_no, tx_type, category, description, amount_idr, tax_ppn_idr, invoice_status, account_name
  )
  VALUES (
    current_date,
    v_ord.invoice_no,
    'Revenue',
    CASE WHEN v_ord.account_type = 'school' THEN 'B2B Lisensi Sekolah' ELSE 'B2C Personal' END,
    'Aktivasi ' || v_ord.plan_code || ' (' || v_license_seats || ' kursi) via ' || v_ord.channel_code,
    v_ord.paid_now_idr,
    v_ord.ppn_11_idr,
    CASE WHEN v_new_status = 'Paid' THEN 'Paid' ELSE 'Sent' END,
    v_acct_name
  );

  IF (v_ord.gateway_fee_idr + v_ord.cogs_ai_reserve_idr) > 0 THEN
    INSERT INTO public.accounting_transactions (
      tx_date, ref_no, tx_type, category, description, amount_idr, tax_ppn_idr, invoice_status, account_name
    )
    VALUES (
      current_date,
      v_ord.invoice_no || '-COGS',
      'Expense',
      'COGS Cloud AI & MDR Payment',
      'Cadangan Cloud AI & Biaya MDR (' || v_ord.channel_code || ')',
      v_ord.gateway_fee_idr + v_ord.cogs_ai_reserve_idr,
      0,
      'Paid',
      'Cadangan Infrastruktur AI & Fee Gateway'
    );
  END IF;

  INSERT INTO public.admin_audit_logs (actor_id, actor_email, module, action, target)
  VALUES (
    auth.uid(),
    coalesce((SELECT email FROM auth.users WHERE id = auth.uid()), 'enterprise-admin'),
    'Billing & Accounting',
    'APPROVE_ORDER',
    v_ord.invoice_no || ' -> ' || v_lic_key
  );

  RETURN jsonb_build_object('approved', true, 'status', v_new_status, 'license_key', v_lic_key);
END;
$$;

-- 5. Developer Admin User Activity & App Quality Analytics RPC
CREATE OR REPLACE FUNCTION public.get_admin_user_analytics()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_summary jsonb;
  v_users jsonb;
  v_level_quality jsonb;
  v_op_quality jsonb;
BEGIN
  IF NOT public.is_enterprise_admin() THEN
    RAISE EXCEPTION 'Hanya Enterprise Admin / Pengembang yang dapat mengakses analitik user.';
  END IF;

  WITH user_stats AS (
    SELECT
      p.id,
      coalesce(p.display_name, 'Pengguna APK') AS display_name,
      p.account_type,
      p.role,
      p.education_level,
      coalesce(p.organization, '—') AS organization,
      p.license_tier,
      coalesce(p.school_license_code, '') AS school_license_code,
      p.auth_provider_hint,
      p.created_at,
      greatest(p.last_active_at, coalesce(max(pr.created_at), p.last_active_at)) AS effective_last_active,
      p.last_seen_path,
      p.activity_count,
      count(pr.id)::int AS total_attempts,
      count(pr.id) FILTER (WHERE pr.correct = true)::int AS correct_attempts,
      coalesce(round(avg(pr.answer_ms))::int, 0) AS avg_ms
    FROM public.profiles p
    LEFT JOIN public.progress pr ON pr.user_id = p.id
    GROUP BY p.id
  ),
  enriched AS (
    SELECT
      *,
      greatest(0, floor(extract(epoch FROM (now() - effective_last_active)) / 86400)::int) AS days_since_active,
      CASE WHEN total_attempts > 0 THEN round((correct_attempts::numeric / total_attempts::numeric) * 100)::int ELSE 0 END AS accuracy_pct,
      CASE
        WHEN effective_last_active >= (now() - interval '24 hours') THEN 'active_24h'
        WHEN effective_last_active >= (now() - interval '7 days') THEN 'active_7d'
        WHEN effective_last_active >= (now() - interval '14 days') THEN 'cooling'
        ELSE 'inactive'
      END AS activity_status
    FROM user_stats
  )
  SELECT
    jsonb_build_object(
      'total_users', count(*)::int,
      'active_24h', count(*) FILTER (WHERE activity_status = 'active_24h')::int,
      'active_7d', count(*) FILTER (WHERE effective_last_active >= (now() - interval '7 days'))::int,
      'active_30d', count(*) FILTER (WHERE effective_last_active >= (now() - interval '30 days'))::int,
      'inactive_14d_plus', count(*) FILTER (WHERE activity_status = 'inactive')::int,
      'zero_practice_users', count(*) FILTER (WHERE total_attempts = 0)::int,
      'new_7d', count(*) FILTER (WHERE created_at >= (now() - interval '7 days'))::int,
      'school_users', count(*) FILTER (WHERE account_type = 'school')::int,
      'personal_users', count(*) FILTER (WHERE account_type = 'personal')::int,
      'paid_users', count(*) FILTER (WHERE license_tier IN ('pro', 'school', 'enterprise'))::int,
      'free_users', count(*) FILTER (WHERE license_tier = 'free')::int,
      'total_attempts', coalesce(sum(total_attempts), 0)::int,
      'avg_accuracy_pct', coalesce(round(avg(accuracy_pct) FILTER (WHERE total_attempts > 0))::int, 0),
      'avg_answer_ms', coalesce(round(avg(avg_ms) FILTER (WHERE avg_ms > 0))::int, 0),
      'published_cms_sections', (SELECT count(*)::int FROM public.cms_website_sections WHERE is_published = true),
      'open_website_inquiries', (SELECT count(*)::int FROM public.website_inquiries WHERE status = 'New'),
      'active_school_licenses', (SELECT count(*)::int FROM public.licenses WHERE status IN ('Active', 'Trial') AND (expires_at IS NULL OR expires_at >= current_date))
    ),
    coalesce(
      (SELECT jsonb_agg(to_jsonb(e) ORDER BY e.effective_last_active DESC) FROM enriched e),
      '[]'::jsonb
    )
  INTO v_summary, v_users
  FROM enriched;

  SELECT coalesce(jsonb_agg(row_to_json(lq)::jsonb), '[]'::jsonb)
  INTO v_level_quality
  FROM (
    SELECT
      level,
      count(*)::int AS attempts,
      round((count(*) FILTER (WHERE correct)::numeric / greatest(1, count(*))::numeric) * 100)::int AS accuracy_pct,
      coalesce(round(avg(answer_ms))::int, 0) AS avg_ms,
      count(DISTINCT user_id)::int AS unique_users
    FROM public.progress
    GROUP BY level
    ORDER BY attempts DESC
  ) lq;

  SELECT coalesce(jsonb_agg(row_to_json(oq)::jsonb), '[]'::jsonb)
  INTO v_op_quality
  FROM (
    SELECT
      operation,
      count(*)::int AS attempts,
      round((count(*) FILTER (WHERE correct)::numeric / greatest(1, count(*))::numeric) * 100)::int AS accuracy_pct,
      coalesce(round(avg(answer_ms))::int, 0) AS avg_ms,
      count(DISTINCT user_id)::int AS unique_users
    FROM public.progress
    GROUP BY operation
    ORDER BY attempts DESC
    LIMIT 20
  ) oq;

  RETURN jsonb_build_object(
    'summary', v_summary,
    'users', v_users,
    'level_quality', v_level_quality,
    'operation_quality', v_op_quality
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_admin_user_analytics() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_admin_user_analytics() TO authenticated;
