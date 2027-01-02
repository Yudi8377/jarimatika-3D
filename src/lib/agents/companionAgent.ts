import { runCurriculumAgent, getLevelStudioClip } from './curriculumAgent';
import { answerTechnicalQuestion, buildTutorStepNarration } from './tutorAgent';
import { buildProsodySegments } from './prosodyAgent';
import { buildMistakeAnalysis } from './mistakeCoach';
import { parseMathQuestion } from './mathQuestionParser';
import {
  BASE_JARIMATIKA_KNOWLEDGE,
  buildKnowledgeDigestForCloud,
  buildKnowledgeOverviewAnswer,
  captureAutonomousKnowledge,
  isKnowledgeInventoryQuestion,
  searchKnowledgeBase,
  searchTreasureVault,
} from './knowledgeBase';
import type {
  AgentContext,
  AgentTrace,
  CloudAIConfig,
  CompanionMessage,
  NaturalNarration,
  VaultCaptureMeta,
  VoicePace,
} from './types';

function makeId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function createCompanionWelcome(ctx: AgentContext): CompanionMessage {
  const diag = runCurriculumAgent(ctx);
  const nameGreeting = ctx.userName ? ` ${ctx.userName}` : '';
  const studioClip = getLevelStudioClip(ctx.levelId);

  let text = '';
  if (ctx.levelId === 'paud') {
    text = `Halo adik manis${nameGreeting}! Aku Kak Nara, teman belajarmu. Jangan buru-buru ya... kita kenalan dulu sebelum mulai melihat jari tangan bersama Kak Raka.`;
  } else if (ctx.levelId === 'sd') {
    text = `Halo${nameGreeting}! Aku Kak Nara, pendamping belajarmu untuk jenjang SD. Tarik napas pelan ya — sapa dulu, lalu klik Mulai Penjelasan saat kamu siap.`;
  } else if (ctx.levelId === 'smp' || ctx.levelId === 'sma') {
    text = `Halo${nameGreeting}! Aku Kak Nara, siap menemanimu melatih hitung mental ${ctx.levelName} dengan tenang. Mulai pelan-pelan kapan pun kamu siap ya.`;
  } else {
    text = `Selamat datang${nameGreeting}! Aku Kak Nara, teman belajarmu di sesi Umum. Mari berlatih dengan santai, satu pola jari pada satu waktu.`;
  }

  return {
    id: makeId(),
    speaker: 'nara',
    agentLabel: 'Kak Nara · AI Companion',
    text,
    studioClip: ctx.userName ? undefined : studioClip,
    timestamp: Date.now(),
    traces: [
      {
        role: 'curriculum',
        label: 'Agen Kurikulum',
        summary: diag.advice,
      },
      {
        role: 'companion',
        label: 'Kak Nara',
        summary: `Menyapa ${ctx.userName ?? `jenjang ${ctx.levelName}`}`,
      },
    ],
  };
}

export function createPersonalizedIntroNarration(
  ctx: AgentContext,
  pace: VoicePace,
  screen: 'home' | 'learn',
): NaturalNarration {
  const diag = runCurriculumAgent(ctx);
  const name = ctx.userName?.trim() || '';
  const salutation = name ? `Halo ${name}!` : 'Halo teman belajar!';
  const text =
    screen === 'home'
      ? `${salutation} Selamat datang di Jarimatika 3D. Aku Kak Nara, pendamping belajarmu. Tarik napas pelan ya — kamu bisa memilih Mulai Belajar atau Mode Latihan kapan pun kamu siap.`
      : `${salutation} Aku Kak Nara, teman belajarmu. Kita berada di jenjang ${ctx.levelName}. Tidak perlu terburu-buru ya — klik tombol Mulai Tutorial kapan pun kamu siap agar Kak Raka memandu jarimu langkah demi langkah.`;

  return {
    speaker: 'nara',
    displayText: text,
    studioClip: name ? undefined : getLevelStudioClip(ctx.levelId),
    segments: buildProsodySegments(text, pace, diag.pace),
    traces: [
      {
        role: 'companion',
        label: 'Kak Nara',
        summary: name ? `Sapaan hangat untuk ${name}` : `Sapaan awal jenjang ${ctx.levelName}`,
      },
    ],
  };
}

