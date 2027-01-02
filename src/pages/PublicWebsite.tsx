import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Scene3D } from '../components/Scene3D';
import { useSession } from '../lib/auth';
import { supabase } from '../lib/supabaseClient';
import {
  getHandLabels,
  solve,
  type FingerArray,
  type Operation,
} from '../lib/jarimatika';
import { DEFAULT_PRICING_PLANS, fetchPricingPlans, type PricingPlan } from '../lib/pricing';
import {
  DEFAULT_WEBSITE_SECTIONS,
  fetchPublishedWebsiteSections,
  submitWebsiteInquiry,
  type WebsiteSection,
} from '../lib/websiteCms';
import { voiceDirector, type VoicePlaybackState } from '../lib/agents/voiceDirector';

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

const GENERAL_AUDIENCE_CARDS = [
  {
    id: 'dasar-umum',
    emoji: '🌐',
    title: 'Pengunjung Umum (Gratis)',
    badge: 'Terbuka Tanpa Login',
    summary:
      'Mengenal konsep dasar hitung jari Jarimatika: angka dua tangan, penjumlahan, pengurangan, dan perkalian dasar 6–10 lewat simulasi 3D interaktif.',
    ctaLabel: 'Coba Belajar Dasar →',
    ctaTo: '/learn',
  },
  {
    id: 'akun-siswa',
    emoji: '🎓',
    title: 'Akun Siswa & Orang Tua',
    badge: 'Aplikasi Belajar Lengkap',
    summary:
      'Materi bertahap lintas jenjang pendidikan dari fondasi hingga lanjutan, pendamping AI interaktif, latihan adaptif, dan pencatatan progres cloud.',
    ctaLabel: 'Daftar Akun Belajar →',
    ctaTo: '/auth?mode=signup',
  },
  {
    id: 'sim-sekolah',
    emoji: '🏫',
    title: 'Sekolah & Yayasan Mitra',
    badge: 'Portal SIM Terpadu (/school/)',
    summary:
      'Kelola seluruh ruang kelas, akun guru & wali murid, standar ketuntasan sekolah, kurikulum berjenjang, serta cetak rapor resmi berkop surat.',
    ctaLabel: 'Lihat Paket Sekolah →',
    ctaTo: '#harga',
  },
];

const HERO_DEMOS: HeroDemoPreset[] = [
  {
    id: 'mul7x8',
    badge: '✋ Jarimatika Dasar · Perkalian',
    title: 'Perkalian 7 × 8 = 56',
    opId: 'multiplication',
    a: 7,
    b: 8,
    caption: 'Lipat puluhan (2+3=5 → 50) + kali berdiri (3×2=6) = 56!',
  },
  {
    id: 'count45',
    badge: '✋ Jarimatika Dasar · Mengenal Angka',
    title: 'Bentuk Angka 45',
    opId: 'counting',
    a: 45,
    b: 0,
    caption: 'Tangan kiri 40 (4 jari) + tangan kanan 5 (ibu jari) = 45.',
  },
  {
    id: 'add24_13',
    badge: '✋ Jarimatika Dasar · Penjumlahan',
    title: 'Penjumlahan 24 + 13 = 37',
    opId: 'addition',
    a: 24,
    b: 13,
    caption: 'Tambahkan puluhan di tangan kiri dan satuan di tangan kanan dengan mudah.',
  },
  {
    id: 'sub35_12',
    badge: '✋ Jarimatika Dasar · Pengurangan',
    title: 'Pengurangan 35 − 12 = 23',
    opId: 'subtraction',
    a: 35,
    b: 12,
    caption: 'Tutup 1 jari puluhan di kiri dan 2 nilai satuan di kanan untuk hasil 23.',
  },
];

