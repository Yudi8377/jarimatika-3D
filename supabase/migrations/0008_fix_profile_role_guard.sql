-- ============================================================================
-- 0008_fix_profile_role_guard.sql
-- Fix guard_profile_role_update so SQL Editor (postgres/supabase_admin),
-- service_role, and trusted SECURITY DEFINER RPCs (claim_personal_trial,
-- join_school_classroom, release_school_member) can update role/license_tier
-- while continuing to block direct client self-escalation over PostgREST.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.guard_profile_role_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  jwt_role text := coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), '');
  bypass_guard text := coalesce(nullif(current_setting('app.bypass_profile_guard', true), ''), '');
BEGIN
  IF public.is_enterprise_admin()
     OR jwt_role = 'service_role'
     OR bypass_guard = 'on'
     OR (session_user IN ('postgres', 'supabase_admin') AND jwt_role = '')
  THEN
    RETURN new;
  END IF;

  IF new.role IS DISTINCT FROM old.role THEN
    IF new.role NOT IN ('student', 'parent', 'general', 'teacher', 'school_admin') THEN
      new.role := old.role;
    END IF;
  END IF;
  new.license_tier := old.license_tier;
  new.trial_claimed_at := old.trial_claimed_at;
  RETURN new;
END;
$$;

-- Re-assert trusted SECURITY DEFINER RPCs with transaction-local bypass around profile updates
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

  PERFORM set_config('app.bypass_profile_guard', 'on', true);
  UPDATE public.profiles
  SET school_license_code = NULL,
      classroom_code = NULL,
      license_tier = 'free'
  WHERE id = p_member_id;
  PERFORM set_config('app.bypass_profile_guard', 'off', true);

  UPDATE public.licenses
  SET used_seats = greatest(0, used_seats - 1)
  WHERE upper(license_key) = upper(v_admin.school_license_code);

  RETURN jsonb_build_object('released', true, 'member_id', p_member_id);
END;
$$;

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
    'school_license_code', v_cls.school_license_code
  );
END;
$$;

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

  PERFORM set_config('app.bypass_profile_guard', 'on', true);
  UPDATE public.profiles
  SET license_tier = v_tier,
      trial_claimed_at = now(),
      school_license_code = CASE WHEN v_is_school THEN v_lic_key ELSE school_license_code END
  WHERE id = v_uid;
  PERFORM set_config('app.bypass_profile_guard', 'off', true);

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
