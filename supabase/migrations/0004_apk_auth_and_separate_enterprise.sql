-- ============================================================================
-- 0004_apk_auth_and_separate_enterprise.sql
-- Separate APK menus from Web Enterprise Admin & add APK account metadata
-- ============================================================================

-- 1. Extend profiles with APK account classification & school license link
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS account_type text NOT NULL DEFAULT 'personal'
    CHECK (account_type IN ('school', 'personal')),
  ADD COLUMN IF NOT EXISTS auth_provider_hint text NOT NULL DEFAULT 'email'
    CHECK (auth_provider_hint IN ('gmail', 'school', 'email', 'google')),
  ADD COLUMN IF NOT EXISTS school_license_code text;

-- 2. Remove /admin from APK cms_menus (Enterprise Management System is a separate web app)
DELETE FROM public.cms_menus WHERE path = '/admin' OR slug = 'admin';

-- 3. Update handle_new_user to store account_type, auth_provider_hint, school_license_code safely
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
    WHEN req_role IN ('student', 'parent', 'teacher', 'school_admin') THEN req_role
    ELSE 'student'
  END;

  req_level := coalesce(new.raw_user_meta_data->>'education_level', 'sd');
  safe_level := CASE
    WHEN req_level IN ('paud', 'sd', 'smp', 'sma', 'umum') THEN req_level
    ELSE 'sd'
  END;

  req_acc_type := coalesce(new.raw_user_meta_data->>'account_type', 'personal');
  safe_acc_type := CASE
    WHEN req_acc_type IN ('school', 'personal') THEN req_acc_type
    WHEN safe_role IN ('teacher', 'school_admin') THEN 'school'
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

-- 4. Safe public school license code verification RPC for APK Sign Up
CREATE OR REPLACE FUNCTION public.verify_school_license(p_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  lic record;
BEGIN
  IF p_code IS NULL OR length(trim(p_code)) < 6 THEN
    RETURN jsonb_build_object('valid', false, 'reason', 'Format kode lisensi terlalu pendek');
  END IF;

  SELECT holder_name, plan, education_levels, max_seats, used_seats, status, expires_at
  INTO lic
  FROM public.licenses
  WHERE upper(trim(license_key)) = upper(trim(p_code))
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('valid', false, 'reason', 'Kode lisensi tidak ditemukan');
  END IF;

  IF lic.status NOT IN ('Active', 'Trial') THEN
    RETURN jsonb_build_object('valid', false, 'reason', 'Lisensi berstatus ' || lic.status);
  END IF;

  IF lic.expires_at IS NOT NULL AND lic.expires_at < current_date THEN
    RETURN jsonb_build_object('valid', false, 'reason', 'Lisensi sudah kedaluwarsa');
  END IF;

  RETURN jsonb_build_object(
    'valid', true,
    'holder_name', lic.holder_name,
    'plan_tier', lic.plan,
    'education_levels', lic.education_levels,
    'seats_remaining', greatest(0, lic.max_seats - lic.used_seats),
    'status', lic.status
  );
END;
$$;

REVOKE ALL ON FUNCTION public.verify_school_license(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_school_license(text) TO anon, authenticated;

-- 5. Seed baseline school license keys so school onboarding verification works out-of-the-box
INSERT INTO public.licenses (license_key, holder_name, holder_email, plan, education_levels, max_seats, used_seats, status, expires_at, entitlements)
VALUES
  ('JRM-ENT-2026-SDN01M', 'SDN 01 Menteng Jakarta', 'kepsek@sdn01menteng.sch.id', 'Enterprise', ARRAY['paud', 'sd'], 240, 198, 'Active', '2027-12-05', ARRAY['3d_hands', 'ai_companion', 'ai_cloud_tts', 'curriculum_pro', 'parent_report']),
  ('JRM-SCH-2026-SMAN5B', 'SMA Negeri 5 Bandung', 'nadia.math@sman5bdg.sch.id', 'Sekolah', ARRAY['sma'], 320, 276, 'Active', '2027-12-12', ARRAY['3d_hands', 'ai_companion', 'trigonometry_calc', 'curriculum_pro'])
ON CONFLICT (license_key) DO NOTHING;
