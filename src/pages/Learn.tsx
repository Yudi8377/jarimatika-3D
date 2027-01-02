import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppStore } from '../store/useAppStore';
import {
  LEVELS,
  PUBLIC_BASIC_OPERATIONS,
  getLevel,
  getOperation,
  getOperationValidation,
  generateProblem,
  type OperationDef,
} from '../lib/levels';
import {
  solve,
  formatProblem,
  getHandLabels,
  formatFingerPadLabel,
  type FingerArray,
  type Operation,
  type PoseStep,
} from '../lib/jarimatika';
import { Scene3D } from '../components/Scene3D';
import { StepPanel } from '../components/StepPanel';
import { AICompanionPanel } from '../components/AICompanionPanel';
import { CurriculumUpdaterModal } from '../components/CurriculumUpdaterModal';
import {
  useSession,
  fetchProgress,
  fetchProfile,
  fetchActiveUserLicense,
  type ProgressRow,
  type Profile,
} from '../lib/auth';
import { resolveApkLevelScope, type ScopedLicenseInfo } from '../lib/levelScope';
import { loadGuestProgress } from '../lib/guestProgress';
import {
  fetchStudentSchoolCurriculum,
  type StudentSchoolCurriculumResponse,
} from '../lib/schoolPanel';
import {
  buildStructuredCurriculum,
  type ResolvedCurriculumUnit,
} from '../lib/structuredCurriculum';
import {
  createPersonalizedIntroNarration,
  orchestrateStepTutorial,
} from '../lib/agents/companionAgent';
import { moduleToOperationDef } from '../lib/agents/curriculumUpdaterAgent';
import { voiceDirector, type VoicePlaybackState } from '../lib/agents/voiceDirector';
import type { ResolvedMathQuestion } from '../lib/agents/mathQuestionParser';
import type { AgentContext } from '../lib/agents/types';

const ACCENT: Record<string, string> = {
  rose: 'bg-rose-500',
  amber: 'bg-amber-500',
  emerald: 'bg-emerald-500',
  violet: 'bg-violet-500',
  cyan: 'bg-cyan-500',
};

const FIST: FingerArray = [false, false, false, false, false];
const OPEN_FIVE: FingerArray = [true, true, true, true, true];
const FINGER_SHORT = ['Jempol', 'Telunjuk', 'Tengah', 'Manis', 'Kelingking'] as const;

function defaultSandboxPose(op: Operation): { left: FingerArray; right: FingerArray } {
  if (
    op === 'multiplication' ||
    op === 'multiplication_11_15' ||
    op === 'multiplication_16_20' ||
    op === 'division'
  ) {
    return { left: [...OPEN_FIVE], right: [...OPEN_FIVE] };
  }
  if (op === 'trig_finger') {
    return { left: [...OPEN_FIVE], right: [...FIST] };
  }
  return { left: [...FIST], right: [...FIST] };
}

function initialLearnProblem(
  levelId: string,
  op: Operation,
  extraOps: OperationDef[] = [],
) {
  if (op === 'counting') {
    return { a: 10, b: 0 };
  }
  return generateProblem(levelId, op, extraOps);
}

function getLegend(opId: Operation, opDef?: OperationDef): string {
  if (opDef?.templateKind) {
    switch (opDef.templateKind) {
      case 'limit_poly':
        return 'Tangan kanan = nilai pendekatan x, tangan kiri = koefisien b; hasil akhir dalam puluhan kiri & satuan kanan.';
      case 'factorial_perm':
        return 'Tangan kanan menghitung n faktor (n..1); hasil n! ditampilkan sebagai puluhan kiri & satuan kanan.';
      case 'arith_seq':
        return 'Hitung suku ke-n dengan a + (n − 1)b, lalu tampilkan hasil pada puluhan kiri & satuan kanan.';
      case 'radian_deg':
        return 'Patokan π rad = 180°; bagi 180° dengan penyebut lalu tampilkan sudut derajat di kedua tangan.';
      case 'percent_discount':
        return '1 jari = 10% diskon; kurangi harga awal dengan potongan lalu tampilkan harga akhir di kedua tangan.';
      case 'mixed_expression':
        return 'Aturan KABATAKU: selesaikan Kurung & Pangkat, lalu Kali & Bagi (termasuk pecahan), baru Tambah & Kurang.';
      case 'jarimatika_advanced':
        return 'Gunakan patokan basis (400 untuk 21–25, 100 untuk Nikhilam 85–99) lalu gabungkan ratusan dan satuannya.';
      case 'binary_finger':
        return 'Bobot bit pangkat 2: kanan = 1, 2, 4, 8, 16; kiri = 32, 64, 128, 256, 512 (total 0–1.023).';
      case 'divisibility_mental':
        return 'Substitusi faktor 10: ×25 = (÷4)×100 dan ×125 = (÷8)×1.000 dengan cepat di jari.';
    }
  }
  if (opDef?.addedByAgent) {
    return 'Modul Kurikulum AI: ikuti posisi tangan kiri & kanan langkah demi langkah.';
  }
  switch (opId) {
    case 'multiplication':
      return 'Kiri = bilangan pertama, Kanan = bilangan kedua. Lipat (n − 5) jari dari kelingking.';
    case 'multiplication_11_15':
      return 'Kiri = bilangan pertama, Kanan = bilangan kedua. Dasar 100, lipat (n − 10) jari dari kelingking.';
    case 'multiplication_16_20':
      return 'Kiri = bilangan pertama, Kanan = bilangan kedua. Dasar 200, lipat (n − 15) jari dari kelingking.';
    case 'division':
      return 'Tangan kanan = pembagi, tangan kiri = hasil bagi (kebalikan trik perkalian 6–10).';
    case 'kpk_fpb':
      return 'Bandingkan kelipatan (KPK) atau faktor pembagi (FPB) dua bilangan, lalu tampilkan hasilnya di puluhan kiri & satuan kanan.';
    case 'fraction_percent':
      return '10 jari = 100% (1 jari = 10%). Kalikan jari persen kiri dengan jari puluhan bilangan kanan.';
    case 'trig_finger':
      return 'Tangan kiri = 5 jari sudut istimewa (kelingking 0° → ibu jari 90°). Tekuk jari sudutnya.';
    case 'exponent_log':
      return 'Tiap jari dibuka menggandakan nilai (×2): 2¹=2, 2²=4, 2³=8, 2⁴=16, 2⁵=32, 2⁶=64.';
    case 'integers':
      return 'Tangan kiri = nilai negatif (−), tangan kanan = nilai positif (+). Nilai berlawanan saling meniadakan.';
    case 'power_root':
      return 'Kuadrat n² memakai jari kembar n × n; akar √m mencari bilangan kembarnya.';
    case 'linear_algebra':
      return 'Pindahkan konstanta b ke kanan (c − b) lalu bagi dengan koefisien a untuk memperoleh x.';
    case 'angle_geometry':
      return 'Berpenyiku = total 90° (bentuk L), berpelurus = total 180° (garis lurus). Kurangi dengan sudut yang diketahui.';
    case 'calculus_derivative':
    case 'calculus_integral':
      return 'Tangan kiri = pangkat (n), tangan kanan = koefisien polinomial.';
    case 'angle_classify':
      return 'Gunakan patokan ibu jari & telunjuk (90° siku-siku) untuk membandingkan besar sudut.';
    case 'counting':
      return 'Tangan kanan = satuan 1–9 (ibu jari = 5); tangan kiri = puluhan 10–90 (ibu jari = 50); 100 = tutup semua jari sebagai 1 ratusan.';
    default:
      return 'Tangan kiri = puluhan (×10, ibu jari = 50), tangan kanan = satuan (1–9, ibu jari = 5).';
  }
}

function getHandTitles(
  opId: Operation,
  stepIndex: number,
  result: number,
  opDef?: OperationDef,
): { leftTitle: string; rightTitle: string } {
  if (opDef?.templateKind) {
    switch (opDef.templateKind) {
      case 'limit_poly':
        return stepIndex <= 1
          ? { leftTitle: 'Tangan Kiri (Koefisien b)', rightTitle: 'Tangan Kanan (Nilai x = a)' }
          : { leftTitle: 'Tangan Kiri (Puluhan)', rightTitle: 'Tangan Kanan (Satuan)' };
      case 'factorial_perm':
        return stepIndex <= 1
          ? { leftTitle: 'Tangan Kiri (Puluhan)', rightTitle: 'Tangan Kanan (Faktor n)' }
          : { leftTitle: 'Tangan Kiri (Puluhan)', rightTitle: 'Tangan Kanan (Satuan)' };
      case 'arith_seq':
        return stepIndex <= 1
          ? { leftTitle: 'Tangan Kiri (Suku Awal a)', rightTitle: 'Tangan Kanan (Beda b)' }
          : { leftTitle: 'Tangan Kiri (Puluhan)', rightTitle: 'Tangan Kanan (Satuan)' };
      case 'radian_deg':
        return { leftTitle: 'Tangan Kiri (Puluhan °)', rightTitle: 'Tangan Kanan (Satuan °)' };
      case 'percent_discount':
        return stepIndex === 1
          ? { leftTitle: 'Tangan Kiri (Harga Awal)', rightTitle: 'Tangan Kanan (Diskon %)' }
          : { leftTitle: 'Tangan Kiri (Puluhan)', rightTitle: 'Tangan Kanan (Satuan)' };
      case 'mixed_expression':
        return stepIndex === 1
          ? { leftTitle: 'Tangan Kiri (Prioritas ×/÷)', rightTitle: 'Tangan Kanan (Hasil Antara)' }
          : { leftTitle: 'Tangan Kiri (Bertanda)', rightTitle: 'Tangan Kanan (Desimal/Pecahan)' };
      case 'jarimatika_advanced':
        return { leftTitle: 'Tangan Kiri (Basis/Faktor 1)', rightTitle: 'Tangan Kanan (Satuan/Faktor 2)' };
      case 'binary_finger':
        return { leftTitle: 'Tangan Kiri (Bit 512..32)', rightTitle: 'Tangan Kanan (Bit 16..1)' };
      case 'divisibility_mental':
        return { leftTitle: 'Tangan Kiri (Faktor / Bagi)', rightTitle: 'Tangan Kanan (Hasil Mental)' };
    }
  }
  if (opDef?.addedByAgent) {
    return { leftTitle: 'Tangan Kiri', rightTitle: 'Tangan Kanan' };
  }
  switch (opId) {
    case 'calculus_derivative':
      if (stepIndex >= 3 && result >= 10) {
        return { leftTitle: 'Tangan Kiri (Puluhan)', rightTitle: 'Tangan Kanan (Satuan)' };
      }
      return { leftTitle: 'Tangan Kiri (Pangkat n)', rightTitle: 'Tangan Kanan (Koefisien a)' };
    case 'calculus_integral':
      return { leftTitle: 'Tangan Kiri (Pangkat n)', rightTitle: 'Tangan Kanan (Koefisien)' };
    case 'trig_finger':
      return { leftTitle: 'Tangan Kiri (Sudut 0°–90°)', rightTitle: 'Tangan Kanan (Jari Rumus)' };
    case 'integers':
      return { leftTitle: 'Tangan Kiri (Negatif −)', rightTitle: 'Tangan Kanan (Positif +)' };
    case 'division':
      return { leftTitle: 'Tangan Kiri (Hasil)', rightTitle: 'Tangan Kanan (Pembagi)' };
    case 'multiplication':
    case 'multiplication_11_15':
    case 'multiplication_16_20':
      return { leftTitle: 'Tangan Kiri (Bilangan 1)', rightTitle: 'Tangan Kanan (Bilangan 2)' };
    case 'fraction_percent':
      return stepIndex === 1
        ? { leftTitle: 'Tangan Kiri (Persen %)', rightTitle: 'Tangan Kanan (Puluhan)' }
        : { leftTitle: 'Tangan Kiri (Puluhan)', rightTitle: 'Tangan Kanan (Satuan)' };
    case 'linear_algebra':
      return stepIndex === 1
        ? { leftTitle: 'Tangan Kiri (Koefisien a)', rightTitle: 'Tangan Kanan (Konstanta b)' }
        : { leftTitle: 'Tangan Kiri (Puluhan)', rightTitle: 'Tangan Kanan (Nilai x)' };
    case 'power_root':
      return stepIndex <= 1
        ? { leftTitle: 'Tangan Kiri (Faktor Kiri)', rightTitle: 'Tangan Kanan (Faktor Kanan)' }
        : { leftTitle: 'Tangan Kiri (Puluhan)', rightTitle: 'Tangan Kanan (Satuan)' };
    case 'angle_geometry':
      return { leftTitle: 'Tangan Kiri (Puluhan °)', rightTitle: 'Tangan Kanan (Satuan °)' };
    case 'exponent_log':
      return { leftTitle: 'Tangan Kiri (Puluhan)', rightTitle: 'Tangan Kanan (Pangkat / Satuan)' };
    case 'angle_classify':
      return { leftTitle: 'Tangan Kiri (Pembanding)', rightTitle: 'Tangan Kanan (Bentuk Sudut)' };
    default:
      return { leftTitle: 'Tangan Kiri (Puluhan)', rightTitle: 'Tangan Kanan (Satuan)' };
  }
}

