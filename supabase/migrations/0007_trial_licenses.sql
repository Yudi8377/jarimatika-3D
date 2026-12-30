-- ============================================================================
-- 0007_trial_licenses.sql
-- Add Trial License Issuance (Self-Service 14-Day Trial + Enterprise Trial Keys)
-- ============================================================================

-- 1. Track one-time trial claim per user profile
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS trial_claimed_at timestamptz;

-- 2. Enhance verify_school_license to expose is_trial & expires_at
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
    'status', lic.status,
    'is_trial', (lic.status = 'Trial' OR lic.plan = 'Trial'),
    'expires_at', lic.expires_at
  );
END;
$$;

-- 3. Self-service 14-day trial activation RPC for authenticated APK users
CREATE OR REPLACE FUNCTION public.claim_personal_trial()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_prof record;
  v_email text;
  v_lic_key text;
  v_is_school boolean;
  v_seats int;
  v_tier text;
  v_expires date := (current_date + interval '14 days')::date;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Silakan masuk terlebih dahulu untuk mengaktifkan masa Trial.';
  END IF;

  SELECT * INTO v_prof FROM public.profiles WHERE id = v_uid FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profil pengguna tidak ditemukan.';
  END IF;

  IF v_prof.trial_claimed_at IS NOT NULL THEN
    RETURN jsonb_build_object(
      'claimed', false,
      'reason', 'Masa Trial gratis sudah pernah diaktifkan pada akun ini.'
    );
  END IF;

  IF v_prof.license_tier IN ('pro', 'school', 'enterprise') THEN
    RETURN jsonb_build_object(
      'claimed', false,
      'reason', 'Akun Anda sudah memiliki paket aktif (' || v_prof.license_tier || ').'
    );
  END IF;

  SELECT email INTO v_email FROM auth.users WHERE id = v_uid;

  v_is_school := (v_prof.account_type = 'school' OR v_prof.role IN ('teacher', 'school_admin'));
  v_seats := CASE WHEN v_is_school THEN 30 ELSE 1 END;
  v_tier := CASE WHEN v_is_school THEN 'school' ELSE 'pro' END;

  v_lic_key := 'JRM-TRL-' || to_char(current_date, 'YYYY') || '-' ||
               upper(substring(md5(v_uid::text || clock_timestamp()::text) FROM 1 FOR 6));

  INSERT INTO public.licenses (
    license_key, holder_name, holder_email, plan, education_levels, max_seats, used_seats, status, expires_at, entitlements
  )
  VALUES (
    v_lic_key,
    coalesce(nullif(v_prof.organization, ''), nullif(v_prof.display_name, ''), coalesce(v_email, 'Pengguna Trial')),
    coalesce(v_email, 'trial@jarimatika3d.id'),
    'Trial',
    ARRAY['paud', 'sd', 'smp', 'sma', 'umum'],
    v_seats,
    1,
    'Trial',
    v_expires,
    ARRAY['3d_hands', 'ai_companion', 'ai_cloud_tts', 'curriculum_pro', 'parent_report']
  );

  UPDATE public.profiles
  SET license_tier = v_tier,
      trial_claimed_at = now(),
      school_license_code = CASE WHEN v_is_school THEN v_lic_key ELSE school_license_code END
  WHERE id = v_uid;

  INSERT INTO public.admin_audit_logs (actor_id, actor_email, module, action, target)
  VALUES (
    v_uid,
    coalesce(v_email, 'apk-user'),
    'Licenses',
    'CLAIM_TRIAL_14D',
    v_lic_key || ' (' || v_seats || ' kursi)'
  );

  RETURN jsonb_build_object(
    'claimed', true,
    'license_key', v_lic_key,
    'license_tier', v_tier,
    'seats', v_seats,
    'expires_at', v_expires
  );
END;
$$;

REVOKE ALL ON FUNCTION public.claim_personal_trial() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_personal_trial() TO authenticated;

-- 4. Seed 2 public trial demonstration license keys for prospective B2B schools (no user credentials)
INSERT INTO public.licenses (license_key, holder_name, holder_email, plan, education_levels, max_seats, used_seats, status, expires_at, entitlements)
VALUES
  ('JRM-TRL-2026-SDDEMO', 'Sekolah Uji Coba SD/PAUD (Trial 30 Hari)', 'trial-sd@jarimatika3d.id', 'Trial', ARRAY['paud', 'sd'], 30, 0, 'Trial', (current_date + interval '30 days')::date, ARRAY['3d_hands', 'ai_companion', 'curriculum_pro', 'parent_report']),
  ('JRM-TRL-2026-SMADEM', 'Sekolah Uji Coba SMP/SMA (Trial 30 Hari)', 'trial-sma@jarimatika3d.id', 'Trial', ARRAY['smp', 'sma', 'umum'], 30, 0, 'Trial', (current_date + interval '30 days')::date, ARRAY['3d_hands', 'ai_companion', 'ai_cloud_tts', 'trigonometry_calc', 'curriculum_pro'])
ON CONFLICT (license_key) DO NOTHING;