export function createPracticeReaction(
  ctx: AgentContext,
  isCorrect: boolean,
  chosenText?: string,
  analysisOverride?: ReturnType<typeof buildMistakeAnalysis>,
): CompanionMessage {
  const diag = runCurriculumAgent(ctx);

  if (isCorrect) {
    const text =
      ctx.streakCorrect >= 3
        ? `Luar biasa, sudah ${ctx.streakCorrect} kali benar berturut-turut! Fokusmu sangat tenang dan rapi. Lanjut ke soal berikutnya saat kamu siap ya.`
        : `Hebat sekali, jawabanmu tepat! Tenang dan teliti memang kuncinya. Yuk lanjut pelan-pelan ke soal berikutnya.`;

    return {
      id: makeId(),
      speaker: 'nara',
      agentLabel: 'Kak Nara · Apresiasi',
      text,
      studioClip: '/audio/nara-praise.mp3',
      timestamp: Date.now(),
      traces: [
        { role: 'companion', label: 'Kak Nara', summary: 'Memberi apresiasi hangat' },
        { role: 'curriculum', label: 'Agen Kurikulum', summary: diag.advice },
      ],
    };
  }

  const analysis =
    analysisOverride ??
    buildMistakeAnalysis(
      ctx.opId,
      ctx.levelId,
      ctx.problem,
      ctx.solution,
      chosenText ?? ctx.chosenAnswer ?? '',
      false,
    );

  const opener =
    ctx.streakWrong >= 2
      ? 'Tidak apa-apa kalau masih keliru, tarik napas pelan dulu ya.'
      : 'Belum tepat, tidak apa-apa kok.';

  const text = `${opener} ${analysis.diagnosis} ${analysis.memoryTrick}`;

  return {
    id: makeId(),
    speaker: 'nara',
    agentLabel: 'Kak Nara · Analisis & Trik',
    text,
    timestamp: Date.now(),
    traces: [
      { role: 'companion', label: 'Kak Nara', summary: 'Menenangkan & menganalisis kesalahan' },
      { role: 'tutor', label: 'Kak Raka', summary: 'Menyiapkan pembahasan 3D + trik serupa' },
    ],
  };
}

export function orchestrateStepTutorial(
  ctx: AgentContext,
  pace: VoicePace,
): NaturalNarration {
  const diag = runCurriculumAgent(ctx);
  return buildTutorStepNarration(ctx, diag, pace);
}

