import { supabase } from '../supabaseClient';
import type { DynamicCurriculumModule } from './curriculumUpdaterAgent';
import type { DynamicTemplateKind } from '../jarimatika';
import {
  TREASURE_VAULT_KNOWLEDGE,
  type DifficultyTier,
  type KnowledgeCategory,
  type KnowledgeEntry,
  type KnowledgeReleaseStatus,
  type KnowledgeSource,
} from './treasureVaultCatalog';

export {
  TREASURE_VAULT_KNOWLEDGE,
  type DifficultyTier,
  type KnowledgeCategory,
  type KnowledgeEntry,
  type KnowledgeReleaseStatus,
  type KnowledgeSource,
};

const LOCAL_KB_KEY = 'jarimatika_ai_knowledge_custom_v1';

/**
 * Pengetahuan Dasar Jarimatika lengkap yang mencerminkan 100% seluruh
 * jenjang (PAUD/TK, SD, SMP, SMA, Umum), 18 operasi bawaan, filosofi jari,
 * serta modul dinamis Kurikulum Merdeka di aplikasi ini.
 */
export const BASE_JARIMATIKA_KNOWLEDGE: KnowledgeEntry[] = [
  {
    slug: 'base-filosofi-jari-dasar',
    category: 'dasar',
    level_ids: ['paud', 'sd', 'smp', 'sma', 'umum'],
    operation_id: 'all',
    title: 'Filosofi Dasar Jarimatika: Kiri Puluhan, Kanan Satuan, Jempol = 5/50',
    keywords: [
      'filosofi', 'dasar', 'telunjuk', 'jempol', 'ibu jari', 'kiri puluhan',
      'kanan satuan', 'jari 1', 'urutan jari', 'kenapa kiri puluhan',
      'mengapa telunjuk', 'kenapa jempol 5', 'aturan dasar',
    ],
    answer_summary:
      'Tangan kanan untuk satuan 1–9 (jari kecil = 1, ibu jari = 5) dan tangan kiri untuk puluhan 10–90 (jari kecil = 10, ibu jari = 50). Angka 1 selalu mulai dari telunjuk, lalu tengah, manis, kelingking, dan saat angka 5 empat jari kecil ditutup lalu ditukar ibu jari.',
    why_explanation:
      'Mengapa tangan kiri puluhan dan kanan satuan? Karena saat membaca angka seperti 38 dari kiri ke kanan, angka 3 puluhan berada di sebelah kiri dan 8 satuan di kanan. Mengapa mulai dari telunjuk dan ibu jari bernilai 5? Karena telunjuk paling lentur menunjuk 1 benda tanpa menarik jari lain, sedangkan menukar 4 jari kecil ke ibu jari (= 5) mengosongkan keempat jari kecil lagi agar bisa menghitung 6–9 hanya dengan satu tangan!',
    step_by_step_guide:
      '0 = kepal penuh; 1–4 = buka telunjuk s.d. kelingking; 5 = tutup 4 jari kecil lalu buka ibu jari; 6–9 = ibu jari tetap terbuka ditambah 1–4 jari kecil; 10–99 = pola sama dikali 10 pada tangan kiri.',
    source: 'base',
    release_status: 'published',
    difficulty_tier: 'dasar',
    priority: 120,
    is_active: true,
  },
  {
    slug: 'base-counting-1-100',
    category: 'operasi',
    level_ids: ['paud', 'sd'],
    operation_id: 'counting',
    title: 'Berhitung Lengkap 1–100 dari 0 (PAUD / TK & Fondasi)',
    keywords: [
      'berhitung', '1 sampai 100', '1-100', 'angka', 'paud', 'tk',
      'satuan', 'puluhan', 'seratus', 'counting', 'mengenal angka',
    ],
    answer_summary:
      'Berhitung 1–100 dimulai dari kepalan 0. Tangan kanan membentuk satuan 1–9, tangan kiri membentuk puluhan 10–90, gabungannya membentuk 11–99, dan angka 100 ditandai dengan menutup kedua tangan sebagai satu ratusan.',
    why_explanation:
      'Mengapa angka 100 menutup kedua tangan? Karena nilai maksimal kedua tangan terbuka adalah 99 (90 di kiri + 9 di kanan). Saat bertambah 1 menjadi 100, kedua tangan kembali kosong untuk berpindah ke nilai tempat ratusan.',
    step_by_step_guide:
      '1) Kepal 0; 2) Buka telunjuk sampai kelingking kanan untuk 1–4; 3) Tukar ke jempol kanan untuk 5, lanjut 6–9; 4) Angka 10 pindah telunjuk kiri dan tutup kanan; 5) Lanjutkan hingga 99 lalu tutup kedua tangan untuk 100.',
    source: 'base',
    release_status: 'published',
    difficulty_tier: 'dasar',
    priority: 100,
    is_active: true,
  },
  {
    slug: 'base-addition-step',
    category: 'operasi',
    level_ids: ['paud', 'sd', 'umum'],
    operation_id: 'addition',
    title: 'Penjumlahan Jarimatika Step-by-Step (Simpan 10 / Carry)',
    keywords: [
      'penjumlahan', 'tambah', 'ditambah', 'simpan', 'carry', 'menjumlah',
      'penambahan', 'tambah 10', 'addition',
    ],
    answer_summary:
      'Penjumlahan dilakukan bertahap dari nol: bentuk bilangan pertama (puluhan kiri lalu satuan kanan), tambah puluhan 10 demi 10 di tangan kiri, lalu tambah satuan 1 demi 1 di tangan kanan.',
    why_explanation:
      'Mengapa saat 4→5 empat jari kecil ditutup? Untuk menukarnya ke ibu jari bernilai 5. Dan mengapa saat melewati 9 tangan kanan ditutup lalu tangan kiri naik +10? Karena satu tangan maksimal menampung 9 satuan, sehingga kelebihannya disimpan sebagai 1 puluhan di kiri.',
    step_by_step_guide:
      'Mulai dari kepal 0 → bentuk bilangan pertama → tambah puluhan di kiri (+10 per langkah) → tambah satuan di kanan (+1 per langkah) → baca puluhan kiri + satuan kanan.',
    source: 'base',
    release_status: 'published',
    difficulty_tier: 'dasar',
    priority: 100,
    is_active: true,
  },
  {
    slug: 'base-subtraction-step',
    category: 'operasi',
    level_ids: ['paud', 'sd', 'umum'],
    operation_id: 'subtraction',
    title: 'Pengurangan Jarimatika Step-by-Step (Pinjam 10 / Borrow)',
    keywords: [
      'pengurangan', 'kurang', 'dikurangi', 'pinjam', 'borrow', 'mengurang',
      'pinjam 10', 'subtraction',
    ],
    answer_summary:
      'Pengurangan dimulai dari membentuk bilangan awal di kedua tangan, mengurangi puluhan 10 demi 10 di tangan kiri, lalu mengurangi satuan 1 demi 1 di tangan kanan.',
    why_explanation:
      'Mengapa saat satuan 0 kita meminjam 10 dari kiri dan membuka kelima jari kanan? Karena satuan kanan sudah habis (0), maka 1 jari puluhan (= 10) di kiri diturunkan dan dikurangi 1 menjadi 9 satuan di kanan.',
    step_by_step_guide:
      'Mulai dari kepal 0 → bentuk bilangan awal → kurangi puluhan kiri satu per satu → kurangi satuan kanan satu per satu (5→4 pecah jempol ke 4 jari kecil; 0→9 pinjam 10 dari kiri).',
    source: 'base',
    release_status: 'published',
    difficulty_tier: 'dasar',
    priority: 100,
    is_active: true,
  },
  {
    slug: 'base-multiplication-6-10',
    category: 'metode',
    level_ids: ['sd', 'umum'],
    operation_id: 'multiplication',
    title: 'Trik Perkalian 6–10 (Lipat Kelingking: Lipat×10 + Berdiri×Berdiri)',
    keywords: [
      'perkalian', '6 sampai 10', '6-10', 'lipat', 'kelingking', 'berdiri',
      'perkalian jari', 'kali', 'multiplication', 'mengapa dari kelingking',
    ],
    answer_summary:
      'Buka 5 jari di kedua tangan (modal dasar 5). Lipat (angka − 5) jari mulai dari kelingking di masing-masing tangan. Jumlah jari terlipat × 10 menjadi puluhan, dan jari berdiri kiri × jari berdiri kanan menjadi satuan.',
    why_explanation:
      'Mengapa dimulai dengan 5 jari terbuka dan dilipat mulai dari kelingking? Karena angka 6 ke atas sudah melewati modal 5, dan otot kelingking paling nyaman ditekuk ke dalam sambil menjaga telunjuk serta jempol tetap tegak lurus.',
    step_by_step_guide:
      '1) Buka 5 jari kiri & kanan; 2) Lipat (a−5) di kiri & (b−5) di kanan dari kelingking; 3) Puluhan = total jari lipat × 10; 4) Satuan = jari berdiri kiri × kanan; 5) Jumlahkan.',
    source: 'base',
    release_status: 'published',
    difficulty_tier: 'dasar',
    priority: 105,
    is_active: true,
  },
  {
    slug: 'base-multiplication-11-15',
    category: 'metode',
    level_ids: ['sd', 'umum'],
    operation_id: 'multiplication_11_15',
    title: 'Trik Perkalian Belasan 11–15 (Basis 100)',
    keywords: [
      'perkalian 11', '11 sampai 15', '11-15', 'belasan', 'basis 100',
      'perkalian belasan', '12 x 13', '14 x 15',
    ],
    answer_summary:
      'Simpan nilai dasar 100 di ingatan. Buka 5 jari kedua tangan, lipat dari kelingking sebanyak (angka − 10). Hasil = 100 + (total jari terlipat × 10) + (lipat kiri × lipat kanan).',
    why_explanation:
      'Mengapa menyimpan dasar 100 dan tetap melipat dari kelingking? Agar gerakan tangan tetap konsisten dengan perkalian 6–10 sehingga otak cukup menambah basis 100 tanpa menghafal gerakan baru.',
    step_by_step_guide:
      '1) Simpan 100; 2) Lipat (a−10) kiri & (b−10) kanan dari kelingking; 3) Tambah (lipat_kiri + lipat_kanan)×10; 4) Tambah (lipat_kiri × lipat_kanan).',
    source: 'base',
    release_status: 'published',
    difficulty_tier: 'dasar',
    priority: 100,
    is_active: true,
  },
  {
    slug: 'base-multiplication-16-20',
    category: 'metode',
    level_ids: ['umum', 'smp'],
    operation_id: 'multiplication_16_20',
    title: 'Trik Perkalian 16–20 (Basis 200)',
    keywords: [
      'perkalian 16', '16 sampai 20', '16-20', 'basis 200',
      '16 x 18', '17 x 19', 'kali 20',
    ],
    answer_summary:
      'Simpan dasar 200 di ingatan. Lipat dari kelingking sebanyak (angka − 15); tiap jari terlipat bernilai 20. Hasil = 200 + (total terlipat × 20) + (berdiri kiri × berdiri kanan).',
    why_explanation:
      'Mengapa setiap jari terlipat bernilai 20 pada rentang 16–20? Karena basis 20 puluhan dari 200 membuat selisih dari patokan 15 langsung menghasilkan kelipatan 20.',
    step_by_step_guide:
      '1) Simpan 200; 2) Lipat (a−15) kiri & (b−15) kanan dari kelingking; 3) Tambah total lipat × 20; 4) Tambah berdiri kiri × berdiri kanan.',
    source: 'base',
    release_status: 'published',
    difficulty_tier: 'dasar',
    priority: 100,
    is_active: true,
  },
  {
    slug: 'base-division-6-10',
    category: 'operasi',
    level_ids: ['sd', 'umum'],
    operation_id: 'division',
    title: 'Pembagian Jarimatika (Kebalikan Perkalian 6–10)',
    keywords: ['pembagian', 'bagi', 'dibagi', 'div', 'pembagi', 'kebalikan perkalian'],
    answer_summary:
      'Buka 5 jari di kedua tangan, bentuk pembagi di tangan kanan dengan melipat (pembagi − 5) jari dari kelingking, lalu cari pasangan lipatan di tangan kiri agar kombinasi puluhan terlipat dan kali jari berdiri sama dengan bilangan yang dibagi.',
    why_explanation:
      'Mengapa pembagian memakai formasi perkalian 6–10 yang sama? Karena pembagian adalah operasi kebalikan perkalian; jika pembagi sudah dipegang tangan kanan, tangan kiri langsung menunjukkan hasil baginya.',
    step_by_step_guide:
      '1) Buka 5 jari kedua tangan; 2) Lipat pembagi − 5 di kanan; 3) Temukan lipatan kiri sehingga (lipat×10)+(berdiri_kiri×berdiri_kanan)=bilangan dibagi; 4) Hasil = 5 + lipat kiri.',
    source: 'base',
    release_status: 'published',
    difficulty_tier: 'dasar',
    priority: 100,
    is_active: true,
  },
  {
    slug: 'base-kpk-fpb',
    category: 'operasi',
    level_ids: ['sd'],
    operation_id: 'kpk_fpb',
    title: 'KPK & FPB dengan Bantuan Jari (SD Fase B–C)',
    keywords: ['kpk', 'fpb', 'kelipatan', 'faktor', 'kelipatan persekutuan', 'faktor persekutuan'],
    answer_summary:
      'Tampilkan kedua bilangan di tangan kiri dan kanan. Untuk KPK, cari kelipatan bersama paling kecil yang bertemu pertama kali; untuk FPB, cari faktor pembagi terbesar yang sama-sama membagi habis kedua bilangan.',
    why_explanation:
      'Mengapa KPK mencari angka bertemu paling kecil dan FPB mencari pembagi terbesar? KPK seperti dua jadwal yang bertemu lagi paling awal, sedangkan FPB adalah ukuran potongan terbesar yang pas membagi dua kelompok secara adil.',
    step_by_step_guide:
      '1) Tampilkan bilangan A dan B; 2) Daftar kelipatan (KPK) atau faktor (FPB); 3) Tampilkan hasil akhir dalam formasi puluhan kiri + satuan kanan.',
    source: 'base',
    release_status: 'published',
    difficulty_tier: 'dasar',
    priority: 100,
    is_active: true,
  },
  {
    slug: 'base-fraction-percent',
    category: 'metode',
    level_ids: ['sd', 'umum'],
    operation_id: 'fraction_percent',
    title: 'Persentase 10 Jari (10%–90% = 1/10 per Jari)',
    keywords: ['persen', 'persentase', 'pecahan', 'diskon', '10 jari', 'per seratus'],
    answer_summary:
      'Total 10 jari mewakili 100%, jadi setiap 1 jari bernilai 10% (1/10 bagian). Buka jari kiri sesuai puluhan persen dan jari kanan sesuai puluhan bilangan, lalu kalikan kedua jumlah jari tersebut.',
    why_explanation:
      'Mengapa 1 jari bernilai 10%? Karena kedua tangan kita berisi 10 jari dan keseluruhan penuh selalu 100%, sehingga 100% dibagi 10 jari tepat sama dengan 10% per jari.',
    step_by_step_guide:
      '1) Buka jari kiri sebanyak persen÷10; 2) Buka jari kanan sebanyak bilangan÷10; 3) Kalikan jari kiri × jari kanan.',
    source: 'base',
    release_status: 'published',
    difficulty_tier: 'dasar',
    priority: 100,
    is_active: true,
  },
  {
    slug: 'base-angle-classify-geom',
    category: 'operasi',
    level_ids: ['sd', 'smp'],
    operation_id: 'angle_classify',
    title: 'Klasifikasi Sudut (Lancip, Siku-siku 90°, Tumpul, Lurus 180°)',
    keywords: ['sudut', 'lancip', 'siku', 'siku-siku', 'tumpul', 'lurus', 'derajat'],
    answer_summary:
      'Ibu jari + telunjuk membentuk huruf L tegak lurus = Sudut Siku-siku 90°. Lebih sempit dari huruf L = Lancip (< 90°), lebih lebar = Tumpul (90°–180°), kedua tangan lurus mendatar = Sudut Lurus 180°.',
    why_explanation:
      'Mengapa huruf L dipakai sebagai patokan? Karena pojok buku, meja, dan huruf L adalah siku-siku tepat 90° yang paling mudah dilihat mata sebagai pembanding.',
    step_by_step_guide:
      '1) Bentuk huruf L 90° sebagai pembanding; 2) Bandingkan bukaan sudut soal terhadap 90° dan 180°.',
    source: 'base',
    release_status: 'published',
    difficulty_tier: 'dasar',
    priority: 100,
    is_active: true,
  },
  {
    slug: 'base-angle-geometry',
    category: 'operasi',
    level_ids: ['smp'],
    operation_id: 'angle_geometry',
    title: 'Sudut Berpenyiku (90°) & Berpelurus (180°)',
    keywords: ['penyiku', 'pelurus', 'berpenyiku', 'berpelurus', '90 derajat', '180 derajat', 'geometri sudut'],
    answer_summary:
      'Dua sudut berpenyiku berjumlah 90° (membentuk L siku-siku), jadi penyiku α = 90° − α. Dua sudut berpelurus berjumlah 180° (membentuk garis lurus), jadi pelurus α = 180° − α.',
    why_explanation:
      'Mengapa penyiku dikurang dari 90° dan pelurus dari 180°? Karena dua sudut saling mengisi penuh sudut L tegak lurus (90°) atau garis datar penuh (180°).',
    step_by_step_guide:
      '1) Kenali pasangan totalnya (90° atau 180°); 2) Kurangi total tersebut dengan sudut yang diketahui; 3) Tampilkan besar sudut pasangannya.',
    source: 'base',
    release_status: 'published',
    difficulty_tier: 'dasar',
    priority: 100,
    is_active: true,
  },
  {
    slug: 'base-integers-pos-neg',
    category: 'operasi',
    level_ids: ['smp'],
    operation_id: 'integers',
    title: 'Bilangan Bulat Positif & Negatif (±) dengan Dua Tangan',
    keywords: [
      'bilangan bulat', 'negatif', 'positif', 'minus', 'utang', 'plus minus',
      'integers', 'bilangan negatif',
    ],
    answer_summary:
      'Tangan kanan mewakili nilai positif (+) atau tabungan/maju, dan tangan kiri mewakili nilai negatif (−) atau utang/mundur. Untuk operasi seperti −10 + 4, buka 10 jari lalu tutup 4 langkah hingga tersisa −6 di tangan kiri.',
    why_explanation:
      'Mengapa kanan positif dan kiri negatif serta saling menghilangkan? Supaya dua arah yang berlawanan (utang vs bayar atau langkah mundur vs maju) mudah dibayangkan — setiap 1 nilai positif dan 1 nilai negatif saling meniadakan sampai hanya menyisakan pihak yang lebih besar.',
    step_by_step_guide:
      '1) Kepal 0; 2) Bentuk nilai awal sesuai tandanya (untuk −10 buka 10 jari penuh); 3) Gabung/tutup langkah demi langkah; 4) Tampilkan hasil akhir bertanda pada tangan yang sesuai.',
    source: 'base',
    release_status: 'published',
    difficulty_tier: 'dasar',
    priority: 105,
    is_active: true,
  },
  {
    slug: 'base-power-root',
    category: 'operasi',
    level_ids: ['smp'],
    operation_id: 'power_root',
    title: 'Kuadrat (n²) & Akar Kuadrat (√) Jari Kembar',
    keywords: ['kuadrat', 'akar', 'pangkat dua', 'akar kuadrat', 'pangkat 2'],
    answer_summary:
      'Kuadrat a² menggunakan formasi jari kembar a × a (pakai trik lipat 6–10 atau basis 100 untuk 11–15). Akar kuadrat √m mencari pasangan jari kembar yang hasil kalinya tepat sama dengan m.',
    why_explanation:
      'Mengapa kedua tangan dipasang kembar untuk kuadrat? Karena pangkat dua artinya mengalikan suatu bilangan dengan dirinya sendiri.',
    step_by_step_guide:
      '1) Kepal 0 atau buka 5 jari; 2) Pasang pose yang sama pada kiri dan kanan; 3) Hitung dengan trik perkalian jari; 4) Tampilkan hasil puluhan-satuan.',
    source: 'base',
    release_status: 'published',
    difficulty_tier: 'dasar',
    priority: 100,
    is_active: true,
  },
  {
    slug: 'base-linear-algebra',
    category: 'operasi',
    level_ids: ['smp'],
    operation_id: 'linear_algebra',
    title: 'Aljabar Linear (ax + b = c) Pakai Jari',
    keywords: ['aljabar', 'linear', 'persamaan', 'ax + b', 'cari x', 'variabel'],
    answer_summary:
      'Tampilkan koefisien a di kiri dan konstanta b di kanan. Pindahkan b ke sisi kanan dengan menghitung c − b, lalu bagi hasilnya dengan koefisien a untuk menemukan nilai x.',
    why_explanation:
      'Mengapa konstanta b harus dipindahkan dulu sebelum dibagi a? Bayangkan timbangan seimbang: singkirkan beban tambahan (+b) terlebih dahulu agar tersisa berat murni a kotak x, baru dibagi rata sebanyak a kotak.',
    step_by_step_guide:
      '1) Tampilkan a di kiri dan b di kanan; 2) Hitung selisih c − b; 3) Bagi selisih dengan a untuk mendapat x di tangan kanan.',
    source: 'base',
    release_status: 'published',
    difficulty_tier: 'dasar',
    priority: 100,
    is_active: true,
  },
  {
    slug: 'base-trig-5-jari',
    category: 'metode',
    level_ids: ['sma', 'umum'],
    operation_id: 'trig_finger',
    title: 'Trik 5 Jari Trigonometri (Sin, Cos, Tan 0°–90°)',
    keywords: [
      'trigonometri', 'sin', 'cos', 'tan', 'sinus', 'kosinus', 'tangen',
      'sudut istimewa', '30 derajat', '45 derajat', '60 derajat',
    ],
    answer_summary:
      'Pada tangan kiri: kelingking = 0°, manis = 30°, tengah = 45°, telunjuk = 60°, ibu jari = 90°. Tekuk 1 jari sudutnya: sin = ½√(jari bawah), cos = ½√(jari atas), tan = √(bawah) ÷ √(atas).',
    why_explanation:
      'Mengapa kelingking 0° dan jempol 90°? Telapak tangan kiri membentuk kipas sudut seperempat lingkaran dari datar seperti lantai (0°) hingga tegak lurus huruf L (90°). Menekuk 1 jari langsung memisahkan jari bawah dan atas secara visual tanpa menghafal tabel.',
    step_by_step_guide:
      '1) Buka 5 jari kiri sebagai peta 0°–90°; 2) Tekuk jari sudut soal; 3) Hitung jumlah jari bawah/atas dan masukkan ke rumus ½√n.',
    source: 'base',
    release_status: 'published',
    difficulty_tier: 'dasar',
    priority: 105,
    is_active: true,
  },
  {
    slug: 'base-exponent-log',
    category: 'operasi',
    level_ids: ['sma'],
    operation_id: 'exponent_log',
    title: 'Eksponen (2ⁿ) & Logaritma Basis 2 (²log)',
    keywords: ['eksponen', 'pangkat', 'logaritma', 'log', '2^n', 'basis 2'],
    answer_summary:
      'Setiap 1 jari yang dibuka menggandakan nilai menjadi 2 kali lipat (1→2, 2→4, 3→8, 4→16, 5→32, 6→64). Untuk ²log(m), hitung berapa jari kelipatan 2 yang dibutuhkan sampai tepat mencapai m.',
    why_explanation:
      'Mengapa tiap 1 jari dikali 2 bukan ditambah 2? Karena pangkat basis 2 berarti penggandaan berulang, sehingga setiap jari berfungsi sebagai penghitung sudah berapa kali angka 2 digandakan.',
    step_by_step_guide:
      '1) Kepal 0; 2) Buka jari ke-1..ke-n sambil menggandakan ×2; 3) Tampilkan nilai akhir di formasi puluhan-satuan.',
    source: 'base',
    release_status: 'published',
    difficulty_tier: 'dasar',
    priority: 100,
    is_active: true,
  },
  {
    slug: 'base-calculus-derivative',
    category: 'operasi',
    level_ids: ['sma'],
    operation_id: 'calculus_derivative',
    title: 'Kalkulus Turunan Polinomial f(x) = a·xⁿ Pakai Jari',
    keywords: ['turunan', 'diferensial', 'f aksen', 'kalkulus turunan', "f'(x)"],
    answer_summary:
      'Tangan kiri memegang pangkat (n) dan tangan kanan memegang koefisien (a). Untuk f(x) = a·xⁿ, kalikan koefisien dengan pangkat (a × n) di tangan kanan dan turunkan pangkat kiri sebesar 1 (n → n − 1).',
    why_explanation:
      'Mengapa memisahkan pangkat di kiri dan koefisien di kanan? Karena aturan pangkat turunan hanya mengubah dua angka tersebut secara berpasangan sehingga pergerakan turun 1 pangkat terlihat langsung di jari.',
    step_by_step_guide:
      '1) Kepal 0; 2) Buka pangkat n di kiri dan koefisien a di kanan; 3) Kalikan kanan menjadi a×n dan turunkan kiri menjadi n−1.',
    source: 'base',
    release_status: 'published',
    difficulty_tier: 'dasar',
    priority: 100,
    is_active: true,
  },
  {
    slug: 'base-calculus-integral',
    category: 'operasi',
    level_ids: ['sma'],
    operation_id: 'calculus_integral',
    title: 'Kalkulus Integral Tak Tentu ∫ k·xⁿ dx Pakai Jari',
    keywords: ['integral', 'antiturunan', 'kalkulus integral', 'plus c', '∫'],
    answer_summary:
      'Tangan kiri memegang pangkat (n) dan tangan kanan memegang koefisien (k). Untuk ∫ k·xⁿ dx, naikkan pangkat di tangan kiri sebesar 1 (n → n + 1), lalu bagi koefisien kanan dengan pangkat baru k ÷ (n + 1), dan tambahkan + C.',
    why_explanation:
      'Mengapa integral menaikkan pangkat dan membagi koefisien? Karena integral adalah kebalikan turunan — pangkat naik 1 lalu dibagi pangkat barunya agar jika diturunkan kembali hasilnya tepat sama dengan k·xⁿ.',
    step_by_step_guide:
      '1) Kepal 0; 2) Buka pangkat n di kiri & koefisien k di kanan; 3) Naikkan pangkat kiri jadi n+1; 4) Bagi koefisien k÷(n+1) di kanan + C.',
    source: 'base',
    release_status: 'published',
    difficulty_tier: 'dasar',
    priority: 100,
    is_active: true,
  },
  {
    slug: 'base-dynamic-modules',
    category: 'metode',
    level_ids: ['sd', 'smp', 'sma', 'umum'],
    operation_id: 'all',
    title: 'Modul Tambahan Kurikulum Merdeka (Limit, Faktorial, Barisan, Radian, Diskon)',
    keywords: [
      'limit', 'faktorial', 'barisan', 'deret', 'radian', 'derajat',
      'diskon', 'aritmatika sosial', 'modul tambahan', 'kurikulum merdeka',
    ],
    answer_summary:
      'Selain 18 operasi bawaan, aplikasi mendukung modul Kurikulum Merdeka seperti Konversi Radian ↔ Derajat (π = 180°), Limit Fungsi Polinomial, Faktorial n!, Barisan Aritmatika Un = a + (n−1)b, dan Diskon 10 Jari.',
    why_explanation:
      'Mengapa semua modul tambahan tetap memakai tangan kiri dan kanan? Supaya prinsip visual Jarimatika (memisahkan basis/pangkat di kiri dan koefisien/satuan di kanan) selalu konsisten dari PAUD sampai SMA/Umum.',
    step_by_step_guide:
      'Pilih modul di menu Operasi atau gunakan Update Kurikulum AI untuk memasang modul tambahan ke jenjang mana saja.',
    source: 'base',
    release_status: 'published',
    difficulty_tier: 'dasar',
    priority: 95,
    is_active: true,
  },
];

