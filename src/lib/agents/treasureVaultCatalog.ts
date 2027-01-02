import type { DynamicTemplateKind } from '../jarimatika';

export type KnowledgeCategory =
  | 'dasar'
  | 'operasi'
  | 'metode'
  | 'custom_user'
  | 'vault_advanced';

export type KnowledgeSource = 'base' | 'admin_update' | 'vault_treasure' | 'autonomous_ai';
export type KnowledgeReleaseStatus = 'published' | 'vault_treasure' | 'archived';
export type DifficultyTier = 'dasar' | 'menengah' | 'mahir' | 'ekstrem';

export interface KnowledgeEntry {
  id?: string;
  slug: string;
  category: KnowledgeCategory;
  level_ids: string[];
  operation_id?: string | null;
  title: string;
  keywords: string[];
  answer_summary: string;
  why_explanation: string;
  step_by_step_guide: string;
  requested_by?: string | null;
  source: KnowledgeSource;
  priority: number;
  is_active: boolean;
  release_status?: KnowledgeReleaseStatus;
  difficulty_tier?: DifficultyTier;
  source_reference?: string;
  formula_notation?: string;
  sample_question?: string;
  request_count?: number;
  module_requested?: boolean;
  auto_from_question?: string | null;
  suggested_template?: DynamicTemplateKind | null;
  promoted_module_slug?: string | null;
  updated_at?: string;
}

/**
 * Brankas Harta Karun AI (28 Skenario Operasi Bilangan dari Seluruh Sumber Global
 * hingga Tingkat Ekstrem yang Bisa Dipecahkan dengan Jarimatika / Jari).
 *
 * Status default: release_status = 'vault_treasure', is_active = false.
 * Disimpan di Dashboard Admin sebagai aset nilai tawar update aplikasi mendatang;
 * Admin dapat merilis kapan saja ke Pengetahuan AI Aktif atau mempromosikannya
 * langsung menjadi Modul Belajar 3D baru di aplikasi.
 */
