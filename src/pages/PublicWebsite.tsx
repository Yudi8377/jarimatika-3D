import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Scene3D } from '../components/Scene3D';
import {
  binaryToHands,
  getHandLabels,
  solve,
  type FingerArray,
  type Operation,
} from '../lib/jarimatika';
import { LEVELS, getOperationValidation } from '../lib/levels';
import { DEFAULT_PRICING_PLANS, fetchPricingPlans, type PricingPlan } from '../lib/pricing';
import { voiceDirector, type VoicePlaybackState } from '../lib/agents/voiceDirector';
import { TREASURE_VAULT_KNOWLEDGE } from '../lib/agents/treasureVaultCatalog';

interface Props {
  onOpenLegalModal?: (tab: 'privacy' | 'terms' | 'license') => void;
}

interface HeroDemoPreset {
  id: string;
  badge: string;
  title: string;
  opId: Operation;
  a: number;
  b: number;
  variant?: string;
  templateKind?: 'binary_finger';
  caption: string;
  customLeft?: FingerArray;
  customRight?: FingerArray;
}

const HERO_DEMOS: HeroDemoPreset[] = [
  {
    id: 'mul7x8',
    badge: '✋ Jarimatika Kanonik · SD',
    title: 'Perkalian 7 × 8 = 56',
    opId: 'multiplication',
    a: 7,
    b: 8,
    caption: 'Lipat puluhan (2+3=5 → 50) + kali berdiri (3×2=6) = 56!',
  },
  {
    id: 'count45',
    badge: '✋ Jarimatika Kanonik · PAUD/SD',
    title: 'Bentuk Angka 45',
    opId: 'counting',
    a: 45,
    b: 0,
    caption: 'Tangan kiri 40 (4 jari) + tangan kanan 5 (ibu jari) = 45.',
  },
  {
    id: 'trig30',
    badge: '🌏 Trik 5 Jari · SMA',
    title: 'Trigonometri sin 30° = ½',
    opId: 'trig_finger',
    a: 30,
    b: 0,
    variant: 'sin',
    caption: 'Tekuk jari manis (30°): 1 jari di bawah → ½√1 = ½.',
  },
  {
    id: 'bin42',
    badge: '🌏 Jari Biner · Informatika',
    title: 'Biner Angka 42',
    opId: 'binary_finger',
    a: 42,
    b: 0,
    templateKind: 'binary_finger',
    caption: 'Bobot bit aktif 32 + 8 + 2 = 42 dengan 10 bit dua tangan.',
    customLeft: binaryToHands(42).left,
    customRight: binaryToHands(42).right,
  },
  {
    id: 'deriv',
    badge: '📐 Visualisasi Kurikulum · SMA',
    title: 'Turunan f(x) = 3x² → 6x',
    opId: 'calculus_derivative',
    a: 3,
    b: 2,
    caption: 'Tangan kiri turunkan pangkat (2→1), tangan kanan kalikan koefisien (3×2=6).',
  },
];

const FAQ_ITEMS = [
  {
    q: 'Apakah semua materi di Jarimatika 3D memakai rumus asli Jarimatika?',
    a: 'Kami menjaga kejujuran metode secara ketat. Berhitung 1–100, penjumlahan, pengurangan, perkalian 6–10/11–15/16–20, perkalian kelas 21–100, serta pembagian memakai metode Jarimatika Indonesia teruji. Trik 5 Jari Trigonometri & Jari Biner adalah metode jari internasional terverifikasi, sementara Aljabar, Sudut, dan Kalkulus diberi label jelas sebagai Visualisasi Jari Kurikulum Merdeka untuk membantu pemahaman siswa.',
  },
  {
    q: 'Bagaimana peran Kak Nara dan Kak Raka saat anak belajar?',
    a: 'Saat anak masuk aplikasi, Kak Nara menyapa anak dengan namanya secara hangat terlebih dahulu (tidak langsung membombardir materi). Setelah anak siap, Kak Raka memandu pose jari 3D langkah demi langkah selaras antara gerakan tangan dan suara.',
  },
  {
    q: 'Apa perbedaan Portal SIM Sekolah (/school/) dan Website Umum (/)?',
    a: 'Website Umum (/) ditujukan untuk masyarakat umum dan pengguna personal/siswa belajar mandiri. Sementara itu, Portal SIM Sekolah (/school/) adalah aplikasi Sistem Informasi Manajemen Pembelajaran terpisah khusus untuk sekolah berlangganan aktif — mencakup Pengaturan Kop Surat & Identitas Sekolah, Kurikulum Terstruktur per Jenjang, Master Data Guru/Siswa/Wali Murid, analitik ketuntasan KKM, serta Cetak Laporan Resmi A4.',
  },
  {
    q: 'Apakah sekolah bisa mencoba dulu sebelum berlangganan?',
    a: 'Ya! Tersedia kode lisensi Trial Sekolah gratis untuk 30 kursi (PAUD–SD maupun SMP–SMA–Umum). Sekolah mitra yang telah menerima kode lisensi dapat langsung masuk dan mengaktifkannya di Portal SIM Sekolah (/school/).',
  },
];

