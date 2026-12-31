import { buildProsodySegments } from './prosodyAgent';
import { getMethodStudioClip } from './curriculumAgent';
import { buildMistakeAnalysis } from './mistakeCoach';
import type { AgentContext, DiagnosticReport, NaturalNarration } from './types';

function fingerNames(up: [boolean, boolean, boolean, boolean, boolean]): string {
  const names = ['ibu jari', 'telunjuk', 'jari tengah', 'jari manis', 'kelingking'];
  const active = names.filter((_, i) => up[i]);
  if (active.length === 0) return 'semua jari tertutup';
  if (active.length === 5) return 'semua lima jari terbuka';
  if (active.length === 1) return active[0];
  return `${active.slice(0, -1).join(', ')} dan ${active[active.length - 1]}`;
}

export function buildTutorStepNarration(
  ctx: AgentContext,
  diag: DiagnosticReport,
  pace: 'slow' | 'calm' | 'normal' = 'calm',
): NaturalNarration {
  const isFirst = ctx.stepIndex === 0;
  const isLast = ctx.stepIndex >= ctx.solution.steps.length - 1;
  const isPaud = ctx.levelId === 'paud';
  const stepNum = ctx.stepIndex + 1;

  let prefix = `Langkah ${stepNum}. `;
  if (isFirst) {
    prefix = isPaud
      ? `Yuk pelan-pelan lihat jari tangan kita bersama. Langkah ${stepNum}. `
      : `Langkah ${stepNum}. `;
  } else if (isLast) {
    prefix = isPaud ? `Nah, langkah terakhir. ` : `Langkah terakhir, langkah ${stepNum}. `;
  } else if (ctx.opId === 'counting') {
    prefix = '';
  }

  const { text } = ctx.step;
  const fullText = `${prefix}${text}`.trim();
  const segments = buildProsodySegments(fullText, pace, diag.pace);

  return {
    speaker: 'raka',
    displayText: fullText,
    segments,
    traces: [
      {
        role: 'curriculum',
        label: 'Agen Kurikulum',
        summary: `Jenjang ${ctx.levelName} · tempo ${diag.pace === 'gentle' ? 'ekstra lembut' : diag.pace === 'challenging' ? 'tangkas' : 'tenang'}`,
      },
      {
        role: 'tutor',
        label: 'Kak Raka · Tutor 3D',
        summary: `Langkah ${ctx.stepIndex + 1}/${ctx.solution.steps.length} (${ctx.opId})`,
      },
      {
        role: 'prosody',
        label: 'Agen Prosodi',
        summary: `${segments.length} jeda napas terkalibrasi`,
      },
    ],
  };
}

