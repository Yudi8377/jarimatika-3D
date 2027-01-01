-- ============================================================================
-- 0010_ai_treasure_vault_and_autonomous.sql
-- 1. Dukungan jawaban desimal pada public.progress (cth: -55.6)
-- 2. Brankas Harta Karun AI (vault_treasure) & Penangkapan Pengetahuan Otonom
--    pada public.ai_knowledge_entries untuk aset pengembangan Admin Enterprise
-- 3. Seed 28 Skenario Operasi Bilangan & Jarimatika Lanjutan/Ekstrem
-- ============================================================================

-- 1. Izinkan jawaban desimal di progress
ALTER TABLE public.progress
  ALTER COLUMN given_answer TYPE double precision USING given_answer::double precision;

-- 2. Perluas constraint & kolom governance pada ai_knowledge_entries
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.ai_knowledge_entries'::regclass
      AND conname = 'ai_knowledge_entries_category_check'
  ) THEN
    ALTER TABLE public.ai_knowledge_entries DROP CONSTRAINT ai_knowledge_entries_category_check;
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.ai_knowledge_entries'::regclass
      AND conname = 'ai_knowledge_entries_source_check'
  ) THEN
    ALTER TABLE public.ai_knowledge_entries DROP CONSTRAINT ai_knowledge_entries_source_check;
  END IF;
END $$;

ALTER TABLE public.ai_knowledge_entries
  ADD CONSTRAINT ai_knowledge_entries_category_check
    CHECK (category IN ('dasar', 'operasi', 'metode', 'custom_user', 'vault_advanced'));

ALTER TABLE public.ai_knowledge_entries
  ADD CONSTRAINT ai_knowledge_entries_source_check
    CHECK (source IN ('base', 'admin_update', 'vault_treasure', 'autonomous_ai'));

ALTER TABLE public.ai_knowledge_entries
  ADD COLUMN IF NOT EXISTS release_status text NOT NULL DEFAULT 'published'
    CHECK (release_status IN ('published', 'vault_treasure', 'archived')),
  ADD COLUMN IF NOT EXISTS difficulty_tier text NOT NULL DEFAULT 'dasar'
    CHECK (difficulty_tier IN ('dasar', 'menengah', 'mahir', 'ekstrem')),
  ADD COLUMN IF NOT EXISTS source_reference text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS formula_notation text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS sample_question text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS request_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS module_requested boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS auto_from_question text,
  ADD COLUMN IF NOT EXISTS suggested_template text DEFAULT 'mixed_expression',
  ADD COLUMN IF NOT EXISTS promoted_module_slug text;

UPDATE public.ai_knowledge_entries
SET release_status = CASE WHEN source IN ('base', 'admin_update') THEN 'published' ELSE 'vault_treasure' END
WHERE release_status IS NULL OR (source IN ('base', 'admin_update') AND is_active = true);

CREATE INDEX IF NOT EXISTS idx_ai_knowledge_release_demand
  ON public.ai_knowledge_entries (release_status, source, request_count DESC, priority DESC);

CREATE INDEX IF NOT EXISTS idx_ai_knowledge_module_requested
  ON public.ai_knowledge_entries (module_requested, request_count DESC);

-- Pastikan Enterprise Admin dapat mengelola penuh curriculum_modules
DROP POLICY IF EXISTS "Enterprise admins can manage curriculum modules" ON public.curriculum_modules;
CREATE POLICY "Enterprise admins can manage curriculum modules"
  ON public.curriculum_modules
  FOR ALL
  USING (public.is_enterprise_admin())
  WITH CHECK (public.is_enterprise_admin());