function getMethodTutorial(
  opId: Operation,
  opDef?: OperationDef,
): { title: string; steps: string[] } {
  if (opDef?.templateKind) {
    switch (opDef.templateKind) {
      case 'limit_poly':
        return {
          title: 'Tutorial Limit Fungsi Polinomial dari Awal: lim x→a (bx + c)',
          steps: [
            '1. Mulai dari kedua tangan terkepal (0). Tangan Kanan = nilai pendekatan x = a, Tangan Kiri = koefisien b.',
            '2. Substitusikan langsung x = a ke dalam bentuk bx + c dengan mengalikan b × a.',
            '3. Tambahkan konstanta c lalu tunjukkan hasil akhirnya dalam formasi puluhan kiri + satuan kanan.',
          ],
        };
      case 'factorial_perm':
        return {
          title: 'Tutorial Faktorial & Peluang (n!) dari Awal',
          steps: [
            '1. Mulai dari kedua tangan terkepal (0). Buka n jari Tangan Kanan sebagai tanda banyaknya faktor.',
            '2. Kalikan mundur berturut-turut mulai dari n hingga 1 (contoh: 4! = 4 × 3 × 2 × 1 = 24).',
            '3. Tunjukkan hasil akhir faktorial menggunakan puluhan kiri + satuan kanan Jarimatika.',
          ],
        };
      case 'arith_seq':
        return {
          title: 'Tutorial Barisan Aritmatika (Uₙ = a + (n−1)b) dari Awal',
          steps: [
            '1. Mulai dari kedua tangan terkepal (0). Simpan suku awal a di kiri dan beda b di kanan.',
            '2. Hitung banyaknya lompatan (n − 1) kali beda b (contoh suku ke-4 butuh 3 lompatan +b).',
            '3. Jumlahkan a + (n − 1)×b dan tampilkan nilainya di kedua tangan.',
          ],
        };
      case 'radian_deg':
        return {
          title: 'Tutorial Konversi Sudut Radian ↔ Derajat dari Awal',
          steps: [
            '1. Pegang kunci utama: π radian = 180° (setengah putaran lurus).',
            '2. Untuk mengubah π/k rad ke derajat, bagi 180° dengan penyebut k.',
            '3. Tampilkan hasil sudut derajat pada formasi puluhan kiri + satuan kanan Jarimatika.',
          ],
        };
      case 'percent_discount':
        return {
          title: 'Tutorial Diskon & Aritmatika Sosial dengan 10 Jari',
          steps: [
            '1. Buka jari kiri mewakili harga puluhan ribu dan jari kanan mewakili persentase diskon (1 jari = 10%).',
            '2. Hitung besar potongan = (persen × harga) ÷ 100.',
            '3. Kurangi harga awal dengan potongan lalu tampilkan harga akhir di kedua tangan.',
          ],
        };
      case 'mixed_expression':
        return {
          title: 'Tutorial Operasi Bilangan Bertingkat KABATAKU & Pecahan',
          steps: [
            '1. Periksa tanda kurung & pangkat terlebih dahulu sebelum operasi lain.',
            '2. Kerjakan semua perkalian dan pembagian/pecahan dari kiri ke kanan.',
            '3. Terakhir gabungkan penjumlahan & pengurangan bertanda positif/negatif.',
          ],
        };
      case 'jarimatika_advanced':
        return {
          title: 'Tutorial Jarimatika Lanjut (21–100 & Nikhilam Basis 100)',
          steps: [
            '1. Tentukan patokan basis (400 untuk 21–25, atau 100 untuk Nikhilam 85–99).',
            '2. Tampilkan selisih masing-masing angka di tangan kiri & kanan.',
            '3. Gabungkan bagian depan (ratusan) dan perkalian selisih jari (satuan).',
          ],
        };
      case 'binary_finger':
        return {
          title: 'Tutorial Jari Biner (0–1.023 dengan 10 Bit Pangkat Dua)',
          steps: [
            '1. Kepalkan kedua tangan untuk nol (00000 00000).',
            '2. Kenali bobot kanan = 1, 2, 4, 8, 16 dan kiri = 32, 64, 128, 256, 512.',
            '3. Angkat hanya jari yang pangkat duanya dijumlahkan membentuk angka target.',
          ],
        };
      case 'divisibility_mental':
        return {
          title: 'Tutorial Trik Faktor 10 (×25/×125) & Keterbagian Mental',
          steps: [
            '1. Ubah pengali 25 menjadi (÷4)×100 atau 125 menjadi (÷8)×1.000.',
            '2. Bagi bilangan utama terlebih dahulu menggunakan jari.',
            '3. Tambahkan angka nol ratusan/ribuan untuk hasil akhir seketika.',
          ],
        };
    }
  }

  switch (opId) {
    case 'calculus_derivative':
      return {
        title: "Tutorial Jarimatika Turunan dari Awal: f(x) = a·xⁿ → f'(x) = (a·n)·xⁿ⁻¹",
        steps: [
          '1. Mulai dari kedua tangan terkepal (0). Aturan peran jari: Tangan Kiri = Pangkat (n), Tangan Kanan = Koefisien (a).',
          '2. Buka n jari di Tangan Kiri untuk pangkat awal dan a jari di Tangan Kanan untuk koefisien awal.',
          '3. Lipat 1 jari di Tangan Kiri karena aturan turunan menurunkan pangkat satu tingkat (n → n − 1).',
          '4. Kalikan koefisien awal dengan pangkat awal (a × n) sebagai koefisien baru (jika ≥ 10, tampil sebagai puluhan kiri + satuan kanan).',
        ],
      };
    case 'calculus_integral':
      return {
        title: 'Tutorial Jarimatika Integral dari Awal: ∫ k·xⁿ dx = (k ÷ (n+1))·xⁿ⁺¹ + C',
        steps: [
          '1. Mulai dari kedua tangan terkepal (0). Tangan Kiri = Pangkat (n), Tangan Kanan = Koefisien hasil.',
          '2. Buka n jari di Tangan Kiri untuk menunjukkan pangkat awal sebelum diintegralkan.',
          '3. Buka tambah 1 jari di Tangan Kiri karena integral menaikkan pangkat satu tingkat (n → n + 1).',
          '4. Bagi koefisien soal k dengan pangkat baru (n + 1) di Tangan Kanan, lalu tambahkan konstanta + C.',
        ],
      };
    case 'trig_finger':
      return {
        title: 'Tutorial Trik 5 Jari Trigonometri dari Awal',
        steps: [
          '1. Buka ke-5 jari Tangan Kiri: kelingking = 0°, manis = 30°, tengah = 45°, telunjuk = 60°, ibu jari = 90°.',
          '2. Tekuk 1 jari sesuai sudut soal untuk membagi jari bagian bawah dan bagian atas.',
          '3. Hitung jari bawah (Sinus) atau jari atas (Kosinus) lalu masukkan ke rumus ½√n.',
        ],
      };
    case 'exponent_log':
      return {
        title: 'Tutorial Eksponen (2ⁿ) & Logaritma (²log) dari Awal',
        steps: [
          '1. Mulai dari kedua tangan terkepal (0). Setiap 1 jari yang dibuka menggandakan nilai (× 2): 1→2, 2→4, 3→8, 4→16.',
          '2. Untuk 2ⁿ, buka jari satu per satu hingga jari ke-n lalu tampilkan hasil pada kedua tangan.',
          '3. Untuk ²log(m), hitung berapa jari kelipatan 2 yang dibutuhkan sampai tepat mencapai nilai m.',
        ],
      };
    case 'multiplication':
      return {
        title: 'Tutorial Jarimatika Perkalian 6–10 dari Awal',
        steps: [
          '1. Buka penuh 5 jari di kedua tangan (masing-masing tangan mewakili angka dasar 5).',
          '2. Lipat jari dari kelingking sebanyak (angka − 5) di Tangan Kiri dan Tangan Kanan.',
          '3. Jumlah jari terlipat × 10 menjadi puluhan, lalu kali jari berdiri kiri × kanan sebagai satuan.',
        ],
      };
    case 'multiplication_11_15':
      return {
        title: 'Tutorial Jarimatika Perkalian 11–15 dari Awal (Basis 100)',
        steps: [
          '1. Buka 5 jari kedua tangan dan simpan nilai dasar 100 di ingatan.',
          '2. Lipat dari kelingking sebanyak (angka − 10) pada masing-masing tangan.',
          '3. Jumlah jari terlipat × 10 menjadi puluhan, hasil kali jari terlipat menjadi satuan, lalu tambah 100.',
        ],
      };
    case 'multiplication_16_20':
      return {
        title: 'Tutorial Jarimatika Perkalian 16–20 dari Awal (Basis 200)',
        steps: [
          '1. Buka 5 jari kedua tangan dan simpan nilai dasar 200 di ingatan.',
          '2. Lipat dari kelingking sebanyak (angka − 15); tiap jari terlipat bernilai 20.',
          '3. Kalikan jari berdiri sebagai satuan lalu tambahkan ke 200 + puluhan terlipat.',
        ],
      };
    case 'division':
      return {
        title: 'Tutorial Jarimatika Pembagian (Kebalikan Perkalian 6–10) dari Awal',
        steps: [
          '1. Buka penuh 5 jari di kedua tangan (masing-masing bernilai dasar 5).',
          '2. Bentuk pembagi di Tangan Kanan dengan melipat (pembagi − 5) jari dari kelingking.',
          '3. Lipat jari Tangan Kiri sehingga (terlipat×10) + (berdiri kiri × berdiri kanan) = bilangan yang dibagi → hasil bagi = 5 + terlipat kiri.',
        ],
      };
    case 'kpk_fpb':
      return {
        title: 'Tutorial KPK & FPB dengan Bantuan Jari dari Awal',
        steps: [
          '1. Tampilkan bilangan pertama dan kedua pada tangan kiri dan kanan untuk mengenali kelipatan serta pembaginya.',
          '2. Untuk KPK, daftar kelipatan kedua bilangan hingga bertemu angka persekutuan paling kecil yang sama.',
          '3. Untuk FPB, cari faktor pembagi terbesar yang sama-sama habis membagi kedua bilangan, lalu tampilkan hasilnya.',
        ],
      };
    case 'fraction_percent':
      return {
        title: 'Tutorial Persentase 10 Jari (10%–90%) dari Awal',
        steps: [
          '1. Ingat aturan 10 Jari = 100%, sehingga setiap 1 jari mewakili 10% (atau 1/10 bagian).',
          '2. Buka jari kiri sesuai persen (misal 30% = 3 jari) dan jari kanan sesuai puluhan bilangan (misal 40 = 4 jari).',
          '3. Kalikan kedua jumlah jari itu lalu tampilkan hasilnya sebagai puluhan kiri + satuan kanan.',
        ],
      };
    case 'angle_classify':
      return {
        title: 'Tutorial Mengenal 4 Jenis Sudut Pakai Jari dari Awal',
        steps: [
          '1. Bentuk patokan utama Siku-siku 90°: buka ibu jari + telunjuk membentuk huruf L tegak lurus.',
          '2. Bukaan lebih sempit dari huruf L (< 90°) = Sudut Lancip; lebih lebar dari huruf L (90°–180°) = Sudut Tumpul.',
          '3. Kedua tangan terbuka sejajar lurus (180°) = Sudut Lurus.',
        ],
      };
    case 'integers':
      return {
        title: 'Tutorial Operasi Bilangan Bulat Positif & Negatif (±) dari Awal',
        steps: [
          '1. Mulai dari kedua tangan terkepal (0). Tangan Kanan = nilai Positif (+), Tangan Kiri = nilai Negatif (−).',
          '2. Tunjukkan bilangan awal sesuai tandanya (negatif di kiri, positif di kanan).',
          '3. Pasangkan nilai berlawanan agar saling meniadakan; sisi yang tersisa menunjukkan hasil positif/negatif.',
        ],
      };
    case 'power_root':
      return {
        title: 'Tutorial Kuadrat (n²) & Akar Kuadrat (√) Kembar Jari dari Awal',
        steps: [
          '1. Kuadrat a² berarti jari kembar a × a — untuk 6²–10² pakai trik lipat (a − 5), untuk 11²–15² pakai basis 100.',
          '2. Untuk akar kuadrat √m, cari pasangan jari kembar yang hasil kalinya tepat sama dengan m.',
          '3. Tampilkan hasil kuadrat/akar pada formasi puluhan kiri + satuan kanan.',
        ],
      };
    case 'linear_algebra':
      return {
        title: 'Tutorial Aljabar Linear (ax + b = c) Pakai Jari dari Awal',
        steps: [
          '1. Tunjukkan koefisien a di Tangan Kiri dan konstanta b di Tangan Kanan.',
          '2. Pindahkan konstanta b ke sisi kanan: hitung c − b lalu tampilkan selisihnya dengan jari.',
          '3. Bagi selisih tersebut dengan koefisien a untuk memperoleh nilai x pada Tangan Kanan.',
        ],
      };
    case 'angle_geometry':
      return {
        title: 'Tutorial Sudut Berpenyiku (90°) & Berpelurus (180°) dari Awal',
        steps: [
          '1. Kenali patokan: Penyiku = huruf L total 90°, Pelurus = garis lurus total 180° (dua tangan terbuka).',
          '2. Kurangi angka patokan (90° atau 180°) dengan besar sudut yang diketahui pada soal.',
          '3. Tampilkan hasil pasangan sudutnya menggunakan formasi puluhan kiri + satuan kanan.',
        ],
      };
    case 'addition':
    case 'subtraction':
      return {
        title:
          opId === 'addition'
            ? 'Tutorial Jarimatika Penjumlahan Step-by-Step dari 0'
            : 'Tutorial Jarimatika Pengurangan Step-by-Step dari 0',
        steps: [
          '1. Mulai dari posisi kepal (0). Tangan Kanan = Satuan (jari kecil 1, ibu jari = 5), Tangan Kiri = Puluhan (jari kecil 10, ibu jari = 50).',
          '2. Bentuk bilangan pertama dulu: buka puluhan di Tangan Kiri, lalu lengkapi satuannya di Tangan Kanan.',
          opId === 'addition'
            ? '3. Tambah puluhan bilangan kedua 10 demi 10 di Tangan Kiri (saat 40→50, tutup 4 jari kecil lalu angkat ibu jari kiri = 50).'
            : '3. Kurangi puluhan bilangan kedua 10 demi 10 di Tangan Kiri (saat 50→40, tutup ibu jari kiri lalu buka kembali 4 jari kecil).',
          opId === 'addition'
            ? '4. Tambah satuan 1 demi 1 di Tangan Kanan (saat 4→5 pakai ibu jari; jika mencapai 10, tutup kanan & simpan +10 ke Tangan Kiri).'
            : '4. Kurangi satuan 1 demi 1 di Tangan Kanan (saat 5→4 buka 4 jari kecil; jika 0, pinjam 10 dari Kiri lalu buka 5 jari kanan = 9).',
        ],
      };
    case 'counting':
      return {
        title: 'Tutorial Berhitung Dasar 1–100 dari Awal',
        steps: [
          '1. Satuan 1–9 di tangan kanan: buka telunjuk sampai kelingking (1–4), tukar ke ibu jari kanan saja untuk 5, lalu gabung jari kecil untuk 6–9.',
          '2. Puluhan 10–90 di tangan kiri: polanya sama dikali 10 — telunjuk kiri bernilai 10 sampai kelingking 40, lalu ibu jari kiri saja bernilai 50 hingga 90.',
          '3. Angka 11–99: gabungkan puluhan di tangan kiri dengan satuan di tangan kanan secara bersamaan.',
          '4. Angka 100: setelah kedua tangan penuh di angka 99, tutup kedua tangan sebagai tanda berpindah ke satu ratusan = 100.',
        ],
      };
    default:
      return {
        title: `Tutorial Metode ${opDef?.label ?? 'Jarimatika'} dari Awal`,
        steps: [
          '1. Ikuti posisi awal tangan pada Langkah 1 di layar 3D.',
          '2. Amati perubahan jari Tangan Kiri dan Tangan Kanan pada setiap langkah animasi.',
          '3. Klik "Putar Animasi dari Awal" kapan saja untuk memutar ulang gerakan jari step-by-step.',
        ],
      };
  }
}

