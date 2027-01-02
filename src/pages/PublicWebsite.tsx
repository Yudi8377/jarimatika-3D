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

interface GalleryItem {
  id: string;
  row: 'top' | 'bottom';
  tag: string;
  accent: string;
  title: string;
  subtitle: string;
  demoIndex: number;
  formula: string;
  description: string;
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

const GALLERY_SHOWCASE: GalleryItem[] = [
  {
    id: 'gal-mul',
    row: 'top',
    tag: 'SD · KANONIK',
    accent: '#c14000',
    title: 'Perkalian Jarimatika 7 × 8',
    subtitle: 'Lipat puluhan & kali berdiri dalam 3D',
    demoIndex: 0,
    formula: '(2 + 3) × 10 + (3 × 2) = 56',
    description:
      'Representasi kanonik Jarimatika Indonesia untuk perkalian 6–10 dengan jari terlipat sebagai puluhan dan jari berdiri saling dikalikan sebagai satuan.',
  },
  {
    id: 'gal-count',
    row: 'top',
    tag: 'PAUD · MOTORIK',
    accent: '#009988',
    title: 'Berhitung Dua Tangan 1–99',
    subtitle: 'Tangan kiri puluhan, tangan kanan satuan',
    demoIndex: 1,
    formula: 'Kiri(40) + Kanan(5) = 45',
    description:
      'Fondasi penting untuk anak PAUD & SD awal: mengenali nilai tempat satuan di tangan kanan dan puluhan di tangan kiri secara konsisten.',
  },
  {
    id: 'gal-trig',
    row: 'top',
    tag: 'SMA · JARI TERUJI',
    accent: '#e08900',
    title: 'Trik 5 Jari Trigonometri',
    subtitle: 'Sudut istimewa 0°, 30°, 45°, 60°, 90°',
    demoIndex: 2,
    formula: 'sin(θ) = ½√(jari bawah)',
    description:
      'Metode 5 jari internasional untuk membaca nilai sinus dan kosinus tanpa menghafal tabel secara kaku — klik untuk memutar tangan 3D.',
  },
  {
    id: 'gal-bin',
    row: 'bottom',
    tag: 'INFORMATIKA',
    accent: '#d54ab6',
    title: 'Jari Biner 0–1.023',
    subtitle: '10 Bit dua tangan (2⁰ s.d. 2⁹)',
    demoIndex: 3,
    formula: '32 + 8 + 2 = 42₁₀',
    description:
      'Menghubungkan konsep logika biner ilmu komputer dengan sepuluh jari tangan untuk siswa SMP, SMA, hingga pelatihan olimpiade.',
  },
  {
    id: 'gal-calc',
    row: 'bottom',
    tag: 'KALKULUS 3D',
    accent: '#009988',
    title: 'Turunan & Integral Peraga',
    subtitle: 'f(x) = 3x² → f′(x) = 6x',
    demoIndex: 4,
    formula: 'd/dx(a·xⁿ) = (a·n)·xⁿ⁻¹',
    description:
      'Visualisasi Kurikulum Merdeka Fase F agar siswa SMA memahami hubungan koefisien dan penurunan pangkat secara intuitif.',
  },
  {
    id: 'gal-vault',
    row: 'bottom',
    tag: '28 BRANKAS AI',
    accent: '#c14000',
    title: 'Parser KABATAKU & Chisanbop',
    subtitle: 'Soal campuran & basis 21–100',
    demoIndex: 0,
    formula: '-74 + 23 × 4/5 = -55,6',
    description:
      '28 skenario brankas pakar diaudit secara matematis termasuk Chisanbop, Trachtenberg, Nikhilam, dan operasi campuran bertingkat.',
  },
  {
    id: 'gal-sim',
    row: 'bottom',
    tag: 'PORTAL SEKOLAH',
    accent: '#e08900',
    title: 'Kop Surat & Rapor Resmi A4',
    subtitle: 'SIM Sekolah terpisah di /school/',
    demoIndex: 1,
    formula: 'NPSN · KKM · Master Data',
    description:
      'Aplikasi portal khusus sekolah berlangganan dengan pengaturan logo sekolah, kurikulum berjenjang, nilai siswa, dan cetak laporan PDF A4.',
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
  const baseUrl = import.meta.env.BASE_URL || '/';
  const [activeDemoIdx, setActiveDemoIdx] = useState(0);
  const [stepIdx, setStepIdx] = useState<number | null>(null);
  const [pricingTab, setPricingTab] = useState<'school' | 'personal'>('school');
  const [plans, setPlans] = useState<PricingPlan[]>(DEFAULT_PRICING_PLANS);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [voiceState, setVoiceState] = useState<VoicePlaybackState>(() => voiceDirector.getState());

  // Onetel UI interactive states
  const [activeNav, setActiveNav] = useState<string>('top');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [lightboxItem, setLightboxItem] = useState<GalleryItem | null>(null);
  const [showAllCurriculum, setShowAllCurriculum] = useState(true);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterStatus, setNewsletterStatus] = useState<string | null>(null);
  const [inquiryName, setInquiryName] = useState('');
  const [inquiryEmail, setInquiryEmail] = useState('');
  const [inquiryMsg, setInquiryMsg] = useState('');
  const [inquiryStatus, setInquiryStatus] = useState<string | null>(null);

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

  const lightboxDemo = lightboxItem ? HERO_DEMOS[lightboxItem.demoIndex] : null;
  const lightboxSolution = useMemo(
    () =>
      lightboxDemo
        ? solve(
            lightboxDemo.opId,
            lightboxDemo.a,
            lightboxDemo.b,
            lightboxDemo.variant,
            lightboxDemo.templateKind,
          )
        : null,
    [lightboxDemo],
  );

  const visiblePlans = useMemo(
    () => plans.filter((p) => p.account_type === pricingTab && p.is_active),
    [plans, pricingTab],
  );

  function playPersonaDemo(persona: 'nara' | 'raka') {
    if (voiceState.playing) {
      voiceDirector.stop();
      return;
    }
    const text =
      persona === 'nara'
        ? 'Halo sahabat belajar! Aku Kak Nara dari Jarimatika 3D. Di sini kamu bisa berlatih matematika pelan dan tenang bersama gerakan tangan 3D nyata, mulai dari PAUD hingga SMA.'
        : 'Hai! Aku Kak Raka. Ayo kita praktikkan perkalian tujuh kali delapan bersama. Lipat dua jari kiri untuk puluhan dua puluh, lipat tiga jari kanan untuk tiga puluh, lalu kalikan jari yang berdiri!';
    void voiceDirector.speakPlain(text, persona, { pace: 'calm', voiceMode: 'auto' });
  }

  function handleNavClick(id: string) {
    setActiveNav(id);
    setMobileMenuOpen(false);
  }

  function handleNewsletterSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setNewsletterStatus(
      `Terima kasih! Info pembaruan modul & panduan trial sekolah akan dikirim ke ${newsletterEmail.trim()}.`,
    );
    setNewsletterEmail('');
  }

