import { useMemo, useState } from 'react';
import { LEVELS } from '../../lib/levels';
import { solve } from '../../lib/jarimatika';
import { askMultiAgentCompanion } from '../../lib/agents/companionAgent';
import type { KnowledgeCategory, KnowledgeEntry } from '../../lib/agents/knowledgeBase';
import type { AgentContext, CompanionMessage } from '../../lib/agents/types';

interface Props {
  entries: KnowledgeEntry[];
  onSave: (
    entry: Omit<KnowledgeEntry, 'id' | 'updated_at'>,
  ) => Promise<{ ok: boolean; error?: string }>;
  onToggleActive: (slug: string, isActive: boolean) => Promise<{ ok: boolean; error?: string }>;
  onDelete: (slug: string) => Promise<{ ok: boolean; error?: string }>;
  isLivePostgres: boolean;
}

const ALL_LEVEL_IDS = ['paud', 'sd', 'smp', 'sma', 'umum'];

const OPERATION_OPTIONS: Array<{ id: string; label: string }> = [
  { id: 'all', label: 'Semua Operasi / Umum' },
  ...Array.from(
    new Map(
      LEVELS.flatMap((l) => l.operations).map((op) => [op.id, `${op.label} (${op.id})`]),
    ).entries(),
  ).map(([id, label]) => ({ id, label })),
];

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48) || `custom-${Date.now()}`
  );
}

