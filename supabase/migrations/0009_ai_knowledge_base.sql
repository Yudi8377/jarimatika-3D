-- ============================================================================
-- 0009_ai_knowledge_base.sql
-- Basis Pengetahuan Dasar Jarimatika (semua jenjang PAUD-Umum & 18 operasi)
-- serta dukungan Update Pengetahuan Kustom oleh Admin sesuai pesanan user.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.ai_knowledge_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  category text NOT NULL DEFAULT 'custom_user'
    CHECK (category IN ('dasar', 'operasi', 'metode', 'custom_user')),
  level_ids text[] NOT NULL DEFAULT ARRAY['paud', 'sd', 'smp', 'sma', 'umum'],
  operation_id text DEFAULT 'all',
  title text NOT NULL,
  keywords text[] NOT NULL DEFAULT '{}',
  answer_summary text NOT NULL,
  why_explanation text NOT NULL DEFAULT '',
  step_by_step_guide text NOT NULL DEFAULT '',
  requested_by text,
  source text NOT NULL DEFAULT 'admin_update'
    CHECK (source IN ('base', 'admin_update')),
  priority integer NOT NULL DEFAULT 100,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ai_knowledge_active_priority
  ON public.ai_knowledge_entries (is_active, priority DESC, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_ai_knowledge_source
  ON public.ai_knowledge_entries (source);

ALTER TABLE public.ai_knowledge_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can read active AI knowledge entries" ON public.ai_knowledge_entries;
CREATE POLICY "Anyone can read active AI knowledge entries"
  ON public.ai_knowledge_entries
  FOR SELECT
  USING (is_active = true OR public.is_enterprise_admin());

DROP POLICY IF EXISTS "Enterprise admins can insert AI knowledge entries" ON public.ai_knowledge_entries;
CREATE POLICY "Enterprise admins can insert AI knowledge entries"
  ON public.ai_knowledge_entries
  FOR INSERT
  WITH CHECK (public.is_enterprise_admin());

DROP POLICY IF EXISTS "Enterprise admins can update AI knowledge entries" ON public.ai_knowledge_entries;
CREATE POLICY "Enterprise admins can update AI knowledge entries"
  ON public.ai_knowledge_entries
  FOR UPDATE
  USING (public.is_enterprise_admin())
  WITH CHECK (public.is_enterprise_admin());

DROP POLICY IF EXISTS "Enterprise admins can delete AI knowledge entries" ON public.ai_knowledge_entries;
CREATE POLICY "Enterprise admins can delete AI knowledge entries"
  ON public.ai_knowledge_entries
  FOR DELETE
  USING (public.is_enterprise_admin());

CREATE OR REPLACE FUNCTION public.touch_ai_knowledge_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  new.updated_at := now();
  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS trg_touch_ai_knowledge_updated_at ON public.ai_knowledge_entries;
create trigger trg_touch_ai_knowledge_updated_at
  BEFORE UPDATE ON public.ai_knowledge_entries
  FOR EACH ROW EXECUTE FUNCTION public.touch_ai_knowledge_updated_at();

-- Seed Basis Pengetahuan Dasar Jarimatika (sinkron 100% dengan seluruh modul aplikasi)
INSERT INTO public.ai_knowledge_entries (
  slug, category, level_ids, operation_id, title, keywords,
  answer_summary, why_explanation, step_by_step_guide, source, priority
) VALUES
(
  'base-filosofi-jari-dasar',
  'dasar',
  ARRAY['paud', 'sd', 'smp', 'sma', 'umum'],
  'all',
  'Filosofi Dasar Jarimatika: Kiri Puluhan, Kanan Satuan, Jempol = 5/50',
  ARRAY['filosofi', 'dasar', 'telunjuk', 'jempol', 'ibu jari', 'kiri puluhan', 'kanan satuan', 'jari 1', 'urutan jari'],
  'Tangan kanan untuk satuan 1–9 (jari kecil = 1, ibu jari = 5) dan tangan kiri untuk puluhan 10–90 (jari kecil = 10, ibu jari = 50). Angka 1 selalu mulai dari telunjuk, lalu jari tengah, jari manis, kelingking, dan di angka 5 empat jari kecil ditutup lalu ditukar ibu jari.',
  'Mengapa tangan kiri puluhan dan kanan satuan? Karena saat membaca dan menulis angka seperti 38 dari kiri ke kanan, angka 3 puluhan berada di sebelah kiri dan 8 satuan di kanan. Mengapa mulai dari telunjuk dan ibu jari bernilai 5? Karena telunjuk paling lentur menunjuk 1 benda tanpa menarik jari lain, sedangkan menukar 4 jari kecil ke ibu jari (= 5) membuat keempat jari kecil kosong lagi untuk menghitung 6 sampai 9 hanya dengan satu tangan!',
  'Langkah: 0 = kepal penuh; 1–4 = buka telunjuk s.d. kelingking; 5 = tutup 4 jari kecil lalu buka ibu jari; 6–9 = ibu jari tetap buka ditambah 1–4 jari kecil; 10–99 = pola sama dikali 10 di tangan kiri.',
  'base',
  120
),
(
  'base-counting-1-100',
  'operasi',
  ARRAY['paud', 'sd'],
  'counting',
  'Berhitung Lengkap 1–100 dari 0 (PAUD / TK & Fondasi)',
  ARRAY['berhitung', '1 sampai 100', '1-100', 'angka', 'paud', 'tk', 'satuan', 'puluhan', 'seratus'],
  'Berhitung 1–100 dimulai dari kepalan 0. Tangan kanan membentuk satuan 1–9, tangan kiri membentuk puluhan 10–90, gabungannya membentuk 11–99, dan angka 100 ditandai dengan menutup kedua tangan sebagai satu ratusan.',
  'Mengapa angka 100 menutup kedua tangan? Karena nilai maksimal kedua tangan terbuka adalah 99 (90 di kiri + 9 di kanan). Saat bertambah 1 menjadi 100, kedua tangan kembali kosong untuk berpindah ke tempat ratusan.',
  '1) Kepal 0; 2) Buka telunjuk..kelingking kanan untuk 1..4; 3) Tukar ke jempol kanan untuk 5, lanjut 6..9; 4) Angka 10 pindah telunjuk kiri dan tutup kanan; 5) Lanjutkan hingga 99 lalu tutup kedua tangan untuk 100.',
  'base',
  100
),
(
  'base-addition-step',
  'operasi',
  ARRAY['paud', 'sd', 'umum'],
  'addition',
  'Penjumlahan Jarimatika Step-by-Step (Simpan 10 / Carry)',
  ARRAY['penjumlahan', 'tambah', 'ditambah', 'simpan', 'carry', '38 + 31'],
  'Penjumlahan dilakukan bertahap: bentuk bilangan pertama (puluhan kiri lalu satuan kanan), tambah puluhan 10 demi 10 di tangan kiri, lalu tambah satuan 1 demi 1 di tangan kanan.',
  'Mengapa saat 4→5 empat jari kecil ditutup? Untuk menukarnya ke ibu jari bernilai 5. Dan mengapa saat melewati 9 tangan kanan ditutup lalu tangan kiri naik +10? Karena satu tangan hanya menampung maksimal 9 satuan, sehingga kelebihannya disimpan sebagai 1 puluhan di kiri.',
  'Mulai dari kepal 0 → bentuk bilangan pertama → tambah puluhan di kiri (+10 per langkah) → tambah satuan di kanan (+1 per langkah) → baca puluhan kiri + satuan kanan.',
  'base',
  100
),
(
  'base-subtraction-step',
  'operasi',
  ARRAY['paud', 'sd', 'umum'],
  'subtraction',
  'Pengurangan Jarimatika Step-by-Step (Pinjam 10 / Borrow)',
  ARRAY['pengurangan', 'kurang', 'dikurangi', 'pinjam', 'borrow', '62 - 37'],
  'Pengurangan dimulai dari membentuk bilangan awal di kedua tangan, mengurangi puluhan 10 demi 10 di tangan kiri, lalu mengurangi satuan 1 demi 1 di tangan kanan.',
  'Mengapa saat satuan 0 kita meminjam 10 dari kiri dan membuka kelima jari kanan? Karena satuan kanan sudah habis (0), maka 1 jari puluhan (= 10) di kiri diturunkan dan dikurangi 1 menjadi 9 satuan di kanan.',
  'Mulai dari kepal 0 → bentuk bilangan awal → kurangi puluhan kiri satu per satu → kurangi satuan kanan satu per satu (5→4 pecah jempol ke 4 jari kecil; 0→9 pinjam 10 dari kiri).',
  'base',
  100
),
(
  'base-multiplication-6-10',
  'metode',
  ARRAY['sd', 'umum'],
  'multiplication',
  'Trik Perkalian 6–10 (Lipat Kelingking: Lipat×10 + Berdiri×Berdiri)',
  ARRAY['perkalian', '6 sampai 10', '6-10', 'lipat', 'kelingking', 'berdiri'],
  'Buka 5 jari di kedua tangan (modal dasar 5). Lipat (angka − 5) jari mulai dari kelingking di masing-masing tangan. Jumlah jari terlipat × 10 menjadi puluhan, dan jari berdiri kiri × jari berdiri kanan menjadi satuan.',
  'Mengapa dimulai dengan 5 jari terbuka dan dilipat mulai dari kelingking? Karena angka 6 ke atas sudah melewati modal 5, dan otot kelingking paling nyaman ditekuk ke dalam sambil menjaga telunjuk serta jempol tetap tegak lurus.',
  '1) Buka 5 jari kiri & kanan; 2) Lipat (a−5) di kiri & (b−5) di kanan dari kelingking; 3) Puluhan = total jari lipat × 10; 4) Satuan = jari berdiri kiri × kanan; 5) Jumlahkan.',
  'base',
  105
),
(
  'base-multiplication-11-15',
  'metode',
  ARRAY['sd', 'umum'],
  'multiplication_11_15',
  'Trik Perkalian Belasan 11–15 (Basis 100)',
  ARRAY['perkalian 11', '11 sampai 15', '11-15', 'belasan', 'basis 100'],
  'Simpan nilai dasar 100 di ingatan. Buka 5 jari kedua tangan, lipat dari kelingking sebanyak (angka − 10). Hasil = 100 + (total jari terlipat × 10) + (lipat kiri × lipat kanan).',
  'Mengapa menyimpan dasar 100 dan tetap melipat dari kelingking? Agar gerakan tangan tetap konsisten dengan perkalian 6–10 sehingga otak cukup menambah basis 100 tanpa menghafal gerakan baru.',
  '1) Simpan 100; 2) Lipat (a−10) kiri & (b−10) kanan dari kelingking; 3) Tambah (lipat_kiri + lipat_kanan)×10; 4) Tambah (lipat_kiri × lipat_kanan).',
  'base',
  100
),
(
  'base-multiplication-16-20',
  'metode',
  ARRAY['umum', 'smp'],
  'multiplication_16_20',
  'Trik Perkalian 16–20 (Basis 200)',
  ARRAY['perkalian 16', '16 sampai 20', '16-20', 'basis 200'],
  'Simpan dasar 200 di ingatan. Lipat dari kelingking sebanyak (angka − 15); tiap jari terlipat bernilai 20. Hasil = 200 + (total terlipat × 20) + (berdiri kiri × berdiri kanan).',
  'Mengapa setiap jari terlipat bernilai 20 pada rentang 16–20? Karena basis 20 puluhan dari 200 membuat selisih dari patokan 15 langsung menghasilkan kelipatan 20.',
  '1) Simpan 200; 2) Lipat (a−15) kiri & (b−15) kanan dari kelingking; 3) Tambah total lipat × 20; 4) Tambah berdiri kiri × berdiri kanan.',
  'base',
  100
),
(
  'base-division-6-10',
  'operasi',
  ARRAY['sd', 'umum'],
  'division',
  'Pembagian Jarimatika (Kebalikan Perkalian 6–10)',
  ARRAY['pembagian', 'bagi', 'dibagi', 'div'],
  'Buka 5 jari di kedua tangan, bentuk pembagi di tangan kanan dengan melipat (pembagi − 5) jari dari kelingking, lalu cari pasangan lipatan di tangan kiri agar kombinasi puluhan terlipat dan kali jari berdiri sama dengan bilangan yang dibagi.',
  'Mengapa pembagian memakai formasi perkalian 6–10 yang sama? Karena pembagian adalah operasi kebalikan perkalian; jika pembagi sudah dipegang tangan kanan, tangan kiri langsung menunjukkan hasil baginya.',
  '1) Buka 5 jari kedua tangan; 2) Lipat pembagi − 5 di kanan; 3) Temukan lipatan kiri sehingga (lipat×10)+(berdiri_kiri×berdiri_kanan)=bilangan dibagi; 4) Hasil = 5 + lipat kiri.',
  'base',
  100
),
(
  'base-kpk-fpb',
  'operasi',
  ARRAY['sd'],
  'kpk_fpb',
  'KPK & FPB dengan Bantuan Jari (SD Fase B–C)',
  ARRAY['kpk', 'fpb', 'kelipatan', 'faktor'],
  'Tampilkan kedua bilangan di tangan kiri dan kanan. Untuk KPK, cari kelipatan bersama paling kecil yang bertemu pertama kali; untuk FPB, cari faktor pembagi terbesar yang sama-sama membagi habis kedua bilangan.',
  'Mengapa KPK mencari angka bertemu paling kecil dan FPB mencari pembagi terbesar? KPK seperti dua jadwal yang bertemu lagi paling awal, sedangkan FPB adalah ukuran potongan terbesar yang pas membagi dua kelompok secara adil.',
  '1) Tampilkan bilangan A dan B; 2) Daftar kelipatan (untuk KPK) atau faktor (untuk FPB); 3) Tampilkan hasil akhir dalam formasi puluhan kiri + satuan kanan.',
  'base',
  100
),
(
  'base-fraction-percent',
  'metode',
  ARRAY['sd', 'umum'],
  'fraction_percent',
  'Persentase 10 Jari (10%–90% = 1/10 per Jari)',
  ARRAY['persen', 'persentase', 'pecahan', 'diskon', '10 jari'],
  'Total 10 jari mewakili 100%, jadi setiap 1 jari bernilai 10% (1/10 bagian). Buka jari kiri sesuai puluhan persen dan jari kanan sesuai puluhan bilangan, lalu kalikan kedua jumlah jari tersebut.',
  'Mengapa 1 jari bernilai 10%? Karena kedua tangan kita berisi 10 jari dan keseluruhan penuh selalu 100%, sehingga 100% dibagi 10 jari tepat sama dengan 10% per jari.',
  '1) Buka jari kiri sebanyak persen÷10; 2) Buka jari kanan sebanyak bilangan÷10; 3) Kalikan jari kiri × jari kanan.',
  'base',
  100
),
(
  'base-angle-classify-geom',
  'operasi',
  ARRAY['sd', 'smp'],
  'angle_classify',
  'Mengenal Sudut, Penyiku 90°, dan Pelurus 180° dengan Jari',
  ARRAY['sudut', 'lancip', 'siku', 'tumpul', 'lurus', 'penyiku', 'pelurus'],
  'Ibu jari + telunjuk membentuk huruf L tegak lurus = Sudut Siku-siku 90°. Lebih sempit = Lancip (< 90°), lebih lebar = Tumpul (90°–180°), kedua tangan lurus mendatar = Sudut Lurus 180°. Penyiku = 90° − α dan Pelurus = 180° − α.',
  'Mengapa huruf L dipakai sebagai patokan? Karena pojok buku, meja, dan huruf L adalah siku-siku tepat 90° yang paling mudah dilihat mata sebagai pembanding.',
  '1) Bentuk huruf L 90° sebagai pembanding; 2) Bandingkan bukaan sudut soal; 3) Untuk penyiku/pelurus, kurangi 90° atau 180° dengan sudut yang diketahui.',
  'base',
  100
),
(
  'base-integers-pos-neg',
  'operasi',
  ARRAY['smp'],
  'integers',
  'Bilangan Bulat Positif & Negatif (±) dengan Dua Tangan',
  ARRAY['bilangan bulat', 'negatif', 'positif', 'minus', '-10', 'utang'],
  'Tangan kanan mewakili nilai positif (+) atau tabungan/maju, dan tangan kiri mewakili nilai negatif (−) atau utang/mundur. Untuk angka seperti −10 + 4, buka 10 jari lalu tutup 4 langkah hingga tersisa −6 di tangan kiri.',
  'Mengapa kanan positif dan kiri negatif serta saling menghilangkan? Supaya dua arah yang berlawanan (utang vs bayar atau langkah mundur vs maju) mudah dibayangkan — setiap 1 nilai positif dan 1 nilai negatif saling meniadakan sampai hanya menyisakan pihak yang lebih besar.',
  '1) Kepal 0; 2) Bentuk nilai awal sesuai tandanya (untuk −10 buka 10 jari penuh); 3) Gabung/tutup langkah demi langkah; 4) Tampilkan hasil akhir bertanda pada tangan yang sesuai.',
  'base',
  105
),
(
  'base-power-root',
  'operasi',
  ARRAY['smp'],
  'power_root',
  'Kuadrat (n²) & Akar Kuadrat (√) Jari Kembar',
  ARRAY['kuadrat', 'akar', 'pangkat dua'],
  'Kuadrat a² menggunakan formasi jari kembar a × a (pakai trik lipat 6–10 atau basis 100 untuk 11–15). Akar kuadrat √m mencari pasangan jari kembar yang hasil kalinya tepat sama dengan m.',
  'Mengapa kedua tangan dipasang kembar untuk kuadrat? Karena pangkat dua artinya mengalikan suatu bilangan dengan dirinya sendiri.',
  '1) Kepal 0 / buka 5 jari; 2) Pasang pose yang sama pada kiri dan kanan; 3) Hitung dengan trik perkalian jari; 4) Tampilkan hasil puluhan-satuan.',
  'base',
  100
),
(
  'base-linear-algebra',
  'operasi',
  ARRAY['smp'],
  'linear_algebra',
  'Aljabar Linear (ax + b = c) Pakai Jari',
  ARRAY['aljabar', 'linear', 'persamaan', 'ax + b'],
  'Tampilkan koefisien a di kiri dan konstanta b di kanan. Pindahkan b ke sisi kanan dengan menghitung c − b, lalu bagi hasilnya dengan koefisien a untuk menemukan nilai x.',
  'Mengapa konstanta b harus dipindahkan dulu sebelum dibagi a? Bayangkan timbangan seimbang: singkirkan beban tambahan (+b) terlebih dahulu agar tersisa berat murni a kotak x, baru dibagi rata sebanyak a kotak.',
  '1) Tampilkan a di kiri dan b di kanan; 2) Hitung selisih c − b; 3) Bagi selisih dengan a untuk mendapat x di tangan kanan.',
  'base',
  100
),
(
  'base-trig-5-jari',
  'metode',
  ARRAY['sma', 'umum'],
  'trig_finger',
  'Trik 5 Jari Trigonometri (Sin, Cos, Tan 0°–90°)',
  ARRAY['trigonometri', 'sin', 'cos', 'tan', 'sinus', 'kosinus', 'tangen', 'sudut istimewa'],
  'Pada tangan kiri: kelingking = 0°, manis = 30°, tengah = 45°, telunjuk = 60°, ibu jari = 90°. Tekuk 1 jari sudutnya: sin = ½√(jari bawah), cos = ½√(jari atas), tan = √(bawah) ÷ √(atas).',
  'Mengapa kelingking 0° dan jempol 90°? Telapak tangan kiri membentuk kipas sudut seperempat lingkaran dari datar seperti lantai (0°) hingga tegak lurus huruf L (90°). Menekuk 1 jari langsung memisahkan jari bawah dan atas secara visual tanpa menghafal tabel.',
  '1) Buka 5 jari kiri sebagai peta 0°–90°; 2) Tekuk jari sudut soal; 3) Hitung jumlah jari bawah/atas dan masukkan ke rumus ½√n.',
  'base',
  105
),
(
  'base-exponent-log',
  'operasi',
  ARRAY['sma'],
  'exponent_log',
  'Eksponen (2ⁿ) & Logaritma Basis 2 (²log)',
  ARRAY['eksponen', 'pangkat', 'logaritma', 'log', '2^n'],
  'Setiap 1 jari yang dibuka menggandakan nilai menjadi 2 kali lipat (1→2, 2→4, 3→8, 4→16, 5→32, 6→64). Untuk ²log(m), hitung berapa jari kelipatan 2 yang dibutuhkan sampai tepat mencapai m.',
  'Mengapa tiap 1 jari dikali 2 bukan ditambah 2? Karena pangkat basis 2 berarti penggandaan berulang, sehingga setiap jari berfungsi sebagai penghitung sudah berapa kali angka 2 digandakan.',
  '1) Kepal 0; 2) Buka jari ke-1..ke-n sambil menggandakan ×2; 3) Tampilkan nilai akhir di formasi puluhan-satuan.',
  'base',
  100
),
(
  'base-angle-geometry',
  'operasi',
  ARRAY['smp'],
  'angle_geometry',
  'Sudut Berpenyiku (90°) & Berpelurus (180°)',
  ARRAY['penyiku', 'pelurus', 'berpenyiku', 'berpelurus', '90 derajat', '180 derajat', 'geometri sudut'],
  'Dua sudut berpenyiku berjumlah 90° (membentuk L siku-siku), jadi penyiku α = 90° − α. Dua sudut berpelurus berjumlah 180° (membentuk garis lurus), jadi pelurus α = 180° − α.',
  'Mengapa penyiku dikurang dari 90° dan pelurus dari 180°? Karena dua sudut saling mengisi penuh sudut L tegak lurus (90°) atau garis datar penuh (180°).',
  '1) Kenali pasangan totalnya (90° atau 180°); 2) Kurangi total tersebut dengan sudut yang diketahui; 3) Tampilkan besar sudut pasangannya.',
  'base',
  100
),
(
  'base-calculus-derivative',
  'operasi',
  ARRAY['sma'],
  'calculus_derivative',
  'Kalkulus Turunan Polinomial f(x) = a·xⁿ Pakai Jari',
  ARRAY['turunan', 'diferensial', 'f aksen', 'kalkulus turunan', 'f''(x)'],
  'Tangan kiri memegang pangkat (n) dan tangan kanan memegang koefisien (a). Untuk f(x) = a·xⁿ, kalikan koefisien dengan pangkat (a × n) di tangan kanan dan turunkan pangkat kiri sebesar 1 (n → n − 1).',
  'Mengapa memisahkan pangkat di kiri dan koefisien di kanan? Karena aturan pangkat turunan hanya mengubah dua angka tersebut secara berpasangan sehingga pergerakan turun 1 pangkat terlihat langsung di jari.',
  '1) Kepal 0; 2) Buka pangkat n di kiri dan koefisien a di kanan; 3) Kalikan kanan menjadi a×n dan turunkan kiri menjadi n−1.',
  'base',
  100
),
(
  'base-calculus-integral',
  'operasi',
  ARRAY['sma'],
  'calculus_integral',
  'Kalkulus Integral Tak Tentu ∫ k·xⁿ dx Pakai Jari',
  ARRAY['integral', 'antiturunan', 'kalkulus integral', 'plus c', '∫'],
  'Tangan kiri memegang pangkat (n) dan tangan kanan memegang koefisien (k). Untuk ∫ k·xⁿ dx, naikkan pangkat di tangan kiri sebesar 1 (n → n + 1), lalu bagi koefisien kanan dengan pangkat baru k ÷ (n + 1), dan tambahkan + C.',
  'Mengapa integral menaikkan pangkat dan membagi koefisien? Karena integral adalah kebalikan turunan — pangkat naik 1 lalu dibagi pangkat barunya agar jika diturunkan kembali hasilnya tepat sama dengan k·xⁿ.',
  '1) Kepal 0; 2) Buka pangkat n di kiri & koefisien k di kanan; 3) Naikkan pangkat kiri jadi n+1; 4) Bagi koefisien k÷(n+1) di kanan + C.',
  'base',
  100
),
(
  'base-dynamic-modules',
  'metode',
  ARRAY['sd', 'smp', 'sma', 'umum'],
  'all',
  'Modul Tambahan Kurikulum Merdeka (Limit, Faktorial, Barisan, Radian, Diskon)',
  ARRAY['limit', 'faktorial', 'barisan', 'deret', 'radian', 'derajat', 'diskon', 'aritmatika sosial'],
  'Selain 18 operasi bawaan, aplikasi mendukung modul Kurikulum Merdeka seperti Konversi Radian ↔ Derajat (π = 180°), Limit Fungsi Polinomial, Faktorial n!, Barisan Aritmatika Un = a + (n−1)b, dan Diskon 10 Jari.',
  'Mengapa semua modul tambahan tetap memakai tangan kiri dan kanan? Supaya prinsip visual Jarimatika (memisahkan basis/pangkat di kiri dan koefisien/satuan di kanan) selalu konsisten dari PAUD sampai SMA/Umum.',
  'Pilih modul di menu Operasi atau klik Update Kurikulum AI untuk memasangnya ke jenjang mana saja.',
  'base',
  95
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
  source = excluded.source,
  priority = excluded.priority;
