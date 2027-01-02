-- 0012: School Identity / Kop Surat Settings & Structured Level-Based School Curriculum

CREATE TABLE IF NOT EXISTS public.school_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_license_code text NOT NULL UNIQUE,
  institution_foundation text NOT NULL DEFAULT 'DINAS PENDIDIKAN / YAYASAN PENYELENGGARA',
  school_name text NOT NULL DEFAULT '',
  npsn text NOT NULL DEFAULT '',
  accreditation text NOT NULL DEFAULT 'A',
  address text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  website text NOT NULL DEFAULT '',
  logo_data_url text NOT NULL DEFAULT '',
  principal_name text NOT NULL DEFAULT '',
  principal_nip text NOT NULL DEFAULT '',
  report_city text NOT NULL DEFAULT 'Indonesia',
  academic_year text NOT NULL DEFAULT '2026/2027',
  semester text NOT NULL DEFAULT 'Genap' CHECK (semester IN ('Ganjil', 'Genap')),
  kkm_threshold int NOT NULL DEFAULT 75 CHECK (kkm_threshold BETWEEN 50 AND 100),
  footer_note text NOT NULL DEFAULT 'Dokumen ini diterbitkan melalui Sistem Informasi Manajemen Pembelajaran Jarimatika 3D.',
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.school_curriculum_units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_license_code text NOT NULL,
  unit_code text NOT NULL,
  education_level text NOT NULL CHECK (education_level IN ('paud', 'sd', 'smp', 'sma', 'umum')),
  fase_label text NOT NULL DEFAULT '',
  grade_label text NOT NULL DEFAULT '',
  order_index int NOT NULL DEFAULT 1,
  title text NOT NULL DEFAULT '',
  operation_id text NOT NULL,
  problem_variant text NOT NULL DEFAULT '',
  prerequisite_unit_code text NOT NULL DEFAULT '',
  target_accuracy int NOT NULL DEFAULT 75,
  min_practice_count int NOT NULL DEFAULT 5,
  teacher_notes text NOT NULL DEFAULT '',
  is_enabled boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_license_code, unit_code)
);

CREATE INDEX IF NOT EXISTS idx_school_curriculum_license
  ON public.school_curriculum_units (upper(school_license_code), education_level, order_index);

ALTER TABLE public.school_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_curriculum_units ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "School members can view school settings" ON public.school_settings;
CREATE POLICY "School members can view school settings"
  ON public.school_settings FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND (
          p.role IN ('admin', 'enterprise_admin')
          OR upper(coalesce(p.school_license_code, '')) = upper(school_settings.school_license_code)
        )
    )
  );

DROP POLICY IF EXISTS "School staff can manage school settings" ON public.school_settings;
CREATE POLICY "School staff can manage school settings"
  ON public.school_settings FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND (
          p.role IN ('admin', 'enterprise_admin')
          OR (
            p.role IN ('teacher', 'school_admin')
            AND upper(coalesce(p.school_license_code, '')) = upper(school_settings.school_license_code)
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
            AND upper(coalesce(p.school_license_code, '')) = upper(school_settings.school_license_code)
          )
        )
    )
  );

DROP POLICY IF EXISTS "School members can view curriculum units" ON public.school_curriculum_units;
CREATE POLICY "School members can view curriculum units"
  ON public.school_curriculum_units FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND (
          p.role IN ('admin', 'enterprise_admin')
          OR upper(coalesce(p.school_license_code, '')) = upper(school_curriculum_units.school_license_code)
        )
    )
  );

DROP POLICY IF EXISTS "School staff can manage curriculum units" ON public.school_curriculum_units;
CREATE POLICY "School staff can manage curriculum units"
  ON public.school_curriculum_units FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND (
          p.role IN ('admin', 'enterprise_admin')
          OR (
            p.role IN ('teacher', 'school_admin')
            AND upper(coalesce(p.school_license_code, '')) = upper(school_curriculum_units.school_license_code)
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
            AND upper(coalesce(p.school_license_code, '')) = upper(school_curriculum_units.school_license_code)
          )
        )
    )
  );

-- Update get_school_panel_overview to also return school_settings & school_curriculum_units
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

