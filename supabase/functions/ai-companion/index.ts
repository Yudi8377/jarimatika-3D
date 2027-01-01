// Supabase Edge Function: ai-companion
// Multi-Agent Cloud Tutor (Kak Nara & Kak Raka) for Jarimatika 3D.
// Works 100% autonomously on Supabase WITHOUT requiring any OpenAI account/key,
// and optionally supports Gemini, Groq, OpenRouter, or custom OpenAI-compatible endpoints.

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

type ProviderKind =
  | 'supabase-edge'
  | 'gemini'
  | 'groq'
  | 'openrouter'
  | 'openai-compatible';

interface ChatRequest {
  mode: 'chat' | 'tts';
  question?: string;
  text?: string;
  speaker?: 'nara' | 'raka';
  pace?: 'slow' | 'calm' | 'normal';
  provider?: ProviderKind;
  endpointUrl?: string;
  apiKey?: string;
  model?: string;
  ttsVoice?: string;
  context?: {
    levelId?: string;
    levelName?: string;
    operation?: string;
    templateKind?: string;
    problem?: { a: number; b: number; variant?: string };
    stepIndex?: number;
    totalSteps?: number;
    stepText?: string;
    result?: number;
    answerDisplay?: string;
    knowledgeDigest?: string;
  };
}

interface EdgeKnowledgeRow {
  slug: string;
  title: string;
  category: string;
  level_ids: string[];
  operation_id?: string | null;
  keywords: string[];
  answer_summary: string;
  why_explanation: string;
  step_by_step_guide: string;
  requested_by?: string | null;
  source: string;
  priority: number;
}

async function fetchLiveKnowledgeRows(): Promise<EdgeKnowledgeRow[]> {
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || Deno.env.get('SUPABASE_ANON_KEY');
  if (!url || !key) return [];
  try {
    const res = await fetch(
      `${url}/rest/v1/ai_knowledge_entries?is_active=eq.true&select=slug,title,category,level_ids,operation_id,keywords,answer_summary,why_explanation,step_by_step_guide,requested_by,source,priority&order=priority.desc,updated_at.desc`,
      {
        headers: { apikey: key, Authorization: `Bearer ${key}` },
        signal: AbortSignal.timeout(2200),
      },
    );
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? (data as EdgeKnowledgeRow[]) : [];
  } catch {
    return [];
  }
}

const EDGE_STOPWORDS = new Set([
  'apa', 'apakah', 'bagaimana', 'kenapa', 'mengapa', 'jelaskan', 'tolong',
  'kak', 'nara', 'raka', 'trik', 'cara', 'metode', 'aturan', 'dasar',
  'konsep', 'jari', 'tangan', 'kiri', 'kanan', 'materi', 'soal', 'hitung',
  'angka', 'bilangan', 'untuk', 'dengan', 'yang', 'dari', 'atau', 'dan',
]);

function matchEdgeKnowledge(
  question: string,
  rows: EdgeKnowledgeRow[],
  opId = '',
  levelId = '',
): EdgeKnowledgeRow | null {
  const q = question.toLowerCase().trim();
  if (!q || rows.length === 0) return null;
  const words = q
    .replace(/[^a-z0-9\s+\-°√²ⁿ]/gi, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !EDGE_STOPWORDS.has(w));
  let best: { row: EdgeKnowledgeRow; score: number } | null = null;
  for (const r of rows) {
    let textScore = 0;
    for (const kw of r.keywords || []) {
      const k = kw.toLowerCase().trim();
      if (!k) continue;
      const escaped = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const boundaryHit =
        k.includes(' ') || /[^a-z0-9]/.test(k)
          ? q.includes(k)
          : new RegExp(`(?:^|\\s)${escaped}(?:$|\\s|[?.!,])`).test(q);
      if (boundaryHit) textScore += k.includes(' ') ? 36 : 24;
      else {
        for (const w of words) {
          if (w.length >= 4 && k.includes(w)) textScore += 8;
        }
      }
    }
    const titleLower = r.title.toLowerCase();
    for (const w of words) {
      if (w.length >= 4 && titleLower.includes(w)) textScore += 12;
    }
    if (r.requested_by && q.includes(r.requested_by.toLowerCase())) textScore += 40;
    if (textScore >= 24) {
      let totalScore = textScore;
      if (opId && r.operation_id === opId) totalScore += 8;
      if (levelId && Array.isArray(r.level_ids) && r.level_ids.includes(levelId)) totalScore += 4;
      if (r.source === 'admin_update') {
        totalScore += 24 + Math.min(36, Math.max(0, Math.round((r.priority - 100) / 2)));
      }
      if (!best || totalScore > best.score) best = { row: r, score: totalScore };
    }
  }
  return best && best.score >= 24 ? best.row : null;
}

