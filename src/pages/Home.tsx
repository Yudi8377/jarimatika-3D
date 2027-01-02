import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { LEVELS, getLevel, getOperationValidation } from '../lib/levels';
import { useAppStore } from '../store/useAppStore';
import { multiplyToFingers, solve, type Operation } from '../lib/jarimatika';
import { Scene3D } from '../components/Scene3D';
import { CurriculumUpdaterModal } from '../components/CurriculumUpdaterModal';
import { UpgradeCheckoutModal } from '../components/UpgradeCheckoutModal';
import { DEFAULT_PRICING_PLANS, fetchPricingPlans, type PricingPlan } from '../lib/pricing';
import { moduleToOperationDef } from '../lib/agents/curriculumUpdaterAgent';
import { createPersonalizedIntroNarration } from '../lib/agents/companionAgent';
import { voiceDirector, type VoicePlaybackState } from '../lib/agents/voiceDirector';
import { fetchProfile, useSession, type Profile } from '../lib/auth';
import {
  APK_ACCOUNT_CATEGORIES,
  EDUCATION_ACCESS_MATRIX,
  getRoleMeta,
  isFeatureEnabled,
} from '../lib/rbac';

export function Home() {
  const { user } = useSession();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileReady, setProfileReady] = useState(false);
  const setLevel = useAppStore((s) => s.setLevel);
  const setOp = useAppStore((s) => s.setOp);
  const voiceMode = useAppStore((s) => s.voiceMode);
  const voicePace = useAppStore((s) => s.voicePace);
  const cloudConfig = useAppStore((s) => s.cloudConfig);
  const autoGuide = useAppStore((s) => s.autoGuide);
  const dynamicModules = useAppStore((s) => s.dynamicModules);
  const syncDynamicModules = useAppStore((s) => s.syncDynamicModules);
  const activeLevelId = useAppStore((s) => s.levelId);
  const cmsFeatures = useAppStore((s) => s.cmsFeatures);
  const [voiceState, setVoiceState] = useState<VoicePlaybackState>(() => voiceDirector.getState());
  const [updaterOpen, setUpdaterOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [pricingPlans, setPricingPlans] = useState<PricingPlan[]>(DEFAULT_PRICING_PLANS);
  const homeGreetedRef = useRef(false);

  useEffect(() => {
    void fetchPricingPlans().then(setPricingPlans);
  }, []);

  useEffect(() => {
    if (!user) {
      setProfile(null);
      setProfileReady(true);
      return;
    }
    let active = true;
    fetchProfile(user.id).then((p) => {
      if (!active) return;
      setProfile(p);
      setProfileReady(true);
    });
    return () => {
      active = false;
    };
  }, [user]);

  const userName = useMemo(() => {
    const metaName =
      typeof user?.user_metadata?.display_name === 'string'
        ? user.user_metadata.display_name
        : null;
    return profile?.display_name?.trim() || metaName?.trim() || user?.email?.split('@')[0] || null;
  }, [profile?.display_name, user]);

  const activeLevel = useMemo(() => getLevel(activeLevelId) ?? LEVELS[1], [activeLevelId]);
  const activeRoleMeta = getRoleMeta(profile?.role ?? 'student');
  const canUpdateCurriculum = isFeatureEnabled(
    cmsFeatures,
    'curriculum_updater',
    activeRoleMeta.id,
    activeLevelId,
  );

  useEffect(() => {
    syncDynamicModules();
    const unsub = voiceDirector.subscribe(setVoiceState);
    return () => {
      unsub();
      voiceDirector.stop();
    };
  }, [syncDynamicModules]);

  function buildHomeIntroNarration() {
    const sampleOp = activeLevel.operations[0]?.id ?? 'multiplication';
    const sampleSol = solve(sampleOp, 7, 8);
    return createPersonalizedIntroNarration(
      {
        levelId: activeLevel.id,
        levelName: activeLevel.name,
        opId: sampleOp,
        problem: { a: 7, b: 8 },
        solution: sampleSol,
        stepIndex: 0,
        step: sampleSol.steps[0],
        sessionScore: { correct: 0, total: 0 },
        streakWrong: 0,
        streakCorrect: 0,
        progressHistory: [],
        userName,
      },
      voicePace,
      'home',
    );
  }

  // Greet logged-in user by name once per browser session on first opening Home
  useEffect(() => {
    if (!profileReady || !user || !autoGuide || homeGreetedRef.current) return;
    homeGreetedRef.current = true;
    const key = `jrm_nara_greeted_${user.id}`;
    try {
      if (window.sessionStorage.getItem(key)) return;
      window.sessionStorage.setItem(key, '1');
    } catch {
      // ignore storage errors
    }
    const narration = buildHomeIntroNarration();
    void voiceDirector.playNarration(narration, {
      voiceMode,
      pace: voicePace,
      cloudConfig,
      preferStudioClip: !userName && voiceMode === 'studio-only',
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileReady, user]);

  function start(levelId: string, op: Operation) {
    setLevel(levelId);
    setOp(op);
  }

  function playWelcomeVoice() {
    if (voiceState.playing) {
      voiceDirector.stop();
      return;
    }
    const narration = buildHomeIntroNarration();
    void voiceDirector.playNarration(narration, {
      voiceMode,
      pace: voicePace,
      cloudConfig,
      preferStudioClip: false,
    });
  }

  const baseUrl = import.meta.env.BASE_URL || '/';

  return (
    <div className="min-h-screen bg-[#101010] text-[#b8b8b8]">
      {/* ONETEL ATMOSPHERIC LOGGED-IN HERO BANNER */}
      <section
        className="relative flex min-h-[380px] items-center py-16 md:min-h-[420px] md:pb-24"
        style={{
          backgroundImage: `linear-gradient(180deg, rgba(16, 16, 16, 0.58) 0%, rgba(16, 16, 16, 0.50) 50%, rgba(16, 16, 16, 0.90) 100%), url('${baseUrl}images/onetel-hero-bg.jpg')`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
        <div className="mx-auto w-full max-w-[1040px] px-4">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-l-[6px] border-l-[#d54ab6] bg-[#191919]/95 px-5 py-4">
            <div className="flex items-start gap-3">
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#009988] text-xl text-white">
                🌿
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-extrabold text-white">
                    Halo{userName ? ` ${userName}` : ''}! Kak Nara Menyapa Dulu 👋
                  </span>
                  <span className="border border-[#303030] bg-[#252525] px-2 py-0.5 text-[10px] font-bold uppercase text-[#ffa500]">
                    {activeRoleMeta.label} · {activeLevel.name}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#d4d4d4]">
                  {voiceState.playing && voiceState.activeClause
                    ? `“${voiceState.activeClause}”`
                    : `Aku Kak Nara, teman belajarmu di Jarimatika 3D. Kita sapaan dulu dengan tenang sebelum masuk ke pelajaran atau latihan hari ini ya!`}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={playWelcomeVoice}
                className="onetel-btn px-4 py-2"
              >
                {voiceState.playing ? '⏹️ Hentikan Sapaan' : '🎙️ Dengar Sapaan'}
              </button>
              <Link to="/learn" className="onetel-btn-magenta px-4 py-2">
                Mulai Belajar →
              </Link>
            </div>
          </div>

          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#ffa500]">
              Kurikulum Merdeka · Multi-Agen AI
            </p>
            <h1 className="mt-2 text-3xl font-extrabold leading-tight text-white sm:text-5xl">
              Jarimatika 3D — Belajar Pelan, Tenang, &amp; Seru!
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#e5e5e5]">
              Dipandu <b>Kak Nara</b> &amp; <b>Kak Raka</b> dengan Tangan 3D interaktif dari berhitung
              PAUD, perkalian 6–100, aljabar SMP, hingga trigonometri 5 jari &amp; kalkulus SMA.
            </p>
          </div>
        </div>
      </section>

      {/* ONETEL OVERLAPPING TRICOLOR ACTION CARDS (#c14000 / #009988 / #ffa500) */}
      <section className="relative z-20 mx-auto -mt-12 max-w-[1040px] px-4">
        <div className="grid gap-6 md:grid-cols-3">
          <Link
            to="/learn"
            className="onetel-divider-card block bg-[#c14000] px-6 py-8 text-center text-white"
          >
            <div className="onetel-icon-ring text-3xl">🖐️</div>
            <h2 className="text-xl font-bold text-white">Mulai Belajar 3D</h2>
            <p className="mt-2 text-xs text-white/95">
              Lihat pose jari kiri &amp; kanan langkah demi langkah dengan suara lembut Kak Raka.
            </p>
          </Link>

          <Link
            to="/practice"
            className="onetel-divider-card block bg-[#009988] px-6 py-8 text-center text-white"
          >
            <div className="onetel-icon-ring text-3xl">🎯</div>
            <h2 className="text-xl font-bold text-white">Mode Latihan Soal</h2>
            <p className="mt-2 text-xs text-white/95">
              Uji kecepatan &amp; ketepatan berhitung dengan bimbingan koreksi otomatis AI.
            </p>
          </Link>

          {(profile?.role === 'teacher' || profile?.role === 'school_admin') ? (
            <a
              href={`${baseUrl}school/`}
              className="onetel-divider-card block bg-[#ffa500] px-6 py-8 text-center text-white"
            >
              <div className="onetel-icon-ring text-3xl">🏫</div>
              <h2 className="text-xl font-bold text-white drop-shadow-sm">Portal SIM Sekolah</h2>
              <p className="mt-2 text-xs font-medium text-white drop-shadow-sm">
                Kelola Kop Surat, Kurikulum Terstruktur, Master Data, &amp; Rapor A4 sekolah Anda.
              </p>
            </a>
          ) : (
            <button
              type="button"
              onClick={() => setCheckoutOpen(true)}
              className="onetel-divider-card block w-full bg-[#ffa500] px-6 py-8 text-center text-white"
            >
              <div className="onetel-icon-ring text-3xl">💎</div>
              <h2 className="text-xl font-bold text-white drop-shadow-sm">Paket &amp; Upgrade</h2>
              <p className="mt-2 text-xs font-medium text-white drop-shadow-sm">
                Buka Cloud AI, Brankas Pakar 28 metode, atau aktifkan lisensi sekolah berlangganan.
              </p>
            </button>
          )}
        </div>
      </section>

      <div className="mx-auto max-w-[1040px] px-4 py-12">
        {/* ONETEL 50/50 #191919 STUDIO PREVIEW */}
        <section className="grid overflow-hidden border-2 border-[#303030] bg-[#191919] md:grid-cols-2">
          <div className="h-72 bg-[#0b0b0b] md:h-80">
            <Scene3D
              left={multiplyToFingers(7)}
              right={multiplyToFingers(8)}
              leftLabel="7"
              rightLabel="8"
              leftTitle="7 × 8 = 56"
              rightTitle="Geser untuk putar"
              leftHighlight
              rightHighlight
            />
          </div>
          <div className="flex flex-col justify-between p-7">
            <div>
              <h2 className="text-2xl font-extrabold text-white">Pratinjau Studio 3D</h2>
              <p className="mt-3 text-xs leading-relaxed text-[#a8a8a8] sm:text-sm">
                Putar model tangan kiri &amp; kanan untuk mengamati cara Jarimatika membentuk angka
                hingga puluhan dan perkalian 6–100.
              </p>
            </div>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Link to="/learn" className="onetel-btn-magenta px-5 py-2.5">
                Buka Ruang Belajar
              </Link>
              <button onClick={playWelcomeVoice} className="onetel-btn px-4 py-2.5">
                {voiceState.playing ? '⏹️ Hentikan Suara' : '🎙️ Sapaan Kak Nara'}
              </button>
              <button onClick={() => setCheckoutOpen(true)} className="onetel-btn px-4 py-2.5">
                💎 Paket &amp; Upgrade
              </button>
            </div>
          </div>
        </section>

      {/* Multi-Agent AI Architecture */}
      <section className="mt-10 grid gap-4 md:grid-cols-5">
        <AgentCard
          badge="Agen 1"
          emoji="🌿"
          title="Kak Nara · AI Companion"
          body="Suara studio lembut & kalem, memberi semangat serta tanya jawab interaktif kapan saja."
        />
        <AgentCard
          badge="Agen 2"
          emoji="🖐️"
          title="Kak Raka · Tutor 3D"
          body="Membimbing gerakan tiap jari 3D secara perlahan, dari bilangan dasar hingga kalkulus."
        />
        <AgentCard
          badge="Agen 3"
          emoji="🧭"
          title="Agen Kurikulum"
          body="Menganalisis jenjang dan riwayat latihan Supabase untuk menyesuaikan tempo belajar."
        />
        <AgentCard
          badge="Agen 4"
          emoji="🎙️"
          title="Agen Prosodi & Jeda"
          body="Mengatur jeda napas alami dan pelafalan simbol matematika tanpa suara robot kaku."
        />
        <div
          onClick={() => setUpdaterOpen(true)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && setUpdaterOpen(true)}
          className="card-hover glass cursor-pointer rounded-2xl border-cyan-400/35 bg-cyan-500/10 p-4"
        >
          <div className="flex items-center justify-between">
            <span className="text-2xl">🔄</span>
            <span className="rounded-full bg-cyan-400/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-cyan-200">
              Agen 5
            </span>
          </div>
          <h3 className="mt-2 text-sm font-bold text-white">Update Kurikulum AI</h3>
          <p className="mt-1 text-xs leading-relaxed text-cyan-100/80">
            Tambahkan operasi terbaru seperti sudut radian, limit kalkulus, faktorial, &amp; barisan.
          </p>
        </div>
      </section>

      {/* Levels */}
      <section className="mt-14">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold text-white">Pilih Jenjang Belajarmu</h2>
            <p className="mt-1 text-slate-400">
              Disesuaikan dengan Kurikulum Merdeka (Fase Fondasi hingga Fase F) dan Umum.
            </p>
          </div>
          {canUpdateCurriculum && (
            <button
              onClick={() => setUpdaterOpen(true)}
              className="rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-4 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25"
            >
              🔄 Tambah Materi Kurikulum Terbaru
            </button>
          )}
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {LEVELS.map((lvl) => {
            const extraOps = dynamicModules
              .filter((m) => m.levelIds.includes(lvl.id))
              .map(moduleToOperationDef);
            const allOps = [...lvl.operations, ...extraOps];
            return (
              <div key={lvl.id} className="card-hover glass rounded-2xl border-white/10 p-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">{lvl.emoji}</span>
                    <div>
                      <h3 className="font-bold text-white">{lvl.name}</h3>
                      <p className="text-xs text-slate-400">
                        {lvl.grade} · {lvl.fase}
                      </p>
                    </div>
                  </div>
                </div>
                <p className="mt-3 text-sm text-slate-300">{lvl.description}</p>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {allOps.map((op) => {
                    const meta = getOperationValidation(op.id, op.templateKind);
                    const dot =
                      meta.tag === 'jarimatika_kanonik'
                        ? 'bg-emerald-400'
                        : meta.tag === 'metode_jari_teruji'
                          ? 'bg-cyan-400'
                          : 'bg-amber-400';
                    return (
                      <Link
                        key={op.id}
                        to="/learn"
                        onClick={() => start(lvl.id, op.id)}
                        title={`${meta.badge} — ${meta.reference}`}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                          op.addedByAgent
                            ? 'border border-cyan-400/30 bg-cyan-500/15 text-cyan-100 hover:bg-cyan-500/30'
                            : 'bg-white/5 text-slate-200 hover:bg-brand-500/30'
                        }`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
                        {op.symbol} {op.label}
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Role-Based Access Control: Sekolah vs User Personal & Jenjang Matrix */}
      <section className="mt-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="inline-block rounded-full bg-cyan-500/15 px-3 py-1 text-xs font-semibold text-cyan-200">
              Hak &amp; Peran Pengguna Aplikasi Belajar
            </span>
            <h2 className="mt-2 text-2xl font-bold text-white">
              Akun Sekolah vs User Personal &amp; Hak Akses Jenjang
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-slate-400">
              Status akun Anda saat ini:{' '}
              <b className="text-white">
                {profile?.account_type === 'school' ? '🏫 Akun Sekolah' : '👤 User Personal'}
              </b>{' '}
              ({activeRoleMeta.label})
              {profile?.organization ? ` · ${profile.organization}` : ''}.
            </p>
          </div>
          <Link
            to="/profile"
            className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
          >
            ⚙️ Atur Profil &amp; Sandi →
          </Link>
        </div>

        {/* Sekolah vs User Personal Role Overview */}
        <div className="mt-6 grid gap-5 lg:grid-cols-2">
          {APK_ACCOUNT_CATEGORIES.map((cat) => {
            const isCurrentCat =
              (profile?.account_type === 'school' ? 'school' : 'personal') === cat.type;
            return (
              <div
                key={cat.type}
                className={`glass rounded-2xl p-5 ${
                  isCurrentCat ? 'border-cyan-400/50 bg-cyan-500/5 ring-1 ring-cyan-400/30' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-lg font-bold text-white">
                    {cat.emoji} {cat.title}
                  </h3>
                  {isCurrentCat && (
                    <span className="rounded-full bg-cyan-400 px-2.5 py-0.5 text-[10px] font-bold text-slate-950">
                      Akun Aktif Anda
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-300">{cat.subtitle}</p>
                <div className="mt-4 space-y-2.5">
                  {cat.roles.map((r) => (
                    <div
                      key={r.id}
                      className={`rounded-xl border p-3 ${
                        profile?.role === r.id && isCurrentCat
                          ? 'border-brand-400/60 bg-brand-500/15'
                          : 'border-white/10 bg-slate-900/50'
                      }`}
                    >
                      <div className="flex items-center justify-between text-sm font-bold text-white">
                        <span>{r.label}</span>
                        {profile?.role === r.id && isCurrentCat && (
                          <span className="text-[11px] font-semibold text-brand-300">
                            ✓ Peran Anda
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-400">{r.description}</p>
                      <ul className="mt-2 space-y-1 text-[11px] text-slate-200">
                        {r.rights.map((rt) => (
                          <li key={rt} className="flex items-center gap-1.5">
                            <span className="text-emerald-400">✓</span>
                            <span>{rt}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* Matriks Hak Akses per Jenjang Pendidikan */}
        <div className="glass mt-6 overflow-x-auto rounded-2xl">
          <div className="border-b border-white/10 px-5 py-3.5">
            <h3 className="text-sm font-bold text-white">
              Matriks Hak Akses Materi, Suara AI &amp; Keamanan Berdasarkan Jenjang Pendidikan
            </h3>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-slate-400">
              <tr>
                <th className="px-4 py-3">Jenjang &amp; Fase</th>
                <th className="px-4 py-3">Peran Utama</th>
                <th className="px-4 py-3">Operasi Terbuka</th>
                <th className="px-4 py-3">Gaya Suara AI</th>
                <th className="px-4 py-3">Cakupan Akses &amp; Cloud AI</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {EDUCATION_ACCESS_MATRIX.map((row) => (
                <tr
                  key={row.levelId}
                  className={activeLevelId === row.levelId ? 'bg-brand-500/10' : 'hover:bg-white/5'}
                >
                  <td className="px-4 py-3">
                    <div className="font-bold text-white">{row.levelName}</div>
                    <div className="text-[11px] text-slate-400">
                      {row.fase} · {row.ageRange}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-medium text-cyan-200">{row.primaryRole}</td>
                  <td className="px-4 py-3 text-slate-200">{row.unlockedOps}</td>
                  <td className="px-4 py-3 text-slate-300">{row.voiceStyle}</td>
                  <td className="px-4 py-3">
                    <div className="text-slate-200">{row.accessScope}</div>
                    <div className="text-[11px] text-emerald-300">{row.canUseCloudAI}</div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      to="/learn"
                      onClick={() => setLevel(row.levelId)}
                      className="inline-block rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-brand-500"
                    >
                      Masuk Jenjang
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Tiered Pricing Showcase per Education Level */}
      <section className="mt-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="inline-block rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-200">
              Paket Berlangganan Resmi · PPN 11% Transparan
            </span>
            <h2 className="mt-2 text-2xl font-bold text-white">
              Harga Sesuai Jenjang Pendidikan (Personal &amp; Sekolah)
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-slate-400">
              Dukung pembayaran fleksibel via Bank BCA, SeaBank, GoPay/QRIS Merchant, serta termin
              DP 50% (dana BOS) khusus sekolah.
            </p>
          </div>
          <button
            onClick={() => setCheckoutOpen(true)}
            className="rounded-xl bg-gradient-to-r from-amber-500 to-emerald-500 px-5 py-2.5 text-sm font-black text-slate-950 shadow-soft transition hover:brightness-110"
          >
            💳 Pilih Paket &amp; Bayar →
          </button>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {pricingPlans
            .filter((p) => p.monthly_idr > 0)
            .slice(0, 8)
            .map((plan) => (
              <div
                key={plan.code}
                className="glass flex flex-col justify-between rounded-2xl border-white/10 p-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase text-cyan-300">
                      {plan.account_type === 'school' ? '🏫 Sekolah' : '👤 Personal'} ·{' '}
                      {plan.education_level}
                    </span>
                  </div>
                  <h3 className="mt-2 text-base font-bold text-white">{plan.name}</h3>
                  <p className="mt-1 text-lg font-black text-emerald-400">
                    {plan.code === 'school_flat'
                      ? `Rp ${plan.per_seat_annual_idr.toLocaleString('id-ID')}/thn`
                      : plan.account_type === 'school'
                        ? `Rp ${plan.per_seat_annual_idr.toLocaleString('id-ID')}/kursi/thn`
                        : `Rp ${plan.monthly_idr.toLocaleString('id-ID')}/bln`}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {plan.code === 'school_flat'
                      ? '150 Siswa + 10 Guru • Bisa DP 50%'
                      : plan.account_type === 'school'
                        ? `Min. ${plan.min_seats} kursi • Bisa DP 50%`
                        : `Tahunan: Rp ${plan.annual_idr.toLocaleString('id-ID')}`}
                  </p>
                  <ul className="mt-3 space-y-1 text-xs text-slate-300">
                    {plan.features.slice(0, 2).map((f) => (
                      <li key={f}>✓ {f}</li>
                    ))}
                  </ul>
                </div>
                <button
                  onClick={() => setCheckoutOpen(true)}
                  className="mt-4 w-full rounded-xl border border-white/15 bg-white/5 py-2 text-xs font-bold text-white transition hover:bg-brand-500/30"
                >
                  Pilih Paket Ini
                </button>
              </div>
            ))}
        </div>
      </section>

      <CurriculumUpdaterModal
        open={updaterOpen}
        onClose={() => setUpdaterOpen(false)}
        activeLevelId="sma"
      />
      <UpgradeCheckoutModal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        profile={profile}
        userEmail={user?.email}
      />
      </div>
    </div>
  );
}

function AgentCard({
  badge,
  emoji,
  title,
  body,
}: {
  badge: string;
  emoji: string;
  title: string;
  body: string;
}) {
  return (
    <div className="glass rounded-2xl border-white/10 p-4">
      <div className="flex items-center justify-between">
        <span className="text-2xl">{emoji}</span>
        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-300">
          {badge}
        </span>
      </div>
      <h3 className="mt-2 text-sm font-bold text-white">{title}</h3>
      <p className="mt-1 text-xs leading-relaxed text-slate-300">{body}</p>
    </div>
  );
}