export function loadLocalCustomKnowledge(): KnowledgeEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_KB_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalCustomKnowledge(entries: KnowledgeEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    const toPersist = entries.filter(
      (e) =>
        e.source === 'admin_update' ||
        e.source === 'autonomous_ai' ||
        (e.source === 'vault_treasure' &&
          ((e.request_count ?? 0) > 0 ||
            e.module_requested ||
            e.release_status !== 'vault_treasure' ||
            e.is_active ||
            Boolean(e.promoted_module_slug))),
    );
    window.localStorage.setItem(LOCAL_KB_KEY, JSON.stringify(toPersist));
  } catch {
    // ignore storage quota errors
  }
}

export function dynamicModulesToKnowledgeEntries(
  modules: DynamicCurriculumModule[],
): KnowledgeEntry[] {
  return modules.map((m) => ({
    slug: `dyn-${m.slug}`,
    category: 'operasi',
    level_ids: m.levelIds,
    operation_id: m.slug,
    title: `Modul Kurikulum: ${m.label} (${m.levelIds.map((l) => l.toUpperCase()).join(', ')})`,
    keywords: [
      m.label.toLowerCase(),
      m.slug.toLowerCase(),
      m.element.toLowerCase(),
      m.templateKind.replace(/_/g, ' '),
      ...m.levelIds.map((l) => l.toLowerCase()),
    ],
    answer_summary: `${m.label}: ${m.hint}`,
    why_explanation: `Materi ${m.label} (${m.fase} · ${m.element}) ditambahkan ke Kurikulum ${m.levelIds.map((l) => l.toUpperCase()).join('/')} memakai pola tangan kiri & kanan Jarimatika sehingga konsepnya mudah dilihat langkah demi langkah.`,
    step_by_step_guide:
      'Buka jenjang terkait di menu Belajar 3D → pilih operasi ini → tekan Putar Langkah demi Langkah.',
    source: 'base',
    release_status: 'published',
    difficulty_tier: 'menengah',
    priority: 96,
    is_active: true,
  }));
}

