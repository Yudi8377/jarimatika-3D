-- ============================================================================
-- 0006_general_role_school_panel_pricing_v2.sql
-- 1. Add 'general' (Pengguna Umum / Dewasa) role across profiles & CMS
-- 2. Add School Classroom & Seat Panel tables/RPCs (teacher + school_admin)
-- 3. Upgrade Pricing Plans catalog to prestigious, margin-healthy tiers
-- ============================================================================

-- 1. Extend profiles with classroom_code & support 'general' role safely
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS classroom_code text;

CREATE INDEX IF NOT EXISTS profiles_school_license_idx
  ON public.profiles (school_license_code)
  WHERE school_license_code IS NOT NULL;

CREATE INDEX IF NOT EXISTS profiles_classroom_code_idx
  ON public.profiles (classroom_code)
  WHERE classroom_code IS NOT NULL;

CREATE OR REPLACE FUNCTION public.guard_profile_role_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  IF NOT public.is_enterprise_admin() THEN
    IF new.role IS DISTINCT FROM old.role THEN
      IF new.role NOT IN ('student', 'parent', 'general', 'teacher', 'school_admin') THEN
        new.role := old.role;
      END IF;
    END IF;
    new.license_tier := old.license_tier;
  END IF;
  RETURN new;
END;
$$;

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
BEGIN
  req_role := coalesce(new.raw_user_meta_data->>'role', 'student');
  safe_role := CASE
    WHEN req_role IN ('student', 'parent', 'general', 'teacher', 'school_admin') THEN req_role
    ELSE 'student'
  END;

  req_level := coalesce(new.raw_user_meta_data->>'education_level', CASE WHEN safe_role = 'general' THEN 'umum' ELSE 'sd' END);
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

  INSERT INTO public.profiles (
    id,
    display_name,
    role,
    education_level,
    organization,
    license_tier,
    account_type,
    auth_provider_hint,
    school_license_code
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
    nullif(new.raw_user_meta_data->>'organization', ''),
    'free',
    safe_acc_type,
    safe_provider,
    nullif(new.raw_user_meta_data->>'school_license_code', '')
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN new;
END;
$$;

-- Allow 'general' in existing APK CMS menus and features
UPDATE public.cms_menus
SET allowed_roles = array_append(allowed_roles, 'general')
WHERE slug IN ('home', 'learn', 'practice', 'profile')
  AND NOT ('general' = ANY(allowed_roles));

UPDATE public.cms_features
SET allowed_roles = array_append(allowed_roles, 'general')
WHERE 'student' = ANY(allowed_roles)
  AND NOT ('general' = ANY(allowed_roles));

-- Add APK menu item for School Panel (visible strictly to teacher & school_admin)
INSERT INTO public.cms_menus (slug, label, path, icon, allowed_roles, allowed_levels, sort_order, is_active)
VALUES (
  'school-panel',
  'Panel Sekolah',
  '/school',
  '🏫',
  ARRAY['teacher', 'school_admin'],
  ARRAY['paud', 'sd', 'smp', 'sma', 'umum'],
  5,
  true
)
ON CONFLICT (slug) DO UPDATE SET
  label = EXCLUDED.label,
  path = EXCLUDED.path,
  icon = EXCLUDED.icon,
  allowed_roles = EXCLUDED.allowed_roles,
  sort_order = EXCLUDED.sort_order,
  is_active = true;

-- 2. School Classrooms table & School Panel RPCs (strictly scoped to caller's own school_license_code)
CREATE TABLE IF NOT EXISTS public.school_classrooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_license_code text NOT NULL,
  teacher_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  teacher_name text NOT NULL DEFAULT 'Guru Jarimatika',
  class_name text NOT NULL,
  class_code text UNIQUE NOT NULL,
  education_level text NOT NULL DEFAULT 'sd' CHECK (education_level IN ('paud', 'sd', 'smp', 'sma', 'umum')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.school_classrooms ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "School members read own classrooms" ON public.school_classrooms;
CREATE POLICY "School members read own classrooms" ON public.school_classrooms
  FOR SELECT USING (
    public.is_enterprise_admin()
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND upper(coalesce(p.school_license_code, '')) = upper(school_classrooms.school_license_code)
        AND coalesce(p.school_license_code, '') <> ''
    )
  );

DROP POLICY IF EXISTS "Teachers and school admins manage own classrooms" ON public.school_classrooms;
CREATE POLICY "Teachers and school admins manage own classrooms" ON public.school_classrooms
  FOR ALL USING (
    public.is_enterprise_admin()
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.role IN ('teacher', 'school_admin')
        AND upper(coalesce(p.school_license_code, '')) = upper(school_classrooms.school_license_code)
        AND coalesce(p.school_license_code, '') <> ''
    )
  ) WITH CHECK (
    public.is_enterprise_admin()
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.role IN ('teacher', 'school_admin')
        AND upper(coalesce(p.school_license_code, '')) = upper(school_classrooms.school_license_code)
        AND coalesce(p.school_license_code, '') <> ''
    )
  );

