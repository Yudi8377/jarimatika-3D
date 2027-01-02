import { useEffect, useMemo, useState } from 'react';
import { LEVELS } from '../../lib/levels';
import { solve, type DynamicTemplateKind } from '../../lib/jarimatika';
import { askMultiAgentCompanion } from '../../lib/agents/companionAgent';
import type {
  DifficultyTier,
  KnowledgeCategory,
  KnowledgeEntry,
  KnowledgeReleaseStatus,
} from '../../lib/agents/knowledgeBase';
import type { AgentContext, CompanionMessage } from '../../lib/agents/types';

export type KnowledgeFilterTab =
  | 'all'
  | 'vault_treasure'
  | 'autonomous_ai'
  | 'requested'
  | 'admin_update'
  | 'base';

interface Props {
  entries: KnowledgeEntry[];
  initialFilter?: KnowledgeFilterTab;
  onRefresh?: () => Promise<void>;
  onSave: (
    entry: Omit<KnowledgeEntry, 'id' | 'updated_at'>,
  ) => Promise<{ ok: boolean; error?: string }>;
  onToggleActive: (slug: string, isActive: boolean) => Promise<{ ok: boolean; error?: string }>;
  onReleaseEntry: (
    slug: string,
    releaseStatus: KnowledgeReleaseStatus,
    isActive: boolean,
    promotedModuleSlug?: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  onPromoteToModule: (entry: KnowledgeEntry) => Promise<void>;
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
  initialFilter = 'vault_treasure',
  onRefresh,
  onSave,
  onToggleActive,
  onReleaseEntry,
  onPromoteToModule,
  onDelete,
  isLivePostgres,
}: Props) {
  const [filterTab, setFilterTab] = useState<KnowledgeFilterTab>(initialFilter);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    setFilterTab(initialFilter);
  }, [initialFilter]);
  const [search, setSearch] = useState('');
  const [promotingSlug, setPromotingSlug] = useState<string | null>(null);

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
  const [formulaNotation, setFormulaNotation] = useState('');
  const [difficultyTier, setDifficultyTier] = useState<DifficultyTier>('mahir');
  const [releaseStatus, setReleaseStatus] = useState<KnowledgeReleaseStatus>('published');
  const [suggestedTemplate, setSuggestedTemplate] = useState<DynamicTemplateKind>('mixed_expression');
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
    const vaultCount = entries.filter(
      (e) => e.source === 'vault_treasure' || e.release_status === 'vault_treasure',
    ).length;
    const autoCount = entries.filter(
      (e) => e.source === 'autonomous_ai',
    ).length;
    const requestedCount = entries.filter((e) => Boolean(e.module_requested)).length;
    const publishedCount = entries.filter(
      (e) => e.is_active && (e.release_status ?? 'published') === 'published',
    ).length;
    return { baseCount, customCount, vaultCount, autoCount, requestedCount, publishedCount };
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = entries.filter((e) => {
      if (filterTab === 'base' && e.source !== 'base') return false;
      if (filterTab === 'admin_update' && e.source !== 'admin_update') return false;
      if (
        filterTab === 'vault_treasure' &&
        e.source !== 'vault_treasure' &&
        e.release_status !== 'vault_treasure'
      ) {
        return false;
      }
      if (
        filterTab === 'autonomous_ai' &&
        e.source !== 'autonomous_ai'
      ) {
        return false;
      }
      if (filterTab === 'requested' && !e.module_requested) return false;
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        e.answer_summary.toLowerCase().includes(q) ||
        (e.requested_by || '').toLowerCase().includes(q) ||
        (e.formula_notation || '').toLowerCase().includes(q) ||
        (e.auto_from_question || '').toLowerCase().includes(q) ||
        e.keywords.some((k) => k.toLowerCase().includes(q))
      );
    });

    if (filterTab === 'requested' || filterTab === 'autonomous_ai') {
      return [...list].sort(
        (a, b) => (b.request_count ?? 0) - (a.request_count ?? 0) || b.priority - a.priority,
      );
    }
    return list;
  }, [entries, filterTab, search]);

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
    setFormulaNotation('');
    setDifficultyTier('mahir');
    setReleaseStatus('published');
    setSuggestedTemplate('mixed_expression');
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
    setFormulaNotation(item.formula_notation || '');
    setDifficultyTier(item.difficulty_tier || 'mahir');
    setReleaseStatus(item.release_status || 'published');
    setSuggestedTemplate(item.suggested_template || 'mixed_expression');
    setPriority(item.source === 'admin_update' ? item.priority : Math.max(150, item.priority + 30));
    setFeedback(null);
  }

  function applyPresetExample(kind: 'kali9' | 'kabataku') {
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
      setFormulaNotation('9×n = 10(n−1) + (10−n)');
      setPriority(160);
    } else {
      setTitle('Operasi Bertingkat KABATAKU & Pecahan Campuran');
      setSlug(`custom-kabataku-${Date.now().toString().slice(-4)}`);
      setCategory('vault_advanced');
      setOperationId('mixed_expression');
      setLevelIds(['sd', 'smp', 'umum']);
      setRequestedBy('Permintaan Guru Matematika');
      setKeywordsText('kabataku, pemdas, operasi campuran, pecahan bertingkat');
      setAnswerSummary(
        'Selesaikan sesuai hierarki KABATAKU: Kurung → Pangkat/Akar → Kali/Bagi dari kiri → Tambah/Kurang dari kiri. Contoh −74 + 23 × 4/5 = −74 + 18,4 = −55,6.',
      );
      setWhyExplanation(
        'Perkalian & pembagian mengikat kelompok lebih dulu sebelum digabung dengan penjumlahan atau pengurangan.',
      );
      setStepGuide(
        '1) Hitung perkalian/pembagian pecahan lebih dulu; 2) Baru gabungkan dengan penjumlahan/pengurangan bertanda.',
      );
      setFormulaNotation('a + b × (p/q) = a + (b·p)/q');
      setSuggestedTemplate('mixed_expression');
      setPriority(165);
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
    const shouldBeActive = releaseStatus === 'published';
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
      is_active: shouldBeActive,
      release_status: releaseStatus,
      difficulty_tier: difficultyTier,
      formula_notation: formulaNotation.trim() || undefined,
      suggested_template: suggestedTemplate,
    });
    setSaving(false);

    if (res.ok || !isLivePostgres) {
      setFeedback({
        ok: true,
        msg: isLivePostgres
          ? `Materi "${title.trim()}" tersimpan ke Supabase Cloud (${releaseStatus})!`
          : `Materi "${title.trim()}" tersimpan di sesi lokal.`,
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
      knowledgeEntries: entries.filter(
        (x) => x.is_active && (x.release_status ?? 'published') === 'published',
      ),
    };
    const { message } = await askMultiAgentCompanion(q, mockCtx, {
      useCloudIfAvailable: false,
      pace: 'calm',
    });
    setTestReply(message);
    if (onRefresh) {
      await onRefresh();
    }
    setTesting(false);
  }

  async function handleRefreshCloud() {
    if (!onRefresh || refreshing) return;
    setRefreshing(true);
    try {
      await onRefresh();
      setFeedback({ ok: true, msg: 'Daftar Brankas Pakar & Tangkapan Otonom AI disegarkan.' });
    } finally {
      setRefreshing(false);
    }
  }

  async function triggerPromote(item: KnowledgeEntry) {
    setPromotingSlug(item.slug);
    try {
      await onPromoteToModule(item);
      setFeedback({
        ok: true,
        msg: `🚀 "${item.title}" dipromosikan menjadi Modul Kurikulum 3D Resmi & dipublikasikan ke AI!`,
      });
    } finally {
      setPromotingSlug(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header Stats */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => setFilterTab('base')}
          className={`glass rounded-2xl p-4 text-left transition hover:border-emerald-400/50 ${
            filterTab === 'base' ? 'border border-emerald-400/60' : ''
          }`}
        >
          <p className="text-xs text-slate-400">🌐 Modul Publik Aktif</p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-300">{stats.publishedCount} Materi</p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            Dasar ({stats.baseCount}) + Update Admin ({stats.customCount})
          </p>
        </button>
        <button
          type="button"
          onClick={() => setFilterTab('vault_treasure')}
          className={`glass rounded-2xl border p-4 text-left transition hover:border-amber-400/60 ${
            filterTab === 'vault_treasure' ? 'border-amber-400/70 bg-amber-500/10' : 'border-amber-400/25'
          }`}
        >
          <p className="text-xs text-slate-400">💎 Brankas Pakar AI (Privat)</p>
          <p className="mt-1 text-2xl font-extrabold text-amber-300">{stats.vaultCount} Skenario</p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            Tersembunyi dari katalog publik; dipakai saat siswa tanya di luar modul
          </p>
        </button>
        <button
          type="button"
          onClick={() => setFilterTab('autonomous_ai')}
          className={`glass rounded-2xl border p-4 text-left transition hover:border-violet-400/60 ${
            filterTab === 'autonomous_ai' ? 'border-violet-400/70 bg-violet-500/10' : 'border-violet-400/25'
          }`}
        >
          <p className="text-xs text-slate-400">🤖 Tangkapan Otonom AI</p>
          <p className="mt-1 text-2xl font-extrabold text-violet-300">{stats.autoCount} Temuan</p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            Rumus &amp; soal baru yang ditangkap otomatis dari obrolan siswa
          </p>
        </button>
        <button
          type="button"
          onClick={() => setFilterTab('requested')}
          className={`glass rounded-2xl border p-4 text-left transition hover:border-rose-400/60 ${
            filterTab === 'requested' ? 'border-rose-400/70 bg-rose-500/10' : 'border-rose-400/25'
          }`}
        >
          <p className="text-xs text-slate-400">📩 Permintaan Modul User</p>
          <p className="mt-1 text-2xl font-extrabold text-rose-300">{stats.requestedCount} Antrean</p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            Siap dipromosikan 1-klik jadi Modul 3D Belajar &amp; Latihan
          </p>
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[420px_1fr]">
        {/* Left: Add / Edit Form */}
        <form onSubmit={handleSave} className="glass h-fit space-y-3 rounded-2xl p-5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-white">
              {editingSlug ? '✏️ Edit Pengetahuan & Brankas AI' : '➕ Tambah Update / Brankas AI'}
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
            Atur apakah materi ini <strong>Publik (Langsung Rilis)</strong> atau disimpan sebagai <strong>Brankas Pakar Privat</strong> agar AI bisa menjawab soal sulit tanpa membuka menu modul resmi.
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
                onClick={() => applyPresetExample('kabataku')}
                className="rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-medium text-cyan-200 hover:bg-cyan-500/20"
              >
                ✨ Contoh: KABATAKU −74+23×4/5
              </button>
            </div>
          )}

          <div>
            <label className="mb-1 block font-semibold text-slate-300">Judul Materi *</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Mis: Trik Cepat Perkalian 9 atau Metode Trachtenberg"
              className="w-full rounded-xl border border-slate-600 bg-slate-900/70 px-3 py-2 text-slate-100 outline-none focus:border-cyan-400"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block font-semibold text-slate-300">Status Rilis</label>
              <select
                value={releaseStatus}
                onChange={(e) => setReleaseStatus(e.target.value as KnowledgeReleaseStatus)}
                className="w-full rounded-xl border border-slate-600 bg-slate-900/70 px-2.5 py-2 text-slate-100 outline-none"
              >
                <option value="published">🌐 Publik (Tampil di AI)</option>
                <option value="vault_treasure">💎 Brankas Pakar (Privat)</option>
                <option value="archived">🗄️ Arsip</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-300">Tingkat Kesulitan</label>
              <select
                value={difficultyTier}
                onChange={(e) => setDifficultyTier(e.target.value as DifficultyTier)}
                className="w-full rounded-xl border border-slate-600 bg-slate-900/70 px-2.5 py-2 text-slate-100 outline-none"
              >
                <option value="dasar">Dasar</option>
                <option value="menengah">Menengah</option>
                <option value="mahir">Mahir</option>
                <option value="ekstrem">Ekstrem / Olimpiade</option>
              </select>
            </div>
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
                <option value="vault_advanced">💎 Brankas Pakar Lanjutan</option>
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
            <label className="mb-1 block font-semibold text-slate-300">Notasi Rumus (Opsional)</label>
            <input
              value={formulaNotation}
              onChange={(e) => setFormulaNotation(e.target.value)}
              placeholder="Mis: 400 + 20(T₁+T₂) + T₁·T₂"
              className="w-full rounded-xl border border-slate-600 bg-slate-900/70 px-3 py-2 font-mono text-slate-100 outline-none focus:border-cyan-400"
            />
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
              placeholder="perkalian 21-25, trachtenberg, kabataku"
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
                ? '💾 Simpan Perubahan'
                : '🚀 Simpan ke Basis Pengetahuan AI'}
          </button>
        </form>

        {/* Right: Live Tester + Vault / Knowledge List */}
        <div className="space-y-5">
          {/* Live Tester */}
          <div className="glass rounded-2xl p-5">
            <h3 className="text-sm font-bold text-white">🧪 Uji Tanya Kak Nara Live (Termasuk Brankas &amp; KABATAKU)</h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Coba ketik &ldquo;-74 + 23 × 4/5&rdquo;, &ldquo;apa itu trachtenberg jari&rdquo;, &ldquo;biner 42&rdquo;, atau &ldquo;apa saja materimu?&rdquo; untuk membuktikan pemisahan Brankas vs Modul Publik.
            </p>
            <form onSubmit={handleTestQuestion} className="mt-3 flex gap-2">
              <input
                value={testQuestion}
                onChange={(e) => setTestQuestion(e.target.value)}
                placeholder="Mis: -74 + 23 x 4/5 atau jelaskan perkalian 21-25"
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
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-emerald-300">{testReply.agentLabel}</p>
                  {testReply.vaultCapture?.isOutOfModule && (
                    <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                      💡 Terdeteksi Di Luar Modul → Masuk Brankas AI
                    </span>
                  )}
                </div>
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

          {/* Search & Vault Filters */}
          <div className="glass rounded-2xl p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['all', `Semua (${entries.length})`],
                    ['vault_treasure', `💎 Brankas Pakar (${stats.vaultCount})`],
                    ['autonomous_ai', `🤖 Tangkapan AI (${stats.autoCount})`],
                    ['requested', `📩 Antrean Modul (${stats.requestedCount})`],
                    ['admin_update', `📌 Admin (${stats.customCount})`],
                    ['base', `📚 Dasar (${stats.baseCount})`],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilterTab(key)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                      filterTab === key
                        ? 'bg-cyan-500 text-slate-950'
                        : 'bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari judul, rumus, soal…"
                  className="w-full rounded-xl border border-slate-600 bg-slate-900/70 px-3 py-1.5 text-xs text-white outline-none focus:border-cyan-400 sm:w-48"
                />
                {onRefresh && (
                  <button
                    type="button"
                    onClick={() => void handleRefreshCloud()}
                    disabled={refreshing}
                    className="rounded-xl border border-cyan-400/35 bg-cyan-500/15 px-3 py-1.5 text-xs font-bold text-cyan-100 hover:bg-cyan-500/25 disabled:opacity-50"
                  >
                    {refreshing ? 'Memuat…' : '🔄 Segarkan'}
                  </button>
                )}
              </div>
            </div>

            <div className="thin-scroll max-h-[650px] space-y-2.5 overflow-y-auto pr-1">
              {filteredEntries.map((item) => {
                const rel = item.release_status ?? 'published';
                const isVault = rel === 'vault_treasure' || item.source === 'vault_treasure';
                const isAuto = item.source === 'autonomous_ai';
                const isCustom = item.source === 'admin_update';
                const isPublished = rel === 'published' && item.is_active;

                return (
                  <div
                    key={item.slug}
                    className={`rounded-xl border p-3.5 text-xs transition ${
                      isAuto
                        ? 'border-violet-400/35 bg-violet-500/10'
                        : isVault && rel !== 'published'
                          ? 'border-amber-400/30 bg-amber-500/5'
                          : isCustom
                            ? 'border-emerald-400/35 bg-emerald-500/10'
                            : 'border-white/10 bg-white/5'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                              isAuto
                                ? 'bg-violet-500/25 text-violet-200'
                                : isVault && rel !== 'published'
                                  ? 'bg-amber-400/25 text-amber-200'
                                  : isCustom
                                    ? 'bg-emerald-400/25 text-emerald-200'
                                    : 'bg-cyan-500/20 text-cyan-200'
                            }`}
                          >
                            {isAuto
                              ? '🤖 Tangkapan AI'
                              : isVault && rel !== 'published'
                                ? '💎 Brankas Pakar'
                                : isCustom
                                  ? '📌 Update Admin'
                                  : '📚 Dasar App'}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              isPublished
                                ? 'bg-emerald-500/20 text-emerald-200'
                                : 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            {isPublished ? '🌐 Publik' : '🔒 Privat (Belum Rilis)'}
                          </span>
                          {item.difficulty_tier && (
                            <span className="rounded bg-black/30 px-1.5 py-0.5 text-[10px] uppercase text-slate-300">
                              {item.difficulty_tier}
                            </span>
                          )}
                          {(item.request_count ?? 0) > 0 && (
                            <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold text-rose-200">
                              🔥 {item.request_count}× ditanya
                            </span>
                          )}
                          {item.module_requested && (
                            <span className="rounded bg-amber-500/25 px-2 py-0.5 text-[10px] font-bold text-amber-100">
                              📩 User Minta Modul
                            </span>
                          )}
                          {item.promoted_module_slug && (
                            <span className="rounded bg-cyan-500/25 px-2 py-0.5 text-[10px] font-bold text-cyan-100">
                              ✅ Modul 3D: {item.promoted_module_slug}
                            </span>
                          )}
                        </div>
                        <h4 className="text-sm font-bold text-white">{item.title}</h4>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => loadEntryIntoForm(item)}
                          className="rounded-lg border border-white/15 bg-white/10 px-2 py-1 text-[11px] font-semibold text-white hover:bg-white/20"
                        >
                          ✏️ Edit
                        </button>

                        {rel !== 'published' ? (
                          <button
                            type="button"
                            onClick={() => onReleaseEntry(item.slug, 'published', true)}
                            className="rounded-lg bg-emerald-500/25 px-2.5 py-1 text-[11px] font-semibold text-emerald-100 hover:bg-emerald-500/40"
                          >
                            🌐 Rilis ke AI
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => onToggleActive(item.slug, !item.is_active)}
                              className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${
                                item.is_active
                                  ? 'bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                                  : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                              }`}
                            >
                              {item.is_active ? 'Aktif' : 'Nonaktif'}
                            </button>
                            {(item.source === 'vault_treasure' || item.source === 'autonomous_ai') && (
                              <button
                                type="button"
                                onClick={() => onReleaseEntry(item.slug, 'vault_treasure', false)}
                                className="rounded-lg bg-slate-700/80 px-2 py-1 text-[11px] text-slate-200 hover:bg-slate-600"
                                title="Kembalikan ke Brankas Privat"
                              >
                                🔒 Brankas
                              </button>
                            )}
                          </>
                        )}

                        {!item.promoted_module_slug && (
                          <button
                            type="button"
                            disabled={promotingSlug === item.slug}
                            onClick={() => void triggerPromote(item)}
                            className="rounded-lg bg-cyan-500/25 px-2.5 py-1 text-[11px] font-bold text-cyan-100 hover:bg-cyan-500/40 disabled:opacity-50"
                          >
                            {promotingSlug === item.slug ? '…' : '🚀 Jadikan Modul 3D'}
                          </button>
                        )}

                        {(isCustom || isAuto) && (
                          <button
                            type="button"
                            onClick={() => onDelete(item.slug)}
                            className="rounded-lg bg-rose-500/20 px-2 py-1 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/30"
                            title="Hapus entri ini"
                          >
                            🗑️
                          </button>
                        )}
                      </div>
                    </div>

                    {item.formula_notation && (
                      <div className="mt-2 inline-block rounded-lg border border-cyan-400/20 bg-slate-950/60 px-2.5 py-1 font-mono text-[11px] text-cyan-200">
                        📐 {item.formula_notation}
                      </div>
                    )}

                    <p className="mt-2 leading-relaxed text-slate-200">{item.answer_summary}</p>

                    {item.auto_from_question && (
                      <p className="mt-1 text-[11px] text-violet-200">
                        <strong>Pertanyaan pemicu:</strong> &ldquo;{item.auto_from_question}&rdquo;
                      </p>
                    )}

                    {item.sample_question && (
                      <p className="mt-1 text-[11px] text-amber-200/90">
                        <strong>Contoh uji:</strong> {item.sample_question}
                      </p>
                    )}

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

              {filteredEntries.length === 0 && (
                <div className="rounded-xl border border-white/10 bg-slate-900/40 p-6 text-center text-xs text-slate-400">
                  Belum ada item di filter ini. Coba tanyakan topik baru di Uji AI atau ubah kata kunci pencarian.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