export function mergeKnowledgeEntries(
  remoteOrCustom: KnowledgeEntry[],
  dynamicModules: DynamicCurriculumModule[] = [],
  includeVault = false,
): KnowledgeEntry[] {
  const bySlug = new Map<string, KnowledgeEntry>();

  for (const base of BASE_JARIMATIKA_KNOWLEDGE) {
    bySlug.set(base.slug, base);
  }
  if (includeVault) {
    for (const vault of TREASURE_VAULT_KNOWLEDGE) {
      bySlug.set(vault.slug, vault);
    }
  }
  for (const dyn of dynamicModulesToKnowledgeEntries(dynamicModules)) {
    if (!bySlug.has(dyn.slug)) {
      bySlug.set(dyn.slug, dyn);
    }
  }
  for (const item of remoteOrCustom) {
    const isVaultItem =
      item.source === 'vault_treasure' ||
      item.source === 'autonomous_ai' ||
      item.release_status === 'vault_treasure';
    if (!includeVault && isVaultItem && (!item.is_active || item.release_status === 'vault_treasure')) {
      continue;
    }
    bySlug.set(item.slug, {
      ...item,
      keywords: Array.isArray(item.keywords) ? item.keywords : [],
      level_ids:
        Array.isArray(item.level_ids) && item.level_ids.length > 0
          ? item.level_ids
          : ['paud', 'sd', 'smp', 'sma', 'umum'],
    });
  }

  return Array.from(bySlug.values())
    .filter((entry) => includeVault || (entry.is_active && entry.release_status !== 'vault_treasure' && entry.release_status !== 'archived'))
    .sort((a, b) => {
      const reqDiff = (b.request_count ?? 0) - (a.request_count ?? 0);
      if (includeVault && reqDiff !== 0) return reqDiff;
      if (b.priority !== a.priority) return b.priority - a.priority;
      return (b.source === 'admin_update' ? 1 : 0) - (a.source === 'admin_update' ? 1 : 0);
    });
}

