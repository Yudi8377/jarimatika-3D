-- 0011: School Master Data (Guru, Siswa, Wali Murid, Modul Langganan) & Official Reporting RPCs

CREATE TABLE IF NOT EXISTS public.school_guardians (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_license_code text NOT NULL,
  full_name text NOT NULL,
  relationship text NOT NULL DEFAULT 'Orang Tua',
  phone text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  occupation text NOT NULL DEFAULT '',
  address text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_school_guardians_license
  ON public.school_guardians (upper(school_license_code));

CREATE TABLE IF NOT EXISTS public.school_roster_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_license_code text NOT NULL,
  member_type text NOT NULL CHECK (member_type IN ('teacher', 'student')),
  full_name text NOT NULL,
  identity_number text NOT NULL DEFAULT '',
  education_level text NOT NULL DEFAULT 'sd' CHECK (education_level IN ('paud', 'sd', 'smp', 'sma', 'umum')),
  classroom_code text NOT NULL DEFAULT '',
  subject_focus text NOT NULL DEFAULT '',
  gender text NOT NULL DEFAULT 'L' CHECK (gender IN ('L', 'P')),
  guardian_id uuid REFERENCES public.school_guardians(id) ON DELETE SET NULL,
  profile_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'graduated')),
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_school_roster_license
  ON public.school_roster_entries (upper(school_license_code), member_type);

CREATE TABLE IF NOT EXISTS public.school_module_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_license_code text NOT NULL,
  operation_id text NOT NULL,
  education_level text NOT NULL DEFAULT 'sd',
  is_enabled boolean NOT NULL DEFAULT true,
  assigned_classes text[] NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_license_code, operation_id, education_level)
);

ALTER TABLE public.school_guardians ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_roster_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_module_allocations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "School staff can view school guardians" ON public.school_guardians;
CREATE POLICY "School staff can view school guardians"
  ON public.school_guardians FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND (
          p.role IN ('admin', 'enterprise_admin')
          OR (
            p.role IN ('teacher', 'school_admin')
            AND upper(coalesce(p.school_license_code, '')) = upper(school_guardians.school_license_code)
          )
        )
    )
  );

DROP POLICY IF EXISTS "School staff can manage school guardians" ON public.school_guardians;
CREATE POLICY "School staff can manage school guardians"
  ON public.school_guardians FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND (
          p.role IN ('admin', 'enterprise_admin')
          OR (
            p.role IN ('teacher', 'school_admin')
            AND upper(coalesce(p.school_license_code, '')) = upper(school_guardians.school_license_code)
          )
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND (
          p.role IN ('admin', 'enterprise_admin')
          OR (
            p.role IN ('teacher', 'school_admin')
            AND upper(coalesce(p.school_license_code, '')) = upper(school_guardians.school_license_code)
          )
        )
    )
  );

DROP POLICY IF EXISTS "School staff can view school roster" ON public.school_roster_entries;
CREATE POLICY "School staff can view school roster"
  ON public.school_roster_entries FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND (
          p.role IN ('admin', 'enterprise_admin')
          OR (
            p.role IN ('teacher', 'school_admin')
            AND upper(coalesce(p.school_license_code, '')) = upper(school_roster_entries.school_license_code)
          )
        )
    )
  );

DROP POLICY IF EXISTS "School staff can manage school roster" ON public.school_roster_entries;
CREATE POLICY "School staff can manage school roster"
  ON public.school_roster_entries FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND (
          p.role IN ('admin', 'enterprise_admin')
          OR (
            p.role IN ('teacher', 'school_admin')
            AND upper(coalesce(p.school_license_code, '')) = upper(school_roster_entries.school_license_code)
          )
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND (
          p.role IN ('admin', 'enterprise_admin')
          OR (
            p.role IN ('teacher', 'school_admin')
            AND upper(coalesce(p.school_license_code, '')) = upper(school_roster_entries.school_license_code)
          )
        )
    )
  );

