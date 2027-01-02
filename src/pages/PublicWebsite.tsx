import { useEffect, useMemo, useState } from 'react';
import { DEFAULT_PRICING_PLANS, fetchPricingPlans, type PricingPlan } from '../lib/pricing';
import {
  DEFAULT_WEBSITE_SECTIONS,
  fetchPublishedWebsiteSections,
  submitWebsiteInquiry,
  type WebsiteSection,
} from '../lib/websiteCms';
import { voiceDirector, type VoicePlaybackState } from '../lib/agents/voiceDirector';
import { PublicLiveHostWidget } from '../components/PublicLiveHostWidget';
import {
  PixarMenuIcon,
  resolveAudiencePixarIcon,
  resolveGalleryPixarIcon,
  type PixarIconName,
} from '../components/PixarMenuIcon';
import { PublicInteractiveDemo3D } from '../components/PublicInteractiveDemo3D';

interface Props {
  onOpenLegalModal?: (tab: 'privacy' | 'terms' | 'license') => void;
}

interface GalleryItem {
  id: string;
  row: 'top' | 'bottom';
  tag: string;
  accent: string;
  icon: PixarIconName;
  title: string;
  subtitle: string;
  formula: string;
  description: string;
  ctaLabel: string;
  ctaTo: string;
}

const GENERAL_AUDIENCE_CARDS: Array<{
  id: string;
  icon: PixarIconName;
  title: string;
  badge: string;
  summary: string;
  ctaLabel: string;
  ctaTo: string;
}> = [
  {
    id: 'pelajar-anak',
    icon: 'student',
    title: 'Pelajar & Anak (PAUD – SMA)',
    badge: 'Aplikasi User (APK Khusus HP)',
    summary:
      'Belajar konsep hitung jari 3D dengan suara ramah Kak Nara & panduan visual langkah demi langkah Kak Raka di Aplikasi APK HP sesuai jenjang anak.',
    ctaLabel: 'Minta Installer APK →',
    ctaTo: '#kontak',
  },
  {
    id: 'orang-tua-umum',
    icon: 'family',
    title: 'Orang Tua & Pembelajar Umum',
    badge: 'Lisensi Mandiri & Keluarga (APK)',
    summary:
      'Dapatkan installer Aplikasi User (APK) sesuai kebutuhan keluarga, akses penuh AI Tutor tanya soal bebas, serta laporan akurasi belajar anak.',
    ctaLabel: 'Lihat Paket Personal →',
    ctaTo: '#harga',
  },
  {
    id: 'sim-sekolah',
    icon: 'school',
    title: 'Sekolah & Yayasan Mitra',
    badge: 'Dashboard Sekolah + Aplikasi User APK',
    summary:
      'Paket institusi terpadu mencakup Dashboard Manajemen Sekolah (kelas, guru, KKM, rapor kop surat A4) sekaligus installer Aplikasi User (APK) untuk siswa.',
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
    icon: 'demo3d',
    title: 'Perkalian & Hitung Jari 3D',
    subtitle: 'Visualisasi dua tangan anatomis ber-rig halus',
    formula: 'Tersedia di Aplikasi User (APK HP)',
    description:
      'Trik ikonik Jarimatika untuk penjumlahan, pengurangan, pembagian, hingga perkalian puluhan diperagakan langsung oleh tangan 3D di dalam Aplikasi User (APK HP).',
    ctaLabel: 'Minta Installer APK & Demo →',
    ctaTo: '#kontak',
  },
  {
    id: 'gallery-count',
    row: 'top',
    tag: '5 JENJANG PENDIDIKAN',
    accent: '#009988',
    icon: 'program',
    title: 'Kurikulum PAUD, SD, SMP, SMA & Umum',
    subtitle: 'Materi bertahap sesuai fase Kurikulum Merdeka',
    formula: 'Disesuaikan Kebutuhan Paket',
    description:
      'Setiap lisensi APK otomatis disesuaikan jenjang yang dibutuhkan: mulai mengenal angka 1–100 di PAUD/SD, aljabar SMP, hingga trigonometri & kalkulus SMA.',
    ctaLabel: 'Minta Installer APK & Demo →',
    ctaTo: '#kontak',
  },
  {
    id: 'gallery-add',
    row: 'top',
    tag: 'AI TUTOR BEBAS',
    accent: '#ffa500',
    icon: 'bulb',
    title: 'Tanya Soal & Simulasi Otomatis',
    subtitle: 'Ketik soal matematika langsung di Aplikasi APK',
    formula: 'Eksklusif di Aplikasi User (APK HP)',
    description:
      'Siswa dapat menuliskan pertanyaan soal secara bebas di AI Companion dan langsung menyaksikan peragaan jari 3D langkah demi langkah di HP.',
    ctaLabel: 'Minta Installer APK & Demo →',
    ctaTo: '#kontak',
  },
  {
    id: 'gallery-voice',
    row: 'bottom',
    tag: 'SUARA PEMANDU',
    accent: '#d54ab6',
    icon: 'speaker',
    title: 'Panduan Suara Kak Nara & Kak Raka',
    subtitle: 'Narasi bahasa Indonesia alami selaras gerakan 3D',
    formula: 'Sapaan Nama · Tempo Nyaman',
    description:
      'Suara hangat Kak Nara menyapa nama siswa dan suara tegas Kak Raka memandu gerakan tangan dengan pilihan tempo pelan, kalem, atau normal.',
    ctaLabel: 'Minta Installer APK & Demo →',
    ctaTo: '#kontak',
  },
  {
    id: 'gallery-practice',
    row: 'bottom',
    tag: 'LATIHAN ADAPTIF',
    accent: '#009988',
    icon: 'practice',
    title: 'Kuis Interaktif & Diagnosis Kesalahan',
    subtitle: 'Pembahasan 3D otomatis setiap jawaban',
    formula: 'Fitur Aplikasi User (APK HP)',
    description:
      'Di dalam Aplikasi APK HP, siswa dapat mengerjakan kuis interaktif dengan jari 3D, mendapatkan analisis kesalahan otomatis, dan trik cepat mengingat.',
    ctaLabel: 'Minta Installer APK & Demo →',
    ctaTo: '#kontak',
  },
  {
    id: 'gallery-full',
    row: 'bottom',
    tag: 'PROGRES CLOUD',
    accent: '#c14000',
    icon: 'progress',
    title: 'Pantau Nilai & Akurasi Real-Time',
    subtitle: 'Tersinkron ke Dashboard Sekolah & Orang Tua',
    formula: 'Sinkronisasi APK → Dashboard',
    description:
      'Setiap latihan di Aplikasi APK HP tercatat otomatis ke cloud agar perkembangan akurasi siswa tampil real-time di Dashboard Sekolah.',
    ctaLabel: 'Minta Installer APK & Demo →',
    ctaTo: '#kontak',
  },
  {
    id: 'gallery-sim',
    row: 'bottom',
    tag: 'PAKET SEKOLAH',
    accent: '#ffa500',
    icon: 'school',
    title: 'Dashboard Sekolah + Aplikasi APK + Rapor A4',
    subtitle: 'Paket lengkap untuk sekolah & yayasan mitra',
    formula: 'Dashboard Sekolah + APK User',
    description:
      'Klien sekolah mendapatkan Dashboard Sekolah terintegrasi (data siswa, guru, standar KKM, kop surat & rapor A4) bersama installer Aplikasi User (APK) untuk HP.',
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
    a: 'Saat anak masuk ke Aplikasi APK di HP, Kak Nara menyapa anak dengan namanya secara hangat terlebih dahulu (tidak langsung membombardir materi). Setelah anak siap, Kak Raka memandu pose jari 3D langkah demi langkah selaras antara gerakan tangan dan suara.',
  },
  {
    q: 'Bagaimana cara mendapatkan Aplikasi User Jarimatika 3D?',
    a: 'Website ini khusus menampilkan informasi umum program, 1 demo tangan 3D interaktif, dan pilihan paket. Aplikasi User hanya berbentuk installer APK khusus untuk HP agar pengalaman belajar anak optimal. Hubungi tim kami melalui formulir di bawah untuk memperoleh file installer APK sesuai kebutuhan Anda.',
  },
  {
    q: 'Apa saja yang didapatkan oleh klien Sekolah saat berlangganan atau uji coba?',
    a: 'Klien sekolah mendapatkan paket terpadu: Portal Dashboard Sekolah (manajemen kelas, guru, siswa, standar KKM, kop surat & cetak rapor PDF A4) sekaligus installer Aplikasi User (APK HP) untuk perangkat siswa & guru. Hubungi tim kami di form kontak untuk paket Trial Sekolah maupun pengadaan BOS.',
  },
];