const SELECT_COLUMNS =
  'id, slug, category, level_ids, operation_id, title, keywords, answer_summary, why_explanation, step_by_step_guide, requested_by, source, priority, is_active, release_status, difficulty_tier, source_reference, formula_notation, sample_question, request_count, module_requested, auto_from_question, suggested_template, promoted_module_slug, updated_at';

export async function fetchKnowledgeEntries(
  includeInactive = false,
  dynamicModules: DynamicCurriculumModule[] = [],
): Promise<KnowledgeEntry[]> {
  const localCustom = loadLocalCustomKnowledge();
  try {
    let query = supabase
      .from('ai_knowledge_entries')
      .select(SELECT_COLUMNS)
      .order('priority', { ascending: false })
      .order('updated_at', { ascending: false });

    if (!includeInactive) {
      query = query.eq('is_active', true);
    }

    const { data, error } = await query;
    if (error || !data) {
      return mergeKnowledgeEntries(localCustom, dynamicModules, includeInactive);
    }

    const remote = (data as KnowledgeEntry[]).filter((r) => includeInactive || r.is_active);
    const merged = mergeKnowledgeEntries(
      [...localCustom, ...remote],
      dynamicModules,
      includeInactive,
    );
    saveLocalCustomKnowledge(merged);
    return merged;
  } catch {
    return mergeKnowledgeEntries(localCustom, dynamicModules, includeInactive);
  }
}

