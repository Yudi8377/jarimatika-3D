import { useState } from 'react';
import { LEVELS } from '../../lib/levels';
import {
  ADMIN_PROMOTABLE_TEMPLATES,
  RECOMMENDED_CURRICULUM_UPDATES,
  type DynamicCurriculumModule,
} from '../../lib/agents/curriculumUpdaterAgent';
import type { DynamicTemplateKind } from '../../lib/jarimatika';
import { solve } from '../../lib/jarimatika';
import { Scene3D } from '../Scene3D';

interface Props {
  dynamicModules: DynamicCurriculumModule[];
  onAddModule: (mod: DynamicCurriculumModule) => Promise<void>;
}

const TEMPLATE_META = ADMIN_PROMOTABLE_TEMPLATES.map((t) => ({ id: t.id, label: t.label }));

export function AdminCurriculumOps({ dynamicModules, onAddModule }: Props) {
  const [label, setLabel] = useState('');
  const [symbol, setSymbol] = useState('∑');
  const [fase, setFase] = useState('Fase E');
  const [element, setElement] = useState('Aljabar & Bilangan');
  const [hint, setHint] = useState('');
  const [templateKind, setTemplateKind] = useState<DynamicTemplateKind>('mixed_expression');
  const [levelIds, setLevelIds] = useState<string[]>(['sma', 'umum']);
  const [previewSample, setPreviewSample] = useState<{
    opId: string;
    templateKind?: DynamicTemplateKind;
    a: number;
    b: number;
    title: string;
  }>({
    opId: 'multiplication',
    a: 7,
    b: 8,
    title: 'Perkalian 6–10 (7 × 8)',
  });

  function toggleLevel(id: string) {
    setLevelIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function submitCustom(e: React.FormEvent) {
    e.preventDefault();
    if (!label.trim()) return;
    const slug = `cms_${label.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${Date.now().toString(36).slice(-4)}`;
    const mod: DynamicCurriculumModule = {
      slug,
      label: label.trim(),
      symbol: symbol.trim() || '∑',
      levelIds: levelIds.length ? levelIds : ['umum'],
      fase,
      element,
      hint: hint.trim() || `Ikuti langkah jari 3D untuk materi ${label.trim()}.`,
      templateKind,
    };
    await onAddModule(mod);
    setLabel('');
    setHint('');
  }

  const sol = solve(
    previewSample.opId,
    previewSample.a,
    previewSample.b,
    undefined,
    previewSample.templateKind,
  );
  const lastStep = sol.steps[sol.steps.length - 1];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-white">
          CMS Kurikulum &amp; Penambahan Operasi Bilangan
        </h2>
        <p className="text-xs text-slate-400">
          Kelola operasi bawaan Kurikulum Merdeka, terbitkan operasi bilangan baru ke seluruh jenjang, dan uji pose jari 3D secara langsung.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
        {/* Add Custom + Preset Operations */}
        <div className="space-y-4">
          <form onSubmit={submitCustom} className="glass space-y-3 rounded-2xl p-4">
            <h3 className="text-sm font-bold text-white">+ Tambah Operasi Bilangan / Materi Baru</h3>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <input
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Nama operasi (mis. Operasi Bertingkat / Jari Biner)"
                className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
              />
              <input
                value={symbol}
                onChange={(e) => setSymbol(e.target.value)}
                placeholder="Simbol (∑, π, lim, ±×÷, 01₂)"
                className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
              />
              <select
                value={templateKind}
                onChange={(e) => setTemplateKind(e.target.value as DynamicTemplateKind)}
                className="rounded-lg border border-slate-600 bg-slate-900/80 px-3 py-2 text-xs text-white sm:col-span-2"
              >
                {TEMPLATE_META.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
              <input
                value={fase}
                onChange={(e) => setFase(e.target.value)}
                placeholder="Fase Kurikulum Merdeka"
                className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
              />
              <input
                value={element}
                onChange={(e) => setElement(e.target.value)}
                placeholder="Elemen (Bilangan / Aljabar / Kalkulus)"
                className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
              />
            </div>
            <input
              value={hint}
              onChange={(e) => setHint(e.target.value)}
              placeholder="Petunjuk metode jari untuk siswa & Kak Nara"
              className="w-full rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5 text-xs">
                {LEVELS.map((l) => (
                  <button
                    type="button"
                    key={l.id}
                    onClick={() => toggleLevel(l.id)}
                    className={`rounded px-2 py-0.5 ${
                      levelIds.includes(l.id)
                        ? 'bg-cyan-500 font-semibold text-slate-950'
                        : 'bg-white/5 text-slate-300'
                    }`}
                  >
                    {l.name}
                  </button>
                ))}
              </div>
              <button
                type="submit"
                className="rounded-lg bg-cyan-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400"
              >
                + Publikasikan Operasi
              </button>
            </div>
          </form>

          {/* Preset Quick-Install */}
          <div className="glass rounded-2xl p-4">
            <h3 className="text-sm font-bold text-white">Katalog Preset Kurikulum Terbaru</h3>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {RECOMMENDED_CURRICULUM_UPDATES.map((p: DynamicCurriculumModule) => {
                const installed = dynamicModules.some((m) => m.slug === p.slug);
                return (
                  <div
                    key={p.slug}
                    className="flex flex-col justify-between rounded-xl border border-white/10 bg-slate-900/50 p-3 text-xs"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-white">
                          {p.symbol} {p.label}
                        </span>
                        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-cyan-200">
                          {p.fase}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-400">{p.hint}</p>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => {
                          const sampleArgs: Record<DynamicTemplateKind, { a: number; b: number }> = {
                            mixed_expression: { a: 74, b: 23 },
                            jarimatika_advanced: { a: 23, b: 24 },
                            binary_finger: { a: 42, b: 0 },
                            divisibility_mental: { a: 56, b: 3 },
                            radian_deg: { a: 3, b: 4 },
                            limit_poly: { a: 3, b: 2 },
                            factorial_perm: { a: 4, b: 1 },
                            arith_seq: { a: 3, b: 4 },
                            percent_discount: { a: 40, b: 50 },
                          };
                          const args = sampleArgs[p.templateKind] ?? { a: 3, b: 4 };
                          setPreviewSample({
                            opId: p.slug,
                            templateKind: p.templateKind,
                            a: args.a,
                            b: args.b,
                            title: p.label,
                          });
                        }}
                        className="text-[11px] text-cyan-300 hover:underline"
                      >
                        👁 Pratinjau 3D
                      </button>
                      <button
                        type="button"
                        disabled={installed}
                        onClick={() => onAddModule(p)}
                        className={`rounded px-2.5 py-1 text-[11px] font-semibold ${
                          installed
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                        }`}
                      >
                        {installed ? '✓ Terpasang' : '+ Pasang'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Live 3D Hand Preview inside CMS */}
        <div className="glass flex flex-col justify-between rounded-2xl p-4">
          <div>
            <h3 className="text-sm font-bold text-white">Pratinjau Tangan 3D Langsung</h3>
            <p className="text-xs text-slate-400">
              {previewSample.title} → Jawaban:{' '}
              <b className="text-emerald-300">{sol.answerDisplay}</b>
            </p>
          </div>
          <div className="mt-3 h-72 overflow-hidden rounded-xl border border-white/10">
            <Scene3D
              left={lastStep.left}
              right={lastStep.right}
              leftLabel={lastStep.leftLabel ?? 'Kiri'}
              rightLabel={lastStep.rightLabel ?? 'Kanan'}
              leftTitle={previewSample.title}
              rightTitle={sol.answerDisplay}
              leftHighlight
              rightHighlight
            />
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {LEVELS.flatMap((l) => l.operations.slice(0, 2)).map((op) => (
              <button
                type="button"
                key={op.id}
                onClick={() =>
                  setPreviewSample({
                    opId: op.id,
                    a: op.id === 'trig_finger' ? 45 : 7,
                    b: 8,
                    title: op.label,
                  })
                }
                className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-white/10"
              >
                {op.symbol} {op.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() =>
                setPreviewSample({
                  opId: 'mixed_expression',
                  templateKind: 'mixed_expression',
                  a: 74,
                  b: 23,
                  title: 'KABATAKU −74 + 23 × 4/5',
                })
              }
              className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-2.5 py-1 text-[11px] text-amber-200 hover:bg-amber-500/20"
            >
              ±×÷ −74 + 23 × 4/5
            </button>
            <button
              type="button"
              onClick={() =>
                setPreviewSample({
                  opId: 'binary_finger',
                  templateKind: 'binary_finger',
                  a: 42,
                  b: 0,
                  title: 'Jari Biner (42)',
                })
              }
              className="rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-2.5 py-1 text-[11px] text-cyan-200 hover:bg-cyan-500/20"
            >
              01₂ Biner 42
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