DROP POLICY IF EXISTS "School staff can manage module allocations" ON public.school_module_allocations;
CREATE POLICY "School staff can manage module allocations"
  ON public.school_module_allocations FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND (
          p.role IN ('admin', 'enterprise_admin')
          OR (
            p.role IN ('teacher', 'school_admin')
            AND upper(coalesce(p.school_license_code, '')) = upper(school_module_allocations.school_license_code)
          )
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND (
          p.role IN ('admin', 'enterprise_admin')
          OR (
            p.role IN ('teacher', 'school_admin')
            AND upper(coalesce(p.school_license_code, '')) = upper(school_module_allocations.school_license_code)
          )
        )
    )
  );

-- Drop old 0-arg signature cleanly if replacing with default parameter
DROP FUNCTION IF EXISTS public.get_school_panel_overview();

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
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('has_license', false, 'reason', 'Autentikasi diperlukan.');
  END IF;

  SELECT * INTO v_prof FROM public.profiles WHERE id = v_uid;
  IF NOT FOUND OR v_prof.role NOT IN ('teacher', 'school_admin', 'enterprise_admin', 'admin') THEN
    RETURN jsonb_build_object('has_license', false, 'reason', 'Panel Sekolah khusus untuk Guru, Admin Sekolah, atau Enterprise Admin.');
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

  RETURN jsonb_build_object(
    'has_license', true,
    'license', to_jsonb(v_lic),
    'classrooms', v_classrooms,
    'members', v_members,
    'operation_stats', v_stats,
    'guardians', v_guardians,
    'roster_entries', v_roster,
    'module_allocations', v_allocations
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_school_panel_overview(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_school_panel_overview(text) TO authenticated;

-- Helper: resolve writable school code for caller
CREATE OR REPLACE FUNCTION public._resolve_writable_school_code(p_requested_code text DEFAULT NULL)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_prof record;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Autentikasi diperlukan.';
  END IF;
  SELECT * INTO v_prof FROM public.profiles WHERE id = v_uid;
  IF NOT FOUND OR v_prof.role NOT IN ('teacher', 'school_admin', 'enterprise_admin', 'admin') THEN
    RAISE EXCEPTION 'Akses ditolak: hanya Guru, Admin Sekolah, atau Enterprise Admin.';
  END IF;
  IF v_prof.role IN ('enterprise_admin', 'admin') AND coalesce(trim(p_requested_code), '') <> '' THEN
    RETURN upper(trim(p_requested_code));
  END IF;
  IF coalesce(trim(v_prof.school_license_code), '') = '' THEN
    RAISE EXCEPTION 'Kode lisensi sekolah belum terhubung pada akun ini.';
  END IF;
  RETURN upper(trim(v_prof.school_license_code));
END;
$$;

-- RPC: Upsert Guardian
CREATE OR REPLACE FUNCTION public.upsert_school_guardian(
  p_id uuid DEFAULT NULL,
  p_school_license_code text DEFAULT NULL,
  p_full_name text DEFAULT '',
  p_relationship text DEFAULT 'Orang Tua',
  p_phone text DEFAULT '',
  p_email text DEFAULT '',
  p_occupation text DEFAULT '',
  p_address text DEFAULT '',
  p_status text DEFAULT 'active'
)
RETURNS public.school_guardians
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code text := public._resolve_writable_school_code(p_school_license_code);
  v_row public.school_guardians;
BEGIN
  IF coalesce(trim(p_full_name), '') = '' THEN
    RAISE EXCEPTION 'Nama wali murid wajib diisi.';
  END IF;

  IF p_id IS NOT NULL THEN
    UPDATE public.school_guardians
    SET full_name = trim(p_full_name),
        relationship = coalesce(nullif(trim(p_relationship), ''), 'Orang Tua'),
        phone = trim(coalesce(p_phone, '')),
        email = trim(coalesce(p_email, '')),
        occupation = trim(coalesce(p_occupation, '')),
        address = trim(coalesce(p_address, '')),
        status = CASE WHEN p_status IN ('active', 'inactive') THEN p_status ELSE 'active' END
    WHERE id = p_id AND upper(school_license_code) = v_code
    RETURNING * INTO v_row;
    IF FOUND THEN RETURN v_row; END IF;
  END IF;

  INSERT INTO public.school_guardians (
    school_license_code, full_name, relationship, phone, email, occupation, address, status, created_by
  )
  VALUES (
    v_code,
    trim(p_full_name),
    coalesce(nullif(trim(p_relationship), ''), 'Orang Tua'),
    trim(coalesce(p_phone, '')),
    trim(coalesce(p_email, '')),
    trim(coalesce(p_occupation, '')),
    trim(coalesce(p_address, '')),
    CASE WHEN p_status IN ('active', 'inactive') THEN p_status ELSE 'active' END,
    auth.uid()
  )
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_school_guardian(uuid, text, text, text, text, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.upsert_school_guardian(uuid, text, text, text, text, text, text, text, text) TO authenticated;

-- RPC: Delete Guardian
CREATE OR REPLACE FUNCTION public.delete_school_guardian(
  p_id uuid,
  p_school_license_code text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code text := public._resolve_writable_school_code(p_school_license_code);
BEGIN
  DELETE FROM public.school_guardians
  WHERE id = p_id AND upper(school_license_code) = v_code;
  RETURN jsonb_build_object('deleted', true, 'id', p_id);
END;
$$;

REVOKE ALL ON FUNCTION public.delete_school_guardian(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_school_guardian(uuid, text) TO authenticated;

-- RPC: Upsert Roster Entry (Guru / Siswa)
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
  v_row public.school_roster_entries;
BEGIN
  IF coalesce(trim(p_full_name), '') = '' THEN
    RAISE EXCEPTION 'Nama guru/siswa wajib diisi.';
  END IF;

  IF p_id IS NOT NULL THEN
    UPDATE public.school_roster_entries
    SET member_type = CASE WHEN p_member_type IN ('teacher', 'student') THEN p_member_type ELSE 'student' END,
        full_name = trim(p_full_name),
        identity_number = trim(coalesce(p_identity_number, '')),
        education_level = CASE WHEN p_education_level IN ('paud', 'sd', 'smp', 'sma', 'umum') THEN p_education_level ELSE 'sd' END,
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
    CASE WHEN p_education_level IN ('paud', 'sd', 'smp', 'sma', 'umum') THEN p_education_level ELSE 'sd' END,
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

REVOKE ALL ON FUNCTION public.upsert_school_roster_entry(uuid, text, text, text, text, text, text, text, text, uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.upsert_school_roster_entry(uuid, text, text, text, text, text, text, text, text, uuid, text, text) TO authenticated;

-- RPC: Delete Roster Entry
CREATE OR REPLACE FUNCTION public.delete_school_roster_entry(
  p_id uuid,
  p_school_license_code text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code text := public._resolve_writable_school_code(p_school_license_code);
BEGIN
  DELETE FROM public.school_roster_entries
  WHERE id = p_id AND upper(school_license_code) = v_code;
  RETURN jsonb_build_object('deleted', true, 'id', p_id);
END;
$$;

REVOKE ALL ON FUNCTION public.delete_school_roster_entry(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_school_roster_entry(uuid, text) TO authenticated;

-- Seed authentic school Master Data (only if tables currently empty)
DO $$
DECLARE
  v_g1 uuid;
  v_g2 uuid;
  v_g3 uuid;
  v_g4 uuid;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.school_guardians LIMIT 1) THEN
    INSERT INTO public.school_guardians (school_license_code, full_name, relationship, phone, email, occupation, address)
    VALUES ('JRM-ENT-2026-SDN01M', 'Bapak Hendra Wijaya', 'Ayah', '0812-3456-7801', 'hendra.wijaya@example.id', 'Wiraswasta', 'Jl. Mojopahit No. 14, Mojokerto')
    RETURNING id INTO v_g1;

    INSERT INTO public.school_guardians (school_license_code, full_name, relationship, phone, email, occupation, address)
    VALUES ('JRM-ENT-2026-SDN01M', 'Ibu Siti Rahmawati', 'Ibu', '0813-5501-8892', 'siti.rahma@example.id', 'Pegawai Negeri Sipil', 'Jl. Gajah Mada No. 28, Mojokerto')
    RETURNING id INTO v_g2;

    INSERT INTO public.school_guardians (school_license_code, full_name, relationship, phone, email, occupation, address)
    VALUES ('JRM-SCH-2026-SMAN5B', 'Bapak Agus Santoso', 'Ayah', '0821-4402-1190', 'agus.santoso@example.id', 'Guru SMP', 'Jl. Ahmad Yani No. 72, Bandung')
    RETURNING id INTO v_g3;

    INSERT INTO public.school_guardians (school_license_code, full_name, relationship, phone, email, occupation, address)
    VALUES ('JRM-TRL-2026-SDDEMO', 'Ibu Dewi Lestari', 'Ibu', '0856-7712-3344', 'dewi.lestari@example.id', 'Ibu Rumah Tangga', 'Jl. Pahlawan No. 9')
    RETURNING id INTO v_g4;

    INSERT INTO public.school_roster_entries (
      school_license_code, member_type, full_name, identity_number, education_level,
      classroom_code, subject_focus, gender, guardian_id, status
    )
    VALUES
      ('JRM-ENT-2026-SDN01M', 'teacher', 'Ibu Ratna Sari, S.Pd', '198604122010012011', 'sd', 'KLS-SDN01-4A', 'Wali Kelas 4A · Matematika & Jarimatika', 'P', NULL, 'active'),
      ('JRM-ENT-2026-SDN01M', 'teacher', 'Bapak Dimas Pratama, S.Pd', '199107152019031008', 'paud', 'KLS-SDN01-1B', 'Guru Kelas 1B & PAUD Fondasi', 'L', NULL, 'active'),
      ('JRM-ENT-2026-SDN01M', 'student', 'Ananda Rafi Wijaya', '0154829101', 'sd', 'KLS-SDN01-4A', 'Kelas 4A', 'L', v_g1, 'active'),
      ('JRM-ENT-2026-SDN01M', 'student', 'Nabila Putri Rahma', '0154829102', 'sd', 'KLS-SDN01-4A', 'Kelas 4A', 'P', v_g2, 'active'),
      ('JRM-ENT-2026-SDN01M', 'student', 'Kaysa Aulia', '0167821004', 'paud', 'KLS-SDN01-1B', 'Kelas 1B / PAUD', 'P', v_g2, 'active'),
      ('JRM-SCH-2026-SMAN5B', 'teacher', 'Ibu Nadia Kusuma, M.Pd', '198209202008012004', 'sma', 'KLS-SMAN5-11A', 'Matematika Tingkat Lanjut & Trigonometri', 'P', NULL, 'active'),
      ('JRM-SCH-2026-SMAN5B', 'student', 'Fajar Nugroho Santoso', '0089145210', 'sma', 'KLS-SMAN5-11A', 'Kelas 11 IPA 1', 'L', v_g3, 'active'),
      ('JRM-TRL-2026-SDDEMO', 'teacher', 'Guru Uji Coba SD', '199301012020012001', 'sd', 'KLS-SDDEMO-3', 'Matematika Fase B', 'P', NULL, 'active'),
      ('JRM-TRL-2026-SDDEMO', 'student', 'Bima Pratama (Demo)', '0161002001', 'sd', 'KLS-SDDEMO-3', 'Kelas 3 Demo', 'L', v_g4, 'active');
  END IF;
END $$;