export async function upsertKnowledgeEntry(
  entry: Omit<KnowledgeEntry, 'id' | 'updated_at'>,
  userId?: string,
): Promise<{ ok: boolean; error?: string; entry: KnowledgeEntry }> {
  const releaseStatus: KnowledgeReleaseStatus =
    entry.release_status ??
    (entry.is_active ? 'published' : 'vault_treasure');

  const normalized: KnowledgeEntry = {
    ...entry,
    slug:
      entry.slug
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-_]+/g, '-')
        .replace(/^-|-$/g, '') || `kb-${Date.now()}`,
    keywords: entry.keywords.map((k) => k.trim().toLowerCase()).filter(Boolean),
    level_ids: entry.level_ids.length > 0 ? entry.level_ids : ['paud', 'sd', 'smp', 'sma', 'umum'],
    release_status: releaseStatus,
    updated_at: new Date().toISOString(),
  };

  const currentLocal = loadLocalCustomKnowledge().filter((e) => e.slug !== normalized.slug);
  saveLocalCustomKnowledge([normalized, ...currentLocal]);

  try {
    const { data, error } = await supabase
      .from('ai_knowledge_entries')
      .upsert(
        {
          slug: normalized.slug,
          category: normalized.category,
          level_ids: normalized.level_ids,
          operation_id: normalized.operation_id || 'all',
          title: normalized.title.trim(),
          keywords: normalized.keywords,
          answer_summary: normalized.answer_summary.trim(),
          why_explanation: normalized.why_explanation.trim(),
          step_by_step_guide: normalized.step_by_step_guide.trim(),
          requested_by: normalized.requested_by?.trim() || null,
          source: normalized.source,
          priority: normalized.priority,
          is_active: normalized.is_active,
          release_status: releaseStatus,
          difficulty_tier: normalized.difficulty_tier ?? 'dasar',
          source_reference: normalized.source_reference ?? '',
          formula_notation: normalized.formula_notation ?? '',
          sample_question: normalized.sample_question ?? '',
          suggested_template: normalized.suggested_template ?? 'mixed_expression',
          promoted_module_slug: normalized.promoted_module_slug ?? null,
          ...(userId ? { created_by: userId } : {}),
        },
        { onConflict: 'slug' },
      )
      .select(SELECT_COLUMNS)
      .single();

    if (error) {
      return { ok: false, error: error.message, entry: normalized };
    }
    return { ok: true, entry: (data as KnowledgeEntry) ?? normalized };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal menyinkronkan ke Supabase.',
      entry: normalized,
    };
  }
}