-- 3. SECURITY DEFINER RPC untuk menangkap pertanyaan luar-modul secara otonom ke Brankas Admin
--    Publik tidak bisa membaca Brankas (RLS SELECT membatasi is_active = true OR is_enterprise_admin()),
--    tetapi RPC aman ini mencatat/menghitung demand pertanyaan baru langsung ke Brankas Admin.
CREATE OR REPLACE FUNCTION public.capture_autonomous_knowledge(
  p_slug text,
  p_existing_vault_slug text DEFAULT NULL,
  p_title text DEFAULT 'Topik Baru dari Pertanyaan Siswa',
  p_category text DEFAULT 'vault_advanced',
  p_level_ids text[] DEFAULT ARRAY['smp', 'sma', 'umum'],
  p_operation_id text DEFAULT 'mixed_expression',
  p_keywords text[] DEFAULT '{}',
  p_answer_summary text DEFAULT '',
  p_why_explanation text DEFAULT '',
  p_step_by_step_guide text DEFAULT '',
  p_question text DEFAULT '',
  p_suggested_template text DEFAULT 'mixed_expression',
  p_formula_notation text DEFAULT '',
  p_module_requested boolean DEFAULT false,
  p_difficulty_tier text DEFAULT 'mahir',
  p_source_reference text DEFAULT 'Otonom AI dari Pertanyaan Pengguna'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  v_target_slug text;
  v_row public.ai_knowledge_entries%ROWTYPE;
  v_safe_cat text;
  v_safe_tier text;
BEGIN
  v_safe_cat := CASE
    WHEN p_category IN ('dasar', 'operasi', 'metode', 'custom_user', 'vault_advanced')
      THEN p_category
    ELSE 'vault_advanced'
  END;

  v_safe_tier := CASE
    WHEN p_difficulty_tier IN ('dasar', 'menengah', 'mahir', 'ekstrem')
      THEN p_difficulty_tier
    ELSE 'mahir'
  END;

  -- 1) Jika cocok dengan skenario yang sudah ada di Brankas (atau otonom), naikkan demand request_count
  IF p_existing_vault_slug IS NOT NULL AND length(trim(p_existing_vault_slug)) > 0 THEN
    UPDATE public.ai_knowledge_entries
    SET
      request_count = request_count + 1,
      module_requested = module_requested OR COALESCE(p_module_requested, false),
      auto_from_question = COALESCE(NULLIF(auto_from_question, ''), NULLIF(trim(p_question), '')),
      updated_at = now()
    WHERE slug = trim(p_existing_vault_slug)
    RETURNING * INTO v_row;

    IF FOUND THEN
      RETURN jsonb_build_object(
        'ok', true,
        'slug', v_row.slug,
        'created', false,
        'request_count', v_row.request_count,
        'module_requested', v_row.module_requested,
        'release_status', v_row.release_status
      );
    END IF;
  END IF;

  v_target_slug := regexp_replace(lower(trim(COALESCE(NULLIF(p_slug, ''), 'auto-' || to_char(now(), 'YYYYMMDDHH24MISS')))), '[^a-z0-9\-_]+', '-', 'g');
  v_target_slug := trim(both '-' from v_target_slug);
  IF length(v_target_slug) = 0 THEN
    v_target_slug := 'auto-' || substr(md5(random()::text), 1, 8);
  END IF;

  -- 2) Jika slug sudah ada (termasuk yang sudah dirilis atau otonom sebelumnya), catat permintaan
  SELECT * INTO v_row FROM public.ai_knowledge_entries WHERE slug = v_target_slug;
  IF FOUND THEN
    UPDATE public.ai_knowledge_entries
    SET
      request_count = request_count + 1,
      module_requested = module_requested OR COALESCE(p_module_requested, false),
      auto_from_question = COALESCE(NULLIF(auto_from_question, ''), NULLIF(trim(p_question), '')),
      updated_at = now()
    WHERE slug = v_target_slug
    RETURNING * INTO v_row;

    RETURN jsonb_build_object(
      'ok', true,
      'slug', v_row.slug,
      'created', false,
      'request_count', v_row.request_count,
      'module_requested', v_row.module_requested,
      'release_status', v_row.release_status
    );
  END IF;

  -- 3) Sisipkan pengetahuan otonom baru ke Brankas Harta Karun Admin (is_active = false, vault_treasure)
  INSERT INTO public.ai_knowledge_entries (
    slug, category, level_ids, operation_id, title, keywords,
    answer_summary, why_explanation, step_by_step_guide,
    requested_by, source, priority, is_active,
    release_status, difficulty_tier, source_reference, formula_notation,
    sample_question, request_count, module_requested, auto_from_question, suggested_template
  )
  VALUES (
    v_target_slug,
    v_safe_cat,
    COALESCE(NULLIF(p_level_ids, '{}'), ARRAY['smp', 'sma', 'umum']),
    COALESCE(NULLIF(trim(p_operation_id), ''), 'mixed_expression'),
    left(COALESCE(NULLIF(trim(p_title), ''), 'Temuan Otonom AI'), 180),
    COALESCE(p_keywords, '{}'),
    COALESCE(NULLIF(trim(p_answer_summary), ''), 'Pengetahuan adaptif hasil penalaran AI dari pertanyaan luar-modul.'),
    COALESCE(trim(p_why_explanation), ''),
    COALESCE(trim(p_step_by_step_guide), ''),
    'Penangkapan Otonom AI',
    'autonomous_ai',
    140,
    false,
    'vault_treasure',
    v_safe_tier,
    COALESCE(NULLIF(trim(p_source_reference), ''), 'Otonom AI dari Pertanyaan Pengguna'),
    COALESCE(trim(p_formula_notation), ''),
    left(COALESCE(NULLIF(trim(p_question), ''), ''), 240),
    1,
    COALESCE(p_module_requested, false),
    left(COALESCE(NULLIF(trim(p_question), ''), ''), 500),
    COALESCE(NULLIF(trim(p_suggested_template), ''), 'mixed_expression')
  )
  RETURNING * INTO v_row;

  RETURN jsonb_build_object(
    'ok', true,
    'slug', v_row.slug,
    'created', true,
    'request_count', v_row.request_count,
    'module_requested', v_row.module_requested,
    'release_status', v_row.release_status
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.request_module_enrichment(
  p_slug text,
  p_question text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  v_row public.ai_knowledge_entries%ROWTYPE;
BEGIN
  UPDATE public.ai_knowledge_entries
  SET
    module_requested = true,
    request_count = GREATEST(1, request_count) + 1,
    auto_from_question = COALESCE(NULLIF(auto_from_question, ''), NULLIF(trim(p_question), '')),
    updated_at = now()
  WHERE slug = trim(p_slug)
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'slug_not_found');
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'slug', v_row.slug,
    'request_count', v_row.request_count,
    'module_requested', v_row.module_requested
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.capture_autonomous_knowledge(
  text, text, text, text, text[], text, text[], text, text, text, text, text, text, boolean, text, text
) TO anon, authenticated;

GRANT EXECUTE ON FUNCTION public.request_module_enrichment(text, text) TO anon, authenticated;

-- 4. Seed 28 Skenario Brankas Harta Karun AI (unreleased: release_status = 'vault_treasure', is_active = false)
INSERT INTO public.ai_knowledge_entries (
  slug, category, level_ids, operation_id, title, keywords,
  answer_summary, why_explanation, step_by_step_guide,
  requested_by, source, priority, is_active,
  release_status, difficulty_tier, source_reference, formula_notation, sample_question, suggested_template
) VALUES
(
  'vault-kawan-kecil-besar-gabungan',
  'vault_advanced',
  ARRAY['paud', 'sd'],
  'addition',
  'Rumus Kawan Kecil (±5), Kawan Besar (±10) & Gabungan (±6 s.d. ±9)',
  ARRAY['kawan kecil', 'kawan besar', 'formula gabungan', 'kombinasi 5', 'kombinasi 10', 'jarimatika tambah kurang', 'teman kecil', 'teman besar'],
  'Saat jari satuan atau puluhan tidak cukup dibuka langsung, gunakan komplemen terhadap 5 (Kawan Kecil: 1↔4, 2↔3) atau komplemen terhadap 10 (Kawan Besar: 1↔9, 2↔8, 3↔7, 4↔6, 5↔5), serta Formula Gabungan untuk +6 s.d. +9 saat jempol sudah terbuka.',
  'Mengapa rumus Kawan Kecil dan Kawan Besar dipakai? Karena setiap tangan memakai sistem biquinary (4 jari kecil bernilai 1 dan 1 jempol bernilai 5). Menukar perubahan dengan komplemen 5 atau 10 menjaga tangan tetap sinkron tanpa menghitung satu per satu.',
  '1) Cek apakah jari kecil cukup; 2) Jika jempol cukup pakai Kawan Kecil (+n = +5 − (5−n)); 3) Jika melewati 9 pakai Kawan Besar (+n = +10 kiri − (10−n)); 4) Untuk +6..+9 saat jempol terpakai, gabungkan +5 & +10.',
  'Katalog Brankas Admin',
  'vault_treasure',
  125,
  false,
  'vault_treasure',
  'menengah',
  'Jarimatika Standar Indonesia (Septi Peni Wulandani)',
  '+a = +5 − (5−a) | +a = +10 − (10−a) | +a = −5 + (a−5) + 10',
  '38 + 47 − 29',
  'mixed_expression'
),
(
  'vault-chisanbop-buddy-chain',
  'vault_advanced',
  ARRAY['sd', 'umum'],
  'addition',
  'Chisanbop Buddy Pairs & Penjumlahan Rantai Multi-Baris hingga Ribuan',
  ARRAY['chisanbop', 'chisenbop', 'korea', 'buddy pairs', 'penjumlahan rantai', 'multi baris', 'ribuan', 'finger abacus'],
  'Metode Chisanbop (Korea) mengubah tangan menjadi sempoa taktil menggunakan pasangan 5 dan 10 (buddy pairs) dengan ritme ketukan jari cepat untuk menjumlahkan deret angka panjang serta tracking nilai ratusan/ribuan di ingatan.',
  'Mengapa Chisanbop efektif untuk penjumlahan beruntun panjang? Karena tiap jari disentuhkan berurutan seperti manik sempoa sehingga transisi carry dari satuan ke puluhan terjadi seketika tanpa menulis angka perantara.',
  '1) Letakkan jari di meja; 2) Ketuk jari satuan kanan dari telunjuk hingga kelingking (1–4) dan jempol = 5; 3) Saat carry ke puluhan kiri naikkan 1 jari kiri; 4) Ulangi per baris angka.',
  'Katalog Brankas Admin',
  'vault_treasure',
  120,
  false,
  'vault_treasure',
  'menengah',
  'Chisanbop / Chisenbop (Sung Jin Pai & Hang Young Pai, Korea)',
  'Carry_10 = −(10−a) kanan + 10 kiri berurutan per baris',
  '27 + 48 + 36 + 59',
  'mixed_expression'
),
(
  'vault-aha-pelangi-6digit',
  'vault_advanced',
  ARRAY['sd', 'smp'],
  'addition',
  'Metode AHA (Aritmatika Jari Pelangi hingga 6 Digit / Ratusan Ribu)',
  ARRAY['aha', 'jari pelangi', '6 digit', 'ratusan ribu', 'zona jari', 'ribuan jari'],
  'Metode AHA membagi kedua tangan menjadi zona nilai tempat bertingkat untuk menampung bilangan hingga 6 digit (satuan hingga ratus ribuan) dalam operasi hitung cepat tanpa alat.',
  'Mengapa pemetaan zona jari bisa melampaui 99? Karena setiap sesi gerakan memproses pasangan digit bernilai sama lalu mewariskan carry ke tahap digit berikutnya.',
  '1) Pecah angka 4–6 digit per dua angka; 2) Operasikan zona satuan-puluhan lalu simpan carry ratusan ke zona ribuan; 3) Gabungkan seluruh digit akhir.',
  'Katalog Brankas Admin',
  'vault_treasure',
  118,
  false,
  'vault_treasure',
  'mahir',
  'Metode AHA (Aritmatika Jari Pelangi Indonesia)',
  'N = ∑ (Kiriᵢ·10 + Kananᵢ) · 100ⁱ',
  '4.528 + 3.796',
  'mixed_expression'
),
(
  'vault-komplemen-basis-10n',
  'vault_advanced',
  ARRAY['sd', 'smp'],
  'subtraction',
  'Pengurangan Komplementer Basis 10ⁿ (All from 9, Last from 10)',
  ARRAY['komplemen', 'basis 10', 'all from 9 last from 10', '1000 kurang', 'pengurangan ribuan', 'nikhilam navatascaramam', 'pinjam nol'],
  'Untuk mengurangkan bilangan dari 100, 1.000, atau 10.000 (misal 1.000 − 364), kurangkan setiap digit dari 9 menggunakan Kawan Besar-9 di jari, kecuali digit terakhir dikurangkan dari 10.',
  'Mengapa rumus ini bekerja sempurna tanpa pinjam berantai? Karena 1.000 = 999 + 1, sehingga mengurangi 364 dari 999 tinggal mencari komplemen tiap digit terhadap 9 lalu +1 pada satuan (hasil 636).',
  '1) Tampilkan digit pengurang satu per satu di jari; 2) Digit puluhan/ratusan: cari pelengkap ke 9; 3) Digit satuan terakhir: cari pelengkap ke 10; 4) Gabungkan digit hasilnya.',
  'Katalog Brankas Admin',
  'vault_treasure',
  124,
  false,
  'vault_treasure',
  'menengah',
  'Vedic Sutra Nikhilam Navatascaramam Dashatah',
  '10ⁿ − d₁d₂…dₖ = (9−d₁)(9−d₂)…(10−dₖ)',
  '1000 − 364',
  'divisibility_mental'
),
(
  'vault-perkalian-sentuh-ujung-6-10',
  'vault_advanced',
  ARRAY['sd'],
  'multiplication',
  'Perkalian Sentuh Ujung Jari (Gypsy / Touching-Finger Method 6–10)',
  ARRAY['sentuh ujung jari', 'gypsy multiplication', 'touching finger', 'perkalian jari sentuh', '6-10 alternatif'],
  'Alternatif perkalian 6–10 dengan menomori jari tiap tangan 6 sampai 10, lalu mempertemukan ujung dua jari pengali. Jari di bawah/pada garis temu dijumlahkan × 10 sebagai puluhan, sedangkan jari sisa di atas dikalikan.',
  'Mengapa hasilnya identik dengan trik lipat kelingking? Karena jumlah jari pada dan di bawah garis sentuh sama persis dengan (a−5)+(b−5), sedangkan jari di atas garis sentuh tepat (10−a) dan (10−b).',
  '1) Beri label 6..10 di kedua telapak tangan; 2) Sentuhkan jari angka A dan B; 3) Hitung total jari di titik temu ke bawah × 10; 4) Kalikan jari sisa di atas.',
  'Katalog Brankas Admin',
  'vault_treasure',
  112,
  false,
  'vault_treasure',
  'dasar',
  'Metode Tradisional Eropa / Gypsy Finger Multiplication',
  '(a−5 + b−5)×10 + (10−a)(10−b)',
  '7 × 8 dengan sentuh jari',
  'jarimatika_advanced'
),
(
  'vault-perkalian-9-10jari',
  'vault_advanced',
  ARRAY['sd'],
  'multiplication',
  'Trik 10 Jari Perkalian 9 (9 × 1 s.d. 9 × 10)',
  ARRAY['perkalian 9', 'sembilan', '10 jari', 'lipat satu jari', '9 x'],
  'Buka 10 jari berdampingan. Untuk menghitung 9 × n, tekuk jari ke-n dari sebelah kiri. Banyaknya jari di sebelah kiri jari tertekuk menjadi puluhan, dan jari di sebelah kanan menjadi satuan.',
  'Mengapa trik menekuk 1 jari langsung menghasilkan perkalian 9? Karena 9 × n = 10(n − 1) + (10 − n); jari ke-n membagi 10 jari tepat menjadi (n − 1) jari di kiri dan (10 − n) jari di kanan.',
  '1) Buka seluruh 10 jari menghadap depan; 2) Hitung dari kiri sampai jari ke-n lalu tekuk; 3) Baca jari sebelah kiri sebagai puluhan dan jari sebelah kanan sebagai satuan.',
  'Katalog Brankas Admin',
  'vault_treasure',
  118,
  false,
  'vault_treasure',
  'dasar',
  'Jarimatika Klasik Perkalian 9',
  '9 × n = 10·(n−1) + (10−n)',
  '9 × 7',
  'jarimatika_advanced'
),
(
  'vault-perkalian-ruas-jari-1-4',
  'vault_advanced',
  ARRAY['paud', 'sd'],
  'multiplication',
  'Perkalian Ruas Jari Kecil 1–4 (Pemula PAUD & SD Awal)',
  ARRAY['perkalian 1-4', 'ruas jari', 'perkalian kecil', '3 x 4', '2 x 3'],
  'Untuk anak PAUD/SD kelas 1–2 yang baru mengenal perkalian 1–4, gunakan ruas-ruas jari (hingga 4 ruas per jari): buka A jari, lalu hitung B ruas pada setiap jari terbuka.',
  'Mengapa memakai ruas jari untuk 1–4? Karena setiap jari memiliki segmen ruas alami sehingga konsep penjumlahan berulang langsung tampak nyata pada fisik jari anak.',
  '1) Buka jari kiri sebanyak pengali pertama (A); 2) Hitung B ruas pada tiap jari yang terbuka; 3) Jumlahkan total ruas.',
  'Katalog Brankas Admin',
  'vault_treasure',
  110,
  false,
  'vault_treasure',
  'dasar',
  'Adaptasi Ruas Jari Asia & Jarimatika Pemula',
  'a × b = ∑ᵢ₌₁ᵃ b_ruas (1 ≤ a,b ≤ 4)',
  '3 × 4',
  'jarimatika_advanced'
),
(
  'vault-perkalian-21-25',
  'vault_advanced',
  ARRAY['smp', 'umum'],
  'jarimatika_advanced',
  'Jarimatika Perkalian Kelas 21–25 (Basis 400 + 20(T1+T2) + S1×S2)',
  ARRAY['perkalian 21', '21-25', '21 sampai 25', 'jarimatika lanjut', 'basis 400', '23 x 24'],
  'Pada rentang 21–25, simpan basis 400 di ingatan. Tampilkan selisih T₁ = a−20 di tangan kiri dan T₂ = b−20 di tangan kanan. Hasil = 400 + 20·(T₁ + T₂) + (T₁ × T₂).',
  'Mengapa basisnya 400 dan dikali 20? Karena secara aljabar (20 + x)(20 + y) = 400 + 20(x + y) + xy.',
  '1) Simpan 400; 2) Buka T₁ = a−20 di kiri dan T₂ = b−20 di kanan; 3) Tambahkan (T₁+T₂)×20 ke 400; 4) Tambahkan T₁×T₂.',
  'Katalog Brankas Admin',
  'vault_treasure',
  132,
  false,
  'vault_treasure',
  'menengah',
  'Jarimatika Perkalian Lanjut (Septi Peni Wulandani)',
  '(20+x)(20+y) = 400 + 20(x+y) + x·y',
  '23 × 24',
  'jarimatika_advanced'
),
(
  'vault-perkalian-26-30',
  'vault_advanced',
  ARRAY['smp', 'umum'],
  'jarimatika_advanced',
  'Jarimatika Perkalian Kelas 26–30 (Basis 600 + 30(T1+T2) + S1×S2)',
  ARRAY['perkalian 26', '26-30', '26 sampai 30', 'basis 600', '27 x 29'],
  'Untuk rentang 26–30, simpan dasar 600 di ingatan. Buka 5 jari kedua tangan lalu lipat T = (angka − 25) dari kelingking, sisanya S = (30 − angka) berdiri. Hasil = 600 + 30·(T₁ + T₂) + (S₁ × S₂).',
  'Mengapa rumusnya 600 + 30(T₁ + T₂) + (S₁ × S₂)? Karena (30 − S₁)(30 − S₂) = 900 − 30(10 − T₁ − T₂) + S₁S₂ = 600 + 30(T₁ + T₂) + S₁S₂!',
  '1) Simpan basis 600; 2) Lipat T₁ = a−25 & T₂ = b−25 dari kelingking; 3) Tambahkan 30 × (T₁+T₂); 4) Tambahkan hasil kali jari berdiri (S₁ × S₂).',
  'Katalog Brankas Admin',
  'vault_treasure',
  130,
  false,
  'vault_treasure',
  'mahir',
  'Jarimatika Lanjutan Indonesia (Derivasi Aljabar Presisi)',
  '600 + 30·(T₁+T₂) + (S₁×S₂)  [T=a−25, S=30−a]',
  '27 × 29',
  'jarimatika_advanced'
),
(
  'vault-perkalian-31-50',
  'vault_advanced',
  ARRAY['smp', 'sma', 'umum'],
  'jarimatika_advanced',
  'Jarimatika Perkalian Kelas 31–50 (Kelompok 31–35, 36–40, 41–45, 46–50)',
  ARRAY['perkalian 31', 'perkalian 40', 'perkalian 50', '31-50', 'kelompok tengah jarimatika'],
  'Pola Jarimatika berlanjut sistematis hingga 50: untuk kelompok bawah [B+T₁]×[B+T₂] = B² + B(T₁+T₂) + T₁T₂ (cth 31–35 basis 900; 41–45 basis 1.600); untuk kelompok atas [A−S₁]×[A−S₂] = A(A−10) + A(T₁+T₂) + S₁S₂ (cth 36–40 basis 1.200; 46–50 basis 2.000).',
  'Mengapa semua kelompok Jarimatika dari 6 sampai 100 punya pola yang sama persis? Karena identitas (10k+x)(10k+y) dan (10m−S₁)(10m−S₂) membentuk deret kuadrat & selisih teratur.',
  '1) Tentukan kelompok 5-an (31–35 s.d. 46–50); 2) Simpan ratusan dasarnya (900, 1200, 1600, 2000); 3) Gunakan jari T atau S; 4) Tambahkan kali satuannya.',
  'Katalog Brankas Admin',
  'vault_treasure',
  128,
  false,
  'vault_treasure',
  'mahir',
  'Generalisasi Aljabar Jarimatika 31–50',
  '36–40: 1200 + 40(T₁+T₂) + S₁S₂ | 46–50: 2000 + 50(T₁+T₂) + S₁S₂',
  '47 × 48',
  'jarimatika_advanced'
),
(
  'vault-perkalian-51-100',
  'vault_advanced',
  ARRAY['sma', 'umum'],
  'jarimatika_advanced',
  'Jarimatika Ekstrem Kelas 51–100 (hingga 91–95 & 96–100 Basis 9.000)',
  ARRAY['perkalian 51', 'perkalian 91', 'perkalian 96', '91-95', '96-100', 'perkalian jarimatika 100', 'jarimatika ekstrem', '93 x 94'],
  'Puncak sistem Jarimatika klasik mencakup kelas 51–55 s.d. 96–100! Untuk kelas 91–95: 8.100 + 90(T₁+T₂) + T₁T₂. Untuk kelas tertinggi 96–100: 9.000 + 100(T₁+T₂) + S₁S₂ (dengan aturan jari 0 = 10 saat S=0).',
  'Mengapa formula umum 100·m·(m−1) + 10m(T₁+T₂) + S₁S₂ berlaku mulus sampai 100? Karena pada m = 10 (rentang 96–100), 100·10·9 = 9.000 dan koefisien lipatan = 100 per jari.',
  '1) Kenali kelompok 5-an (91–95 basis 8.100, 96–100 basis 9.000); 2) Hitung T = selisih dari batas awal kelompok; 3) Kalikan jumlah jari dengan pengali kelipatan 10m; 4) Tambahkan hasil kali satuannya.',
  'Katalog Brankas Admin',
  'vault_treasure',
  136,
  false,
  'vault_treasure',
  'ekstrem',
  'Jarimatika Tingkat Tinggi 51–100 (SlideShare & Riset Jarimatika)',
  '91–95: 8100+90(T₁+T₂)+T₁T₂ | 96–100: 9000+100(T₁+T₂)+S₁S₂',
  '92 × 94',
  'jarimatika_advanced'
),
(
  'vault-perkalian-lintas-kelompok',
  'vault_advanced',
  ARRAY['sd', 'smp'],
  'jarimatika_advanced',
  'Jarimatika Perkalian Lintas Kelompok / Kombinasi (cth: 8 × 14, 13 × 22)',
  ARRAY['lintas kelompok', 'perkalian kombinasi', '1 digit kali 2 digit', '5p + s1 s2', '10p + s1 s2', '7 x 14', '8 x 17'],
  'Saat kedua bilangan berada di kelompok berbeda, gunakan jembatan aljabar Jarimatika atau sifat distributif: misal (10−S₁)(10+T₂) = 100 + 10(T₂−S₁) − S₁T₂ dengan tangan kiri menyimpan puluhan.',
  'Mengapa menggeser satu bilangan ke patokan 10 terdekat berhasil? Karena hukum distributif menjaga keseimbangan nilai tempat sehingga tetap bisa dibentuk di tangan.',
  '1) Bentuk faktor pertama di kiri dan faktor kedua di kanan; 2) Terapkan jembatan distributif ke patokan 10 terdekat; 3) Jumlahkan hasil puluhan dan satuannya.',
  'Katalog Brankas Admin',
  'vault_treasure',
  126,
  false,
  'vault_treasure',
  'mahir',
  'Pengembangan Jarimatika Lintas Kelompok (UIN Suska & Riset Pedagogik)',
  '(10−S₁)(10+T₂) = 10(10 + T₂ − S₁) − S₁·T₂',
  '8 × 14',
  'jarimatika_advanced'
),
(
  'vault-nikhilam-basis-100-1000',
  'vault_advanced',
  ARRAY['smp', 'sma', 'umum'],
  'jarimatika_advanced',
  'Perkalian Jari Bantu Dekat Basis 100 & 1000 (Nikhilam: 98 × 97, 996 × 994)',
  ARRAY['nikhilam', 'basis 100', 'basis 1000', '98 x 97', '103 x 104', 'defisiensi', 'perkalian dekat 100', 'vedic'],
  'Untuk bilangan dekat 100 atau 1.000 (misal 98 × 97), tampilkan selisih dari basis di jari (2 jari kiri, 3 jari kanan). Bagian depan = 98 − 3 = 95; bagian belakang = 2 × 3 = 06 → hasil 9.506!',
  'Mengapa cukup menampilkan selisih kecilnya di jari? Karena (B − d₁)(B − d₂) = B·(B − d₁ − d₂) + d₁·d₂ sehingga otak hanya mengalikan angka kecil di jari.',
  '1) Bentuk selisih d₁ dari 100 di jari kiri & d₂ di jari kanan; 2) Kurangi silang: (A − d₂) sebagai ratusan/ribuan; 3) Kalikan d₁ × d₂ sebagai 2 digit belakang.',
  'Katalog Brankas Admin',
  'vault_treasure',
  138,
  false,
  'vault_treasure',
  'mahir',
  'Vedic Sutra Nikhilam & Yavadunam',
  '(B − d₁)(B − d₂) = B·(B − d₁ − d₂) + d₁·d₂',
  '98 × 97',
  'jarimatika_advanced'
),
(
  'vault-perkalian-11-dan-kembar-10',
  'vault_advanced',
  ARRAY['sd', 'smp', 'umum'],
  'jarimatika_advanced',
  'Perkalian Kilat ×11 & Pasangan Puluhan Sama Satuannya 10 (cth: 43 × 47)',
  ARRAY['perkalian 11', 'kali 11', 'ekadhikena', '43 x 47', 'satuan jumlah 10', 'puluhan sama', 'trik perkalian cepat'],
  '1) Perkalian ab × 11: sisipkan (a + b) di tengah digit a dan b. 2) Perkalian puluhan sama dengan jumlah satuan = 10 (misal 43 × 47): depan = P×(P+1) = 4×5 = 20; belakang = 3×7 = 21 → 2.021!',
  'Mengapa cara ini bekerja seketika? Karena (10P + u)(10P + (10−u)) = 100·P(P+1) + u(10−u) dan ab × 11 = 100a + 10(a+b) + b.',
  'Untuk P_kembar: 1) Tangan kiri hitung P×(P+1) sebagai ratusan; 2) Tangan kanan hitung S₁×S₂ sebagai satuan; 3) Rangkai keduanya.',
  'Katalog Brankas Admin',
  'vault_treasure',
  129,
  false,
  'vault_treasure',
  'menengah',
  'Vedic Ekadhikena Purvena & Antyayordasake',
  '(10P+u)(10P+10−u) = 100·P(P+1) + u(10−u)',
  '43 × 47 atau 74 × 11',
  'jarimatika_advanced'
),
(
  'vault-pembagian-3digit-dan-sisa',
  'vault_advanced',
  ARRAY['sd', 'smp'],
  'division',
  'Pembagian Jarimatika 2–3 Digit & Pembagian Bersisa ala Chisanbop (cth: 50 ÷ 8)',
  ARRAY['pembagian 3 digit', 'pembagian bersisa', 'sisa bagi', 'modulo pembagian', 'ns + 10', '245 bagi 5', '50 bagi 8'],
  'Pembagian Jarimatika lanjut ((NS+10):S₁ = S₂) serta pembagian 3 digit dan pembagian bersisa menggunakan pengurangan berulang/blok puluhan di jari (cth 50 ÷ 8 = 6 sisa 2 atau 6,25).',
  'Mengapa pembagian bersisa mudah divisualisasikan di jari? Karena jari kiri menghitung berapa kali pembagi berhasil mengurangi, sementara jari kanan langsung memegang sisa terakhir.',
  '1) Simpan bilangan dibagi; 2) Cari kelipatan pembagi terdekat dengan formasi jari; 3) Tangan kiri catat hasil bagi, tangan kanan pegang sisa.',
  'Katalog Brankas Admin',
  'vault_treasure',
  120,
  false,
  'vault_treasure',
  'menengah',
  'Jarimatika Pembagian Lanjut & Chisanbop Division',
  'N = q·d + r  (0 ≤ r < d)',
  '50 ÷ 8 (hasil & sisa)',
  'divisibility_mental'
),
(
  'vault-trachtenberg-jari',
  'vault_advanced',
  ARRAY['smp', 'sma', 'umum'],
  'divisibility_mental',
  'Sistem Trachtenberg dengan Dua Penunjuk Jari (×5, ×6, ×7, ×9, ×11, ×12 & UT/NT)',
  ARRAY['trachtenberg', 'neighbor finger', 'tetangga jari', 'ut nt', 'perkalian cepat panjang', 'dua jari penunjuk'],
  'Metode Trachtenberg menggunakan dua jari (jari penunjuk angka aktif & jari "tetangga" di kanannya) untuk mengalikan bilangan sepanjang apa pun tanpa menghafal tabel (×6, ×7, ×9, ×11, ×12 serta pembagian pasangan digit UT/NT).',
  'Mengapa Trachtenberg memakai dua jari penunjuk? Karena perkalian digit dipecah menjadi operasi sangat ringan terhadap tetangga kanannya sambil carry maksimal 1–2 di jari.',
  '1) Letakkan dua jari pada digit kanan dan tetangganya (0 di kanan angka); 2) Terapkan aturan pengali dari kanan ke kiri; 3) Bawa carry ke digit kiri.',
  'Katalog Brankas Admin',
  'vault_treasure',
  134,
  false,
  'vault_treasure',
  'ekstrem',
  'Jakow Trachtenberg Speed System of Basic Mathematics',
  '×11: dᵢ + nᵢ | ×12: 2dᵢ + nᵢ | ×6: dᵢ + ⌊nᵢ/2⌋ + 5·(dᵢ mod 2)',
  '437 × 12 metode Trachtenberg',
  'divisibility_mental'
),
(
  'vault-perkalian-silang-butterfly',
  'vault_advanced',
  ARRAY['smp', 'sma', 'umum'],
  'jarimatika_advanced',
  'Perkalian Silang Vertically & Crosswise 2–3 Digit (cth: 456 × 258)',
  ARRAY['vertically and crosswise', 'urdhva tiryagbhyam', 'perkalian silang', 'butterfly multiplication', '3 digit kali 3 digit', 'carry di jari'],
  'Perkalian dua atau tiga digit sembarang (seperti 456 × 258 = 117.648) secara sebaris memakai jari sebagai penyimpan carry sementara dari kolom satuan hingga puluh ribuan.',
  'Mengapa Urdhva Tiryagbhyam bisa menghitung perkalian 3×3 digit sebaris? Karena setiap posisi pangkat 10 mengumpulkan pasangan digit yang derajatnya berjumlah sama, dan jari menampung carry sementara.',
  '1) Kalikan ujung kanan; 2) Silang 2 digit + carry; 3) Silang 3 digit + carry; 4) Silang kiri; 5) Ujung kiri.',
  'Katalog Brankas Admin',
  'vault_treasure',
  135,
  false,
  'vault_treasure',
  'ekstrem',
  'Vedic Sutra Urdhva-Tiryagbhyam (Butterfly Method)',
  '∑ₖ₌₀²ⁿ (∑ᵢ₊ⱼ₌ₖ aᵢ·bⱼ) · 10ᵏ',
  '456 × 258',
  'jarimatika_advanced'
),
(
  'vault-selisih-kuadrat-simetris',
  'vault_advanced',
  ARRAY['smp', 'sma'],
  'jarimatika_advanced',
  'Perkalian Simetris Selisih Kuadrat (a+b)(a−b) = a² − b² (cth: 36 × 44)',
  ARRAY['selisih kuadrat', 'simetris', '36 x 44', 'aljabar perkalian', '(a+b)(a-b)'],
  'Jika dua pengali berjarak sama dari suatu angka bulat tengah (misal 36 dan 44 berjarak ±4 dari 40), ubah menjadi selisih kuadrat: (40 − 4)(40 + 4) = 40² − 4² = 1.600 − 16 = 1.584!',
  'Mengapa jarak sama dari titik tengah selalu lebih mudah? Karena suku tengah +ab dan −ab saling meniadakan, menyisakan hanya dua kuadrat sederhana.',
  '1) Cari titik tengah M = (A+B)÷2; 2) Hitung selisih d di jari kanan; 3) Hitung M² − d².',
  'Katalog Brankas Admin',
  'vault_treasure',
  122,
  false,
  'vault_treasure',
  'menengah',
  'Identitas Aljabar & Mental Math Olimpiade',
  '(M − d)(M + d) = M² − d²',
  '36 × 44',
  'jarimatika_advanced'
),
(
  'vault-trik-faktor-5-25-125',
  'vault_advanced',
  ARRAY['sd', 'smp', 'umum'],
  'divisibility_mental',
  'Trik Faktor Kelipatan ×5, ×25, ×50, ×125 & ×99 / ×999',
  ARRAY['kali 25', 'kali 125', 'kali 5', 'kali 99', 'kali 999', 'bagi 25', 'bagi 125'],
  'Ubah pengali susah menjadi kelipatan 10 dengan membagi 2, 4, atau 8 di jari: ×5 = (÷2)×10; ×25 = (÷4)×100; ×50 = (÷2)×100; ×125 = (÷8)×1.000! Sedangkan ×99 = ×100 − angka asal (cth 47×99 = 4.700−47 = 4.653).',
  'Mengapa substitusi basis 10 jauh lebih cepat daripada perkalian panjang? Karena membagi kecil dengan jari lalu menambah nol sangat minim kesalahan.',
  '1) Kenali pengali (5/25/125 atau 99/999); 2) Bagi bilangan utama dengan 2, 4, atau 8 di jari; 3) Kalikan hasilnya dengan 10, 100, atau 1000.',
  'Katalog Brankas Admin',
  'vault_treasure',
  126,
  false,
  'vault_treasure',
  'menengah',
  'Mental Arithmetic & Olimpiade Matematika Dasar',
  'N×25 = (N/4)×100 | N×125 = (N/8)×1000 | N×(10ᵏ−1) = N·10ᵏ − N',
  '88 × 125 atau 47 × 99',
  'divisibility_mental'
),
(
  'vault-russian-peasant-egyptian',
  'vault_advanced',
  ARRAY['smp', 'sma', 'umum'],
  'binary_finger',
  'Perkalian Russian Peasant & Egyptian Doubling/Halving (Berbasis Biner Jari)',
  ARRAY['russian peasant', 'egyptian multiplication', 'gandakan bagi dua', 'halving doubling', 'perkalian mesir kuno'],
  'Kalikan dua bilangan berapa pun cukup dengan bagi-2 (sisi kiri, abaikan sisa) dan kali-2 (sisi kanan); simpan di jari hanya angka kanan yang pasangannya di kiri bernilai GANJIL, lalu jumlahkan.',
  'Mengapa hanya baris ganjil yang dijumlahkan? Karena metode Russian Peasant memecah pengali kiri ke dalam basis-2 (biner): setiap langkah ganjil menandai bit 1 yang menyumbang kelipatan 2ⁿ.',
  '1) Bagi kiri ÷2, kali kanan ×2 berulang sampai kiri = 1; 2) Coret baris dengan sisi kiri genap; 3) Jumlahkan semua sisi kanan yang tersisa.',
  'Katalog Brankas Admin',
  'vault_treasure',
  118,
  false,
  'vault_treasure',
  'mahir',
  'Sejarah Matematika Mesir Kuno & Rusia',
  'a×b = ∑_{bit_i(a)=1} (b · 2ⁱ)',
  '19 × 25 metode Russian Peasant',
  'binary_finger'
),
(
  'vault-operasi-bertingkat-kabataku',
  'vault_advanced',
  ARRAY['sd', 'smp', 'sma', 'umum'],
  'mixed_expression',
  'Operasi Bilangan Bertingkat KABATAKU + Pecahan + Negatif (cth: -74 + 23 × 4/5)',
  ARRAY['kabataku', 'pemdas', 'operasi bertingkat', 'operasi campuran', 'prioritas operasi', 'pecahan kali negatif', '-74 + 23', 'kurung pangkat kali bagi tambah kurang'],
  'Aturan prioritas KABATAKU (Kurung → Pangkat/Akar → Kali/Bagi dari kiri → Tambah/Kurang dari kiri). Pada contoh −74 + 23 × 4/5: kerjakan perkalian pecahan lebih dulu (23 × 4/5 = 92/5 = 18,4), lalu gabungkan dengan bilangan negatif (−74 + 18,4 = −55,6 atau −278/5).',
  'Mengapa perkalian dan pembagian harus didahulukan sebelum penjumlahan/pengurangan? Karena perkalian adalah pengelompokan berulang yang harus dihitung utuh lebih dulu sebelum digabung dengan tanda + atau −.',
  '1) Selesaikan tanda kurung dan pangkat/akar dulu; 2) Kerjakan × dan ÷ (termasuk pecahan) berurutan dari kiri ke kanan; 3) Terakhir kerjakan + dan − dengan aturan bilangan bertanda.',
  'Katalog Brankas Admin',
  'vault_treasure',
  145,
  false,
  'vault_treasure',
  'mahir',
  'Kurikulum Matematika Standar & KABATAKU/PEMDAS Multi-Step',
  '( ) → aⁿ / √ → × ÷ → + −  (contoh: −74 + 23×4/5 = −55,6)',
  '-74 + 23 × 4/5',
  'mixed_expression'
),
(
  'vault-pecahan-campuran-operasi',
  'vault_advanced',
  ARRAY['sd', 'smp'],
  'mixed_expression',
  'Operasi Lengkap Pecahan Biasa, Campuran (a b/c) & Pembagian Reciprocal',
  ARRAY['pecahan campuran', 'penyebut sama', 'kpk penyebut', 'kali silang pecahan', 'pembagian pecahan', 'reciprocal', 'ubah ke pecahan biasa'],
  'Untuk +/− pecahan beda penyebut: samakan penyebut dengan KPK atau metode kupu-kupu (ad ± bc)/(bd). Untuk × pecahan: pembilang × pembilang per penyebut × penyebut. Untuk ÷ pecahan: balik pecahan kedua lalu kalikan.',
  'Mengapa pembagian pecahan dibalik menjadi perkalian? Karena membagi dengan c/d sama dengan mencari berapa potongan ukuran c/d yang muat di dalamnya, yaitu dikali kebalikannya d/c.',
  '1) Ubah pecahan campuran ke pecahan biasa; 2) Cek jenis operasi (+/− samakan penyebut, × lurus, ÷ balik kanan lalu ×); 3) Sederhanakan hasil dengan FPB.',
  'Katalog Brankas Admin',
  'vault_treasure',
  128,
  false,
  'vault_treasure',
  'menengah',
  'Kurikulum Pecahan SD/SMP & Trik Kupu-Kupu',
  'a/b ± c/d = (ad ± bc)/(bd) | a/b ÷ c/d = (a·d)/(b·c)',
  '2 1/2 + 3/4 × 4/5',
  'mixed_expression'
),
(
  'vault-kuadrat-ekhiran5-yavadunam',
  'vault_advanced',
  ARRAY['smp', 'sma', 'umum'],
  'jarimatika_advanced',
  'Kuadrat Kilat Berakhiran 5 (n5²) & Yavadunam Dekat Basis 100 (88², 108²)',
  ARRAY['kuadrat akhiran 5', '75 kuadrat', '85 kuadrat', 'yavadunam', '88 kuadrat', 'kuadrat cepat', 'ekadhikena kuadrat'],
  '1) Bilangan berakhiran 5 (cth 75²): kalikan puluhannya dengan kakaknya (7 × 8 = 56) lalu tempel 25 → 5.625! 2) Kuadrat dekat 100 (Yavadunam): selisih dari 100 ditambah/dikurang ke bilangan asal lalu tempel selisih kuadrat (cth 88² = 76 | 144 → 7.744).',
  'Mengapa angka belakang n5² selalu 25 dan depan selalu n(n+1)? Karena (10n + 5)² = 100·n(n + 1) + 25.',
  '1) Tentukan puluhan n di tangan kiri; 2) Hitung n×(n+1); 3) Tempelkan 25 di belakangnya.',
  'Katalog Brankas Admin',
  'vault_treasure',
  127,
  false,
  'vault_treasure',
  'menengah',
  'Vedic Ekadhikena & Yavadunam Tavadunikritya',
  '(10n+5)² = 100·n(n+1) + 25 | (100±d)² = 100(100±2d) + d²',
  '75² atau 88²',
  'jarimatika_advanced'
),
(
  'vault-akar-kuadrat-kubik-niteni',
  'vault_advanced',
  ARRAY['smp', 'sma', 'umum'],
  'divisibility_mental',
  'Penarikan Akar Kuadrat Niteni & Akar Pangkat Tiga (∛) Kilat 6 Digit (Vilokanam)',
  ARRAY['akar pangkat 3', 'akar kubik', 'vilokanam', 'niteni', 'akar kuadrat besar', '∛', '175616', '2 pasangan 8', '3 pasangan 7'],
  '1) Akar Kubik ∛ (hingga 6 digit, misal ∛175.616): kelompokkan 3 digit dari kanan (175 | 616). Ekor 6 tetap 6 (hanya 2↔8 dan 3↔7 yang bertukar!). Bilangan kubik ≤ 175 adalah 5³=125 → puluhan = 5. Jadi ∛175.616 = 56! 2) Akar kuadrat Niteni menggunakan 2-digit grouping dan pasangan satuan.',
  'Mengapa angka satuan pangkat tiga 0–9 punya peta unik satu-ke-satu? Karena setiap digit 0..9 saat dipangkatkan 3 menghasilkan digit terakhir yang unik (hanya 2↔8 dan 3↔7 yang bertukar).',
  '1) Pisah 3 digit dari kanan dengan jari; 2) Tentukan digit satuan dari ekor kanan (2↔8, 3↔7, lain tetap); 3) Cari pangkat 3 terbesar di bawah kelompok kiri sebagai puluhan.',
  'Katalog Brankas Admin',
  'vault_treasure',
  137,
  false,
  'vault_treasure',
  'ekstrem',
  'Vedic Vilokanam & Teknik Niteni Akar',
  '∛(ABC|DEF): puluhan = ⌊∛ABC⌋, satuan = map₃(F) [2↔8, 3↔7]',
  '∛175616',
  'divisibility_mental'
),
(
  'vault-ruas-duodesimal-seksagesimal',
  'vault_advanced',
  ARRAY['smp', 'sma', 'umum'],
  'binary_finger',
  'Aritmetika Ruas Jari Basis-12 (Duodesimal), Basis-60 (Babilonia) & Varian Asia 14–28',
  ARRAY['duodesimal', 'basis 12', 'basis 60', 'seksagesimal', 'babilonia', 'ruas jari 12', 'asian 14', '28 ruas', 'lusin', 'menit detik'],
  'Tiga ruas pada 4 jari kecil satu tangan = 12 hitungan (Basis-12 / lusin) disentuh ujung jempol. Dengan 5 jari kiri mencatat kelipatan 12 (12..60), dua tangan menghitung hingga 60 (Basis-60 / Seksagesimal), serta varian Asia 14–28 ruas.',
  'Mengapa peradaban kuno memilih basis 12 dan 60? Karena keduanya memiliki sangat banyak pembagi bulat dan ruas anatomi jari tangan (4 × 3 = 12) adalah alat hitung presisi.',
  '1) Gunakan ujung jempol kanan menyentuh 12 ruas jari; 2) Setiap penuh 12 ruas, buka 1 jari tangan kiri (12, 24, 36, 48, 60).',
  'Katalog Brankas Admin',
  'vault_treasure',
  121,
  false,
  'vault_treasure',
  'mahir',
  'Sejarah Hitung Ruas Jari Mesopotamia, India & Asia',
  'N = 12·L + R  (0 ≤ L ≤ 5, 0 ≤ R ≤ 11 → 0..60)',
  '47 dalam basis-12 ruas jari',
  'binary_finger'
),
(
  'vault-biner-0-1023-dan-dyadic',
  'vault_advanced',
  ARRAY['smp', 'sma', 'umum'],
  'binary_finger',
  'Jari Biner (0–1.023), Penjumlahan XOR+Carry, Biner Bertanda (−511..+511) & Pecahan Dyadic (a/2ⁿ)',
  ARRAY['biner', 'binary', 'finger binary', '1023', 'basis 2', 'bit', 'dyadic', 'pecahan biner', 'biner negatif', 'xor carry', 'konversi biner'],
  'Setiap 1 dari 10 jari merepresentasikan 1 bit pangkat dua (2⁰=1 jempol kanan hingga 2⁹=512 jempol kiri). Dua tangan mewakili 0–1.023, bilangan bertanda −511..+511, penjumlahan biner, dan pecahan dyadic a/2ⁿ (1/2, 1/4, 1/8, ..., 1/512).',
  'Mengapa hanya 10 jari bisa melompat ke 1.023? Karena setiap jari menjadi sakelar biner (0/1) dengan bobot eksponensial 2⁰..2⁹ (2¹⁰ − 1 = 1.023).',
  '1) Kepal semua (0); 2) Ubah angka ke jumlah pangkat 2 terbesar (512, 256, 128, 64, 32, 16, 8, 4, 2, 1); 3) Angkat hanya jari yang pangkat duanya dipakai.',
  'Katalog Brankas Admin',
  'vault_treasure',
  142,
  false,
  'vault_treasure',
  'ekstrem',
  'Sistem Finger Binary Computing & Dyadic Fractions',
  'N = ∑ᵢ₌₀⁹ bᵢ · 2ⁱ  (bᵢ ∈ {0, 1}, rentang 0..1.023)',
  'Tampilkan angka 42 atau 179 dalam jari biner',
  'binary_finger'
),
(
  'vault-jari-ternari-senari',
  'vault_advanced',
  ARRAY['sma', 'umum'],
  'binary_finger',
  'Sistem Jari Ternari (Base-3: 0–59.048), Balanced Ternary (−1,0,+1) & Senari (Base-6: 0–35)',
  ARRAY['ternari', 'ternary', 'balanced ternary', 'senari', 'base 6', 'base 3', '59048', '3 posisi jari', 'basis 6', 'basis 3'],
  'Dengan 3 posisi tiap jari (0, 1, 2), 10 jari membentuk sistem Ternari hingga 3¹⁰ − 1 = 59.048 atau Balanced Ternary (−29.524..+29.524). Sementara Senari (Base-6) memakai jari kiri sebagai kelipatan 6 dan kanan sebagai satuan (0–35 & pecahan 1/6, 1/36).',
  'Mengapa balanced ternary sangat kuat? Karena menggeser jari ke keadaan (−1, 0, +1) membuat penjumlahan dan pengurangan simetris tanpa tanda minus terpisah.',
  'Untuk Base-6: 1) Kiri menunjukkan kelipatan 6 (0–5 jari); 2) Kanan menunjukkan satuan (0–5 jari); 3) Nilai = 6×Kiri + Kanan.',
  'Katalog Brankas Admin',
  'vault_treasure',
  133,
  false,
  'vault_treasure',
  'ekstrem',
  'Finger Ternary / Balanced Ternary (Knuth) & Senary Base-6',
  'Base-6: 6·L + R (0..35) | Base-3: ∑ tᵢ·3ⁱ (0..59.048)',
  '29 dalam basis-6 atau 42 dalam ternari',
  'binary_finger'
),
(
  'vault-digital-root-osculator-doomsday',
  'vault_advanced',
  ARRAY['smp', 'sma', 'umum'],
  'divisibility_mental',
  'Digital Root (Mod 9), Uji Keterbagian Prima (7, 11, 13, 17, 19) & Kalender Doomsday Mod 7',
  ARRAY['digital root', 'casting out nines', 'keterbagian', 'habis dibagi 7', 'habis dibagi 13', 'osculator', 'doomsday', 'hari lahir', 'modulo', 'mod 7', 'mod 9'],
  '1) Digital Root (Mod 9): jumlahkan digit di jari sambil buang kelipatan 9 untuk cek hasil hitung. 2) Uji Keterbagian Prima (Osculator Vedic): ÷7 → buang satuan kurangi 2×satuan; ÷13 → tambah 4×satuan; ÷17 → kurangi 5×satuan; ÷19 → tambah 2×satuan! 3) Doomsday Mod 7: cari hari dalam seminggu tanggal apa saja di jari.',
  'Mengapa uji osculator bekerja? Karena 10a + b ≡ 0 (mod 7) jika dan hanya jika a − 2b ≡ 0 (mod 7) sebab 10·(−2) ≡ +1 (mod 7)!',
  '1) Ambil digit satuan di kanan; 2) Kalikan faktor osculator (×2 untuk ÷7, ×4 untuk ÷13); 3) Kurangkan/tambahkan ke sisa angka kiri; 4) Ulangi hingga terbaca kelipatan prima-nya.',
  'Katalog Brankas Admin',
  'vault_treasure',
  139,
  false,
  'vault_treasure',
  'ekstrem',
  'Vedic Ekadhika Osculators, Casting Out Nines & Conway Doomsday Rule',
  '7 | (10a+b) ⇔ 7 | (a−2b) | 13 | (10a+b) ⇔ 13 | (a+4b) | dr(n) = 1 + ((n−1) mod 9)',
  'Apakah 238 habis dibagi 7? atau Digital root 4567',
  'divisibility_mental'
)
ON CONFLICT (slug) DO UPDATE SET
  category = excluded.category,
  level_ids = excluded.level_ids,
  operation_id = excluded.operation_id,
  title = excluded.title,
  keywords = excluded.keywords,
  answer_summary = excluded.answer_summary,
  why_explanation = excluded.why_explanation,
  step_by_step_guide = excluded.step_by_step_guide,
  difficulty_tier = excluded.difficulty_tier,
  source_reference = excluded.source_reference,
  formula_notation = excluded.formula_notation,
  sample_question = excluded.sample_question,
  suggested_template = excluded.suggested_template,
  priority = excluded.priority
WHERE public.ai_knowledge_entries.release_status = 'vault_treasure';