function formatEdgeKnowledgeDigest(rows: EdgeKnowledgeRow[], clientDigest?: string): string {
  if (rows.length > 0) {
    const custom = rows.filter((r) => r.source === 'admin_update');
    const base = rows.filter((r) => r.source !== 'admin_update');
    const lines: string[] = [];
    if (custom.length > 0) {
      lines.push('=== UPDATE KHUSUS ADMIN (PESANAN USER) ===');
      for (const r of custom.slice(0, 12)) {
        lines.push(`- [${r.title}]${r.requested_by ? ` (${r.requested_by})` : ''}: ${r.answer_summary} | Mengapa: ${r.why_explanation}`);
      }
    }
    lines.push('=== BASIS PENGETAHUAN JARIMATIKA APLIKASI ===');
    for (const r of base.slice(0, 20)) {
      lines.push(`- [${r.title}]: ${r.answer_summary}`);
    }
    return lines.join('\n');
  }
  return clientDigest || '';
}

function pickStudioClip(operation = '', speaker: 'nara' | 'raka' = 'raka', levelId = 'sd'): string {
  if (speaker === 'nara') {
    if (levelId === 'paud') return '/audio/nara-level-paud.mp3';
    if (levelId === 'sd') return '/audio/nara-level-sd.mp3';
    if (levelId === 'smp' || levelId === 'sma') return '/audio/nara-level-smp-sma.mp3';
    return '/audio/nara-level-umum.mp3';
  }
  switch (operation) {
    case 'multiplication':
    case 'division':
      return '/audio/raka-method-mult6-10.mp3';
    case 'multiplication_11_15':
    case 'multiplication_16_20':
      return '/audio/raka-method-mult11-20.mp3';
    case 'trig_finger':
    case 'ai_radian_deg':
      return '/audio/raka-method-trig.mp3';
    case 'calculus_derivative':
    case 'calculus_integral':
    case 'ai_limit_poly':
      return '/audio/raka-method-calculus.mp3';
    case 'integers':
    case 'power_root':
    case 'linear_algebra':
    case 'angle_geometry':
    case 'exponent_log':
    case 'ai_arith_seq':
    case 'ai_factorial_perm':
      return '/audio/raka-method-smp.mp3';
    case 'kpk_fpb':
    case 'fraction_percent':
    case 'angle_classify':
    case 'ai_percent_discount':
      return '/audio/raka-method-sd-lanjutan.mp3';
    default:
      return '/audio/raka-method-satuan.mp3';
  }
}

