import { buildProsodySegments } from './prosodyAgent';
import { getMethodStudioClip } from './curriculumAgent';
import { buildMistakeAnalysis } from './mistakeCoach';
import { parseMathQuestion } from './mathQuestionParser';
import {
  BASE_JARIMATIKA_KNOWLEDGE,
  buildKnowledgeOverviewAnswer,
  isKnowledgeInventoryQuestion,
  searchKnowledgeBase,
  searchTreasureVault,
  type KnowledgeEntry,
} from './knowledgeBase';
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
  _diag: DiagnosticReport,
): {
  text: string;
  studioClip?: string;
  matchedKnowledge?: KnowledgeEntry;
  matchedVaultEntry?: KnowledgeEntry;
} {
  const directMath = parseMathQuestion(question);
  if (directMath) {
    return { text: directMath.explanationText };
  }

  const kb =
    ctx.knowledgeEntries && ctx.knowledgeEntries.length > 0
      ? ctx.knowledgeEntries
      : BASE_JARIMATIKA_KNOWLEDGE;

  if (isKnowledgeInventoryQuestion(question)) {
    return { text: buildKnowledgeOverviewAnswer(kb) };
  }

  // Evaluasi seluruh Basis Pengetahuan bersama-sama; jika pemenangnya adalah Update Admin, prioritaskan langsung!
  const bestMatch = searchKnowledgeBase(question, kb, ctx.opId, ctx.levelId);
  if (bestMatch?.entry.source === 'admin_update') {
    const e = bestMatch.entry;
    const reqNote = e.requested_by ? ` (Materi khusus: ${e.requested_by})` : '';
    const parts = [
      `${e.title}${reqNote}: ${e.answer_summary}`,
      e.why_explanation ? `Mengapa demikian? ${e.why_explanation}` : '',
      e.step_by_step_guide ? `Panduan jari: ${e.step_by_step_guide}` : '',
    ].filter(Boolean);
    return { text: parts.join(' '), matchedKnowledge: e };
  }

  const q = question.toLowerCase();
  const { a, b } = ctx.problem;
  const { left, right } = ctx.step;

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

  // Jika user bertanya tentang topik lain di luar operasi yang sedang terbuka,
  // cek Basis Pengetahuan publik terlebih dahulu
  const crossTopicMatch = searchKnowledgeBase(question, kb, ctx.opId, ctx.levelId);
  if (
    crossTopicMatch &&
    crossTopicMatch.entry.operation_id &&
    crossTopicMatch.entry.operation_id !== 'all' &&
    crossTopicMatch.entry.operation_id !== ctx.opId
  ) {
    const e = crossTopicMatch.entry;
    const parts = [
      `${e.title}: ${e.answer_summary}`,
      e.why_explanation ? `${e.why_explanation}` : '',
      e.step_by_step_guide ? `Langkah jari: ${e.step_by_step_guide}` : '',
    ].filter(Boolean);
    return { text: parts.join(' '), matchedKnowledge: e };
  }

  // Jika tidak ada di modul kurikulum publik, periksa Brankas Pakar AI (Treasure Vault) secara pribadi
  const vaultMatch = searchTreasureVault(question, ctx.opId, ctx.levelId);
  if (vaultMatch) {
    const v = vaultMatch.entry;
    const parts = [
      `Pembahasan Khusus (${v.title}): ${v.answer_summary}`,
      v.formula_notation ? `Rumus: ${v.formula_notation}.` : '',
      v.why_explanation ? `Mengapa demikian? ${v.why_explanation}` : '',
      v.step_by_step_guide ? `Langkah praktik: ${v.step_by_step_guide}` : '',
    ].filter(Boolean);
    return { text: parts.join(' '), matchedVaultEntry: v };
  }

  if (q.includes('telunjuk') || q.includes('jari 1') || q.includes('urutan')) {
    return {
      text: 'Mengapa angka satu harus dimulai dari jari telunjuk, lalu tengah, manis, kelingking, baru ibu jari? Pertama, telunjuk adalah jari paling bebas menunjuk satu benda tanpa membuat jari lain ikut ketarik. Kedua, jika ibu jari langsung dibuka di angka lima bersama keempat jari kecil, jari kita habis dan tidak bisa menghitung enam sampai sembilan! Dengan menutup empat jari kecil dan menggantinya dengan ibu jari bernilai lima, empat jari kecil siap dipakai lagi untuk enam, tujuh, delapan, dan sembilan.',
      studioClip: '/audio/raka-method-satuan.mp3',
    };
  }

  if (q.includes('jempol') || q.includes('ibu jari') || q.includes('lima')) {
    return {
      text: 'Mengapa ibu jari nilainya lima di kanan dan lima puluh di kiri? Karena bentuk ibu jari paling besar dan terpisah dari empat jari kecil lainnya. Dengan memberi nilai lima pada ibu jari, empat jari kecil bisa kosong kembali setelah angka empat sehingga satu tangan yang hanya berisi lima jari tetap bisa menghitung sampai sembilan!',
      studioClip: '/audio/raka-method-satuan.mp3',
    };
  }

  if (q.includes('kiri') || q.includes('kanan') || (q.includes('aturan') && q.includes('begini'))) {
    return {
      text: 'Mengapa aturannya tangan kiri puluhan dan tangan kanan satuan? Karena saat menulis angka dua digit seperti tiga puluh delapan, angka tiga untuk puluhan berada di sebelah kiri dan angka delapan untuk satuan berada di sebelah kanan. Menyamakan posisi tangan dengan posisi tulisan membuat otak lebih cepat mengingat tanpa perlu dibalik-balik.',
      studioClip: '/audio/raka-method-satuan.mp3',
    };
  }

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
    if (ctx.problem.templateKind === 'mixed_expression' || ctx.opId === 'mixed_expression') {
      return {
        text: 'Pada operasi bertingkat KABATAKU, dahulukan Tanda Kurung, lalu Pangkat atau Akar, kemudian Perkalian dan Pembagian dari kiri ke kanan, barulah Penjumlahan dan Pengurangan.',
        studioClip: getMethodStudioClip(ctx.opId),
      };
    }
    if (ctx.problem.templateKind === 'jarimatika_advanced' || ctx.opId === 'jarimatika_advanced') {
      return {
        text: 'Pada Jarimatika Lanjutan dua puluh satu sampai tiga puluh atau Nikhilam basis seratus, kita memakai basis mental empat ratus, enam ratus, atau seratus agar perkalian dua digit dihitung hanya dari selisih jari.',
        studioClip: getMethodStudioClip(ctx.opId),
      };
    }
    if (ctx.problem.templateKind === 'binary_finger' || ctx.opId === 'binary_finger') {
      return {
        text: 'Pada Jari Biner, setiap jari adalah sakelar pangkat dua: tangan kanan bernilai satu, dua, empat, delapan, enam belas, dan tangan kiri tiga puluh dua hingga lima ratus dua belas, mencakup nol sampai seribu dua puluh tiga.',
        studioClip: getMethodStudioClip(ctx.opId),
      };
    }
    if (ctx.problem.templateKind === 'divisibility_mental' || ctx.opId === 'divisibility_mental') {
      return {
        text: 'Pada keterbagian dan trik Veda, kita memecah digit kanan dengan aturan seperti All from 9 Last from 10 atau akar kubik Vilokanam agar operasi besar selesai dalam hitungan detik.',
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
        text: 'Mengapa satu tangan cukup untuk angka satu sampai sembilan padahal jari kita hanya lima? Karena empat jari kecil yang ramping bernilai satu, sedangkan ibu jari yang besar dijadikan nilai lima. Lalu mengapa telunjuk dibuka duluan dan bukan ibu jari? Karena telunjuk paling lentur menunjuk satu benda tanpa menarik jari lain, sementara ibu jari disimpan terakhir untuk nilai lima agar keempat jari kecil kosong lagi saat menghitung enam sampai sembilan. Tangan kiri jadi puluhan dan tangan kanan satuan, sama persis seperti cara kita menulis angka dari kiri ke kanan.',
        studioClip: getMethodStudioClip(ctx.opId),
      };
    }
    return {
      text: 'Aturan ini dibuat agar mudah dipahami otak: tangan kiri untuk puluhan dan tangan kanan untuk satuan, sama seperti menulis angka dari kiri ke kanan. Empat jari kecil bernilai satu atau sepuluh, sedangkan ibu jari yang besar bernilai lima di kanan atau lima puluh di kiri karena itu satu tangan bisa menghitung satu sampai sembilan.',
      studioClip: getMethodStudioClip(ctx.opId),
    };
  }

  if (q.includes('lipat') || q.includes('kelingking') || q.includes('berdiri') || q.includes('kenapa') || q.includes('mengapa')) {
    if (ctx.opId === 'trig_finger') {
      return {
        text: `Mengapa kelingking menjadi nol derajat dan ibu jari sembilan puluh derajat? Bayangkan telapak tangan kiri seperti kipas sudut: kelingking datar seperti lantai nol derajat, jari tengah tepat di tengah empat puluh lima derajat, hingga ibu jari berdiri tegak huruf L sembilan puluh derajat. Pada sudut ${a} derajat, kita tekuk jari ${a} derajat untuk memisahkan jari di bawahnya bagi sinus dan jari di atasnya bagi kosinus.`,
      };
    }
    if (ctx.opId === 'calculus_derivative') {
      return {
        text: `Mengapa pangkat ditaruh di kiri dan koefisien di kanan? Supaya mata langsung melihat dua hal yang berubah berpasangan: pangkat ${b} turun satu tingkat menjadi ${b - 1} di tangan kiri, sedangkan koefisien dikali menjadi ${a * b} di tangan kanan.`,
      };
    }
    if (ctx.opId === 'calculus_integral') {
      return {
        text: `Pada integral, kita kebalikan dari turunan: pangkat ${b} di tangan kiri naik satu menjadi ${b + 1}, dan koefisien dibagi pangkat baru tersebut sehingga menjadi ${a}.`,
      };
    }
    if (ctx.opId === 'multiplication') {
      return {
        text: `Pelan-pelan ya, ini alasannya: mengapa kita melipat dari kelingking dan bukan dari ibu jari? Karena jari kelingking paling nyaman ditekuk ke dalam sambil menjaga ibu jari dan telunjuk tetap tegak lurus tanpa membuat otot tangan kaku. Untuk ${a} dikali ${b}, kita lipat ${a - 5} jari di kiri dan ${b - 5} jari di kanan karena keduanya adalah kelebihan di atas modal lima. Jari terlipat jadi puluhan, jari berdiri dikalikan jadi satuan.`,
      };
    }
    if (ctx.opId === 'multiplication_11_15') {
      return {
        text: `Karena kita memakai rentang sebelas sampai lima belas, modal dasarnya sepuluh dan seratus disimpan di ingatan. Melipat dari kelingking tetap dipilih supaya jari telunjuk dan ibu jari mudah berdiri. Di sini ${a} melipat ${a - 10} jari dan ${b} melipat ${b - 10} jari.`,
      };
    }
    if (ctx.opId === 'multiplication_16_20') {
      return {
        text: `Untuk enam belas sampai dua puluh, patokan dasarnya lima belas dan dua ratus disimpan di ingatan. Jadi ${a} melipat ${a - 15} jari dari kelingking, sedangkan jari berdiri sebanyak ${20 - a} di kiri dan ${20 - b} di kanan dikalikan sebagai satuan.`,
      };
    }
    if (ctx.opId === 'division') {
      return {
        text: `Pada pembagian ${a} dibagi ${b}, tangan kanan memegang pembagi ${b}, lalu kita mencari pasangan di tangan kiri. Hasilnya ${ctx.solution.result}, karena pembagian adalah membalik perkalian enam sampai sepuluh.`,
      };
    }
    return {
      text: `Pada langkah ini, tangan kiri menunjukkan ${fingerNames(left)} dan tangan kanan menunjukkan ${fingerNames(right)}. Ini terjadi karena: ${ctx.step.text}`,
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

  if (crossTopicMatch) {
    const e = crossTopicMatch.entry;
    const parts = [
      `${e.title}: ${e.answer_summary}`,
      e.why_explanation || '',
      e.step_by_step_guide ? `Langkah jari: ${e.step_by_step_guide}` : '',
    ].filter(Boolean);
    return { text: parts.join(' '), matchedKnowledge: e };
  }

  return {
    text: `Untuk soal ini, kita sedang berada di langkah ${ctx.stepIndex + 1} dari ${ctx.solution.steps.length}. ${ctx.step.text} Perhatikan jari yang bercahaya lembut di model tiga D ya.`,
  };
}