  function handleInquirySubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!inquiryName.trim() || !inquiryEmail.trim() || !inquiryMsg.trim()) return;
    setInquiryStatus(
      `Permintaan demo/konsultasi dari ${inquiryName.trim()} (${inquiryEmail.trim()}) dicatat. Anda juga dapat langsung mengaktifkan Trial di Portal SIM Sekolah.`,
    );
    setInquiryName('');
    setInquiryEmail('');
    setInquiryMsg('');
  }

  const navItems = [
    { id: 'top', label: 'BERANDA' },
    { id: 'tentang', label: 'TENTANG' },
    { id: 'galeri', label: 'GALERI 3D' },
    { id: 'kurikulum', label: 'KURIKULUM' },
    { id: 'harga', label: 'HARGA' },
    { id: 'faq', label: 'FAQ' },
  ];

  return (
    <div className="min-h-screen bg-[#101010] text-[#b8b8b8]">
      {/* ONETEL FLOATING TOP NAVBAR (#202020 + 6px solid #d54ab6 left accent) */}
      <div className="sticky top-0 z-40 px-3 pt-3 sm:px-4 sm:pt-4">
        <header className="onetel-navbar mx-auto max-w-6xl">
          <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <a
              href="#top"
              onClick={() => handleNavClick('top')}
              className="flex items-center gap-2.5 group"
            >
              <span className="grid h-8 w-8 place-items-center rounded-full bg-[#d54ab6] text-base text-white transition group-hover:scale-105">
                ✋
              </span>
              <div className="leading-none">
                <span className="text-lg font-extrabold tracking-wide text-white sm:text-xl">
                  JARIMATIKA<span className="text-[#ffa500]">3D</span>
                </span>
                <span className="ml-2 hidden border border-[#303030] bg-[#191919] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#009988] sm:inline-block">
                  Kurikulum Merdeka
                </span>
              </div>
            </a>

            {/* Desktop Onetel Links */}
            <nav className="hidden items-center text-[12px] font-semibold tracking-wider lg:flex">
              {navItems.map((item) => {
                const isActive = activeNav === item.id;
                return (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    onClick={() => handleNavClick(item.id)}
                    className={`px-3.5 py-2.5 transition ${
                      isActive
                        ? 'bg-[#333333] text-[#ffa500]'
                        : 'text-[#f2f2f2] hover:text-[#ffa500]'
                    }`}
                  >
                    {item.label}
                  </a>
                );
              })}
            </nav>

            {/* Right Action Controls + Mobile Magenta Toggle */}
            <div className="flex items-center gap-2 text-[11px]">
              <a
                href={`${baseUrl}school/`}
                className="hidden border border-[#009988] bg-[#009988]/15 px-3 py-2 font-bold uppercase tracking-wider text-[#5eead4] transition hover:bg-[#009988] hover:text-white sm:inline-block"
              >
                🏫 SIM Sekolah
              </a>
              <Link
                to="/auth"
                className="hidden border border-white/60 px-3.5 py-2 font-bold uppercase tracking-wider text-white transition hover:border-transparent hover:bg-[#009988] sm:inline-block"
              >
                Masuk
              </Link>
              <Link
                to="/auth?mode=signup"
                className="bg-[#d54ab6] px-3.5 py-2 font-bold uppercase tracking-wider text-white transition hover:bg-[#009988]"
              >
                Daftar
              </Link>
              <button
                type="button"
                aria-label="Toggle Menu"
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="grid h-9 w-9 place-items-center bg-[#d54ab6] text-white transition hover:bg-[#009988] lg:hidden"
              >
                <span className="text-base font-bold">{mobileMenuOpen ? '✕' : '☰'}</span>
              </button>
            </div>
          </div>

          {/* Mobile Drawer */}
          {mobileMenuOpen && (
            <div className="border-t border-[#303030] bg-[#191919] px-4 py-3 lg:hidden">
              <div className="flex flex-col gap-1 text-xs font-bold tracking-wider">
                {navItems.map((item) => (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    onClick={() => handleNavClick(item.id)}
                    className={`px-3 py-2 ${
                      activeNav === item.id ? 'bg-[#333333] text-[#ffa500]' : 'text-[#f2f2f2]'
                    }`}
                  >
                    {item.label}
                  </a>
                ))}
                <div className="mt-2 flex flex-wrap gap-2 border-t border-[#303030] pt-3">
                  <a
                    href={`${baseUrl}school/`}
                    className="flex-1 border border-[#009988] bg-[#009988]/15 px-3 py-2 text-center uppercase text-[#5eead4]"
                  >
                    🏫 SIM Sekolah
                  </a>
                  <Link
                    to="/auth"
                    className="flex-1 border border-white/60 px-3 py-2 text-center uppercase text-white"
                  >
                    Masuk Akun
                  </Link>
                </div>
              </div>
            </div>
          )}
        </header>
      </div>

      {/* HERO SECTION (#home): Atmospheric Photo Backdrop + Interactive 3D Stage */}
      <section
        id="top"
        className="relative -mt-16 overflow-hidden border-b border-[#252525] pt-24 pb-24 md:pt-28 md:pb-28"
        style={{
          backgroundImage: `linear-gradient(105deg, rgba(16, 16, 16, 0.92) 0%, rgba(16, 16, 16, 0.80) 52%, rgba(16, 16, 16, 0.88) 100%), url('${baseUrl}images/onetel-hero-bg.jpg')`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 lg:grid-cols-[1.08fr_1fr]">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#ffa500]">
              Selamat Datang di Studio Belajar Jarimatika 3D
            </p>
            <h1 className="mt-3 text-3xl font-extrabold leading-[1.15] tracking-tight text-white sm:text-5xl">
              Matematika Jadi Nyata Lewat{' '}
              <span className="text-[#ffa500]">Tangan 3D</span> &amp;{' '}
              <span className="text-[#009988]">Kak Nara AI</span>
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#d4d4d4] sm:text-base">
              Anak-anak tidak sekadar menghafal angka — mereka <b>melihat gerakan tiap jari 3D</b>{' '}
              yang sinkron dengan penjelasan ramah <b>Kak Nara</b> dan <b>Kak Raka</b>, mulai dari
              berhitung 1–100, perkalian Jarimatika 6–100, hingga trigonometri 5 jari &amp; kalkulus.
            </p>

            {/* Signature Sharp Rectangular Onetel Buttons */}
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/auth?mode=signup" className="onetel-btn-magenta px-6 py-3.5">
                🚀 Mulai Belajar Gratis
              </Link>
              <Link to="/auth" className="onetel-btn px-6 py-3.5">
                🔐 Masuk ke Aplikasi
              </Link>
              <button
                type="button"
                onClick={() => playPersonaDemo('nara')}
                className="border-2 border-[#009988] bg-[#009988]/20 px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-white transition hover:bg-[#009988]"
              >
                {voiceState.playing ? '⏹️ Hentikan Suara' : '🎙️ Sapaan Kak Nara'}
              </button>
            </div>

            {voiceState.playing && voiceState.activeClause && (
              <div className="mt-4 border-l-4 border-[#009988] bg-[#191919]/95 px-4 py-2.5 text-xs text-white">
                🌿 <b className="text-[#5eead4]">Suara Aktif:</b> “{voiceState.activeClause}”
              </div>
            )}

            <div className="mt-8 grid grid-cols-3 gap-3 text-xs">
              <div className="border border-[#303030] bg-[#191919]/90 p-3.5">
                <p className="text-lg font-extrabold text-white">5 Jenjang</p>
                <p className="text-[#9e9e9e]">PAUD s.d. SMA &amp; Umum</p>
              </div>
              <div className="border border-[#303030] bg-[#191919]/90 p-3.5">
                <p className="text-lg font-extrabold text-[#ffa500]">28 Teknik</p>
                <p className="text-[#9e9e9e]">Brankas Pakar Teruji</p>
              </div>
              <div className="border border-[#303030] bg-[#191919]/90 p-3.5">
                <p className="text-lg font-extrabold text-[#5eead4]">SIM Sekolah</p>
                <p className="text-[#9e9e9e]">Kop Surat &amp; PDF A4</p>
              </div>
            </div>
          </div>

          {/* Interactive 3D Showcase Frame (Onetel Charcoal Container) */}
          <div className="onetel-card p-4 shadow-onetel">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#303030] pb-2.5">
              <span className="bg-[#252525] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#5eead4]">
                {demo.badge}
              </span>
              <span className="text-xs font-bold text-[#ffa500]">{demo.title}</span>
            </div>

            <div className="h-72 overflow-hidden border border-[#303030] bg-[#0b0b0b]">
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

            <p className="mt-3 border-l-4 border-[#ffa500] bg-[#141414] px-3.5 py-2.5 text-xs text-[#e5e5e5]">
              💡 {activeStepIdx === demoSolution.steps.length - 1 ? demo.caption : activeStep.text}
            </p>

            {/* Demo Preset Switcher + Step scrubber */}
            <div className="mt-3 flex flex-wrap gap-1.5">
              {HERO_DEMOS.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveDemoIdx(idx);
                    setStepIdx(null);
                  }}
                  className={`px-2.5 py-1.5 text-[11px] font-bold transition ${
                    idx === activeDemoIdx
                      ? 'bg-[#009988] text-white'
                      : 'border border-[#303030] bg-[#202020] text-[#b8b8b8] hover:border-[#ffa500] hover:text-white'
                  }`}
                >
                  {item.title}
                </button>
              ))}
            </div>
            <div className="mt-3 flex items-center justify-between text-[11px] text-[#9e9e9e]">
              <span>
                Langkah {activeStepIdx + 1}/{demoSolution.steps.length}
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setStepIdx(Math.max(0, activeStepIdx - 1))}
                  disabled={activeStepIdx === 0}
                  className="border border-[#303030] bg-[#202020] px-2.5 py-1 font-bold text-white transition hover:bg-[#009988] disabled:opacity-40"
                >
                  ← Langkah
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setStepIdx(Math.min(demoSolution.steps.length - 1, activeStepIdx + 1))
                  }
                  disabled={activeStepIdx >= demoSolution.steps.length - 1}
                  className="border border-[#303030] bg-[#202020] px-2.5 py-1 font-bold text-white transition hover:bg-[#009988] disabled:opacity-40"
                >
                  Langkah →
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SIGNATURE ONETEL OVERLAPPING TRICOLOR DIVIDER TRIO (#c14000 / #009988 / #e08900) */}
      <section className="relative z-20 mx-auto -mt-12 max-w-6xl px-4">
        <div className="grid gap-6 md:grid-cols-3">
          <a
            href="#galeri"
            onClick={() => handleNavClick('galeri')}
            className="onetel-divider-card block bg-[#c14000] px-6 py-10 text-center text-white"
          >
            <div className="onetel-icon-ring text-3xl">🖐️</div>
            <h2 className="text-xl font-bold tracking-tight text-white">Tangan 3D Responsif</h2>
            <p className="mt-2.5 text-xs leading-relaxed text-white/90">
              Model tangan kiri &amp; kanan proporsional lintas perangkat (HP, tablet, laptop)
              lengkap dengan kontrol langkah &amp; jeda seketika.
            </p>
          </a>

          <a
            href="#kurikulum"
            onClick={() => handleNavClick('kurikulum')}
            className="onetel-divider-card block bg-[#009988] px-6 py-10 text-center text-white"
          >
            <div className="onetel-icon-ring text-3xl">🧭</div>
            <h2 className="text-xl font-bold tracking-tight text-white">Mudah &amp; Tervalidasi</h2>
            <p className="mt-2.5 text-xs leading-relaxed text-white/90">
              Klasifikasi jujur antara Jarimatika Kanonik, metode jari teruji, dan alat peraga
              Kurikulum Merdeka serta 28 Brankas AI.
            </p>
          </a>

          <a
            href={`${baseUrl}school/`}
            className="onetel-divider-card block bg-[#e08900] px-6 py-10 text-center text-white"
          >
            <div className="onetel-icon-ring text-3xl">🏫</div>
            <h2 className="text-xl font-bold tracking-tight text-white">SIM Sekolah Terpadu</h2>
            <p className="mt-2.5 text-xs leading-relaxed text-white/95">
              Aplikasi khusus sekolah mitra (`/school/`): Kop Surat &amp; NPSN, Kurikulum
              Terstruktur, Master Data, KKM, &amp; Cetak PDF A4.
            </p>
          </a>
        </div>
      </section>

      {/* ONETEL SPLIT 50/50 #about SECTION (#191919 flush image + editorial + skill bars) */}
      <section id="tentang" className="mx-auto max-w-6xl px-4 pt-16 pb-12">
        <div className="grid overflow-hidden border-2 border-[#303030] bg-[#191919] lg:grid-cols-2">
          <div className="relative min-h-[300px]">
            <img
              src={`${baseUrl}images/onetel-studio-about.jpg`}
              alt="Studio pembelajaran hitung jari 3D bersama guru dan siswa"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-5">
              <span className="bg-[#d54ab6] px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-white">
                Studio Pembelajaran Interaktif
              </span>
            </div>
          </div>

          <div className="flex flex-col justify-between p-7 sm:p-10">
            <div>
              <h2 className="text-2xl font-extrabold text-white sm:text-3xl">
                Pendekatan Pendidikan Cerdas &amp; Jujur
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-[#b8b8b8]">
                Jarimatika 3D menggabungkan keakuratan teknik hitung jari Indonesia bersama
                bimbingan AI yang tenang dan terstruktur. Anak disambut hangat oleh Kak Nara
                terlebih dahulu sebelum Kak Raka memandu pergerakan tiap ruas jari.
              </p>
              <p className="mt-3 text-sm leading-relaxed text-[#b8b8b8]">
                Setiap modul diberi label metode secara transparan agar guru, orang tua, dan
                sekolah tahu persis mana teknik Jarimatika kanonik, metode jari teruji, maupun
                visualisasi alat peraga Kurikulum Merdeka.
              </p>

              {/* Onetel About Progress Bars */}
              <div className="mt-6 space-y-3 text-xs">
                <div>
                  <div className="mb-1 flex justify-between font-bold text-white">
                    <span>Jarimatika Kanonik (PAUD–SD)</span>
                    <span className="text-[#009988]">100%</span>
                  </div>
                  <div className="h-1.5 w-full bg-[#303030]">
                    <div className="h-1.5 w-full bg-[#009988]" />
                  </div>
                </div>
                <div>
                  <div className="mb-1 flex justify-between font-bold text-white">
                    <span>Metode Jari Teruji Internasional (Trigonometri &amp; Biner)</span>
                    <span className="text-[#ffa500]">100%</span>
                  </div>
                  <div className="h-1.5 w-full bg-[#303030]">
                    <div className="h-1.5 w-full bg-[#ffa500]" />
                  </div>
                </div>
                <div>
                  <div className="mb-1 flex justify-between font-bold text-white">
                    <span>SIM Sekolah Kop Surat, KKM &amp; Rapor Resmi A4</span>
                    <span className="text-[#d54ab6]">100%</span>
                  </div>
                  <div className="h-1.5 w-full bg-[#303030]">
                    <div className="h-1.5 w-full bg-[#d54ab6]" />
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-7 flex flex-wrap gap-3">
              <a href="#kurikulum" onClick={() => handleNavClick('kurikulum')} className="onetel-btn inline-block px-6 py-3">
                Pelajari Lebih Lanjut
              </a>
              <a href={`${baseUrl}school/`} className="onetel-btn inline-block px-6 py-3">
                Buka Portal Sekolah →
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* ONETEL ASYMMETRIC 3 + 4 PORTFOLIO MOSAIC WITH LIVE 3D LIGHTBOX */}
      <section id="galeri" className="mx-auto max-w-6xl px-4 py-12">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-extrabold text-white">Galeri Simulasi &amp; Modul 3D</h2>
          <p className="mt-3 text-xs leading-relaxed text-[#9e9e9e] sm:text-sm">
            Klik kartu mana pun untuk membuka Lightbox interaktif 3D dan melihat rumus di balik
            gerakan jari per jenjang.
          </p>
        </div>

        {/* Row 1: 3 Cards (Onetel col-md-4 zero-gap row) */}
        <div className="mt-8 grid gap-[2px] border-2 border-[#303030] bg-[#101010] md:grid-cols-3">
          {GALLERY_SHOWCASE.filter((g) => g.row === 'top').map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setLightboxItem(item)}
              className="group relative flex min-h-[210px] flex-col justify-between bg-[#191919] p-6 text-left transition hover:bg-[#222222]"
            >
              <div className="flex items-center justify-between">
                <span
                  className="px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white"
                  style={{ backgroundColor: item.accent }}
                >
                  {item.tag}
                </span>
                <span className="text-xs font-bold text-[#9e9e9e] transition group-hover:text-[#ffa500]">
                  PRATINJAU 3D ↗
                </span>
              </div>
              <div className="my-4">
                <h3 className="text-lg font-extrabold text-white group-hover:text-[#ffa500]">
                  {item.title}
                </h3>
                <p className="mt-1 text-xs text-[#9e9e9e]">{item.subtitle}</p>
              </div>
              <p className="border-t border-[#2a2a2a] pt-3 font-mono text-xs text-[#5eead4]">
                {item.formula}
              </p>
            </button>
          ))}
        </div>

        {/* Row 2: 4 Cards (Onetel col-md-3 zero-gap row) */}
        <div className="grid gap-[2px] border-x-2 border-b-2 border-[#303030] bg-[#101010] sm:grid-cols-2 lg:grid-cols-4">
          {GALLERY_SHOWCASE.filter((g) => g.row === 'bottom').map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setLightboxItem(item)}
              className="group flex min-h-[180px] flex-col justify-between bg-[#161616] p-5 text-left transition hover:bg-[#222222]"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white"
                  style={{ backgroundColor: item.accent }}
                >
                  {item.tag}
                </span>
                <span className="text-[11px] font-bold text-[#777] group-hover:text-white">+</span>
              </div>
              <div className="my-3">
                <h3 className="text-sm font-extrabold text-white group-hover:text-[#ffa500]">
                  {item.title}
                </h3>
                <p className="mt-1 text-[11px] text-[#9e9e9e]">{item.subtitle}</p>
              </div>
              <p className="font-mono text-[11px] text-[#ffa500]">{item.formula}</p>
            </button>
          ))}
        </div>

        <div className="mt-8 text-center">
          <button
            type="button"
            onClick={() => setShowAllCurriculum((v) => !v)}
            className="onetel-btn px-7 py-3"
          >
            {showAllCurriculum ? 'Sembunyikan Detail Jenjang' : 'Lihat Semua Kurikulum'}
          </button>
        </div>
      </section>

      {/* ONETEL #team INSPIRED PERSONA SPOTLIGHT (2px solid #303030 + #d54ab6 role text) */}
      <section className="mx-auto max-w-6xl px-4 py-10">
        <h2 className="text-center text-3xl font-extrabold text-white">
          Tim Pendamping AI &amp; Ekosistem Belajar
        </h2>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          <div className="onetel-card flex flex-col justify-between p-6">
            <div>
              <div className="mb-4 flex h-14 w-14 items-center justify-center border-2 border-[#303030] bg-[#141414] text-3xl">
                🌿
              </div>
              <h3 className="text-xl font-extrabold text-white">KAK NARA</h3>
              <h4 className="mt-0.5 text-xs font-bold uppercase tracking-wider text-[#d54ab6]">
                Pendamping Lembut &amp; Sapaan Personal
              </h4>
              <p className="mt-3 text-xs leading-relaxed text-[#b8b8b8]">
                Menyambut anak dengan namanya secara tenang saat aplikasi dibuka, menjaga rasa
                aman, dan memberikan dorongan positif tanpa tekanan.
              </p>
            </div>
            <button
              type="button"
              onClick={() => playPersonaDemo('nara')}
              className="onetel-btn mt-5 w-full py-2.5 text-center"
            >
              {voiceState.playing ? '⏹️ Stop Suara' : '🎙️ Dengar Kak Nara'}
            </button>
          </div>

          <div className="onetel-card flex flex-col justify-between p-6">
            <div>
              <div className="mb-4 flex h-14 w-14 items-center justify-center border-2 border-[#303030] bg-[#141414] text-3xl">
                🖐️
              </div>
              <h3 className="text-xl font-extrabold text-white">KAK RAKA</h3>
              <h4 className="mt-0.5 text-xs font-bold uppercase tracking-wider text-[#d54ab6]">
                Pemandu Pose Jari 3D Step-by-Step
              </h4>
              <p className="mt-3 text-xs leading-relaxed text-[#b8b8b8]">
                Menyelaraskan narasi suara dengan tiap lipatan dan angkatan jari 3D pada tangan
                kiri dan kanan sehingga konsep angka langsung terlihat nyata.
              </p>
            </div>
            <button
              type="button"
              onClick={() => playPersonaDemo('raka')}
              className="onetel-btn mt-5 w-full py-2.5 text-center"
            >
              {voiceState.playing ? '⏹️ Stop Suara' : '🎙️ Dengar Kak Raka'}
            </button>
          </div>

          <div className="onetel-card flex flex-col justify-between p-6">
            <div>
              <div className="mb-4 flex h-14 w-14 items-center justify-center border-2 border-[#303030] bg-[#141414] text-3xl">
                🏫
              </div>
              <h3 className="text-xl font-extrabold text-white">SIM SEKOLAH</h3>
              <h4 className="mt-0.5 text-xs font-bold uppercase tracking-wider text-[#d54ab6]">
                Operator Sekolah, Guru &amp; Wali Murid
              </h4>
              <p className="mt-3 text-xs leading-relaxed text-[#b8b8b8]">
                Portal berlangganan institusi di <code>/school/</code> untuk pengaturan Kop Surat,
                NPSN, Kepala Sekolah, KKM, Kurikulum Terstruktur, dan Cetak Rapor A4.
              </p>
            </div>
            <a href={`${baseUrl}school/`} className="onetel-btn mt-5 block w-full py-2.5 text-center">
              Masuk Portal Sekolah →
            </a>
          </div>
        </div>
      </section>

      {/* KURIKULUM PAUD - UMUM + HONEST VALIDATION LABELS */}
      {showAllCurriculum && (
        <section id="kurikulum" className="mx-auto max-w-6xl px-4 py-12">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#303030] pb-5">
            <div>
              <span className="bg-[#009988] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-white">
                Kurikulum Merdeka · Fase Fondasi s.d. Fase F
              </span>
              <h2 className="mt-3 text-3xl font-extrabold text-white">
                Cakupan Materi Tervalidasi dari PAUD hingga Umum
              </h2>
            </div>
            <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
              <span className="border border-[#009988]/50 bg-[#009988]/15 px-2.5 py-1 text-[#5eead4]">
                ✋ Jarimatika Kanonik
              </span>
              <span className="border border-[#ffa500]/50 bg-[#ffa500]/15 px-2.5 py-1 text-[#ffd166]">
                🌏 Metode Jari Teruji
              </span>
              <span className="border border-[#d54ab6]/50 bg-[#d54ab6]/15 px-2.5 py-1 text-[#f3a6e1]">
                📐 Visualisasi Kurikulum
              </span>
            </div>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {LEVELS.map((lvl) => (
              <div key={lvl.id} className="onetel-card p-6 transition hover:border-[#009988]">
                <div className="flex items-center gap-3">
                  <span className="grid h-12 w-12 place-items-center border border-[#303030] bg-[#121212] text-2xl">
                    {lvl.emoji}
                  </span>
                  <div>
                    <h3 className="text-base font-extrabold text-white">{lvl.name}</h3>
                    <p className="text-xs text-[#9e9e9e]">
                      {lvl.grade} · {lvl.fase}
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-[#b8b8b8]">{lvl.description}</p>
                <div className="mt-4 space-y-1.5">
                  {lvl.operations.map((op) => {
                    const val = getOperationValidation(op.id, op.templateKind);
                    return (
                      <div
                        key={op.id}
                        className="flex items-center justify-between gap-2 border border-[#2a2a2a] bg-[#141414] px-3 py-2 text-xs"
                      >
                        <span className="font-semibold text-white">
                          {op.symbol} {op.label}
                        </span>
                        <span
                          className={`shrink-0 px-2 py-0.5 text-[10px] font-bold uppercase ${
                            val.tag === 'jarimatika_kanonik'
                              ? 'bg-[#009988]/25 text-[#5eead4]'
                              : val.tag === 'metode_jari_teruji'
                                ? 'bg-[#ffa500]/20 text-[#ffd166]'
                                : 'bg-[#d54ab6]/20 text-[#f3a6e1]'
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
      )}

      {/* BRANKAS PAKAR HIGHLIGHT */}
      <section id="brankas" className="mx-auto max-w-6xl px-4 py-10">
        <div className="border-2 border-[#303030] border-l-[6px] border-l-[#ffa500] bg-[#191919] p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="bg-[#c14000] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-white">
                💎 28 Brankas Pengetahuan Pakar &amp; Parser KABATAKU
              </span>
              <h2 className="mt-3 text-2xl font-extrabold text-white">
                Dari Perkalian 21–100, Chisanbop, Trachtenberg, hingga Akar Kubik
              </h2>
              <p className="mt-1.5 max-w-2xl text-xs text-[#b8b8b8] sm:text-sm">
                Seluruh rumus diaudit secara matematis. Siswa bisa mengetik soal campuran apa pun
                (misalnya <code className="text-[#ffa500]">-74 + 23 × 4/5</code> atau{' '}
                <code className="text-[#ffa500]">456 × 258</code>) dan AI Tutor menjelaskan langkah
                demi langkah.
              </p>
            </div>
            <Link to="/auth?mode=signup" className="onetel-btn-magenta px-5 py-3">
              Coba Tanya AI Sekarang →
            </Link>
          </div>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {TREASURE_VAULT_KNOWLEDGE.slice(0, 8).map((v) => (
              <div key={v.slug} className="border border-[#303030] bg-[#121212] p-3.5 text-xs">
                <p className="font-bold text-[#ffa500]">{v.title}</p>
                <p className="mt-1.5 font-mono text-[11px] text-[#5eead4]">
                  {v.formula_notation || v.sample_question}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* HARGA SEKOLAH & PERSONAL */}
      <section id="harga" className="mx-auto max-w-6xl px-4 py-12">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#303030] pb-5">
          <div>
            <span className="bg-[#d54ab6] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-white">
              Paket Berlangganan Transparan
            </span>
            <h2 className="mt-3 text-3xl font-extrabold text-white">
              Pilih Paket Sekolah / Yayasan atau Akun Personal
            </h2>
          </div>
          <div className="flex border-2 border-[#303030] bg-[#191919] p-1 text-xs font-bold uppercase tracking-wider">
            <button
              type="button"
              onClick={() => setPricingTab('school')}
              className={`px-4 py-2 transition ${
                pricingTab === 'school'
                  ? 'bg-[#009988] text-white'
                  : 'text-[#b8b8b8] hover:text-white'
              }`}
            >
              🏫 Paket Sekolah
            </button>
            <button
              type="button"
              onClick={() => setPricingTab('personal')}
              className={`px-4 py-2 transition ${
                pricingTab === 'personal'
                  ? 'bg-[#d54ab6] text-white'
                  : 'text-[#b8b8b8] hover:text-white'
              }`}
            >
              👤 Paket Personal
            </button>
          </div>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visiblePlans.map((p) => {
            const isFlatSchool = p.code === 'school_flat';
            const isPerSeatSchool =
              p.account_type === 'school' && p.min_seats > 1 && p.per_seat_annual_idr > 0;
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
              <div key={p.id} className="onetel-card flex flex-col justify-between p-6">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-lg font-extrabold text-white">{p.name}</h3>
                    <span className="border border-[#303030] bg-[#252525] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#5eead4]">
                      {p.education_level === 'all' ? 'PAUD–Umum' : p.education_level}
                    </span>
                  </div>
                  <p className="mt-3 text-2xl font-black text-[#ffa500]">{priceLabel}</p>
                  {p.min_seats > 1 && (
                    <p className="mt-1 text-[11px] text-[#9e9e9e]">
                      Kapasitas {p.min_seats}–{p.max_seats} akun siswa &amp; guru
                    </p>
                  )}
                  <ul className="mt-4 space-y-2 border-t border-[#2a2a2a] pt-4 text-xs text-[#d4d4d4]">
                    {p.features.map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <span className="font-bold text-[#009988]">✓</span>
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 flex gap-2">
                  <Link
                    to={`/auth?mode=signup&account=${p.account_type}`}
                    className="onetel-btn-magenta flex-1 py-2.5 text-center"
                  >
                    Daftar Paket
                  </Link>
                  {p.account_type === 'school' && (
                    <a
                      href={`${baseUrl}school/`}
                      className="onetel-btn px-3.5 py-2.5 text-center"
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

      {/* FAQ + ONETEL CONTACT QUICK INQUIRY SECTION */}
      <section id="faq" className="mx-auto max-w-6xl px-4 py-12">
        <div className="grid gap-10 lg:grid-cols-[1.15fr_0.85fr]">
          <div>
            <h2 className="text-3xl font-extrabold text-white">Pertanyaan yang Sering Diajukan</h2>
            <div className="mt-6 space-y-3">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.q} className="onetel-card">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-bold text-white"
                    >
                      <span>{item.q}</span>
                      <span className="text-lg font-extrabold text-[#ffa500]">
                        {isOpen ? '−' : '+'}
                      </span>
                    </button>
                    {isOpen && (
                      <div className="border-t border-[#303030] bg-[#141414] px-5 py-4 text-xs leading-relaxed text-[#b8b8b8]">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Onetel #contact dark flat input style (#202020 inputs) */}
          <div className="onetel-card p-6 sm:p-7">
            <h2 className="text-2xl font-extrabold text-white">Hubungi &amp; Permintaan Demo</h2>
            <p className="mt-1.5 text-xs text-[#9e9e9e]">
              Kirim pertanyaan untuk demo sekolah, faktur BOS, atau konsultasi aktivasi lisensi.
            </p>
            <form onSubmit={handleInquirySubmit} className="mt-5 space-y-3.5 text-xs">
              <input
                type="text"
                required
                value={inquiryName}
                onChange={(e) => setInquiryName(e.target.value)}
                placeholder="NAMA LENGKAP / SEKOLAH"
                className="w-full bg-[#202020] px-4 py-3.5 text-white placeholder-[#8e8e8e] outline-none transition focus:bg-[#333333]"
              />
              <input
                type="email"
                required
                value={inquiryEmail}
                onChange={(e) => setInquiryEmail(e.target.value)}
                placeholder="EMAIL AKTIF"
                className="w-full bg-[#202020] px-4 py-3.5 text-white placeholder-[#8e8e8e] outline-none transition focus:bg-[#333333]"
              />
              <textarea
                rows={4}
                required
                value={inquiryMsg}
                onChange={(e) => setInquiryMsg(e.target.value)}
                placeholder="PESAN / KEBUTUHAN JUMLAH KURSI"
                className="w-full bg-[#202020] px-4 py-3.5 text-white placeholder-[#8e8e8e] outline-none transition focus:bg-[#333333]"
              />
              <button type="submit" className="onetel-btn w-full py-3.5">
                KIRIM PESAN
              </button>
              {inquiryStatus && (
                <p className="border-l-4 border-[#009988] bg-[#141414] p-3 text-xs text-[#5eead4]">
                  {inquiryStatus}
                </p>
              )}
            </form>
          </div>
        </div>
      </section>

      {/* ONETEL 3-COLUMN DARK #1c1c1c FOOTER + #303030 SQUARE TILE BAR */}
      <footer className="mt-8 border-t border-[#282828] bg-[#1c1c1c] pt-14 pb-10">
        <div className="mx-auto max-w-6xl px-4">
          <div className="grid gap-10 md:grid-cols-3">
            {/* Column 1: Brand & Contact Info */}
            <div>
              <div className="flex items-center gap-2">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-[#d54ab6] text-sm text-white">
                  ✋
                </span>
                <span className="text-lg font-extrabold tracking-wide text-white">
                  JARIMATIKA 3D
                </span>
              </div>
              <p className="mt-4 text-xs leading-relaxed text-[#999999]">
                Platform pembelajaran matematika jari 3D Kurikulum Merdeka untuk PAUD, SD, SMP, SMA,
                Umum, serta Portal SIM Sekolah terintegrasi.
              </p>
              <div className="mt-4 space-y-1.5 text-xs text-[#b8b8b8]">
                <p>🏫 Portal SIM Sekolah: /school/</p>
                <p>📧 hello@jarimatika3d.id</p>
                <p>🌐 jarimatika-3D · Kurikulum Merdeka</p>
              </div>
            </div>

            {/* Column 2: Useful Links */}
            <div>
              <h3 className="text-base font-bold text-white">Tautan Penting</h3>
              <ul className="mt-4 space-y-2 text-xs">
                <li>
                  <a href="#top" className="text-[#999999] transition hover:text-white">
                    Beranda Website
                  </a>
                </li>
                <li>
                  <a href="#kurikulum" className="text-[#999999] transition hover:text-white">
                    Kurikulum PAUD–Umum
                  </a>
                </li>
                <li>
                  <a href={`${baseUrl}school/`} className="text-[#5eead4] transition hover:text-white">
                    Portal SIM Sekolah (Langganan)
                  </a>
                </li>
                <li>
                  <Link to="/auth" className="text-[#999999] transition hover:text-white">
                    Masuk / Daftar Aplikasi APK
                  </Link>
                </li>
                <li>
                  <a
                    href={`${baseUrl}enterprise/`}
                    className="text-[#999999] transition hover:text-white"
                  >
                    Enterprise Web Portal
                  </a>
                </li>
              </ul>
            </div>

            {/* Column 3: Newsletter (Onetel transparent border-2 white input + SUBMIT) */}
            <div>
              <h3 className="text-base font-bold text-white">Buletin &amp; Update Modul</h3>
              <p className="mt-4 text-xs leading-relaxed text-[#999999]">
                Dapatkan pembaruan rilis modul Kurikulum Merdeka 3D serta informasi lisensi Trial
                Sekolah.
              </p>
              <form onSubmit={handleNewsletterSubmit} className="mt-4 space-y-2.5">
                <input
                  type="email"
                  required
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="Masukkan email Anda"
                  className="w-full border-2 border-white bg-transparent px-3.5 py-2.5 text-xs text-white placeholder-[#999999] outline-none transition hover:border-transparent hover:bg-[#806040] focus:border-transparent focus:bg-[#806040]"
                />
                <button type="submit" className="onetel-btn px-5 py-2">
                  Submit
                </button>
              </form>
              {newsletterStatus && (
                <p className="mt-2.5 text-[11px] text-[#5eead4]">{newsletterStatus}</p>
              )}
            </div>
          </div>

          {/* Bottom Copyright + Onetel Square Social/Quick Tiles */}
          <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-[#2a2a2a] pt-6 text-xs text-[#8e8e8e]">
            <div className="flex flex-wrap items-center gap-4">
              <p>Copyright © 2026 Jarimatika 3D · Studio Matematika Jari Indonesia</p>
              {onOpenLegalModal && (
                <div className="flex flex-wrap gap-3 text-[11px]">
                  <button
                    type="button"
                    onClick={() => onOpenLegalModal('privacy')}
                    className="hover:text-white"
                  >
                    Kebijakan Privasi
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenLegalModal('terms')}
                    className="hover:text-white"
                  >
                    Syarat &amp; Ketentuan
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenLegalModal('license')}
                    className="hover:text-white"
                  >
                    Atribusi Lisensi
                  </button>
                </div>
              )}
            </div>

            <div className="flex gap-1.5">
              <a
                href="#top"
                title="Beranda"
                className="onetel-social-tile grid h-9 w-9 place-items-center text-sm font-bold"
              >
                ↑
              </a>
              <Link
                to="/auth"
                title="Masuk Aplikasi"
                className="onetel-social-tile grid h-9 w-9 place-items-center text-sm"
              >
                🔐
              </Link>
              <a
                href={`${baseUrl}school/`}
                title="Portal SIM Sekolah"
                className="onetel-social-tile grid h-9 w-9 place-items-center text-sm"
              >
                🏫
              </a>
              <a
                href={`${baseUrl}enterprise/`}
                title="Enterprise Portal"
                className="onetel-social-tile grid h-9 w-9 place-items-center text-sm"
              >
                🏢
              </a>
            </div>
          </div>
        </div>
      </footer>

      {/* INTERACTIVE 3D LIGHTBOX MODAL (Onetel Nivo-Lightbox Modernization) */}
      {lightboxItem && lightboxDemo && lightboxSolution && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
          onClick={() => setLightboxItem(null)}
        >
          <div
            className="onetel-card w-full max-w-2xl p-6 shadow-onetel"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#303030] pb-4">
              <div>
                <span
                  className="px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white"
                  style={{ backgroundColor: lightboxItem.accent }}
                >
                  {lightboxItem.tag}
                </span>
                <h3 className="mt-2 text-xl font-extrabold text-white">{lightboxItem.title}</h3>
                <p className="mt-0.5 text-xs text-[#9e9e9e]">{lightboxItem.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxItem(null)}
                className="grid h-8 w-8 place-items-center bg-[#303030] text-sm font-bold text-white hover:bg-[#d54ab6]"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 h-64 overflow-hidden border border-[#303030] bg-[#0b0b0b]">
              <Scene3D
                left={
                  lightboxDemo.customLeft ??
                  lightboxSolution.steps[lightboxSolution.steps.length - 1].left
                }
                right={
                  lightboxDemo.customRight ??
                  lightboxSolution.steps[lightboxSolution.steps.length - 1].right
                }
                leftLabel={
                  getHandLabels(
                    lightboxDemo.opId,
                    lightboxDemo.a,
                    lightboxDemo.b,
                    lightboxSolution.steps[lightboxSolution.steps.length - 1],
                    lightboxSolution.steps.length - 1,
                  ).leftLabel
                }
                rightLabel={
                  getHandLabels(
                    lightboxDemo.opId,
                    lightboxDemo.a,
                    lightboxDemo.b,
                    lightboxSolution.steps[lightboxSolution.steps.length - 1],
                    lightboxSolution.steps.length - 1,
                  ).rightLabel
                }
                leftTitle={lightboxDemo.title}
                rightTitle="Putar 3D di Lightbox"
              />
            </div>

            <div className="mt-4 border-l-4 border-[#009988] bg-[#141414] p-4 text-xs">
              <p className="font-mono font-bold text-[#ffa500]">{lightboxItem.formula}</p>
              <p className="mt-1.5 leading-relaxed text-[#d4d4d4]">{lightboxItem.description}</p>
            </div>

            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setLightboxItem(null)}
                className="onetel-btn px-5 py-2.5"
              >
                Tutup
              </button>
              {lightboxItem.id === 'gal-sim' ? (
                <a href={`${baseUrl}school/`} className="onetel-btn-magenta px-5 py-2.5">
                  Buka SIM Sekolah →
                </a>
              ) : (
                <Link to="/auth?mode=signup" className="onetel-btn-magenta px-5 py-2.5">
                  Coba Praktik di Aplikasi →
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