function trySolveCloudMathQuestion(
  question: string,
): { speaker: 'nara' | 'raka'; text: string } | null {
  const lower = question.toLowerCase().trim();
  const hasCue =
    /\b(berapa|berapakah|hasil|hasilnya|hitung|hitunglah|jawab|jawaban)\b/.test(lower) ||
    lower.includes('=');
  if (
    /\b(kenapa|mengapa)\b/.test(lower) &&
    !hasCue &&
    /\b(perkalian|berhitung|rentang|langkah|aturan|jari)\b/.test(lower)
  ) {
    return null;
  }

  const normalized = lower
    .replace(/[−–—]/g, '-')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/\b(\d+)\s*:\s*(\d+)\b/g, '$1 / $2')
    .replace(/\b(\d+)\s*x\s*(\d+)\b/gi, '$1 * $2')
    .replace(/\b(?:minus|negatif|min)\s+(\d+)/g, '-$1')
    .replace(/\b(?:ditambah|tambah|plus)\b/g, ' + ')
    .replace(/\b(?:dikurangi|dikurang|kurang)\b/g, ' - ')
    .replace(/\b(?:dikali|kali)\b/g, ' * ')
    .replace(/\b(?:dibagi|bagi)\b/g, ' / ')
    .replace(/\(\s*(-?\d+)\s*\)/g, ' $1 ');

  const m = normalized.match(/(-?\d+)\s*([+\-*/])\s*(-?\d+)/);
  if (!m) return null;
  const a = parseInt(m[1], 10);
  const sym = m[2];
  const b = parseInt(m[3], 10);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  if (sym === '-' && !hasCue && /\b(?:6-10|11-15|16-20|1-100|1-9)\b/.test(lower)) {
    return null;
  }

  const spoken = (n: number) => (n < 0 ? `negatif ${Math.abs(n)}` : String(n));
  if (sym === '+' || sym === '-') {
    const res = sym === '-' ? a - b : a + b;
    const bEff = sym === '-' ? -b : b;
    if (a < 0 || b < 0 || res < 0) {
      return {
        speaker: 'nara',
        text: `Hasil dari ${spoken(a)} ditambah ${spoken(bEff)} adalah ${spoken(res)}. Mengapa hasilnya ${spoken(res)}? Bayangkan nilai negatif sebagai utang atau langkah mundur dan positif sebagai bayar atau langkah maju, sehingga selisihnya ${Math.abs(res)} mengikuti tanda angka yang lebih besar. Lihat animasi jari 3D di layar untuk mengikuti langkahnya satu per satu ya.`,
      };
    }
    return {
      speaker: 'raka',
      text: `Hasil dari ${a} ${sym === '-' ? 'dikurangi' : 'ditambah'} ${b} adalah ${res}. Gunakan tangan kiri untuk puluhan dan tangan kanan untuk satuan, lalu ikuti gerakan jari 3D langkah demi langkah di layar.`,
    };
  }
  if (sym === '*') {
    const res = a * b;
    return {
      speaker: 'raka',
      text: `Hasil dari ${a} dikali ${b} adalah ${res}. Kamu bisa langsung memutar animasi 3D langkah jarinya di layar untuk melihat pembagian puluhan dan satuannya.`,
    };
  }
  if (sym === '/' && b !== 0) {
    const exact = a / b;
    const res = Math.abs(exact - Math.round(exact)) < 1e-9 ? Math.round(exact) : Number(exact.toFixed(2));
    return {
      speaker: 'raka',
      text: `Hasil dari ${a} dibagi ${b} adalah ${res}, karena ${a} benda dibagi rata menjadi ${b} kelompok menghasilkan ${res} di setiap kelompok.`,
    };
  }
  return null;
}