function getWhyFingerRule(opId: Operation, opDef?: OperationDef): string[] {
  if (opDef?.templateKind) {
    switch (opDef.templateKind) {
      case 'limit_poly':
        return [
          '• Mengapa langsung mengganti huruf x dengan angka tujuan a? Karena untuk garis dan kurva polinomial mulus tanpa pecahan nol, nilai limit tepat sama dengan nilai fungsinya saat x mendekati a.',
          '• Mengapa hasilnya ditaruh di kiri (puluhan) & kanan (satuan)? Agar sesuai cara kita menulis dan membaca angka dari kiri ke kanan.',
        ];
      case 'factorial_perm':
        return [
          '• Mengapa perkalian harus mundur dari n sampai 1? Karena faktorial menghitung banyaknya cara menyusun n benda berurutan: pilihan pertama ada n cara, pilihan kedua tersisa (n−1) cara, hingga terakhir tersisa 1 cara.',
        ];
      case 'arith_seq':
        return [
          '• Mengapa tangan kiri jadi suku awal (a) dan tangan kanan jadi beda (b)? Supaya kita melihat mana angka awal yang tidak berubah, dan mana jarak lompatan yang diulang (n−1) kali.',
          '• Mengapa suku ke-4 hanya melompat 3 kali (bukan 4 kali)? Karena posisi awal (suku ke-1) sudah ditempati angka a, sehingga untuk melangkah ke posisi ke-4 cukup 3 lompatan.',
        ];
      case 'radian_deg':
        return [
          '• Mengapa π radian selalu diganti 180°? Karena satu lingkaran penuh memiliki sudut 360° yang setara dengan keliling 2π, maka setengah lingkaran = π radian = 180°.',
        ];
      case 'percent_discount':
        return [
          '• Mengapa 1 jari bernilai 10% diskon? Karena manusia punya total 10 jari dan harga penuh selalu 100%, sehingga 100% dibagi 10 jari membuat setiap jari tepat 10%.',
        ];
      case 'mixed_expression':
        return [
          '• Mengapa KABATAKU mendahulukan × dan ÷ daripada + dan −? Karena perkalian menyatakan pengelompokan berulang yang harus dihitung nilainya lebih dulu sebelum digabungkan dengan bilangan lain.',
        ];
      case 'jarimatika_advanced':
        return [
          '• Mengapa rumus basis (20+x)(20+y) atau Nikhilam (100−d₁)(100−d₂) sangat cepat? Karena kita cukup mengalikan selisih kecil pada jari, bukan angka puluhan besarnya.',
        ];
      case 'binary_finger':
        return [
          '• Mengapa 10 jari biner bisa mencapai 1.023 sedangkan desimal hanya 99? Karena bobot tiap jari naik dua kali lipat (2⁰ sampai 2⁹) sehingga kombinasinya mencapai 2¹⁰ − 1 = 1.023.',
        ];
      case 'divisibility_mental':
        return [
          '• Mengapa ×25 diubah menjadi (÷4)×100 dan ×125 menjadi (÷8)×1000? Karena 25 = 100/4 dan 125 = 1000/8 sehingga pembagian kecil di jari jauh lebih cepat daripada perkalian bersusun.',
        ];
    }
  }

  switch (opId) {
    case 'counting':
    case 'addition':
    case 'subtraction':
      return [
        '• Mengapa 1 tangan yang hanya punya 5 jari bisa menghitung sampai 9? Karena kita punya 4 jari kecil yang tipis (nilai 1 masing-masing) dan 1 ibu jari yang gemuk/terpisah sehingga dijadikan "bos" bernilai 5.',
        '• Mengapa angka 1 harus mulai dari telunjuk (bukan jempol atau kelingking)? Karena telunjuk paling lentur menunjuk 1 benda tanpa menarik otot jari lain, sedangkan ibu jari disimpan terakhir untuk angka 5.',
        '• Mengapa saat angka 5 empat jari kecil ditutup lalu hanya ibu jari yang dibuka? Karena kalau ke-5 jari dibuka semua, jari kita habis dan tidak bisa menghitung 6, 7, 8, 9! Dengan menyimpannya ke ibu jari (= 5), empat jari kecil menjadi kosong dan bisa dipakai menghitung 6 (5+1) sampai 9 (5+4).',
        '• Mengapa tangan kiri untuk puluhan dan tangan kanan untuk satuan? Karena kita membaca dan menulis angka dari kiri ke kanan (contoh menulis 38: angka 3 puluhan di kiri, angka 8 satuan di kanan) — sama persis dengan letak tangan kita!',
      ];
    case 'multiplication':
      return [
        '• Mengapa dimulai dari 5 jari terbuka (bukan tangan mengepal 0)? Karena perkalian ini menghitung angka 6 sampai 10, jadi setiap tangan dianggap sudah punya modal awal 5.',
        '• Mengapa harus melipat mulai dari jari KELINGKING (bukan dari jempol)? Karena jari kelingking dan manis paling nyaman ditekuk ke dalam sementara jempol & telunjuk tetap mudah berdiri tegak tanpa membuat tangan kaku.',
        '• Mengapa jari terlipat jadi puluhan (×10) dan jari berdiri dikalikan jadi satuan? Setiap jari terlipat mencatat jarak kelebihan di atas 5 (×10), sedangkan sisa jari berdiri mencatat jarak kurangnya menuju 10 untuk dikalikan menjadi satuan.',
      ];
    case 'multiplication_11_15':
    case 'multiplication_16_20':
      return [
        '• Mengapa angka 100 atau 200 disimpan di ingatan, lalu mulai melipat dari kelingking lagi? Karena pola tekukan jarinya dibuat sama persis seperti perkalian 6–10 agar otak tidak perlu menghafal gerakan baru.',
      ];
    case 'division':
      return [
        '• Mengapa pembagian memakai pose yang sama dengan perkalian 6–10? Karena pembagian hanyalah membalik perkalian: jika satu tangan sudah memegang pembagi, tangan lainnya otomatis menunjukkan angka pasangannya.',
      ];
    case 'kpk_fpb':
      return [
        '• Mengapa untuk KPK kita mencari angka kembar pertama dari kelipatan, sedangkan FPB mencari angka kembar terbesar dari pembagi? KPK berarti kelipatan bersama paling awal bertemu (seperti dua jadwal bus bertemu lagi), sedangkan FPB berarti potongan terbesar yang pas membagi kedua kelompok secara adil.',
      ];
    case 'fraction_percent':
      return [
        '• Mengapa 10 jari disamakan dengan 100%, sehingga 1 jari = 10%? Karena kedua tangan kita berisi 10 jari dan 100% dibagi 10 jari tepat bernilai 10% per jari — mudah dibayangkan seperti 10 keping bagian utuh.',
      ];
    case 'angle_classify':
    case 'angle_geometry':
      return [
        '• Mengapa patokan sudut selalu pakai ibu jari dan telunjuk membentuk huruf L? Karena sudut di pojok buku, pintu, dan huruf L adalah siku-siku tepat 90° yang paling gampang dilihat mata sebagai pembanding kecil (lancip) atau lebar (tumpul).',
      ];
    case 'integers':
      return [
        '• Mengapa tangan kanan jadi Positif (+) dan tangan kiri jadi Negatif (−)? Untuk memisahkan dua arah yang berlawanan di otak: seperti langkah maju vs mundur atau uang tabungan vs utang yang saling meniadakan satu pasang demi satu pasang.',
      ];
    case 'power_root':
      return [
        '• Mengapa kuadrat memakai pose jari kembar di tangan kiri dan kanan? Karena pangkat dua (a²) artinya mengalikan suatu bilangan dengan dirinya sendiri, sehingga kiri dan kanan harus sama.',
      ];
    case 'linear_algebra':
      return [
        '• Mengapa konstanta b harus dipindah dulu sebelum dibagi koefisien a? Bayangkan timbangan seimbang: singkirkan dulu beban tambahan (+b) di sisi kanan agar tinggal berat murni a kotak x, baru dibagi rata sebanyak a kotak.',
      ];
    case 'trig_finger':
      return [
        '• Mengapa kelingking = 0°, manis = 30°, tengah = 45°, telunjuk = 60°, dan jempol = 90°? Karena telapak tangan kiri membentuk kipas seperempat lingkaran: kelingking datar seperti lantai (0°), jari tengah tepat di tengah (45°), hingga jempol berdiri tegak huruf L (90°).',
        '• Mengapa jari sudut ditekuk untuk membagi bagian bawah (Sinus) dan atas (Kosinus)? Agar mata langsung melihat jumlah jari sisanya tanpa menghafal tabel.',
      ];
    case 'exponent_log':
      return [
        '• Mengapa setiap 1 jari dibuka nilainya dikali 2 (bukan ditambah 2)? Karena pangkat basis 2 adalah penggandaan beruntun (2 → 4 → 8 → 16 → 32), dan setiap jari menjadi penghitung sudah berapa kali angka 2 itu digandakan.',
      ];
    case 'calculus_derivative':
    case 'calculus_integral':
      return [
        '• Mengapa tangan kiri memegang pangkat dan tangan kanan memegang koefisien? Karena dalam turunan dan integral polinomial, hanya dua angka ini yang berubah beriringan — memisahkannya di dua tangan membuat alur turun pangkat atau naik pangkat terlihat langsung.',
      ];
    default:
      return [
        '• Mengapa menggunakan dua tangan dengan peran berbeda? Memisahkan puluhan/basis di tangan kiri dan satuan/koefisien di tangan kanan membantu otak melihat pola angka secara visual tanpa membebani hafalan.',
      ];
  }
}

