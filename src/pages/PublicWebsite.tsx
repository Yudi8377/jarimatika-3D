import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Scene3D } from '../components/Scene3D';
import { useSession } from '../lib/auth';
import { supabase } from '../lib/supabaseClient';
import { getHandLabels, solve } from '../lib/jarimatika';
import { DEFAULT_PRICING_PLANS, fetchPricingPlans, type PricingPlan } from '../lib/pricing';
import {
  DEFAULT_WEBSITE_SECTIONS,
  fetchPublishedWebsiteSections,
  submitWebsiteInquiry,
  type WebsiteSection,
} from '../lib/websiteCms';
import { voiceDirector, type VoicePlaybackState } from '../lib/agents/voiceDirector';
import { PublicLiveHostWidget } from '../components/PublicLiveHostWidget';

interface Props {
  onOpenLegalModal?: (tab: 'privacy' | 'terms' | 'license') => void;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface GalleryItem {
  id: string;
  row: 'top' | 'bottom';
  tag: string;
  accent: string;
  title: string;
  subtitle: string;
  formula: string;
  description: string;
  ctaLabel: string;
  ctaTo: string;
}

const GENERAL_AUDIENCE_CARDS = [
  {
    id: 'pelajar-anak',
    emoji: '🎓',
    title: 'Pelajar & Anak (PAUD – SMA)',
    badge: 'Aplikasi Belajar Interaktif',
    summary:
      'Belajar konsep hitung jari 3D dengan suara ramah Kak Nara & panduan visual langkah demi langkah Kak Raka tepat sesuai jenjang pendidikan anak.',
    ctaLabel: 'Coba Trial 14 Hari →',
    ctaTo: '/auth?mode=signup',
  },
  {
    id: 'orang-tua-umum',
    emoji: '👪',
    title: 'Orang Tua & Pembelajar Umum',
    badge: 'Akun Mandiri & Keluarga',
    summary:
      'Akses seluruh materi berhitung cepat dari dasar hingga lanjutan, AI Tutor tanya soal bebas, serta laporan riwayat latihan anak lintas perangkat.',
    ctaLabel: 'Lihat Paket Personal →',
    ctaTo: '#harga',
  },
  {
    id: 'sim-sekolah',
    emoji: '🏫',
    title: 'Sekolah & Yayasan Mitra',
    badge: 'Edisi Manajemen Sekolah',
    summary:
      'Kelola ruang kelas, akun guru & wali murid, standar ketuntasan KKM sekolah, materi berjenjang sesuai paket, serta cetak rapor resmi berkop surat.',
    ctaLabel: 'Lihat Paket Sekolah →',
    ctaTo: '#harga',
  },
];

const GALLERY_SHOWCASE: GalleryItem[] = [
  {
    id: 'gallery-mul',
    row: 'top',
    tag: 'TEKNOLOGI 3D',
    accent: '#c14000',
    title: 'Perkalian & Hitung Jari 3D',
    subtitle: 'Visualisasi dua tangan anatomis ber-rig halus',
    formula: 'Tersedia Lengkap di Aplikasi User',
    description:
      'Trik ikonik Jarimatika untuk penjumlahan, pengurangan, pembagian, hingga perkalian puluhan diperagakan langsung oleh tangan 3D di dalam aplikasi.',
    ctaLabel: 'Coba Gratis 14 Hari di Aplikasi →',
    ctaTo: '/auth?mode=signup',
  },
  {
    id: 'gallery-count',
    row: 'top',
    tag: '5 JENJANG PENDIDIKAN',
    accent: '#009988',
    title: 'Kurikulum PAUD, SD, SMP, SMA & Umum',
    subtitle: 'Materi bertahap sesuai fase Kurikulum Merdeka',
    formula: 'Terbuka via Trial & Langganan',
    description:
      'Setiap akun otomatis fokus pada jenjang yang dipilih: mulai mengenal angka 1–100 di PAUD/SD, aljabar & bilangan bulat SMP, hingga trigonometri & kalkulus SMA.',
    ctaLabel: 'Coba Gratis 14 Hari di Aplikasi →',
    ctaTo: '/auth?mode=signup',
  },
  {
    id: 'gallery-add',
    row: 'top',
    tag: 'AI TUTOR BEBAS',
    accent: '#ffa500',
    title: 'Tanya Soal & Simulasi Otomatis',
    subtitle: 'Ketik soal matematika langsung di aplikasi',
    formula: 'Eksklusif di Aplikasi Jarimatika 3D',
    description:
      'Siswa dapat menuliskan pertanyaan soal secara bebas di AI Companion dan langsung menyaksikan peragaan jari 3D langkah demi langkah.',
    ctaLabel: 'Coba Gratis 14 Hari di Aplikasi →',
    ctaTo: '/auth?mode=signup',
  },
  {
    id: 'gallery-voice',
    row: 'bottom',
    tag: 'SUARA PEMANDU',
    accent: '#d54ab6',
    title: 'Panduan Suara Kak Nara & Kak Raka',
    subtitle: 'Narasi bahasa Indonesia alami selaras gerakan 3D',
    formula: 'Sapaan Nama · Tempo Nyaman',
    description:
      'Suara hangat yang menyapa nama siswa dan memandu gerakan tangan dengan pilihan tempo pelan, kalem, atau normal.',
    ctaLabel: 'Coba Gratis 14 Hari di Aplikasi →',
    ctaTo: '/auth?mode=signup',
  },
  {
    id: 'gallery-practice',
    row: 'bottom',
    tag: 'LATIHAN ADAPTIF',
    accent: '#009988',
    title: 'Kuis Interaktif & Diagnosis Kesalahan',
    subtitle: 'Pembahasan 3D otomatis setiap jawaban',
    formula: 'Fitur Aplikasi User',
    description:
      'Di dalam aplikasi, siswa dapat mengerjakan kuis interaktif dengan jari 3D, mendapatkan analisis kesalahan otomatis, dan trik cepat mengingat.',
    ctaLabel: 'Coba Gratis 14 Hari di Aplikasi →',
    ctaTo: '/auth?mode=signup',
  },
  {
    id: 'gallery-full',
    row: 'bottom',
    tag: 'PROGRES CLOUD',
    accent: '#c14000',
    title: 'Pantau Nilai & Akurasi Real-Time',
    subtitle: 'Tersimpan aman untuk siswa, orang tua & guru',
    formula: 'Sinkronisasi Lintas Perangkat',
    description:
      'Setiap latihan di aplikasi tercatat otomatis ke cloud agar perkembangan akurasi dan topik yang perlu pendampingan langsung terlihat.',
    ctaLabel: 'Coba Gratis 14 Hari di Aplikasi →',
    ctaTo: '/auth?mode=signup',
  },
  {
    id: 'gallery-sim',
    row: 'bottom',
    tag: 'EDISI SEKOLAH',
    accent: '#ffa500',
    title: 'Manajemen Kelas & Rapor PDF A4',
    subtitle: 'Khusus sekolah & yayasan mitra berlangganan',
    formula: 'Kelas · Guru · Rapor Resmi A4',
    description:
      'Portal terpadu bagi sekolah mitra untuk mengelola data siswa, guru, standar KKM, kop surat resmi, dan cetak rapor siswa.',
    ctaLabel: 'Lihat Paket Sekolah →',
    ctaTo: '#harga',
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
    q: 'Bagaimana cara mulai mencoba atau memakai Aplikasi Jarimatika 3D?',
    a: 'Website ini menampilkan informasi umum program, 1 pratinjau demo tangan 3D, dan pilihan paket. Untuk menggunakan seluruh studio belajar interaktif, latihan adaptif, AI Tutor, dan pelacakan progres, cukup daftar akun dan aktifkan Trial Gratis 14 Hari di dalam Aplikasi Jarimatika 3D.',
  },
  {
    q: 'Apakah sekolah bisa mencoba dulu sebelum berlangganan?',
    a: 'Ya! Tersedia paket Trial Sekolah gratis untuk 30 kursi serta paket Sekolah BOS-Friendly mulai Rp 7.500/kursi/bulan atau Paket Flat Rp 12 juta/tahun untuk 160 kursi (150 siswa + 10 guru). Hubungi tim kami melalui form kontak atau daftar akun sekolah untuk mulai uji coba.',
  },
];

function sanitizePublicPath(rawPath: string | undefined, fallback = '/auth?mode=signup'): string {
  const path = (rawPath || '').trim();
  if (!path) return fallback;
  if (path.startsWith('/learn') || path.startsWith('/practice') || path.startsWith('/profile')) {
    return '/auth?mode=signup';
  }
  if (path.startsWith('/school') || path.startsWith('/enterprise')) {
    return '#harga';
  }
  return path;
}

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
  const [studioTab, setStudioTab] = useState<'3d' | 'photo'>('3d');
  const [pricingTab, setPricingTab] = useState<'school' | 'personal'>('school');
  const [plans, setPlans] = useState<PricingPlan[]>(DEFAULT_PRICING_PLANS);
  const [cmsSections, setCmsSections] = useState<WebsiteSection[]>(DEFAULT_WEBSITE_SECTIONS);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [voiceState, setVoiceState] = useState<VoicePlaybackState>(() => voiceDirector.getState());