export const TREASURE_VAULT_KNOWLEDGE: KnowledgeEntry[] = [
  {
    slug: 'vault-kawan-kecil-besar-gabungan',
    category: 'vault_advanced',
    level_ids: ['paud', 'sd'],
    operation_id: 'addition',
    title: 'Rumus Kawan Kecil (±5), Kawan Besar (±10) & Gabungan (±6 s.d. ±9)',
    keywords: [
      'kawan kecil', 'kawan besar', 'formula gabungan', 'kombinasi 5',
      'kombinasi 10', 'jarimatika tambah kurang', 'teman kecil', 'teman besar',
    ],
    answer_summary:
      'Saat jari satuan atau puluhan tidak cukup dibuka langsung, gunakan komplemen terhadap 5 (Kawan Kecil: 1↔4, 2↔3) atau komplemen terhadap 10 (Kawan Besar: 1↔9, 2↔8, 3↔7, 4↔6, 5↔5), serta Formula Gabungan untuk +6 s.d. +9 saat jempol sudah terbuka (misal +7 = −3 + 10 atau +2 − 5 + 10).',
    why_explanation:
      'Mengapa rumus Kawan Kecil dan Kawan Besar dipakai? Karena setiap tangan memakai sistem biquinary (4 jari kecil bernilai 1 dan 1 jempol bernilai 5). Menukar perubahan dengan komplemen 5 atau 10 menjaga tangan tetap sinkron tanpa menghitung satu per satu.',
    step_by_step_guide:
      '1) Cek apakah jari kecil cukup; 2) Jika jempol cukup pakai Kawan Kecil (+n = +5 − (5−n)); 3) Jika melewati 9 pakai Kawan Besar (+n = +10 kiri − (10−n)); 4) Untuk +6..+9 saat jempol terpakai, gabungkan +5 & +10.',
    source: 'vault_treasure',
    release_status: 'vault_treasure',
    difficulty_tier: 'menengah',
    source_reference: 'Jarimatika Standar Indonesia (Septi Peni Wulandani)',
    formula_notation: '+a = +5 − (5−a) | +a = +10 − (10−a) | +a = −5 + (a−5) + 10',
    sample_question: '38 + 47 − 29',
    suggested_template: 'mixed_expression',
    request_count: 0,
    module_requested: false,
    priority: 125,
    is_active: false,
  },
  {
    slug: 'vault-chisanbop-buddy-chain',
    category: 'vault_advanced',
    level_ids: ['sd', 'umum'],
    operation_id: 'addition',
    title: 'Chisanbop Buddy Pairs & Penjumlahan Rantai Multi-Baris hingga Ribuan',
    keywords: [
      'chisanbop', 'chisenbop', 'korea', 'buddy pairs', 'penjumlahan rantai',
      'multi baris', 'ribuan', 'finger abacus',
    ],
    answer_summary:
      'Metode Chisanbop (Korea) mengubah tangan menjadi sempoa taktil menggunakan pasangan 5 dan 10 (buddy pairs) dengan ritme ketukan jari cepat untuk menjumlahkan deret angka panjang (misal 27 + 48 + 36 + 59) serta tracking nilai ratusan/ribuan di ingatan.',
    why_explanation:
      'Mengapa Chisanbop efektif untuk penjumlahan beruntun panjang? Karena tiap jari disentuhkan berurutan seperti manik sempoa sehingga transisi carry dari satuan ke puluhan terjadi seketika tanpa menulis angka perantara.',
    step_by_step_guide:
      '1) Letakkan jari di meja; 2) Ketuk jari satuan kanan dari telunjuk hingga kelingking (1–4) dan jempol = 5; 3) Saat carry ke puluhan kiri naikkan 1 jari kiri; 4) Ulangi per baris angka dan catat carry ratusan.',
    source: 'vault_treasure',
    release_status: 'vault_treasure',
    difficulty_tier: 'menengah',
    source_reference: 'Chisanbop / Chisenbop (Sung Jin Pai & Hang Young Pai, Korea)',
    formula_notation: 'Carry_10 = −(10−a) kanan + 10 kiri berurutan per baris',
    sample_question: '27 + 48 + 36 + 59',
    suggested_template: 'mixed_expression',
    request_count: 0,
    module_requested: false,
    priority: 120,
    is_active: false,
  },
  {
    slug: 'vault-aha-pelangi-6digit',
    category: 'vault_advanced',
    level_ids: ['sd', 'smp'],
    operation_id: 'addition',
    title: 'Metode AHA (Aritmatika Jari Pelangi hingga 6 Digit / Ratusan Ribu)',
    keywords: [
      'aha', 'jari pelangi', '6 digit', 'ratusan ribu', 'zona jari', 'ribuan jari',
    ],
    answer_summary:
      'Metode AHA membagi kedua tangan menjadi zona nilai tempat bertingkat untuk menampung bilangan hingga 6 digit (satuan, puluhan, ratusan, ribuan, puluh ribuan, ratus ribuan) dalam operasi hitung cepat tanpa alat.',
    why_explanation:
      'Mengapa pemetaan zona jari bisa melampaui 99? Karena setiap sesi gerakan memproses pasangan digit bernilai sama lalu mewariskan carry ke tahap digit berikutnya (pipeline kiri-ke-kanan atau kanan-ke-kiri).',
    step_by_step_guide:
      '1) Pecah angka 4–6 digit per dua angka; 2) Operasikan zona satuan-puluhan lalu simpan carry ratusan ke zona ribuan; 3) Gabungkan seluruh digit akhir.',
    source: 'vault_treasure',
    release_status: 'vault_treasure',
    difficulty_tier: 'mahir',
    source_reference: 'Metode AHA (Aritmatika Jari Pelangi Indonesia)',
    formula_notation: 'N = ∑ (Kiriᵢ·10 + Kananᵢ) · 100ⁱ',
    sample_question: '4.528 + 3.796',
    suggested_template: 'mixed_expression',
    request_count: 0,
    module_requested: false,
    priority: 118,
    is_active: false,
  },
  {
    slug: 'vault-komplemen-basis-10n',
    category: 'vault_advanced',
    level_ids: ['sd', 'smp'],
    operation_id: 'subtraction',
    title: 'Pengurangan Komplementer Basis 10ⁿ (All from 9, Last from 10)',
    keywords: [
      'komplemen', 'basis 10', 'all from 9 last from 10', '1000 kurang',
      'pengurangan ribuan', 'nikhilam navatascaramam', 'pinjam nol',
    ],
    answer_summary:
      'Untuk mengurangkan bilangan dari 100, 1.000, 10.000, atau kelipatan bulatnya (misal 1.000 − 364), jangan meminjam berantai! Kurangkan setiap digit dari 9 menggunakan Kawan Besar-9 di jari, kecuali digit terakhir dikurangkan dari 10.',
    why_explanation:
      'Mengapa rumus ini bekerja sempurna tanpa pinjam berantai? Karena 1.000 = 999 + 1, sehingga mengurangi 364 dari 999 tinggal mencari komplemen tiap digit terhadap 9 (9−3=6, 9−6=3) lalu +1 pada satuan (9−4+1 = 10−4=6), hasilnya 636!',
    step_by_step_guide:
      '1) Tampilkan digit pengurang satu per satu di jari; 2) Digit puluhan/ratusan: cari pelengkap ke 9; 3) Digit satuan terakhir: cari pelengkap ke 10; 4) Gabungkan digit hasilnya.',
    source: 'vault_treasure',
    release_status: 'vault_treasure',
    difficulty_tier: 'menengah',
    source_reference: 'Vedic Sutra Nikhilam Navatascaramam Dashatah',
    formula_notation: '10ⁿ − d₁d₂…dₖ = (9−d₁)(9−d₂)…(10−dₖ)',
    sample_question: '1000 − 364',
    suggested_template: 'divisibility_mental',
    request_count: 0,
    module_requested: false,
    priority: 124,
    is_active: false,
  },
  {
    slug: 'vault-perkalian-sentuh-ujung-6-10',
    category: 'vault_advanced',
    level_ids: ['sd'],
    operation_id: 'multiplication',
    title: 'Perkalian Sentuh Ujung Jari (Gypsy / Touching-Finger Method 6–10)',
    keywords: [
      'sentuh ujung jari', 'gypsy multiplication', 'touching finger',
      'perkalian jari sentuh', '6-10 alternatif',
    ],
    answer_summary:
      'Alternatif perkalian 6–10 dengan menomori jari tiap tangan 6 (kelingking/jempol) sampai 10, lalu mempertemukan ujung dua jari pengali. Jari di bawah/pada garis temu dijumlahkan × 10 sebagai puluhan, sedangkan jari sisa di atas dikalikan.',
    why_explanation:
      'Mengapa hasilnya identik dengan trik lipat kelingking? Karena jumlah jari pada dan di bawah garis sentuh sama persis dengan (a−5)+(b−5), sedangkan jari di atas garis sentuh tepat (10−a) dan (10−b).',
    step_by_step_guide:
      '1) Beri label 6..10 di kedua telapak tangan; 2) Sentuhkan jari angka A dan B; 3) Hitung total jari di titik temu ke bawah × 10; 4) Kalikan jari sisa di atas.',
    source: 'vault_treasure',
    release_status: 'vault_treasure',
    difficulty_tier: 'dasar',
    source_reference: 'Metode Tradisional Eropa / Gypsy Finger Multiplication',
    formula_notation: '(a−5 + b−5)×10 + (10−a)(10−b)',
    sample_question: '7 × 8 dengan sentuh jari',
    suggested_template: 'jarimatika_advanced',
    request_count: 0,
    module_requested: false,
    priority: 112,
    is_active: false,
  },
  {
    slug: 'vault-perkalian-9-10jari',
    category: 'vault_advanced',
    level_ids: ['sd'],
    operation_id: 'multiplication',
    title: 'Trik 10 Jari Perkalian 9 (9 × 1 s.d. 9 × 10)',
    keywords: ['perkalian 9', 'sembilan', '10 jari', 'lipat satu jari', '9 x'],
    answer_summary:
      'Buka 10 jari berdampingan. Untuk menghitung 9 × n, tekuk jari ke-n dari sebelah kiri. Banyaknya jari di sebelah kiri jari tertekuk langsung menjadi puluhan, dan jari di sebelah kanan menjadi satuan!',
    why_explanation:
      'Mengapa trik menekuk 1 jari langsung menghasilkan perkalian 9? Karena 9 × n = 10(n − 1) + (10 − n); jari ke-n membagi 10 jari tepat menjadi (n − 1) jari di kiri (puluhan) dan (10 − n) jari di kanan (satuan).',
    step_by_step_guide:
      '1) Buka seluruh 10 jari menghadap depan; 2) Hitung dari kiri sampai jari ke-n lalu tekuk; 3) Baca jari sebelah kiri sebagai puluhan dan jari sebelah kanan sebagai satuan.',
    source: 'vault_treasure',
    release_status: 'vault_treasure',
    difficulty_tier: 'dasar',
    source_reference: 'Jarimatika Klasik Perkalian 9',
    formula_notation: '9 × n = 10·(n−1) + (10−n)',
    sample_question: '9 × 7',
    suggested_template: 'jarimatika_advanced',
    request_count: 0,
    module_requested: false,
    priority: 118,
    is_active: false,
  },
  {
    slug: 'vault-perkalian-ruas-jari-1-4',
    category: 'vault_advanced',
    level_ids: ['paud', 'sd'],
    operation_id: 'multiplication',
    title: 'Perkalian Ruas Jari Kecil 1–4 (Pemula PAUD & SD Awal)',
    keywords: ['perkalian 1-4', 'ruas jari', 'perkalian kecil', '3 x 4', '2 x 3'],
    answer_summary:
      'Untuk anak PAUD/SD kelas 1–2 yang baru mengenal perkalian 1–4, gunakan segmen jari (3 ruas tulang pada jari telunjuk hingga kelingking + 1 titik ujung jari = 4 hitungan per jari): buka A jari, lalu hitung B titik ruas pada setiap jari terbuka.',
    why_explanation:
      'Mengapa memakai ruas jari untuk 1–4? Karena setiap jari secara anatomi memiliki 3 ruas + 1 ujung jari sehingga konsep "penjumlahan berulang" (3 × 4 = 4 + 4 + 4) langsung tampak nyata pada fisik jari anak.',
    step_by_step_guide:
      '1) Buka jari kiri sebanyak pengali pertama (A); 2) Hitung B titik ruas (3 ruas + ujung) pada tiap jari yang terbuka; 3) Jumlahkan totalnya.',
    source: 'vault_treasure',
    release_status: 'vault_treasure',
    difficulty_tier: 'dasar',
    source_reference: 'Adaptasi Hitung Ruas Jari Asia (Chanda/Anatomi Jari) & Jarimatika Pemula',
    formula_notation: 'a × b = ∑ᵢ₌₁ᵃ b_titik (1 ≤ a,b ≤ 4)',
    sample_question: '3 × 4',
    suggested_template: 'jarimatika_advanced',
    request_count: 0,
    module_requested: false,
    priority: 110,
    is_active: false,
  },
  {
    slug: 'vault-perkalian-21-25',
    category: 'vault_advanced',
    level_ids: ['smp', 'umum'],
    operation_id: 'jarimatika_advanced',
    title: 'Jarimatika Perkalian Kelas 21–25 (Basis 400 + 20(T₁+T₂) + T₁×T₂)',
    keywords: [
      'perkalian 21', '21-25', '21 sampai 25', 'jarimatika lanjut', 'basis 400', '23 x 24',
    ],
    answer_summary:
      'Pada rentang 21–25, simpan basis 400 di ingatan. Buka jari T = (angka − 20) di masing-masing tangan. Tiap jari T bernilai 20 untuk puluhan tambahannya: Hasil = 400 + 20(T₁ + T₂) + (T₁ × T₂). Contoh 23 × 24: T₁=3, T₂=4 → 400 + 20(7) + 12 = 552!',
    why_explanation:
      'Mengapa basisnya 400 dan dikali 20? Karena secara aljabar (20 + x)(20 + y) = 400 + 20(x + y) + xy. Simpan 400 di kepala, lalu kedua tangan cukup menampilkan x = a − 20 dan y = b − 20.',
    step_by_step_guide:
      '1) Simpan 400; 2) Buka T₁ = a−20 di kiri dan T₂ = b−20 di kanan; 3) Tambahkan (T₁+T₂)×20 ke 400; 4) Tambahkan T₁×T₂.',
    source: 'vault_treasure',
    release_status: 'vault_treasure',
    difficulty_tier: 'menengah',
    source_reference: 'Jarimatika Perkalian Lanjut (Septi Peni Wulandani)',
    formula_notation: '(20+x)(20+y) = 400 + 20(x+y) + x·y',
    sample_question: '23 × 24',
    suggested_template: 'jarimatika_advanced',
    request_count: 0,
    module_requested: false,
    priority: 132,
    is_active: false,
  },
  {
    slug: 'vault-perkalian-26-30',
    category: 'vault_advanced',
    level_ids: ['smp', 'umum'],
    operation_id: 'jarimatika_advanced',
    title: 'Jarimatika Perkalian Kelas 26–30 (Basis 600 + Rumus Lipat Lanjut)',
    keywords: ['perkalian 26', '26-30', '26 sampai 30', 'basis 600', '27 x 29'],
    answer_summary:
      'Untuk rentang 26–30, simpan dasar 600 (6 ratusan) di ingatan. Buka 5 jari kedua tangan lalu lipat T = (angka − 25) dari kelingking, sisanya S = (30 − angka) jari berdiri. Hasil eksak = 600 + 30·(T₁ + T₂) + (S₁ × S₂). Contoh 27 × 29: T₁=2, T₂=4, berdiri S₁=3, S₂=1 → 600 + 30×6 + 3×1 = 783!',
    why_explanation:
      'Mengapa untuk kelas 26–30 rumusnya 600 + 30(T₁ + T₂) + (S₁ × S₂)? Karena (25 + T₁)(25 + T₂) identik dengan (30 − S₁)(30 − S₂) = 900 − 30(S₁ + S₂) + S₁S₂ = 900 − 30(10 − T₁ − T₂) + S₁S₂ = 600 + 30(T₁ + T₂) + S₁S₂!',
    step_by_step_guide:
      '1) Simpan basis 600; 2) Buka 5 jari kedua tangan lalu lipat T₁ = a−25 & T₂ = b−25 dari kelingking; 3) Tambahkan 30 × (T₁+T₂); 4) Tambahkan hasil kali jari berdiri (S₁ × S₂).',
    source: 'vault_treasure',
    release_status: 'vault_treasure',
    difficulty_tier: 'mahir',
    source_reference: 'Jarimatika Lanjutan Indonesia (Derivasi Aljabar Presisi)',
    formula_notation: '600 + 30·(T₁+T₂) + (S₁×S₂)  [T=a−25, S=30−a]',
    sample_question: '27 × 29',
    suggested_template: 'jarimatika_advanced',
    request_count: 0,
    module_requested: false,
    priority: 130,
    is_active: false,
  },
  {
    slug: 'vault-perkalian-31-50',
    category: 'vault_advanced',
    level_ids: ['smp', 'sma', 'umum'],
    operation_id: 'jarimatika_advanced',
    title: 'Jarimatika Perkalian Kelas 31–50 (Kelompok 31–35, 36–40, 41–45, 46–50)',
    keywords: ['perkalian 31', 'perkalian 40', 'perkalian 50', '31-50', 'kelompok tengah jarimatika'],
    answer_summary:
      'Pola Jarimatika berlanjut sistematis hingga 50 dengan aturan umum kelompok k (10k+1 s.d. 10k+5 dan 10k+6 s.d. 10k+10): Untuk kelompok bawah [B+T₁]×[B+T₂] = B² + B(T₁+T₂) + T₁T₂ (misal 31–35: 900 + 30(T₁+T₂) + T₁T₂; 41–45: 1600 + 40(T₁+T₂) + T₁T₂). Untuk kelompok atas [A−S₁]×[A−S₂] = A(A−10) + A(T₁+T₂) + S₁S₂ (misal 36–40: 1200 + 40(T₁+T₂) + S₁S₂; 46–50: 2000 + 50(T₁+T₂) + S₁S₂)!',
    why_explanation:
      'Mengapa semua kelompok Jarimatika dari 6 sampai 100 punya pola yang sama persis? Karena secara aljabar (10k + x)(10k + y) = 100k² + 10k(x+y) + xy untuk setengah-dekade bawah, dan (10m − S₁)(10m − S₂) = 100m(m−1) + 10m(T₁+T₂) + S₁S₂ untuk setengah-dekade atas!',
    step_by_step_guide:
      '1) Tentukan kelompok 5-an (31–35, 36–40, 41–45, atau 46–50); 2) Simpan ratusan dasarnya (900, 1200, 1600, 2000); 3) Gunakan jari T (selisih atas) atau S (sisa ke batas atas); 4) Tambahkan kali satuannya.',
    source: 'vault_treasure',
    release_status: 'vault_treasure',
    difficulty_tier: 'mahir',
    source_reference: 'Generalisasi Aljabar Jarimatika 31–50',
    formula_notation: '36–40: 1200 + 40(T₁+T₂) + S₁S₂ | 46–50: 2000 + 50(T₁+T₂) + S₁S₂',
    sample_question: '47 × 48',
    suggested_template: 'jarimatika_advanced',
    request_count: 0,
    module_requested: false,
    priority: 128,
    is_active: false,
  },
  {
    slug: 'vault-perkalian-51-100',
    category: 'vault_advanced',
    level_ids: ['sma', 'umum'],
    operation_id: 'jarimatika_advanced',
    title: 'Jarimatika Ekstrem Kelas 51–100 (hingga 91–95 & 96–100 Basis 9.000)',
    keywords: [
      'perkalian 51', 'perkalian 91', 'perkalian 96', '91-95', '96-100',
      'perkalian jarimatika 100', 'jarimatika ekstrem', '93 x 94',
    ],
    answer_summary:
      'Puncak sistem Jarimatika klasik mencakup kelas 51–55 s.d. 96–100! Untuk kelas 91–95: 8.100 + 90(T₁+T₂) + T₁T₂ (cth 92×93 = 8100 + 90×5 + 2×3 = 8.556). Untuk kelas tertinggi 96–100: 9.000 + 100(T₁+T₂) + S₁S₂ dengan T = angka − 95 dan S = 100 − angka (cth 97×98 = 9000 + 100(2+3) + 3×2 = 9.506; bila angka = 100 maka T = 5 dan S = 0).',
    why_explanation:
      'Mengapa formula umum 100·m·(m−1) + 10m(T₁+T₂) + S₁S₂ berlaku mulus sampai 100? Karena secara aljabar (10m − S₁)(10m − S₂) = 100m(m − 1) + 10m(10 − S₁ − S₂) + S₁S₂; pada m = 10 (rentang 96–100), 100·10·9 = 9.000 dan 10 − S₁ − S₂ tepat sama dengan T₁ + T₂!',
    step_by_step_guide:
      '1) Kenali kelompok 5-an (mis. 91–95 basis 8.100, 96–100 basis 9.000); 2) Hitung T = selisih dari batas awal kelompok; 3) Kalikan jumlah jari dengan pengali kelipatan 10m; 4) Tambahkan hasil kali T₁×T₂ (kelompok bawah) atau S₁×S₂ (kelompok atas).',
    source: 'vault_treasure',
    release_status: 'vault_treasure',
    difficulty_tier: 'ekstrem',
    source_reference: 'Jarimatika Tingkat Tinggi 51–100 (SlideShare & Riset Jarimatika)',
    formula_notation: '91–95: 8100+90(T₁+T₂)+T₁T₂ | 96–100: 9000+100(T₁+T₂)+S₁S₂',
    sample_question: '92 × 94',
    suggested_template: 'jarimatika_advanced',
    request_count: 0,
    module_requested: false,
    priority: 136,
    is_active: false,
  },
  {
    slug: 'vault-perkalian-lintas-kelompok',
    category: 'vault_advanced',
    level_ids: ['sd', 'smp'],
    operation_id: 'jarimatika_advanced',
    title: 'Jarimatika Perkalian Lintas Kelompok / Kombinasi (cth: 7 × 14, 13 × 22)',
    keywords: [
      'lintas kelompok', 'perkalian kombinasi', '1 digit kali 2 digit',
      '5p + s1 s2', '10p + s1 s2', '7 x 14', '8 x 17',
    ],
    answer_summary:
      'Saat kedua bilangan berada di kelompok berbeda (misal 6–10 × 11–15, atau 11–15 × 16–20), pecah salah satu bilangan menurut kelompoknya atau pakai jembatan aljabar Jarimatika: misal (10−S₁)(10+T₂) = 100 + 10(T₂−S₁) − S₁T₂, atau ubah 7 × 14 menjadi 7 × 10 + 7 × 4 memakai tangan kiri sebagai penyimpan puluhan!',
    why_explanation:
      'Mengapa perkalian beda kelompok sering membingungkan siswa? Karena rumus tetap butuh patokan basis yang sama; menggeser satu bilangan ke patokan terdekat lewat hukum distributif (a × (10 + c) = 10a + ac) membuat kedua tangan tetap terpakai!',
    step_by_step_guide:
      '1) Bentuk faktor pertama di kiri dan faktor kedua di kanan; 2) Gunakan sifat distributif terhadap patokan 10 terdekat; 3) Jumlahkan hasil puluhan dan satuannya.',
    source: 'vault_treasure',
    release_status: 'vault_treasure',
    difficulty_tier: 'mahir',
    source_reference: 'Pengembangan Jarimatika Lintas Kelompok (UIN Suska & Riset Pedagogik)',
    formula_notation: '(10−S₁)(10+T₂) = 10(10 + T₂ − S₁) − S₁·T₂',
    sample_question: '8 × 14',
    suggested_template: 'jarimatika_advanced',
    request_count: 0,
    module_requested: false,
    priority: 126,
    is_active: false,
  },
  {
    slug: 'vault-nikhilam-basis-100-1000',
    category: 'vault_advanced',
    level_ids: ['smp', 'sma', 'umum'],
    operation_id: 'jarimatika_advanced',
    title: 'Perkalian Jari Bantu Dekat Basis 100 & 1000 (Nikhilam: 98 × 97, 996 × 994)',
    keywords: [
      'nikhilam', 'basis 100', 'basis 1000', '98 x 97', '103 x 104',
      'defisiensi', 'perkalian dekat 100', 'vedic',
    ],
    answer_summary:
      'Untuk bilangan dekat 100 atau 1.000 (misal 98 × 97), gunakan jari untuk menunjukkan selisihnya dari basis: 2 jari kiri (100−98) dan 3 jari kanan (100−97). Bagian depan = 98 − 3 = 95 (ratusan); bagian belakang = 2 × 3 = 06 → hasil 9.506! Berlaku juga untuk di atas 100 (104 × 107 → 111 | 28 = 11.128).',
    why_explanation:
      'Mengapa cukup menampilkan selisih kecilnya di jari? Karena (B − d₁)(B − d₂) = B·(B − d₁ − d₂) + d₁·d₂. Otak hanya perlu mengalikan angka kecil (2 × 3) di jari bukan angka besar (98 × 97)!',
    step_by_step_guide:
      '1) Bentuk selisih d₁ dari 100 di jari kiri & d₂ di jari kanan; 2) Kurangi silang: (A − d₂) sebagai ribuan/ratusan; 3) Kalikan d₁ × d₂ sebagai 2 digit belakang (pakai 0 di depan jika <10).',
    source: 'vault_treasure',
    release_status: 'vault_treasure',
    difficulty_tier: 'mahir',
    source_reference: 'Vedic Sutra Nikhilam & Yavadunam',
    formula_notation: '(B − d₁)(B − d₂) = B·(B − d₁ − d₂) + d₁·d₂',
    sample_question: '98 × 97',
    suggested_template: 'jarimatika_advanced',
    request_count: 0,
    module_requested: false,
    priority: 138,
    is_active: false,
  },
  {
    slug: 'vault-perkalian-11-dan-kembar-10',
    category: 'vault_advanced',
    level_ids: ['sd', 'smp', 'umum'],
    operation_id: 'jarimatika_advanced',
    title: 'Perkalian Kilat ×11 & Pasangan Puluhan Sama Satuannya 10 (cth: 43 × 47)',
    keywords: [
      'perkalian 11', 'kali 11', 'ekadhikena', '43 x 47', 'satuan jumlah 10',
      'puluhan sama', 'trik perkalian cepat',
    ],
    answer_summary:
      '1) Perkalian ab × 11: sisipkan (a + b) di tengah digit a dan b (jika a+b ≥ 10, naikkan 1 carry ke ratusan). 2) Perkalian puluhan sama dengan jumlah satuan = 10 (misal 43 × 47): depan = P × (P + 1) → 4 × 5 = 20; belakang = S₁ × S₂ → 3 × 7 = 21 → hasil 2.021!',
    why_explanation:
      'Mengapa cara ini bekerja seketika? Karena (10P + u)(10P + (10−u)) = 100·P(P+1) + u(10−u), dan ab × 11 = 100a + 10(a+b) + b!',
    step_by_step_guide:
      'Untuk P_kembar: 1) Tangan kiri hitung P×(P+1) sebagai ratusan; 2) Tangan kanan hitung S₁×S₂ sebagai satuan; 3) Rangkai keduanya.',
    source: 'vault_treasure',
    release_status: 'vault_treasure',
    difficulty_tier: 'menengah',
    source_reference: 'Vedic Ekadhikena Purvena & Antyayordasake',
    formula_notation: '(10P+u)(10P+10−u) = 100·P(P+1) + u(10−u)',
    sample_question: '43 × 47 atau 74 × 11',
    suggested_template: 'jarimatika_advanced',
    request_count: 0,
    module_requested: false,
    priority: 129,
    is_active: false,
  },
  {
    slug: 'vault-pembagian-3digit-dan-sisa',
    category: 'vault_advanced',
    level_ids: ['sd', 'smp'],
    operation_id: 'division',
    title: 'Pembagian Jarimatika 2–3 Digit & Pembagian Bersisa ala Chisanbop (cth: 50 ÷ 8)',
    keywords: [
      'pembagian 3 digit', 'pembagian bersisa', 'sisa bagi', 'modulo pembagian',
      'ns + 10', '245 bagi 5', '50 bagi 8',
    ],
    answer_summary:
      'Pembagian Jarimatika 6–10 memakai persamaan kebalikan perkalian: (Lipat_hasil + Lipat_pembagi)×10 + (Berdiri_hasil × Berdiri_pembagi) = Bilangan_dibagi. Untuk pembagian 2–3 digit & bersisa ala Chisanbop (cth 50 ÷ 8), kurangi kelipatan terbesar 6 × 8 = 48 menggunakan jari kiri sebagai pencatat hasil bagi (6) dan jari kanan memegang sisa (2 → 6 sisa 2 atau 6,25).',
    why_explanation:
      'Mengapa pembagian bersisa mudah divisualisasikan di jari? Karena jari kiri menghitung berapa kali pembagi berhasil mengurangi (hasil bagi), sementara jari kanan langsung memegang sisa terakhir yang sudah lebih kecil dari pembagi.',
    step_by_step_guide:
      '1) Simpan bilangan dibagi; 2) Cari kelipatan pembagi terdekat dengan formasi jari perkalian; 3) Tangan kiri catat hasil bagi, tangan kanan pegang sisa (atau ubah sisa ke desimal ÷ pembagi).',
    source: 'vault_treasure',
    release_status: 'vault_treasure',
    difficulty_tier: 'menengah',
    source_reference: 'Jarimatika Pembagian Lanjut & Chisanbop Division',
    formula_notation: 'N = q·d + r  (0 ≤ r < d)',
    sample_question: '50 ÷ 8 (hasil & sisa)',
    suggested_template: 'divisibility_mental',
    request_count: 0,
    module_requested: false,
    priority: 120,
    is_active: false,
  },
  {
    slug: 'vault-trachtenberg-jari',
    category: 'vault_advanced',
    level_ids: ['smp', 'sma', 'umum'],
    operation_id: 'divisibility_mental',
    title: 'Sistem Trachtenberg dengan Dua Penunjuk Jari (×5, ×6, ×7, ×9, ×11, ×12 & UT/NT)',
    keywords: [
      'trachtenberg', 'neighbor finger', 'tetangga jari', 'ut nt',
      'perkalian cepat panjang', 'dua jari penunjuk',
    ],
    answer_summary:
      'Metode Trachtenberg menggunakan dua jari (jari penunjuk angka aktif & jari "tetangga" di kanannya) untuk mengalikan bilangan sepanjang apa pun tanpa menghafal tabel! Misalnya ×6: digit + ⌊tetangga/2⌋ (+5 jika ganjil); ×9: digit kanan 10−d, tengah (9−d)+tetangga, paling kiri tetangga−1 (+carry); ×12: 2×digit + tetangga (+carry); serta pembagian pasangan digit UT/NT.',
    why_explanation:
      'Mengapa Trachtenberg memakai dua jari yang menggeser di atas kertas atau bayangan digit? Karena mengalikan dengan 6, 7, 11, atau 12 bisa dipecah menjadi operasi sangat ringan (menggandakan atau membagi dua digit tetangga) sambil carry maksimal hanya 1–2 di jari.',
    step_by_step_guide:
      '1) Letakkan jari tengah/telunjuk pada digit kanan dan tetangganya (0 di kanan angka); 2) Terapkan aturan pengali (×6/×7/×11/×12) dari kanan ke kiri; 3) Bawa carry 1 ke kiri.',
    source: 'vault_treasure',
    release_status: 'vault_treasure',
    difficulty_tier: 'ekstrem',
    source_reference: 'Jakow Trachtenberg Speed System of Basic Mathematics',
    formula_notation: '×11: dᵢ + nᵢ | ×12: 2dᵢ + nᵢ | ×6: dᵢ + ⌊nᵢ/2⌋ + 5·(dᵢ mod 2)',
    sample_question: '437 × 12 metode Trachtenberg',
    suggested_template: 'divisibility_mental',
    request_count: 0,
    module_requested: false,
    priority: 134,
    is_active: false,
  },
  {
    slug: 'vault-perkalian-silang-butterfly',
    category: 'vault_advanced',
    level_ids: ['smp', 'sma', 'umum'],
    operation_id: 'jarimatika_advanced',
    title: 'Perkalian Silang Vertically & Crosswise 2–3 Digit (cth: 456 × 258)',
    keywords: [
      'vertically and crosswise', 'urdhva tiryagbhyam', 'perkalian silang',
      'butterfly multiplication', '3 digit kali 3 digit', 'carry di jari',
    ],
    answer_summary:
      'Perkalian dua atau tiga digit sembarang (seperti 456 × 258 = 117.648) secara sebaris memakai jari sebagai penyimpan carry sementara: Satuan = C₁×C₂; Puluhan = B₁C₂ + C₁B₂; Ratusan = A₁C₂ + B₁B₂ + C₁A₂; Ribuan = A₁B₂ + B₁A₂; Puluh ribuan = A₁×A₂.',
    why_explanation:
      'Mengapa Urdhva Tiryagbhyam bisa menghitung perkalian 3×3 digit tanpa corat-coret bertingkat? Karena setiap posisi pangkat 10 hanya mengumpulkan hasil kali pasangan digit yang derajatnya berjumlah sama, dan jari tangan menampung total sementara tiap kolom!',
    step_by_step_guide:
      '1) Kalikan ujung kanan (6×8=48 → tulis 8, simpan 4 di jari); 2) Silang 2 digit (5×8+6×5+4=74 → tulis 4, simpan 7); 3) Silang 3 digit; 4) Silang kiri; 5) Ujung kiri.',
    source: 'vault_treasure',
    release_status: 'vault_treasure',
    difficulty_tier: 'ekstrem',
    source_reference: 'Vedic Sutra Urdhva-Tiryagbhyam (Butterfly Method)',
    formula_notation: '∑ₖ₌₀²ⁿ (∑ᵢ₊ⱼ₌ₖ aᵢ·bⱼ) · 10ᵏ',
    sample_question: '456 × 258',
    suggested_template: 'jarimatika_advanced',
    request_count: 0,
    module_requested: false,
    priority: 135,
    is_active: false,
  },
  {
    slug: 'vault-selisih-kuadrat-simetris',
    category: 'vault_advanced',
    level_ids: ['smp', 'sma'],
    operation_id: 'jarimatika_advanced',
    title: 'Perkalian Simetris Selisih Kuadrat (a+b)(a−b) = a² − b² (cth: 36 × 44)',
    keywords: ['selisih kuadrat', 'simetris', '36 x 44', 'aljabar perkalian', '(a+b)(a-b)'],
    answer_summary:
      'Jika dua bilangan pengali berjarak sama dari suatu angka bulat tengah (misal 36 dan 44 berjarak ±4 dari 40), ubah menjadi selisih kuadrat: (40 − 4)(40 + 4) = 40² − 4² = 1.600 − 16 = 1.584! Jari kanan cukup menghitung jarak b dan kuadratnya b².',
    why_explanation:
      'Mengapa jarak sama dari titik tengah selalu lebih mudah? Karena suku tengah +ab dan −ab saling meniadakan, menyisakan hanya dua kuadrat sederhana.',
    step_by_step_guide:
      '1) Cari titik tengah M = (A+B)÷2; 2) Hitung selisih d di jari kanan; 3) Hitung M² − d².',
    source: 'vault_treasure',
    release_status: 'vault_treasure',
    difficulty_tier: 'menengah',
    source_reference: 'Identitas Aljabar & Mental Math Olimpiade',
    formula_notation: '(M − d)(M + d) = M² − d²',
    sample_question: '36 × 44',
    suggested_template: 'jarimatika_advanced',
    request_count: 0,
    module_requested: false,
    priority: 122,
    is_active: false,
  },
  {
    slug: 'vault-trik-faktor-5-25-125',
    category: 'vault_advanced',
    level_ids: ['sd', 'smp', 'umum'],
    operation_id: 'divisibility_mental',
    title: 'Trik Faktor Kelipatan ×5, ×25, ×50, ×125 & ×99 / ×999',
    keywords: ['kali 25', 'kali 125', 'kali 5', 'kali 99', 'kali 999', 'bagi 25', 'bagi 125'],
    answer_summary:
      'Ubah pengali susah menjadi kelipatan 10 dengan membagi dua atau empat/delapan di jari: ×5 = (÷2)×10; ×25 = (÷4)×100; ×50 = (÷2)×100; ×125 = (÷8)×1.000! Sedangkan ×99 = ×100 − angka asal (misal 47 × 99 = 4.700 − 47 = 4.653).',
    why_explanation:
      'Mengapa strategi substitusi basis 10 jauh lebih cepat daripada perkalian panjang? Karena 5 = 10/2, 25 = 100/4, dan 125 = 1000/8 — membagi kecil dengan jari lalu menambah angka nol di belakang jauh lebih minim kesalahan!',
    step_by_step_guide:
      '1) Kenali pengali (5/25/125 atau 99/999); 2) Bagi bilangan utama dengan 2, 4, atau 8 di jari; 3) Kalikan hasilnya dengan 10, 100, atau 1000 (serta sisa desimalnya).',
    source: 'vault_treasure',
    release_status: 'vault_treasure',
    difficulty_tier: 'menengah',
    source_reference: 'Mental Arithmetic & Olimpiade Matematika Dasar',
    formula_notation: 'N×25 = (N/4)×100 | N×125 = (N/8)×1000 | N×(10ᵏ−1) = N·10ᵏ − N',
    sample_question: '88 × 125 atau 47 × 99',
    suggested_template: 'divisibility_mental',
    request_count: 0,
    module_requested: false,
    priority: 126,
    is_active: false,
  },
  {
    slug: 'vault-russian-peasant-egyptian',
    category: 'vault_advanced',
    level_ids: ['smp', 'sma', 'umum'],
    operation_id: 'binary_finger',
    title: 'Perkalian Russian Peasant & Egyptian Doubling/Halving (Berbasis Biner Jari)',
    keywords: [
      'russian peasant', 'egyptian multiplication', 'gandakan bagi dua',
      'halving doubling', 'perkalian mesir kuno',
    ],
    answer_summary:
      'Kalikan dua bilangan berapa pun cukup dengan operasi bagi-2 dan kali-2! Bagi dua angka kiri terus (abaikan sisa) sambil menggandakan angka kanan; simpan di jari/ingatan hanya angka kanan yang pasangannya di kiri bernilai GANJIL, lalu jumlahkan semua yang tersimpan.',
    why_explanation:
      'Mengapa hanya baris ganjil yang dijumlahkan? Karena metode Russian Peasant / Mesir Kuno sebenarnya memecah pengali kiri ke dalam basis-2 (biner): setiap digit ganjil menunjukkan bit bernilai 1 yang menyumbang kelipatan 2ⁿ!',
    step_by_step_guide:
      '1) Bagi kiri ÷2, kali kanan ×2 berulang sampai kiri = 1; 2) Coret baris dengan sisi kiri genap; 3) Jumlahkan semua sisi kanan yang tersisa.',
    source: 'vault_treasure',
    release_status: 'vault_treasure',
    difficulty_tier: 'mahir',
    source_reference: 'Sejarah Matematika Mesir Kuno & Rusia',
    formula_notation: 'a×b = ∑_{bit_i(a)=1} (b · 2ⁱ)',
    sample_question: '19 × 25 metode Russian Peasant',
    suggested_template: 'binary_finger',
    request_count: 0,
    module_requested: false,
    priority: 118,
    is_active: false,
  },
  {
    slug: 'vault-operasi-bertingkat-kabataku',
    category: 'vault_advanced',
    level_ids: ['sd', 'smp', 'sma', 'umum'],
    operation_id: 'mixed_expression',
    title: 'Operasi Bilangan Bertingkat KABATAKU + Pecahan + Negatif (cth: -74 + 23 × 4/5)',
    keywords: [
      'kabataku', 'pemdas', 'operasi bertingkat', 'operasi campuran',
      'prioritas operasi', 'pecahan kali negatif', '-74 + 23', 'kurung pangkat kali bagi tambah kurang',
    ],
    answer_summary:
      'Aturan prioritas KABATAKU (Kurung → Pangkat/Akar → Kali/Bagi dari kiri → Tambah/Kurang dari kiri). Pada contoh −74 + 23 × 4/5: kerjakan perkalian pecahan lebih dulu (23 × 4/5 = 92/5 = 18,4), lalu gabungkan dengan bilangan negatif (−74 + 18,4 = −55,6 atau −278/5).',
    why_explanation:
      'Mengapa perkalian dan pembagian harus didahulukan sebelum penjumlahan/pengurangan? Karena perkalian adalah pengelompokan berulang (23 kelompok ukuran 4/5 = 18,4) yang harus dihitung nilainya utuh dulu sebelum digabung atau dikurangkan dari −74.',
    step_by_step_guide:
      '1) Selesaikan tanda kurung dan pangkat/akar dulu; 2) Kerjakan × dan ÷ (termasuk pecahan) berurutan dari kiri ke kanan; 3) Terakhir kerjakan + dan − dengan aturan utang/bayar bilangan bertanda.',
    source: 'vault_treasure',
    release_status: 'vault_treasure',
    difficulty_tier: 'mahir',
    source_reference: 'Kurikulum Matematika Standar & KABATAKU/PEMDAS Multi-Step',
    formula_notation: '( ) → aⁿ / √ → × ÷ → + −  (contoh: −74 + 23×4/5 = −55,6)',
    sample_question: '-74 + 23 × 4/5',
    suggested_template: 'mixed_expression',
    request_count: 0,
    module_requested: false,
    priority: 145,
    is_active: false,
  },
  {
    slug: 'vault-pecahan-campuran-operasi',
    category: 'vault_advanced',
    level_ids: ['sd', 'smp'],
    operation_id: 'mixed_expression',
    title: 'Operasi Lengkap Pecahan Biasa, Campuran (a b/c) & Pembagian Reciprocal',
    keywords: [
      'pecahan campuran', 'penyebut sama', 'kpk penyebut', 'kali silang pecahan',
      'pembagian pecahan', 'reciprocal', 'ubah ke pecahan biasa',
    ],
    answer_summary:
      'Untuk +/− pecahan beda penyebut: samakan penyebut dengan KPK atau metode kupu-kupu (ad ± bc)/(bd). Untuk × pecahan: pembilang × pembilang dibagi penyebut × penyebut (sederhanakan silang dulu!). Untuk ÷ pecahan: balik pecahan kedua lalu kalikan (a/b ÷ c/d = a/b × d/c). Pecahan campuran a b/c diubah menjadi (a·c + b)/c.',
    why_explanation:
      'Mengapa pembagian pecahan dibalik menjadi perkalian? Karena membagi suatu bilangan dengan c/d sama dengan mencari berapa banyak potongan berukuran c/d yang muat di dalamnya, yaitu dikali kebalikannya d/c.',
    step_by_step_guide:
      '1) Ubah pecahan campuran ke pecahan biasa; 2) Cek jenis operasi (+/− samakan penyebut, × lurus, ÷ balik kanan lalu ×); 3) Sederhanakan hasil dengan FPB.',
    source: 'vault_treasure',
    release_status: 'vault_treasure',
    difficulty_tier: 'menengah',
    source_reference: 'Kurikulum Pecahan SD/SMP & Trik Kupu-Kupu',
    formula_notation: 'a/b ± c/d = (ad ± bc)/(bd) | a/b ÷ c/d = (a·d)/(b·c)',
    sample_question: '2 1/2 + 3/4 × 4/5',
    suggested_template: 'mixed_expression',
    request_count: 0,
    module_requested: false,
    priority: 128,
    is_active: false,
  },
  {
    slug: 'vault-kuadrat-ekhiran5-yavadunam',
    category: 'vault_advanced',
    level_ids: ['smp', 'sma', 'umum'],
    operation_id: 'jarimatika_advanced',
    title: 'Kuadrat Kilat Berakhiran 5 (n5²) & Yavadunam Dekat Basis 100 (88², 108²)',
    keywords: [
      'kuadrat akhiran 5', '75 kuadrat', '85 kuadrat', 'yavadunam', '88 kuadrat',
      'kuadrat cepat', 'ekadhikena kuadrat',
    ],
    answer_summary:
      '1) Semua bilangan berakhiran 5 (misal 75²): kalikan puluhannya dengan kakaknya (7 × 8 = 56) lalu tempel 25 → 5.625! 2) Kuadrat dekat 100 (Yavadunam): selisih dari 100 ditambah/dikurang ke bilangan itu, lalu tempel selisih kuadrat (cth 88²: selisih −12 → 88−12 = 76 | 12²=144 → carry 1 → 7.744).',
    why_explanation:
      'Mengapa angka belakang n5² selalu 25 dan depan selalu n(n+1)? Karena (10n + 5)² = 100·n(n + 1) + 25.',
    step_by_step_guide:
      '1) Tentukan puluhan n di tangan kiri; 2) Hitung n×(n+1); 3) Tempelkan 25 di belakangnya.',
    source: 'vault_treasure',
    release_status: 'vault_treasure',
    difficulty_tier: 'menengah',
    source_reference: 'Vedic Ekadhikena & Yavadunam Tavadunikritya',
    formula_notation: '(10n+5)² = 100·n(n+1) + 25 | (100±d)² = 100(100±2d) + d²',
    sample_question: '75² atau 88²',
    suggested_template: 'jarimatika_advanced',
    request_count: 0,
    module_requested: false,
    priority: 127,
    is_active: false,
  },
  {
    slug: 'vault-akar-kuadrat-kubik-niteni',
    category: 'vault_advanced',
    level_ids: ['smp', 'sma', 'umum'],
    operation_id: 'divisibility_mental',
    title: 'Penarikan Akar Kuadrat Niteni & Akar Pangkat Tiga (∛) Kilat 6 Digit (Vilokanam)',
    keywords: [
      'akar pangkat 3', 'akar kubik', 'vilokanam', 'niteni', 'akar kuadrat besar',
      '∛', '175616', '2 pasangan 8', '3 pasangan 7',
    ],
    answer_summary:
      'Berlaku khusus untuk bilangan kubik/kuadrat sempurna! 1) Akar Kubik ∛ (hingga 6 digit, misal ∛175.616): kelompokkan 3 digit dari kanan (175 | 616). Ekor 6 tetap 6 (hanya 2↔8 dan 3↔7 yang bertukar, sisanya sama!). Bilangan kubik ≤ 175 adalah 5³=125 → puluhan = 5. Jadi ∛175.616 = 56 seketika! 2) Akar kuadrat 4 digit sempurna (Niteni): kelompokkan 2 digit dari kanan, cari kuadrat terdekat dan cek pasangan satuannya.',
    why_explanation:
      'Mengapa angka satuan pangkat tiga 0–9 punya peta unik satu-ke-satu (bijection)? Karena setiap digit 0..9 saat dipangkatkan 3 menghasilkan digit terakhir yang berbeda-beda (hanya 2³=8, 8³=512, 3³=27, 7³=343 yang bertukar pasangan)!',
    step_by_step_guide:
      '1) Pisah 3 digit dari kanan dengan jari; 2) Tentukan digit satuan dari ekor kanan (2↔8, 3↔7, lain tetap); 3) Cari pangkat 3 terbesar di bawah kelompok kiri sebagai puluhan.',
    source: 'vault_treasure',
    release_status: 'vault_treasure',
    difficulty_tier: 'ekstrem',
    source_reference: 'Vedic Vilokanam & Teknik Niteni Akar',
    formula_notation: '∛(ABC|DEF): puluhan = ⌊∛ABC⌋, satuan = map₃(F) [2↔8, 3↔7]',
    sample_question: '∛175616',
    suggested_template: 'divisibility_mental',
    request_count: 0,
    module_requested: false,
    priority: 137,
    is_active: false,
  },
  {
    slug: 'vault-ruas-duodesimal-seksagesimal',
    category: 'vault_advanced',
    level_ids: ['smp', 'sma', 'umum'],
    operation_id: 'binary_finger',
    title: 'Aritmetika Ruas Jari Basis-12 (Duodesimal), Basis-60 (Babilonia) & Varian Asia 14–28',
    keywords: [
      'duodesimal', 'basis 12', 'basis 60', 'seksagesimal', 'babilonia',
      'ruas jari 12', 'asian 14', '28 ruas', 'lusin', 'menit detik',
    ],
    answer_summary:
      'Tiga ruas pada 4 jari kecil satu tangan = 12 hitungan per tangan (Basis-12 / 1 lusin) disentuh ujung jempol! Dengan 5 jari tangan kiri mencatat kelipatan 12 (12, 24, 36, 48, 60), dua tangan mampu menghitung hingga 60 (Basis-60 / Seksagesimal) untuk konversi jam-menit-detik dan sudut 360°, serta varian Asia menghitung hingga 14–15 per tangan (28 kedua tangan).',
    why_explanation:
      'Mengapa peradaban kuno memilih basis 12 dan 60? Karena 12 habis dibagi 2, 3, 4, 6 sedangkan 60 habis dibagi 1,2,3,4,5,6,10,12,15,20,30 — dan ruas jari telunjuk sampai kelingking (4 × 3 = 12) adalah alat hitung anatomi paling presisi!',
    step_by_step_guide:
      '1) Gunakan ujung jempol kanan menyentuh 12 ruas jari (bawah ke atas, telunjuk ke kelingking); 2) Setiap penuh 12 ruas, buka 1 jari tangan kiri (12, 24, 36, 48, 60).',
    source: 'vault_treasure',
    release_status: 'vault_treasure',
    difficulty_tier: 'mahir',
    source_reference: 'Sejarah Hitung Ruas Jari Mesopotamia, India & Asia',
    formula_notation: 'N = 12·L + R  (0 ≤ L ≤ 5, 0 ≤ R ≤ 11 → 0..60)',
    sample_question: '47 dalam basis-12 ruas jari',
    suggested_template: 'binary_finger',
    request_count: 0,
    module_requested: false,
    priority: 121,
    is_active: false,
  },
  {
    slug: 'vault-biner-0-1023-dan-dyadic',
    category: 'vault_advanced',
    level_ids: ['smp', 'sma', 'umum'],
    operation_id: 'binary_finger',
    title: 'Jari Biner (0–1.023), Penjumlahan XOR+Carry, Biner Bertanda (−511..+511) & Pecahan Dyadic (a/2ⁿ)',
    keywords: [
      'biner', 'binary', 'finger binary', '1023', 'basis 2', 'bit', 'dyadic',
      'pecahan biner', 'biner negatif', 'xor carry', 'konversi biner',
    ],
    answer_summary:
      'Setiap 1 dari 10 jari merepresentasikan 1 bit pangkat dua: jempol kanan = 1 (2⁰), telunjuk = 2 (2¹), tengah = 4 (2²), manis = 8 (2³), kelingking kanan = 16 (2⁴), kelingking kiri = 32 (2⁵) ... hingga jempol kiri = 512 (2⁹). Satu pasang tangan mampu menyatakan bilangan bulat 0 s.d. 1.023, bilangan bertanda (−511..+511 bila jempol kiri jadi bit tanda), operasi logika/penjumlahan biner, bahkan pecahan dyadic a/2ⁿ (pergeseran bit 1/2, 1/4, 1/8, ..., 1/512)!',
    why_explanation:
      'Mengapa hanya dengan 10 jari kita bisa melompat dari batas 99 ke 1.023? Karena Jarimatika desimal memakai bobot tempat 1 dan 5, sedangkan jari biner menjadikan setiap jari sakelar biner (0/1) dengan bobot eksponensial 2⁰..2⁹ (2¹⁰ − 1 = 1.023)!',
    step_by_step_guide:
      '1) Kepal semua (0); 2) Ubah angka ke jumlah pangkat 2 terbesar (512, 256, 128, 64, 32, 16, 8, 4, 2, 1); 3) Angkat hanya jari yang pangkat duanya dipakai.',
    source: 'vault_treasure',
    release_status: 'vault_treasure',
    difficulty_tier: 'ekstrem',
    source_reference: 'Sistem Finger Binary Computing & Dyadic Fractions',
    formula_notation: 'N = ∑ᵢ₌₀⁹ bᵢ · 2ⁱ  (bᵢ ∈ {0, 1}, rentang 0..1.023)',
    sample_question: 'Tampilkan angka 42 atau 179 dalam jari biner',
    suggested_template: 'binary_finger',
    request_count: 0,
    module_requested: false,
    priority: 142,
    is_active: false,
  },
  {
    slug: 'vault-jari-ternari-senari',
    category: 'vault_advanced',
    level_ids: ['sma', 'umum'],
    operation_id: 'binary_finger',
    title: 'Sistem Jari Ternari (Base-3: 0–59.048), Balanced Ternary (−1,0,+1) & Senari (Base-6: 0–35)',
    keywords: [
      'ternari', 'ternary', 'balanced ternary', 'senari', 'base 6', 'base 3',
      '59048', '3 posisi jari', 'basis 6', 'basis 3',
    ],
    answer_summary:
      'Dengan 3 keadaan tiap jari (tertekuk penuh = 0, setengah bengkok = 1, lurus penuh = 2), 10 jari membentuk sistem Ternari (Base-3) hingga 3¹⁰ − 1 = 59.048! Dalam varian Balanced Ternary (−1 = tertekuk ke bawah, 0 = netral, +1 = tegak), sistem otomatis mewakili bilangan positif & negatif (−29.524 s.d. +29.524). Sementara untuk dasar lebih mudah, Senari (Base-6) memakai jari kiri 0..5 sebagai pengali 6 dan kanan 0..5 sebagai satuan (0–35 serta pecahan 1/6 & 1/36).',
    why_explanation:
      'Mengapa balanced ternary sangat dipuji matematikawan seperti Donald Knuth? Karena hanya dengan menggeser posisi jari menjadi 3 keadaan (−1, 0, +1), penjumlahan dan pengurangan menjadi operasi simetris tanpa membutuhkan tanda minus terpisah!',
    step_by_step_guide:
      'Untuk Base-6: 1) Kiri menunjukkan banyak kelipatan 6 (0–5 jari); 2) Kanan menunjukkan sisa satuan (0–5 jari); 3) Nilai = 6×Kiri + Kanan. Untuk Base-3: tiap jari punya bobot 3ⁱ (1, 3, 9, 27, 81...).',
    source: 'vault_treasure',
    release_status: 'vault_treasure',
    difficulty_tier: 'ekstrem',
    source_reference: 'Finger Ternary / Balanced Ternary (Knuth) & Senary Base-6',
    formula_notation: 'Base-6: 6·L + R (0..35) | Base-3: ∑ tᵢ·3ⁱ (0..59.048)',
    sample_question: '29 dalam basis-6 atau 42 dalam ternari',
    suggested_template: 'binary_finger',
    request_count: 0,
    module_requested: false,
    priority: 133,
    is_active: false,
  },
  {
    slug: 'vault-digital-root-osculator-doomsday',
    category: 'vault_advanced',
    level_ids: ['smp', 'sma', 'umum'],
    operation_id: 'divisibility_mental',
    title: 'Digital Root (Mod 9), Uji Keterbagian Prima (7, 11, 13, 17, 19) & Kalender Doomsday Mod 7',
    keywords: [
      'digital root', 'casting out nines', 'keterbagian', 'habis dibagi 7',
      'habis dibagi 13', 'osculator', 'doomsday', 'hari lahir', 'modulo', 'mod 7', 'mod 9',
    ],
    answer_summary:
      '1) Digital Root (Mod 9): jumlahkan digit di jari sambil langsung "membuang" kelipatan 9 untuk memeriksa kebenaran hasil kali/jumlah dalam hitungan detik! 2) Uji Keterbagian Prima (Osculator Vedic): habis dibagi 7 → buang satuan lalu kurangi 2×satuan; ÷13 → tambah 4×satuan; ÷17 → kurangi 5×satuan; ÷19 → tambah 2×satuan! 3) Doomsday Mod 7: hitung hari dalam seminggu tanggal apa saja dengan menghitung sisa bagi 7 (0=Minggu..6=Sabtu) di jari.',
    why_explanation:
      'Mengapa uji osculator seperti "÷7 kurangi 2×satuan" pasti benar? Karena 10a + b ≡ 0 (mod 7) jika dan hanya jika a − 2b ≡ 0 (mod 7) sebab 10·(−2) = −20 ≡ +1 (mod 7)!',
    step_by_step_guide:
      '1) Ambil digit satuan di kanan; 2) Kalikan faktor osculator (×2 untuk ÷7, ×4 untuk ÷13); 3) Kurangkan/tambahkan ke sisa angka kiri; 4) Ulangi hingga terbaca kelipatan prima-nya.',
    source: 'vault_treasure',
    release_status: 'vault_treasure',
    difficulty_tier: 'ekstrem',
    source_reference: 'Vedic Ekadhika Osculators, Casting Out Nines & Conway Doomsday Rule',
    formula_notation: '7 | (10a+b) ⇔ 7 | (a−2b) | 13 | (10a+b) ⇔ 13 | (a+4b) | dr(n) = 1 + ((n−1) mod 9)',
    sample_question: 'Apakah 238 habis dibagi 7? atau Digital root 4567',
    suggested_template: 'divisibility_mental',
    request_count: 0,
    module_requested: false,
    priority: 139,
    is_active: false,
  },
];