-- Seed sample classrooms for existing school licenses
INSERT INTO public.school_classrooms (school_license_code, teacher_name, class_name, class_code, education_level)
VALUES
  ('JRM-ENT-2026-SDN01M', 'Pak Arif Rahman', 'Kelas 4A · Matematika SD', 'KLS-SDN01-4A', 'sd'),
  ('JRM-SCH-2026-SMAN5B', 'Ibu Nadia Kusuma, S.Pd', 'Kelas 11 IPA · Trigonometri', 'KLS-SMAN5-11A', 'sma')
ON CONFLICT (class_code) DO NOTHING;

-- RPC: Get school panel overview (license quota + classrooms + members + student progress summary)
CREATE OR REPLACE FUNCTION public.get_school_panel_overview()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_prof record;
  v_lic record;
  v_classrooms jsonb;
  v_members jsonb;
  v_stats jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Autentikasi diperlukan.';
  END IF;

  SELECT * INTO v_prof FROM public.profiles WHERE id = v_uid;
  IF NOT FOUND OR v_prof.role NOT IN ('teacher', 'school_admin', 'enterprise_admin', 'admin') THEN
    RAISE EXCEPTION 'Panel ini hanya untuk Guru atau Admin Sekolah.';
  END IF;

  IF coalesce(trim(v_prof.school_license_code), '') = '' THEN
    RETURN jsonb_build_object(
      'has_license', false,
      'reason', 'Akun Anda belum terhubung ke Kode Lisensi Sekolah. Masukkan kode lisensi di halaman Profil.'
    );
  END IF;

  SELECT license_key, holder_name, plan, education_levels, max_seats, used_seats, status, expires_at
  INTO v_lic
  FROM public.licenses
  WHERE upper(trim(license_key)) = upper(trim(v_prof.school_license_code))
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'has_license', false,
      'reason', 'Kode lisensi ' || v_prof.school_license_code || ' tidak ditemukan.'
    );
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
    LIMIT 20
  ) op_row;

  RETURN jsonb_build_object(
    'has_license', true,
    'license', to_jsonb(v_lic),
    'classrooms', v_classrooms,
    'members', v_members,
    'operation_stats', v_stats
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_school_panel_overview() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_school_panel_overview() TO authenticated;

-- RPC: Create classroom code for teacher / school_admin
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
  v_code text;
  v_row public.school_classrooms;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Autentikasi diperlukan.';
  END IF;

  SELECT * INTO v_prof FROM public.profiles WHERE id = v_uid;
  IF NOT FOUND OR v_prof.role NOT IN ('teacher', 'school_admin') THEN
    RAISE EXCEPTION 'Hanya Guru atau Admin Sekolah yang dapat membuat kelas.';
  END IF;

  IF coalesce(trim(v_prof.school_license_code), '') = '' THEN
    RAISE EXCEPTION 'Akun belum terhubung dengan Kode Lisensi Sekolah.';
  END IF;

  v_code := 'KLS-' || upper(left(regexp_replace(v_prof.school_license_code, '[^A-Za-z0-9]', '', 'g'), 5))
            || '-' || upper(substring(md5(random()::text || clock_timestamp()::text) FROM 1 FOR 4));

  INSERT INTO public.school_classrooms (
    school_license_code, teacher_id, teacher_name, class_name, class_code, education_level
  )
  VALUES (
    upper(trim(v_prof.school_license_code)),
    v_uid,
    coalesce(nullif(v_prof.display_name, ''), 'Guru Jarimatika'),
    trim(p_class_name),
    v_code,
    CASE WHEN p_education_level IN ('paud','sd','smp','sma','umum') THEN p_education_level ELSE 'sd' END
  )
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.create_school_classroom(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_school_classroom(text, text) TO authenticated;

-- RPC: Release member seat from school license (school_admin only)
CREATE OR REPLACE FUNCTION public.release_school_member(p_member_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_admin record;
  v_target record;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Autentikasi diperlukan.';
  END IF;
  IF p_member_id = v_uid THEN
    RAISE EXCEPTION 'Tidak dapat melepas akun Anda sendiri dari sini.';
  END IF;

  SELECT * INTO v_admin FROM public.profiles WHERE id = v_uid;
  IF NOT FOUND OR v_admin.role <> 'school_admin' OR coalesce(v_admin.school_license_code, '') = '' THEN
    RAISE EXCEPTION 'Hanya Admin / Operator Sekolah aktif yang dapat melepas kursi.';
  END IF;

  SELECT * INTO v_target FROM public.profiles WHERE id = p_member_id;
  IF NOT FOUND OR upper(coalesce(v_target.school_license_code, '')) <> upper(v_admin.school_license_code) THEN
    RAISE EXCEPTION 'Anggota tidak berada di sekolah Anda.';
  END IF;

  UPDATE public.profiles
  SET school_license_code = NULL,
      classroom_code = NULL,
      license_tier = 'free'
  WHERE id = p_member_id;

  UPDATE public.licenses
  SET used_seats = greatest(0, used_seats - 1)
  WHERE upper(license_key) = upper(v_admin.school_license_code);

  RETURN jsonb_build_object('released', true, 'member_id', p_member_id);
END;
$$;

REVOKE ALL ON FUNCTION public.release_school_member(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.release_school_member(uuid) TO authenticated;

-- RPC: Student joins a teacher classroom via class_code
CREATE OR REPLACE FUNCTION public.join_school_classroom(p_class_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_cls record;
  v_lic record;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Autentikasi diperlukan.';
  END IF;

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
  LIMIT 1;

  UPDATE public.profiles
  SET account_type = 'school',
      school_license_code = v_cls.school_license_code,
      classroom_code = v_cls.class_code,
      organization = coalesce(v_lic.holder_name, organization),
      education_level = v_cls.education_level,
      license_tier = CASE WHEN v_lic.plan = 'Enterprise' THEN 'enterprise' ELSE 'school' END
  WHERE id = v_uid;

  RETURN jsonb_build_object(
    'joined', true,
    'class_name', v_cls.class_name,
    'class_code', v_cls.class_code,
    'school_name', coalesce(v_lic.holder_name, v_cls.school_license_code),
    'school_license_code', v_cls.school_license_code
  );
END;
$$;

REVOKE ALL ON FUNCTION public.join_school_classroom(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.join_school_classroom(text) TO authenticated;

-- 3. Upgrade Pricing Plans to Authoritative, Margin-Healthy Tiers
-- Deactivate superseded granular legacy tiers while keeping FK integrity
UPDATE public.pricing_plans
SET is_active = false
WHERE code IN ('personal_paud', 'personal_smp', 'school_paud', 'school_smp');

INSERT INTO public.pricing_plans
  (code, name, account_type, education_level, monthly_idr, annual_idr, per_seat_annual_idr, min_seats, max_seats, cogs_ai_monthly_idr, ppn_included, features, is_active, sort_order)
VALUES
  ('personal_free', 'Gratis (Uji Coba)', 'personal', 'all', 0, 0, 0, 1, 1, 0, true,
    ARRAY['Tangan 3D interaktif', 'Berhitung 1–10 & 1 operasi dasar', 'Audio Studio Kak Nara & Raka'], true, 1),

  ('personal_sd', 'Personal PAUD & SD Cerdas', 'personal', 'sd', 39000, 349000, 349000, 1, 1, 2000, true,
    ARRAY['PAUD Fase Fondasi + SD Fase A–C lengkap', 'Kali 6–10, Bagi, KPK/FPB, Pecahan, Sudut', 'Audio Studio lembut & kontrol Orang Tua'], true, 2),

  ('personal_sma', 'Personal SMP, SMA & Umum (Full AI)', 'personal', 'umum', 69000, 590000, 590000, 1, 1, 5000, true,
    ARRAY['SMP, SMA, Mahasiswa, TPA/CPNS & SNBT', 'Trigonometri 5 Jari, Aljabar, Logaritma & Kalkulus', 'Cloud Neural AI Companion tanpa batas harian'], true, 3),

  ('personal_family', 'Keluarga Pro (4 Akun Anak)', 'personal', 'all', 99000, 890000, 222500, 4, 4, 8000, true,
    ARRAY['Hingga 4 akun lintas PAUD–SMA & Umum', 'Dasbor pantau perkembangan anak oleh Orang Tua', 'Akses penuh seluruh operasi & AI Companion'], true, 4),

  ('school_sd', 'Sekolah Reguler / BOS-Friendly', 'school', 'sd', 12500, 150000, 150000, 100, 1500, 1500, false,
    ARRAY['Min. 100 kursi siswa + akun guru', 'Panel Kelas Guru & Panel Operator Sekolah', 'Faktur resmi BOS + opsi termin DP 50%'], true, 5),

  ('school_sma', 'Sekolah Unggulan & Bimbel Pro', 'school', 'sma', 20000, 240000, 240000, 50, 2000, 3000, false,
    ARRAY['Min. 50 kursi siswa + guru (PAUD–SMA)', 'Trigonometri 5 Jari, Kalkulus, & Cloud AI Institusional', 'Gratis 1x pelatihan guru online & SLA prioritas'], true, 6),

  ('school_flat', 'Paket Sekolah Flat (150 Siswa + 10 Guru)', 'school', 'all', 1500000, 18000000, 18000000, 1, 1, 180000, false,
    ARRAY['1 harga bulat untuk 160 kursi (150 siswa + 10 guru)', 'Paling mudah disetujui Bendahara BOS / Yayasan', 'Termasuk Panel Kelas Guru & Operator Sekolah'], true, 7),

  ('school_enterprise', 'Yayasan / Dinas Multi-Sekolah', 'school', 'all', 10000, 120000, 120000, 500, 20000, 1500, false,
    ARRAY['Min. 500 kursi lintas unit PAUD–SMA', 'Termin DP 50% / NET-30 & kontrak institusional', 'Onboarding guru & dukungan tim khusus'], true, 8)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  account_type = EXCLUDED.account_type,
  education_level = EXCLUDED.education_level,
  monthly_idr = EXCLUDED.monthly_idr,
  annual_idr = EXCLUDED.annual_idr,
  per_seat_annual_idr = EXCLUDED.per_seat_annual_idr,
  min_seats = EXCLUDED.min_seats,
  max_seats = EXCLUDED.max_seats,
  cogs_ai_monthly_idr = EXCLUDED.cogs_ai_monthly_idr,
  ppn_included = EXCLUDED.ppn_included,
  features = EXCLUDED.features,
  is_active = EXCLUDED.is_active,
  sort_order = EXCLUDED.sort_order;

-- 4. Update approve_billing_order to grant 160 seats when plan_code = 'school_flat'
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

  v_levels := CASE
    WHEN v_ord.education_level = 'all' OR v_ord.plan_code IN ('personal_family', 'school_enterprise', 'school_flat')
      THEN ARRAY['paud', 'sd', 'smp', 'sma']
    WHEN v_ord.education_level = 'umum'
      THEN ARRAY['smp', 'sma', 'umum']
    ELSE ARRAY[v_ord.education_level]
  END;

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
    (current_date + interval '1 year')::date,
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