function buildBuiltInCloudTutorReply(
  question: string,
  ctx: NonNullable<ChatRequest['context']>,
  kbRows: EdgeKnowledgeRow[] = [],
): { speaker: 'nara' | 'raka'; text: string; studioClip?: string } {
  const directMath = trySolveCloudMathQuestion(question);
  if (directMath) return directMath;

  const q = question.toLowerCase();
  if (
    kbRows.length > 0 &&
    (/(apa saja|daftar|semua|list|rangkuman).*(pengetahuan|materi|topik|pelajaran|update)/.test(q) ||
      /(pengetahuan|materi).*(apa saja|yang ada|kamu punya|kamu tahu|dikuasai|terbaru)/.test(q))
  ) {
    const custom = kbRows.filter((r) => r.source === 'admin_update');
    const base = kbRows.filter((r) => r.source !== 'admin_update');
    const customPart =
      custom.length > 0
        ? ` Ditambah ${custom.length} update khusus dari Admin sesuai pesanan user: ${custom.map((c) => c.title).join(', ')}.`
        : '';
    return {
      speaker: 'nara',
      text: `Kak Nara dan Kak Raka menguasai seluruh pengetahuan Jarimatika dasar dari PAUD hingga SMA dan Umum (${base.length} materi utama seperti filosofi jari, berhitung 1 sampai 100, penjumlahan, pengurangan, perkalian hingga 20, pembagian, KPK FPB, persen, sudut, bilangan bulat, kuadrat, aljabar, trigonometri, eksponen, serta turunan dan integral).${customPart} Tanyakan topik mana saja atau ketik langsung soal hitunganmu!`,
    };
  }

  const bestMatch = matchEdgeKnowledge(question, kbRows, ctx.operation, ctx.levelId);
  if (bestMatch?.source === 'admin_update') {
    const reqNote = bestMatch.requested_by ? ` (Materi khusus: ${bestMatch.requested_by})` : '';
    const text = [
      `${bestMatch.title}${reqNote}: ${bestMatch.answer_summary}`,
      bestMatch.why_explanation ? `Mengapa demikian? ${bestMatch.why_explanation}` : '',
      bestMatch.step_by_step_guide ? `Panduan jari: ${bestMatch.step_by_step_guide}` : '',
    ]
      .filter(Boolean)
      .join(' ');
    return { speaker: 'nara', text };
  }
  const op = ctx.operation || 'multiplication';
  const a = ctx.problem?.a ?? 7;
  const b = ctx.problem?.b ?? 8;
  const stepNum = ctx.stepIndex ?? 1;
  const totalSteps = ctx.totalSteps ?? 1;
  const stepText = (ctx.stepText || '').trim();
  const lvlId = ctx.levelId || 'sd';

  if (
    q.includes('napas') ||
    q.includes('jeda') ||
    q.includes('lelah') ||
    q.includes('capek') ||
    q.includes('takut') ||
    q.includes('stres')
  ) {
    return {
      speaker: 'nara',
      text: 'Tentu, kita berhenti sejenak ya. Tarik napas perlahan selama tiga detik, lalu embuskan pelan. Matematika bukan lomba lari, klik langkah berikutnya saat kamu sudah tenang.',
      studioClip: '/audio/nara-welcome.mp3',
    };
  }

  if (q.includes('telunjuk') || q.includes('jari 1') || q.includes('urutan')) {
    return {
      speaker: 'raka',
      text: 'Mengapa angka satu harus mulai dari telunjuk dan bukan jempol? Karena telunjuk paling lentur menunjuk satu benda tanpa menarik jari lain, sedangkan ibu jari disimpan untuk nilai lima. Saat angka lima, keempat jari kecil ditutup dan diganti ibu jari agar empat jari kecil bisa kosong kembali untuk menghitung enam sampai sembilan!',
      studioClip: '/audio/raka-method-satuan.mp3',
    };
  }

  if (q.includes('jempol') || q.includes('ibu jari') || q.includes('lima')) {
    return {
      speaker: 'raka',
      text: 'Mengapa ibu jari nilainya lima di kanan dan lima puluh di kiri? Karena ibu jari paling besar dan terpisah dari empat jari kecil lainnya. Dengan menyimpannya sebagai nilai lima, empat jari kecil bisa dipakai lagi menghitung enam sampai sembilan sehingga satu tangan cukup sampai sembilan!',
      studioClip: '/audio/raka-method-satuan.mp3',
    };
  }

  if (q.includes('kiri') || q.includes('kanan') || (q.includes('aturan') && q.includes('begini'))) {
    return {
      speaker: 'raka',
      text: 'Mengapa tangan kiri puluhan dan tangan kanan satuan? Karena saat kita menulis atau membaca angka seperti tiga puluh delapan, angka puluhan selalu di sebelah kiri dan satuan di kanan. Menyamakan posisi tangan dengan posisi tulisan membuat otak lebih gampang mengingatnya.',
      studioClip: '/audio/raka-method-satuan.mp3',
    };
  }

  if (q.includes('aturan') || q.includes('dasar') || q.includes('konsep')) {
    if (op === 'trig_finger') {
      return {
        speaker: 'raka',
        text: 'Mengapa kelingking nol derajat sampai ibu jari sembilan puluh derajat? Bayangkan telapak tangan kiri seperti kipas sudut dari datar sampai tegak huruf L. Tekuk jari sudutnya agar jari di bawahnya langsung terlihat sebagai sinus dan jari di atasnya sebagai kosinus dengan rumus setengah akar n.',
        studioClip: '/audio/raka-method-trig.mp3',
      };
    }
    if (op === 'calculus_derivative' || op === 'calculus_integral') {
      return {
        speaker: 'raka',
        text:
          op === 'calculus_derivative'
            ? 'Mengapa tangan kiri memegang pangkat dan kanan koefisien? Supaya mata langsung melihat pasangan yang berubah: pangkat turun satu di kiri, dan koefisien dikali pangkat awal di kanan.'
            : 'Pada integral, kebalikannya turunan: tangan kiri menaikkan pangkat satu tingkat, lalu tangan kanan membagi koefisien awal dengan pangkat baru itu dan menambah konstanta C.',
        studioClip: '/audio/raka-method-calculus.mp3',
      };
    }
    if (op === 'multiplication') {
      return {
        speaker: 'raka',
        text: 'Mengapa pada perkalian enam sampai sepuluh kita buka lima jari dulu lalu melipat dari kelingking? Karena angka enam ke atas sudah punya modal awal lima, dan kelingking paling nyaman ditekuk sambil menjaga ibu jari dan telunjuk tetap tegak. Jari terlipat menjadi puluhan, sedangkan jari berdiri kiri dikali jari berdiri kanan menjadi satuan.',
        studioClip: '/audio/raka-method-mult6-10.mp3',
      };
    }
    if (op === 'multiplication_11_15' || op === 'multiplication_16_20') {
      return {
        speaker: 'raka',
        text:
          op === 'multiplication_11_15'
            ? 'Untuk perkalian sebelas sampai lima belas, simpan angka dasar seratus di ingatan. Lipat dari kelingking sebanyak angka dikurangi sepuluh supaya pola jarinya sama persis dengan perkalian enam sampai sepuluh, jumlahkan sebagai puluhan, lalu kalikan jari terlipat sebagai satuan.'
            : 'Untuk perkalian enam belas sampai dua puluh, simpan angka dasar dua ratus. Setiap jari terlipat dari kelingking bernilai dua puluh, lalu tambahkan hasil kali jari yang berdiri.',
        studioClip: '/audio/raka-method-mult11-20.mp3',
      };
    }
    if (op === 'counting') {
      return {
        speaker: 'raka',
        text: 'Mengapa satu tangan bisa berhitung satu sampai sembilan padahal jarinya cuma lima? Karena empat jari kecil bernilai satu sedangkan ibu jari yang besar dijadikan lima. Telunjuk dibuka duluan karena paling lentur menunjuk angka satu, lalu saat lima empat jari kecil ditutup dan diganti ibu jari agar jari kecil siap menghitung enam sampai sembilan. Tangan kiri jadi puluhan dan kanan satuan seperti cara kita menulis dari kiri ke kanan.',
        studioClip: '/audio/raka-method-satuan.mp3',
      };
    }
    return {
      speaker: 'raka',
      text: `Aturan metode ${op} memisahkan peran tangan kiri dan tangan kanan agar mudah dipahami otak. ${stepText || 'Ikuti posisi jari yang menyala pada layar tiga D secara perlahan.'}`,
      studioClip: pickStudioClip(op, 'raka', lvlId),
    };
  }

  if (q.includes('lipat') || q.includes('kenapa') || q.includes('mengapa') || q.includes('berdiri') || q.includes('kelingking')) {
    if (op === 'multiplication') {
      return {
        speaker: 'raka',
        text: `Mengapa melipat mulai dari kelingking? Karena kelingking paling nyaman ditekuk ke dalam sambil menjaga telunjuk dan ibu jari tetap berdiri tegak. Untuk ${a} dikali ${b}, tangan kiri melipat ${a - 5} jari dan kanan ${b - 5} jari karena itu kelebihan di atas modal lima. Jari berdiri tersisa ${10 - a} di kiri dan ${10 - b} di kanan untuk dikalikan menjadi satuan.`,
      };
    }
    return {
      speaker: 'raka',
      text: stepText
        ? `Pada langkah ${stepNum} dari ${totalSteps}, ${stepText}`
        : `Perhatikan jari yang ditekuk dan berdiri pada langkah ${stepNum}; setiap aturan jari dibuat agar tangan kiri dan kanan memisahkan nilai secara jelas.`,
    };
  }

  if (q.includes('pelan') || q.includes('ulang') || q.includes('bingung')) {
    return {
      speaker: 'nara',
      text: `Baik, kita pelankan ya. Fokus pada langkah ${stepNum} dari ${totalSteps} saja: ${stepText || 'amati jari yang disorot pada layar tiga D'}. Ambil waktu secukupnya.`,
    };
  }

  const matchedKb = matchEdgeKnowledge(question, kbRows, ctx.operation, ctx.levelId);
  if (matchedKb) {
    const text = [
      `${matchedKb.title}: ${matchedKb.answer_summary}`,
      matchedKb.why_explanation || '',
      matchedKb.step_by_step_guide ? `Langkah jari: ${matchedKb.step_by_step_guide}` : '',
    ]
      .filter(Boolean)
      .join(' ');
    return {
      speaker: 'raka',
      text,
      studioClip: pickStudioClip(matchedKb.operation_id || op, 'raka', lvlId),
    };
  }

  return {
    speaker: 'raka',
    text: `Kita sedang berada di langkah ${stepNum} dari ${totalSteps} untuk jenjang ${ctx.levelName ?? 'Belajar'}. ${stepText || 'Amati perubahan jari tangan kiri dan kanan pada model tiga D secara perlahan.'}`,
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = (await req.json()) as ChatRequest;
    const provider: ProviderKind = body.provider || 'supabase-edge';

    const geminiKey =
      (provider === 'gemini' ? body.apiKey : '') || Deno.env.get('GEMINI_API_KEY') || '';
    const groqKey =
      (provider === 'groq' ? body.apiKey : '') || Deno.env.get('GROQ_API_KEY') || '';
    const openRouterKey =
      (provider === 'openrouter' ? body.apiKey : '') || Deno.env.get('OPENROUTER_API_KEY') || '';
    const openaiCompatKey =
      (provider === 'openai-compatible' ? body.apiKey : '') ||
      Deno.env.get('OPENAI_API_KEY') ||
      '';

    if (body.mode === 'tts') {
      const text = (body.text || '').trim();
      if (!text) {
        return new Response(JSON.stringify({ error: 'Missing text' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const speaker = body.speaker === 'raka' ? 'raka' : 'nara';
      const studioClip = pickStudioClip(
        body.context?.operation,
        speaker,
        body.context?.levelId,
      );

      // Optional OpenAI-compatible TTS only if explicitly configured; never required.
      if (!openaiCompatKey) {
        return new Response(
          JSON.stringify({
            fallback: true,
            studioClip,
            reason: 'Menggunakan audio studio neural & Agen Prosodi bawaan (tanpa OpenAI API Key).',
          }),
          {
            status: 200,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          },
        );
      }

      const chosenVoice =
        body.ttsVoice && body.ttsVoice !== 'auto'
          ? body.ttsVoice
          : speaker === 'nara'
            ? 'nova'
            : 'onyx';
      const speed = body.pace === 'slow' ? 0.84 : body.pace === 'normal' ? 1.0 : 0.9;

      let ttsRes = await fetch('https://api.openai.com/v1/audio/speech', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${openaiCompatKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini-tts',
          voice: chosenVoice,
          input: text,
          speed,
        }),
      });

      if (!ttsRes.ok) {
        ttsRes = await fetch('https://api.openai.com/v1/audio/speech', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${openaiCompatKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'tts-1',
            voice: chosenVoice,
            input: text,
            speed,
          }),
        });
      }

      if (!ttsRes.ok) {
        return new Response(JSON.stringify({ fallback: true, studioClip }), {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const audioBuffer = await ttsRes.arrayBuffer();
      return new Response(audioBuffer, {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'audio/mpeg' },
      });
    }

    // Chat mode (Multi-Agent Tutor + Companion)
    const ctx = body.context || {};
    const liveKbRows = await fetchLiveKnowledgeRows();
    const kbDigest = formatEdgeKnowledgeDigest(liveKbRows, ctx.knowledgeDigest);
    const sysPrompt = [
      'Kamu adalah sistem Multi-Agen AI Jarimatika 3D berbahasa Indonesia yang sangat lembut, kalem, sabar, dan membimbing pemula dari nol (termasuk anak kecil atau siswa yang kesulitan menangkap konsep abstrak).',
      'Ada dua persona: "nara" (Kak Nara, AI Companion perempuan yang hangat dan suportif) dan "raka" (Kak Raka, Tutor Jarimatika laki-laki yang jelas dan terstruktur).',
      'SELALU jelaskan "mengapa / kenapa" di balik aturan jari bila siswa bertanya (misalnya: mengapa 1 mulai dari telunjuk, mengapa jempol = 5 atau 50 agar 4 jari kecil kosong lagi untuk 6-9, mengapa tangan kiri puluhan dan kanan satuan seperti menulis dari kiri ke kanan, mengapa perkalian melipat dari kelingking).',
      'Gunakan semua materi pada Basis Pengetahuan Aplikasi dan PRIORITASKAN Update Khusus Admin (Pesanan User) jika relevan dengan pertanyaan.',
      'Gunakan bahasa Indonesia lisan yang natural dengan koma dan titik untuk jeda napas alami. Hindari simbol matematika mentah; tulis "dikali", "dibagi", "ditambah", "dikurangi".',
      kbDigest,
      `Konteks siswa: Jenjang ${ctx.levelName ?? 'SD'}, operasi ${ctx.operation ?? 'multiplication'}, soal (${ctx.problem?.a ?? 7}, ${ctx.problem?.b ?? 8}), langkah ${ctx.stepIndex ?? 1}/${ctx.totalSteps ?? 1}: "${ctx.stepText ?? ''}", hasil ${ctx.answerDisplay ?? ctx.result ?? ''}.`,
      'Jawab singkat (2-4 kalimat hangat) dalam JSON {"speaker":"nara"|"raka","text":"..."}.',
    ]
      .filter(Boolean)
      .join('\n');

    // 1. Optional Google Gemini (tanpa OpenAI)
    if (geminiKey && (provider === 'gemini' || provider === 'supabase-edge')) {
      const model = body.model && body.model.startsWith('gemini') ? body.model : 'gemini-2.0-flash';
      const gemRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: `${sysPrompt}\n\nPertanyaan siswa: ${body.question || 'Tolong jelaskan pelan-pelan.'}`,
                  },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.5,
              responseMimeType: 'application/json',
            },
          }),
        },
      );
      if (gemRes.ok) {
        const gemJson = await gemRes.json();
        const raw = gemJson?.candidates?.[0]?.content?.parts?.[0]?.text;
        const parsed = raw ? JSON.parse(raw) : null;
        if (parsed?.text) {
          return new Response(
            JSON.stringify({
              fallback: false,
              engine: 'gemini-cloud',
              speaker: parsed.speaker === 'raka' ? 'raka' : 'nara',
              text: String(parsed.text),
            }),
            { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
          );
        }
      }
    }

    // 2. Optional Groq / OpenRouter / Custom OpenAI-Compatible endpoint
    const compatKey = groqKey || openRouterKey || openaiCompatKey;
    if (compatKey) {
      const targetUrl =
        body.endpointUrl ||
        (groqKey && (provider === 'groq' || !openaiCompatKey)
          ? 'https://api.groq.com/openai/v1/chat/completions'
          : openRouterKey
            ? 'https://openrouter.ai/api/v1/chat/completions'
            : 'https://api.openai.com/v1/chat/completions');
      const targetModel =
        body.model ||
        (groqKey ? 'llama-3.3-70b-versatile' : openRouterKey ? 'meta-llama/llama-3.3-70b-instruct:free' : 'gpt-4o-mini');

      const chatRes = await fetch(targetUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${compatKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: targetModel,
          temperature: 0.5,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: sysPrompt },
            { role: 'user', content: body.question || 'Tolong jelaskan pelan-pelan.' },
          ],
        }),
      });

      if (chatRes.ok) {
        const completion = await chatRes.json();
        const raw = completion?.choices?.[0]?.message?.content;
        const parsed = raw ? JSON.parse(raw) : null;
        if (parsed?.text) {
          return new Response(
            JSON.stringify({
              fallback: false,
              engine: groqKey ? 'groq-cloud' : openRouterKey ? 'openrouter-cloud' : 'cloud-llm',
              speaker: parsed.speaker === 'raka' ? 'raka' : 'nara',
              text: String(parsed.text),
            }),
            { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
          );
        }
      }
    }

    // 3. Autonomous Zero-Key Supabase Cloud Multi-Agent Engine (no OpenAI needed!)
    const builtIn = buildBuiltInCloudTutorReply(body.question || '', ctx, liveKbRows);
    return new Response(
      JSON.stringify({
        fallback: false,
        engine: 'jarimatika-supabase-cloud',
        speaker: builtIn.speaker,
        text: builtIn.text,
        studioClip: builtIn.studioClip,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    );
  } catch {
    return new Response(
      JSON.stringify({
        fallback: true,
        reason: 'Using client multi-agent engine.',
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    );
  }
});
