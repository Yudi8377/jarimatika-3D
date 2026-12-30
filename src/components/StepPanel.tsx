import { useEffect, useState } from 'react';
import type { PoseStep } from '../lib/jarimatika';
import { voiceDirector, type VoicePlaybackState } from '../lib/agents/voiceDirector';
import { useAppStore } from '../store/useAppStore';

interface Props {
  steps: PoseStep[];
  current: number;
  onSelect: (index: number) => void;
  onSpeakCurrent?: () => void;
}

export function StepPanel({ steps, current, onSelect, onSpeakCurrent }: Props) {
  const [voiceState, setVoiceState] = useState<VoicePlaybackState>(() => voiceDirector.getState());
  const voiceMode = useAppStore((s) => s.voiceMode);
  const voicePace = useAppStore((s) => s.voicePace);
  const cloudConfig = useAppStore((s) => s.cloudConfig);

  useEffect(() => voiceDirector.subscribe(setVoiceState), []);

  if (!steps.length) return null;
  const step = steps[current];

  function handleSpeak() {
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

  return (
    <div className="flex h-full flex-col">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-400">
          Langkah {current + 1} / {steps.length}
        </h3>
        <button
          onClick={handleSpeak}
          className="rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-1 text-sm font-medium text-amber-200 transition hover:bg-amber-400/20"
          title="Dengarkan penjelasan berjeda alami"
        >
          {voiceState.playing ? '⏹️ Hentikan' : '🔊 Dengar Alami'}
        </button>
      </div>

      <div className="thin-scroll flex-1 space-y-2 overflow-y-auto pr-1">
        {steps.map((s, i) => {
          const active = i === current;
          return (
            <button
              key={i}
              onClick={() => {
                onSelect(i);
                voiceDirector.stop();
              }}
              className={`block w-full rounded-xl border px-3 py-2 text-left text-sm transition ${
                active
                  ? 'border-amber-400 bg-amber-400/10 text-white'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              <span className={`mr-2 font-bold ${active ? 'text-amber-300' : 'text-slate-500'}`}>
                {i + 1}.
              </span>
              {s.text}
            </button>
          );
        })}
      </div>
    </div>
  );
}