export function AdminKnowledgeBase({
  entries,
  onSave,
  onToggleActive,
  onDelete,
  isLivePostgres,
}: Props) {
  const [filterSource, setFilterSource] = useState<'all' | 'admin_update' | 'base'>('all');
  const [search, setSearch] = useState('');

  // Form state
  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [category, setCategory] = useState<KnowledgeCategory>('custom_user');
  const [operationId, setOperationId] = useState('all');
  const [levelIds, setLevelIds] = useState<string[]>(['paud', 'sd', 'smp', 'sma', 'umum']);
  const [requestedBy, setRequestedBy] = useState('');
  const [keywordsText, setKeywordsText] = useState('');
  const [answerSummary, setAnswerSummary] = useState('');
  const [whyExplanation, setWhyExplanation] = useState('');
  const [stepGuide, setStepGuide] = useState('');
  const [priority, setPriority] = useState(150);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  // Test Q&A sandbox state
  const [testQuestion, setTestQuestion] = useState('');
  const [testReply, setTestReply] = useState<CompanionMessage | null>(null);
  const [testing, setTesting] = useState(false);

  const stats = useMemo(() => {
    const baseCount = entries.filter((e) => e.source === 'base').length;
    const customCount = entries.filter((e) => e.source === 'admin_update').length;
    const activeCount = entries.filter((e) => e.is_active).length;
    return { baseCount, customCount, activeCount };
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (filterSource !== 'all' && e.source !== filterSource) return false;
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        e.answer_summary.toLowerCase().includes(q) ||
        (e.requested_by || '').toLowerCase().includes(q) ||
        e.keywords.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [entries, filterSource, search]);

  function resetForm() {
    setEditingSlug(null);
    setTitle('');
    setSlug('');
    setCategory('custom_user');
    setOperationId('all');
    setLevelIds(['paud', 'sd', 'smp', 'sma', 'umum']);
    setRequestedBy('');
    setKeywordsText('');
    setAnswerSummary('');
    setWhyExplanation('');
    setStepGuide('');
    setPriority(150);
  }

  function loadEntryIntoForm(item: KnowledgeEntry) {
    setEditingSlug(item.slug);
    setTitle(item.title);
    setSlug(item.slug);
    setCategory(item.category);
    setOperationId(item.operation_id || 'all');
    setLevelIds(item.level_ids.length > 0 ? item.level_ids : ['paud', 'sd', 'smp', 'sma', 'umum']);
    setRequestedBy(item.requested_by || '');
    setKeywordsText(item.keywords.join(', '));
    setAnswerSummary(item.answer_summary);
    setWhyExplanation(item.why_explanation);
    setStepGuide(item.step_by_step_guide);
    setPriority(item.source === 'admin_update' ? item.priority : Math.max(150, item.priority + 30));
    setFeedback(null);
  }

  function applyPresetExample(kind: 'kali9' | 'jam') {
    resetForm();
    if (kind === 'kali9') {
      setTitle('Trik Jarimatika Perkalian 9 dengan 10 Jari');
      setSlug(`custom-trik-perkalian-9-${Date.now().toString().slice(-4)}`);
      setCategory('custom_user');
      setOperationId('multiplication');
      setLevelIds(['sd', 'umum']);
      setRequestedBy('Pesanan User / Sekolah Dasar');
      setKeywordsText('perkalian 9, kali 9, kali sembilan, trik 9, jari sembilan');
      setAnswerSummary(
        'Buka 10 jari menghadap wajah. Untuk 9 × n, tekuk jari ke-n dari kiri. Jumlah jari di sebelah kiri tekukan menjadi puluhan, dan jari di sebelah kanan tekukan menjadi satuan!',
      );
      setWhyExplanation(
        'Mengapa selalu tepat? Karena 9 × n = 10n − n = 10(n − 1) + (10 − n); tekukan jari ke-n persis membagi (n − 1) jari di kiri dan (10 − n) jari di kanan.',
      );
      setStepGuide(
        'Contoh 9 × 4: buka 10 jari → tekuk jari ke-4 dari kiri → di kiri ada 3 jari (30), di kanan ada 6 jari (6) → hasil 36.',
      );
      setPriority(160);
    } else {
      setTitle('Penjelasan Cepat Pecahan Senilai dengan Jari');
      setSlug(`custom-pecahan-senilai-${Date.now().toString().slice(-4)}`);
      setCategory('custom_user');
      setOperationId('fraction_percent');
      setLevelIds(['sd', 'smp']);
      setRequestedBy('Pesanan Guru Kelas 4 SD');
      setKeywordsText('pecahan senilai, setengah, seperdua, dua per empat, pembilang penyebut');
      setAnswerSummary(
        'Pecahan senilai diperoleh saat pembilang (tangan kiri) dan penyebut (tangan kanan) dikalikan atau dibagi dengan pengali yang sama, misalnya 1/2 = 2/4 = 3/6 = 5/10.',
      );
      setWhyExplanation(
        'Mengapa nilainya tetap sama? Karena melipatgandakan banyak potongan sekaligus ukuran tiap potongan dibagi sama banyak tidak mengubah jumlah kue keseluruhan.',
      );
      setStepGuide(
        '1) Tunjukkan pembilang di tangan kiri dan penyebut di tangan kanan; 2) Kalikan kedua tangan dengan angka pengali yang sama (×2 atau ×3).',
      );
      setPriority(155);
    }
  }

  function toggleLevel(id: string) {
    setLevelIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !answerSummary.trim()) {
      setFeedback({ ok: false, msg: 'Judul materi dan Jawaban inti AI wajib diisi.' });
      return;
    }
    const finalSlug =
      editingSlug || (slug.trim() ? slugify(slug) : `custom-${slugify(title)}-${Date.now().toString().slice(-4)}`);
    const keywords = keywordsText
      .split(',')
      .map((k) => k.trim().toLowerCase())
      .filter(Boolean);

    setSaving(true);
    setFeedback(null);
    const res = await onSave({
      slug: finalSlug,
      category,
      level_ids: levelIds.length > 0 ? levelIds : ALL_LEVEL_IDS,
      operation_id: operationId || 'all',
      title: title.trim(),
      keywords: keywords.length > 0 ? keywords : [title.trim().toLowerCase()],
      answer_summary: answerSummary.trim(),
      why_explanation: whyExplanation.trim(),
      step_by_step_guide: stepGuide.trim(),
      requested_by: requestedBy.trim() || null,
      source: 'admin_update',
      priority: Number(priority) || 150,
      is_active: true,
    });
    setSaving(false);

    if (res.ok || !isLivePostgres) {
      setFeedback({
        ok: true,
        msg: isLivePostgres
          ? `Materi "${title.trim()}" tersimpan ke Supabase Cloud & langsung aktif di AI Companion!`
          : `Materi "${title.trim()}" aktif di sesi lokal (login sebagai Enterprise Admin untuk sinkron cloud).`,
      });
      if (!editingSlug) resetForm();
    } else {
      setFeedback({
        ok: false,
        msg: `Tersimpan lokal, namun sinkron Supabase terkendala: ${res.error ?? 'periksa izin Enterprise Admin'}`,
      });
    }
  }

  async function handleTestQuestion(e: React.FormEvent) {
    e.preventDefault();
    const q = testQuestion.trim();
    if (!q || testing) return;
    setTesting(true);
    const sampleSolution = solve('multiplication', 7, 8);
    const mockCtx: AgentContext = {
      levelId: 'sd',
      levelName: 'SD',
      opId: 'multiplication',
      problem: { a: 7, b: 8 },
      solution: sampleSolution,
      stepIndex: 0,
      step: sampleSolution.steps[0],
      sessionScore: { correct: 0, total: 0 },
      streakWrong: 0,
      streakCorrect: 0,
      progressHistory: [],
      userName: 'Admin Uji',
      knowledgeEntries: entries,
    };
    const { message } = await askMultiAgentCompanion(q, mockCtx, {
      useCloudIfAvailable: false,
      pace: 'calm',
    });
    setTestReply(message);
    setTesting(false);
  }

  return (
    <div className="space-y-6">
      {/* Header Stats */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="glass rounded-2xl p-4">
          <p className="text-xs text-slate-400">📚 Pengetahuan Dasar Aplikasi</p>
          <p className="mt-1 text-2xl font-extrabold text-cyan-300">{stats.baseCount} Materi</p>
          <p className="mt-0.5 text-[11px] text-slate-400">PAUD/TK, SD, SMP, SMA &amp; Umum (18 Operasi)</p>
        </div>
        <div className="glass rounded-2xl p-4">
          <p className="text-xs text-slate-400">📌 Update Admin (Pesanan User)</p>
          <p className="mt-1 text-2xl font-extrabold text-amber-300">{stats.customCount} Update</p>
          <p className="mt-0.5 text-[11px] text-slate-400">Prioritas utama di atas aturan dasar</p>
        </div>
        <div className="glass rounded-2xl p-4">
          <p className="text-xs text-slate-400">🟢 Status AI Companion Cloud</p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-300">{stats.activeCount} Aktif</p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {isLivePostgres ? 'Sinkron realtime ke Edge Function' : 'Mode preview lokal'}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[420px_1fr]">
        {/* Left: Add / Edit Form */}
        <form onSubmit={handleSave} className="glass h-fit space-y-3 rounded-2xl p-5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-white">
              {editingSlug ? '✏️ Edit / Override Pengetahuan AI' : '➕ Tambah Update Pesanan User'}
            </h2>
            {editingSlug && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-lg border border-white/15 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-white/10"
              >
                Batal Edit
              </button>
            )}
          </div>

          <p className="text-[11px] leading-relaxed text-slate-400">
            Setiap materi baru atau editan disimpan sebagai <strong>Update Admin</strong> dan langsung dibaca Kak Nara &amp; Kak Raka tanpa perlu update APK.
          </p>

          {!editingSlug && (
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => applyPresetExample('kali9')}
                className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-200 hover:bg-amber-500/20"
              >
                ✨ Contoh: Trik Perkalian 9
              </button>
              <button
                type="button"
                onClick={() => applyPresetExample('jam')}
                className="rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-medium text-cyan-200 hover:bg-cyan-500/20"
              >
                ✨ Contoh: Pecahan Senilai
              </button>
            </div>
          )}

          <div>
            <label className="mb-1 block font-semibold text-slate-300">Judul Materi *</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Mis: Trik Cepat Perkalian 9 (Pesanan SDN 01)"
              className="w-full rounded-xl border border-slate-600 bg-slate-900/70 px-3 py-2 text-slate-100 outline-none focus:border-cyan-400"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block font-semibold text-slate-300">Pesanan User / Sekolah</label>
              <input
                value={requestedBy}
                onChange={(e) => setRequestedBy(e.target.value)}
                placeholder="Mis: Ibu Rina - SDN 01"
                className="w-full rounded-xl border border-slate-600 bg-slate-900/70 px-3 py-2 text-slate-100 outline-none focus:border-cyan-400"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-300">Prioritas (100–300)</label>
              <input
                type="number"
                min={50}
                max={300}
                value={priority}
                onChange={(e) => setPriority(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-600 bg-slate-900/70 px-3 py-2 text-slate-100 outline-none focus:border-cyan-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block font-semibold text-slate-300">Kategori</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as KnowledgeCategory)}
                className="w-full rounded-xl border border-slate-600 bg-slate-900/70 px-2.5 py-2 text-slate-100 outline-none"
              >
                <option value="custom_user">📌 Update Pesanan User</option>
                <option value="metode">✋ Trik / Metode Jari</option>
                <option value="operasi">🧮 Operasi Hitung</option>
                <option value="dasar">🌱 Filosofi Dasar</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-300">Operasi Terkait</label>
              <select
                value={operationId}
                onChange={(e) => setOperationId(e.target.value)}
                className="w-full rounded-xl border border-slate-600 bg-slate-900/70 px-2.5 py-2 text-slate-100 outline-none"
              >
                {OPERATION_OPTIONS.map((op) => (
                  <option key={op.id} value={op.id}>
                    {op.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block font-semibold text-slate-300">Jenjang Terkait</label>
            <div className="flex flex-wrap gap-1.5">
              {ALL_LEVEL_IDS.map((id) => {
                const active = levelIds.includes(id);
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => toggleLevel(id)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold uppercase transition ${
                      active
                        ? 'bg-cyan-500 text-slate-950'
                        : 'border border-white/10 bg-white/5 text-slate-400'
                    }`}
                  >
                    {id}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-1 block font-semibold text-slate-300">
              Kata Kunci Pemicu AI (pisahkan dengan koma)
            </label>
            <input
              value={keywordsText}
              onChange={(e) => setKeywordsText(e.target.value)}
              placeholder="perkalian 9, kali sembilan, trik cepat 9"
              className="w-full rounded-xl border border-slate-600 bg-slate-900/70 px-3 py-2 text-slate-100 outline-none focus:border-cyan-400"
            />
          </div>

          <div>
            <label className="mb-1 block font-semibold text-slate-300">Ringkasan Jawaban AI *</label>
            <textarea
              rows={3}
              value={answerSummary}
              onChange={(e) => setAnswerSummary(e.target.value)}
              placeholder="Tuliskan inti penjelasan yang akan langsung diucapkan Kak Nara & Kak Raka…"
              className="w-full rounded-xl border border-slate-600 bg-slate-900/70 px-3 py-2 text-slate-100 outline-none focus:border-cyan-400"
            />
          </div>

          <div>
            <label className="mb-1 block font-semibold text-slate-300">
              Penjelasan &ldquo;Mengapa &amp; Kenapa&rdquo;
            </label>
            <textarea
              rows={2}
              value={whyExplanation}
              onChange={(e) => setWhyExplanation(e.target.value)}
              placeholder="Jelaskan logika atau alasan di balik aturan agar siswa mudah memahami…"
              className="w-full rounded-xl border border-slate-600 bg-slate-900/70 px-3 py-2 text-slate-100 outline-none focus:border-cyan-400"
            />
          </div>

          <div>
            <label className="mb-1 block font-semibold text-slate-300">Panduan Langkah Jari</label>
            <textarea
              rows={2}
              value={stepGuide}
              onChange={(e) => setStepGuide(e.target.value)}
              placeholder="1) Buka 10 jari... 2) Tekuk jari ke-n..."
              className="w-full rounded-xl border border-slate-600 bg-slate-900/70 px-3 py-2 text-slate-100 outline-none focus:border-cyan-400"
            />
          </div>

          {feedback && (
            <div
              className={`rounded-xl border px-3 py-2 text-xs ${
                feedback.ok
                  ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
                  : 'border-amber-400/35 bg-amber-500/15 text-amber-200'
              }`}
            >
              {feedback.msg}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-50"
          >
            {saving
              ? 'Menyimpan ke Cloud AI…'
              : editingSlug
                ? '💾 Simpan Perubahan ke AI Companion'
                : '🚀 Publikasikan ke AI Companion'}
          </button>
        </form>

        {/* Right: Live Tester + Knowledge List */}
        <div className="space-y-5">
          {/* Live Tester */}
          <div className="glass rounded-2xl p-5">
            <h3 className="text-sm font-bold text-white">🧪 Uji Tanya Kak Nara Live</h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Uji langsung bagaimana AI Companion menjawab pertanyaan berdasarkan basis pengetahuan dasar + update admin saat ini.
            </p>
            <form onSubmit={handleTestQuestion} className="mt-3 flex gap-2">
              <input
                value={testQuestion}
                onChange={(e) => setTestQuestion(e.target.value)}
                placeholder="Mis: bagaimana trik perkalian 9? atau apa saja materimu?"
                className="flex-1 rounded-xl border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
              />
              <button
                type="submit"
                disabled={testing || !testQuestion.trim()}
                className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-40"
              >
                {testing ? 'Menguji…' : 'Uji AI'}
              </button>
            </form>

            {testReply && (
              <div className="mt-3 rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3 text-xs">
                <p className="font-bold text-emerald-300">{testReply.agentLabel}</p>
                <p className="mt-1 whitespace-pre-line leading-relaxed text-slate-100">
                  {testReply.text}
                </p>
                {testReply.traces && testReply.traces.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {testReply.traces.map((t, i) => (
                      <span
                        key={i}
                        className="rounded bg-black/30 px-2 py-0.5 text-[10px] text-slate-300"
                      >
                        {t.label}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Search & Filters */}
          <div className="glass rounded-2xl p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['all', `Semua (${entries.length})`],
                    ['admin_update', `📌 Pesanan User (${stats.customCount})`],
                    ['base', `📚 Dasar Aplikasi (${stats.baseCount})`],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilterSource(key)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      filterSource === key
                        ? 'bg-cyan-500 text-slate-950'
                        : 'bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari materi / kata kunci…"
                className="w-full rounded-xl border border-slate-600 bg-slate-900/70 px-3 py-1.5 text-xs text-white outline-none focus:border-cyan-400 sm:w-56"
              />
            </div>

            <div className="thin-scroll max-h-[600px] space-y-2.5 overflow-y-auto pr-1">
              {filteredEntries.map((item) => {
                const isCustom = item.source === 'admin_update';
                return (
                  <div
                    key={item.slug}
                    className={`rounded-xl border p-3.5 text-xs transition ${
                      !item.is_active
                        ? 'border-white/5 bg-slate-900/30 opacity-60'
                        : isCustom
                          ? 'border-amber-400/35 bg-amber-500/10'
                          : 'border-white/10 bg-white/5'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                              isCustom
                                ? 'bg-amber-400/25 text-amber-200'
                                : 'bg-cyan-500/20 text-cyan-200'
                            }`}
                          >
                            {isCustom ? '📌 Update Admin' : '📚 Dasar App'}
                          </span>
                          <span className="rounded bg-black/30 px-1.5 py-0.5 text-[10px] text-slate-300">
                            Prioritas {item.priority}
                          </span>
                          {item.requested_by && (
                            <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                              👤 {item.requested_by}
                            </span>
                          )}
                        </div>
                        <h4 className="text-sm font-bold text-white">{item.title}</h4>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => loadEntryIntoForm(item)}
                          className="rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/20"
                        >
                          ✏️ Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleActive(item.slug, !item.is_active)}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                            item.is_active
                              ? 'bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                              : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                          }`}
                        >
                          {item.is_active ? 'Aktif' : 'Nonaktif'}
                        </button>
                        {isCustom && (
                          <button
                            type="button"
                            onClick={() => onDelete(item.slug)}
                            className="rounded-lg bg-rose-500/20 px-2 py-1 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/30"
                            title="Hapus entri custom ini"
                          >
                            🗑️
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="mt-2 leading-relaxed text-slate-200">{item.answer_summary}</p>
                    {item.why_explanation && (
                      <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300">
                        <strong className="text-cyan-200">Mengapa:</strong> {item.why_explanation}
                      </p>
                    )}
                    {item.keywords.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {item.keywords.slice(0, 8).map((kw) => (
                          <span
                            key={kw}
                            className="rounded bg-black/25 px-1.5 py-0.5 text-[10px] text-slate-400"
                          >
                            #{kw}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
