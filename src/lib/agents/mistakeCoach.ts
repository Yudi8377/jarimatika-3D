import {
  formatTerm,
  toSuperscript,
  type DynamicTemplateKind,
  type Operation,
  type Solution,
} from '../jarimatika';

export interface MistakeAnalysis {
  headline: string;
  diagnosis: string;
  detailedBreakdown: string[];
  memoryTrick: string;
  exampleSimilar: string;
}

function parseNum(raw: string): number | null {
  const n = Number(String(raw).trim());
  return Number.isFinite(n) && String(raw).trim() !== '' ? n : null;
}

export function buildMistakeAnalysis(
  opId: Operation,
  levelId: string,
  problem: { a: number; b: number; variant?: string },
  solution: Solution,
  chosenText: string,
  isCorrect: boolean,
  templateKind?: DynamicTemplateKind,
): MistakeAnalysis {
  const { a, b, variant } = problem;
  const chosenNum = parseNum(chosenText);
  const ans = solution.answerDisplay;
  const paudTone = levelId === 'paud';

  if (templateKind) {
    switch (templateKind) {
      case 'limit_poly': {
        const res = b * a + 3;
        return {
          headline: isCorrect
            ? `Tepat! Hasil limit untuk x → ${a} adalah ${res}`
            : `Jawabanmu (${chosenText}) belum pas — hasil tepat adalah ${res}`,
          diagnosis: isCorrect
            ? `Substitusi x = ${a} ke (${b}x + 3) langsung memberi ${b} × ${a} + 3 = ${res}.`
            : chosenNum === b * a
              ? `Kamu sudah mengalikan ${b} × ${a} = ${b * a}, namun lupa menambahkan konstanta + 3.`
              : `Untuk limit polinomial lim x→${a} (${b}x + 3), langsung masukkan nilai x = ${a} menggantikan huruf x.`,
          detailedBreakdown: [
            `1. Ganti x dengan ${a} sehingga menjadi (${b} × ${a}) + 3.`,
            `2. Hitung perkalian terlebih dahulu: ${b} × ${a} = ${b * a}.`,
            `3. Tambahkan 3 sehingga hasilnya ${res}.`,
          ],
          memoryTrick:
            'Trik Limit Polinomial: selama penyebut tidak nol, langsung masukkan angka tujuan x ke semua x lalu hitung seperti aritmatika biasa.',
          exampleSimilar: `Contoh serupa: lim x→3 (2x + 3) = (2 × 3) + 3 = 9.`,
        };
      }
      case 'factorial_perm': {
        const n = Math.max(3, Math.min(4, a));
        const res = n === 3 ? 6 : 24;
        return {
          headline: isCorrect
            ? `Benar! ${n}! = ${res}`
            : `Jawabanmu (${chosenText}) belum tepat — nilai ${n}! adalah ${res}`,
          diagnosis: isCorrect
            ? `Faktorial ${n}! adalah perkalian mundur dari ${n} sampai 1.`
            : chosenNum === n * (n - 1)
              ? `Kamu berhenti di ${n} × ${n - 1}; faktorial harus dikalikan terus sampai angka 1.`
              : `Tanda seru (!) berarti perkalian beruntun dari ${n} turun sampai 1, bukan penjumlahan.`,
          detailedBreakdown: [
            `1. Buka ${n} jari sebagai penanda jumlah faktor yang dikalikan.`,
            `2. Kalikan bertahap: ${n === 3 ? '3 × 2 = 6, lalu 6 × 1 = 6' : '4 × 3 = 12, lalu hasilnya × 2 = 24, dan 24 × 1 = 24'}.`,
          ],
          memoryTrick:
            'Trik Faktorial Cepat: cukup hafalkan patokan 3! = 6, lalu untuk 4! tinggal kalikan 4 × 6 = 24, dan 5! = 5 × 24 = 120.',
          exampleSimilar: `Contoh serupa: 3! = 6, maka 4! = 4 × 6 = 24.`,
        };
      }
      case 'arith_seq': {
        const res = a + 3 * b;
        return {
          headline: isCorrect
            ? `Tepat! Suku ke-4 adalah ${res}`
            : `Jawabanmu (${chosenText}) keliru — suku ke-4 yang benar adalah ${res}`,
          diagnosis: isCorrect
            ? `Dengan suku awal ${a} dan beda ${b}, loncatan 3 kali memberi ${a} + ${3 * b} = ${res}.`
            : chosenNum === a + 4 * b
              ? `Hati-hati! Menuju suku ke-4 hanya ada 3 lompatan beda (n − 1 = 3), bukan 4 lompatan.`
              : `Suku ke-4 berarti mulai dari suku awal a = ${a} lalu tambah beda b = ${b} sebanyak 3 kali.`,
          detailedBreakdown: [
            `1. Catat suku awal a = ${a} dan beda tetap b = ${b}.`,
            `2. Suku ke-4 melompat (4 − 1) = 3 kali: 3 × ${b} = ${3 * b}.`,
            `3. Jumlahkan dengan awal: ${a} + ${3 * b} = ${res}.`,
          ],
          memoryTrick:
            'Trik Barisan Aritmatika: jumlah lompatan selalu kurang satu dari nomor suku, misalnya pada U₄ hanya ada 3 lompatan dan U₁₀ ada 9 lompatan.',
          exampleSimilar: `Contoh serupa: a = 5, b = 3 → U₄ = 5 + (3 × 3) = 14.`,
        };
      }
      case 'radian_deg': {
        const deg = Math.round(180 / a);
        return {
          headline: isCorrect
            ? `Tepat! π/${a} rad = ${deg}°`
            : `Jawabanmu (${chosenText}) belum pas — π/${a} rad adalah ${deg}°`,
          diagnosis: isCorrect
            ? `Karena 1π rad = 180°, maka π/${a} rad = 180° ÷ ${a} = ${deg}°.`
            : `Gantilah simbol π dengan 180° lalu bagi dengan penyebutnya (${a}).`,
          detailedBreakdown: [
            `1. Ingat patokan utama: π radian = 180°.`,
            `2. Hitung pembagian sudut: 180° ÷ ${a} = ${deg}°.`,
          ],
          memoryTrick:
            'Trik Radian ke Derajat: setiap melihat huruf π pada sudut radian, langsung ganti π menjadi 180°.',
          exampleSimilar: `Contoh serupa: π/3 rad = 180° ÷ 3 = 60°, π/4 rad = 180° ÷ 4 = 45°.`,
        };
      }
      case 'percent_discount': {
        const disc = Math.round((a * b) / 10);
        const finalPrice = b - disc;
        return {
          headline: isCorrect
            ? `Tepat! Harga setelah diskon adalah ${finalPrice}rb`
            : `Jawabanmu (${chosenText}) belum tepat — harga akhir adalah ${finalPrice}rb`,
          diagnosis: isCorrect
            ? `Potongan ${a * 10}% dari ${b}rb adalah ${disc}rb, sehingga sisa bayar ${b} − ${disc} = ${finalPrice}rb.`
            : chosenNum === disc
              ? `${disc} baru besar POTONGAN diskonnya! Jangan lupa kurangkan ${b} − ${disc} untuk mendapat harga akhir.`
              : `Hitung dulu potongan (${a * 10}% × ${b} = ${disc}), lalu kurangi harga awal dengan potongan itu.`,
          detailedBreakdown: [
            `1. Hitung 10% dari ${b} dengan membuang satu nol: ${b / 10}.`,
            `2. Diskon ${a * 10}% = ${a} × ${b / 10} = ${disc}rb.`,
            `3. Kurangkan harga awal: ${b} − ${disc} = ${finalPrice}rb.`,
          ],
          memoryTrick:
            'Trik Harga Diskon: cari dulu sisa persen yang dibayar (100% − % diskon), lalu kalikan dengan harga awal.',
          exampleSimilar: `Contoh serupa: 50rb diskon 20% → bayar 80% × 50 = 8 × 5 = 40rb.`,
        };
      }
      case 'mixed_expression': {
        const fracNum = Math.max(1, Math.min(4, parseInt(variant || '4', 10) || 4));
        const mulPart = Number(((Math.abs(b) * fracNum) / 5).toFixed(2));
        const res = Number((-Math.abs(a) + mulPart).toFixed(2));
        return {
          headline: isCorrect
            ? `Hebat! Hasil operasi bertingkat adalah ${ans}`
            : `Jawabanmu (${chosenText}) belum pas — hasil tepatnya ${ans}`,
          diagnosis: isCorrect
            ? `Kamu mendahulukan perkalian pecahan (${b} × ${fracNum}/5 = ${mulPart}) sebelum menjumlahkan dengan −${Math.abs(a)}.`
            : `Ingat aturan KABATAKU: jangan menjumlahkan −${Math.abs(a)} + ${b} dulu! Hitung perkalian ${b} × ${fracNum}/5 = ${mulPart} lebih dulu, baru gabungkan dengan −${Math.abs(a)}.`,
          detailedBreakdown: [
            `1. Prioritas Perkalian & Pecahan: ${b} × ${fracNum}/5 = ${b * fracNum}/5 = ${mulPart}.`,
            `2. Penjumlahan Bertanda: −${Math.abs(a)} + ${mulPart} = ${res}.`,
          ],
          memoryTrick:
            'Trik KABATAKU: Kurung → Pangkat/Akar → Kali & Bagi → Tambah & Kurang!',
          exampleSimilar: `Contoh serupa: −74 + 23 × 4/5 = −74 + 18,4 = −55,6.`,
        };
      }
      case 'jarimatika_advanced': {
        const prod = a * b;
        return {
          headline: isCorrect
            ? `Benar! ${a} × ${b} = ${prod}`
            : `Jawabanmu (${chosenText}) belum tepat — hasil ${a} × ${b} adalah ${prod}`,
          diagnosis: isCorrect
            ? `Formasi basis lanjut untuk ${a} × ${b} tepat memberi ${prod}.`
            : `Cek basis puluhan/ratusan serta hasil kali satuannya untuk ${a} × ${b} = ${prod}.`,
          detailedBreakdown: [
            `1. Tentukan patokan basis kelompok ${a} dan ${b}.`,
            `2. Hitung selisihnya di jari kiri & kanan lalu gabungkan ratusan dan satuannya → ${prod}.`,
          ],
          memoryTrick:
            'Trik Basis Lanjut: untuk 21–25 pakai basis 400 + 20(T₁+T₂) + T₁T₂; untuk dekat 100 (Nikhilam) tampilkan selisih dari 100!',
          exampleSimilar: `Contoh serupa: 23 × 24 = 400 + 20(3+4) + 12 = 552.`,
        };
      }
      case 'binary_finger': {
        return {
          headline: isCorrect
            ? `Tepat! Nilai jari biner tersebut adalah ${a}`
            : `Jawabanmu (${chosenText}) belum tepat — nilai binernya adalah ${a}`,
          diagnosis: isCorrect
            ? `Penjumlahan bobot bit pangkat 2 pada jari tepat menghasilkan ${a}.`
            : `Setiap jari punya bobot pangkat 2: kanan (1, 2, 4, 8, 16) dan kiri (32, 64, 128, 256, 512). Jumlahkan hanya jari yang terangkat.`,
          detailedBreakdown: [
            `1. Tulis bobot bit kanan 16, 8, 4, 2, 1 dan kiri 512, 256, 128, 64, 32.`,
            `2. Jumlahkan nilai bit yang bernilai 1 hingga mencapai ${a}.`,
          ],
          memoryTrick:
            'Trik Biner Jari: selalu mulai dari bobot terbesar ≤ target lalu kurangi sisanya bertahap.',
          exampleSimilar: `Contoh serupa: 42 = 32 + 8 + 2 (kelingking kiri + manis kanan + telunjuk kanan).`,
        };
      }
      case 'divisibility_mental': {
        const factor = b === 125 ? 125 : 25;
        const divBy = factor === 125 ? 8 : 4;
        const mult10 = factor === 125 ? 1000 : 100;
        const prod = a * factor;
        return {
          headline: isCorrect
            ? `Hebat! ${a} × ${factor} = ${prod}`
            : `Jawabanmu (${chosenText}) kurang tepat — ${a} × ${factor} = ${prod}`,
          diagnosis: isCorrect
            ? `Membagi ${a} ÷ ${divBy} lalu mengalikan ${mult10} langsung memberi ${prod}.`
            : `Gunakan trik faktor 10: ubah ×${factor} menjadi (÷ ${divBy}) × ${mult10}.`,
          detailedBreakdown: [
            `1. Bagi ${a} ÷ ${divBy} = ${Number((a / divBy).toFixed(3))}.`,
            `2. Kalikan hasil dengan ${mult10} → ${prod}.`,
          ],
          memoryTrick:
            'Trik Mental ×25/×125: ×25 sama dengan bagi 4 kali 100; ×125 sama dengan bagi 8 kali 1.000!',
          exampleSimilar: `Contoh serupa: 24 × 25 = (24 ÷ 4) × 100 = 6 × 100 = 600.`,
        };
      }
    }
  }

  switch (opId) {
    case 'counting': {
      const tensDigit = Math.floor(a / 10);
      const tensVal = tensDigit * 10;
      const unitsVal = a % 10;
      const diag = isCorrect
        ? `Kamu berhasil membaca formasi ${a} jari Jarimatika dengan benar!`
        : a <= 10
          ? chosenNum !== null && a >= 5 && chosenNum === a - 4
            ? `Kamu menjawab ${chosenText}, padahal jempol di tangan kanan bernilai 5 bukan 1! Jadi jempol ditambah ${a - 5} jari lainnya menjadi ${a}.`
            : a === 10
              ? `Angka 10 tidak lagi memakai tangan kanan yang penuh di angka 9, melainkan ditunjukkan oleh satu jari telunjuk di tangan kiri!`
              : `Perhatikan baik-baik jari yang terbuka pada layar: jawabanmu ${chosenText}, sedangkan jumlah nilai jarinya adalah ${a}.`
          : a === 100
            ? `Setelah angka 99 penuh di kedua tangan, kedua tangan ditutup sebagai simbol satu ratusan yaitu 100.`
            : `Tangan kiri menunjukkan puluhan ${tensVal} dan tangan kanan menunjukkan satuan ${unitsVal}, sehingga total nilainya adalah ${a}.`;
      return {
        headline: isCorrect
          ? `Hebat! Nilai jari pada gambar adalah ${a}`
          : `Jawabanmu (${chosenText}) belum tepat — nilai jari yang benar adalah ${a}`,
        diagnosis: diag,
        detailedBreakdown:
          a === 100
            ? [
                '1. Nilai maksimal dua tangan adalah 99 (puluhan 90 di kiri + satuan 9 di kanan).',
                '2. Setelah 99, kedua tangan ditutup untuk menandai nilai 100.',
              ]
            : a > 10
              ? [
                  `1. Baca puluhan di tangan kiri: ${tensVal}${tensDigit >= 5 ? ' (jempol kiri bernilai 50)' : ''}.`,
                  `2. Baca satuan di tangan kanan: ${unitsVal}${unitsVal >= 5 ? ' (jempol kanan bernilai 5)' : ''}.`,
                  `3. Gabungkan kiri dan kanan: ${tensVal} + ${unitsVal} = ${a}.`,
                ]
              : [
                  a === 10
                    ? '1. Tangan kanan tertutup pada angka 0, dan telunjuk tangan kiri terbuka bernilai 10.'
                    : a >= 5
                      ? `1. Ibu jari (jempol) tangan kanan yang terbuka bernilai 5.`
                      : `1. Tidak ada jempol yang terbuka, setiap jari kecil bernilai 1.`,
                  a === 10
                    ? '2. Jadi total nilainya tepat 10.'
                    : a >= 5
                      ? `2. Tambahkan ${a - 5} jari kecil lainnya sehingga 5 + ${a - 5} = ${a}.`
                      : `2. Hitung satu per satu dari telunjuk hingga kelingking, berjumlah ${a}.`,
                ],
        memoryTrick: paudTone
          ? 'Trik Ingat Jari 1–100: Tangan kanan untuk satuan 1–9 (jempol = 5), tangan kiri untuk puluhan 10–90 (jempol kiri = 50), lalu 100 menandai masuk ke ratusan!'
          : 'Trik Dasar Jarimatika 1–100: Kiri = Puluhan (telunjuk 10, jempol 50) + Kanan = Satuan (telunjuk 1, jempol 5).',
        exampleSimilar: 'Contoh serupa: telunjuk dan tengah kiri (20) + jempol kanan dan telunjuk (6) menjadi 26.',
      };
    }

    case 'addition': {
      const aT = Math.floor(a / 10) * 10;
      const bT = Math.floor(b / 10) * 10;
      const aU = a % 10;
      const bU = b % 10;
      const carry = aU + bU >= 10;
      let diag = `Penjumlahan ${a} + ${b} menggabungkan puluhan di tangan kiri (${aT} + ${bT}) dan satuan di tangan kanan (${aU} + ${bU}).`;
      if (!isCorrect && chosenNum !== null) {
        if (Math.abs(chosenNum - solution.result) === 10) {
          diag = carry
            ? `Selisih jawabanmu (${chosenText}) tepat 10 dari ${ans}! Saat satuan kanan ${aU} + ${bU} = ${aU + bU} mencapai 10 atau lebih, kamu perlu menyimpan 10 (naikkan 1 jari kiri) ke tangan kiri.`
            : `Selisih jawabanmu (${chosenText}) tepat 10 dari ${ans}. Cek kembali jumlah jari puluhan di tangan kiri: ${aT / 10} + ${bT / 10} = ${(aT + bT) / 10} puluhan.`;
        } else if (chosenNum % 10 !== solution.result % 10) {
          diag = `Angka satuanmu (${chosenNum % 10}) keliru: ${aU} + ${bU} = ${aU + bU}${carry ? `, jadi tulis ${solution.result % 10} di kanan dan simpan 10 ke kiri` : ` di tangan kanan`}.`;
        }
      }
      const smallPaud = aT === 0 && bT === 0 && solution.result <= 10;
      return {
        headline: isCorrect
          ? `Benar! ${a} + ${b} = ${ans}`
          : `Jawabanmu (${chosenText}) belum tepat — hasil ${a} + ${b} adalah ${ans}`,
        diagnosis: diag,
        detailedBreakdown: smallPaud
          ? [
              `1. Buka ${a} jari terlebih dahulu pada tangan kanan.`,
              `2. Hitung maju dengan membuka ${b} jari lagi satu per satu (ingat angka 5 memakai ibu jari).`,
              `3. Jumlah jari yang terbuka menjadi ${ans}.`,
            ]
          : [
              `1. Pisahkan puluhan dan satuan: ${a} = ${aT} + ${aU}, dan ${b} = ${bT} + ${bU}.`,
              `2. Jumlahkan puluhan di tangan kiri: ${aT} + ${bT} = ${aT + bT}.`,
              carry
                ? `3. Jumlahkan satuan di tangan kanan: ${aU} + ${bU} = ${aU + bU} (≥ 10), simpan 10 ke tangan kiri (+1 jari → ${(aT + bT + 10)}), sisa ${(aU + bU) % 10} di kanan → ${ans}.`
                : `3. Jumlahkan satuan di tangan kanan: ${aU} + ${bU} = ${aU + bU}. Gabungkan menjadi ${ans}.`,
            ],
        memoryTrick: smallPaud
          ? 'Trik Jari PAUD: mulai dari angka pertama lalu hitung maju satu-satu! Saat menyentuh 5 tukar 4 jari kecil menjadi jempol (5); saat menyentuh 10 buka telunjuk kiri.'
          : 'Trik Penjumlahan Jarimatika: Kiri dulu baru Kanan! Setiap kali satuan kanan menyentuh 10 atau lebih, segera tukar 10 satuan menjadi +1 jari puluhan di Kiri.',
        exampleSimilar: smallPaud
          ? 'Contoh serupa: 3 + 4 → buka 3 jari, tambah 1 (4), tambah 1 lagi tukar jempol (5), tambah 2 lagi → 7.'
          : 'Contoh serupa: 27 + 16 → puluhan 20+10=30, satuan 7+6=13 → simpan 10 ke kiri jadi 40 + 3 = 43.',
      };
    }

    case 'subtraction': {
      const aT = Math.floor(a / 10) * 10;
      const bT = Math.floor(b / 10) * 10;
      const aU = a % 10;
      const bU = b % 10;
      const needBorrow = aU < bU;
      const smallPaud = aT === 0 && bT === 0;
      let diag = `Pada pengurangan ${a} − ${b}, kurangi puluhan terlebih dahulu lalu satuan.`;
      if (smallPaud && !isCorrect) {
        diag = `Pada pengurangan ${a} − ${b}, mulai dari ${a} jari lalu tutup mundur ${b} jari satu per satu — tersisa ${ans}.`;
      } else if (!isCorrect && chosenNum !== null) {
        if (needBorrow && chosenNum % 10 === bU - aU) {
          diag = `Hati-hati! Satuan kanan (${aU}) lebih kecil dari pengurang (${bU}). Jangan dibalik menjadi ${bU} − ${aU} = ${bU - aU}, melainkan PINJAM 10 dari tangan kiri (${10 + aU} − ${bU} = ${10 + aU - bU})!`;
        } else if (Math.abs(chosenNum - solution.result) === 10) {
          diag = needBorrow
            ? `Selisihmu tepat 10! Setelah meminjam 10 ke tangan kanan, jangan lupa turunkan 1 jari puluhan di tangan kiri.`
            : `Selisihmu tepat 10. Periksa ulang pengurangan puluhan di kiri: ${aT} − ${bT} = ${aT - bT}.`;
        }
      }
      return {
        headline: isCorrect
          ? `Benar! ${a} − ${b} = ${ans}`
          : `Jawabanmu (${chosenText}) belum tepat — hasil ${a} − ${b} adalah ${ans}`,
        diagnosis: diag,
        detailedBreakdown: smallPaud
          ? [
              `1. Buka ${a} jari terlebih dahulu pada tangan kanan.`,
              `2. Tutup mundur sebanyak ${b} jari satu per satu (jika turun melewati 5, tutup jempol dan buka 4 jari kecil).`,
              `3. Sisa jari yang masih berdiri adalah ${ans}.`,
            ]
          : [
              `1. Bentuk bilangan awal ${a}: tangan kiri bernilai ${aT} dan tangan kanan bernilai ${aU}.`,
              `2. Kurangi puluhan di tangan kiri: ${aT} − ${bT} = ${aT - bT}.`,
              needBorrow
                ? `3. Satuan ${aU} < ${bU}, jadi pinjam 10 dari kiri (${aT - bT} → ${aT - bT - 10}), lalu hitung (10 + ${aU}) − ${bU} = ${10 + aU - bU}. Hasil = ${ans}.`
                : `3. Kurangi satuan di tangan kanan: ${aU} − ${bU} = ${aU - bU}. Hasil = ${ans}.`,
            ],
        memoryTrick: smallPaud
          ? 'Trik Pengurangan PAUD: hitung mundur sambil menutup jari! Ingat saat turun dari 5 ke 4, jempol ditutup lalu 4 jari kecil dibuka.'
          : 'Trik Pinjam Jarimatika: Jika satuan kanan TIDAK CUKUP dikurangi, jangan pernah dibalik! Langsung pinjam 1 jari kiri (+10 ke kanan), lalu kurangi seperti biasa.',
        exampleSimilar: smallPaud
          ? 'Contoh serupa: 7 − 3 → buka 7 (jempol + 2), tutup 2 jadi 5 (jempol), tutup jempol & buka 4 jadi 4 → hasil 4.'
          : 'Contoh serupa: 42 − 18 → puluhan 40−10=30; karena 2 < 8 pinjam 10 jadi 20 di kiri dan 12−8=4 di kanan → 24.',
      };
    }

    case 'multiplication': {
      const fA = a - 5;
      const fB = b - 5;
      const uA = 10 - a;
      const uB = 10 - b;
      const tens = (fA + fB) * 10;
      const ones = uA * uB;
      let diag = `Untuk ${a} × ${b}, lipat jari sebanyak selisih dari 5 (${fA} di kiri, ${fB} di kanan).`;
      if (!isCorrect && chosenNum !== null) {
        if (chosenNum === a + b) {
          diag = `Kamu menjumlahkan ${a} + ${b} = ${a + b}, padahal soal meminta PERKALIAN ${a} × ${b}.`;
        } else if (chosenNum === tens + fA * fB) {
          diag = `Kamu mengalikan jari yang TERLIPAT (${fA} × ${fB}), padahal aturan 6–10 mengalikan jari yang BERDIRI (${uA} × ${uB} = ${ones}) sebagai satuan!`;
        } else if (Math.abs(chosenNum - solution.result) === 10) {
          diag = `Selisihmu tepat 10! Jumlah jari terlipat adalah ${fA} + ${fB} = ${fA + fB} puluhan (${tens})${ones >= 10 ? `, ditambah 10 dari satuan ${ones}` : ''}.`;
        } else {
          diag = `Cek ulang dua bagian: Puluhan = (${fA} + ${fB}) × 10 = ${tens}, dan Satuan = (${uA} × ${uB}) = ${ones}, sehingga ${tens} + ${ones} = ${ans}.`;
        }
      }
      return {
        headline: isCorrect
          ? `Tepat! ${a} × ${b} = ${ans}`
          : `Jawabanmu (${chosenText}) belum tepat — hasil ${a} × ${b} adalah ${ans}`,
        diagnosis: diag,
        detailedBreakdown: [
          `1. Lipat jari kiri ${a} − 5 = ${fA} jari (berdiri ${uA}); lipat jari kanan ${b} − 5 = ${fB} jari (berdiri ${uB}).`,
          `2. Jari terlipat dijumlahkan sebagai puluhan: (${fA} + ${fB}) × 10 = ${tens}.`,
          `3. Jari berdiri dikalikan sebagai satuan: ${uA} × ${uB} = ${ones}.`,
          `4. Gabungkan keduanya: ${tens} + ${ones} = ${ans}.`,
        ],
        memoryTrick:
          'Trik 3 Langkah Kali 6–10: (1) Lipat = Angka − 5 | (2) Terlipat DIJUMLAH × 10 | (3) Berdiri DIKALI jadi satuan.',
        exampleSimilar: `Contoh serupa: 7 × 8 → lipat 2 & 3 (50), berdiri 3 × 2 (6) → 56.`,
      };
    }

    case 'multiplication_11_15': {
      const fA = a - 10;
      const fB = b - 10;
      const tens = (fA + fB) * 10;
      const ones = fA * fB;
      let diag = `Perkalian belasan ${a} × ${b} memakai nilai dasar 100 ditambah puluhan dan satuan dari jari terlipat.`;
      if (!isCorrect && chosenNum !== null) {
        if (chosenNum === solution.result - 100) {
          diag = `Hitunganmu tepat untuk puluhan dan satuannya (${tens + ones}), tapi kamu LUPA menambahkan angka simpanan dasar 100!`;
        } else if (chosenNum === 100 + tens + (15 - a) * (15 - b)) {
          diag = `Untuk rentang 11–15, yang dikalikan sebagai satuan adalah jari yang TERLIPAT (${fA} × ${fB} = ${ones}), bukan jari yang berdiri.`;
        }
      }
      return {
        headline: isCorrect
          ? `Hebat! ${a} × ${b} = ${ans}`
          : `Jawabanmu (${chosenText}) belum pas — hasil ${a} × ${b} adalah ${ans}`,
        diagnosis: diag,
        detailedBreakdown: [
          `1. Simpan angka dasar 100 di ingatan.`,
          `2. Lipat ${a} − 10 = ${fA} jari kiri dan ${b} − 10 = ${fB} jari kanan.`,
          `3. Puluhan = (${fA} + ${fB}) × 10 = ${tens}; Satuan = ${fA} × ${fB} = ${ones}.`,
          `4. Total = 100 + ${tens} + ${ones} = ${ans}.`,
        ],
        memoryTrick:
          'Trik Belasan 11–15: Selalu kunci 100 di kepala! Lipat (angka − 10) jari, lalu semua jari terlipat DIJUMLAH jadi puluhan dan DIKALI jadi satuan.',
        exampleSimilar: `Contoh serupa: 12 × 13 → simpan 100, lipat 2 & 3 → puluhan 50, satuan 6 → 156.`,
      };
    }

    case 'multiplication_16_20': {
      const fA = a - 15;
      const fB = b - 15;
      const uA = 20 - a;
      const uB = 20 - b;
      const twenties = (fA + fB) * 20;
      const ones = uA * uB;
      let diag = `Rentang 16–20 memakai dasar 200 dengan nilai tiap jari terlipat = 20.`;
      if (!isCorrect && chosenNum !== null) {
        if (chosenNum === solution.result - 200) {
          diag = `Kamu lupa menambahkan simpanan dasar 200 di awal perhitungan!`;
        } else if (chosenNum === 200 + (fA + fB) * 10 + ones) {
          diag = `Hati-hati! Untuk 16–20, tiap jari terlipat bernilai 20 (bukan 10). Jadi (${fA} + ${fB}) × 20 = ${twenties}.`;
        }
      }
      return {
        headline: isCorrect
          ? `Luar biasa! ${a} × ${b} = ${ans}`
          : `Jawabanmu (${chosenText}) belum tepat — hasil ${a} × ${b} adalah ${ans}`,
        diagnosis: diag,
        detailedBreakdown: [
          `1. Simpan angka dasar 200 di ingatan.`,
          `2. Lipat ${a} − 15 = ${fA} jari kiri (berdiri ${uA}) dan ${b} − 15 = ${fB} jari kanan (berdiri ${uB}).`,
          `3. Nilai jari terlipat = (${fA} + ${fB}) × 20 = ${twenties}.`,
          `4. Nilai jari berdiri = ${uA} × ${uB} = ${ones}. Total = 200 + ${twenties} + ${ones} = ${ans}.`,
        ],
        memoryTrick:
          'Trik 16–20: Kunci 200 di kepala! Lipat (angka − 15) × 20 + (jari berdiri kiri × kanan).',
        exampleSimilar: `Contoh serupa: 16 × 17 → 200 + (1+2)×20 + (4×3) = 200 + 60 + 12 = 272.`,
      };
    }

    case 'division': {
      const q = solution.result;
      return {
        headline: isCorrect
          ? `Tepat! ${a} ÷ ${b} = ${ans}`
          : `Jawabanmu (${chosenText}) belum tepat — hasil ${a} ÷ ${b} adalah ${ans}`,
        diagnosis: isCorrect
          ? `Pembagian ${a} ÷ ${b} berpasangan dengan ${b} × ${q} = ${a}.`
          : `Ingat pembagian adalah kebalikan perkalian: cari bilangan yang jika dikalikan ${b} tepat menghasilkan ${a}, yaitu ${q}, karena ${b} × ${q} = ${a}.`,
        detailedBreakdown: [
          `1. Pegang pembagi ${b} di tangan kanan dengan melipat ${b - 5} jari (berdiri ${10 - b}).`,
          `2. Coba pasangan di tangan kiri: saat melipat ${q - 5} jari (angka ${q}), berdiri ${10 - q} jari.`,
          `3. Cek hasil kali jari: (${q - 5} + ${b - 5}) × 10 + (${10 - q} × ${10 - b}) = ${a}. Jadi jawabannya ${q}.`,
        ],
        memoryTrick:
          'Trik Pembagian Jarimatika: Gunakan perkiraan puluhan! Karena angka hasil ada di 6–10, cek angka mana yang jika dikalikan pembagi satuannya cocok dengan angka terakhir soal.',
        exampleSimilar: `Contoh serupa: 56 ÷ 7 → cari 7 × ? = 56 → hasilnya 8.`,
      };
    }

    case 'kpk_fpb': {
      const mode = variant === 'fpb' ? 'FPB' : 'KPK';
      const isSwapped =
        !isCorrect &&
        chosenNum !== null &&
        ((mode === 'KPK' && chosenNum < Math.max(a, b)) ||
          (mode === 'FPB' && chosenNum > Math.min(a, b)));
      return {
        headline: isCorrect
          ? `Benar! ${mode}(${a}, ${b}) = ${ans}`
          : `Jawabanmu (${chosenText}) belum tepat — ${mode}(${a}, ${b}) adalah ${ans}`,
        diagnosis: isSwapped
          ? `Kamu tertukar antara KPK dan FPB! ${mode === 'KPK' ? `Nilai KPK adalah kelipatan (≥ ${Math.max(a, b)}), bukan pembagi kecil.` : `Nilai FPB adalah faktor pembagi bersama (≤ ${Math.min(a, b)}), bukan kelipatan besar.`}`
          : mode === 'KPK'
            ? `KPK(${a}, ${b}) adalah bilangan positif terkecil yang habis dibagi ${a} sekaligus habis dibagi ${b}, yaitu ${ans}.`
            : `FPB(${a}, ${b}) adalah pembagi terbesar yang sama-sama habis membagi ${a} dan ${b}, yaitu ${ans}.`,
        detailedBreakdown:
          mode === 'KPK'
            ? [
                `1. Tulis kelipatan ${a} yaitu ${a}, ${a * 2}, ${a * 3}, ${a * 4}...`,
                `2. Tulis kelipatan ${b} yaitu ${b}, ${b * 2}, ${b * 3}, ${b * 4}...`,
                `3. Angka terkecil yang muncul di kedua daftar adalah ${ans}.`,
              ]
            : [
                `1. Cari pembagi (faktor) dari ${a} dan ${b}.`,
                `2. Pilih bilangan pembagi yang sama di keduanya.`,
                `3. Pembagi bersama terbesar yang habis membagi ${a} dan ${b} adalah ${ans}.`,
              ],
        memoryTrick:
          'Trik KPK vs FPB: KPK = Kelipatan Paling Kecil (hasilnya besar/≥ soal). FPB = Faktor Pembagi Besar (hasilnya kecil/≤ soal).',
        exampleSimilar: `Contoh serupa: untuk 4 dan 6 → FPB = 2 (pembagi), KPK = 12 (kelipatan pertama sama).`,
      };
    }

    case 'fraction_percent': {
      const pct = a * 10;
      return {
        headline: isCorrect
          ? `Tepat! ${pct}% dari ${b} = ${ans}`
          : `Jawabanmu (${chosenText}) belum pas — ${pct}% dari ${b} adalah ${ans}`,
        diagnosis: !isCorrect && chosenNum !== null && (chosenNum === solution.result * 10 || chosenNum === solution.result / 10)
          ? `Angka dasarnya benar, tetapi letak nolnya bergeser! Karena "persen" berarti per 100 (/100), coret dua angka nol: (${pct} × ${b}) ÷ 100 = ${ans}.`
          : `Untuk menghitung ${pct}% dari ${b}, cukup kalikan angka puluhannya (${a} × ${b / 10}) = ${ans}.`,
        detailedBreakdown: [
          `1. Ubah ${pct}% menjadi pecahan per sepuluh: ${a}/10.`,
          `2. Ambil angka puluhan dari ${b}, yaitu ${b / 10}.`,
          `3. Kalikan kedua jari: ${a} × ${b / 10} = ${ans}.`,
        ],
        memoryTrick:
          'Trik Persen 10-an: Coret dua nol dari (% × bilangan)! Contoh: 30% × 40 → coret dua nol → tinggal 3 × 4 = 12!',
        exampleSimilar: `Contoh serupa: 40% dari 70 → coret dua nol → 4 × 7 = 28.`,
      };
    }

    case 'angle_classify': {
      return {
        headline: isCorrect
          ? `Tepat! Sudut ${a}° adalah ${ans}`
          : `Jawabanmu (${chosenText}) belum tepat — ${a}° termasuk ${ans}`,
        diagnosis: isCorrect
          ? `Sudut ${a}° tepat diklasifikasikan terhadap patokan siku-siku 90° dan garis lurus 180°.`
          : `Bandingkan besar sudut ${a}° dengan sudut siku-siku (90°, seperti huruf L antara jempol dan telunjuk).`,
        detailedBreakdown: [
          `1. Patokan siku-siku = tepat 90°.`,
          a < 90
            ? `2. Karena ${a}° lebih kecil dari 90° (bukaan jari sempit), disebut Sudut Lancip.`
            : a === 90
              ? `2. Karena tepat 90° (tegak lurus membentuk huruf L), disebut Sudut Siku-siku.`
              : a < 180
                ? `2. Karena ${a}° lebih besar dari 90° namun belum mencapai garis lurus 180°, disebut Sudut Tumpul.`
                : `2. Karena tepat 180° membentuk garis lurus mendatar, disebut Sudut Lurus.`,
        ],
        memoryTrick:
          'Trik 4 Sudut Pakai Jari: Bentuk huruf L (jempol + telunjuk) = Siku-siku 90° | Lebih rapat = Lancip (<90°) | Lebih lebar = Tumpul (90°–180°) | Lurus datar = Lurus (180°).',
        exampleSimilar: `Contoh serupa: 45° → Lancip, 90° → Siku-siku, 135° → Tumpul, 180° → Lurus.`,
      };
    }

    case 'integers': {
      const opStr = variant === 'sub' ? '−' : '+';
      const bStr = b < 0 ? `(${b})` : `${b}`;
      let diag = `Pada ${a} ${opStr} ${bStr}, tangan kanan mewakili nilai positif (+) dan tangan kiri mewakili nilai negatif (−).`;
      if (!isCorrect && chosenNum !== null) {
        if (chosenNum === -solution.result) {
          diag = `Angkanya (${Math.abs(solution.result)}) sudah benar, namun TANDANYA terbalik! Karena sisi ${solution.result >= 0 ? 'positif (kanan)' : 'negatif (kiri)'} lebih besar, hasilnya ${ans}.`;
        } else if (variant === 'sub' && b < 0 && chosenNum === a + b) {
          diag = `Ingat aturan tanda bertemu tanda: mengurangkan bilangan negatif (${a} − (${b})) sama dengan MENAMBAHKAN (${a} + ${Math.abs(b)} = ${ans})!`;
        }
      }
      return {
        headline: isCorrect
          ? `Benar! ${a} ${opStr} ${bStr} = ${ans}`
          : `Jawabanmu (${chosenText}) belum tepat — ${a} ${opStr} ${bStr} = ${ans}`,
        diagnosis: diag,
        detailedBreakdown: [
          `1. Mulai dari ${a}: ${a < 0 ? `buka ${Math.abs(a)} jari KIRI (negatif)` : `buka ${a} jari KANAN (positif)`}.`,
          variant === 'sub' && b < 0
            ? `2. Karena dikurangi ${bStr}, ubah tanda menjadi +${Math.abs(b)} (tambah di sisi positif).`
            : `2. Operasi ${opStr} ${bStr} menggabungkan nilai positif dan negatif secara berpasangan.`,
          `3. Sisa jari yang tidak berpasangan menunjukkan hasil akhir: ${ans}.`,
        ],
        memoryTrick:
          'Trik Bilangan Bulat: Kanan = Untung (+), Kiri = Utang (−). Jika tanda kurang bertemu bilangan negatif `− (−)`, ubah langsung jadi `+`!',
        exampleSimilar: `Contoh serupa: −6 + 4 = −2 (utang 6 dibayar 4, sisa utang 2); 3 − (−2) = 3 + 2 = 5.`,
      };
    }

    case 'power_root': {
      if (variant === 'root') {
        const sq = a * a;
        return {
          headline: isCorrect
            ? `Tepat! √${sq} = ${ans}`
            : `Jawabanmu (${chosenText}) belum tepat — √${sq} adalah ${ans}`,
          diagnosis: !isCorrect && chosenNum === sq / 2
            ? `Akar kuadrat √${sq} BUKAN dibagi 2 (${sq} ÷ 2), melainkan mencari bilangan yang jika dikalikan dirinya sendiri hasilnya ${sq}, yaitu ${a} (${a} × ${a} = ${sq})!`
            : `Cari bilangan kembar (x × x) yang hasilnya tepat ${sq}: karena ${a} × ${a} = ${sq}, maka √${sq} = ${a}.`,
          detailedBreakdown: [
            `1. Perhatikan angka soal di dalam akar: ${sq}.`,
            `2. Uji perkalian angka kembar dengan jari Jarimatika: ${a} × ${a} = ${sq}.`,
            `3. Jadi nilai √${sq} = ${a}.`,
          ],
          memoryTrick:
            'Trik Akar Kuadrat: Lihat angka terakhir soal! Akhiran 4 → kembar 2 atau 8; akhiran 9 → 3 atau 7; akhiran 6 → 4 atau 6; akhiran 5 → pasti 5.',
          exampleSimilar: `Contoh serupa: √64 → kembar 8 × 8 = 64 → jawabannya 8.`,
        };
      }
      return {
        headline: isCorrect
          ? `Tepat! ${a}² = ${ans}`
          : `Jawabanmu (${chosenText}) belum tepat — ${a}² adalah ${ans}`,
        diagnosis: !isCorrect && chosenNum === a * 2
          ? `Hati-hati! ${a}² (kuadrat) berarti ${a} dikalikan DIRINYA SENDIRI (${a} × ${a} = ${ans}), BUKAN ${a} × 2 = ${a * 2}!`
          : `Hitung ${a}² dengan memasangkan jari kembar ${a} di tangan kiri dan ${a} di tangan kanan (${a} × ${a} = ${ans}).`,
        detailedBreakdown: [
          `1. Pangkat dua artinya perkalian kembar: ${a}² = ${a} × ${a}.`,
          `2. Gunakan formasi Jarimatika ${a >= 11 ? 'belasan 11–15 (dasar 100)' : '6–10'} dengan jari kembar.`,
          `3. Hasil akhir adalah ${ans}.`,
        ],
        memoryTrick:
          'Trik Kuadrat: `n²` = `n × n` (dua tangan sama angkanya!), JANGAN pernah dikali 2! Untuk kuadrat belasan 11–15, selalu tambah dasar 100.',
        exampleSimilar: `Contoh serupa: 12² = 12 × 12 → simpan 100 + (2+2)×10 + (2×2) = 144.`,
      };
    }

    case 'linear_algebra': {
      const x = solution.result;
      const c = a * x + b;
      const rhs = c - b;
      let diag = `Untuk mencari x dari ${a}x + ${b} = ${c}, pindahkan +${b} ke kanan dulu lalu bagi dengan ${a}.`;
      if (!isCorrect && chosenNum !== null) {
        if (chosenNum === Math.round((c + b) / a)) {
          diag = `Tanda +${b} saat pindah melewati "=" HARUS berubah menjadi −${b} (${c} − ${b} = ${rhs}), bukan ditambah ${b}!`;
        } else if (chosenNum === rhs) {
          diag = `Kamu baru menyelesaikan tahap pindah ruas (${c} − ${b} = ${rhs}). Langkah terakhir jangan lupa dibagi koefisien ${a}: ${rhs} ÷ ${a} = ${x}!`;
        }
      }
      return {
        headline: isCorrect
          ? `Benar! Nilai x = ${x}`
          : `Jawabanmu (${chosenText}) belum tepat — nilai x yang benar adalah ${x}`,
        diagnosis: diag,
        detailedBreakdown: [
          `1. Persamaan awal: ${a}x + ${b} = ${c}.`,
          `2. Pindahkan +${b} ke ruas kanan (tanda berbalik jadi kurang): ${a}x = ${c} − ${b} = ${rhs}.`,
          `3. Bagi dengan koefisien x (${a}): x = ${rhs} ÷ ${a} = ${x}.`,
        ],
        memoryTrick:
          'Trik Aljabar Linear: Pindah ruas = Ganti Tanda (+ jadi −, × jadi ÷). Bersihkan angka sendirian dulu, baru bagi angka di depan huruf x!',
        exampleSimilar: `Contoh serupa: 3x + 4 = 19 → 3x = 19 − 4 = 15 → x = 15 ÷ 3 = 5.`,
      };
    }

    case 'angle_geometry': {
      const isSup = variant === 'suplemen';
      const total = isSup ? 180 : 90;
      const wrongBase = isSup ? 90 : 180;
      return {
        headline: isCorrect
          ? `Tepat! ${isSup ? 'Pelurus' : 'Penyiku'} ${a}° = ${ans}°`
          : `Jawabanmu (${chosenText}) belum tepat — jawabannya adalah ${ans}°`,
        diagnosis:
          !isCorrect && chosenNum !== null && chosenNum === Math.abs(wrongBase - a)
            ? `Kamu tertukar patokannya! ${isSup ? 'Sudut Berpelurus (Suplemen) totalnya 180°' : 'Sudut Berpenyiku (Komplemen) totalnya 90°'}, bukan ${wrongBase}°.`
            : `${isSup ? 'Sudut berpelurus membentuk garis lurus 180°' : 'Sudut berpenyiku membentuk sudut siku-siku 90°'}, sehingga pasangannya = ${total}° − ${a}° = ${ans}°.`,
        detailedBreakdown: [
          `1. Tentukan total sudut pasangan: ${isSup ? 'Pelurus = 180°' : 'Penyiku = 90°'}.`,
          `2. Kurangkan dengan sudut soal: ${total}° − ${a}° = ${ans}°.`,
        ],
        memoryTrick:
          'Trik Penyiku vs Pelurus: "Siku-Siku" = 90° (Penyiku), "Garis Lurus" = 180° (Pelurus). Selalu kurangi angka patokan itu dengan sudut soal.',
        exampleSimilar: `Contoh serupa: Penyiku 30° = 90° − 30° = 60°; Pelurus 120° = 180° − 120° = 60°.`,
      };
    }

    case 'trig_finger': {
      const fn = variant === 'cos' ? 'cos' : variant === 'tan' ? 'tan' : 'sin';
      const angleMap: Record<number, { below: number; above: number; label: string }> = {
        0: { below: 0, above: 4, label: 'kelingking (0°)' },
        30: { below: 1, above: 3, label: 'jari manis (30°)' },
        45: { below: 2, above: 2, label: 'jari tengah (45°)' },
        60: { below: 3, above: 1, label: 'telunjuk (60°)' },
        90: { below: 4, above: 0, label: 'ibu jari (90°)' },
      };
      const info = angleMap[a] ?? angleMap[30];
      return {
        headline: isCorrect
          ? `Tepat! ${fn} ${a}° = ${ans}`
          : `Jawabanmu (${chosenText}) belum tepat — ${fn} ${a}° = ${ans}`,
        diagnosis: isCorrect
          ? `Pada jari ${info.label}, terdapat ${info.below} jari bawah dan ${info.above} jari atas.`
          : fn === 'sin'
            ? `Hati-hati terbalik antara sin dan cos! Saat menekuk ${info.label}, nilai SINUS menghitung jumlah jari di BAWAH (${info.below} jari) ke rumus ½√${info.below} = ${ans}.`
            : fn === 'cos'
              ? `Saat menekuk ${info.label}, nilai KOSINUS menghitung jumlah jari di ATAS arah ibu jari (${info.above} jari) ke rumus ½√${info.above} = ${ans}, bukan jari bawah.`
              : `Untuk TANGEN, bagikan akar jari bawah dengan akar jari atas: √${info.below} ÷ √${info.above} = ${ans}.`,
        detailedBreakdown: [
          `1. Urutkan 5 jari kiri: kelingking 0°, manis 30°, tengah 45°, telunjuk 60°, jempol 90°.`,
          `2. Tekuk ${info.label}: tersisa ${info.below} jari di bawah dan ${info.above} jari di atas.`,
          fn === 'sin'
            ? `3. Rumus Sinus = ½√(jari bawah) = ½√${info.below} = ${ans}.`
            : fn === 'cos'
              ? `3. Rumus Kosinus = ½√(jari atas) = ½√${info.above} = ${ans}.`
              : `3. Rumus Tangen = √(jari bawah) ÷ √(jari atas) = √${info.below} ÷ √${info.above} = ${ans}.`,
        ],
        memoryTrick:
          'Trik 5 Jari Trigonometri: Urutkan Kelingking (0°) sampai Jempol (90°). Ingat singkatan: SIN = BAWAH (½√bawah), COS = ATAS (½√atas), TAN = √bawah ÷ √atas.',
        exampleSimilar: `Contoh serupa: sin 30° = ½√1 = ½, sedangkan cos 30° = ½√3.`,
      };
    }

    case 'exponent_log': {
      const n = Math.max(1, Math.min(6, a));
      const val = Math.pow(2, n);
      const sup = toSuperscript(n);
      if (variant === 'log2') {
        return {
          headline: isCorrect
            ? `Tepat! ²log(${val}) = ${n}`
            : `Jawabanmu (${chosenText}) belum tepat — ²log(${val}) adalah ${n}`,
          diagnosis: !isCorrect && chosenNum === val / 2
            ? `Logaritma ²log(${val}) BUKAN membagi ${val} dengan 2! Logaritma mencari PANGKAT berapa dari 2 agar menjadi ${val} (2 × 2... = ${val}), yaitu ${n}.`
            : `Hitung berapa kali angka 2 dikalikan berulang hingga mencapai ${val}: hasilnya tepat ${n} kali (2${sup} = ${val}).`,
          detailedBreakdown: [
            `1. Mulai dari perkalian 2 dengan membuka jari satu per satu: 2 (1 jari), 4 (2 jari), 8 (3 jari)...`,
            `2. Teruskan hingga mencapai ${val}: berhenti di jari ke-${n} karena 2${sup} = ${val}.`,
            `3. Jadi ²log(${val}) = ${n}.`,
          ],
          memoryTrick:
            'Trik Tangga Basis 2: Hafalkan 6 jari basis 2 → 2, 4, 8, 16, 32, 64! Begitu lihat ²log(32), hitung tangganya: 2-4-8-16-32 = 5 jari → jawabannya 5.',
          exampleSimilar: `Contoh serupa: ²log(8) = 3 karena 2 × 2 × 2 = 8 (3 jari).`,
        };
      }
      return {
        headline: isCorrect
          ? `Benar! 2${sup} = ${val}`
          : `Jawabanmu (${chosenText}) belum tepat — 2${sup} adalah ${val}`,
        diagnosis: !isCorrect && chosenNum === 2 * n
          ? `Hati-hati! 2${sup} adalah perkalian berulang 2 sebanyak ${n} kali, BUKAN 2 × ${n} = ${2 * n}!`
          : `Buka ${n} jari dan kalikan 2 berturut-turut untuk tiap jari: hasilnya adalah ${val}.`,
        detailedBreakdown: [
          `1. Pangkat ${n} berarti mengalikan angka 2 sebanyak ${n} kali berturut-turut.`,
          `2. Naikkan nilai tiap jari bertahap mulai dari ${Array.from({ length: n }, (_, i) => Math.pow(2, i + 1)).join(' → ')}.`,
          `3. Hasil akhir 2${sup} = ${val}.`,
        ],
        memoryTrick:
          'Trik Pangkat 2: Setiap membuka 1 jari baru, kalikan nilai sebelumnya dengan 2, yaitu barisan 2 → 4 → 8 → 16 → 32 → 64. Jangan pernah kali 2 dengan pangkatnya!',
        exampleSimilar: `Contoh serupa: 2⁴ = 2 × 2 × 2 × 2 = 16 (4 jari).`,
      };
    }

    case 'calculus_derivative': {
      const origTerm = formatTerm(a, b, false);
      const newCoeff = a * b;
      const newPow = b - 1;
      let diag = `Untuk turunan f(x) = ${origTerm}, kalikan koefisien dengan pangkat (${a} × ${b} = ${newCoeff}), lalu turunkan pangkat satu tingkat (${b} − 1 = ${newPow}).`;
      if (!isCorrect) {
        if (chosenText === formatTerm(a + b, newPow, false)) {
          diag = `Kamu menjumlahkan koefisien dan pangkat (${a} + ${b} = ${a + b}), padahal aturan turunan MENGALIKAN (${a} × ${b} = ${newCoeff})!`;
        } else if (chosenText === formatTerm(newCoeff, b, false)) {
          diag = `Koefisien depan (${newCoeff}) sudah tepat, namun kamu LUPA menurunkan pangkat satu tingkat dari ${b} menjadi ${newPow}!`;
        } else if (chosenText === formatTerm(a, newPow, false)) {
          diag = `Pangkat (${newPow}) sudah turun benar, namun koefisien depan harus dikalikan pangkat awal: ${a} × ${b} = ${newCoeff}!`;
        }
      }
      return {
        headline: isCorrect
          ? `Benar! f'(x) = ${ans}`
          : `Jawabanmu (${chosenText}) belum tepat — turunan yang benar adalah f'(x) = ${ans}`,
        diagnosis: diag,
        detailedBreakdown: [
          `1. Identifikasi awal: Tangan Kiri = pangkat ${b}, Tangan Kanan = koefisien ${a} dari f(x) = ${origTerm}.`,
          `2. Turunkan pangkat satu tingkat (lipat 1 jari kiri): ${b} − 1 = ${newPow}.`,
          `3. Kalikan koefisien awal dengan pangkat awal: ${a} × ${b} = ${newCoeff}.`,
          `4. Gabungkan hasilnya menjadi f'(x) = ${ans}.`,
        ],
        memoryTrick:
          'Mantra Jari Turunan (f\'(x)): "Kalikan ke depan (a × n), lalu LIPAT 1 jari pangkat (n − 1)".',
        exampleSimilar: `Contoh serupa: f(x) = 4x³ → kalikan 4×3=12, turunkan pangkat 3−1=2 → f'(x) = 12x².`,
      };
    }

    case 'calculus_integral': {
      const newPow = b + 1;
      const k = a * newPow;
      const integrand = formatTerm(k, b, false);
      let diag = `Pada ∫ ${integrand} dx, naikkan pangkat satu tingkat (${b} + 1 = ${newPow}), lalu bagi koefisien (${k} ÷ ${newPow} = ${a}) dan tambah + C.`;
      if (!isCorrect) {
        if (chosenText === `${formatTerm(k, newPow, true)} + C`) {
          diag = `Pangkat sudah naik tepat menjadi ${newPow}, tetapi kamu LUPA membagi koefisien ${k} dengan pangkat baru (${k} ÷ ${newPow} = ${a})!`;
        } else if (chosenText === `${formatTerm(a, b, true)} + C`) {
          diag = `Pada integral, pangkat harus NAIK satu tingkat (${b} + 1 = ${newPow}), bukan tetap di ${b}!`;
        }
      }
      return {
        headline: isCorrect
          ? `Tepat! ∫ ${integrand} dx = ${ans}`
          : `Jawabanmu (${chosenText}) belum tepat — hasil integral adalah ${ans}`,
        diagnosis: diag,
        detailedBreakdown: [
          `1. Identifikasi soal: ∫ ${integrand} dx memiliki koefisien ${k} dan pangkat awal ${b}.`,
          `2. Naikkan pangkat satu tingkat (buka 1 jari kiri): ${b} + 1 = ${newPow}.`,
          `3. Bagi koefisien soal dengan pangkat baru: ${k} ÷ ${newPow} = ${a}.`,
          `4. Tambahkan konstanta + C sehingga menjadi ${ans}.`,
        ],
        memoryTrick:
          'Mantra Jari Integral: Kebalikan turunan! "BUKA 1 jari pangkat (n + 1), lalu BAGI koefisien dengan pangkat baru itu, dan akhiri dengan + C".',
        exampleSimilar: `Contoh serupa: ∫ 9x² dx → pangkat naik 2+1=3, koefisien 9÷3=3 → 3x³ + C.`,
      };
    }

    default:
      return {
        headline: isCorrect
          ? `Benar! Jawabannya adalah ${ans}`
          : `Jawabanmu (${chosenText}) belum tepat — jawaban yang benar adalah ${ans}`,
        diagnosis: `Bandingkan hasil akhirmu dengan langkah pergerakan jari dari awal hingga akhir di bawah ini.`,
        detailedBreakdown: solution.steps.map((s, idx) => `${idx + 1}. ${s.text}`),
        memoryTrick:
          'Trik Jarimatika: Selalu mulai dari posisi awal yang tenang, tentukan peran Tangan Kiri (puluhan/pangkat) dan Tangan Kanan (satuan/koefisien).',
        exampleSimilar: 'Ulangi animasi langkah demi langkah untuk memantapkan pola gerakan jari.',
      };
  }
}