export async function setKnowledgeReleaseStatus(
  slug: string,
  releaseStatus: KnowledgeReleaseStatus,
  isActive: boolean,
  promotedModuleSlug?: string,
): Promise<{ ok: boolean; error?: string }> {
  const localEntries = mergeKnowledgeEntries(loadLocalCustomKnowledge(), [], true);
  const existing = localEntries.find((e) => e.slug === slug);
  if (existing) {
    const updated: KnowledgeEntry = {
      ...existing,
      release_status: releaseStatus,
      is_active: isActive,
      ...(promotedModuleSlug ? { promoted_module_slug: promotedModuleSlug } : {}),
      updated_at: new Date().toISOString(),
    };
    const rest = loadLocalCustomKnowledge().filter((e) => e.slug !== slug);
    saveLocalCustomKnowledge([updated, ...rest]);
  }

  try {
    const { error } = await supabase
      .from('ai_knowledge_entries')
      .update({
        release_status: releaseStatus,
        is_active: isActive,
        ...(promotedModuleSlug ? { promoted_module_slug: promotedModuleSlug } : {}),
      })
      .eq('slug', slug);
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Gagal mengubah status rilis.' };
  }
}

export async function toggleKnowledgeEntryActive(
  slug: string,
  isActive: boolean,
): Promise<{ ok: boolean; error?: string }> {
  const nextRelease: KnowledgeReleaseStatus = isActive ? 'published' : 'vault_treasure';
  return setKnowledgeReleaseStatus(slug, nextRelease, isActive);
}

export async function deleteKnowledgeEntry(
  slug: string,
): Promise<{ ok: boolean; error?: string }> {
  const current = loadLocalCustomKnowledge().filter((item) => item.slug !== slug);
  saveLocalCustomKnowledge(current);
  try {
    const { error } = await supabase.from('ai_knowledge_entries').delete().eq('slug', slug);
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Gagal menghapus entri.' };
  }
}

export interface CaptureAutonomousPayload {
  slug: string;
  existingVaultSlug?: string;
  title: string;
  category?: KnowledgeCategory;
  levelIds?: string[];
  operationId?: string;
  keywords?: string[];
  answerSummary: string;
  whyExplanation?: string;
  stepByStepGuide?: string;
  question: string;
  suggestedTemplate?: DynamicTemplateKind;
  formulaNotation?: string;
  moduleRequested?: boolean;
  difficultyTier?: DifficultyTier;
  sourceReference?: string;
}

/**
 * Mencatat secara otonom pertanyaan di luar modul ke Brankas Harta Karun Admin
 * (`vault_treasure` / `autonomous_ai`) melalui RPC aman tanpa membukanya ke publik.
 */