export function Learn() {
  const levelId = useAppStore((s) => s.levelId);
  const opId = useAppStore((s) => s.opId);
  const autoGuide = useAppStore((s) => s.autoGuide);
  const voiceMode = useAppStore((s) => s.voiceMode);
  const voicePace = useAppStore((s) => s.voicePace);
  const cloudConfig = useAppStore((s) => s.cloudConfig);
  const dynamicModules = useAppStore((s) => s.dynamicModules);
  const knowledgeBase = useAppStore((s) => s.knowledgeBase);
  const syncDynamicModules = useAppStore((s) => s.syncDynamicModules);
  const setLevel = useAppStore((s) => s.setLevel);
  const setOp = useAppStore((s) => s.setOp);
  const setAutoGuide = useAppStore((s) => s.setAutoGuide);
  const setVoicePace = useAppStore((s) => s.setVoicePace);

  const { user } = useSession();
  const isPublicMode = !user;
  const [profile, setProfile] = useState<Profile | null>(null);
  const [activeLicense, setActiveLicense] = useState<ScopedLicenseInfo | null>(null);
  const [progressHistory, setProgressHistory] = useState<ProgressRow[]>([]);
  const [userName, setUserName] = useState<string | null>(null);
  const [tab, setTab] = useState<'companion' | 'steps'>('companion');
  const [updaterOpen, setUpdaterOpen] = useState(false);
  const [voiceState, setVoiceState] = useState<VoicePlaybackState>(() => voiceDirector.getState());

  const levelScope = useMemo(
    () => resolveApkLevelScope(profile, activeLicense),
    [profile, activeLicense],
  );
  const scopedLevels = useMemo(() => {
    if (isPublicMode || !levelScope.allowedLevels.length) return [];
    return LEVELS.filter((l) =>
      levelScope.allowedLevels.includes(l.id as (typeof levelScope.allowedLevels)[number]),
    );
  }, [isPublicMode, levelScope.allowedLevels]);

  const effectiveLevelId = useMemo(() => {
    if (isPublicMode) return 'sd';
    if (
      levelScope.allowedLevels.length > 0 &&
      !levelScope.allowedLevels.includes(levelId as (typeof levelScope.allowedLevels)[number])
    ) {
      return levelScope.primaryLevel;
    }
    return levelId;
  }, [isPublicMode, levelScope, levelId]);

  const level = getLevel(effectiveLevelId) ?? LEVELS[1];

  const extraOps: OperationDef[] = useMemo(
    () =>
      isPublicMode
        ? PUBLIC_BASIC_OPERATIONS
        : dynamicModules
            .filter((m) => m.levelIds.includes(level.id))
            .map(moduleToOperationDef),
    [isPublicMode, dynamicModules, level.id],
  );

  const allOperations: OperationDef[] = useMemo(
    () => (isPublicMode ? PUBLIC_BASIC_OPERATIONS : [...level.operations, ...extraOps]),
    [isPublicMode, level.operations, extraOps],
  );

  const validOp: Operation = allOperations.some((o) => o.id === opId)
    ? opId
    : isPublicMode
      ? 'counting'
      : allOperations[0].id;
  const opDef = isPublicMode
    ? PUBLIC_BASIC_OPERATIONS.find((o) => o.id === validOp) ?? getOperation(level.id, validOp, extraOps)
    : getOperation(level.id, validOp, extraOps);

  const [problem, setProblem] = useState(() =>
    initialLearnProblem(level.id, validOp, extraOps),
  );
  const [customAsked, setCustomAsked] = useState<ResolvedMathQuestion | null>(null);
  const [schoolCurriculum, setSchoolCurriculum] = useState<StudentSchoolCurriculumResponse | null>(
    null,
  );
  const [showCurriculumPath, setShowCurriculumPath] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [introPhase, setIntroPhase] = useState<'greeting' | 'ready' | 'lesson'>('greeting');
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [playbackNonce, setPlaybackNonce] = useState(0);
  const [showGuide, setShowGuide] = useState(true);
  const [customCountStr, setCustomCountStr] = useState('25');
  const [sandboxMode, setSandboxMode] = useState(false);
  const [sandboxLeft, setSandboxLeft] = useState<FingerArray>(
    () => defaultSandboxPose(validOp).left,
  );
  const [sandboxRight, setSandboxRight] = useState<FingerArray>(
    () => defaultSandboxPose(validOp).right,
  );
  const suppressCleanupStopRef = useRef(false);
  const hasPlayedEntryGreetingRef = useRef(false);

  useEffect(() => voiceDirector.subscribe(setVoiceState), []);

  useEffect(() => {
    syncDynamicModules();
  }, [syncDynamicModules]);

  useEffect(() => {
    if (!user) {
      setProfile(null);
      setActiveLicense(null);
      setProgressHistory(loadGuestProgress());
      setSchoolCurriculum(null);
      setUserName(null);
      setProfileLoaded(true);
      return;
    }
    let active = true;
    const metaName =
      typeof user.user_metadata?.display_name === 'string'
        ? user.user_metadata.display_name
        : null;
    if (metaName) setUserName(metaName);
    fetchProgress(user.id).then((rows) => active && setProgressHistory(rows));
    fetchStudentSchoolCurriculum().then((res) => active && setSchoolCurriculum(res));
    fetchProfile(user.id).then(async (p) => {
      if (!active) return;
      setProfile(p);
      setUserName(p?.display_name ?? metaName ?? user.email?.split('@')[0] ?? null);
      if (p) {
        const lic = await fetchActiveUserLicense(p, user.email);
        if (!active) return;
        setActiveLicense(lic);
        const scope = resolveApkLevelScope(p, lic);
        if (!scope.allowedLevels.includes(useAppStore.getState().levelId as (typeof scope.allowedLevels)[number])) {
          setLevel(scope.primaryLevel);
        }
      }
      setProfileLoaded(true);
    });
    return () => {
      active = false;
    };
  }, [user, setLevel]);

  useEffect(() => {
    if (validOp !== opId) {
      voiceDirector.stop();
      const pose = defaultSandboxPose(validOp);
      setSandboxMode(false);
      setSandboxLeft(pose.left);
      setSandboxRight(pose.right);
      setStepIndex(0);
      setIsPlaying(true);
      setOp(validOp);
      setProblem(initialLearnProblem(level.id, validOp, extraOps));
    }
  }, [validOp, opId, level.id, extraOps, setOp]);

  const solution = useMemo(
    () =>
      customAsked
        ? customAsked.solution
        : solve(validOp, problem.a, problem.b, problem.variant, opDef?.templateKind),
    [customAsked, validOp, problem, opDef?.templateKind],
  );

  useEffect(() => () => voiceDirector.stop(), []);

  const safeIdx = Math.min(stepIndex, solution.steps.length - 1);
  const step: PoseStep = solution.steps[safeIdx];
  const isLast = safeIdx >= solution.steps.length - 1;

  const agentContext: AgentContext = useMemo(
    () => ({
      levelId: level.id,
      levelName: level.name,
      opId: validOp,
      problem: { ...problem, templateKind: opDef?.templateKind },
      solution,
      stepIndex: safeIdx,
      step,
      sessionScore: { correct: 0, total: 0 },
      streakWrong: 0,
      streakCorrect: 0,
      progressHistory,
      userName,
      knowledgeEntries: knowledgeBase,
    }),
    [level.id, level.name, validOp, problem, opDef?.templateKind, solution, safeIdx, step, progressHistory, userName, knowledgeBase],
  );

  // On initial entry to /learn, Kak Nara greets the user by name first instead of abruptly starting lesson audio
  useEffect(() => {
    if (!profileLoaded || hasPlayedEntryGreetingRef.current || isPlaying) return;
    hasPlayedEntryGreetingRef.current = true;
    let cancelled = false;
    const startStopSeq = voiceDirector.getStopSeq();

    const greetFirst = async () => {
      if (autoGuide) {
        const narration = createPersonalizedIntroNarration(agentContext, voicePace, 'learn');
        await voiceDirector.playNarration(narration, {
          voiceMode,
          pace: voicePace,
          cloudConfig,
          preferStudioClip: !userName && voiceMode === 'studio-only',
        });
      }
      if (!cancelled && voiceDirector.getStopSeq() === startStopSeq) {
        setIntroPhase((prev) => (prev === 'greeting' ? 'ready' : prev));
      }
    };

    void greetFirst();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileLoaded]);

  // Lockstep synchronized auto-play: 3D hand curls settle FIRST (~260ms), THEN Kak Raka speaks that pose
  useEffect(() => {
    if (!isPlaying || sandboxMode) return;
    let cancelled = false;
    const startStopSeq = voiceDirector.getStopSeq();

    const runStep = async () => {
      if (autoGuide) {
        // Allow Hand3D mesh curl lerp (dt * 9.0) to arrive at the new pose before voice starts
        await new Promise<void>((r) => window.setTimeout(r, 260));
        if (cancelled || voiceDirector.getStopSeq() !== startStopSeq) return;
        const narration = orchestrateStepTutorial(agentContext, voicePace);
        await voiceDirector.playNarration(narration, {
          voiceMode,
          pace: voicePace,
          cloudConfig,
          preferStudioClip: false,
        });
        if (cancelled || voiceDirector.getStopSeq() !== startStopSeq) return;
        const afterVoiceMs = voicePace === 'slow' ? 550 : voicePace === 'normal' ? 250 : 380;
        await new Promise<void>((r) => window.setTimeout(r, afterVoiceMs));
      } else {
        const paceBase = voicePace === 'slow' ? 2800 : voicePace === 'normal' ? 1350 : 2050;
        const delayMs = safeIdx === 0 ? paceBase + 300 : validOp === 'counting' ? paceBase - 250 : paceBase;
        await new Promise<void>((r) => window.setTimeout(r, delayMs));
      }

      if (cancelled || voiceDirector.getStopSeq() !== startStopSeq) return;
      if (safeIdx < solution.steps.length - 1) {
        setStepIndex((i) => Math.min(solution.steps.length - 1, i + 1));
      } else {
        setIsPlaying(false);
      }
    };

    void runStep();
    return () => {
      cancelled = true;
      if (suppressCleanupStopRef.current) {
        suppressCleanupStopRef.current = false;
      } else {
        voiceDirector.stop();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, sandboxMode, safeIdx, autoGuide, solution.steps.length, validOp, problem, customAsked, playbackNonce, voiceMode, voicePace, cloudConfig]);

  function startFreshProblem(nextProblem: { a: number; b: number; variant?: string }, targetOp = validOp) {
    voiceDirector.stop();
    const pose = defaultSandboxPose(targetOp);
    setCustomAsked(null);
    setSandboxMode(false);
    setSandboxLeft(pose.left);
    setSandboxRight(pose.right);
    setStepIndex(0);
    setIntroPhase('lesson');
    setIsPlaying(true);
    setPlaybackNonce((n) => n + 1);
    setProblem(nextProblem);
  }

  function handleApplyAskedQuestion(resolved: ResolvedMathQuestion, mode: 'load' | 'play') {
    if (mode === 'load') {
      suppressCleanupStopRef.current = isPlaying;
    } else {
      suppressCleanupStopRef.current = false;
      voiceDirector.stop();
    }
    const pose = defaultSandboxPose(resolved.opId);
    setSandboxMode(false);
    setSandboxLeft(pose.left);
    setSandboxRight(pose.right);
    setCustomAsked(resolved.isCustomSolution ? resolved : null);
    setLevel(resolved.levelId);
    setOp(resolved.opId);
    setProblem(resolved.problem);
    setStepIndex(0);
    setIntroPhase('lesson');
    setIsPlaying(mode === 'play');
    if (mode === 'play') {
      setPlaybackNonce((n) => n + 1);
    }
  }

  function newProblem() {
    if (validOp === 'counting') {
      const nextNum =
        problem.variant === 'full100' || problem.variant === 'tens' || problem.variant?.startsWith('decade:')
          ? 24
          : Math.floor(Math.random() * 100) + 1;
      startFreshProblem({ a: nextNum, b: 0 });
      return;
    }
    startFreshProblem(generateProblem(level.id, validOp, extraOps));
  }
  function changeOp(op: Operation) {
    setOp(op);
    startFreshProblem(initialLearnProblem(level.id, op, extraOps), op);
  }
  function changeLevel(id: string) {
    const lvl = getLevel(id);
    if (!lvl) return;
    setLevel(id);
    const lvlExtras = dynamicModules
      .filter((m) => m.levelIds.includes(id))
      .map(moduleToOperationDef);
    const merged = [...lvl.operations, ...lvlExtras];
    const nextOp = merged.some((o) => o.id === validOp) ? validOp : merged[0].id;
    setOp(nextOp);
    startFreshProblem(initialLearnProblem(id, nextOp, lvlExtras), nextOp);
  }

  function speakCurrentStep() {
    if (isPlaying) suppressCleanupStopRef.current = true;
    setIsPlaying(false);
    const narration = orchestrateStepTutorial(agentContext, voicePace);
    voiceDirector.playNarration(narration, { voiceMode, pace: voicePace, cloudConfig });
  }

  function speakWhyRules() {
    if (isPlaying) suppressCleanupStopRef.current = true;
    setIsPlaying(false);
    const cleanText = whyReasons.map((line) => line.replace(/^•\s*/, '')).join(' ');
    voiceDirector.speakPlain(cleanText, 'raka', { voiceMode, pace: voicePace, cloudConfig });
  }

  function jumpToStep(idx: number) {
    const bounded = Math.max(0, Math.min(solution.steps.length - 1, idx));
    if (isPlaying && autoGuide) suppressCleanupStopRef.current = true;
    setSandboxMode(false);
    setIntroPhase('lesson');
    setIsPlaying(false);
    setStepIndex(bounded);
    if (autoGuide) {
      const targetStep = solution.steps[bounded];
      const ctx: AgentContext = { ...agentContext, stepIndex: bounded, step: targetStep };
      const narration = orchestrateStepTutorial(ctx, voicePace);
      voiceDirector.playNarration(narration, { voiceMode, pace: voicePace, cloudConfig });
    } else {
      voiceDirector.stop();
    }
  }

  function replayFromStart() {
    voiceDirector.stop();
    setSandboxMode(false);
    if (
      validOp === 'counting' &&
      !problem.variant &&
      problem.a !== 10
    ) {
      setProblem({ a: 10, b: 0 });
    }
    setIntroPhase('lesson');
    setStepIndex(0);
    setIsPlaying(true);
    setPlaybackNonce((n) => n + 1);
  }

  function togglePlay() {
    if (sandboxMode) {
      setSandboxMode(false);
      setStepIndex(0);
      setIntroPhase('lesson');
      setIsPlaying(true);
      setPlaybackNonce((n) => n + 1);
      return;
    }
    if (isPlaying) {
      voiceDirector.stop();
      setIsPlaying(false);
      return;
    }
    if (isLast) {
      setStepIndex(0);
    }
    setIntroPhase('lesson');
    setIsPlaying(true);
    setPlaybackNonce((n) => n + 1);
  }

  function toggleAutoVoice() {
    const next = !autoGuide;
    setAutoGuide(next);
    if (!next) {
      voiceDirector.stop();
    } else if (!isPlaying && !sandboxMode) {
      speakCurrentStep();
    }
  }

  function toggleSandboxMode() {
    if (sandboxMode) {
      setSandboxMode(false);
      return;
    }
    voiceDirector.stop();
    setIsPlaying(false);
    setSandboxLeft([...step.left]);
    setSandboxRight([...step.right]);
    setSandboxMode(true);
  }

  function toggleSandboxLeft(idx: number) {
    setSandboxLeft((prev) => {
      const next: FingerArray = [...prev];
      next[idx] = !next[idx];
      return next;
    });
  }

  function toggleSandboxRight(idx: number) {
    setSandboxRight((prev) => {
      const next: FingerArray = [...prev];
      next[idx] = !next[idx];
      return next;
    });
  }

  const stepLabels = getHandLabels(validOp, problem.a, problem.b, step, safeIdx);
  const { leftLabel, rightLabel } = sandboxMode
    ? {
        leftLabel: formatFingerPadLabel(validOp, sandboxLeft, 'left'),
        rightLabel: formatFingerPadLabel(validOp, sandboxRight, 'right'),
      }
    : stepLabels;

  const { leftTitle, rightTitle } = sandboxMode
    ? { leftTitle: 'Tangan Kiri (Klik Jari)', rightTitle: 'Tangan Kanan (Klik Jari)' }
    : getHandTitles(validOp, safeIdx, solution.result, opDef);

  const methodTutorial = useMemo(() => getMethodTutorial(validOp, opDef), [validOp, opDef]);
  const whyReasons = useMemo(() => getWhyFingerRule(validOp, opDef), [validOp, opDef]);

  const structuredUnits = useMemo(
    () =>
      isPublicMode
        ? []
        : buildStructuredCurriculum({
            educationLevels: [level.id],
            overrides: schoolCurriculum?.curriculum_units,
            progressRows: progressHistory,
            defaultKkm: schoolCurriculum?.settings?.kkm_threshold ?? 75,
          }).filter((u) => u.isEnabled),
    [isPublicMode, level.id, schoolCurriculum, progressHistory],
  );

  function launchStructuredUnit(unit: ResolvedCurriculumUnit) {
    voiceDirector.stop();
    setIntroPhase('lesson');
    setCustomAsked(null);
    setSandboxMode(false);
    setOp(unit.operationId);
    setProblem({
      a: unit.initialA,
      b: unit.initialB,
      variant: unit.problemVariant,
    });
    setStepIndex(0);
    setIsPlaying(true);
    setPlaybackNonce((n) => n + 1);
  }
  const problemText = customAsked
    ? `${customAsked.label} = ?`
    : validOp === 'counting'
      ? problem.variant === 'tens'
        ? 'Puluhan 10–100'
        : problem.variant === 'full100'
          ? 'Berhitung Lengkap 1–100'
          : problem.variant?.startsWith('decade:')
            ? (() => {
                const start = parseInt(problem.variant.slice('decade:'.length), 10) || 11;
                return `Berhitung ${start}–${Math.min(100, start + 9)}`;
              })()
            : problem.a === 10
              ? 'Tutorial Berhitung 1–10'
              : problem.a < 10
                ? `Menghitung 1–${problem.a}`
                : `Bentuk Angka ${problem.a}`
      : formatProblem(
          validOp,
          problem.a,
          problem.b,
          validOp !== 'angle_classify' && validOp !== 'linear_algebra',
          problem.variant,
          opDef?.templateKind,
        );

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      {/* Public Mode Header vs Full Account Level Selectors */}
      {isPublicMode ? (
        <div className="onetel-card mb-5 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-[#009988]/20 px-3 py-1 text-[11px] font-semibold text-[#5eead4]">
                🌐 Pengenalan Dasar Umum · Gratis Tanpa Akun
              </span>
              <h1 className="mt-2.5 text-2xl font-extrabold text-white sm:text-3xl">
                Pengenalan Dasar Jarimatika 3D
              </h1>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-neutral-300 sm:text-sm">
                Pelajari 4 fondasi utama metode hitung jari Jarimatika dengan gerakan tangan 3D.
                Kurikulum lengkap lintas jenjang pendidikan, AI Tutor interaktif, dan laporan
                progres tersedia di dalam akun pengguna &amp; sekolah berlangganan.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to="/auth?mode=signup" className="onetel-btn-magenta px-5 py-2.5">
                Daftar Akun Lengkap
              </Link>
              <Link
                to="/practice"
                className="rounded-full bg-white/[0.08] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#009988]"
              >
                Coba Latihan Dasar →
              </Link>
            </div>
          </div>
        </div>
      ) : (
        <div className="mb-4 space-y-2.5">
          {levelScope.subscriptionExpired && (
            <div className="rounded-xl border border-amber-400/40 bg-amber-500/15 px-3.5 py-2 text-xs text-amber-100">
              ⚠️ <b>Langganan Sekolah Berakhir/Nonaktif:</b> {levelScope.subscriptionReason}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            {scopedLevels.length > 1 ? (
              <div className="flex flex-wrap gap-2">
                {scopedLevels.map((l) => (
                  <button
                    key={l.id}
                    onClick={() => changeLevel(l.id)}
                    className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                      l.id === level.id
                        ? `${ACCENT[l.accent]} text-white`
                        : 'bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {l.emoji} {l.name}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-bold text-white ${ACCENT[level.accent]}`}
                >
                  {level.emoji} Fokus Jenjang: {level.name} ({level.fase})
                </span>
                {levelScope.mode === 'personal' && (
                  <Link
                    to="/profile"
                    className="rounded-lg bg-white/5 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-white/10 hover:text-white"
                  >
                    ⚙️ Ubah di Profil
                  </Link>
                )}
              </div>
            )}

            {(profile?.role === 'teacher' ||
              profile?.role === 'school_admin' ||
              profile?.role === 'enterprise_admin' ||
              profile?.role === 'admin') && (
              <button
                onClick={() => setUpdaterOpen(true)}
                className="rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-3.5 py-1.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25"
              >
                🔄 Update Kurikulum AI
              </button>
            )}
          </div>
        </div>
      )}

      {/* Structured Curriculum Flow per Jenjang (Logged-in Users Only) */}
      {!isPublicMode && structuredUnits.length > 0 && (
        <div className="mb-4 rounded-2xl border border-cyan-400/25 bg-cyan-500/[0.06] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs">
              <span className="font-bold text-cyan-200">
                🗺️ Alur Belajar Kurikulum Terstruktur · {level.name} ({level.fase})
              </span>
              {schoolCurriculum?.linked && schoolCurriculum.settings?.school_name && (
                <span className="ml-2 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-bold text-emerald-200">
                  🏫 {schoolCurriculum.settings.school_name} · KKM{' '}
                  {schoolCurriculum.settings.kkm_threshold}%
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowCurriculumPath((v) => !v)}
              className="rounded-lg border border-cyan-400/35 bg-cyan-500/15 px-3 py-1 text-[11px] font-bold text-cyan-100 hover:bg-cyan-500/25"
            >
              {showCurriculumPath
                ? '▲ Sembunyikan Jalur Kurikulum'
                : `▼ Lihat ${structuredUnits.length} Unit Bertahap`}
            </button>
          </div>

          {showCurriculumPath && (
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {structuredUnits.map((u, idx) => {
                const isCurrentOp = validOp === u.operationId;
                return (
                  <div
                    key={u.unitCode}
                    className={`rounded-xl border p-3 text-xs transition ${
                      u.completed
                        ? 'border-emerald-400/40 bg-emerald-500/10'
                        : isCurrentOp
                          ? 'border-cyan-400/50 bg-slate-900/90'
                          : 'border-white/10 bg-slate-900/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px]">
                      <span className="font-bold text-cyan-300">
                        Unit {idx + 1} · {u.gradeLabel}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 font-bold ${
                          u.completed
                            ? 'bg-emerald-500/25 text-emerald-200'
                            : u.unlockedByPrereq
                              ? 'bg-cyan-500/20 text-cyan-200'
                              : 'bg-slate-700 text-slate-300'
                        }`}
                      >
                        {u.completed
                          ? `✓ Tuntas (${u.accuracyPct}%)`
                          : u.unlockedByPrereq
                            ? 'Siap Dipelajari'
                            : `Prasyarat: ${u.prerequisiteUnitCode}`}
                      </span>
                    </div>
                    <p className="mt-1 font-bold text-white">{u.title}</p>
                    <p className="mt-0.5 text-[11px] text-slate-300">{u.objective}</p>
                    {u.teacherNotes && (
                      <p className="mt-1 text-[10px] text-amber-200">📝 {u.teacherNotes}</p>
                    )}
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="text-[10px] text-slate-400">
                        Target {u.targetAccuracy}% · Min {u.minPracticeCount} latihan
                      </span>
                      <button
                        type="button"
                        onClick={() => launchStructuredUnit(u)}
                        className="rounded-lg bg-cyan-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-cyan-400"
                      >
                        Mulai Unit →
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Operation selectors */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="text-sm text-slate-400">
          {isPublicMode ? 'Materi Dasar:' : `Operasi (${level.fase}):`}
        </span>
        {allOperations.map((op) => (
          <button
            key={op.id}
            onClick={() => changeOp(op.id)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition sm:text-sm ${
              op.id === validOp
                ? 'bg-[#009988] text-white'
                : op.addedByAgent && !isPublicMode
                  ? 'border border-cyan-400/30 bg-cyan-500/10 text-cyan-100 hover:bg-cyan-500/20'
                  : 'bg-white/[0.06] text-slate-200 hover:bg-white/[0.12]'
            }`}
          >
            {op.symbol} {op.label}
          </button>
        ))}
        {!isPublicMode && <span className="ml-auto text-xs text-slate-400">{level.grade}</span>}
      </div>

      {opDef && (
        <div className="mb-4 space-y-2">
          {(() => {
            const valMeta = getOperationValidation(validOp, opDef.templateKind);
            const badgeTone =
              valMeta.tag === 'jarimatika_kanonik'
                ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                : valMeta.tag === 'metode_jari_teruji'
                  ? 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200'
                  : 'border-amber-400/40 bg-amber-500/15 text-amber-200';
            return (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[11px]">
                <span className={`rounded-full border px-2.5 py-0.5 font-semibold ${badgeTone}`}>
                  {valMeta.badge}
                </span>
                <span className="font-medium text-slate-300">{valMeta.reference}:</span>
                <span className="text-slate-400">{valMeta.note}</span>
              </div>
            );
          })()}

          {introPhase !== 'lesson' && !isPlaying && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-400/35 bg-emerald-500/10 px-4 py-3 text-xs">
              <div>
                <p className="font-bold text-emerald-200">
                  👋 Halo{userName ? ` ${userName}` : ''}! Kak Nara menyapamu dulu sebelum pelajaran dimulai
                </p>
                <p className="mt-0.5 text-slate-200/90">
                  Tarik napas pelan ya — klik tombol di samping jika kamu siap masuk ke penjelasan 3D Kak Raka untuk materi <b>{opDef.label}</b>.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    voiceDirector.playNarration(
                      createPersonalizedIntroNarration(agentContext, voicePace, 'learn'),
                      { voiceMode, pace: voicePace, cloudConfig, preferStudioClip: false },
                    );
                  }}
                  className="rounded-lg border border-emerald-400/40 bg-emerald-500/20 px-3 py-1.5 font-semibold text-emerald-100 hover:bg-emerald-500/30"
                >
                  🎙️ Dengar Sapaan Nara
                </button>
                <button
                  type="button"
                  onClick={togglePlay}
                  className="rounded-lg bg-emerald-500 px-3.5 py-1.5 font-bold text-slate-950 transition hover:bg-emerald-400"
                >
                  ▶ Mulai Penjelasan Pelajaran
                </button>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-400">
            <p>
              <span className="mr-2 rounded bg-white/10 px-1.5 py-0.5 text-[11px] font-semibold text-slate-200">
                {opDef.fase} · {opDef.category}
              </span>
              💡 <span className="text-slate-300">{opDef.hint}</span>
            </p>
            <button
              type="button"
              onClick={() => setShowGuide((v) => !v)}
              className="rounded-lg border border-amber-400/35 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/20"
            >
              {showGuide ? '📖 Sembunyikan Tutorial Dasar' : '📖 Lihat Tutorial dari Awal'}
            </button>
          </div>

          {showGuide && (
            <div className="rounded-2xl border border-amber-400/25 bg-amber-500/10 px-4 py-3 text-xs text-slate-200">
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold text-amber-200">📖 {methodTutorial.title}</p>
                <button
                  type="button"
                  onClick={replayFromStart}
                  className="rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 transition hover:bg-amber-400"
                >
                  {validOp === 'counting'
                    ? problem.variant === 'full100'
                      ? '▶ Putar Animasi 1–100'
                      : problem.variant === 'tens'
                        ? '▶ Putar Puluhan 10–100'
                        : '▶ Putar Animasi dari Awal'
                    : '▶ Putar Animasi dari Awal'}
                </button>
              </div>
              <ul className="grid gap-1 sm:grid-cols-2">
                {methodTutorial.steps.map((line) => (
                  <li key={line} className="leading-relaxed text-slate-200/90">
                    {line}
                  </li>
                ))}
              </ul>
              <div className="mt-3 rounded-xl border border-cyan-400/25 bg-cyan-500/10 px-3 py-2.5">
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-cyan-200">
                    🧠 Mengapa &amp; Kenapa Harus Jari Itu? (Pahami Logikanya!)
                  </p>
                  <button
                    type="button"
                    onClick={speakWhyRules}
                    className="rounded-md border border-cyan-400/35 bg-cyan-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-100 transition hover:bg-cyan-500/25"
                  >
                    🔊 Dengar Alasan “Mengapa”
                  </button>
                </div>
                <ul className="space-y-1 text-slate-100/95">
                  {whyReasons.map((reason) => (
                    <li key={reason} className="leading-relaxed">
                      {reason}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
        {/* 3D + controls */}
        <div className="glass rounded-2xl p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs uppercase tracking-wide text-slate-400">
                {validOp === 'counting' ? 'Materi & Animasi Jari' : 'Soal'}
              </p>
              <p className="text-2xl font-extrabold text-white">{problemText}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {sandboxMode && (
                <span className="rounded-full bg-cyan-500/20 px-2.5 py-1 text-[11px] font-semibold text-cyan-200">
                  🖐️ Mode Coba Sendiri
                </span>
              )}
              {isPlaying && !sandboxMode && (
                <span className="rounded-full bg-amber-500/20 px-2.5 py-1 text-[11px] font-semibold text-amber-200">
                  ▶ {autoGuide ? 'Animasi + Suara' : 'Animasi'} Langkah {safeIdx + 1}/
                  {solution.steps.length}
                </span>
              )}
              {isLast && !sandboxMode && (
                <div className="rounded-xl bg-emerald-500/15 px-3 py-1 text-sm font-bold text-emerald-300">
                  {validOp === 'counting' ? `Target: ${solution.answerDisplay}` : `Jawab: ${solution.answerDisplay}`}
                </div>
              )}
            </div>
          </div>

          {/* Dedicated 1–100 Counting Quick Picker when in counting tutorial */}
          {validOp === 'counting' && (
            <div className="mb-3 space-y-2 rounded-xl border border-white/10 bg-slate-950/50 px-3 py-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => startFreshProblem({ a: 10, b: 0 })}
                  className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                    !problem.variant && problem.a === 10
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-white/10 text-amber-200 hover:bg-white/20'
                  }`}
                >
                  📖 1–10
                </button>
                <button
                  type="button"
                  onClick={() => startFreshProblem({ a: 100, b: 0, variant: 'tens' })}
                  className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                    problem.variant === 'tens'
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-white/10 text-amber-200 hover:bg-white/20'
                  }`}
                >
                  🔟 Puluhan 10–100
                </button>
                <button
                  type="button"
                  onClick={() => startFreshProblem({ a: 100, b: 0, variant: 'full100' })}
                  className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                    problem.variant === 'full100'
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-white/10 text-amber-200 hover:bg-white/20'
                  }`}
                >
                  🎯 Lengkap 1–100
                </button>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const num = Math.max(1, Math.min(100, parseInt(customCountStr, 10) || 1));
                    setCustomCountStr(String(num));
                    startFreshProblem({ a: num, b: 0 });
                  }}
                  className="ml-auto flex items-center gap-1"
                >
                  <label htmlFor="counting-jump" className="text-[11px] text-slate-400">
                    Angka (1–100):
                  </label>
                  <input
                    id="counting-jump"
                    type="number"
                    min={1}
                    max={100}
                    value={customCountStr}
                    onChange={(e) => setCustomCountStr(e.target.value)}
                    className="w-16 rounded-md border border-slate-600 bg-slate-900 px-2 py-1 text-xs font-bold text-white outline-none focus:border-brand-400"
                  />
                  <button
                    type="submit"
                    className="rounded-md bg-brand-500 px-2 py-1 text-[11px] font-bold text-white transition hover:bg-brand-400"
                  >
                    Lihat
                  </button>
                </form>
              </div>

              <div className="flex flex-wrap items-center gap-1">
                <span className="mr-1 text-[11px] text-slate-400">Satuan:</span>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => startFreshProblem({ a: num, b: 0 })}
                    className={`h-6 min-w-[26px] rounded px-1.5 text-[11px] font-bold transition ${
                      !problem.variant && problem.a === num
                        ? 'bg-brand-500 text-white'
                        : 'bg-white/5 text-slate-300 hover:bg-white/15'
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1">
                <span className="mr-1 text-[11px] text-slate-400">Kelompok 11–100:</span>
                {[11, 21, 31, 41, 51, 61, 71, 81, 91].map((start) => {
                  const key = `decade:${start}`;
                  const active = problem.variant === key;
                  return (
                    <button
                      key={start}
                      type="button"
                      onClick={() =>
                        startFreshProblem({ a: Math.min(100, start + 9), b: 0, variant: key })
                      }
                      className={`rounded px-2 py-0.5 text-[11px] font-semibold transition ${
                        active
                          ? 'bg-cyan-500 text-slate-950'
                          : 'bg-white/5 text-slate-300 hover:bg-white/15'
                      }`}
                    >
                      {start}–{Math.min(100, start + 9)}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Topic Sub-Mode Quick Pickers for Multi-Mode Operations */}
          {validOp === 'trig_finger' && (
            <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-slate-950/50 px-3 py-2 text-xs">
              <span className="text-slate-400">Fungsi:</span>
              {(['sin', 'cos', 'tan'] as const).map((fn) => (
                <button
                  key={fn}
                  type="button"
                  onClick={() => startFreshProblem({ ...problem, variant: fn })}
                  className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                    (problem.variant ?? 'sin') === fn
                      ? 'bg-violet-500 text-white'
                      : 'bg-white/10 text-slate-300 hover:bg-white/20'
                  }`}
                >
                  {fn}
                </button>
              ))}
              <span className="ml-2 text-slate-400">Sudut:</span>
              {[0, 30, 45, 60, 90].map((deg) => (
                <button
                  key={deg}
                  type="button"
                  onClick={() =>
                    startFreshProblem({ a: deg, b: 0, variant: problem.variant ?? 'sin' })
                  }
                  className={`rounded-lg px-2 py-1 font-semibold transition ${
                    problem.a === deg
                      ? 'bg-cyan-500 text-slate-950'
                      : 'bg-white/5 text-slate-300 hover:bg-white/15'
                  }`}
                >
                  {deg}°
                </button>
              ))}
            </div>
          )}

          {validOp === 'kpk_fpb' && (
            <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-slate-950/50 px-3 py-2 text-xs">
              <span className="text-slate-400">Mode:</span>
              {[
                { id: 'kpk', label: 'KPK (Kelipatan Terkecil)' },
                { id: 'fpb', label: 'FPB (Faktor Terbesar)' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => startFreshProblem({ ...problem, variant: m.id })}
                  className={`rounded-lg px-3 py-1 font-semibold transition ${
                    (problem.variant ?? 'kpk') === m.id
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-white/10 text-slate-300 hover:bg-white/20'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}

          {validOp === 'angle_classify' && (
            <div className="mb-3 flex flex-wrap items-center gap-1.5 rounded-xl border border-white/10 bg-slate-950/50 px-3 py-2 text-xs">
              <span className="mr-1 text-slate-400">Pilih Jenis Sudut:</span>
              {[
                { deg: 45, label: 'Lancip (45°)' },
                { deg: 90, label: 'Siku-siku (90°)' },
                { deg: 135, label: 'Tumpul (135°)' },
                { deg: 180, label: 'Lurus (180°)' },
              ].map((item) => (
                <button
                  key={item.deg}
                  type="button"
                  onClick={() => startFreshProblem({ a: item.deg, b: 0 })}
                  className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                    problem.a === item.deg
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-white/10 text-slate-300 hover:bg-white/20'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}

          {validOp === 'integers' && (
            <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-slate-950/50 px-3 py-2 text-xs">
              <span className="text-slate-400">Operasi Bulat:</span>
              {[
                { id: 'add', label: 'Penjumlahan (+)' },
                { id: 'sub', label: 'Pengurangan (−)' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => startFreshProblem({ ...problem, variant: m.id })}
                  className={`rounded-lg px-3 py-1 font-semibold transition ${
                    (problem.variant ?? 'add') === m.id
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-white/10 text-slate-300 hover:bg-white/20'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}

          {validOp === 'power_root' && (
            <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-slate-950/50 px-3 py-2 text-xs">
              <span className="text-slate-400">Mode:</span>
              {[
                { id: 'square', label: 'Kuadrat (n²)' },
                { id: 'root', label: 'Akar Kuadrat (√)' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => startFreshProblem({ ...problem, variant: m.id })}
                  className={`rounded-lg px-3 py-1 font-semibold transition ${
                    (problem.variant ?? 'square') === m.id
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-white/10 text-slate-300 hover:bg-white/20'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}

          {validOp === 'angle_geometry' && (
            <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-slate-950/50 px-3 py-2 text-xs">
              <span className="text-slate-400">Hubungan Sudut:</span>
              {[
                { id: 'komplemen', label: 'Berpenyiku (Total 90°)' },
                { id: 'suplemen', label: 'Berpelurus (Total 180°)' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    const safeAngle =
                      m.id === 'komplemen' && problem.a >= 90 ? 35 : problem.a;
                    startFreshProblem({ a: safeAngle, b: 0, variant: m.id });
                  }}
                  className={`rounded-lg px-3 py-1 font-semibold transition ${
                    (problem.variant ?? 'komplemen') === m.id
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-white/10 text-slate-300 hover:bg-white/20'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}

          {validOp === 'exponent_log' && (
            <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-slate-950/50 px-3 py-2 text-xs">
              <span className="text-slate-400">Mode:</span>
              {[
                { id: 'pow2', label: 'Eksponen (2ⁿ)' },
                { id: 'log2', label: 'Logaritma (²log)' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => startFreshProblem({ ...problem, variant: m.id })}
                  className={`rounded-lg px-3 py-1 font-semibold transition ${
                    (problem.variant ?? 'pow2') === m.id
                      ? 'bg-violet-500 text-white'
                      : 'bg-white/10 text-slate-300 hover:bg-white/20'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}

          <div className="scene-canvas h-[390px] border border-white/10 bg-black/20">
            <Scene3D
              left={sandboxMode ? sandboxLeft : step.left}
              right={sandboxMode ? sandboxRight : step.right}
              leftLabel={leftLabel}
              rightLabel={rightLabel}
              leftTitle={leftTitle}
              rightTitle={rightTitle}
              leftHighlight={!sandboxMode && (step.highlight === 'left' || step.highlight === 'both')}
              rightHighlight={!sandboxMode && (step.highlight === 'right' || step.highlight === 'both')}
              interactive={sandboxMode}
              onToggleLeftFinger={toggleSandboxLeft}
              onToggleRightFinger={toggleSandboxRight}
            />
          </div>

          {sandboxMode ? (
            <div className="mt-3 rounded-xl border border-cyan-400/25 bg-slate-950/60 p-2.5 text-[11px]">
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-cyan-200">
                  🖐️ Coba Bentuk Jari Sendiri — klik langsung jari 3D atau tombol di bawah:
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSandboxLeft([...OPEN_FIVE]);
                      setSandboxRight([...OPEN_FIVE]);
                    }}
                    className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-medium text-slate-200 transition hover:bg-white/20"
                  >
                    🖐️ Buka Semua
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSandboxLeft([...FIST]);
                      setSandboxRight([...FIST]);
                    }}
                    className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-medium text-slate-200 transition hover:bg-white/20"
                  >
                    ✊ Kepal Semua
                  </button>
                </div>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="flex flex-wrap items-center gap-1">
                  <span className="mr-1 font-semibold text-slate-400">Kiri:</span>
                  {FINGER_SHORT.map((name, i) => (
                    <button
                      key={`sl-${name}`}
                      type="button"
                      onClick={() => toggleSandboxLeft(i)}
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-medium transition ${
                        sandboxLeft[i]
                          ? 'bg-amber-500/25 text-amber-200 ring-1 ring-amber-400/50'
                          : 'bg-white/5 text-slate-400 hover:bg-white/10'
                      }`}
                    >
                      {name}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  <span className="mr-1 font-semibold text-slate-400">Kanan:</span>
                  {FINGER_SHORT.map((name, i) => (
                    <button
                      key={`sr-${name}`}
                      type="button"
                      onClick={() => toggleSandboxRight(i)}
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-medium transition ${
                        sandboxRight[i]
                          ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/50'
                          : 'bg-white/5 text-slate-400 hover:bg-white/10'
                      }`}
                    >
                      {name}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Step progress dots */}
              <div className="mt-3 flex items-center gap-1.5">
                {solution.steps.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => jumpToStep(idx)}
                    title={`Langkah ${idx + 1}`}
                    className={`h-2 flex-1 rounded-full transition ${
                      idx === safeIdx
                        ? 'bg-amber-400'
                        : idx < safeIdx
                          ? 'bg-emerald-500/70'
                          : 'bg-white/10 hover:bg-white/25'
                    }`}
                  />
                ))}
              </div>

              {/* Active step pill with beginner left/right status */}
              <div className="mt-3 rounded-xl border border-amber-400/25 bg-amber-500/10 px-3.5 py-2.5 text-sm text-amber-50">
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-amber-300">
                    Langkah {safeIdx + 1} dari {solution.steps.length}
                    {safeIdx === 0 ? ' · Posisi Awal' : isLast ? ' · Kesimpulan Akhir' : ''}
                  </span>
                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    <span
                      className={`rounded-md px-2 py-0.5 font-semibold ${
                        step.highlight === 'left' || step.highlight === 'both'
                          ? 'bg-amber-400/25 text-amber-100 ring-1 ring-amber-400/50'
                          : 'bg-white/10 text-slate-300'
                      }`}
                    >
                      🤚 Kiri: {leftLabel !== '' ? leftLabel : '0'}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 font-semibold ${
                        step.highlight === 'right' || step.highlight === 'both'
                          ? 'bg-emerald-400/25 text-emerald-100 ring-1 ring-emerald-400/50'
                          : 'bg-white/10 text-slate-300'
                      }`}
                    >
                      ✋ Kanan: {rightLabel !== '' ? rightLabel : '0'}
                    </span>
                  </div>
                </div>
                <p className="leading-relaxed">{step.text}</p>
              </div>
            </>
          )}

          {/* Synchronized Voice + Teleprompter Status Bar */}
          {voiceState.playing && (
            <div className="mt-2 flex items-center gap-2 rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-100">
              <span className="inline-block h-2 w-2 shrink-0 animate-pulse rounded-full bg-emerald-400" />
              <span className="shrink-0 font-semibold text-emerald-300">
                {voiceState.speaker === 'nara' ? 'Kak Nara' : 'Kak Raka'}:
              </span>
              <span className="min-w-0 flex-1 truncate text-emerald-50">
                {voiceState.activeClause || 'Membacakan langkah sesuai animasi…'}
              </span>
              <span className="hidden shrink-0 text-[10px] text-emerald-200/75 sm:inline">
                {voiceState.engineLabel}
              </span>
            </div>
          )}

          <p className="mt-2 text-center text-xs text-slate-400">
            {getLegend(validOp, opDef)}
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <button
              onClick={() => jumpToStep(safeIdx - 1)}
              disabled={sandboxMode || safeIdx === 0}
              className="rounded-lg border border-white/10 px-3.5 py-2 text-sm font-medium text-slate-200 transition hover:bg-white/5 disabled:opacity-40"
            >
              ← Sebelumnya
            </button>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={togglePlay}
                className={`rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                  isPlaying && !sandboxMode
                    ? 'border border-amber-400/50 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                    : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                }`}
              >
                {sandboxMode
                  ? '▶ Putar Tutorial'
                  : isPlaying
                    ? '⏸ Jeda'
                    : isLast
                      ? '▶ Putar Lagi'
                      : '▶ Putar Otomatis'}
              </button>
              <button
                type="button"
                onClick={toggleSandboxMode}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold transition sm:text-sm ${
                  sandboxMode
                    ? 'border-cyan-400 bg-cyan-500/25 text-cyan-100'
                    : 'border-cyan-400/40 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20'
                }`}
              >
                {sandboxMode ? '✓ Sedang Coba Jari' : '🖐️ Coba Sendiri'}
              </button>
              <button
                type="button"
                onClick={toggleAutoVoice}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold transition sm:text-sm ${
                  autoGuide
                    ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                    : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                {autoGuide ? '🔊 Suara + Animasi' : '🔇 Hanya Animasi'}
              </button>
              <div className="flex items-center rounded-lg border border-white/10 bg-white/5 p-0.5 text-xs">
                {(
                  [
                    ['slow', '🐢 Pelan'],
                    ['calm', '🌿 Kalem'],
                    ['normal', '⚡ Normal'],
                  ] as const
                ).map(([paceVal, paceLabel]) => (
                  <button
                    key={paceVal}
                    type="button"
                    onClick={() => setVoicePace(paceVal)}
                    className={`rounded-md px-2 py-1.5 font-semibold transition ${
                      voicePace === paceVal
                        ? 'bg-brand-500 text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {paceLabel}
                  </button>
                ))}
              </div>
              <button
                onClick={replayFromStart}
                className="rounded-lg border border-white/10 px-3.5 py-2 text-sm font-medium text-slate-200 transition hover:bg-white/5"
              >
                ↺ Ulangi dari Awal
              </button>
              <button
                onClick={newProblem}
                className="rounded-lg bg-brand-500 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-brand-400"
              >
                {validOp === 'counting' ? 'Angka Lain' : 'Soal Baru'}
              </button>
            </div>
            <button
              onClick={() => jumpToStep(safeIdx + 1)}
              disabled={sandboxMode || isLast}
              className="rounded-lg bg-amber-500 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-amber-400 disabled:opacity-40"
            >
              Langkah Berikutnya →
            </button>
          </div>
        </div>

        {/* Multi-Agent AI Companion + Step List */}
        <div className="onetel-card flex max-h-[700px] flex-col p-4">
          <div className="mb-3 flex rounded-full bg-white/[0.05] p-1 text-xs font-semibold">
            <button
              onClick={() => setTab('companion')}
              className={`flex-1 rounded-full py-2 transition ${
                tab === 'companion' ? 'bg-[#d54ab6] text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              {isPublicMode ? '🌿 Panduan Kak Nara' : '✨ AI Companion & Multi-Agen'}
            </button>
            <button
              onClick={() => setTab('steps')}
              className={`flex-1 rounded-full py-2 transition ${
                tab === 'steps' ? 'bg-[#ffa500] text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              📋 Daftar Langkah ({solution.steps.length})
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {tab === 'companion' ? (
              isPublicMode ? (
                <div className="space-y-4 p-1 text-xs">
                  <div className="rounded-2xl bg-white/[0.04] p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#5eead4]">
                        🌿 Kak Nara · Pemandu Dasar
                      </span>
                      <span className="rounded-full bg-white/[0.06] px-2.5 py-0.5 text-[10px] text-neutral-300">
                        Mode Umum
                      </span>
                    </div>
                    <p className="mt-2 leading-relaxed text-neutral-200">
                      Halo Sahabat Jarimatika! Kamu sedang mencoba materi dasar{' '}
                      <b className="text-white">{opDef?.label ?? 'Jarimatika'}</b>. Gunakan tombol{' '}
                      <b className="text-[#ffa500]">Putar Otomatis</b> atau{' '}
                      <b className="text-[#5eead4]">Coba Sendiri</b> untuk menggerakkan jari 3D.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          voiceDirector.playNarration(
                            createPersonalizedIntroNarration(agentContext, voicePace, 'learn'),
                            { voiceMode, pace: voicePace, cloudConfig, preferStudioClip: false },
                          );
                        }}
                        className="rounded-full bg-[#009988] px-3.5 py-1.5 font-semibold text-white transition hover:brightness-110"
                      >
                        🎙️ Sapaan Nara
                      </button>
                      <button
                        type="button"
                        onClick={speakCurrentStep}
                        className="rounded-full bg-white/[0.08] px-3.5 py-1.5 font-semibold text-white transition hover:bg-white/[0.15]"
                      >
                        🔊 Baca Langkah Ini
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          voiceDirector.stop();
                          setIsPlaying(false);
                        }}
                        className="rounded-full bg-white/[0.06] px-3 py-1.5 text-neutral-300 hover:text-white"
                      >
                        ⏹️ Jeda
                      </button>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#d54ab6]/30 bg-[#d54ab6]/[0.07] p-4">
                    <p className="font-bold text-white">
                      Ingin Akses Kurikulum Lengkap &amp; AI Tutor?
                    </p>
                    <p className="mt-1.5 leading-relaxed text-neutral-300">
                      Buka seluruh materi bertahap lintas jenjang pendidikan, fitur tanya soal bebas
                      dengan AI Tutor, alur belajar terstruktur, serta sinkronisasi progres cloud
                      dengan mendaftar akun atau berlangganan sekolah.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Link to="/auth?mode=signup" className="onetel-btn-magenta px-4 py-2">
                        Daftar Akun Belajar
                      </Link>
                      <Link
                        to="/#harga"
                        className="rounded-full bg-white/[0.08] px-4 py-2 font-semibold text-white hover:bg-[#009988]"
                      >
                        Paket Sekolah
                      </Link>
                    </div>
                  </div>
                </div>
              ) : (
                <AICompanionPanel
                  context={agentContext}
                  externalAutoVoice={!sandboxMode}
                  suppressAutoGuide={sandboxMode}
                  onApplyAskedQuestion={handleApplyAskedQuestion}
                  onStopPlayback={() => {
                    setIsPlaying(false);
                    setIntroPhase('ready');
                  }}
                />
              )
            ) : (
              <StepPanel
                steps={solution.steps}
                current={safeIdx}
                onSelect={(idx) => jumpToStep(idx)}
                onSpeakCurrent={speakCurrentStep}
              />
            )}
          </div>
        </div>
      </div>

      {!isPublicMode && (
        <CurriculumUpdaterModal
          open={updaterOpen}
          onClose={() => setUpdaterOpen(false)}
          activeLevelId={level.id}
          onActivated={(mod) => {
            const targetLvl = mod.levelIds.includes(level.id) ? level.id : mod.levelIds[0];
            setLevel(targetLvl);
            setOp(mod.slug);
            startFreshProblem(generateProblem(targetLvl, mod.slug, [moduleToOperationDef(mod)]), mod.slug);
          }}
        />
      )}
    </div>
  );
}
