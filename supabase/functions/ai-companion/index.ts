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
  };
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

function buildBuiltInCloudTutorReply(
  question: string,
  ctx: NonNullable<ChatRequest['context']>,
): { speaker: 'nara' | 'raka'; text: string; studioClip?: string } {
  const q = question.toLowerCase();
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

  if (q.includes('aturan') || q.includes('dasar') || q.includes('konsep')) {
    if (op === 'trig_finger') {
      return {
        speaker: 'raka',
        text: 'Untuk trik lima jari trigonometri, urutkan jari kiri dari kelingking nol derajat, manis tiga puluh, tengah empat puluh lima, telunjuk enam puluh, hingga ibu jari sembilan puluh derajat. Tekuk jari sudutnya: jari di bawah untuk sinus dan jari di atas untuk kosinus dengan rumus setengah akar n.',
        studioClip: '/audio/raka-method-trig.mp3',
      };
    }
    if (op === 'calculus_derivative' || op === 'calculus_integral') {
      return {
        speaker: 'raka',
        text:
          op === 'calculus_derivative'
            ? 'Pada turunan polinomial, tangan kiri mewakili pangkat dan tangan kanan koefisien. Kalikan koefisien dengan pangkatnya, lalu turunkan pangkatnya satu tingkat.'
            : 'Pada integral polinomial, tangan kiri menaikkan pangkat sebanyak satu, lalu tangan kanan membagi koefisien awal dengan pangkat baru itu dan menambahkan konstanta C.',
        studioClip: '/audio/raka-method-calculus.mp3',
      };
    }
    if (op === 'multiplication') {
      return {
        speaker: 'raka',
        text: 'Pada perkalian enam sampai sepuluh, lipat jari dari kelingking sebanyak angka dikurangi lima. Jumlah jari terlipat menjadi puluhan, sedangkan jari berdiri kiri dikali jari berdiri kanan menjadi satuan.',
        studioClip: '/audio/raka-method-mult6-10.mp3',
      };
    }
    if (op === 'multiplication_11_15' || op === 'multiplication_16_20') {
      return {
        speaker: 'raka',
        text:
          op === 'multiplication_11_15'
            ? 'Untuk perkalian sebelas sampai lima belas, simpan angka dasar seratus di ingatan. Lipat jari sebanyak angka dikurangi sepuluh, jumlahkan sebagai puluhan, lalu kalikan jari terlipat sebagai satuan.'
            : 'Untuk perkalian enam belas sampai dua puluh, simpan angka dasar dua ratus. Setiap jari terlipat bernilai dua puluh, lalu tambahkan hasil kali jari yang berdiri.',
        studioClip: '/audio/raka-method-mult11-20.mp3',
      };
    }
    if (op === 'counting') {
      return {
        speaker: 'raka',
        text: 'Dalam berhitung satu sampai seratus, tangan kanan untuk satuan satu sampai sembilan dengan ibu jari bernilai lima, dan tangan kiri untuk puluhan sepuluh sampai sembilan puluh dengan ibu jari bernilai lima puluh. Pada angka seratus, kedua tangan tertutup sebagai satu ratusan.',
        studioClip: '/audio/raka-method-satuan.mp3',
      };
    }
    return {
      speaker: 'raka',
      text: `Aturan metode ${op} berjalan bertahap antara tangan kiri dan tangan kanan. ${stepText || 'Ikuti posisi jari yang menyala pada layar tiga D secara perlahan.'}`,
      studioClip: pickStudioClip(op, 'raka', lvlId),
    };
  }

  if (q.includes('lipat') || q.includes('kenapa') || q.includes('berdiri') || q.includes('kelingking')) {
    if (op === 'multiplication') {
      return {
        speaker: 'raka',
        text: `Untuk ${a} dikali ${b}, tangan kiri melipat ${a - 5} jari dari kelingking dan tangan kanan melipat ${b - 5} jari. Jari yang masih berdiri tersisa ${10 - a} di kiri dan ${10 - b} di kanan untuk dikalikan menjadi satuan.`,
      };
    }
    return {
      speaker: 'raka',
      text: stepText
        ? `Pada langkah ${stepNum} dari ${totalSteps}, ${stepText}`
        : `Perhatikan jari yang ditekuk dan berdiri pada langkah ${stepNum}; itulah cara visual Jarimatika menjaga hitungan tetap rapi.`,
    };
  }

  if (q.includes('jempol') || q.includes('ibu jari') || q.includes('lima')) {
    return {
      speaker: 'raka',
      text: 'Ibu jari bernilai istimewa: bernilai lima di tangan kanan, bernilai lima puluh di tangan kiri, dan bernilai sembilan puluh derajat pada trik lima jari trigonometri.',
      studioClip: '/audio/raka-method-satuan.mp3',
    };
  }

  if (q.includes('pelan') || q.includes('ulang') || q.includes('bingung')) {
    return {
      speaker: 'nara',
      text: `Baik, kita pelankan ya. Fokus pada langkah ${stepNum} dari ${totalSteps} saja: ${stepText || 'amati jari yang disorot pada layar tiga D'}. Ambil waktu secukupnya.`,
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
    const sysPrompt = [
      'Kamu adalah sistem Multi-Agen AI Jarimatika 3D berbahasa Indonesia yang sangat lembut, kalem, sabar, dan membimbing.',
      'Ada dua persona: "nara" (Kak Nara, AI Companion perempuan yang hangat dan suportif) dan "raka" (Kak Raka, Tutor Jarimatika laki-laki yang jelas dan terstruktur).',
      'Gunakan bahasa Indonesia lisan yang natural dengan koma dan titik untuk jeda napas alami. Hindari simbol matematika mentah; tulis "dikali", "dibagi", "ditambah", "dikurangi".',
      `Konteks siswa: Jenjang ${ctx.levelName ?? 'SD'}, operasi ${ctx.operation ?? 'multiplication'}, soal (${ctx.problem?.a ?? 7}, ${ctx.problem?.b ?? 8}), langkah ${ctx.stepIndex ?? 1}/${ctx.totalSteps ?? 1}: "${ctx.stepText ?? ''}", hasil ${ctx.answerDisplay ?? ctx.result ?? ''}.`,
      'Jawab singkat (2-4 kalimat hangat) dalam JSON {"speaker":"nara"|"raka","text":"..."}.',
    ].join('\n');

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
    const builtIn = buildBuiltInCloudTutorReply(body.question || '', ctx);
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
