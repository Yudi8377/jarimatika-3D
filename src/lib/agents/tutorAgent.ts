import { fingersToDigit } from '../jarimatika';
import { buildProsodySegments } from './prosodyAgent';
import { getMethodStudioClip } from './curriculumAgent';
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

  let prefix = '';
  if (isFirst) {
    prefix = isPaud
      ? 'Yuk pelan-pelan lihat jari tangan kita bersama. '
      : diag.pace === 'gentle'
        ? 'Tidak perlu terburu-buru, mari kita mulai langkah pertama dengan tenang. '
        : 'Baik, mari kita ikuti langkah pertama dengan tenang. ';
  } else if (isLast) {
    prefix = isPaud ? 'Nah, lihat hasilnya sekarang. ' : 'Bagus, kita sampai di langkah terakhir. ';
  } else {
    prefix = 'Sekarang lanjut perlahan ke langkah berikutnya. ';
  }

  const { left, right, text } = ctx.step;
  let visualHint = '';
  if (ctx.opId === 'addition' || ctx.opId === 'subtraction' || ctx.opId === 'counting') {
    const lv = fingersToDigit(left) * 10;
    const rv = fingersToDigit(right);
    if (ctx.stepIndex === ctx.solution.steps.length - 1 && (lv > 0 || rv > 0)) {
      visualHint = ` Perhatikan layar: di kiri ada ${lv}, dan di kanan ada ${rv}.`;
    }
  }

  const fullText = `${prefix}${text}${visualHint}`.trim();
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
    if (ctx.opId === 'integers') {
      return {
        text: 'Untuk bilangan bulat, tangan kanan selalu menyatakan nilai positif, sedangkan tangan kiri menyatakan nilai negatif. Nilai berlawanan saling meniadakan.',
        studioClip: '/audio/raka-method-smp.mp3',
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

  if (q.includes('tip') || q.includes('ingat') || q.includes('cepat')) {
    return {
      text:
        diag.pace === 'gentle'
          ? 'Tips dariku: hafalkan dulu posisi ibu jari sebagai lima dan telunjuk sampai kelingking sebagai satu sampai empat. Kalau tangan kiri dan kanan sudah akrab, hitungan apa pun terasa ringan.'
          : 'Tips agar makin tangkas: bayangkan kedua tangan di layar seperti tanganmu sendiri. Cek kelompok puluhan di kiri dulu, baru selesaikan satuan di kanan.',
    };
  }

  return {
    text: `Untuk soal ini, kita sedang berada di langkah ${ctx.stepIndex + 1} dari ${ctx.solution.steps.length}. ${ctx.step.text} Perhatikan jari yang bercahaya lembut di model tiga D ya.`,
  };
}