export async function captureAutonomousKnowledge(
  payload: CaptureAutonomousPayload,
): Promise<{ ok: boolean; slug: string; requestCount: number; created: boolean }> {
  const targetSlug = (payload.existingVaultSlug || payload.slug)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-|-$/g, '') || `auto-${Date.now()}`;

  // Update local Vault cache immediately so Preview Admin shows it
  const currentLocal = loadLocalCustomKnowledge();
  const vaultMatch = TREASURE_VAULT_KNOWLEDGE.find((v) => v.slug === targetSlug);
  const localMatch = currentLocal.find((e) => e.slug === targetSlug);

  let nextCount = 1;
  if (localMatch) {
    nextCount = (localMatch.request_count ?? 0) + 1;
    const updated: KnowledgeEntry = {
      ...localMatch,
      request_count: nextCount,
      module_requested: Boolean(localMatch.module_requested || payload.moduleRequested),
      auto_from_question: localMatch.auto_from_question || payload.question,
      updated_at: new Date().toISOString(),
    };
    saveLocalCustomKnowledge([updated, ...currentLocal.filter((e) => e.slug !== targetSlug)]);
  } else if (vaultMatch) {
    nextCount = (vaultMatch.request_count ?? 0) + 1;
    const tracked: KnowledgeEntry = {
      ...vaultMatch,
      request_count: nextCount,
      module_requested: Boolean(payload.moduleRequested),
      auto_from_question: payload.question,
      updated_at: new Date().toISOString(),
    };
    saveLocalCustomKnowledge([tracked, ...currentLocal]);
  } else {
    const newEntry: KnowledgeEntry = {
      slug: targetSlug,
      category: payload.category ?? 'vault_advanced',
      level_ids: payload.levelIds ?? ['smp', 'sma', 'umum'],
      operation_id: payload.operationId ?? 'mixed_expression',
      title: payload.title,
      keywords: payload.keywords ?? [],
      answer_summary: payload.answerSummary,
      why_explanation: payload.whyExplanation ?? '',
      step_by_step_guide: payload.stepByStepGuide ?? '',
      requested_by: 'Penangkapan Otonom AI',
      source: 'autonomous_ai',
      release_status: 'vault_treasure',
      difficulty_tier: payload.difficultyTier ?? 'mahir',
      source_reference: payload.sourceReference ?? 'Otonom AI dari Pertanyaan Pengguna',
      formula_notation: payload.formulaNotation ?? '',
      sample_question: payload.question,
      request_count: 1,
      module_requested: Boolean(payload.moduleRequested),
      auto_from_question: payload.question,
      suggested_template: payload.suggestedTemplate ?? 'mixed_expression',
      priority: 140,
      is_active: false,
      updated_at: new Date().toISOString(),
    };
    saveLocalCustomKnowledge([newEntry, ...currentLocal]);
  }

  try {
    const { data, error } = await supabase.rpc('capture_autonomous_knowledge', {
      p_slug: targetSlug,
      p_existing_vault_slug: payload.existingVaultSlug ?? null,
      p_title: payload.title,
      p_category: payload.category ?? 'vault_advanced',
      p_level_ids: payload.levelIds ?? ['smp', 'sma', 'umum'],
      p_operation_id: payload.operationId ?? 'mixed_expression',
      p_keywords: payload.keywords ?? [],
      p_answer_summary: payload.answerSummary,
      p_why_explanation: payload.whyExplanation ?? '',
      p_step_by_step_guide: payload.stepByStepGuide ?? '',
      p_question: payload.question,
      p_suggested_template: payload.suggestedTemplate ?? 'mixed_expression',
      p_formula_notation: payload.formulaNotation ?? '',
      p_module_requested: Boolean(payload.moduleRequested),
      p_difficulty_tier: payload.difficultyTier ?? 'mahir',
      p_source_reference: payload.sourceReference ?? 'Otonom AI dari Pertanyaan Pengguna',
    });

    if (!error && data && typeof data === 'object') {
      const d = data as Record<string, unknown>;
      return {
        ok: true,
        slug: String(d.slug ?? targetSlug),
        requestCount: Number(d.request_count ?? nextCount),
        created: Boolean(d.created ?? !localMatch),
      };
    }
  } catch {
    // Offline fallback already persisted in localStorage
  }

  return { ok: true, slug: targetSlug, requestCount: nextCount, created: !localMatch && !vaultMatch };
}

export async function requestModuleEnrichment(
  slug: string,
  question: string,
): Promise<{ ok: boolean; requestCount: number }> {
  const currentLocal = loadLocalCustomKnowledge();
  const existing =
    currentLocal.find((e) => e.slug === slug) ??
    TREASURE_VAULT_KNOWLEDGE.find((e) => e.slug === slug);
  let count = (existing?.request_count ?? 1) + 1;
  if (existing) {
    saveLocalCustomKnowledge([
      {
        ...existing,
        module_requested: true,
        request_count: count,
        auto_from_question: existing.auto_from_question || question,
        updated_at: new Date().toISOString(),
      },
      ...currentLocal.filter((e) => e.slug !== slug),
    ]);
  }
  try {
    const { data, error } = await supabase.rpc('request_module_enrichment', {
      p_slug: slug,
      p_question: question,
    });
    if (!error && data && typeof data === 'object') {
      const d = data as Record<string, unknown>;
      count = Number(d.request_count ?? count);
    }
  } catch {
    // keep local demand increment
  }
  return { ok: true, requestCount: count };
}

/**
 * Apakah user meminta daftar seluruh pengetahuan dasar / update admin?
 */
export function isKnowledgeInventoryQuestion(question: string): boolean {
  const q = question.toLowerCase();
  return (
    /(apa saja|daftar|semua|list|rangkuman|inventaris).*(pengetahuan|materi|topik|pelajaran|rumus|fitur|update)/.test(q) ||
    /(pengetahuan|materi).*(apa saja|yang ada|kamu punya|kamu tahu|dikuasai|terbaru)/.test(q) ||
    /pesanan user.*(apa saja|daftar|update)/.test(q)
  );
}

export function buildKnowledgeOverviewAnswer(entries: KnowledgeEntry[]): string {
  const active = entries.filter(
    (e) => e.is_active && e.release_status !== 'vault_treasure' && e.release_status !== 'archived',
  );
  const custom = active.filter((e) => e.source === 'admin_update' || e.source === 'vault_treasure' || e.source === 'autonomous_ai');
  const base = active.filter((e) => e.source === 'base');

  const customLines =
    custom.length > 0
      ? `\n\n📌 Update Khusus dari Admin (Materi Rilis Terbaru — ${custom.length} materi):\n${custom
          .map(
            (c) =>
              `• ${c.title}${c.requested_by ? ` (${c.requested_by})` : ''}`,
          )
          .join('\n')}`
      : '\n\n📌 Update Khusus Admin: Admin dapat merilis fitur baru dari Brankas Harta Karun AI kapan saja untuk memperkaya modul aplikasi.';

  const baseTopics = base.slice(0, 12).map((b) => b.title.split('(')[0].trim());
  return (
    `Kak Nara menguasai seluruh pengetahuan Jarimatika dari PAUD/TK hingga SMA & Umum (${base.length} pengetahuan dasar aktif), meliputi: ` +
    `${baseTopics.join(', ')}, serta filosofi lengkap alasan mengapa setiap gerakan jari bekerja.` +
    customLines +
    `\n\nSaya juga bisa menghitung operasi bilangan bertingkat seperti "-74 + 23 x 4/5" atau pertanyaan matematika di luar modul saat ini dan menyimpannya untuk pengayaan modul Admin!`
  );
}