export function answerTechnicalQuestion(
  question: string,
  ctx: AgentContext,
  diag: DiagnosticReport,
): { text: string; studioClip?: string } {
  const q = question.toLowerCase();
  const { a, b } = ctx.problem;
  const { left, right } = ctx.step;

  if (q.includes('aturan') || q.includes('dasar') || q.includes('konsep')) {
    if (ctx.problem.templateKind === 'limit_poly') {
      return {
        text: 'Pada limit fungsi polinomial, substitusi langsung nilai x ke dalam bentuk b kali x ditambah c. Tangan kanan memegang pendekatan x, tangan kiri memegang koefisien b, lalu hasilnya ditampilkan dalam puluhan kiri dan satuan kanan.',
        studioClip: getMethodStudioClip(ctx.opId),
      };
    }
    if (ctx.problem.templateKind === 'factorial_perm') {
      return {
        text: 'Untuk faktorial n!, buka n jari di tangan kanan untuk menghitung mundur perkalian dari n sampai satu, lalu tampilkan hasilnya sebagai puluhan di tangan kiri dan satuan di tangan kanan.',
        studioClip: getMethodStudioClip(ctx.opId),
      };
    }
    if (ctx.problem.templateKind === 'arith_seq') {
      return {
        text: 'Pada barisan aritmatika, suku ke-n dihitung dari suku awal a ditambah n kurang satu kali beda b. Setelah ketemu jumlah lompatannya, tampilkan hasil akhir di puluhan kiri dan satuan kanan.',
        studioClip: getMethodStudioClip(ctx.opId),
      };
    }
    if (ctx.problem.templateKind === 'radian_deg') {
      return {
        text: 'Kunci konversi radian ke derajat adalah pi radian sama dengan seratus delapan puluh derajat. Bagi seratus delapan puluh derajat dengan penyebutnya, lalu tunjukkan hasilnya di kedua tangan.',
        studioClip: getMethodStudioClip(ctx.opId),
      };
    }
    if (ctx.problem.templateKind === 'percent_discount') {
      return {
        text: 'Pada aritmatika sosial diskon sepuluh jari, tiap jari bernilai sepuluh persen. Hitung potongan dengan mengalikan jari diskon dan puluhan harga, lalu kurangi dari harga awal.',
        studioClip: getMethodStudioClip(ctx.opId),
      };
    }
    if (ctx.opId === 'trig_finger') {
      return {
        text: 'Untuk trik lima jari trigonometri, urutkan jari kiri dari kelingking nol derajat, manis tiga puluh, tengah empat puluh lima, telunjuk enam puluh, hingga ibu jari sembilan puluh derajat. Tekuk jari sudutnya: jari di bawah untuk sinus, dan jari di atas untuk kosinus dengan rumus setengah akar n.',
        studioClip: '/audio/raka-method-trig.mp3',
      };
    }
    if (ctx.opId === 'calculus_derivative' || ctx.opId === 'calculus_integral') {
      return {
        text:
          ctx.opId === 'calculus_derivative'
            ? 'Pada turunan polinomial, tangan kiri mewakili pangkat dan tangan kanan koefisien. Kalikan koefisien dengan pangkatnya, lalu turunkan pangkatnya sebanyak satu.'
            : 'Pada integral polinomial, tangan kiri menaikkan pangkat sebanyak satu, lalu tangan kanan membagi koefisien awal dengan pangkat baru itu, dan tambahkan konstanta C.',
        studioClip: '/audio/raka-method-calculus.mp3',
      };
    }
    if (ctx.opId === 'exponent_log') {
      return {
        text: 'Untuk pangkat dua dan logaritma basis dua, setiap satu jari yang dibuka menggandakan nilainya menjadi dua kali lipat: dua, empat, delapan, enam belas, tiga puluh dua, hingga enam puluh empat.',
        studioClip: getMethodStudioClip(ctx.opId),
      };
    }
    if (ctx.opId === 'integers') {
      return {
        text: 'Untuk bilangan bulat, tangan kanan selalu menyatakan nilai positif, sedangkan tangan kiri menyatakan nilai negatif. Nilai berlawanan saling meniadakan.',
        studioClip: '/audio/raka-method-smp.mp3',
      };
    }
    if (ctx.opId === 'power_root') {
      return {
        text: 'Untuk kuadrat n pangkat dua, pasang formasi jari kembar di tangan kiri dan kanan dengan trik perkalian. Untuk akar kuadrat, cari bilangan kembar yang jika dikalikan tepat menghasilkan angka di dalam akar.',
        studioClip: getMethodStudioClip(ctx.opId),
      };
    }
    if (ctx.opId === 'linear_algebra') {
      return {
        text: 'Pada aljabar linear a x ditambah b sama dengan c, pindahkan konstanta b ke sisi kanan menjadi c dikurangi b, lalu bagi hasilnya dengan koefisien a untuk menemukan nilai x.',
        studioClip: getMethodStudioClip(ctx.opId),
      };
    }
    if (ctx.opId === 'kpk_fpb') {
      return {
        text: 'Untuk KPK, daftar kelipatan kedua bilangan sampai bertemu angka persekutuan paling kecil yang sama. Untuk FPB, cari faktor pembagi terbesar yang sama-sama habis membagi keduanya, lalu tampilkan di kedua tangan.',
        studioClip: getMethodStudioClip(ctx.opId),
      };
    }
    if (ctx.opId === 'fraction_percent') {
      return {
        text: 'Pada persentase sepuluh jari, semua sepuluh jari bernilai seratus persen sehingga satu jari sama dengan sepuluh persen. Kalikan jumlah jari persen dengan jumlah jari puluhan harga untuk memperoleh nilainya.',
        studioClip: getMethodStudioClip(ctx.opId),
      };
    }
    if (ctx.opId === 'angle_classify' || ctx.opId === 'angle_geometry') {
      return {
        text: 'Patokan utama sudut adalah siku-siku sembilan puluh derajat, seperti sudut huruf L antara ibu jari dan telunjuk. Lebih kecil disebut lancip, lebih besar disebut tumpul, dan garis lurus bernilai seratus delapan puluh derajat.',
        studioClip: '/audio/raka-method-sd-lanjutan.mp3',
      };
    }
    if (ctx.opId === 'multiplication') {
      return {
        text: 'Trik dasar perkalian enam sampai sepuluh sangat rapi. Lipat jari dari kelingking sebanyak angka dikurangi lima. Jari terlipat dijumlahkan jadi puluhan, sedangkan jari berdiri di kiri dan kanan dikalikan jadi satuan.',
        studioClip: getMethodStudioClip(ctx.opId),
      };
    }
    if (ctx.opId === 'multiplication_11_15' || ctx.opId === 'multiplication_16_20') {
      return {
        text:
          ctx.opId === 'multiplication_11_15'
            ? 'Untuk belasan sebelas sampai lima belas, simpan angka dasar seratus di pikiran. Lipat jari sebanyak angka dikurangi sepuluh, jumlahkan sebagai puluhan, lalu kalikan jari terlipat sebagai satuan.'
            : 'Untuk rentang enam belas sampai dua puluh, simpan angka dasar dua ratus. Setiap jari terlipat bernilai dua puluh, lalu tambahkan hasil kali jari yang berdiri.',
        studioClip: getMethodStudioClip(ctx.opId),
      };
    }
    if (ctx.opId === 'division') {
      return {
        text: 'Pembagian adalah kebalikan perkalian enam sampai sepuluh. Tampilkan pembagi di tangan kanan, lalu lipat jari tangan kiri sampai puluhan terlipat ditambah perkalian jari berdiri tepat sama dengan bilangan yang dibagi.',
        studioClip: getMethodStudioClip(ctx.opId),
      };
    }
    if (ctx.opId === 'counting') {
      return {
        text: 'Dalam berhitung satu sampai seratus, tangan kanan menunjukkan satuan satu sampai sembilan dengan ibu jari bernilai lima, dan tangan kiri menunjukkan puluhan sepuluh sampai sembilan puluh dengan ibu jari bernilai lima puluh. Pada angka seratus, kedua tangan tertutup sebagai satu ratusan.',
        studioClip: getMethodStudioClip(ctx.opId),
      };
    }
    return {
      text: 'Aturan dasarnya sederhana: tangan kanan selalu untuk satuan satu sampai sembilan, dan tangan kiri selalu untuk puluhan sepuluh sampai sembilan puluh. Ibu jari bernilai lima di kanan, atau lima puluh di kiri.',
      studioClip: getMethodStudioClip(ctx.opId),
    };
  }

  if (q.includes('lipat') || q.includes('kelingking') || q.includes('berdiri') || q.includes('kenapa')) {
    if (ctx.opId === 'trig_finger') {
      return {
        text: `Pada sudut ${a} derajat, kita tekuk jari yang mewakili ${a} derajat agar memisahkan jari bawah dan jari atas. Jari bawah dipakai untuk sinus, jari atas untuk kosinus, dan perbandingan keduanya untuk tangen.`,
      };
    }
    if (ctx.opId === 'calculus_derivative') {
      return {
        text: `Di sini pangkat awal adalah ${b} di tangan kiri dan koefisien ${a} di tangan kanan. Karena aturan turunan menurunkan satu derajat pangkat, jari kiri turun menjadi ${b - 1} dan koefisien dikali menjadi ${a * b}.`,
      };
    }
    if (ctx.opId === 'calculus_integral') {
      return {
        text: `Pada integral, kita kebalikannya turunan: pangkat ${b} di tangan kiri naik satu menjadi ${b + 1}, dan koefisien dibagi pangkat baru tersebut sehingga menjadi ${a}.`,
      };
    }
    if (ctx.opId === 'multiplication') {
      return {
        text: `Pelan-pelan ya. Untuk ${a} dikali ${b}, tangan kiri melipat ${a - 5} jari dari kelingking karena ${a} dikurangi lima sama dengan ${a - 5}. Tangan kanan melipat ${b - 5} jari. Yang berdiri tersisa ${10 - a} di kiri dan ${10 - b} di kanan, itu yang dikalikan jadi satuan.`,
      };
    }
    if (ctx.opId === 'multiplication_11_15') {
      return {
        text: `Karena kita memakai rentang sebelas sampai lima belas, patokannya adalah sepuluh. Jadi ${a} melipat ${a - 10} jari dari kelingking, dan ${b} melipat ${b - 10} jari. Jari terlipat menjadi puluhan dan dikalikan sebagai satuan, ditambah seratus.`,
      };
    }
    if (ctx.opId === 'multiplication_16_20') {
      return {
        text: `Untuk enam belas sampai dua puluh, patokannya lima belas. Jadi ${a} melipat ${a - 15} jari dari kelingking, sedangkan jari berdiri sebanyak ${20 - a} di kiri dan ${20 - b} di kanan dikalikan sebagai satuan, lalu digabung dengan dasar dua ratus.`,
      };
    }
    if (ctx.opId === 'division') {
      return {
        text: `Pada pembagian ${a} dibagi ${b}, tangan kanan memegang pembagi ${b}, lalu kita mencari pasangan di tangan kiri. Hasilnya ${ctx.solution.result}, karena jika digabungkan dengan trik enam sampai sepuluh tepat menghasilkan ${a}.`,
      };
    }
    return {
      text: `Pada langkah ini, tangan kiri menunjukkan ${fingerNames(left)} dan tangan kanan menunjukkan ${fingerNames(right)}. Ini mengikuti langkah: ${ctx.step.text}`,
    };
  }

  if (q.includes('jempol') || q.includes('ibu jari') || q.includes('lima')) {
    return {
      text: 'Ibu jari punya nilai istimewa di Jarimatika. Di tangan kanan nilainya lima, di tangan kiri lima puluh, dan pada trigonometri ibu jari mewakili sudut sembilan puluh derajat.',
      studioClip: '/audio/raka-method-satuan.mp3',
    };
  }

  if (q.includes('pinjam') || q.includes('simpan') || q.includes('puluh')) {
    return {
      text: 'Saat menjumlah di tangan kanan melebihi sembilan, kita pindahkan sepuluh ke tangan kiri dengan menaikkan satu jari puluhan. Sebaliknya saat mengurang dan satuan tidak cukup, kita pinjam sepuluh dari tangan kiri dengan menurunkan satu jari puluhan.',
    };
  }

  if (q.includes('pelan') || q.includes('ulang') || q.includes('bingung')) {
    return {
      text: `Baik, kita ulangi perlahan ya. Fokus dulu pada langkah ini saja. ${ctx.step.text} Ambil jeda sebentar kalau masih terasa cepat, aku siap ulangi lagi.`,
    };
  }

  if (q.includes('salah') || q.includes('keliru') || q.includes('kenapa jawaban')) {
    const analysis = buildMistakeAnalysis(
      ctx.opId,
      ctx.levelId,
      ctx.problem,
      ctx.solution,
      ctx.chosenAnswer ?? '',
      !ctx.isWrongAttempt,
    );
    return {
      text: `${analysis.diagnosis} ${analysis.memoryTrick} ${analysis.exampleSimilar}`,
    };
  }

  if (q.includes('trik') || q.includes('tip') || q.includes('ingat') || q.includes('serupa') || q.includes('cepat')) {
    const analysis = buildMistakeAnalysis(
      ctx.opId,
      ctx.levelId,
      ctx.problem,
      ctx.solution,
      ctx.chosenAnswer ?? '',
      !ctx.isWrongAttempt,
    );
    return {
      text: `${analysis.memoryTrick} ${analysis.exampleSimilar}`,
    };
  }

  return {
    text: `Untuk soal ini, kita sedang berada di langkah ${ctx.stepIndex + 1} dari ${ctx.solution.steps.length}. ${ctx.step.text} Perhatikan jari yang bercahaya lembut di model tiga D ya.`,
  };
}