function formatIDR(val: number): string {
  if (val === 0) return 'Gratis';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(val);
}

export function PublicWebsite({ onOpenLegalModal }: Props) {
  const [activeDemoIdx, setActiveDemoIdx] = useState(0);
  const [stepIdx, setStepIdx] = useState<number | null>(null);
  const [pricingTab, setPricingTab] = useState<'school' | 'personal'>('school');
  const [plans, setPlans] = useState<PricingPlan[]>(DEFAULT_PRICING_PLANS);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [voiceState, setVoiceState] = useState<VoicePlaybackState>(() => voiceDirector.getState());

  useEffect(() => {
    void fetchPricingPlans().then(setPlans);
    const unsub = voiceDirector.subscribe(setVoiceState);
    return () => {
      unsub();
      voiceDirector.stop();
    };
  }, []);

  const demo = HERO_DEMOS[activeDemoIdx];
  const demoSolution = useMemo(
    () => solve(demo.opId, demo.a, demo.b, demo.variant, demo.templateKind),
    [demo],
  );
  const activeStepIdx =
    stepIdx === null ? demoSolution.steps.length - 1 : Math.min(stepIdx, demoSolution.steps.length - 1);
  const activeStep = demoSolution.steps[activeStepIdx];
  const labels = getHandLabels(demo.opId, demo.a, demo.b, activeStep, activeStepIdx);

  const visiblePlans = useMemo(
    () => plans.filter((p) => p.account_type === pricingTab && p.is_active),
    [plans, pricingTab],
  );

  function playNaraDemo() {
    if (voiceState.playing) {
      voiceDirector.stop();
      return;
    }
    void voiceDirector.speakPlain(
      'Halo sahabat belajar! Aku Kak Nara dari Jarimatika 3D. Di sini kamu bisa berlatih matematika pelan dan tenang bersama gerakan tangan 3D nyata, mulai dari PAUD hingga SMA.',
      'nara',
      { pace: 'calm', voiceMode: 'auto' },
    );
  }

  return (
    <div className="min-h-screen">
      {/* Top Public Navbar */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0b1220]/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <a href="#top" className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-500 text-lg font-black text-white shadow-soft">
              ✋
            </span>
            <div className="leading-tight">
              <span className="text-base font-extrabold tracking-tight text-white sm:text-lg">
                Jarimatika<span className="text-brand-300">3D</span>
              </span>
              <span className="ml-2 hidden rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300 sm:inline">
                Kurikulum Merdeka
              </span>
            </div>
          </a>

          <nav className="hidden items-center gap-5 text-xs font-semibold text-slate-300 md:flex">
            <a href="#keunggulan" className="hover:text-white">
              Keunggulan
            </a>
            <a href="#kurikulum" className="hover:text-white">
              Kurikulum PAUD–Umum
            </a>
            <a href="#brankas" className="hover:text-white">
              28 Brankas Pakar
            </a>
            <a href="#harga" className="hover:text-white">
              Harga
            </a>
            <a href="#faq" className="hover:text-white">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2 text-xs">
            <a
              href={`${import.meta.env.BASE_URL || '/'}school/`}
              className="hidden rounded-xl border border-cyan-400/35 bg-cyan-500/10 px-3 py-1.5 font-bold text-cyan-200 transition hover:bg-cyan-500/20 sm:inline-block"
            >
              🏫 SIM Sekolah (Langganan)
            </a>
            <Link
              to="/auth"
              className="rounded-xl border border-white/15 px-3.5 py-1.5 font-semibold text-white transition hover:bg-white/10"
            >
              Masuk
            </Link>
            <Link
              to="/auth?mode=signup"
              className="rounded-xl bg-brand-500 px-3.5 py-1.5 font-bold text-white shadow-soft transition hover:bg-brand-400"
            >
              Daftar Gratis
            </Link>
          </div>
        </div>
      </header>

      {/* HERO SECTION WITH LIVE INTERACTIVE 3D HANDS */}
      <section id="top" className="mx-auto max-w-6xl px-4 pb-12 pt-10 md:pt-14">
        <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_1fr]">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-200">
              ✨ Platform Edukasi Hitung Jari 3D · PAUD, SD, SMP, SMA &amp; Umum
            </span>
            <h1 className="mt-4 text-4xl font-black leading-[1.12] tracking-tight text-white sm:text-5xl">
              Matematika Jadi Nyata Lewat{' '}
              <span className="text-brand-300">Tangan 3D</span> &amp;{' '}
              <span className="text-emerald-300">Kak Nara AI</span>
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
              Anak-anak tidak sekadar menghafal angka — mereka <b>melihat gerakan tiap jari 3D</b>{' '}
              yang sinkron dengan penjelasan ramah <b>Kak Nara</b> dan <b>Kak Raka</b>, mulai dari
              berhitung 1–100, perkalian Jarimatika 6–100, hingga trigonometri 5 jari &amp; kalkulus.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/auth?mode=signup"
                className="rounded-xl bg-brand-500 px-6 py-3 text-sm font-bold text-white shadow-soft transition hover:bg-brand-400"
              >
                🚀 Mulai Belajar Gratis
              </Link>
              <Link
                to="/auth"
                className="rounded-xl border border-white/20 bg-white/5 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/10"
              >
                🔐 Masuk ke Aplikasi
              </Link>
              <button
                type="button"
                onClick={playNaraDemo}
                className="rounded-xl border border-emerald-400/45 bg-emerald-500/15 px-4 py-3 text-sm font-bold text-emerald-200 transition hover:bg-emerald-500/25"
              >
                {voiceState.playing ? '⏹️ Hentikan Suara' : '🎙️ Dengar Sapaan Kak Nara'}
              </button>
            </div>

            {voiceState.playing && voiceState.activeClause && (
              <div className="mt-3 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-100">
                🌿 <b>Kak Nara:</b> “{voiceState.activeClause}”
              </div>
            )}

            <div className="mt-7 grid grid-cols-3 gap-3 text-xs">
              <div className="glass rounded-xl p-3">
                <p className="text-lg font-extrabold text-white">5 Jenjang</p>
                <p className="text-slate-400">PAUD s.d. SMA &amp; Umum</p>
              </div>
              <div className="glass rounded-xl p-3">
                <p className="text-lg font-extrabold text-cyan-300">28 Teknik</p>
                <p className="text-slate-400">Brankas Pakar Teruji</p>
              </div>
              <div className="glass rounded-xl p-3">
                <p className="text-lg font-extrabold text-emerald-300">Portal Sekolah</p>
                <p className="text-slate-400">Master Data &amp; Cetak PDF</p>
              </div>
            </div>
          </div>

          {/* Interactive 3D Showcase Card */}
          <div className="glass rounded-3xl border-white/15 p-4 shadow-soft">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-bold text-cyan-200">
                {demo.badge}
              </span>
              <span className="text-xs font-bold text-amber-200">{demo.title}</span>
            </div>

            <div className="h-72 overflow-hidden rounded-2xl border border-white/10 bg-black/30">
              <Scene3D
                left={demo.customLeft ?? activeStep.left}
                right={demo.customRight ?? activeStep.right}
                leftLabel={labels.leftLabel}
                rightLabel={labels.rightLabel}
                leftTitle={demo.title}
                rightTitle="Putar 3D dengan mouse / sentuh"
                leftHighlight={activeStep.highlight === 'left' || activeStep.highlight === 'both'}
                rightHighlight={activeStep.highlight === 'right' || activeStep.highlight === 'both'}
              />
            </div>

            <p className="mt-2.5 rounded-xl bg-slate-900/80 px-3 py-2 text-xs text-slate-200">
              💡 {activeStepIdx === demoSolution.steps.length - 1 ? demo.caption : activeStep.text}
            </p>

            {/* Demo Preset Switcher + Step scrubber */}
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {HERO_DEMOS.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveDemoIdx(idx);
                    setStepIdx(null);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                    idx === activeDemoIdx
                      ? 'bg-brand-500 text-white'
                      : 'bg-white/5 text-slate-300 hover:bg-white/15'
                  }`}
                >
                  {item.title}
                </button>
              ))}
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
              <span>
                Langkah {activeStepIdx + 1}/{demoSolution.steps.length}
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setStepIdx(Math.max(0, activeStepIdx - 1))}
                  disabled={activeStepIdx === 0}
                  className="rounded bg-white/10 px-2 py-0.5 text-white disabled:opacity-40"
                >
                  ← Langkah
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setStepIdx(Math.min(demoSolution.steps.length - 1, activeStepIdx + 1))
                  }
                  disabled={activeStepIdx >= demoSolution.steps.length - 1}
                  className="rounded bg-white/10 px-2 py-0.5 text-white disabled:opacity-40"
                >
                  Langkah →
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* KEUNGGULAN UTAMA */}
      <section id="keunggulan" className="mx-auto max-w-6xl px-4 py-12">
        <div className="text-center">
          <span className="rounded-full bg-cyan-500/15 px-3 py-1 text-xs font-bold text-cyan-200">
            Mengapa Jarimatika 3D Berbeda
          </span>
          <h2 className="mt-3 text-3xl font-extrabold text-white">
            Dirancang untuk Siswa, Orang Tua, &amp; Sekolah Indonesia
          </h2>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <FeatureCard
            emoji="🌿"
            title="Sapaan Lembut Kak Nara"
            body="Membuka aplikasi disambut sapaan nama pribadi yang kalem — tidak langsung dibombardir soal."
          />
          <FeatureCard
            emoji="🖐️"
            title="Tangan 3D Anatomi Akurat"
            body="Model tangan kanan & kiri proporsional dengan tombol Jeda / Stop instan kapan pun dibutuhkan."
          />
          <FeatureCard
            emoji="🔍"
            title="Klasifikasi Metode Jujur"
            body="Membedakan secara transparan antara Jarimatika Kanonik, metode jari teruji, dan alat peraga Kurikulum Merdeka."
          />
          <FeatureCard
            emoji="🏫"
            title="Portal Sekolah Siap Cetak"
            body="Kelola Master Data Guru, Siswa, Wali Murid, Modul Langganan, & Cetak Laporan Resmi A4 (PDF/CSV)."
          />
        </div>
      </section>

      {/* KURIKULUM PAUD - UMUM + HONEST VALIDATION LABELS */}
      <section id="kurikulum" className="mx-auto max-w-6xl px-4 py-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-200">
              Kurikulum Merdeka · Fase Fondasi s.d. Fase F
            </span>
            <h2 className="mt-2 text-3xl font-extrabold text-white">
              Cakupan Materi Tervalidasi dari PAUD hingga Umum
            </h2>
          </div>
          <div className="flex flex-wrap gap-2 text-[11px]">
            <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 text-emerald-200">
              ✋ Jarimatika Kanonik
            </span>
            <span className="rounded-full border border-cyan-400/40 bg-cyan-500/15 px-2.5 py-1 text-cyan-200">
              🌏 Metode Jari Teruji
            </span>
            <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-amber-200">
              📐 Visualisasi Kurikulum
            </span>
          </div>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {LEVELS.map((lvl) => (
            <div key={lvl.id} className="glass rounded-2xl p-5">
              <div className="flex items-center gap-3">
                <span className="text-3xl">{lvl.emoji}</span>
                <div>
                  <h3 className="text-base font-extrabold text-white">{lvl.name}</h3>
                  <p className="text-xs text-slate-400">
                    {lvl.grade} · {lvl.fase}
                  </p>
                </div>
              </div>
              <p className="mt-2.5 text-xs leading-relaxed text-slate-300">{lvl.description}</p>
              <div className="mt-3 space-y-1.5">
                {lvl.operations.map((op) => {
                  const val = getOperationValidation(op.id, op.templateKind);
                  return (
                    <div
                      key={op.id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-white/5 px-2.5 py-1.5 text-xs"
                    >
                      <span className="font-semibold text-slate-100">
                        {op.symbol} {op.label}
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          val.tag === 'jarimatika_kanonik'
                            ? 'bg-emerald-500/20 text-emerald-200'
                            : val.tag === 'metode_jari_teruji'
                              ? 'bg-cyan-500/20 text-cyan-200'
                              : 'bg-amber-500/20 text-amber-200'
                        }`}
                      >
                        {val.tag === 'jarimatika_kanonik'
                          ? 'Jarimatika'
                          : val.tag === 'metode_jari_teruji'
                            ? 'Jari Teruji'
                            : 'Peraga 3D'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* BRANKAS PAKAR HIGHLIGHT */}
      <section id="brankas" className="mx-auto max-w-6xl px-4 py-10">
        <div className="glass rounded-3xl border-amber-400/25 bg-gradient-to-br from-amber-500/10 via-slate-900/70 to-cyan-500/10 p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="rounded-full bg-amber-500/20 px-3 py-1 text-xs font-bold text-amber-200">
                💎 28 Brankas Pengetahuan Pakar &amp; Parser KABATAKU
              </span>
              <h2 className="mt-2 text-2xl font-extrabold text-white">
                Dari Perkalian 21–100, Chisanbop, Trachtenberg, hingga Akar Kubik
              </h2>
              <p className="mt-1 max-w-2xl text-xs text-slate-300 sm:text-sm">
                Seluruh rumus diaudit secara matematis. Siswa bisa mengetik soal campuran apa pun
                (misalnya <code>-74 + 23 × 4/5</code> atau <code>456 × 258</code>) dan AI Tutor
                menjelaskan langkah demi langkah.
              </p>
            </div>
            <Link
              to="/auth?mode=signup"
              className="rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
            >
              Coba Tanya AI Sekarang →
            </Link>
          </div>
          <div className="mt-5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {TREASURE_VAULT_KNOWLEDGE.slice(0, 8).map((v) => (
              <div key={v.slug} className="rounded-xl border border-white/10 bg-slate-950/60 p-3 text-xs">
                <p className="font-bold text-amber-200">{v.title}</p>
                <p className="mt-1 font-mono text-[11px] text-cyan-300">
                  {v.formula_notation || v.sample_question}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* HARGA SEKOLAH & PERSONAL */}
      <section id="harga" className="mx-auto max-w-6xl px-4 py-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="rounded-full bg-brand-500/15 px-3 py-1 text-xs font-bold text-brand-200">
              Paket Berlangganan Transparan
            </span>
            <h2 className="mt-2 text-3xl font-extrabold text-white">
              Pilih Paket Sekolah / Yayasan atau Akun Personal
            </h2>
          </div>
          <div className="flex rounded-xl border border-white/15 bg-white/5 p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setPricingTab('school')}
              className={`rounded-lg px-4 py-2 transition ${
                pricingTab === 'school'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              🏫 Paket Sekolah
            </button>
            <button
              type="button"
              onClick={() => setPricingTab('personal')}
              className={`rounded-lg px-4 py-2 transition ${
                pricingTab === 'personal'
                  ? 'bg-brand-500 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              👤 Paket Personal
            </button>
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visiblePlans.map((p) => {
            const isFlatSchool = p.code === 'school_flat';
            const isPerSeatSchool = p.account_type === 'school' && p.min_seats > 1 && p.per_seat_annual_idr > 0;
            const priceLabel = isFlatSchool
              ? `${formatIDR(p.annual_idr)} / sekolah / tahun`
              : isPerSeatSchool
                ? `${formatIDR(p.per_seat_annual_idr)} / kursi / tahun`
                : p.annual_idr > 0
                  ? `${formatIDR(p.annual_idr)} / tahun`
                  : p.monthly_idr > 0
                    ? `${formatIDR(p.monthly_idr)} / bulan`
                    : 'Gratis';
            return (
              <div
                key={p.id}
                className="glass flex flex-col justify-between rounded-2xl border-white/15 p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-lg font-extrabold text-white">{p.name}</h3>
                    <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-bold uppercase text-cyan-200">
                      {p.education_level === 'all' ? 'PAUD–Umum' : p.education_level}
                    </span>
                  </div>
                  <p className="mt-2 text-2xl font-black text-emerald-300">{priceLabel}</p>
                  {p.min_seats > 1 && (
                    <p className="text-[11px] text-slate-400">
                      Kapasitas {p.min_seats}–{p.max_seats} akun siswa &amp; guru
                    </p>
                  )}
                  <ul className="mt-4 space-y-1.5 text-xs text-slate-300">
                    {p.features.map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <span className="text-emerald-400">✓</span>
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-5 flex gap-2">
                  <Link
                    to={`/auth?mode=signup&account=${p.account_type}`}
                    className="flex-1 rounded-xl bg-brand-500 py-2.5 text-center text-xs font-bold text-white transition hover:bg-brand-400"
                  >
                    Daftar Paket Ini
                  </Link>
                  {p.account_type === 'school' && (
                    <a
                      href={`${import.meta.env.BASE_URL || '/'}school/`}
                      className="rounded-xl border border-cyan-400/40 bg-cyan-500/10 px-3 py-2.5 text-xs font-bold text-cyan-200 hover:bg-cyan-500/20"
                    >
                      SIM Sekolah
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-4xl px-4 py-12">
        <h2 className="text-center text-3xl font-extrabold text-white">
          Pertanyaan yang Sering Diajukan
        </h2>
        <div className="mt-6 space-y-3">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q} className="glass rounded-2xl">
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-bold text-white"
                >
                  <span>{item.q}</span>
                  <span className="text-cyan-300">{isOpen ? '−' : '+'}</span>
                </button>
                {isOpen && (
                  <div className="border-t border-white/10 px-5 py-3.5 text-xs leading-relaxed text-slate-300">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* CTA FOOTER BANNER */}
      <section className="mx-auto max-w-6xl px-4 pb-12">
        <div className="glass flex flex-wrap items-center justify-between gap-4 rounded-3xl border-brand-400/35 bg-brand-500/10 p-6 sm:p-8">
          <div>
            <h2 className="text-2xl font-extrabold text-white">
              Siap Belajar Matematika Lebih Menyenangkan?
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              Mulai gratis untuk akun pribadi atau hubungkan kode lisensi sekolah Anda sekarang.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <a
              href={`${import.meta.env.BASE_URL || '/'}school/`}
              className="rounded-xl border border-cyan-400/45 bg-cyan-500/15 px-5 py-3 text-xs font-bold text-cyan-100 hover:bg-cyan-500/25"
            >
              🏫 Portal SIM Sekolah
            </a>
            <Link
              to="/auth"
              className="rounded-xl border border-white/20 px-5 py-3 text-xs font-bold text-white hover:bg-white/10"
            >
              Masuk Akun
            </Link>
            <Link
              to="/auth?mode=signup"
              className="rounded-xl bg-brand-500 px-6 py-3 text-xs font-bold text-white hover:bg-brand-400"
            >
              Daftar Sekarang →
            </Link>
          </div>
        </div>
        {onOpenLegalModal && (
          <p className="mt-4 text-center text-[11px] text-slate-500">
            Dengan mendaftar, Anda menyetujui{' '}
            <button
              type="button"
              onClick={() => onOpenLegalModal('privacy')}
              className="text-slate-300 underline"
            >
              Kebijakan Privasi
            </button>{' '}
            &amp;{' '}
            <button
              type="button"
              onClick={() => onOpenLegalModal('terms')}
              className="text-slate-300 underline"
            >
              Syarat Layanan
            </button>
            .
          </p>
        )}
      </section>
    </div>
  );
}

function FeatureCard({ emoji, title, body }: { emoji: string; title: string; body: string }) {
  return (
    <div className="glass card-hover rounded-2xl p-5">
      <div className="text-3xl">{emoji}</div>
      <h3 className="mt-3 text-base font-extrabold text-white">{title}</h3>
      <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{body}</p>
    </div>
  );
}
