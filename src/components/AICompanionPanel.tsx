import { useEffect, useRef, useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import { getLevelStudioClip, getMethodStudioClip, runCurriculumAgent } from '../lib/agents/curriculumAgent';
import {
  askMultiAgentCompanion,
  createCompanionWelcome,
  createPersonalizedIntroNarration,
  orchestrateStepTutorial,
} from '../lib/agents/companionAgent';
import { voiceDirector, type VoicePlaybackState } from '../lib/agents/voiceDirector';
import { buildProsodySegments } from '../lib/agents/prosodyAgent';
import { requestModuleEnrichment } from '../lib/agents/knowledgeBase';
import { getHandLabels } from '../lib/jarimatika';
import { Scene3D } from './Scene3D';
import type { ResolvedMathQuestion } from '../lib/agents/mathQuestionParser';
import type {
  AgentContext,
  CloudAIProvider,
  CompanionMessage,
  VoiceMode,
  VoicePace,
} from '../lib/agents/types';

interface Props {
  context: AgentContext;
  externalMessage?: CompanionMessage | null;
  /** When true, parent component (e.g. Learn) orchestrates step-synchronized audio + animation. */
  externalAutoVoice?: boolean;
  /** When true, suppress auto step narration (e.g. Practice before the student answers). */
  suppressAutoGuide?: boolean;
  /** Optional hook allowing Learn.tsx to load and animate any math question asked in chat directly on the main 3D stage. */
  onApplyAskedQuestion?: (resolved: ResolvedMathQuestion, mode: 'load' | 'play') => void;
  /** Called immediately when the user clicks Stop/Jeda so parent tutorial/review loops stop advancing. */
  onStopPlayback?: () => void;
}

const QUICK_PROMPTS = [
  '🔢 Hitung -74 + 23 × 4/5',
  '💡 Trik Perkalian 21–25',
  '📚 Apa saja materimu?',
  '👆 Kenapa mulai dari telunjuk?',
  '🧠 Kenapa aturannya begini?',
  '🤔 Kenapa jari ini dilipat?',
  '📖 Jelaskan aturan dasar',
  '🐢 Ulangi pelan-pelan',
  '🌬️ Aku butuh jeda',
  '📊 Bagaimana progresku?',
];

export function AICompanionPanel({
  context,
  externalMessage,
  externalAutoVoice = false,
  suppressAutoGuide = false,
  onApplyAskedQuestion,
  onStopPlayback,
}: Props) {
  const voiceMode = useAppStore((s) => s.voiceMode);
  const voicePace = useAppStore((s) => s.voicePace);
  const autoGuide = useAppStore((s) => s.autoGuide);
  const cloudConfig = useAppStore((s) => s.cloudConfig);
  const setVoiceMode = useAppStore((s) => s.setVoiceMode);
  const setVoicePace = useAppStore((s) => s.setVoicePace);
  const setAutoGuide = useAppStore((s) => s.setAutoGuide);
  const setCloudConfig = useAppStore((s) => s.setCloudConfig);

  const [messages, setMessages] = useState<CompanionMessage[]>(() => [
    createCompanionWelcome(context),
  ]);
  const [input, setInput] = useState('');
  const [asking, setAsking] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [voiceState, setVoiceState] = useState<VoicePlaybackState>(() => voiceDirector.getState());
  const [inlineAnim, setInlineAnim] = useState<{
    resolved: ResolvedMathQuestion;
    stepIdx: number;
    playing: boolean;
  } | null>(null);
  const [requestedMap, setRequestedMap] = useState<Record<string, boolean>>({});
  const [requestingId, setRequestingId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const lastLevelRef = useRef(context.levelId);
  const askSeqRef = useRef(0);
  const userStoppedRef = useRef(false);

  const diag = runCurriculumAgent(context);

  useEffect(() => voiceDirector.subscribe(setVoiceState), []);

  // Update the initial greeting bubble as soon as async profile userName resolves
  useEffect(() => {
    if (!context.userName) return;
    setMessages((prev) => {
      if (prev.length === 0) return [createCompanionWelcome(context)];
      const first = prev[0];
      if (first.speaker === 'nara' && first.agentLabel === 'Kak Nara · AI Companion') {
        const refreshed = createCompanionWelcome(context);
        return [{ ...refreshed, id: first.id, timestamp: first.timestamp }, ...prev.slice(1)];
      }
      return prev;
    });
  }, [context.userName]); // eslint-disable-line react-hooks/exhaustive-deps

  // Lockstep synchronized inline 3D animation + AI voice preview (used on Practice)
  const inlinePlaying = Boolean(inlineAnim?.playing);
  const inlineStepIdx = inlineAnim?.stepIdx ?? 0;
  const inlineResolved = inlineAnim?.resolved ?? null;

  useEffect(() => {
    if (!inlinePlaying || !inlineResolved) return;
    let cancelled = false;
    const steps = inlineResolved.solution.steps;
    const idx = Math.min(inlineStepIdx, steps.length - 1);

    const runInlineStep = async () => {
      const startStopSeq = voiceDirector.getStopSeq();
      if (autoGuide) {
        await new Promise<void>((r) => window.setTimeout(r, 260));
        if (cancelled || voiceDirector.getStopSeq() !== startStopSeq) return;
        const inlineCtx: AgentContext = {
          ...context,
          levelId: inlineResolved.levelId,
          levelName: inlineResolved.levelId.toUpperCase(),
          opId: inlineResolved.opId,
          problem: inlineResolved.problem,
          solution: inlineResolved.solution,
          stepIndex: idx,
          step: steps[idx],
        };
        const narration = orchestrateStepTutorial(inlineCtx, voicePace);
        await voiceDirector.playNarration(narration, {
          voiceMode,
          pace: voicePace,
          cloudConfig,
          preferStudioClip: false,
        });
        if (cancelled || voiceDirector.getStopSeq() !== startStopSeq) return;
        const afterMs = voicePace === 'slow' ? 500 : voicePace === 'normal' ? 240 : 360;
        await new Promise<void>((r) => window.setTimeout(r, afterMs));
      } else {
        const ms = voicePace === 'slow' ? 2600 : voicePace === 'normal' ? 1350 : 1950;
        await new Promise<void>((r) => window.setTimeout(r, ms));
      }
      if (cancelled || voiceDirector.getStopSeq() !== startStopSeq) return;
      if (idx < steps.length - 1) {
        setInlineAnim((prev) =>
          prev && prev.playing
            ? { ...prev, stepIdx: Math.min(steps.length - 1, idx + 1) }
            : prev,
        );
      } else {
        setInlineAnim((prev) => (prev ? { ...prev, playing: false } : null));
      }
    };

    void runInlineStep();
    return () => {
      cancelled = true;
      voiceDirector.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inlinePlaying, inlineStepIdx, inlineResolved, autoGuide, voicePace, voiceMode, cloudConfig]);

  // Refresh greeting gently when level changes
  useEffect(() => {
    if (lastLevelRef.current !== context.levelId) {
      lastLevelRef.current = context.levelId;
      const welcome = createCompanionWelcome(context);
      setMessages((prev) => [...prev.slice(-8), welcome]);
    }
  }, [context.levelId, context]);

  // Append external reaction messages (e.g. from Practice right/wrong feedback)
  useEffect(() => {
    if (!externalMessage) return;
    setMessages((prev) => [...prev.slice(-8), externalMessage]);
    if (externalMessage.studioClip) {
      voiceDirector.playNarration(
        {
          speaker: externalMessage.speaker,
          displayText: externalMessage.text,
          studioClip: externalMessage.studioClip,
          segments: buildProsodySegments(externalMessage.text, voicePace, diag.pace),
          traces: externalMessage.traces ?? [],
        },
        {
          voiceMode,
          pace: voicePace,
          cloudConfig,
          preferStudioClip: true,
        },
      );
    }
  }, [externalMessage]); // eslint-disable-line react-hooks/exhaustive-deps

  // Optional auto-guide narration when not managed externally by Learn's lockstep player
  useEffect(() => {
    if (externalAutoVoice || suppressAutoGuide || !autoGuide) return;
    const narration = orchestrateStepTutorial(context, voicePace);
    voiceDirector.playNarration(narration, { voiceMode, pace: voicePace, cloudConfig });
  }, [externalAutoVoice, suppressAutoGuide, autoGuide, context.stepIndex, context.problem, context.opId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  function playStepCalmly() {
    const narration = orchestrateStepTutorial(context, voicePace);
    voiceDirector.playNarration(narration, { voiceMode, pace: voicePace, cloudConfig });
  }

  function playLevelStudio() {
    userStoppedRef.current = false;
    if (context.userName && voiceMode !== 'studio-only') {
      const narration = createPersonalizedIntroNarration(context, voicePace, 'learn');
      voiceDirector.playNarration(narration, {
        voiceMode,
        pace: voicePace,
        cloudConfig,
        preferStudioClip: false,
      });
      return;
    }
    const clip = getLevelStudioClip(context.levelId);
    voiceDirector.playStudioClip(
      clip,
      'nara',
      `Sapaan hangat Kak Nara untuk${context.userName ? ` ${context.userName} di` : ''} jenjang ${context.levelName}`,
    );
  }

  function playMethodStudio() {
    const clip = getMethodStudioClip(context.opId);
    voiceDirector.playStudioClip(
      clip,
      'raka',
      `Penjelasan inti metode Jarimatika oleh Kak Raka`,
    );
  }

  async function handleAsk(promptText?: string) {
    const q = (promptText ?? input).trim();
    if (!q || asking) return;
    if (!promptText) setInput('');
    setAsking(true);
    askSeqRef.current += 1;
    const myAskId = askSeqRef.current;
    userStoppedRef.current = false;

    const userMsg: CompanionMessage = {
      id: `u-${Date.now()}`,
      speaker: 'nara',
      agentLabel: 'Kamu',
      text: q,
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev.slice(-8), userMsg]);

    try {
      const { message, narration } = await askMultiAgentCompanion(q, context, {
        useCloudIfAvailable:
          voiceMode === 'cloud-neural' ||
          cloudConfig.provider !== 'supabase-edge' ||
          Boolean(cloudConfig.apiKey),
        cloudConfig,
        pace: voicePace,
      });
      setMessages((prev) => [...prev.slice(-8), message]);

      const resolved = message.resolvedQuestion;
      if (resolved) {
        if (!autoGuide) {
          if (onApplyAskedQuestion) {
            lastLevelRef.current = resolved.levelId;
            onApplyAskedQuestion(resolved, 'play');
          } else {
            setInlineAnim({ resolved, stepIdx: 0, playing: true });
          }
          return;
        }
        if (onApplyAskedQuestion) {
          lastLevelRef.current = resolved.levelId;
          onApplyAskedQuestion(resolved, 'load');
        } else {
          setInlineAnim({ resolved, stepIdx: 0, playing: false });
        }
      }

      const stopBefore = voiceDirector.getStopSeq();
      await voiceDirector.playNarration(narration, {
        voiceMode,
        pace: voicePace,
        cloudConfig,
        preferStudioClip: Boolean(narration.studioClip && voiceMode === 'studio-only'),
      });

      if (
        resolved &&
        askSeqRef.current === myAskId &&
        !userStoppedRef.current &&
        voiceDirector.getStopSeq() === stopBefore
      ) {
        if (onApplyAskedQuestion) {
          onApplyAskedQuestion(resolved, 'play');
        } else {
          setInlineAnim({ resolved, stepIdx: 0, playing: true });
        }
      }
    } finally {
      setAsking(false);
    }
  }

  function triggerAnimationForMessage(resolved: ResolvedMathQuestion) {
    userStoppedRef.current = false;
    if (onApplyAskedQuestion) {
      onApplyAskedQuestion(resolved, 'play');
    } else {
      setInlineAnim({ resolved, stepIdx: 0, playing: true });
    }
  }

  function replayMessage(m: CompanionMessage) {
    const segments = buildProsodySegments(m.text, voicePace, diag.pace);
    voiceDirector.playNarration(
      {
        speaker: m.speaker,
        displayText: m.text,
        studioClip: m.studioClip,
        segments,
        traces: m.traces ?? [],
      },
      {
        voiceMode,
        pace: voicePace,
        cloudConfig,
        preferStudioClip: Boolean(m.studioClip),
      },
    );
  }

  async function handleRequestNewModule(msg: CompanionMessage) {
    if (!msg.vaultCapture || requestingId === msg.id) return;
    setRequestingId(msg.id);
    try {
      const idx = messages.findIndex((x) => x.id === msg.id);
      const prevUserMsg =
        idx > 0 && messages[idx - 1]?.agentLabel === 'Kamu'
          ? messages[idx - 1].text
          : msg.vaultCapture.title;
      await requestModuleEnrichment(msg.vaultCapture.slug, prevUserMsg);
      setRequestedMap((prev) => ({ ...prev, [msg.id]: true }));
    } finally {
      setRequestingId(null);
    }
  }

  const naraActive = voiceState.playing && voiceState.speaker === 'nara';
  const rakaActive = voiceState.playing && voiceState.speaker === 'raka';

  return (
    <div className="flex h-full flex-col">
      {/* Multi-Agent Header */}
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div
            className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
              naraActive
                ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200 shadow-sm'
                : 'border-white/10 bg-white/5 text-slate-300'
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${naraActive ? 'animate-ping bg-emerald-400' : 'bg-emerald-400/70'}`} />
            Kak Nara · Companion
          </div>
          <div
            className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
              rakaActive
                ? 'border-amber-400 bg-amber-500/20 text-amber-200 shadow-sm'
                : 'border-white/10 bg-white/5 text-slate-300'
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${rakaActive ? 'animate-ping bg-amber-400' : 'bg-amber-400/70'}`} />
            Kak Raka · Tutor 3D
          </div>
        </div>

        <button
          onClick={() => setSettingsOpen((v) => !v)}
          className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-slate-300 transition hover:bg-white/10"
          title="Pengaturan Suara & Prosodi AI"
        >
          ⚙️ Suara
        </button>
      </div>

      {/* Curriculum diagnostic strip */}
      <div className="mb-3 rounded-xl border border-cyan-400/20 bg-cyan-500/5 px-3 py-2 text-xs text-slate-300">
        <span className="font-semibold text-cyan-300">Agen Kurikulum:</span> {diag.advice}
      </div>

      {/* Voice Settings Drawer */}
      {settingsOpen && (
        <div className="mb-3 space-y-2.5 rounded-xl border border-white/15 bg-slate-900/80 p-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-200">Mode Mesin Suara</span>
            <select
              value={voiceMode}
              onChange={(e) => setVoiceMode(e.target.value as VoiceMode)}
              className="rounded-lg border border-slate-600 bg-slate-800 px-2 py-1 text-slate-100 outline-none"
            >
              <option value="auto">Otomatis (Studio + Prosodi Alami)</option>
              <option value="studio-only">Studio Saja (Anti-Robot / Teks Berjeda)</option>
              <option value="cloud-neural">Cloud Multi-Agen Supabase (Tanpa OpenAI)</option>
            </select>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-slate-200">Provider Cloud AI</span>
            <select
              value={cloudConfig.provider}
              onChange={(e) => {
                const nextProvider = e.target.value as CloudAIProvider;
                const defaultModel =
                  nextProvider === 'gemini'
                    ? 'gemini-2.0-flash'
                    : nextProvider === 'groq'
                      ? 'llama-3.3-70b-versatile'
                      : nextProvider === 'openrouter'
                        ? 'meta-llama/llama-3.3-70b-instruct:free'
                        : nextProvider === 'supabase-edge'
                          ? 'jarimatika-supabase-cloud'
                          : '';
                setCloudConfig({ provider: nextProvider, model: defaultModel });
              }}
              className="rounded-lg border border-slate-600 bg-slate-800 px-2 py-1 text-slate-100 outline-none"
            >
              <option value="supabase-edge">Supabase Cloud (Gratis · Tanpa API Key)</option>
              <option value="gemini">Google Gemini (AI Studio · Tanpa OpenAI)</option>
              <option value="groq">Groq Llama (Gratis Tier · Tanpa OpenAI)</option>
              <option value="openrouter">OpenRouter (Multi-Model)</option>
              <option value="openai-compatible">Endpoint Kustom / Kompatibel</option>
            </select>
          </div>

          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-200">Tempo &amp; Jeda</span>
            <div className="flex gap-1">
              {(
                [
                  ['slow', 'Pelan'],
                  ['calm', 'Kalem'],
                  ['normal', 'Normal'],
                ] as const
              ).map(([p, label]) => (
                <button
                  key={p}
                  onClick={() => setVoicePace(p as VoicePace)}
                  className={`rounded-md px-2 py-1 font-medium transition ${
                    voicePace === p
                      ? 'bg-brand-500 text-white'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex cursor-pointer items-center justify-between">
            <span className="font-semibold text-slate-200">
              Suara &amp; animasi berjalan bersama
            </span>
            <input
              type="checkbox"
              checked={autoGuide}
              onChange={(e) => setAutoGuide(e.target.checked)}
              className="h-4 w-4 accent-brand-500"
            />
          </label>

          {cloudConfig.provider === 'supabase-edge' ? (
            <div className="rounded-lg border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-2 text-[11px] text-emerald-200">
              ✅ <strong>Mode Otonom Aktif:</strong> Tutor Kak Nara &amp; Kak Raka berjalan
              langsung di Supabase Cloud + 15 Audio Studio Neural tanpa memerlukan akun/key OpenAI.
            </div>
          ) : (
            <div className="space-y-2">
              <div>
                <label className="mb-1 block text-slate-400">
                  API Key Opsional ({cloudConfig.provider === 'gemini'
                    ? 'Google AI Studio — tanpa OpenAI'
                    : cloudConfig.provider === 'groq'
                      ? 'Groq Console — tanpa OpenAI'
                      : cloudConfig.provider === 'openrouter'
                        ? 'OpenRouter'
                        : 'Endpoint Kompatibel'})
                </label>
                <input
                  type="password"
                  value={cloudConfig.apiKey ?? ''}
                  onChange={(e) => setCloudConfig({ apiKey: e.target.value })}
                  placeholder={
                    cloudConfig.provider === 'gemini'
                      ? 'AIza... (hanya tersimpan di sesi browser)'
                      : cloudConfig.provider === 'groq'
                        ? 'gsk_... (hanya tersimpan di sesi browser)'
                        : 'Masukkan API key (opsional)'
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-950/70 px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-brand-400"
                />
              </div>
              {cloudConfig.provider === 'openai-compatible' && (
                <input
                  type="url"
                  value={cloudConfig.endpointUrl ?? ''}
                  onChange={(e) => setCloudConfig({ endpointUrl: e.target.value })}
                  placeholder="https://.../v1/chat/completions (opsional)"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950/70 px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-brand-400"
                />
              )}
            </div>
          )}

          <p className="text-[11px] text-slate-400">
            Deteksi browser:{' '}
            <span className="text-slate-200">
              {voiceState.browserTier === 'natural'
                ? 'Suara Indonesia neural/alami tersedia'
                : voiceState.browserTier === 'basic'
                  ? 'Suara Indonesia dasar (diperhalus Agen Prosodi)'
                  : 'Tidak ada suara Indonesia alami — Audio Studio & Teleprompter Berjeda aktif'}
            </span>
          </p>
        </div>
      )}

      {/* Studio Audio Bar */}
      <div className="mb-3 flex flex-wrap gap-1.5">
        <button
          onClick={playLevelStudio}
          className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-200 transition hover:bg-emerald-500/20"
        >
          🎙️ Sapaan Nara
        </button>
        <button
          onClick={playMethodStudio}
          className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-200 transition hover:bg-amber-500/20"
        >
          🎙️ Inti Metode
        </button>
        {!voiceState.playing ? (
          <button
            onClick={playStepCalmly}
            className="rounded-lg border border-brand-400/40 bg-brand-500/20 px-2.5 py-1.5 text-xs font-semibold text-brand-200 transition hover:bg-brand-500/30"
          >
            🔊 Bimbing Langkah Ini
          </button>
        ) : (
          <button
            onClick={() => {
              userStoppedRef.current = true;
              setInlineAnim((prev) => (prev ? { ...prev, playing: false } : null));
              voiceDirector.stop();
              onStopPlayback?.();
            }}
            className="rounded-lg border border-rose-400/40 bg-rose-500/20 px-2.5 py-1.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/30"
          >
            ⏹️ Jeda / Stop
          </button>
        )}
      </div>

      {/* Live Prosody Teleprompter */}
      {voiceState.playing && (
        <div className="mb-3 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs">
          <div className="mb-1 flex items-center justify-between text-[11px] text-amber-200/80">
            <span>
              {voiceState.speaker === 'nara' ? 'Kak Nara' : 'Kak Raka'} ·{' '}
              {voiceState.isPausing ? 'Jeda napas alami…' : 'Membimbing pelan…'}
            </span>
            <span>{voiceState.engineLabel}</span>
          </div>
          {voiceState.activeClause && (
            <p className="font-medium leading-relaxed text-amber-50">“{voiceState.activeClause}”</p>
          )}
        </div>
      )}

      {/* Inline 3D Animation Player (used on Practice or when inspecting an asked problem without leaving current screen) */}
      {inlineAnim && (() => {
        const { resolved, stepIdx, playing } = inlineAnim;
        const steps = resolved.solution.steps;
        const idx = Math.min(stepIdx, steps.length - 1);
        const s = steps[idx];
        const lbls = getHandLabels(
          resolved.opId,
          resolved.problem.a,
          resolved.problem.b,
          s,
          idx,
        );
        return (
          <div className="mb-3 rounded-xl border border-cyan-400/35 bg-slate-950/75 p-2.5 text-xs">
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-cyan-200">
                🎬 Animasi 3D: {resolved.label} = {resolved.answerDisplay}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    if (playing) {
                      userStoppedRef.current = true;
                      voiceDirector.stop();
                      onStopPlayback?.();
                    }
                    setInlineAnim((prev) =>
                      prev
                        ? {
                            ...prev,
                            stepIdx:
                              !prev.playing && prev.stepIdx >= steps.length - 1
                                ? 0
                                : prev.stepIdx,
                            playing: !prev.playing,
                          }
                        : null,
                    );
                  }}
                  className="rounded bg-emerald-500/25 px-2 py-0.5 font-semibold text-emerald-100 hover:bg-emerald-500/35"
                >
                  {playing ? '⏸ Jeda' : '▶ Putar'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setInlineAnim((prev) =>
                      prev
                        ? { ...prev, playing: false, stepIdx: Math.max(0, prev.stepIdx - 1) }
                        : null,
                    )
                  }
                  disabled={idx === 0}
                  className="rounded bg-white/10 px-1.5 py-0.5 text-slate-200 disabled:opacity-40"
                >
                  ←
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setInlineAnim((prev) =>
                      prev
                        ? {
                            ...prev,
                            playing: false,
                            stepIdx: Math.min(steps.length - 1, prev.stepIdx + 1),
                          }
                        : null,
                    )
                  }
                  disabled={idx >= steps.length - 1}
                  className="rounded bg-white/10 px-1.5 py-0.5 text-slate-200 disabled:opacity-40"
                >
                  →
                </button>
                <button
                  type="button"
                  onClick={() => setInlineAnim(null)}
                  className="rounded bg-white/10 px-1.5 py-0.5 text-slate-300 hover:bg-white/20"
                  title="Tutup pratinjau"
                >
                  ✕
                </button>
              </div>
            </div>
            <div className="h-[190px] w-full overflow-hidden rounded-lg border border-white/10">
              <Scene3D
                left={s.left}
                right={s.right}
                leftLabel={lbls.leftLabel}
                rightLabel={lbls.rightLabel}
                leftHighlight={s.highlight === 'left' || s.highlight === 'both'}
                rightHighlight={s.highlight === 'right' || s.highlight === 'both'}
              />
            </div>
            <p className="mt-1.5 leading-relaxed text-amber-100">
              <span className="font-bold text-amber-300">
                Langkah {idx + 1}/{steps.length}:{' '}
              </span>
              {s.text}
            </p>
          </div>
        );
      })()}

      {/* Dialogue feed */}
      <div
        ref={scrollRef}
        className="thin-scroll mb-3 max-h-60 flex-1 space-y-2.5 overflow-y-auto pr-1"
      >
        {messages.map((m) => {
          const isUser = m.agentLabel === 'Kamu';
          const isNara = m.speaker === 'nara' && !isUser;
          return (
            <div
              key={m.id}
              className={`rounded-xl border p-3 text-sm ${
                isUser
                  ? 'ml-6 border-brand-400/30 bg-brand-500/15 text-slate-100'
                  : isNara
                    ? 'border-emerald-400/25 bg-emerald-500/10 text-slate-100'
                    : 'border-amber-400/25 bg-amber-500/10 text-slate-100'
              }`}
            >
              <div className="mb-1 flex items-center justify-between gap-2">
                <span
                  className={`text-xs font-bold ${
                    isUser
                      ? 'text-brand-300'
                      : isNara
                        ? 'text-emerald-300'
                        : 'text-amber-300'
                  }`}
                >
                  {m.agentLabel}
                </span>
                {!isUser && (
                  <button
                    onClick={() => replayMessage(m)}
                    className="rounded-md bg-white/5 px-2 py-0.5 text-xs text-slate-300 hover:bg-white/15"
                    title="Dengarkan pesan ini"
                  >
                    {m.studioClip ? '🎙️' : '🔊'}
                  </button>
                )}
              </div>
              <p className="leading-relaxed text-slate-200">{m.text}</p>
              {m.resolvedQuestion && (
                <button
                  type="button"
                  onClick={() => triggerAnimationForMessage(m.resolvedQuestion!)}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-2.5 py-1 text-xs font-semibold text-cyan-100 transition hover:bg-cyan-500/25"
                >
                  🎬 Putar Animasi 3D ({m.resolvedQuestion.label} = {m.resolvedQuestion.answerDisplay})
                </button>
              )}
              {m.vaultCapture?.isOutOfModule && (
                <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-amber-400/25 bg-amber-500/10 px-2.5 py-1.5 text-[11px]">
                  <span className="text-amber-200">
                    💡 Di Luar Modul Kurikulum · Tercatat otomatis ke Database Admin
                  </span>
                  {requestedMap[m.id] || m.vaultCapture.moduleRequested ? (
                    <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 font-semibold text-emerald-200">
                      ✅ Diajukan Jadi Modul Resmi
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleRequestNewModule(m)}
                      disabled={requestingId === m.id}
                      className="rounded-md bg-amber-500/25 px-2 py-0.5 font-semibold text-amber-100 transition hover:bg-amber-500/40 disabled:opacity-50"
                    >
                      {requestingId === m.id ? 'Mengirim…' : '📩 Ajukan Jadi Modul Baru'}
                    </button>
                  )}
                </div>
              )}
              {m.traces && m.traces.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {m.traces.map((t, idx) => (
                    <span
                      key={idx}
                      className="rounded-md bg-black/25 px-1.5 py-0.5 text-[10px] text-slate-400"
                      title={t.summary}
                    >
                      {t.label}
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Quick Prompts */}
      <div className="mb-2 flex flex-wrap gap-1.5">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q}
            onClick={() => handleAsk(q)}
            disabled={asking}
            className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-slate-300 transition hover:bg-white/10 disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Chat input */}
      <div className="flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAsk()}
          placeholder="Tanya soal (-74 + 23 × 4/5) atau metode jari lanjutan…"
          className="flex-1 rounded-xl border border-slate-600 bg-slate-900/60 px-3 py-2 text-sm text-white outline-none focus:border-brand-400"
        />
        <button
          onClick={() => handleAsk()}
          disabled={asking || !input.trim()}
          className="rounded-xl bg-brand-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-400 disabled:opacity-40"
        >
          {asking ? '…' : 'Tanya'}
        </button>
      </div>
    </div>
  );
}
