import { useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import { useSession } from '../lib/auth';
import {
  RECOMMENDED_CURRICULUM_UPDATES,
  synthesizeModuleFromPrompt,
  type DynamicCurriculumModule,
} from '../lib/agents/curriculumUpdaterAgent';
import { voiceDirector } from '../lib/agents/voiceDirector';

interface Props {
  open: boolean;
  onClose: () => void;
  activeLevelId: string;
  onActivated?: (mod: DynamicCurriculumModule) => void;
}

export function CurriculumUpdaterModal({ open, onClose, activeLevelId, onActivated }: Props) {
  const dynamicModules = useAppStore((s) => s.dynamicModules);
  const addDynamicModule = useAppStore((s) => s.addDynamicModule);
  const voiceMode = useAppStore((s) => s.voiceMode);
  const voicePace = useAppStore((s) => s.voicePace);
  const cloudConfig = useAppStore((s) => s.cloudConfig);
  const { user } = useSession();

  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  if (!open) return null;

  const installedSlugs = new Set(dynamicModules.map((m) => m.slug));

  async function handleInstall(mod: DynamicCurriculumModule) {
    setBusy(true);
    try {
      await addDynamicModule(mod, user?.id);
      const msg = `Modul "${mod.label}" untuk ${mod.fase} berhasil ditambahkan ke menu belajar.`;
      setStatusMsg(msg);
      voiceDirector.speakPlain(
        `Halo, aku Nara. ${msg} Yuk kita coba pelan-pelan.`,
        'nara',
        { voiceMode, pace: voicePace, cloudConfig },
      );
      onActivated?.(mod);
    } finally {
      setBusy(false);
    }
  }

  async function handleCustomGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (!prompt.trim() || busy) return;
    setBusy(true);
    try {
      const { module, explanation } = synthesizeModuleFromPrompt(prompt, activeLevelId);
      await addDynamicModule(module, user?.id);
      setStatusMsg(explanation);
      setPrompt('');
      voiceDirector.speakPlain(explanation, 'nara', {
        voiceMode,
        pace: voicePace,
        cloudConfig,
      });
      onActivated?.(module);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
      onClick={onClose}
    >
      <div
        className="glass max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl p-6 shadow-soft"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-block rounded-full bg-cyan-500/15 px-2.5 py-0.5 text-xs font-semibold text-cyan-300">
                Multi-Agen Kurikulum Merdeka
              </span>
              <button
                type="button"
                onClick={() =>
                  voiceDirector.playStudioClip(
                    '/audio/nara-curriculum-update.mp3',
                    'nara',
                    'Penjelasan Agen Pembaruan Kurikulum oleh Kak Nara',
                  )
                }
                className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-200 hover:bg-emerald-500/25"
              >
                🎙️ Dengar Penjelasan Nara
              </button>
            </div>
            <h2 className="mt-1 text-xl font-extrabold text-white">
              Pembaruan Operasi &amp; Kurikulum Terbaru AI
            </h2>
            <p className="mt-1 text-xs text-slate-300">
              Agen Pembaruan Kurikulum menyiapkan modul matematika tambahan (sudut radian, limit
              kalkulus, faktorial, barisan, hingga aritmatika sosial) agar langsung bisa dipelajari
              dalam 3D.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-slate-400 hover:bg-white/10 hover:text-white"
            aria-label="Tutup"
          >
            ✕
          </button>
        </div>

        {/* Custom AI Curriculum Prompt */}
        <form onSubmit={handleCustomGenerate} className="mb-5 rounded-xl border border-white/10 bg-white/5 p-3.5">
          <label className="mb-1.5 block text-xs font-semibold text-slate-200">
            Minta Agen AI menambahkan topik kurikulum baru:
          </label>
          <div className="flex gap-2">
            <input
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Contoh: Tambahkan limit kalkulus SMA, atau konversi sudut radian…"
              className="flex-1 rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-sm text-white outline-none focus:border-cyan-400"
            />
            <button
              type="submit"
              disabled={busy || !prompt.trim()}
              className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-40"
            >
              {busy ? 'Membuat…' : '✨ Buat Modul'}
            </button>
          </div>
        </form>

        {statusMsg && (
          <div className="mb-4 rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-3.5 py-2.5 text-xs text-emerald-200">
            ✓ {statusMsg}
          </div>
        )}

        {/* Recommended Kurikulum Merdeka Packs */}
        <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
          Katalog Modul Pembaruan Kurikulum
        </h3>
        <div className="space-y-2.5">
          {RECOMMENDED_CURRICULUM_UPDATES.map((mod) => {
            const installed = installedSlugs.has(mod.slug);
            return (
              <div
                key={mod.slug}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 p-3.5"
              >
                <div className="min-w-[220px] flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-brand-500/20 px-2 py-0.5 text-xs font-bold text-brand-200">
                      {mod.symbol}
                    </span>
                    <span className="font-bold text-white">{mod.label}</span>
                    <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-slate-300">
                      {mod.fase} · {mod.levelIds.map((l) => l.toUpperCase()).join(', ')}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-300">{mod.hint}</p>
                </div>

                <button
                  onClick={() => handleInstall(mod)}
                  disabled={busy || installed}
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                    installed
                      ? 'border border-emerald-400/30 bg-emerald-500/15 text-emerald-300'
                      : 'bg-brand-500 text-white hover:bg-brand-400'
                  }`}
                >
                  {installed ? '✓ Sudah Aktif' : '+ Pasang ke Menu'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
