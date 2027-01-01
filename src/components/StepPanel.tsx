import { useEffect, useRef, useState } from 'react';
import type { PoseStep } from '../lib/jarimatika';
import type { MistakeAnalysis } from '../lib/agents/mistakeCoach';
import { voiceDirector, type VoicePlaybackState } from '../lib/agents/voiceDirector';
import { useAppStore } from '../store/useAppStore';

interface Props {
  steps: PoseStep[];
  current: number;
  onSelect: (index: number) => void;
  onSpeakCurrent?: () => void;
  onSpeakAnalysis?: () => void;
  analysis?: MistakeAnalysis | null;
  isWrong?: boolean;
  isAutoPlaying?: boolean;
  onToggleAutoPlay?: () => void;
}

export function StepPanel({
  steps,
  current,
  onSelect,
  onSpeakCurrent,
  onSpeakAnalysis,
  analysis,
  isWrong = false,
  isAutoPlaying = false,
  onToggleAutoPlay,
}: Props) {
  const [voiceState, setVoiceState] = useState<VoicePlaybackState>(() => voiceDirector.getState());
  const voiceMode = useAppStore((s) => s.voiceMode);
  const voicePace = useAppStore((s) => s.voicePace);
  const cloudConfig = useAppStore((s) => s.cloudConfig);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const activeStepRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => voiceDirector.subscribe(setVoiceState), []);

  useEffect(() => {
    const container = scrollRef.current;
    const activeEl = activeStepRef.current;
    if (!container || !activeEl) return;
    const cTop = container.scrollTop;
    const cBottom = cTop + container.clientHeight;
    const elTop = activeEl.offsetTop - container.offsetTop;
    const elBottom = elTop + activeEl.offsetHeight;
    if (elTop < cTop || elBottom > cBottom) {
      container.scrollTo({ top: Math.max(0, elTop - 48), behavior: 'smooth' });
    }
  }, [current]);

  if (!steps.length) return null;
  const step = steps[current];

  function handleSpeakStep() {
    if (voiceState.playing) {
      voiceDirector.stop();
      return;
    }
    if (onSpeakCurrent) {
      onSpeakCurrent();
      return;
    }
    voiceDirector.speakPlain(step.text, 'raka', { voiceMode, pace: voicePace, cloudConfig });
  }

  function handleSpeakAnalysis() {
    if (!analysis) return;
    if (voiceState.playing) {
      voiceDirector.stop();
      return;
    }
    if (onSpeakAnalysis) {
      onSpeakAnalysis();
      return;
    }
    const text = `${analysis.headline}. ${analysis.diagnosis} ${analysis.memoryTrick} ${analysis.exampleSimilar}`;
    voiceDirector.speakPlain(text, 'raka', { voiceMode, pace: voicePace, cloudConfig });
  }

  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-400">
          Langkah {current + 1} / {steps.length}
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {onToggleAutoPlay && (
            <button
              type="button"
              onClick={onToggleAutoPlay}
              className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                isAutoPlaying
                  ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                  : 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20'
              }`}
            >
              {isAutoPlaying ? '⏸ Jeda Animasi' : '▶ Putar Pembahasan 3D'}
            </button>
          )}
          <button
            type="button"
            onClick={handleSpeakStep}
            className="rounded-lg border border-amber-400/40 bg-amber-400/10 px-2.5 py-1 text-xs font-medium text-amber-200 transition hover:bg-amber-400/20"
            title="Dengarkan langkah ini"
          >
            {voiceState.playing ? '⏹️ Stop Suara' : '🔊 Dengar Langkah'}
          </button>
        </div>
      </div>

      <div ref={scrollRef} className="thin-scroll flex-1 space-y-2.5 overflow-y-auto pr-1">
        {analysis && (
          <div
            className={`rounded-xl border p-3 text-xs leading-relaxed ${
              isWrong
                ? 'border-rose-400/35 bg-rose-500/10 text-rose-50'
                : 'border-emerald-400/30 bg-emerald-500/10 text-emerald-50'
            }`}
          >
            <div className="mb-1.5 flex items-start justify-between gap-2">
              <p className={`font-bold ${isWrong ? 'text-rose-200' : 'text-emerald-200'}`}>
                {isWrong ? '🔍 Pembahasan Mengapa Jawabanmu Keliru' : '✅ Pembahasan Jawaban Tepat'}
              </p>
              <button
                type="button"
                onClick={handleSpeakAnalysis}
                className="shrink-0 rounded-md border border-white/15 bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-white transition hover:bg-white/20"
              >
                {voiceState.playing ? '⏹️' : '🔊 Dengarkan'}
              </button>
            </div>
            <p className="font-semibold text-white">{analysis.headline}</p>
            <p className="mt-1 text-slate-200">{analysis.diagnosis}</p>
            {analysis.detailedBreakdown.length > 0 && (
              <ul className="mt-2 space-y-1 border-t border-white/10 pt-2 text-[11px] text-slate-200/95">
                {analysis.detailedBreakdown.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        {analysis && (
          <div className="rounded-xl border border-cyan-400/35 bg-cyan-500/10 p-3 text-xs leading-relaxed text-cyan-50">
            <p className="mb-1 font-bold text-cyan-200">💡 Trik Mengingat Kasus Serupa</p>
            <p>{analysis.memoryTrick}</p>
            <p className="mt-1.5 rounded-lg bg-slate-950/50 px-2.5 py-1.5 text-[11px] text-amber-200">
              {analysis.exampleSimilar}
            </p>
          </div>
        )}

        <div className="space-y-1.5">
          {steps.map((s, i) => {
            const active = i === current;
            const hasLabels = s.leftLabel !== undefined || s.rightLabel !== undefined;
            return (
              <button
                key={i}
                ref={active ? activeStepRef : null}
                onClick={() => {
                  onSelect(i);
                }}
                className={`block w-full rounded-xl border px-3 py-2 text-left text-sm transition ${
                  active
                    ? 'border-amber-400 bg-amber-400/15 text-white'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className={`mr-2 font-bold ${active ? 'text-amber-300' : 'text-slate-500'}`}>
                      {i + 1}.
                    </span>
                    {s.text}
                  </div>
                </div>
                {hasLabels && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5 pl-5 text-[11px]">
                    <span className="rounded bg-black/30 px-1.5 py-0.5 font-medium text-amber-200/90">
                      Kiri: {s.leftLabel !== '' && s.leftLabel !== undefined ? s.leftLabel : '0'}
                    </span>
                    <span className="rounded bg-black/30 px-1.5 py-0.5 font-medium text-emerald-200/90">
                      Kanan: {s.rightLabel !== '' && s.rightLabel !== undefined ? s.rightLabel : '0'}
                    </span>
                  </div>
                )}
                {active && voiceState.playing && voiceState.activeClause && (
                  <div className="mt-1.5 ml-5 flex items-center gap-1.5 rounded-lg border border-emerald-400/25 bg-emerald-500/10 px-2 py-1 text-[11px] text-emerald-200">
                    <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-emerald-400" />
                    <span className="truncate">
                      {voiceState.speaker === 'nara' ? 'Kak Nara' : 'Kak Raka'}: “{voiceState.activeClause}”
                    </span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