-- RPC: Upsert School Kop Surat & Identity Settings
CREATE OR REPLACE FUNCTION public.upsert_school_settings(
  p_school_license_code text DEFAULT NULL,
  p_institution_foundation text DEFAULT '',
  p_school_name text DEFAULT '',
  p_npsn text DEFAULT '',
  p_accreditation text DEFAULT 'A',
  p_address text DEFAULT '',
  p_phone text DEFAULT '',
  p_email text DEFAULT '',
  p_website text DEFAULT '',
  p_logo_data_url text DEFAULT '',
  p_principal_name text DEFAULT '',
  p_principal_nip text DEFAULT '',
  p_report_city text DEFAULT 'Indonesia',
  p_academic_year text DEFAULT '2026/2027',
  p_semester text DEFAULT 'Genap',
  p_kkm_threshold int DEFAULT 75,
  p_footer_note text DEFAULT ''
)
RETURNS public.school_settings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code text := public._resolve_writable_school_code(p_school_license_code);
  v_row public.school_settings;
BEGIN
  INSERT INTO public.school_settings (
    school_license_code, institution_foundation, school_name, npsn, accreditation,
    address, phone, email, website, logo_data_url,
    principal_name, principal_nip, report_city, academic_year, semester,
    kkm_threshold, footer_note, updated_at
  )
  VALUES (
    v_code,
    trim(coalesce(p_institution_foundation, '')),
    trim(coalesce(p_school_name, '')),
    trim(coalesce(p_npsn, '')),
    trim(coalesce(p_accreditation, 'A')),
    trim(coalesce(p_address, '')),
    trim(coalesce(p_phone, '')),
    trim(coalesce(p_email, '')),
    trim(coalesce(p_website, '')),
    coalesce(p_logo_data_url, ''),
    trim(coalesce(p_principal_name, '')),
    trim(coalesce(p_principal_nip, '')),
    trim(coalesce(p_report_city, 'Indonesia')),
    trim(coalesce(p_academic_year, '2026/2027')),
    CASE WHEN p_semester IN ('Ganjil', 'Genap') THEN p_semester ELSE 'Genap' END,
    greatest(50, least(100, coalesce(p_kkm_threshold, 75))),
    trim(coalesce(p_footer_note, '')),
    now()
  )
  ON CONFLICT (school_license_code) DO UPDATE SET
    institution_foundation = EXCLUDED.institution_foundation,
    school_name = EXCLUDED.school_name,
    npsn = EXCLUDED.npsn,
    accreditation = EXCLUDED.accreditation,
    address = EXCLUDED.address,
    phone = EXCLUDED.phone,
    email = EXCLUDED.email,
    website = EXCLUDED.website,
    logo_data_url = EXCLUDED.logo_data_url,
    principal_name = EXCLUDED.principal_name,
    principal_nip = EXCLUDED.principal_nip,
    report_city = EXCLUDED.report_city,
    academic_year = EXCLUDED.academic_year,
    semester = EXCLUDED.semester,
    kkm_threshold = EXCLUDED.kkm_threshold,
    footer_note = EXCLUDED.footer_note,
    updated_at = now()
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_school_settings(text, text, text, text, text, text, text, text, text, text, text, text, text, text, text, int, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.upsert_school_settings(text, text, text, text, text, text, text, text, text, text, text, text, text, text, text, int, text) TO authenticated;

-- RPC: Upsert School Curriculum Unit (enable/disable, target accuracy, teacher notes, order)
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
  v_row public.school_curriculum_units;
BEGIN
  IF coalesce(trim(p_unit_code), '') = '' THEN
    RAISE EXCEPTION 'Kode unit kurikulum wajib diisi.';
  END IF;

  INSERT INTO public.school_curriculum_units (
    school_license_code, unit_code, education_level, fase_label, grade_label,
    order_index, title, operation_id, problem_variant, prerequisite_unit_code,
    target_accuracy, min_practice_count, teacher_notes, is_enabled, updated_at
  )
  VALUES (
    v_code,
    trim(p_unit_code),
    CASE WHEN p_education_level IN ('paud','sd','smp','sma','umum') THEN p_education_level ELSE 'sd' END,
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

REVOKE ALL ON FUNCTION public.upsert_school_curriculum_unit(text, text, text, text, text, int, text, text, text, text, int, int, text, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.upsert_school_curriculum_unit(text, text, text, text, text, int, text, text, text, text, int, int, text, boolean) TO authenticated;

-- RPC: Read school curriculum & settings for any authenticated member (student/teacher/admin)
CREATE OR REPLACE FUNCTION public.get_student_school_curriculum()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_prof record;
  v_lic record;
  v_settings jsonb;
  v_units jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('linked', false);
  END IF;
  SELECT * INTO v_prof FROM public.profiles WHERE id = v_uid;
  IF NOT FOUND OR coalesce(trim(v_prof.school_license_code), '') = '' THEN
    RETURN jsonb_build_object('linked', false);
  END IF;

  SELECT license_key, holder_name, plan, education_levels, status
  INTO v_lic
  FROM public.licenses
  WHERE upper(license_key) = upper(trim(v_prof.school_license_code))
  LIMIT 1;

  SELECT to_jsonb(s)
  INTO v_settings
  FROM public.school_settings s
  WHERE upper(s.school_license_code) = upper(trim(v_prof.school_license_code))
  LIMIT 1;

  SELECT coalesce(jsonb_agg(to_jsonb(cu) ORDER BY cu.education_level, cu.order_index ASC), '[]'::jsonb)
  INTO v_units
  FROM public.school_curriculum_units cu
  WHERE upper(cu.school_license_code) = upper(trim(v_prof.school_license_code));

  RETURN jsonb_build_object(
    'linked', true,
    'license', to_jsonb(v_lic),
    'settings', v_settings,
    'curriculum_units', v_units
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_student_school_curriculum() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_student_school_curriculum() TO authenticated;

-- Seed default Kop Surat settings for active school licenses
INSERT INTO public.school_settings (
  school_license_code, institution_foundation, school_name, npsn, accreditation,
  address, phone, email, website, principal_name, principal_nip, report_city, academic_year, semester, kkm_threshold
)
VALUES
  (
    'JRM-ENT-2026-SDN01M',
    'PEMERINTAH KOTA MOJOKERTO · DINAS PENDIDIKAN DAN KEBUDAYAAN',
    'SD NEGERI 01 MOJOKERTO',
    '20534781',
    'A (Unggul)',
    'Jl. Mojopahit No. 120, Kel. Sentanan, Kec. Kranggan, Kota Mojokerto, Jawa Timur 61312',
    '(0321) 321456',
    'tu@sdn01mojokerto.sch.id',
    'https://sdn01mojokerto.sch.id',
    'Dra. Hj. Endang Sulistyowati, M.Pd.',
    '196905141994032005',
    'Mojokerto',
    '2026/2027',
    'Genap',
    75
  ),
  (
    'JRM-SCH-2026-SMAN5B',
    'PEMERINTAH PROVINSI JAWA BARAT · DINAS PENDIDIKAN',
    'SMA NEGERI 5 BANDUNG',
    '20219256',
    'A (Unggul)',
    'Jl. Belitung No. 8, Merdeka, Kec. Sumur Bandung, Kota Bandung, Jawa Barat 40113',
    '(022) 4203890',
    'akademik@sman5bandung.sch.id',
    'https://sman5bandung.sch.id',
    'Drs. Heru Kuswanto, M.M.Pd.',
    '196811031995121002',
    'Bandung',
    '2026/2027',
    'Genap',
    78
  ),
  (
    'JRM-TRL-2026-SDDEMO',
    'YAYASAN PENDIDIKAN JARIMATIKA INDONESIA',
    'SD PERCONTOHAN JARIMATIKA NUSANTARA',
    '20000001',
    'A',
    'Jl. Merdeka Belajar No. 10, Jakarta Pusat',
    '(021) 5550199',
    'sekolah@jarimatika3d.id',
    'https://jarimatika3d.id',
    'Ibu Ratih Pramesti, M.Pd.',
    '198001012005012003',
    'Jakarta',
    '2026/2027',
    'Genap',
    75
  )
ON CONFLICT (school_license_code) DO NOTHING;
