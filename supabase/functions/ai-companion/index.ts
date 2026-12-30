// Supabase Edge Function: ai-companion
// Provides multi-agent conversational tutoring (Kak Nara & Kak Raka) and
// optional Cloud Neural TTS with calm, gentle Indonesian prosody.
// Falls back cleanly ({ fallback: true }) when no external AI key is configured.

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

interface ChatRequest {
  mode: 'chat' | 'tts';
  question?: string;
  text?: string;
  speaker?: 'nara' | 'raka';
  pace?: 'slow' | 'calm' | 'normal';
  apiKey?: string;
  model?: string;
  ttsVoice?: string;
  context?: {
    levelName?: string;
    operation?: string;
    problem?: { a: number; b: number };
    stepIndex?: number;
    totalSteps?: number;
    stepText?: string;
    result?: number;
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = (await req.json()) as ChatRequest;
    const apiKey = body.apiKey || Deno.env.get('OPENAI_API_KEY') || '';

    if (!apiKey) {
      return new Response(
        JSON.stringify({
          fallback: true,
          reason: 'No external AI key configured; using built-in multi-agent engine.',
        }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        },
      );
    }

    if (body.mode === 'tts') {
      const text = (body.text || '').trim();
      if (!text) {
        return new Response(JSON.stringify({ error: 'Missing text' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const speaker = body.speaker === 'raka' ? 'raka' : 'nara';
      const chosenVoice =
        body.ttsVoice && body.ttsVoice !== 'auto'
          ? body.ttsVoice
          : speaker === 'nara'
            ? 'nova'
            : 'onyx';
      const speed = body.pace === 'slow' ? 0.84 : body.pace === 'normal' ? 1.0 : 0.9;

      // Try gpt-4o-mini-tts first for explicit calm/gentle Indonesian prosody instructions,
      // fallback to tts-1 if unsupported on the key.
      let ttsRes = await fetch('https://api.openai.com/v1/audio/speech', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini-tts',
          voice: chosenVoice,
          input: text,
          speed,
          instructions:
            speaker === 'nara'
              ? 'Speak natural Indonesian with a very gentle, warm, calm, soothing mentor voice. Use natural pauses between clauses, clear unhurried articulation, and never sound robotic.'
              : 'Speak natural Indonesian with a calm, steady, reassuring tutor voice. Articulate numbers clearly with natural pauses between calculation steps, warm and unhurried.',
        }),
      });

      if (!ttsRes.ok) {
        ttsRes = await fetch('https://api.openai.com/v1/audio/speech', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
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
        return new Response(JSON.stringify({ fallback: true }), {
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
      'Ada dua persona: "nara" (Kak Nara, AI Companion perempuan yang hangat, menenangkan, dan suportif) dan "raka" (Kak Raka, Tutor Jarimatika laki-laki yang jelas, terstruktur, dan sabar).',
      'Gunakan bahasa Indonesia lisan yang natural dengan tanda koma dan titik untuk jeda napas alami. Hindari simbol matematika mentah; tulis "dikali", "dibagi", "ditambah", "dikurangi" agar nyaman didengar.',
      `Konteks siswa saat ini: Jenjang ${ctx.levelName ?? 'SD'}, operasi ${ctx.operation ?? 'multiplication'}, soal (${ctx.problem?.a ?? 7}, ${ctx.problem?.b ?? 8}), langkah ${ctx.stepIndex ?? 1}/${ctx.totalSteps ?? 1}: "${ctx.stepText ?? ''}", jawaban akhir ${ctx.result ?? ''}.`,
      'Jawab singkat (2-4 kalimat hangat) dalam format JSON {"speaker":"nara"|"raka","text":"..."}.',
    ].join('\n');

    const chatRes = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: body.model || 'gpt-4o-mini',
        temperature: 0.5,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: sysPrompt },
          { role: 'user', content: body.question || 'Tolong jelaskan pelan-pelan.' },
        ],
      }),
    });

    if (!chatRes.ok) {
      return new Response(JSON.stringify({ fallback: true }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const completion = await chatRes.json();
    const raw = completion?.choices?.[0]?.message?.content;
    const parsed = raw ? JSON.parse(raw) : null;
    if (!parsed?.text) {
      return new Response(JSON.stringify({ fallback: true }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(
      JSON.stringify({
        fallback: false,
        speaker: parsed.speaker === 'raka' ? 'raka' : 'nara',
        text: parsed.text,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    );
  } catch {
    return new Response(JSON.stringify({ fallback: true }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