function sanitizePublicPath(rawPath: string | undefined, fallback = '#kontak'): string {
  const path = (rawPath || '').trim();
  if (!path) return fallback;
  if (
    path.startsWith('/auth') ||
    path.startsWith('/login') ||
    path.startsWith('/dashboard') ||
    path.startsWith('/home') ||
    path.startsWith('/learn') ||
    path.startsWith('/practice') ||
    path.startsWith('/profile')
  ) {
    return '#kontak';
  }
  if (path.startsWith('/school') || path.startsWith('/enterprise')) {
    return '#harga';
  }
  return path;
}

function sanitizePublicCtaLabel(rawLabel: string | undefined, fallback = 'Minta Installer APK'): string {
  const lbl = (rawLabel || '').trim();
  if (!lbl) return fallback;
  if (/(masuk aplikasi|buka aplikasi|daftar trial|coba gratis.*aplikasi|coba trial)/i.test(lbl)) {
    return fallback;
  }
  return lbl;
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
      icon: resolveAudiencePixarIcon(
        typeof s.metadata?.iconName === 'string' ? s.metadata.iconName : s.section_key,
      ),
      title: s.title,
      badge: s.badge || s.subtitle,
      summary: s.body,
      ctaLabel: sanitizePublicCtaLabel(s.cta_label, 'Minta Installer APK →'),
      ctaTo: sanitizePublicPath(s.cta_path, '#kontak'),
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
        icon: resolveGalleryPixarIcon(s.section_key),
        title: s.title,
        subtitle: s.subtitle,
        formula: typeof s.metadata?.formula === 'string' ? s.metadata.formula : s.badge,
        description: s.body,
        ctaLabel: isSchool
          ? 'Lihat Paket Sekolah →'
          : sanitizePublicCtaLabel(s.cta_label, 'Minta Installer APK & Demo →'),
        ctaTo: isSchool ? '#harga' : sanitizePublicPath(s.cta_path, '#kontak'),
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
    if (voiceState.playing && voiceState.speaker === persona) {
      voiceDirector.stop();
      return;
    }
    const text =
      persona === 'nara'
        ? 'Halo sahabat belajar! Aku Kak Nara dari Jarimatika 3D. Di dalam aplikasi nanti, kamu bisa berlatih matematika pelan dan tenang bersama gerakan tangan 3D nyata, mulai dari PAUD hingga SMA.'
        : 'Hai! Aku Kak Raka. Ayo kita lihat contoh perkalian tujuh kali delapan di tangan 3D. Lipat dua jari kiri untuk puluhan dua puluh, lipat tiga jari kanan untuk tiga puluh, lalu kalikan jari yang berdiri menjadi lima puluh enam!';
    const studioClip =
      persona === 'nara' ? '/audio/nara-website-demo.mp3' : '/audio/raka-website-demo.mp3';
    void voiceDirector.speakPlain(text, persona, {
      pace: 'calm',
      voiceMode: 'auto',
      studioClip,
      preferStudioClip: true,
    });
  }

  function handleNavClick(id: string) {
    setActiveNav(id);
    setMobileMenuOpen(false);
  }

  function requestPackageOrInstaller(subject: string) {
    setInquiryStatus(null);
    setInquiryMsg(subject);
    handleNavClick('kontak');
    const el = document.getElementById('kontak');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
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
        message: 'Permintaan newsletter modul & info installer APK / paket sekolah',
      });
      setNewsletterStatus(
        `Terima kasih! Email ${em} telah tersimpan di database untuk pembaruan modul & informasi rilis.`,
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
        `Permintaan dari ${inquiryName.trim()} (${inquiryEmail.trim()}) telah tersimpan! Tim kami segera mengirimkan installer APK / rincian paket sesuai kebutuhan Anda.`,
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

  const navItems: Array<{ id: string; label: string; icon: PixarIconName }> = [
    { id: 'top', label: 'Beranda', icon: 'home' },
    { id: 'studio3d', label: 'Demo 3D', icon: 'demo3d' },
    { id: 'kurikulum', label: 'Program', icon: 'program' },
    { id: 'harga', label: 'Harga', icon: 'price' },
    { id: 'kontak', label: 'Kontak', icon: 'contact' },
  ];

  const heroPrimaryCtaPath = sanitizePublicPath(heroSection.cta_path, '#kontak');
  const heroPrimaryCtaLabel = sanitizePublicCtaLabel(
    heroSection.cta_label,
    'Minta Installer APK & Trial',
  );

  return (
    <div className="min-h-screen bg-[#101010] text-[#b8b8b8]">
      {/* ONETEL FLOATING GLASS NAVBAR (STRICTLY PUBLIC WEBSITE — ZERO USER APP LINKS) */}
      <div className="sticky top-0 z-40 px-3 pt-4 sm:px-6">
        <header className="onetel-navbar mx-auto max-w-[1040px]">
          <div className="flex items-center justify-between gap-2 px-4 py-2 sm:px-6">
            <a
              href="#top"
              onClick={() => handleNavClick('top')}
              className="group flex shrink-0 items-center gap-2 py-1"
            >
              <PixarMenuIcon name="demo3d" size={32} className="rounded-full" alt="Jarimatika 3D" />
              <span className="text-lg font-extrabold tracking-wide text-white sm:text-xl">
                JARIMATIKA<span className="text-[#ffa500]">3D</span>
              </span>
            </a>

            {/* Clean Public Showcase Navigation Links with 3D Pixar Menu Icons */}
            <nav className="hidden items-center gap-1 text-[12px] font-semibold lg:flex">
              {navItems.map((item) => {
                const isActive = activeNav === item.id;
                return (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    onClick={() => handleNavClick(item.id)}
                    className={`group flex items-center gap-2 rounded-full px-3 py-1.5 transition ${
                      isActive
                        ? 'bg-white/[0.09] text-[#ffa500]'
                        : 'text-[#f2f2f2] hover:bg-white/[0.05] hover:text-[#ffa500]'
                    }`}
                  >
                    <PixarMenuIcon name={item.icon} size={22} />
                    <span>{item.label}</span>
                  </a>
                );
              })}

              <button
                type="button"
                onClick={() =>
                  requestPackageOrInstaller(
                    'Halo tim Jarimatika 3D, saya ingin meminta installer Aplikasi User (APK HP) serta informasi paket kebutuhan belajar.',
                  )
                }
                className="group ml-2 flex items-center gap-2 rounded-full bg-[#d54ab6] px-4 py-1.5 font-semibold text-white transition hover:bg-[#009988]"
              >
                <PixarMenuIcon name="apk" size={20} />
                <span>Dapatkan Installer APK</span>
              </button>
            </nav>

            {/* Mobile Controls */}
            <div className="flex items-center gap-2 lg:hidden">
              <button
                type="button"
                onClick={() =>
                  requestPackageOrInstaller(
                    'Halo tim Jarimatika 3D, saya ingin meminta installer Aplikasi User (APK HP) sesuai kebutuhan kami.',
                  )
                }
                className="flex items-center gap-1.5 rounded-full bg-[#d54ab6] px-3 py-1.5 text-[11px] font-semibold text-white"
              >
                <PixarMenuIcon name="apk" size={18} />
                <span>Installer APK</span>
              </button>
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
                    className={`group flex items-center gap-2.5 rounded-xl px-3 py-2 ${
                      activeNav === item.id ? 'bg-white/[0.08] text-[#ffa500]' : 'text-[#f2f2f2]'
                    }`}
                  >
                    <PixarMenuIcon name={item.icon} size={22} />
                    <span>{item.label}</span>
                  </a>
                ))}
                <div className="mt-2 border-t border-white/[0.07] pt-3">
                  <button
                    type="button"
                    onClick={() =>
                      requestPackageOrInstaller(
                        'Halo tim Jarimatika 3D, saya ingin meminta installer Aplikasi User (APK HP) sesuai kebutuhan kami.',
                      )
                    }
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-[#d54ab6] px-4 py-2.5 text-center font-semibold text-white"
                  >
                    <PixarMenuIcon name="apk" size={18} />
                    <span>Dapatkan Installer APK</span>
                  </button>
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
                <PixarMenuIcon name="speaker" size={16} className="rounded-full" />
                <span>{bannerSections[0].title}</span>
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
              <a
                href={heroPrimaryCtaPath}
                onClick={(e) => {
                  if (heroPrimaryCtaPath === '#kontak') {
                    e.preventDefault();
                    requestPackageOrInstaller(
                      'Halo tim Jarimatika 3D, saya ingin meminta installer Aplikasi User (APK HP) dan informasi paket sesuai kebutuhan.',
                    );
                  } else {
                    handleNavClick(heroPrimaryCtaPath.replace(/^#/, ''));
                  }
                }}
                className="onetel-btn-magenta group inline-flex items-center gap-2 px-6 py-3"
              >
                <PixarMenuIcon name="apk" size={18} className="rounded-full" />
                <span>{heroPrimaryCtaLabel}</span>
              </a>
              <a
                href="#harga"
                onClick={() => handleNavClick('harga')}
                className="onetel-btn group inline-flex items-center gap-2 px-5 py-3"
              >
                <PixarMenuIcon name="price" size={18} className="rounded-full" />
                <span>Lihat Paket Harga</span>
              </a>
              <button
                type="button"
                onClick={() => playPersonaDemo('nara')}
                className="onetel-btn group inline-flex items-center gap-2 px-5 py-3"
              >
                <PixarMenuIcon name="nara" size={18} className="rounded-full" />
                <span>
                  {voiceState.playing && voiceState.speaker === 'nara'
                    ? 'Stop Kak Nara'
                    : 'Sapaan Kak Nara'}
                </span>
              </button>
            </div>

            {voiceState.playing && voiceState.activeClause && (
              <div className="mt-4 flex items-center gap-2.5 border-l-4 border-[#009988] bg-[#191919]/95 px-4 py-2.5 text-xs text-white">
                <PixarMenuIcon
                  name={voiceState.speaker === 'raka' ? 'raka' : 'nara'}
                  size={24}
                  className="rounded-full"
                />
                <span>
                  <b className="text-[#5eead4]">
                    {voiceState.speaker === 'raka' ? 'Kak Raka' : 'Kak Nara'}
                  </b>{' '}
                  {voiceState.engineLabel ? (
                    <span className="text-[10px] text-[#9e9e9e]">({voiceState.engineLabel})</span>
                  ) : null}
                  : “{voiceState.activeClause}”
                </span>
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
            className="onetel-divider-card group block bg-[#c14000] px-6 py-10 text-center text-white"
          >
            <div className="onetel-icon-ring">
              <PixarMenuIcon name="demo3d" size={48} className="rounded-full border-0" />
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-white">Tangan 3D Interaktif</h2>
            <p className="mt-3 text-xs leading-relaxed text-white/95">
              Model tangan kanan &amp; kiri anatomis yang dapat disentuh langsung tiap jarinya di dalam
              Aplikasi User (APK HP).
            </p>
          </a>

          <a
            href="#kurikulum"
            onClick={() => handleNavClick('kurikulum')}
            className="onetel-divider-card group block bg-[#009988] px-6 py-10 text-center text-white"
          >
            <div className="onetel-icon-ring">
              <PixarMenuIcon name="program" size={48} className="rounded-full border-0" />
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-white">Kurikulum 5 Jenjang</h2>
            <p className="mt-3 text-xs leading-relaxed text-white/95">
              Materi terstruktur PAUD, SD, SMP, SMA, hingga Umum lengkap dengan AI Pendamping &amp;
              audio studio sesuai jenjang paket.
            </p>
          </a>

          <a
            href="#harga"
            onClick={() => handleNavClick('harga')}
            className="onetel-divider-card group block bg-[#ffa500] px-6 py-10 text-center text-white"
          >
            <div className="onetel-icon-ring">
              <PixarMenuIcon name="school" size={48} className="rounded-full border-0" />
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-white drop-shadow-sm">
              Dashboard Sekolah + APK
            </h2>
            <p className="mt-3 text-xs font-medium leading-relaxed text-white drop-shadow-sm">
              Paket lengkap untuk klien sekolah: Dashboard Manajemen Kelas, NPSN, KKM, Cetak Rapor A4,
              plus installer Aplikasi User (APK).
            </p>
          </a>
        </div>
      </section>

      {/* ONETEL #about 50/50 SPLIT: 1 SINGLE INTERACTIVE DEMO JARIMATIKA 3D BOX + EDITORIAL STORY */}
      <section id="studio3d" className="mx-auto max-w-[1040px] px-4 pt-12 pb-12">
        <div className="onetel-card grid overflow-hidden lg:grid-cols-2">
          {/* Left 50%: Interactive Jarimatika 3D Demo Box */}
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
                  Demo 3D Interaktif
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
              <span className="font-semibold text-[#ffa500]">Sentuh &amp; Putar 3D</span>
            </div>

            {studioTab === '3d' ? (
              <PublicInteractiveDemo3D />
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
                Semua topik di dalam Aplikasi User (APK HP) diberi klasifikasi jujur agar siswa,
                orang tua, dan guru mengetahui mana Jarimatika kanonik Indonesia, metode jari teruji
                internasional, maupun alat peraga visual Kurikulum Merdeka.
              </p>

              {/* Onetel Flat 4px Value Highlight Bars */}
              <div className="mt-6 space-y-3 text-xs">
                <div>
                  <div className="mb-1 flex justify-between font-bold text-white">
                    <span>Teknologi Tangan 3D &amp; Panduan Suara Alami</span>
                    <span className="text-[#009988]">Aplikasi APK HP</span>
                  </div>
                  <div className="h-1 w-full bg-[#303030]">
                    <div className="h-1 w-full bg-[#009988]" />
                  </div>
                </div>
                <div>
                  <div className="mb-1 flex justify-between font-bold text-white">
                    <span>Kurikulum Lengkap 5 Jenjang &amp; AI Tutor</span>
                    <span className="text-[#ffa500]">Sesuai Kebutuhan</span>
                  </div>
                  <div className="h-1 w-full bg-[#303030]">
                    <div className="h-1 w-full bg-[#ffa500]" />
                  </div>
                </div>
                <div>
                  <div className="mb-1 flex justify-between font-bold text-white">
                    <span>Bundling Dashboard Sekolah, KKM &amp; Rapor A4</span>
                    <span className="text-[#d54ab6]">Dashboard + APK</span>
                  </div>
                  <div className="h-1 w-full bg-[#303030]">
                    <div className="h-1 w-full bg-[#d54ab6]" />
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-7 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() =>
                  requestPackageOrInstaller(
                    'Halo tim Jarimatika 3D, saya ingin meminta installer Aplikasi User (APK HP) dan info demo lengkap.',
                  )
                }
                className="onetel-btn-magenta group inline-flex items-center gap-2 px-6 py-3"
              >
                <PixarMenuIcon name="apk" size={18} className="rounded-full" />
                <span>Minta Installer APK →</span>
              </button>
              <a
                href="#harga"
                onClick={() => handleNavClick('harga')}
                className="onetel-btn group inline-flex items-center gap-2 px-6 py-3"
              >
                <PixarMenuIcon name="price" size={18} className="rounded-full" />
                <span>Lihat Paket &amp; Harga</span>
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
            Pilih kartu di bawah untuk melihat gambaran lengkap fitur belajar interaktif yang hadir
            di dalam Aplikasi User (APK HP) maupun paket Dashboard Sekolah mitra.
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
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <PixarMenuIcon name={item.icon} size={28} className="rounded-lg" />
                      <span
                        className="rounded-full px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white"
                        style={{ backgroundColor: item.accent }}
                      >
                        {item.tag}
                      </span>
                    </div>
                    <span className="text-[11px] font-medium text-[#8e8e8e] group-hover:text-[#ffa500]">
                      Detail ↗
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
                    <div className="flex items-center gap-2">
                      <PixarMenuIcon name={item.icon} size={24} className="rounded-md" />
                      <span
                        className="rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white"
                        style={{ backgroundColor: item.accent }}
                      >
                        {item.tag}
                      </span>
                    </div>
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
          <button
            type="button"
            onClick={() =>
              requestPackageOrInstaller(
                'Halo tim Jarimatika 3D, saya tertarik meminta installer Aplikasi User (APK HP) sesuai kebutuhan kami.',
              )
            }
            className="onetel-btn-magenta group inline-flex items-center gap-2 px-7 py-3"
          >
            <PixarMenuIcon name="apk" size={18} className="rounded-full" />
            <span>Minta Installer APK &amp; Konsultasi →</span>
          </button>
          <a
            href="#harga"
            onClick={() => handleNavClick('harga')}
            className="onetel-btn group inline-flex items-center gap-2 px-7 py-3"
          >
            <PixarMenuIcon name="price" size={18} className="rounded-full" />
            <span>Lihat Paket Sekolah &amp; Personal</span>
          </a>
        </div>
      </section>

      {/* ONETEL #team PERSONA CARDS (ALL 3D PIXAR CHARACTER ICONS) */}
      <section className="mx-auto max-w-[1040px] px-4 py-10">
        <h2 className="text-center text-3xl font-extrabold text-white">
          Tim AI &amp; Ekosistem Belajar
        </h2>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          <div className="onetel-card group flex flex-col justify-between p-6">
            <div>
              <div className="mb-4">
                <PixarMenuIcon name="nara" size={56} className="rounded-2xl" alt="Kak Nara" />
              </div>
              <h3 className="text-xl font-bold text-white">Kak Nara</h3>
              <h4 className="mt-0.5 text-xs font-semibold uppercase tracking-wider text-[#d54ab6]">
                Pendamping Lembut &amp; Sapaan
              </h4>
              <p className="mt-3 text-xs leading-relaxed text-[#a8a8a8]">
                Menyambut anak dengan namanya secara hangat saat Aplikasi APK dibuka tanpa
                membombardir soal terlebih dahulu.
              </p>
            </div>
            <button
              type="button"
              onClick={() => playPersonaDemo('nara')}
              className="onetel-btn mt-5 inline-flex w-full items-center justify-center gap-2 py-2.5 text-center"
            >
              <PixarMenuIcon name="speaker" size={18} className="rounded-full" />
              <span>
                {voiceState.playing && voiceState.speaker === 'nara'
                  ? 'Stop Suara Kak Nara'
                  : 'Dengar Kak Nara'}
              </span>
            </button>
          </div>

          <div className="onetel-card group flex flex-col justify-between p-6">
            <div>
              <div className="mb-4">
                <PixarMenuIcon name="raka" size={56} className="rounded-2xl" alt="Kak Raka" />
              </div>
              <h3 className="text-xl font-bold text-white">Kak Raka</h3>
              <h4 className="mt-0.5 text-xs font-semibold uppercase tracking-wider text-[#d54ab6]">
                Pemandu Pose Jari 3D
              </h4>
              <p className="mt-3 text-xs leading-relaxed text-[#a8a8a8]">
                Membimbing urutan lipatan jari tangan kiri dan kanan selaras dengan narasi suara
                untuk berbagai metode berhitung di dalam Aplikasi APK.
              </p>
            </div>
            <button
              type="button"
              onClick={() => playPersonaDemo('raka')}
              className="onetel-btn mt-5 inline-flex w-full items-center justify-center gap-2 py-2.5 text-center"
            >
              <PixarMenuIcon name="speaker" size={18} className="rounded-full" />
              <span>
                {voiceState.playing && voiceState.speaker === 'raka'
                  ? 'Stop Suara Kak Raka'
                  : 'Dengar Kak Raka'}
              </span>
            </button>
          </div>

          <div className="onetel-card group flex flex-col justify-between p-6">
            <div>
              <div className="mb-4">
                <PixarMenuIcon name="school" size={56} className="rounded-2xl" alt="Edisi Sekolah" />
              </div>
              <h3 className="text-xl font-bold text-white">Paket Sekolah</h3>
              <h4 className="mt-0.5 text-xs font-semibold uppercase tracking-wider text-[#d54ab6]">
                Dashboard Sekolah + APK User
              </h4>
              <p className="mt-3 text-xs leading-relaxed text-[#a8a8a8]">
                Untuk klien sekolah tersedia bundling Portal Dashboard Sekolah (Kop Surat, NPSN,
                KKM, alur kurikulum, Cetak Rapor PDF A4) plus installer Aplikasi User (APK).
              </p>
            </div>
            <a
              href="#harga"
              onClick={() => handleNavClick('harga')}
              className="onetel-btn mt-5 inline-flex w-full items-center justify-center gap-2 py-2.5 text-center"
            >
              <PixarMenuIcon name="price" size={18} className="rounded-full" />
              <span>Lihat Paket Sekolah →</span>
            </a>
          </div>
        </div>
      </section>

      {/* GAMBARAN EKOSISTEM PROGRAM */}
      <section id="kurikulum" className="mx-auto max-w-[1040px] px-4 py-12">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-2">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-[#009988]/20 px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#5eead4]">
              <PixarMenuIcon name="program" size={16} className="rounded-full" />
              <span>Untuk Pelajar, Keluarga &amp; Sekolah</span>
            </span>
            <h2 className="mt-3 text-3xl font-extrabold text-white">
              Dirancang untuk Setiap Kebutuhan Belajar
            </h2>
            <p className="mt-2 max-w-2xl text-xs leading-relaxed text-[#a8a8a8] sm:text-sm">
              Website ini menyajikan informasi umum agar Anda mengenal ekosistem Jarimatika 3D.
              Aplikasi belajar utama berbentuk <b>installer APK khusus HP</b> yang dikirimkan sesuai
              kebutuhan Anda, termasuk paket <b>Dashboard Sekolah + APK</b> untuk institusi.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              requestPackageOrInstaller(
                'Halo tim Jarimatika 3D, saya ingin meminta installer Aplikasi User (APK HP) dan info paket.',
              )
            }
            className="onetel-btn-magenta inline-flex items-center gap-2 px-5 py-2.5"
          >
            <PixarMenuIcon name="apk" size={18} className="rounded-full" />
            <span>Minta Installer APK →</span>
          </button>
        </div>

        <div className="mt-6 grid gap-5 md:grid-cols-3">
          {audienceCards.map((card) => (
            <div key={card.id} className="onetel-card group flex flex-col justify-between p-6">
              <div>
                <div className="flex items-center gap-3">
                  <PixarMenuIcon name={card.icon} size={46} className="rounded-2xl" />
                  <div>
                    <h3 className="text-base font-bold text-white">{card.title}</h3>
                    <p className="text-xs text-[#5eead4]">{card.badge}</p>
                  </div>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-[#b8b8b8]">{card.summary}</p>
              </div>
              <div className="mt-5 border-t border-white/[0.06] pt-3.5">
                {card.ctaTo === '#kontak' ? (
                  <button
                    type="button"
                    onClick={() =>
                      requestPackageOrInstaller(
                        `Halo tim Jarimatika 3D, saya ingin meminta installer Aplikasi User (APK HP) untuk kategori: ${card.title}.`,
                      )
                    }
                    className="text-xs font-semibold text-[#ffa500] hover:underline"
                  >
                    {card.ctaLabel}
                  </button>
                ) : (
                  <a
                    href={card.ctaTo}
                    onClick={() => handleNavClick(card.ctaTo.replace(/^#/, ''))}
                    className="text-xs font-semibold text-[#ffa500] hover:underline"
                  >
                    {card.ctaLabel}
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* DISTRIBUSI RESMI INSTALLER APK & PAKET BUNDLING SEKOLAH */}
      <section id="brankas" className="mx-auto max-w-[1040px] px-4 py-10">
        <div className="onetel-card border-l-4 border-l-[#ffa500] p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full bg-[#c14000]/25 px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#ffb38a]">
                <PixarMenuIcon name="apk" size={18} className="rounded-full" />
                <span>Distribusi Resmi Aplikasi Mobile (APK HP)</span>
              </span>
              <h2 className="mt-3 text-2xl font-extrabold text-white">
                Aplikasi User Khusus HP (APK) — Dikirim Sesuai Kebutuhan Anda
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#a8a8a8] sm:text-sm">
                Aplikasi belajar Jarimatika 3D hanya beroperasi sebagai <b>aplikasi mobile (APK)</b>{' '}
                di HP—bukan aplikasi browser di website. Setelah konsultasi atau aktivasi, tim kami
                langsung mengirimkan file <b>installer APK</b> yang disesuaikan kebutuhan Anda:{' '}
                <b>Lisensi Personal/Keluarga</b> (APK HP) maupun paket bundling{' '}
                <b>Dashboard Sekolah Web + Aplikasi User APK</b> untuk institusi sekolah.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() =>
                  requestPackageOrInstaller(
                    'Halo tim Jarimatika 3D, saya ingin meminta installer Aplikasi User (APK HP) sesuai kebutuhan kami.',
                  )
                }
                className="onetel-btn-magenta inline-flex items-center gap-2 px-5 py-3"
              >
                <PixarMenuIcon name="apk" size={18} className="rounded-full" />
                <span>Minta Installer APK →</span>
              </button>
              <a
                href="#harga"
                onClick={() => handleNavClick('harga')}
                className="onetel-btn inline-flex items-center gap-2 px-5 py-3"
              >
                <PixarMenuIcon name="school" size={18} className="rounded-full" />
                <span>Paket Dashboard Sekolah + APK</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* PAKET HARGA */}
      <section id="harga" className="mx-auto max-w-[1040px] px-4 py-12">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-2">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-[#d54ab6]/20 px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#f3a6e1]">
              <PixarMenuIcon name="price" size={16} className="rounded-full" />
              <span>Paket Berlangganan Transparan</span>
            </span>
            <h2 className="mt-3 text-3xl font-extrabold text-white">
              Pilih Paket Sekolah (Dashboard + APK) atau Personal (APK HP)
            </h2>
          </div>
          <div className="flex rounded-full bg-white/[0.05] p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setPricingTab('school')}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 transition ${
                pricingTab === 'school'
                  ? 'bg-[#009988] text-white'
                  : 'text-[#b8b8b8] hover:text-white'
              }`}
            >
              <PixarMenuIcon name="school" size={18} className="rounded-full" />
              <span>Paket Sekolah</span>
            </button>
            <button
              type="button"
              onClick={() => setPricingTab('personal')}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 transition ${
                pricingTab === 'personal'
                  ? 'bg-[#d54ab6] text-white'
                  : 'text-[#b8b8b8] hover:text-white'
              }`}
            >
              <PixarMenuIcon name="family" size={18} className="rounded-full" />
              <span>Paket Personal</span>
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
                      Kapasitas {p.min_seats}–{p.max_seats} akun · termasuk Dashboard Sekolah + APK
                      User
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
                  <button
                    type="button"
                    onClick={() =>
                      requestPackageOrInstaller(
                        p.account_type === 'school'
                          ? `Halo tim Jarimatika 3D, saya ingin memesan / uji coba paket "${p.name}" (termasuk Dashboard Sekolah + installer Aplikasi User APK).`
                          : `Halo tim Jarimatika 3D, saya ingin meminta installer Aplikasi User (APK HP) untuk paket "${p.name}".`,
                      )
                    }
                    className="onetel-btn-magenta flex-1 py-2.5 text-center"
                  >
                    {p.account_type === 'school' ? 'Pesan Paket & APK' : 'Minta Installer APK'}
                  </button>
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
            <div className="flex items-center gap-3">
              <PixarMenuIcon name="contact" size={38} className="rounded-xl" />
              <div>
                <h2 className="text-2xl font-extrabold text-white">
                  Minta Installer APK &amp; Demo
                </h2>
                <p className="mt-0.5 text-xs text-[#9e9e9e]">
                  Permintaan installer Aplikasi User (APK), demo Dashboard Sekolah, atau faktur BOS.
                </p>
              </div>
            </div>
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
                placeholder="Email aktif / WhatsApp"
                className="w-full rounded-xl bg-white/[0.06] px-4 py-3.5 text-white placeholder-[#8e8e8e] outline-none transition focus:bg-white/[0.11]"
              />
              <textarea
                rows={4}
                required
                value={inquiryMsg}
                onChange={(e) => setInquiryMsg(e.target.value)}
                placeholder="Kebutuhan paket, jenjang pendidikan, atau permintaan file installer APK"
                className="w-full rounded-xl bg-white/[0.06] px-4 py-3.5 text-white placeholder-[#8e8e8e] outline-none transition focus:bg-white/[0.11]"
              />
              <button
                type="submit"
                disabled={submittingLead}
                className="onetel-btn-magenta inline-flex w-full items-center justify-center gap-2 py-3.5 disabled:opacity-60"
              >
                <PixarMenuIcon name="apk" size={18} className="rounded-full" />
                <span>{submittingLead ? 'Mengirim…' : 'Kirim Permintaan Installer / Demo'}</span>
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

      {/* ONETEL 3-COLUMN #1c1c1c FOOTER (Zero User App links; subtle School Dashboard login only) */}
      <footer className="mt-8 border-t border-[#282828] bg-[#1c1c1c] pt-14 pb-10">
        <div className="mx-auto max-w-[1040px] px-4">
          <div className="grid gap-10 md:grid-cols-3">
            <div>
              <div className="flex items-center gap-2">
                <PixarMenuIcon name="demo3d" size={28} className="rounded-full" alt="Jarimatika 3D" />
                <span className="text-lg font-extrabold tracking-wide text-white">
                  {footerContactSection?.title || 'JARIMATIKA 3D'}
                </span>
              </div>
              <p className="mt-4 text-xs leading-relaxed text-[#999999]">
                {footerContactSection?.body ||
                  'Platform pembelajaran matematika jari 3D Kurikulum Merdeka: Aplikasi User (APK HP) untuk pelajar & keluarga serta paket Dashboard Sekolah + APK untuk institusi mitra.'}
              </p>
              <div className="mt-4 space-y-2 text-xs text-[#b8b8b8]">
                <p className="flex items-center gap-2">
                  <PixarMenuIcon name="contact" size={18} className="rounded" />
                  <span>{footerContactSection?.subtitle || 'hello@jarimatika3d.id'}</span>
                </p>
                <p className="flex items-center gap-2">
                  <PixarMenuIcon name="program" size={18} className="rounded" />
                  <span>Jarimatika 3D · Kurikulum Merdeka</span>
                </p>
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
                  <a href="#kontak" className="text-[#f3a6e1] transition hover:text-white">
                    Minta Installer Aplikasi User (APK)
                  </a>
                </li>
                <li>
                  <a
                    href={`${baseUrl}school/`}
                    className="text-[#777777] transition hover:text-[#5eead4]"
                  >
                    Login Dashboard Sekolah Mitra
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

            <div className="flex gap-2">
              <a
                href="#top"
                title="Kembali ke Atas"
                className="onetel-social-tile group grid h-9 w-9 place-items-center"
              >
                <PixarMenuIcon name="home" size={22} className="rounded-full" />
              </a>
              <a
                href="#kontak"
                title="Minta Installer APK"
                className="onetel-social-tile group grid h-9 w-9 place-items-center"
              >
                <PixarMenuIcon name="apk" size={22} className="rounded-full" />
              </a>
              <a
                href={`${baseUrl}school/`}
                title="Login Dashboard Sekolah Mitra"
                className="onetel-social-tile group grid h-9 w-9 place-items-center"
              >
                <PixarMenuIcon name="school" size={22} className="rounded-full" />
              </a>
            </div>
          </div>
        </div>
      </footer>

      {/* FEATURE SHOWCASE LIGHTBOX MODAL */}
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
              <div className="flex items-start gap-3">
                <PixarMenuIcon name={lightboxItem.icon} size={42} className="mt-1 rounded-xl" />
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
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#009988]/20 px-2.5 py-0.5 text-[10px] font-semibold text-[#5eead4]">
                  <PixarMenuIcon name="apk" size={14} className="rounded" />
                  <span>Aplikasi APK HP</span>
                </span>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[#e5e5e5]">
                {lightboxItem.description}
              </p>
              <div className="mt-4 grid gap-2 rounded-xl bg-black/30 p-3 text-[11px] text-[#b8b8b8] sm:grid-cols-2">
                <div>✓ Aplikasi mobile APK khusus HP Android</div>
                <div>✓ Audio neural Kak Nara &amp; Kak Raka</div>
                <div>✓ Kurikulum terstruktur sesuai jenjang</div>
                <div>✓ Paket sekolah termasuk Dashboard + APK</div>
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
              {lightboxItem.ctaTo === '#harga' ? (
                <a
                  href="#harga"
                  onClick={() => {
                    setLightboxItem(null);
                    handleNavClick('harga');
                  }}
                  className="onetel-btn-magenta px-5 py-2.5"
                >
                  {lightboxItem.ctaLabel}
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    const title = lightboxItem.title;
                    setLightboxItem(null);
                    requestPackageOrInstaller(
                      `Halo tim Jarimatika 3D, saya tertarik dengan fitur "${title}" dan ingin meminta installer Aplikasi User (APK HP).`,
                    );
                  }}
                  className="onetel-btn-magenta inline-flex items-center gap-2 px-5 py-2.5"
                >
                  <PixarMenuIcon name="apk" size={16} className="rounded-full" />
                  <span>{lightboxItem.ctaLabel}</span>
                </button>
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