  // UI interactive states
  const [activeNav, setActiveNav] = useState<string>('top');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [lightboxItem, setLightboxItem] = useState<GalleryItem | null>(null);
  const [installPromptEvent, setInstallPromptEvent] = useState<BeforeInstallPromptEvent | null>(
    null,
  );
  const [showInstallTip, setShowInstallTip] = useState(false);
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

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPromptEvent(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);

    return () => {
      unsub();
      voiceDirector.stop();
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
    };
  }, []);

  // Single 3D Jarimatika Showcase Demo: Perkalian 7 × 8 = 56
  const singleDemoSolution = useMemo(() => solve('multiplication', 7, 8), []);
  const singleDemoStep = singleDemoSolution.steps[singleDemoSolution.steps.length - 1];
  const singleDemoLabels = useMemo(
    () =>
      getHandLabels(
        'multiplication',
        7,
        8,
        singleDemoStep,
        singleDemoSolution.steps.length - 1,
      ),
    [singleDemoStep, singleDemoSolution.steps.length],
  );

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
      ctaLabel: s.cta_label || 'Coba Trial 14 Hari →',
      ctaTo: sanitizePublicPath(s.cta_path, '/auth?mode=signup'),
    }));
  }, [cmsSections]);
  const galleryItems = useMemo(() => {
    const dbGal = cmsSections.filter((s) => s.section_type === 'gallery_item');
    if (!dbGal.length) return GALLERY_SHOWCASE;
    return dbGal.map((s) => {
      const isSchool = s.section_key === 'gallery-sim';
      return {
        id: s.section_key,
        row: s.metadata?.row === 'bottom' ? ('bottom' as const) : ('top' as const),
        tag: s.badge || 'FITUR APLIKASI',
        accent: s.accent_color || '#009988',
        title: s.title,
        subtitle: s.subtitle,
        formula: typeof s.metadata?.formula === 'string' ? s.metadata.formula : s.badge,
        description: s.body,
        ctaLabel: isSchool ? 'Lihat Paket Sekolah →' : s.cta_label || 'Coba Gratis 14 Hari di Aplikasi →',
        ctaTo: isSchool ? '#harga' : sanitizePublicPath(s.cta_path, '/auth?mode=signup'),
      };
    });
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
        ? 'Halo sahabat belajar! Aku Kak Nara dari Jarimatika 3D. Di dalam aplikasi nanti, kamu bisa berlatih matematika pelan dan tenang bersama gerakan tangan 3D nyata, mulai dari PAUD hingga SMA.'
        : 'Hai! Aku Kak Raka. Ayo kita lihat contoh perkalian tujuh kali delapan di tangan 3D. Lipat dua jari kiri untuk puluhan dua puluh, lipat tiga jari kanan untuk tiga puluh, lalu kalikan jari yang berdiri!';
    void voiceDirector.speakPlain(text, persona, { pace: 'calm', voiceMode: 'auto' });
  }

  function handleNavClick(id: string) {
    setActiveNav(id);
    setMobileMenuOpen(false);
  }

  async function handleInstallApp() {
    if (installPromptEvent) {
      await installPromptEvent.prompt();
      await installPromptEvent.userChoice;
      setInstallPromptEvent(null);
      return;
    }
    setShowInstallTip((v) => !v);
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
        `Permintaan demo/konsultasi dari ${inquiryName.trim()} (${inquiryEmail.trim()}) telah tersimpan! Tim kami segera menghubungi Anda.`,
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
    { id: 'studio3d', label: 'Demo 3D' },
    { id: 'kurikulum', label: 'Program' },
    { id: 'harga', label: 'Harga' },
    { id: 'kontak', label: 'Kontak' },
  ];

  const heroPrimaryCtaPath = sanitizePublicPath(heroSection.cta_path, '/auth?mode=signup');

  return (
    <div className="min-h-screen bg-[#101010] text-[#b8b8b8]">
      {/* ONETEL FLOATING GLASS NAVBAR (STRICTLY PUBLIC WEBSITE NAVIGATION) */}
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

            {/* Clean Public Showcase Navigation Links */}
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

              {user ? (
                <div className="ml-2 flex items-center gap-1.5">
                  <Link
                    to="/dashboard"
                    className="rounded-full bg-[#009988] px-4 py-1.5 font-semibold text-white transition hover:bg-[#d54ab6]"
                  >
                    Buka Aplikasi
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
                <div className="ml-2 flex items-center gap-1.5">
                  <Link
                    to="/auth"
                    className="rounded-full bg-white/[0.08] px-4 py-1.5 font-semibold text-white transition hover:bg-[#009988]"
                  >
                    Masuk Aplikasi
                  </Link>
                  <Link
                    to="/auth?mode=signup"
                    className="rounded-full bg-[#d54ab6] px-4 py-1.5 font-semibold text-white transition hover:bg-[#009988]"
                  >
                    Trial 14 Hari
                  </Link>
                </div>
              )}
            </nav>

            {/* Mobile Controls */}
            <div className="flex items-center gap-2 lg:hidden">
              {user ? (
                <Link
                  to="/dashboard"
                  className="rounded-full bg-[#009988] px-3 py-1.5 text-[11px] font-semibold text-white"
                >
                  Buka Aplikasi
                </Link>
              ) : (
                <Link
                  to="/auth?mode=signup"
                  className="rounded-full bg-[#d54ab6] px-3 py-1.5 text-[11px] font-semibold text-white"
                >
                  Trial 14 Hari
                </Link>
              )}
              <button
                type="button"
                aria-label="Toggle Menu"
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="grid h-9 w-9 place-items-center rounded-full bg-white/[0.1] text-white transition hover:bg-[#009988]"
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
                <div className="mt-2 grid grid-cols-2 gap-2 border-t border-white/[0.07] pt-3">
                  {user ? (
                    <>
                      <Link
                        to="/dashboard"
                        onClick={() => setMobileMenuOpen(false)}
                        className="rounded-full bg-[#009988] px-3 py-2 text-center font-semibold text-white"
                      >
                        Buka Aplikasi
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setMobileMenuOpen(false);
                          void supabase.auth.signOut();
                        }}
                        className="rounded-full bg-white/[0.08] px-3 py-2 text-center font-semibold text-neutral-200"
                      >
                        Keluar
                      </button>
                    </>
                  ) : (
                    <>
                      <Link
                        to="/auth"
                        onClick={() => setMobileMenuOpen(false)}
                        className="rounded-full bg-white/[0.1] px-3 py-2 text-center font-semibold text-white"
                      >
                        Masuk Aplikasi
                      </Link>
                      <Link
                        to="/auth?mode=signup"
                        onClick={() => setMobileMenuOpen(false)}
                        className="rounded-full bg-[#d54ab6] px-3 py-2 text-center font-semibold text-white"
                      >
                        Trial 14 Hari
                      </Link>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}
        </header>
      </div>

      {/* ONETEL #home HERO BANNER */}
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
                {bannerSections[0].body && (
                  <span className="text-neutral-200">— {bannerSections[0].body}</span>
                )}
              </div>
            )}
            <p className="text-base font-medium tracking-wide text-white/90 sm:text-xl">
              {heroSection.subtitle || 'PAUD · SD · SMP · SMA · Umum & Sekolah'}
            </p>
            <h1 className="mt-1.5 text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl">
              {heroSection.title}
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-[#e5e5e5] sm:text-base">
              {heroSection.body}
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link to={heroPrimaryCtaPath} className="onetel-btn-magenta px-6 py-3">
                {heroSection.cta_label || 'Daftar Trial Gratis 14 Hari'}
              </Link>
              <Link to={user ? '/dashboard' : '/auth'} className="onetel-btn px-6 py-3">
                {user ? 'Buka Aplikasi Saya' : 'Masuk Aplikasi User'}
              </Link>
              <a
                href="#harga"
                onClick={() => handleNavClick('harga')}
                className="onetel-btn px-5 py-3"
              >
                Lihat Paket Harga
              </a>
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

      {/* SIGNATURE ONETEL OVERLAPPING TRICOLOR DIVIDER TRIO */}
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
              Model tangan kanan &amp; kiri anatomis proporsional di HP, tablet, &amp; laptop —
              dengan gerakan ruas jari presisi.
            </p>
          </a>

          <a
            href="#kurikulum"
            onClick={() => handleNavClick('kurikulum')}
            className="onetel-divider-card block bg-[#009988] px-6 py-10 text-center text-white"
          >
            <div className="onetel-icon-ring text-3xl">🧭</div>
            <h2 className="text-2xl font-bold tracking-tight text-white">Kurikulum 5 Jenjang</h2>
            <p className="mt-3 text-xs leading-relaxed text-white/95">
              Materi terstruktur PAUD, SD, SMP, SMA, hingga Umum lengkap dengan AI Pendamping &amp;
              pelacakan progres di dalam Aplikasi User.
            </p>
          </a>

          <a
            href="#harga"
            onClick={() => handleNavClick('harga')}
            className="onetel-divider-card block bg-[#ffa500] px-6 py-10 text-center text-white"
          >
            <div className="onetel-icon-ring text-3xl">🏫</div>
            <h2 className="text-2xl font-bold tracking-tight text-white drop-shadow-sm">
              Edisi Sekolah Terpadu
            </h2>
            <p className="mt-3 text-xs font-medium leading-relaxed text-white drop-shadow-sm">
              Manajemen kelas khusus sekolah mitra: Kop Surat &amp; NPSN, Kurikulum berjenjang,
              Master Data, KKM, &amp; Cetak Rapor A4.
            </p>
          </a>
        </div>
      </section>

      {/* ONETEL #about 50/50 SPLIT: 1 SINGLE DEMO JARIMATIKA 3D BOX + EDITORIAL STORY */}
      <section id="studio3d" className="mx-auto max-w-[1040px] px-4 pt-12 pb-12">
        <div className="onetel-card grid overflow-hidden lg:grid-cols-2">
          {/* Left 50%: Strictly 1 Single Jarimatika 3D Demo Box */}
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
                  Demo 3D (7 × 8 = 56)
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
              <span className="font-semibold text-[#ffa500]">Pratinjau 3D Tunggal</span>
            </div>

            {studioTab === '3d' ? (
              <div className="flex flex-1 flex-col justify-between p-5">
                <div className="h-80 overflow-hidden rounded-xl bg-[#0a0a0a]">
                  <Scene3D
                    left={singleDemoStep.left}
                    right={singleDemoStep.right}
                    leftLabel={singleDemoLabels.leftLabel}
                    rightLabel={singleDemoLabels.rightLabel}
                    leftTitle="✋ Demo Jarimatika 3D · 7 × 8 = 56"
                    rightTitle="Putar tangan 3D dengan mouse / sentuh"
                    leftHighlight
                    rightHighlight
                  />
                </div>
                <div className="mt-3 rounded-xl bg-white/[0.04] px-3.5 py-3 text-xs leading-relaxed text-white">
                  💡 <b>Contoh Demo 3D (Perkalian 7 × 8 = 56):</b> Lipat jari puluhan (2+3=5 → 50) +
                  kalikan jari berdiri (3×2=6) = <b>56</b>. Putar tangan 3D secara bebas untuk melihat
                  kualitas model anatomis — puluhan topik &amp; latihan adaptif lengkap ada di dalam{' '}
                  <Link to="/auth?mode=signup" className="font-bold text-[#ffa500] hover:underline">
                    Aplikasi User
                  </Link>
                  .
                </div>
              </div>
            ) : (
              <div className="relative flex-1 min-h-[380px]">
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

          {/* Right 50%: Editorial Narrative + Value Bars */}
          <div className="flex flex-col justify-between p-7 sm:p-9">
            <div>
              <h2 className="text-2xl font-extrabold text-white sm:text-3xl">
                {spotlightSection.title}
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-[#a8a8a8]">
                {spotlightSection.body}
              </p>
              <p className="mt-3 text-sm leading-relaxed text-[#a8a8a8]">
                Semua topik di dalam aplikasi diberi klasifikasi jujur agar siswa, orang tua, dan
                guru mengetahui mana Jarimatika kanonik Indonesia, metode jari teruji internasional,
                maupun alat peraga visual Kurikulum Merdeka.
              </p>

              {/* Onetel Flat 4px Value Highlight Bars */}
              <div className="mt-6 space-y-3 text-xs">
                <div>
                  <div className="mb-1 flex justify-between font-bold text-white">
                    <span>Teknologi Tangan 3D &amp; Panduan Suara Alami</span>
                    <span className="text-[#009988]">Aplikasi User</span>
                  </div>
                  <div className="h-1 w-full bg-[#303030]">
                    <div className="h-1 w-full bg-[#009988]" />
                  </div>
                </div>
                <div>
                  <div className="mb-1 flex justify-between font-bold text-white">
                    <span>Kurikulum Lengkap 5 Jenjang &amp; AI Tutor</span>
                    <span className="text-[#ffa500]">Trial 14 Hari</span>
                  </div>
                  <div className="h-1 w-full bg-[#303030]">
                    <div className="h-1 w-full bg-[#ffa500]" />
                  </div>
                </div>
                <div>
                  <div className="mb-1 flex justify-between font-bold text-white">
                    <span>Manajemen Kelas Sekolah, KKM &amp; Rapor A4</span>
                    <span className="text-[#d54ab6]">Edisi Sekolah</span>
                  </div>
                  <div className="h-1 w-full bg-[#303030]">
                    <div className="h-1 w-full bg-[#d54ab6]" />
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/auth?mode=signup" className="onetel-btn-magenta inline-block px-6 py-3">
                🎁 Coba Trial 14 Hari →
              </Link>
              <a
                href="#harga"
                onClick={() => handleNavClick('harga')}
                className="onetel-btn inline-block px-6 py-3"
              >
                Lihat Paket &amp; Harga
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* GALERI FITUR & KEUNGGULAN APLIKASI */}
      <section id="galeri" className="mx-auto max-w-[1040px] px-4 py-12">
        <div className="mx-auto max-w-xl text-center">
          <h2 className="text-3xl font-extrabold text-white">Galeri Fitur &amp; Modul Aplikasi 3D</h2>
          <p className="mt-3 text-xs leading-relaxed text-[#9a9a9a] sm:text-sm">
            Pilih kartu di bawah untuk melihat gambaran lengkap fitur belajar interaktif yang
            tersedia setelah Anda masuk atau mengaktifkan Trial Gratis 14 Hari di Aplikasi User.
          </p>
        </div>

        {/* Sleek Tonal Asymmetric Gallery Container */}
        <div className="mt-8 overflow-hidden rounded-2xl border border-white/[0.06] bg-[#141414]">
          <div className="grid gap-px bg-white/[0.05] md:grid-cols-3">
            {galleryItems
              .filter((g) => g.row === 'top')
              .map((item) => (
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
                      Detail Fitur ↗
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
            {galleryItems
              .filter((g) => g.row === 'bottom')
              .map((item) => (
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
          <Link to="/auth?mode=signup" className="onetel-btn-magenta px-7 py-3">
            🎁 Daftar &amp; Coba Trial Gratis 14 Hari →
          </Link>
          <Link to={user ? '/dashboard' : '/auth'} className="onetel-btn px-7 py-3">
            {user ? 'Buka Aplikasi Saya' : '📲 Masuk Aplikasi User'}
          </Link>
        </div>
      </section>

      {/* ONETEL #team PERSONA CARDS */}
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
                untuk berbagai metode berhitung di dalam aplikasi.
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
              <h3 className="text-xl font-bold text-white">Edisi Sekolah</h3>
              <h4 className="mt-0.5 text-xs font-semibold uppercase tracking-wider text-[#d54ab6]">
                Operator, Guru &amp; Wali Murid
              </h4>
              <p className="mt-3 text-xs leading-relaxed text-[#a8a8a8]">
                Sistem manajemen pembelajaran lengkap untuk sekolah mitra: pengaturan Kop Surat,
                NPSN, KKM, alur kurikulum berjenjang, dan cetak Rapor PDF A4.
              </p>
            </div>
            <a
              href="#harga"
              onClick={() => handleNavClick('harga')}
              className="onetel-btn mt-5 block w-full py-2.5 text-center"
            >
              Lihat Paket Sekolah →
            </a>
          </div>
        </div>
      </section>

      {/* GAMBARAN EKOSISTEM PROGRAM */}
      <section id="kurikulum" className="mx-auto max-w-[1040px] px-4 py-12">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-2">
          <div>
            <span className="inline-block rounded-full bg-[#009988]/20 px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#5eead4]">
              Untuk Pelajar, Keluarga &amp; Sekolah
            </span>
            <h2 className="mt-3 text-3xl font-extrabold text-white">
              Dirancang untuk Setiap Kebutuhan Belajar
            </h2>
            <p className="mt-2 max-w-2xl text-xs leading-relaxed text-[#a8a8a8] sm:text-sm">
              Website ini menyajikan informasi umum agar Anda mengenal ekosistem Jarimatika 3D.
              Seluruh studio belajar 3D, latihan adaptif, AI Tutor, dan rapor progres tersedia
              lengkap di dalam Aplikasi Pengguna &amp; Sekolah berlangganan.
            </p>
          </div>
          <Link to="/auth?mode=signup" className="onetel-btn-magenta px-5 py-2.5">
            Daftar Trial 14 Hari →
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
                    onClick={() => handleNavClick(card.ctaTo.slice(1))}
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

      {/* CONVERSION & APP INSTALL CTA BANNER */}
      <section id="brankas" className="mx-auto max-w-[1040px] px-4 py-10">
        <div className="onetel-card border-l-4 border-l-[#ffa500] p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div className="max-w-2xl">
              <span className="inline-block rounded-full bg-[#c14000]/25 px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#ffb38a]">
                📲 Mulai Pakai Aplikasi Jarimatika 3D
              </span>
              <h2 className="mt-3 text-2xl font-extrabold text-white">
                Daftar Akun, Klaim Trial 14 Hari, &amp; Pasang di Perangkat Anda
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#a8a8a8] sm:text-sm">
                Setelah mendaftar, Anda dapat langsung mengaktifkan <b>Trial Gratis 14 Hari</b>{' '}
                untuk membuka seluruh studio belajar 3D, latihan soal adaptif, AI Tutor, dan
                pelacakan progres — baik langsung lewat browser maupun dipasang ke layar HP.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link to="/auth?mode=signup" className="onetel-btn-magenta px-5 py-3">
                🎁 Daftar Trial 14 Hari →
              </Link>
              <Link to={user ? '/dashboard' : '/auth'} className="onetel-btn px-5 py-3">
                {user ? 'Buka Aplikasi' : 'Masuk Aplikasi User'}
              </Link>
              <button
                type="button"
                onClick={handleInstallApp}
                className="rounded-full border border-white/15 bg-white/[0.05] px-5 py-3 text-xs font-semibold text-[#5eead4] transition hover:bg-white/[0.1]"
              >
                📲 Pasang ke Layar HP
              </button>
            </div>
          </div>

          {showInstallTip && (
            <div className="mt-4 rounded-xl border border-[#009988]/30 bg-[#009988]/10 px-4 py-3 text-xs text-neutral-200">
              <p className="font-bold text-[#5eead4]">Panduan Cepat Pasang Aplikasi ke Layar Utama:</p>
              <ul className="mt-1.5 space-y-1 text-[11px]">
                <li>
                  • <b>Android (Chrome):</b> Buka tombol menu <b>⋮</b> di pojok kanan atas → pilih{' '}
                  <b>Tambahkan ke layar utama / Instal aplikasi</b>.
                </li>
                <li>
                  • <b>iPhone / iPad (Safari):</b> Ketuk ikon <b>Bagikan (Share)</b> di bawah →
                  pilih <b>Tambah ke Layar Utama (Add to Home Screen)</b>.
                </li>
              </ul>
            </div>
          )}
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
                    {p.account_type === 'school' ? 'Daftar Paket Sekolah' : 'Daftar & Trial'}
                  </Link>
                  {p.account_type === 'school' && (
                    <a
                      href="#kontak"
                      onClick={() => handleNavClick('kontak')}
                      className="onetel-btn px-3.5 py-2.5 text-center"
                    >
                      Tanya Demo
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* FAQ + ONETEL CONTACT FORM */}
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
            <h2 className="text-2xl font-extrabold text-white">Hubungi Tim Kami</h2>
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

      {/* ONETEL 3-COLUMN #1c1c1c FOOTER (No Enterprise link; subtle school login in footer only) */}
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
                  'Platform pembelajaran matematika jari 3D Kurikulum Merdeka untuk PAUD, SD, SMP, SMA, Umum, serta manajemen kelas sekolah terintegrasi.'}
              </p>
              <div className="mt-4 space-y-1.5 text-xs text-[#b8b8b8]">
                <p>📧 {footerContactSection?.subtitle || 'hello@jarimatika3d.id'}</p>
                <p>🌐 Jarimatika 3D · Kurikulum Merdeka</p>
              </div>
            </div>

            <div>
              <h3 className="text-base font-bold text-white">Tautan Penting</h3>
              <ul className="mt-4 space-y-2 text-xs">
                <li>
                  <a href="#top" className="text-[#999999] transition hover:text-white">
                    Beranda Website
                  </a>
                </li>
                <li>
                  <a href="#studio3d" className="text-[#999999] transition hover:text-white">
                    Demo 3D &amp; Keunggulan
                  </a>
                </li>
                <li>
                  <a href="#harga" className="text-[#999999] transition hover:text-white">
                    Paket &amp; Harga Langganan
                  </a>
                </li>
                <li>
                  <Link to="/auth?mode=signup" className="text-[#f3a6e1] transition hover:text-white">
                    Daftar Trial Gratis 14 Hari
                  </Link>
                </li>
                <li>
                  <Link to="/auth" className="text-[#999999] transition hover:text-white">
                    Masuk Aplikasi User
                  </Link>
                </li>
                <li>
                  <a href={`${baseUrl}school/`} className="text-[#777777] transition hover:text-[#5eead4]">
                    Login Portal Sekolah Mitra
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
                title="Kembali ke Atas"
                className="onetel-social-tile grid h-9 w-9 place-items-center text-sm font-bold"
              >
                ↑
              </a>
              <Link
                to="/auth"
                title="Masuk Aplikasi User"
                className="onetel-social-tile grid h-9 w-9 place-items-center text-sm"
              >
                🔐
              </Link>
              <a
                href={`${baseUrl}school/`}
                title="Login Portal Sekolah Mitra"
                className="onetel-social-tile grid h-9 w-9 place-items-center text-sm"
              >
                🏫
              </a>
            </div>
          </div>
        </div>
      </footer>

      {/* FEATURE SHOWCASE LIGHTBOX MODAL (NO LEARNING ENGINE / NO /learn / NO /practice / NO /school/) */}
      {lightboxItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
          onClick={() => setLightboxItem(null)}
        >
          <div
            className="onetel-card w-full max-w-xl p-6 shadow-onetel"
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

            <div className="mt-5 rounded-2xl border border-white/[0.08] bg-gradient-to-br from-[#191919] to-[#111111] p-5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-mono font-bold text-[#ffa500]">{lightboxItem.formula}</span>
                <span className="rounded-full bg-[#009988]/20 px-2.5 py-0.5 text-[10px] font-semibold text-[#5eead4]">
                  Tersedia di Aplikasi
                </span>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[#e5e5e5]">
                {lightboxItem.description}
              </p>
              <div className="mt-4 grid gap-2 rounded-xl bg-black/30 p-3 text-[11px] text-[#b8b8b8] sm:grid-cols-2">
                <div>✓ Model tangan 3D real-time &amp; fallback 2D</div>
                <div>✓ Audio neural Kak Nara &amp; Kak Raka</div>
                <div>✓ Kurikulum terstruktur sesuai jenjang</div>
                <div>✓ Simpan progres otomatis ke cloud</div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setLightboxItem(null)}
                className="onetel-btn px-5 py-2.5"
              >
                Tutup
              </button>
              {lightboxItem.ctaTo.startsWith('#') ? (
                <a
                  href={lightboxItem.ctaTo}
                  onClick={() => {
                    setLightboxItem(null);
                    handleNavClick(lightboxItem.ctaTo.slice(1));
                  }}
                  className="onetel-btn-magenta px-5 py-2.5"
                >
                  {lightboxItem.ctaLabel}
                </a>
              ) : (
                <Link
                  to={lightboxItem.ctaTo}
                  onClick={() => setLightboxItem(null)}
                  className="onetel-btn-magenta px-5 py-2.5"
                >
                  {lightboxItem.ctaLabel}
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Floating Public Live Host AI Widget (Bridges Inquiries & Escalations to Enterprise) */}
      <PublicLiveHostWidget pricingPlans={plans} websiteSections={cmsSections} />
    </div>
  );
}