const GALLERY_SHOWCASE: GalleryItem[] = [
  {
    id: 'gal-mul',
    row: 'top',
    tag: 'DASAR · PERKALIAN',
    accent: '#c14000',
    title: 'Perkalian Jarimatika 6–10',
    subtitle: 'Trik ikonik dua tangan dalam tampilan 3D',
    demoIndex: 0,
    formula: 'Puluhan Terlipat + Satuan Berdiri',
    description:
      'Representasi standar Jarimatika Indonesia untuk perkalian 6 sampai 10 yang mudah dipraktikkan siapa saja tanpa perlu menghafal kaku.',
  },
  {
    id: 'gal-count',
    row: 'top',
    tag: 'DASAR · ANGKA 1–99',
    accent: '#009988',
    title: 'Mengenal Nilai Tempat Dua Tangan',
    subtitle: 'Tangan kiri puluhan, tangan kanan satuan',
    demoIndex: 1,
    formula: 'Kiri (Puluhan) + Kanan (Satuan)',
    description:
      'Fondasi penting Jarimatika untuk mengenali nilai tempat angka 1–99 secara visual menggunakan sepuluh jari tangan.',
  },
  {
    id: 'gal-add',
    row: 'top',
    tag: 'DASAR · TAMBAH & KURANG',
    accent: '#ffa500',
    title: 'Penjumlahan & Pengurangan 3D',
    subtitle: 'Langkah demi langkah membuka & menutup jari',
    demoIndex: 2,
    formula: 'Arah Gerak Jari Real-Time',
    description:
      'Setiap soal penjumlahan dan pengurangan diperagakan secara bertahap dengan sorotan warna pada jari yang digerakkan.',
  },
  {
    id: 'gal-voice',
    row: 'bottom',
    tag: 'SUARA PEMANDU',
    accent: '#d54ab6',
    title: 'Panduan Suara Kak Nara',
    subtitle: 'Narasi ramah selaras gerakan 3D',
    demoIndex: 0,
    formula: 'Sapaan · Panduan Langkah · Jeda',
    description:
      'Suara hangat yang membimbing pemula dan anak-anak mengenali setiap gerakan tangan dengan tempo yang nyaman.',
  },
  {
    id: 'gal-practice',
    row: 'bottom',
    tag: 'LATIHAN UMUM',
    accent: '#009988',
    title: 'Uji Coba Latihan Dasar',
    subtitle: 'Coba langsung tanpa wajib daftar',
    demoIndex: 3,
    formula: '4 Topik Dasar + Skor Sesi',
    description:
      'Pengunjung umum bisa langsung menguji pemahamannya pada materi dasar Jarimatika lengkap dengan pembahasan langkah 3D.',
  },
  {
    id: 'gal-full',
    row: 'bottom',
    tag: 'AKUN LENGKAP',
    accent: '#c14000',
    title: 'Kurikulum Lengkap Lintas Jenjang',
    subtitle: 'PAUD, SD, SMP, SMA hingga Umum',
    demoIndex: 1,
    formula: 'Tersedia di Aplikasi Pengguna',
    description:
      'Bagi akun terdaftar dan sekolah mitra tersedia materi lanjutan lintas jenjang, AI Tutor tanya soal bebas, serta riwayat nilai cloud.',
  },
  {
    id: 'gal-sim',
    row: 'bottom',
    tag: 'PORTAL SEKOLAH',
    accent: '#ffa500',
    title: 'SIM Sekolah & Cetak Rapor',
    subtitle: 'Portal khusus di /school/',
    demoIndex: 0,
    formula: 'Manajemen Kelas · Guru · PDF A4',
    description:
      'Portal terpadu untuk sekolah berlangganan mengelola data kelas, guru, standar KKM, kop surat resmi, dan laporan siswa.',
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
    q: 'Apa yang bisa dicoba gratis oleh umum vs apa yang dibuka untuk akun & sekolah berlangganan?',
    a: 'Pengunjung umum di website ini bisa langsung mencoba Belajar 3D Dasar (/learn) dan Latihan Dasar (/practice) untuk pengetahuan dasar Jarimatika (Mengenal Angka 1–99, Penjumlahan Dasar, Pengurangan Dasar, dan Perkalian 6–10) tanpa perlu login. Sementara itu, kurikulum lengkap 5 jenjang (PAUD, SD, SMP, SMA, Umum), 28 Brankas AI, pelacakan Progres Cloud (/profile), dan Portal SIM Sekolah (/school/) dibuka khusus bagi pengguna berakun dan sekolah mitra berlangganan.',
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
  const { user } = useSession();
  const baseUrl = import.meta.env.BASE_URL || '/';
  const [activeDemoIdx, setActiveDemoIdx] = useState(0);
  const [stepIdx, setStepIdx] = useState<number | null>(null);
  const [studioTab, setStudioTab] = useState<'3d' | 'photo'>('3d');
  const [pricingTab, setPricingTab] = useState<'school' | 'personal'>('school');
  const [plans, setPlans] = useState<PricingPlan[]>(DEFAULT_PRICING_PLANS);
  const [cmsSections, setCmsSections] = useState<WebsiteSection[]>(DEFAULT_WEBSITE_SECTIONS);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [voiceState, setVoiceState] = useState<VoicePlaybackState>(() => voiceDirector.getState());

  // Onetel UI interactive states
  const [activeNav, setActiveNav] = useState<string>('top');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [lightboxItem, setLightboxItem] = useState<GalleryItem | null>(null);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterStatus, setNewsletterStatus] = useState<string | null>(null);
  const [inquiryName, setInquiryName] = useState('');
  const [inquiryEmail, setInquiryEmail] = useState('');
  const [inquiryMsg, setInquiryMsg] = useState('');
  const [inquiryStatus, setInquiryStatus] = useState<string | null>(null);
  const [submittingLead, setSubmittingLead] = useState(false);

  useEffect(() => {
    void fetchPricingPlans().then(setPlans);
    void fetchPublishedWebsiteSections().then(setCmsSections);
    const unsub = voiceDirector.subscribe(setVoiceState);
    return () => {
      unsub();
      voiceDirector.stop();
    };
  }, []);

  const heroSection = useMemo(
    () => cmsSections.find((s) => s.section_type === 'hero') ?? DEFAULT_WEBSITE_SECTIONS[0],
    [cmsSections],
  );
  const spotlightSection = useMemo(
    () =>
      cmsSections.find((s) => s.section_type === 'spotlight') ??
      DEFAULT_WEBSITE_SECTIONS.find((s) => s.section_type === 'spotlight')!,
    [cmsSections],
  );
  const bannerSections = useMemo(
    () => cmsSections.filter((s) => s.section_type === 'banner' && s.is_published),
    [cmsSections],
  );
  const audienceCards = useMemo(() => {
    const dbCards = cmsSections.filter((s) => s.section_type === 'audience_card');
    if (!dbCards.length) return GENERAL_AUDIENCE_CARDS;
    return dbCards.map((s) => ({
      id: s.section_key,
      emoji: typeof s.metadata?.emoji === 'string' ? s.metadata.emoji : '📘',
      title: s.title,
      badge: s.badge || s.subtitle,
      summary: s.body,
      ctaLabel: s.cta_label || 'Lihat Detail →',
      ctaTo: s.cta_path || '/learn',
    }));
  }, [cmsSections]);
  const galleryItems = useMemo(() => {
    const dbGal = cmsSections.filter((s) => s.section_type === 'gallery_item');
    if (!dbGal.length) return GALLERY_SHOWCASE;
    return dbGal.map((s, idx) => ({
      id: s.section_key,
      row: s.metadata?.row === 'bottom' ? ('bottom' as const) : ('top' as const),
      tag: s.badge || 'MODUL 3D',
      accent: s.accent_color || '#009988',
      title: s.title,
      subtitle: s.subtitle,
      demoIndex:
        typeof s.metadata?.demoIndex === 'number'
          ? Math.max(0, Math.min(HERO_DEMOS.length - 1, s.metadata.demoIndex))
          : idx % HERO_DEMOS.length,
      formula: typeof s.metadata?.formula === 'string' ? s.metadata.formula : s.badge,
      description: s.body,
    }));
  }, [cmsSections]);
  const faqItems = useMemo(() => {
    const dbFaqs = cmsSections.filter((s) => s.section_type === 'faq');
    if (!dbFaqs.length) return FAQ_ITEMS;
    return dbFaqs.map((s) => ({ q: s.title, a: s.body }));
  }, [cmsSections]);
  const footerContactSection = useMemo(
    () => cmsSections.find((s) => s.section_type === 'cta_footer'),
    [cmsSections],
  );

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

  async function handleNewsletterSubmit(e: React.FormEvent) {
    e.preventDefault();
    const em = newsletterEmail.trim();
    if (!em) return;
    setSubmittingLead(true);
    try {
      await submitWebsiteInquiry({
        inquiryType: 'newsletter',
        senderEmail: em,
        message: 'Permintaan newsletter modul & info trial sekolah',
      });
      setNewsletterStatus(
        `Terima kasih! Email ${em} telah tersimpan di database untuk pembaruan modul & panduan trial sekolah.`,
      );
      setNewsletterEmail('');
    } catch {
      setNewsletterStatus('Gagal mengirim email newsletter. Pastikan format email valid.');
    } finally {
      setSubmittingLead(false);
    }
  }

  async function handleInquirySubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!inquiryName.trim() || !inquiryEmail.trim() || !inquiryMsg.trim()) return;
    setSubmittingLead(true);
    try {
      await submitWebsiteInquiry({
        inquiryType: 'school_demo',
        senderName: inquiryName.trim(),
        senderEmail: inquiryEmail.trim(),
        message: inquiryMsg.trim(),
      });
      setInquiryStatus(
        `Permintaan demo/konsultasi dari ${inquiryName.trim()} (${inquiryEmail.trim()}) tersimpan ke antrean Admin! Anda juga dapat langsung mengaktifkan Trial di Portal SIM Sekolah.`,
      );
      setInquiryName('');
      setInquiryEmail('');
      setInquiryMsg('');
    } catch {
      setInquiryStatus('Gagal menyimpan pesan. Periksa email Anda lalu coba kembali.');
    } finally {
      setSubmittingLead(false);
    }
  }

  const navItems = [
    { id: 'top', label: 'Beranda' },
    { id: 'kurikulum', label: 'Kurikulum' },
    { id: 'harga', label: 'Harga' },
  ];

  return (
    <div className="min-h-screen bg-[#101010] text-[#b8b8b8]">
      {/* ONETEL FLOATING GLASS NAVBAR */}
      <div className="sticky top-0 z-40 px-3 pt-4 sm:px-6">
        <header className="onetel-navbar mx-auto max-w-[1040px]">
          <div className="flex items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
            {/* Iconic Pink Circle + Bold Wordmark */}
            <a
              href="#top"
              onClick={() => handleNavClick('top')}
              className="group flex items-center gap-1.5 py-1 shrink-0"
            >
              <span className="grid h-8 w-8 place-items-center rounded-full bg-[#d54ab6] text-base font-black text-white transition group-hover:scale-105">
                ✋
              </span>
              <span className="text-lg font-extrabold tracking-wide text-white sm:text-xl">
                JARIMATIKA<span className="text-[#ffa500]">3D</span>
              </span>
            </a>

            {/* Clean Airy Public-First Navigation Links */}
            <nav className="hidden items-center gap-0.5 text-[12px] font-medium lg:flex">
              {navItems.map((item) => {
                const isActive = activeNav === item.id;
                return (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    onClick={() => handleNavClick(item.id)}
                    className={`rounded-full px-3 py-1.5 transition ${
                      isActive
                        ? 'bg-white/[0.08] text-[#ffa500]'
                        : 'text-[#f2f2f2] hover:bg-white/[0.04] hover:text-[#ffa500]'
                    }`}
                  >
                    {item.label}
                  </a>
                );
              })}
              <Link
                to="/learn"
                className="rounded-full px-3 py-1.5 text-[#f2f2f2] transition hover:bg-white/[0.06] hover:text-[#ffa500]"
              >
                Belajar 3D
              </Link>
              <Link
                to="/practice"
                className="rounded-full px-3 py-1.5 text-[#f2f2f2] transition hover:bg-white/[0.06] hover:text-[#ffa500]"
              >
                Latihan
              </Link>
              <Link
                to="/profile"
                className="rounded-full px-3 py-1.5 text-[#f2f2f2] transition hover:bg-white/[0.06] hover:text-[#ffa500]"
              >
                Progres
              </Link>
              <a
                href={`${baseUrl}school/`}
                className="rounded-full px-3 py-1.5 font-semibold text-[#5eead4] transition hover:bg-white/[0.05] hover:text-white"
              >
                SIM Sekolah
              </a>
              {user ? (
                <div className="ml-2 flex items-center gap-1.5">
                  <Link
                    to="/dashboard"
                    className="rounded-full bg-[#009988] px-3.5 py-1.5 font-semibold text-white transition hover:bg-[#d54ab6]"
                  >
                    Dashboard
                  </Link>
                  <button
                    type="button"
                    onClick={() => void supabase.auth.signOut()}
                    className="rounded-full px-3 py-1.5 text-neutral-300 transition hover:bg-white/[0.08] hover:text-white"
                  >
                    Keluar
                  </button>
                </div>
              ) : (
                <Link
                  to="/auth"
                  className="ml-2 rounded-full bg-white/[0.08] px-4 py-1.5 font-semibold text-white transition hover:bg-[#d54ab6]"
                >
                  Masuk / Daftar
                </Link>
              )}
            </nav>

            {/* Mobile Controls */}
            <div className="flex items-center gap-2 lg:hidden">
              {user ? (
                <Link
                  to="/dashboard"
                  className="rounded-full bg-[#009988] px-3 py-1.5 text-[11px] font-semibold text-white"
                >
                  Dashboard
                </Link>
              ) : (
                <Link
                  to="/learn"
                  className="rounded-full bg-white/[0.1] px-3 py-1.5 text-[11px] font-semibold text-white"
                >
                  Belajar 3D
                </Link>
              )}
              <button
                type="button"
                aria-label="Toggle Menu"
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="grid h-9 w-9 place-items-center rounded-full bg-[#d54ab6] text-white transition hover:bg-[#009988]"
              >
                <span className="text-base font-bold">{mobileMenuOpen ? '✕' : '☰'}</span>
              </button>
            </div>
          </div>

          {mobileMenuOpen && (
            <div className="border-t border-white/[0.07] px-4 py-3 lg:hidden">
              <div className="flex flex-col gap-1 text-xs font-medium">
                {navItems.map((item) => (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    onClick={() => handleNavClick(item.id)}
                    className={`rounded-xl px-3 py-2 ${
                      activeNav === item.id ? 'bg-white/[0.08] text-[#ffa500]' : 'text-[#f2f2f2]'
                    }`}
                  >
                    {item.label}
                  </a>
                ))}
                <Link
                  to="/learn"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl px-3 py-2 text-[#f2f2f2] hover:bg-white/[0.05]"
                >
                  Belajar 3D (Gratis Umum)
                </Link>
                <Link
                  to="/practice"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl px-3 py-2 text-[#f2f2f2] hover:bg-white/[0.05]"
                >
                  Latihan Kuis (Gratis Umum)
                </Link>
                <Link
                  to="/profile"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl px-3 py-2 text-[#f2f2f2] hover:bg-white/[0.05]"
                >
                  Progres &amp; Profil
                </Link>
                <div className="mt-2 grid grid-cols-2 gap-2 border-t border-white/[0.07] pt-3">
                  <a
                    href={`${baseUrl}school/`}
                    className="rounded-full bg-[#009988] px-3 py-2 text-center font-semibold text-white"
                  >
                    🏫 SIM Sekolah
                  </a>
                  {user ? (
                    <Link
                      to="/dashboard"
                      onClick={() => setMobileMenuOpen(false)}
                      className="rounded-full bg-[#d54ab6] px-3 py-2 text-center font-semibold text-white"
                    >
                      Dashboard Saya
                    </Link>
                  ) : (
                    <Link
                      to="/auth"
                      onClick={() => setMobileMenuOpen(false)}
                      className="rounded-full bg-[#d54ab6] px-3 py-2 text-center font-semibold text-white"
                    >
                      Masuk / Daftar
                    </Link>
                  )}
                </div>
              </div>
            </div>
          )}
        </header>
      </div>

      {/* ONETEL #home HERO BANNER: Full-Bleed Atmospheric Photo + Clean Editorial Focus */}
      <section
        id="top"
        className="relative -mt-20 flex min-h-[470px] items-center pt-28 pb-24 md:min-h-[520px] md:pt-32 md:pb-28"
        style={{
          backgroundImage: `linear-gradient(180deg, rgba(16, 16, 16, 0.56) 0%, rgba(16, 16, 16, 0.44) 48%, rgba(16, 16, 16, 0.88) 100%), url('${baseUrl}images/onetel-hero-bg.jpg')`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
        <div className="mx-auto w-full max-w-[1040px] px-4">
          <div className="mx-auto max-w-2xl md:ml-[28%] md:mr-0">
            {bannerSections.length > 0 && (
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/50 px-3.5 py-1 text-[11px] font-semibold text-[#ffa500] backdrop-blur">
                <span>📢 {bannerSections[0].title}</span>
                {bannerSections[0].body && <span className="text-neutral-200">— {bannerSections[0].body}</span>}
              </div>
            )}
            <p className="text-base font-medium tracking-wide text-white/90 sm:text-xl">
              {heroSection.subtitle || 'selamat datang di'}
            </p>
            <h1 className="mt-1.5 text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl">
              {heroSection.title}
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-[#e5e5e5] sm:text-base">
              {heroSection.body}
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link to={heroSection.cta_path || '/learn'} className="onetel-btn-magenta px-6 py-3">
                {heroSection.cta_label || 'Mulai Belajar Dasar Gratis'}
              </Link>
              <Link to="/practice" className="onetel-btn px-6 py-3">
                Coba Latihan Dasar
              </Link>
              <button
                type="button"
                onClick={() => playPersonaDemo('nara')}
                className="onetel-btn px-5 py-3"
              >
                {voiceState.playing ? '⏹️ Stop Suara' : '🎙️ Sapaan Kak Nara'}
              </button>
            </div>

            {voiceState.playing && voiceState.activeClause && (
              <div className="mt-4 border-l-4 border-[#009988] bg-[#191919]/95 px-4 py-2.5 text-xs text-white">
                🌿 <b className="text-[#5eead4]">Kak Nara:</b> “{voiceState.activeClause}”
              </div>
            )}
          </div>
        </div>
      </section>

      {/* SIGNATURE ONETEL OVERLAPPING TRICOLOR DIVIDER TRIO (#c14000 / #009988 / #ffa500) */}
      <section className="relative z-20 mx-auto -mt-14 max-w-[1040px] px-4">
        <div className="grid gap-6 md:grid-cols-3">
          <a
            href="#studio3d"
            onClick={() => handleNavClick('studio3d')}
            className="onetel-divider-card block bg-[#c14000] px-6 py-10 text-center text-white"
          >
            <div className="onetel-icon-ring text-3xl">🖐️</div>
            <h2 className="text-2xl font-bold tracking-tight text-white">Tangan 3D Responsif</h2>
            <p className="mt-3 text-xs leading-relaxed text-white/95">
              Model tangan kanan &amp; kiri proporsional di HP, tablet, &amp; laptop — lengkap
              dengan kontrol langkah &amp; jeda instan.
            </p>
          </a>

          <a
            href="#kurikulum"
            onClick={() => handleNavClick('kurikulum')}
            className="onetel-divider-card block bg-[#009988] px-6 py-10 text-center text-white"
          >
            <div className="onetel-icon-ring text-3xl">🧭</div>
            <h2 className="text-2xl font-bold tracking-tight text-white">Dari Dasar hingga Lanjut</h2>
            <p className="mt-3 text-xs leading-relaxed text-white/95">
              Coba pengenalan angka, tambah, kurang, dan perkalian 6–10 secara gratis, atau buka
              kurikulum lengkap di aplikasi akun.
            </p>
          </a>

          <a
            href={`${baseUrl}school/`}
            className="onetel-divider-card block bg-[#ffa500] px-6 py-10 text-center text-white"
          >
            <div className="onetel-icon-ring text-3xl">🏫</div>
            <h2 className="text-2xl font-bold tracking-tight text-white drop-shadow-sm">
              SIM Sekolah Terpadu
            </h2>
            <p className="mt-3 text-xs font-medium leading-relaxed text-white drop-shadow-sm">
              Portal terpisah <code>/school/</code> untuk sekolah mitra: Kop Surat &amp; NPSN,
              Kurikulum berjenjang, Master Data, KKM, &amp; Rapor A4.
            </p>
          </a>
        </div>
      </section>

      {/* ONETEL #about 50/50 SPLIT STUDIO BLOCK (#171717): Interactive Live 3D Hands + Editorial Story & Progress Bars */}
      <section id="studio3d" className="mx-auto max-w-[1040px] px-4 pt-12 pb-12">
        <div className="onetel-card grid overflow-hidden lg:grid-cols-2">
          {/* Left 50%: Interactive 3D Stage / Studio Photo Switch */}
          <div className="flex flex-col bg-[#121212]">
            <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-3 text-[11px]">
              <div className="flex gap-1.5 font-semibold">
                <button
                  type="button"
                  onClick={() => setStudioTab('3d')}
                  className={`rounded-full px-3 py-1 transition ${
                    studioTab === '3d' ? 'bg-[#009988] text-white' : 'text-[#9e9e9e] hover:text-white'
                  }`}
                >
                  Simulasi 3D
                </button>
                <button
                  type="button"
                  onClick={() => setStudioTab('photo')}
                  className={`rounded-full px-3 py-1 transition ${
                    studioTab === 'photo'
                      ? 'bg-[#d54ab6] text-white'
                      : 'text-[#9e9e9e] hover:text-white'
                  }`}
                >
                  Foto Studio
                </button>
              </div>
              <span className="font-semibold text-[#ffa500]">{demo.title}</span>
            </div>

            {studioTab === '3d' ? (
              <div className="flex flex-1 flex-col justify-between p-5">
                <div className="h-72 overflow-hidden rounded-xl bg-[#0a0a0a]">
                  <Scene3D
                    left={demo.customLeft ?? activeStep.left}
                    right={demo.customRight ?? activeStep.right}
                    leftLabel={labels.leftLabel}
                    rightLabel={labels.rightLabel}
                    leftTitle={demo.badge}
                    rightTitle="Putar 3D dengan mouse / sentuh"
                    leftHighlight={activeStep.highlight === 'left' || activeStep.highlight === 'both'}
                    rightHighlight={activeStep.highlight === 'right' || activeStep.highlight === 'both'}
                  />
                </div>
                <p className="mt-3 rounded-xl bg-white/[0.04] px-3.5 py-2.5 text-xs text-white">
                  💡{' '}
                  {activeStepIdx === demoSolution.steps.length - 1
                    ? demo.caption
                    : activeStep.text}
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {HERO_DEMOS.map((item, idx) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveDemoIdx(idx);
                        setStepIdx(null);
                      }}
                      className={`rounded-full px-3 py-1 text-[11px] font-medium transition ${
                        idx === activeDemoIdx
                          ? 'bg-[#009988] text-white'
                          : 'bg-white/[0.05] text-[#b8b8b8] hover:bg-white/[0.1] hover:text-white'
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
                      className="rounded-full bg-white/[0.07] px-3 py-1 font-medium text-white hover:bg-[#009988] disabled:opacity-40"
                    >
                      ← Langkah
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setStepIdx(Math.min(demoSolution.steps.length - 1, activeStepIdx + 1))
                      }
                      disabled={activeStepIdx >= demoSolution.steps.length - 1}
                      className="rounded-full bg-white/[0.07] px-3 py-1 font-medium text-white hover:bg-[#009988] disabled:opacity-40"
                    >
                      Langkah →
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="relative flex-1 min-h-[360px]">
                <img
                  src={`${baseUrl}images/onetel-studio-about.jpg`}
                  alt="Guru dan siswa belajar hitung jari 3D"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-5">
                  <span className="bg-[#d54ab6] px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-white">
                    Pendampingan Kelas &amp; Keluarga
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Right 50%: Onetel #about-des Editorial Narrative + Progress Bars */}
          <div className="flex flex-col justify-between p-7 sm:p-9">
            <div>
              <h2 className="text-2xl font-extrabold text-white sm:text-3xl">
                {spotlightSection.title}
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-[#a8a8a8]">
                {spotlightSection.body}
              </p>
              <p className="mt-3 text-sm leading-relaxed text-[#a8a8a8]">
                Semua topik diberi klasifikasi jujur agar siswa, orang tua, dan guru mengetahui mana
                Jarimatika kanonik Indonesia, metode jari teruji internasional, maupun alat peraga
                visual Kurikulum Merdeka.
              </p>

              {/* Onetel Flat 4px Progress Bars */}
              <div className="mt-6 space-y-3 text-xs">
                <div>
                  <div className="mb-1 flex justify-between font-bold text-white">
                    <span>Pengenalan Dasar Jarimatika (Website Umum)</span>
                    <span className="text-[#009988]">Gratis</span>
                  </div>
                  <div className="h-1 w-full bg-[#303030]">
                    <div className="h-1 w-full bg-[#009988]" />
                  </div>
                </div>
                <div>
                  <div className="mb-1 flex justify-between font-bold text-white">
                    <span>Kurikulum Lengkap 5 Jenjang &amp; AI Tutor (Akun)</span>
                    <span className="text-[#ffa500]">100%</span>
                  </div>
                  <div className="h-1 w-full bg-[#303030]">
                    <div className="h-1 w-full bg-[#ffa500]" />
                  </div>
                </div>
                <div>
                  <div className="mb-1 flex justify-between font-bold text-white">
                    <span>SIM Sekolah Kop Surat, KKM &amp; Rapor A4 (/school/)</span>
                    <span className="text-[#d54ab6]">Terpadu</span>
                  </div>
                  <div className="h-1 w-full bg-[#303030]">
                    <div className="h-1 w-full bg-[#d54ab6]" />
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-7 flex flex-wrap gap-3">
              <a
                href="#kurikulum"
                onClick={() => handleNavClick('kurikulum')}
                className="onetel-btn inline-block px-6 py-3"
              >
                Pelajari Lebih Lanjut
              </a>
              <a href={`${baseUrl}school/`} className="onetel-btn inline-block px-6 py-3">
                Portal SIM Sekolah
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* ONETEL #portfolio ASYMMETRIC 3 + 4 MOSAIC + LIVE LIGHTBOX */}
      <section id="galeri" className="mx-auto max-w-[1040px] px-4 py-12">
        <div className="mx-auto max-w-xl text-center">
          <h2 className="text-3xl font-extrabold text-white">Galeri Modul &amp; Pose 3D</h2>
          <p className="mt-3 text-xs leading-relaxed text-[#9a9a9a] sm:text-sm">
            Pilih kartu di bawah untuk membuka pratinjau tangan 3D interaktif beserta notasi rumus
            tiap jenjang pendidikan.
          </p>
        </div>

        {/* Sleek Tonal Asymmetric Gallery Container */}
        <div className="mt-8 overflow-hidden rounded-2xl border border-white/[0.06] bg-[#141414]">
          <div className="grid gap-px bg-white/[0.05] md:grid-cols-3">
            {galleryItems.filter((g) => g.row === 'top').map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setLightboxItem(item)}
                className="group flex min-h-[205px] flex-col justify-between bg-[#171717] p-6 text-left transition hover:bg-[#1f1f1f]"
              >
                <div className="flex items-center justify-between">
                  <span
                    className="rounded-full px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white"
                    style={{ backgroundColor: item.accent }}
                  >
                    {item.tag}
                  </span>
                  <span className="text-[11px] font-medium text-[#8e8e8e] group-hover:text-[#ffa500]">
                    Pratinjau 3D ↗
                  </span>
                </div>
                <div className="my-4">
                  <h3 className="text-lg font-bold text-white group-hover:text-[#ffa500]">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs text-[#9e9e9e]">{item.subtitle}</p>
                </div>
                <p className="font-mono text-xs text-[#5eead4]">{item.formula}</p>
              </button>
            ))}
          </div>

          <div className="grid gap-px border-t border-white/[0.05] bg-white/[0.05] sm:grid-cols-2 lg:grid-cols-4">
            {galleryItems.filter((g) => g.row === 'bottom').map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setLightboxItem(item)}
                className="group flex min-h-[175px] flex-col justify-between bg-[#151515] p-5 text-left transition hover:bg-[#1e1e1e]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white"
                    style={{ backgroundColor: item.accent }}
                  >
                    {item.tag}
                  </span>
                  <span className="text-xs font-medium text-[#777] group-hover:text-white">+</span>
                </div>
                <div className="my-3">
                  <h3 className="text-sm font-bold text-white group-hover:text-[#ffa500]">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-[11px] text-[#9e9e9e]">{item.subtitle}</p>
                </div>
                <p className="font-mono text-[11px] text-[#ffa500]">{item.formula}</p>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/learn" className="onetel-btn-magenta px-7 py-3">
            Coba Pengenalan Dasar 3D →
          </Link>
          <Link to="/practice" className="onetel-btn px-7 py-3">
            Latihan Dasar Umum
          </Link>
        </div>
      </section>

      {/* ONETEL #team PERSONA CARDS (border: 2px solid #303030, #d54ab6 titles) */}
      <section className="mx-auto max-w-[1040px] px-4 py-10">
        <h2 className="text-center text-3xl font-extrabold text-white">
          Tim AI &amp; Ekosistem Belajar
        </h2>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          <div className="onetel-card flex flex-col justify-between p-6">
            <div>
              <div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-white/[0.05] text-2xl">
                🌿
              </div>
              <h3 className="text-xl font-bold text-white">Kak Nara</h3>
              <h4 className="mt-0.5 text-xs font-semibold uppercase tracking-wider text-[#d54ab6]">
                Pendamping Lembut &amp; Sapaan
              </h4>
              <p className="mt-3 text-xs leading-relaxed text-[#a8a8a8]">
                Menyambut anak dengan namanya secara hangat saat aplikasi dibuka tanpa membombardir
                soal terlebih dahulu.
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
              <div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-white/[0.05] text-2xl">
                🖐️
              </div>
              <h3 className="text-xl font-bold text-white">Kak Raka</h3>
              <h4 className="mt-0.5 text-xs font-semibold uppercase tracking-wider text-[#d54ab6]">
                Pemandu Pose Jari 3D
              </h4>
              <p className="mt-3 text-xs leading-relaxed text-[#a8a8a8]">
                Membimbing urutan lipatan jari tangan kiri dan kanan selaras dengan narasi suara
                untuk berbagai metode berhitung.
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
              <div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-white/[0.05] text-2xl">
                🏫
              </div>
              <h3 className="text-xl font-bold text-white">SIM Sekolah</h3>
              <h4 className="mt-0.5 text-xs font-semibold uppercase tracking-wider text-[#d54ab6]">
                Operator, Guru &amp; Wali Murid
              </h4>
              <p className="mt-3 text-xs leading-relaxed text-[#a8a8a8]">
                Portal sekolah berlangganan di <code>/school/</code>: pengaturan Kop Surat, NPSN,
                KKM, alur kurikulum, dan cetak PDF A4.
              </p>
            </div>
            <a href={`${baseUrl}school/`} className="onetel-btn mt-5 block w-full py-2.5 text-center">
              Masuk Portal Sekolah →
            </a>
          </div>
        </div>
      </section>

      {/* RINGKASAN EKOSISTEM UMUM vs AKUN vs SEKOLAH (Umum & Ringkas — Tanpa Detail Kurikulum) */}
      <section id="kurikulum" className="mx-auto max-w-[1040px] px-4 py-12">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-2">
          <div>
            <span className="inline-block rounded-full bg-[#009988]/20 px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#5eead4]">
              Untuk Umum, Pelajar &amp; Sekolah
            </span>
            <h2 className="mt-3 text-3xl font-extrabold text-white">
              Gambaran Ekosistem Jarimatika 3D
            </h2>
            <p className="mt-2 max-w-2xl text-xs leading-relaxed text-[#a8a8a8] sm:text-sm">
              Website ini menampilkan pengenalan dasar yang bisa langsung dicoba siapa saja.
              Kurikulum lengkap lintas jenjang pendidikan serta fitur manajemen sekolah tersedia
              di dalam akun pengguna &amp; sekolah berlangganan.
            </p>
          </div>
          <Link to="/auth?mode=signup" className="onetel-btn-magenta px-5 py-2.5">
            Daftar / Masuk Akun →
          </Link>
        </div>

        <div className="mt-6 grid gap-5 md:grid-cols-3">
          {audienceCards.map((card) => (
            <div key={card.id} className="onetel-card flex flex-col justify-between p-6">
              <div>
                <div className="flex items-center gap-3">
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white/[0.05] text-2xl">
                    {card.emoji}
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-white">{card.title}</h3>
                    <p className="text-xs text-[#5eead4]">{card.badge}</p>
                  </div>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-[#b8b8b8]">{card.summary}</p>
              </div>
              <div className="mt-5 border-t border-white/[0.06] pt-3.5">
                {card.ctaTo.startsWith('#') ? (
                  <a
                    href={card.ctaTo}
                    onClick={() => handleNavClick('harga')}
                    className="text-xs font-semibold text-[#ffa500] hover:underline"
                  >
                    {card.ctaLabel}
                  </a>
                ) : card.ctaTo.includes('/school') ? (
                  <a
                    href={`${baseUrl}school/`}
                    className="text-xs font-semibold text-[#ffa500] hover:underline"
                  >
                    {card.ctaLabel}
                  </a>
                ) : (
                  <Link
                    to={card.ctaTo}
                    className="text-xs font-semibold text-[#ffa500] hover:underline"
                  >
                    {card.ctaLabel}
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* HIGHLIGHT EKOSISTEM AI & METODE TERVALIDASI */}
      <section id="brankas" className="mx-auto max-w-[1040px] px-4 py-10">
        <div className="onetel-card border-l-4 border-l-[#ffa500] p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="inline-block rounded-full bg-[#c14000]/25 px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#ffb38a]">
                💎 Ekosistem Aplikasi Penuh &amp; Portal Sekolah
              </span>
              <h2 className="mt-3 text-2xl font-extrabold text-white">
                Siap Melangkah dari Pengenalan Dasar ke Kurikulum Lengkap?
              </h2>
              <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-[#a8a8a8] sm:text-sm">
                Coba materi dasar Jarimatika secara gratis sekarang, atau masuk / berlangganan
                untuk membuka seluruh materi berjenjang, AI Tutor interaktif, riwayat nilai
                cloud, dan portal administrasi sekolah.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link to="/learn" className="onetel-btn px-5 py-3">
                Coba Belajar Dasar
              </Link>
              <Link to="/auth?mode=signup" className="onetel-btn-magenta px-5 py-3">
                Daftar / Masuk Akun →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* PAKET HARGA */}
      <section id="harga" className="mx-auto max-w-[1040px] px-4 py-12">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-2">
          <div>
            <span className="inline-block rounded-full bg-[#d54ab6]/20 px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#f3a6e1]">
              Paket Berlangganan Transparan
            </span>
            <h2 className="mt-3 text-3xl font-extrabold text-white">
              Pilih Paket Sekolah / Yayasan atau Akun Personal
            </h2>
          </div>
          <div className="flex rounded-full bg-white/[0.05] p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setPricingTab('school')}
              className={`rounded-full px-4 py-2 transition ${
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
              className={`rounded-full px-4 py-2 transition ${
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
                    <h3 className="text-lg font-bold text-white">{p.name}</h3>
                    <span className="rounded-full bg-white/[0.06] px-2.5 py-0.5 text-[10px] font-semibold uppercase text-[#5eead4]">
                      {p.education_level === 'all' ? 'PAUD–Umum' : p.education_level}
                    </span>
                  </div>
                  <p className="mt-3 text-2xl font-black text-[#ffa500]">{priceLabel}</p>
                  {p.min_seats > 1 && (
                    <p className="mt-1 text-[11px] text-[#9e9e9e]">
                      Kapasitas {p.min_seats}–{p.max_seats} akun siswa &amp; guru
                    </p>
                  )}
                  <ul className="mt-4 space-y-2 border-t border-white/[0.06] pt-4 text-xs text-[#d4d4d4]">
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

      {/* FAQ + ONETEL CONTACT FORM (#202020 flat inputs) */}
      <section id="kontak" className="mx-auto max-w-[1040px] px-4 py-12">
        <div className="grid gap-10 lg:grid-cols-[1.15fr_0.85fr]">
          <div>
            <h2 className="text-3xl font-extrabold text-white">Pertanyaan yang Sering Diajukan</h2>
            <div className="mt-6 space-y-3">
              {faqItems.map((item, idx) => {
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
                      <div className="border-t border-white/[0.06] bg-white/[0.02] px-5 py-4 text-xs leading-relaxed text-[#b8b8b8]">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="onetel-card p-6 sm:p-7">
            <h2 className="text-2xl font-extrabold text-white">Get in touch</h2>
            <p className="mt-1.5 text-xs text-[#9e9e9e]">
              Kirim pertanyaan untuk demo sekolah, faktur BOS, atau konsultasi aktivasi lisensi.
            </p>
            <form onSubmit={handleInquirySubmit} className="mt-5 space-y-3.5 text-xs">
              <input
                type="text"
                required
                value={inquiryName}
                onChange={(e) => setInquiryName(e.target.value)}
                placeholder="Nama lengkap / sekolah"
                className="w-full rounded-xl bg-white/[0.06] px-4 py-3.5 text-white placeholder-[#8e8e8e] outline-none transition focus:bg-white/[0.11]"
              />
              <input
                type="email"
                required
                value={inquiryEmail}
                onChange={(e) => setInquiryEmail(e.target.value)}
                placeholder="Email aktif"
                className="w-full rounded-xl bg-white/[0.06] px-4 py-3.5 text-white placeholder-[#8e8e8e] outline-none transition focus:bg-white/[0.11]"
              />
              <textarea
                rows={4}
                required
                value={inquiryMsg}
                onChange={(e) => setInquiryMsg(e.target.value)}
                placeholder="Pesan atau kebutuhan jumlah kursi"
                className="w-full rounded-xl bg-white/[0.06] px-4 py-3.5 text-white placeholder-[#8e8e8e] outline-none transition focus:bg-white/[0.11]"
              />
              <button
                type="submit"
                disabled={submittingLead}
                className="onetel-btn w-full py-3.5 disabled:opacity-60"
              >
                {submittingLead ? 'Mengirim…' : 'Kirim Pesan'}
              </button>
              {inquiryStatus && (
                <p className="rounded-xl border-l-4 border-[#009988] bg-white/[0.04] p-3 text-xs text-[#5eead4]">
                  {inquiryStatus}
                </p>
              )}
            </form>
          </div>
        </div>
      </section>

      {/* ONETEL 3-COLUMN #1c1c1c FOOTER + #303030 SQUARE TILE BAR */}
      <footer className="mt-8 border-t border-[#282828] bg-[#1c1c1c] pt-14 pb-10">
        <div className="mx-auto max-w-[1040px] px-4">
          <div className="grid gap-10 md:grid-cols-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-[#d54ab6] text-sm text-white">
                  ✋
                </span>
                <span className="text-lg font-extrabold tracking-wide text-white">
                  {footerContactSection?.title || 'JARIMATIKA 3D'}
                </span>
              </div>
              <p className="mt-4 text-xs leading-relaxed text-[#999999]">
                {footerContactSection?.body ||
                  'Platform pembelajaran matematika jari 3D Kurikulum Merdeka untuk PAUD, SD, SMP, SMA, Umum, serta Portal SIM Sekolah terintegrasi.'}
              </p>
              <div className="mt-4 space-y-1.5 text-xs text-[#b8b8b8]">
                <p>🏫 /school/ — Portal SIM Sekolah</p>
                <p>📧 {footerContactSection?.subtitle || 'hello@jarimatika3d.id'}</p>
                <p>🌐 jarimatika-3D · Kurikulum Merdeka</p>
              </div>
            </div>

            <div>
              <h3 className="text-base font-bold text-white">Useful Links</h3>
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
                    Portal Pengembang (Admin Only)
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-base font-bold text-white">Newsletter</h3>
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
                  className="w-full rounded-full border border-white/30 bg-transparent px-4 py-2.5 text-xs text-white placeholder-[#999999] outline-none transition hover:border-[#009988] focus:border-[#009988] focus:bg-white/[0.05]"
                />
                <button
                  type="submit"
                  disabled={submittingLead}
                  className="onetel-btn px-5 py-2 disabled:opacity-60"
                >
                  {submittingLead ? 'Menyimpan…' : 'Submit'}
                </button>
              </form>
              {newsletterStatus && (
                <p className="mt-2.5 text-[11px] text-[#5eead4]">{newsletterStatus}</p>
              )}
            </div>
          </div>

          <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-[#2a2a2a] pt-6 text-xs text-[#8e8e8e]">
            <div className="flex flex-wrap items-center gap-4">
              <p>Copyright © 2026 Jarimatika 3D</p>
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
                title="Portal Pengembang (Admin Only)"
                className="onetel-social-tile grid h-9 w-9 place-items-center text-sm"
              >
                🏢
              </a>
            </div>
          </div>
        </div>
      </footer>

      {/* INTERACTIVE 3D LIGHTBOX MODAL */}
      {lightboxItem && lightboxDemo && lightboxSolution && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
          onClick={() => setLightboxItem(null)}
        >
          <div
            className="onetel-card w-full max-w-2xl p-6 shadow-onetel"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] pb-4">
              <div>
                <span
                  className="inline-block rounded-full px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white"
                  style={{ backgroundColor: lightboxItem.accent }}
                >
                  {lightboxItem.tag}
                </span>
                <h3 className="mt-2 text-xl font-bold text-white">{lightboxItem.title}</h3>
                <p className="mt-0.5 text-xs text-[#9e9e9e]">{lightboxItem.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxItem(null)}
                className="grid h-8 w-8 place-items-center rounded-full bg-white/[0.08] text-sm font-bold text-white transition hover:bg-[#d54ab6]"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 h-64 overflow-hidden rounded-xl bg-[#0b0b0b]">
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

            <div className="mt-4 rounded-xl border-l-4 border-[#009988] bg-white/[0.04] p-4 text-xs">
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
                <Link to="/learn" className="onetel-btn-magenta px-5 py-2.5">
                  Coba Praktik Belajar 3D →
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