async function tryEdgeCompanionChat(
  question: string,
  ctx: AgentContext,
  cloudConfig?: CloudAIConfig,
): Promise<{
  text: string;
  speaker: 'nara' | 'raka';
  engine?: string;
  studioClip?: string;
  vaultCapture?: VaultCaptureMeta;
} | null> {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  if (!supabaseUrl || !supabaseKey) return null;

  const kb =
    ctx.knowledgeEntries && ctx.knowledgeEntries.length > 0
      ? ctx.knowledgeEntries
      : BASE_JARIMATIKA_KNOWLEDGE;

  try {
    const res = await fetch(`${supabaseUrl}/functions/v1/ai-companion`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
      },
      body: JSON.stringify({
        mode: 'chat',
        question,
        provider: cloudConfig?.provider ?? 'supabase-edge',
        endpointUrl: cloudConfig?.endpointUrl || undefined,
        apiKey: cloudConfig?.apiKey || undefined,
        model: cloudConfig?.model || undefined,
        context: {
          levelId: ctx.levelId,
          levelName: ctx.levelName,
          operation: ctx.opId,
          templateKind: ctx.problem.templateKind,
          problem: ctx.problem,
          stepIndex: ctx.stepIndex + 1,
          totalSteps: ctx.solution.steps.length,
          stepText: ctx.step.text,
          result: ctx.solution.result,
          answerDisplay: ctx.solution.answerDisplay,
          knowledgeDigest: buildKnowledgeDigestForCloud(kb),
        },
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.fallback || !data?.text) return null;
    return {
      text: String(data.text),
      speaker: data.speaker === 'raka' ? 'raka' : 'nara',
      engine: typeof data.engine === 'string' ? data.engine : 'jarimatika-supabase-cloud',
      studioClip: typeof data.studioClip === 'string' ? data.studioClip : undefined,
      vaultCapture:
        data.vaultCapture && typeof data.vaultCapture === 'object'
          ? (data.vaultCapture as VaultCaptureMeta)
          : undefined,
    };
  } catch {
    return null;
  }
}

export async function askMultiAgentCompanion(
  question: string,
  ctx: AgentContext,
  options?: { useCloudIfAvailable?: boolean; cloudConfig?: CloudAIConfig; pace?: VoicePace },
): Promise<{ message: CompanionMessage; narration: NaturalNarration }> {
  const diag = runCurriculumAgent(ctx);
  const pace = options?.pace ?? 'calm';
  const q = question.toLowerCase().trim();

  // 0. Explicit math question asked by user (e.g. "-74 + 23 x 4/5", "berapa hasil dari -10 +4", "biner 42", "sin 30"):
  // Solve deterministically, explain why + step-by-step, capture Vault if out-of-module, AND return playable 3D animation!
  const resolved = parseMathQuestion(question);
  if (resolved) {
    let vaultCapture: VaultCaptureMeta | undefined;
    if (resolved.isOutOfModule && resolved.captureCandidate) {
      const cand = resolved.captureCandidate;
      const capRes = await captureAutonomousKnowledge({
        slug: cand.slug,
        existingVaultSlug: cand.existingVaultSlug,
        title: cand.title,
        answerSummary: cand.summary,
        whyExplanation: cand.whyExplanation,
        stepByStepGuide: cand.stepGuide,
        question,
        formulaNotation: cand.formulaNotation,
        suggestedTemplate: cand.suggestedTemplate,
        keywords: cand.keywords,
        levelIds: [resolved.levelId],
        operationId: resolved.opId,
      });
      vaultCapture = {
        slug: capRes.slug || cand.slug,
        title: cand.title,
        isNew: capRes.created,
        isOutOfModule: true,
        releaseStatus: 'vault_treasure',
        moduleRequested: false,
        requestCount: capRes.requestCount,
        suggestedTemplate: cand.suggestedTemplate,
        formulaNotation: cand.formulaNotation,
        sampleQuestion: question,
      };
    }

    const segments = buildProsodySegments(resolved.explanationText, pace, diag.pace);
    const traces: AgentTrace[] = [
      {
        role: 'tutor',
        label: `Kak Raka · Hitung (${resolved.label} = ${resolved.answerDisplay})`,
        summary: 'Menjawab soal spesifik + menyiapkan animasi 3D',
      },
      {
        role: 'companion',
        label: 'Kak Nara · Penjelasan Mengapa',
        summary: 'Menjelaskan alasan logis langkah demi langkah',
      },
      ...(vaultCapture
        ? [
            {
              role: 'knowledge' as const,
              label: 'Brankas Pakar · Di Luar Modul',
              summary: 'Tercatat otomatis di Database untuk evaluasi Admin',
            },
          ]
        : []),
      { role: 'prosody', label: 'Agen Prosodi', summary: `${segments.length} segmen berjeda` },
    ];
    return {
      message: {
        id: makeId(),
        speaker: 'nara',
        agentLabel: `Kak Nara & Kak Raka · Jawab ${resolved.label}`,
        text: resolved.explanationText,
        timestamp: Date.now(),
        traces,
        resolvedQuestion: resolved,
        vaultCapture,
      },
      narration: {
        speaker: 'nara',
        displayText: resolved.explanationText,
        segments,
        traces,
      },
    };
  }

  // Check emotional / breathing / progress intent next for Kak Nara
  if (
    q.includes('napas') ||
    q.includes('jeda') ||
    q.includes('lelah') ||
    q.includes('capek') ||
    q.includes('takut') ||
    q.includes('stres')
  ) {
    const text =
      'Tentu, kita berhenti sejenak ya. Tarik napas perlahan selama tiga detik... lalu embuskan pelan. Matematika bukan lomba lari. Kalau sudah lebih tenang, klik langkah berikutnya saat kamu siap.';
    const segments = buildProsodySegments(text, 'slow', 'gentle');
    const traces: AgentTrace[] = [
      { role: 'companion', label: 'Kak Nara', summary: 'Memandu jeda tenang' },
      { role: 'prosody', label: 'Agen Prosodi', summary: 'Tempo sangat pelan & lembut' },
    ];
    return {
      message: {
        id: makeId(),
        speaker: 'nara',
        agentLabel: 'Kak Nara · Pendamping',
        text,
        studioClip: '/audio/nara-welcome.mp3',
        timestamp: Date.now(),
        traces,
      },
      narration: {
        speaker: 'nara',
        displayText: text,
        studioClip: '/audio/nara-welcome.mp3',
        segments,
        traces,
      },
    };
  }

  if (q.includes('skor') || q.includes('progres') || q.includes('nilai') || q.includes('perkembangan')) {
    const acc =
      diag.recentAccuracy !== null
        ? `ketepatan latihan terakhirmu sekitar ${diag.recentAccuracy} persen dari ${diag.totalAttempts} percobaan`
        : ctx.sessionScore.total > 0
          ? `skor sesi ini ${ctx.sessionScore.correct} benar dari ${ctx.sessionScore.total} soal`
          : 'kamu belum mengerjakan latihan pada operasi ini';

    const text = `Dari catatan Agen Kurikulum, ${acc}. ${diag.advice} Terus berlatih pelan-pelan ya, aku menemanimu di sini.`;
    const segments = buildProsodySegments(text, pace, diag.pace);
    const traces: AgentTrace[] = [
      { role: 'curriculum', label: 'Agen Kurikulum', summary: 'Menganalisis riwayat belajar' },
      { role: 'companion', label: 'Kak Nara', summary: 'Menyampaikan umpan balik suportif' },
    ];
    return {
      message: {
        id: makeId(),
        speaker: 'nara',
        agentLabel: 'Kak Nara · Refleksi Progres',
        text,
        timestamp: Date.now(),
        traces,
      },
      narration: { speaker: 'nara', displayText: text, segments, traces },
    };
  }

  const kb =
    ctx.knowledgeEntries && ctx.knowledgeEntries.length > 0
      ? ctx.knowledgeEntries
      : BASE_JARIMATIKA_KNOWLEDGE;

  if (isKnowledgeInventoryQuestion(question)) {
    const overviewText = buildKnowledgeOverviewAnswer(kb);
    const segments = buildProsodySegments(overviewText, pace, diag.pace);
    const traces: AgentTrace[] = [
      {
        role: 'knowledge',
        label: `Basis Pengetahuan (${kb.filter((e) => e.is_active).length} materi)`,
        summary: 'Merangkum pengetahuan dasar & update admin',
      },
      { role: 'companion', label: 'Kak Nara', summary: 'Menampilkan daftar materi Jarimatika' },
    ];
    return {
      message: {
        id: makeId(),
        speaker: 'nara',
        agentLabel: 'Kak Nara · Basis Pengetahuan Lengkap',
        text: overviewText,
        timestamp: Date.now(),
        traces,
      },
      narration: { speaker: 'nara', displayText: overviewText, segments, traces },
    };
  }

  // Update Pengetahuan Khusus Admin (sesuai pesanan user) diprioritaskan bila memang topik tsb yang paling cocok!
  const bestKbMatch = searchKnowledgeBase(question, kb, ctx.opId, ctx.levelId);
  if (bestKbMatch?.entry.source === 'admin_update') {
    const e = bestKbMatch.entry;
    const reqNote = e.requested_by ? ` (Materi khusus: ${e.requested_by})` : '';
    const adminText = [
      `${e.title}${reqNote}: ${e.answer_summary}`,
      e.why_explanation ? `Mengapa demikian? ${e.why_explanation}` : '',
      e.step_by_step_guide ? `Panduan jari: ${e.step_by_step_guide}` : '',
    ]
      .filter(Boolean)
      .join(' ');
    const segments = buildProsodySegments(adminText, pace, diag.pace);
    const traces: AgentTrace[] = [
      {
        role: 'knowledge',
        label: `Update Admin${e.requested_by ? ` · ${e.requested_by}` : ''}`,
        summary: e.title,
      },
      { role: 'companion', label: 'Kak Nara', summary: 'Menyampaikan materi pesanan khusus' },
      { role: 'prosody', label: 'Agen Prosodi', summary: `${segments.length} segmen jeda` },
    ];
    return {
      message: {
        id: makeId(),
        speaker: 'nara',
        agentLabel: 'Kak Nara · Update Pengetahuan Admin',
        text: adminText,
        timestamp: Date.now(),
        traces,
      },
      narration: { speaker: 'nara', displayText: adminText, segments, traces },
    };
  }

  // Optional Cloud AI via Supabase Edge Function (works with 0 keys via built-in engine, or Gemini/Groq/etc.)
  if (options?.useCloudIfAvailable) {
    const cloudReply = await tryEdgeCompanionChat(question, ctx, options.cloudConfig);
    if (cloudReply) {
      const segments = buildProsodySegments(cloudReply.text, pace, diag.pace);
      const engineLabel =
        cloudReply.engine === 'gemini-cloud'
          ? 'Gemini Cloud'
          : cloudReply.engine === 'groq-cloud'
            ? 'Groq Cloud'
            : cloudReply.engine === 'openrouter-cloud'
              ? 'OpenRouter Cloud'
              : 'Supabase Cloud (Tanpa API Key)';
      const traces: AgentTrace[] = [
        { role: 'curriculum', label: 'Agen Kurikulum', summary: `Konteks ${ctx.levelName}` },
        {
          role: cloudReply.speaker === 'raka' ? 'tutor' : 'companion',
          label: `${cloudReply.speaker === 'raka' ? 'Kak Raka' : 'Kak Nara'} (${engineLabel})`,
          summary: 'Respons multi-agen cloud',
        },
        ...(cloudReply.vaultCapture?.isOutOfModule
          ? [
              {
                role: 'knowledge' as const,
                label: 'Brankas Pakar · Tercatat Otonom',
                summary: cloudReply.vaultCapture.title,
              },
            ]
          : []),
        { role: 'prosody', label: 'Agen Prosodi', summary: `${segments.length} segmen berjeda` },
      ];
      return {
        message: {
          id: makeId(),
          speaker: cloudReply.speaker,
          agentLabel:
            cloudReply.speaker === 'raka'
              ? 'Kak Raka · Tutor Cloud'
              : 'Kak Nara · Companion Cloud',
          text: cloudReply.text,
          studioClip: cloudReply.studioClip,
          timestamp: Date.now(),
          traces,
          vaultCapture: cloudReply.vaultCapture,
        },
        narration: {
          speaker: cloudReply.speaker,
          displayText: cloudReply.text,
          studioClip: cloudReply.studioClip,
          segments,
          traces,
        },
      };
    }
  }

  // Collaborative local multi-agent reasoning: Tutor explains math (including private Treasure Vault), Companion adds gentle framing
  const tutorAns = answerTechnicalQuestion(question, ctx, diag);
  let localVaultCapture: VaultCaptureMeta | undefined;
  if (tutorAns.matchedVaultEntry) {
    const v = tutorAns.matchedVaultEntry;
    const capRes = await captureAutonomousKnowledge({
      slug: v.slug,
      existingVaultSlug: v.slug,
      title: v.title,
      answerSummary: v.answer_summary,
      whyExplanation: v.why_explanation,
      stepByStepGuide: v.step_by_step_guide,
      question,
      formulaNotation: v.formula_notation,
      suggestedTemplate: v.suggested_template ?? 'jarimatika_advanced',
      keywords: v.keywords,
      levelIds: v.level_ids,
      operationId: v.operation_id ?? ctx.opId,
    });
    localVaultCapture = {
      slug: capRes.slug || v.slug,
      title: v.title,
      isNew: capRes.created,
      isOutOfModule: true,
      releaseStatus: 'vault_treasure',
      moduleRequested: Boolean(v.module_requested),
      requestCount: capRes.requestCount,
      suggestedTemplate: v.suggested_template ?? 'jarimatika_advanced',
      formulaNotation: v.formula_notation,
      sampleQuestion: question,
    };
  } else {
    // Also double-check Vault in case answerTechnicalQuestion hit a generic fallback for an advanced term
    const fallbackVault = searchTreasureVault(question, ctx.opId, ctx.levelId);
    if (fallbackVault) {
      const v = fallbackVault.entry;
      const capRes = await captureAutonomousKnowledge({
        slug: v.slug,
        existingVaultSlug: v.slug,
        title: v.title,
        answerSummary: v.answer_summary,
        whyExplanation: v.why_explanation,
        stepByStepGuide: v.step_by_step_guide,
        question,
        formulaNotation: v.formula_notation,
        suggestedTemplate: v.suggested_template ?? 'jarimatika_advanced',
        keywords: v.keywords,
        levelIds: v.level_ids,
        operationId: v.operation_id ?? ctx.opId,
      });
      localVaultCapture = {
        slug: v.slug,
        title: v.title,
        isNew: capRes.created,
        isOutOfModule: true,
        releaseStatus: 'vault_treasure',
        moduleRequested: Boolean(v.module_requested),
        requestCount: capRes.requestCount,
        suggestedTemplate: v.suggested_template ?? 'jarimatika_advanced',
        formulaNotation: v.formula_notation,
        sampleQuestion: question,
      };
    }
  }

  const companionWrap =
    diag.pace === 'gentle'
      ? `${tutorAns.text} Pelan-pelan saja ya, tidak usah terburu-buru.`
      : tutorAns.text;

  const segments = buildProsodySegments(companionWrap, pace, diag.pace);
  const traces: AgentTrace[] = [
    ...(tutorAns.matchedKnowledge
      ? [
          {
            role: 'knowledge' as const,
            label:
              tutorAns.matchedKnowledge.source === 'admin_update'
                ? 'Update Admin (Pesanan User)'
                : 'Basis Pengetahuan Jarimatika',
            summary: tutorAns.matchedKnowledge.title,
          },
        ]
      : []),
    ...(localVaultCapture
      ? [
          {
            role: 'knowledge' as const,
            label: 'Brankas Pakar · Di Luar Modul',
            summary: `${localVaultCapture.title} (tercatat otomatis ke Database)`,
          },
        ]
      : []),
    { role: 'curriculum', label: 'Agen Kurikulum', summary: `Jenjang ${ctx.levelName} (${diag.pace})` },
    { role: 'tutor', label: 'Kak Raka · Tutor 3D', summary: 'Menjelaskan logika formasi jari' },
    { role: 'companion', label: 'Kak Nara', summary: 'Menyesuaikan nada lembut & membimbing' },
    { role: 'prosody', label: 'Agen Prosodi', summary: `${segments.length} segmen jeda` },
  ];

  return {
    message: {
      id: makeId(),
      speaker: localVaultCapture ? 'nara' : 'raka',
      agentLabel: localVaultCapture ? 'Kak Nara & Kak Raka · Brankas Pakar' : 'Kak Raka & Kak Nara',
      text: companionWrap,
      studioClip: tutorAns.studioClip,
      timestamp: Date.now(),
      traces,
      vaultCapture: localVaultCapture,
    },
    narration: {
      speaker: localVaultCapture ? 'nara' : 'raka',
      displayText: companionWrap,
      studioClip: tutorAns.studioClip,
      segments,
      traces,
    },
  };
}