export interface KnowledgeMatchResult {
  entry: KnowledgeEntry;
  score: number;
}

const GENERIC_QUERY_STOPWORDS = new Set([
  'apa', 'apakah', 'bagaimana', 'kenapa', 'mengapa', 'jelaskan', 'tolong',
  'kak', 'nara', 'raka', 'trik', 'cara', 'metode', 'aturan', 'dasar',
  'konsep', 'jari', 'tangan', 'kiri', 'kanan', 'materi', 'soal', 'hitung',
  'angka', 'bilangan', 'untuk', 'dengan', 'yang', 'dari', 'atau', 'dan',
]);

function scoreKnowledgeEntries(
  question: string,
  candidates: KnowledgeEntry[],
  activeOpId?: string,
  activeLevelId?: string,
): KnowledgeMatchResult | null {
  const q = question.toLowerCase().trim();
  if (!q) return null;

  const words = q
    .replace(/[^a-z0-9\s+\-°√∛²ⁿ]/gi, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !GENERIC_QUERY_STOPWORDS.has(w));

  let best: KnowledgeMatchResult | null = null;

  for (const entry of candidates) {
    let textScore = 0;

    for (const kw of entry.keywords) {
      const k = kw.toLowerCase().trim();
      if (!k) continue;
      const escaped = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const boundaryHit =
        k.includes(' ') || /[^a-z0-9]/.test(k)
          ? q.includes(k)
          : new RegExp(`(?:^|\\s)${escaped}(?:$|\\s|[?.!,])`).test(q);
      if (boundaryHit) {
        textScore += k.includes(' ') ? 36 : 24;
      } else {
        for (const w of words) {
          if (w.length >= 4 && k.includes(w)) textScore += 8;
        }
      }
    }

    const titleLower = entry.title.toLowerCase();
    for (const w of words) {
      if (w.length >= 4 && titleLower.includes(w)) {
        textScore += 12;
      }
    }
    if (entry.requested_by && q.includes(entry.requested_by.toLowerCase())) {
      textScore += 40;
    } else if (entry.requested_by) {
      const reqWords = entry.requested_by
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length >= 4 && !GENERIC_QUERY_STOPWORDS.has(w) && w !== 'pesanan' && w !== 'user');
      for (const rw of reqWords) {
        if (words.includes(rw)) textScore += 18;
      }
    }

    const bodyLower = `${entry.answer_summary} ${entry.why_explanation}`.toLowerCase();
    for (const w of words) {
      if (w.length >= 5 && bodyLower.includes(w)) {
        textScore += 5;
      }
    }

    if (textScore >= 24) {
      let totalScore = textScore;
      if (activeOpId && entry.operation_id === activeOpId) totalScore += 8;
      if (activeLevelId && entry.level_ids.includes(activeLevelId)) totalScore += 4;
      if (entry.source === 'admin_update') {
        totalScore += 24 + Math.min(36, Math.max(0, Math.round((entry.priority - 100) / 2)));
      }
      if (!best || totalScore > best.score) {
        best = { entry, score: totalScore };
      }
    }
  }

  return best && best.score >= 24 ? best : null;
}

/**
 * Mencari entri paling relevan dari Basis Pengetahuan yang SUDAH DIRILIS (aktif).
 */
export function searchKnowledgeBase(
  question: string,
  entries: KnowledgeEntry[],
  activeOpId?: string,
  activeLevelId?: string,
): KnowledgeMatchResult | null {
  const activeOnly = entries.filter(
    (e) => e.is_active && e.release_status !== 'vault_treasure' && e.release_status !== 'archived',
  );
  return scoreKnowledgeEntries(question, activeOnly, activeOpId, activeLevelId);
}

/**
 * Penalaran Luar-Modul Internal: mencari kecocokan di Brankas Harta Karun
 * (28 skenario lanjutan + temuan otonom sebelumnya) agar AI tetap bisa menjawab
 * pertanyaan kompleks pengguna sekaligus mencatat permintaan untuk Admin.
 */
export function searchTreasureVault(
  question: string,
  activeOpId?: string,
  activeLevelId?: string,
): KnowledgeMatchResult | null {
  const localVault = loadLocalCustomKnowledge().filter(
    (e) => !e.is_active || e.release_status === 'vault_treasure',
  );
  const bySlug = new Map<string, KnowledgeEntry>();
  for (const v of TREASURE_VAULT_KNOWLEDGE) bySlug.set(v.slug, v);
  for (const l of localVault) bySlug.set(l.slug, l);
  return scoreKnowledgeEntries(question, Array.from(bySlug.values()), activeOpId, activeLevelId);
}

/**
 * Ringkasan kompak Basis Pengetahuan AKTIF untuk disuntikkan ke System Prompt LLM Cloud.
 */
export function buildKnowledgeDigestForCloud(entries: KnowledgeEntry[]): string {
  const active = entries.filter(
    (e) => e.is_active && e.release_status !== 'vault_treasure' && e.release_status !== 'archived',
  );
  const custom = active.filter((e) => e.source !== 'base');
  const base = active.filter((e) => e.source === 'base');

  const lines: string[] = [];
  if (custom.length > 0) {
    lines.push('=== UPDATE KHUSUS ADMIN (PESANAN USER — PRIORITAS TINGGI) ===');
    for (const item of custom.slice(0, 12)) {
      lines.push(
        `- [${item.title}]${item.requested_by ? ` (Pesanan: ${item.requested_by})` : ''}: ${item.answer_summary} | Mengapa: ${item.why_explanation}`,
      );
    }
  }
  lines.push('=== PENGETAHUAN DASAR JARIMATIKA APLIKASI ===');
  for (const item of base.slice(0, 20)) {
    lines.push(`- [${item.title}]: ${item.answer_summary} | Mengapa: ${item.why_explanation}`);
  }
  return lines.join('\n');
}
