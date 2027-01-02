import { LEVELS, getOperationValidation } from '../levels';
import { formatIDR } from '../rbac';
import { calculateOrderEconomics, type PaymentChannel, type PricingPlan } from '../pricing';
import {
  BASE_JARIMATIKA_KNOWLEDGE,
  type KnowledgeEntry,
} from './knowledgeBase';
import type { DynamicCurriculumModule } from './curriculumUpdaterAgent';
import type {
  EscalationCategory,
  HostMessageTrace,
  WebsiteSection,
} from '../enterpriseStore';

export interface EnterpriseHostContext {
  clientName: string;
  clientOrg: string;
  clientType: 'school' | 'yayasan' | 'bimbel' | 'personal' | 'partner';
  pricingPlans: PricingPlan[];
  paymentChannels: PaymentChannel[];
  websiteSections: WebsiteSection[];
  dynamicModules: DynamicCurriculumModule[];
  knowledgeBase: KnowledgeEntry[];
}

export interface EnterpriseHostReply {
  text: string;
  requiresHuman: boolean;
  escalationCategory?: EscalationCategory;
  priority: 'normal' | 'high' | 'urgent';
  aiReason?: string;
  aiDraftReply?: string;
  recommendedPlanCode?: string;
  detectedSeats?: number;
  detectedLevels?: string[];
  suggestProposalAction: boolean;
  traces: HostMessageTrace[];
}

export interface EnterpriseKnowledgeTopic {
  id: string;
  domain: 'Arsitektur & Keamanan' | 'Kurikulum & Metode 3D' | 'Audio & AI Companion' | 'SIM Sekolah & Rapor' | 'Harga, BOS & Pajak';
  title: string;
  summary: string;
  facts: string[];
}

function detectEducationLevels(q: string): string[] {
  const found: string[] = [];
  if (/\b(paud|tk|fondasi)\b/i.test(q)) found.push('paud');
  if (/\b(sd|mi|dasar|kelas\s*[1-6])\b/i.test(q)) found.push('sd');
  if (/\b(smp|mts|menengah pertama|fase\s*d|kelas\s*[7-9])\b/i.test(q)) found.push('smp');
  if (/\b(sma|smk|ma|aliyah|fase\s*[ef]|utbk|snbt|kelas\s*1[0-2])\b/i.test(q)) found.push('sma');
  if (/\b(umum|mahasiswa|cpns|tpa|dewasa|bimbel)\b/i.test(q)) found.push('umum');
  return found;
}

function detectSeatCount(q: string): number | null {
  const m =
    q.match(/(\d{1,5})\s*(?:kursi|akun|siswa|murid|anak|pelajar|peserta|seat)/i) ||
    q.match(/(?:untuk|sekitar|jumlah|total|kuota)\s*(\d{2,5})\b/i);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function detectHumanEscalation(
  q: string,
  clientType: EnterpriseHostContext['clientType'],
): {
  requiresHuman: boolean;
  category: EscalationCategory;
  priority: 'normal' | 'high' | 'urgent';
  reason: string;
} | null {
  const lower = q.toLowerCase();

  // 1. Custom pricing / discounts / freebies
  const discountNumMatch = lower.match(/(?:diskon|potongan|discount|nego|cut)\s*(\d{1,3})\s*%?/);
  const requestedDiscount = discountNumMatch ? parseInt(discountNumMatch[1], 10) : 0;
  if (
    requestedDiscount > 0 ||
    /\b(diskon|potongan harga|nego|tawar|harga khusus|harga spesial|lebih murah|bisa kurang|gratis selamanya|free extend|perpanjang trial)\b/i.test(
      lower,
    )
  ) {
    return {
      requiresHuman: true,
      category: 'custom_pricing',
      priority: requestedDiscount >= 20 ? 'urgent' : 'high',
      reason:
        requestedDiscount > 0
          ? `Klien mengajukan diskon khusus ${requestedDiscount}% / negosiasi harga di luar daftar katalog resmi.`
          : 'Klien meminta negosiasi harga khusus atau pengecualian biaya langganan yang membutuhkan persetujuan Manajemen.',
    };
  }

  // 2. Non-standard payment terms / tax exemption
  if (
    /\b(tanpa dp|tanpa uang muka|menunggu cair|cair bos|bos tahap|net\s*60|net\s*90|tempo panjang|bebas ppn|tanpa ppn|skb|wapu|faktur fisik|kwitansi kosong|mark\s*up|cashback|fee pribadi)\b/i.test(
      lower,
    )
  ) {
    return {
      requiresHuman: true,
      category: 'payment_terms',
      priority: /\b(mark\s*up|cashback|fee pribadi|kwitansi kosong)\b/i.test(lower) ? 'urgent' : 'high',
      reason:
        'Permintaan pengecualian termin pembayaran (non-DP50%/NET-30), pembebasan PPN/SKB, atau kebijakan faktur khusus membutuhkan verifikasi Finance Lead & Direktur.',
    };
  }

  // 3. Legal / Tender / e-Katalog / MoU / PKS
  if (
    /\b(mou|pks|perjanjian kerja sama|kontrak hukum|nda|tender|lelang|lpse|siplah|e-?katalog|lkpp|audit keamanan|iso\s*27001|akta perusahaan|siup|nib|pkp)\b/i.test(
      lower,
    )
  ) {
    return {
      requiresHuman: true,
      category: 'legal_mou',
      priority: 'high',
      reason:
        'Permintaan dokumen legal/pengadaan pemerintah (MoU, PKS, SIPLah, e-Katalog LKPP, LPSE, atau berkas PKP/NIB) memerlukan penanganan tim Legal & Pengadaan Manusia.',
    };
  }

  // 4. Custom Features / Dapodik / White-label / On-premise
  if (
    /\b(white[- ]?label|domain sendiri|server sekolah|on[- ]?premise|integrasi dapodik|api khusus|sso|custom fitur|buatkan fitur|ubah logo aplikasi|hak cipta)\b/i.test(
      lower,
    )
  ) {
    return {
      requiresHuman: true,
      category: 'custom_feature',
      priority: 'high',
      reason:
        'Permintaan pengembangan teknis khusus (white-label, server on-premise, integrasi Dapodik/API) memerlukan kajian kelayakan dan estimasi biaya Engineering Lead.',
    };
  }

  // 5. Complaints / Refunds / Critical SLA
  if (
    /\b(refund|kembalikan uang|batal langganan|komplain|kecewa|error parah|down terus|ganti rugi|somasi)\b/i.test(
      lower,
    )
  ) {
    return {
      requiresHuman: true,
      category: 'complaint_sla',
      priority: 'urgent',
      reason:
        'Keluhan kritis, permintaan refund, atau isu SLA harus segera ditangani langsung oleh Customer Success & Manajemen Manusia.',
    };
  }

  // 6. Strategic Partnership / Reseller / Dinas
  if (
    /\b(reseller|distributor|agen daerah|kerja sama dinas|dinas pendidikan|bupati|walikota|csr|beasiswa massal|komisi mitra)\b/i.test(
      lower,
    ) ||
    (clientType === 'partner' && /\b(bagi hasil|revenue share|royalti)\b/i.test(lower))
  ) {
    return {
      requiresHuman: true,
      category: 'strategic_partnership',
      priority: 'high',
      reason:
        'Skema kemitraan strategis, reseller daerah, CSR, atau kerja sama Dinas Pendidikan memerlukan keputusan bisnis tingkat Direktur.',
    };
  }

  return null;
}

export function buildEnterpriseKnowledgeCatalog(
  dynamicModules: DynamicCurriculumModule[],
  pricingPlans: PricingPlan[],
  knowledgeBase: KnowledgeEntry[],
): EnterpriseKnowledgeTopic[] {
  const activePlans = pricingPlans.filter((p) => p.is_active);
  const builtinOpsCount = LEVELS.reduce((acc, l) => acc + l.operations.length, 0);
  const allOpsLabels = LEVELS.map(
    (l) => `${l.name} (${l.fase}): ${l.operations.map((o) => o.label).join(', ')}`,
  );
  const publishedKb = knowledgeBase.filter(
    (k) => k.is_active && (k.release_status ?? 'published') === 'published',
  );

  return [
    {
      id: 'know-arch',
      domain: 'Arsitektur & Keamanan',
      title: 'Isolasi 4-Tier & Distribusi Installer APK HP',
      summary:
        'Pemisahan ketat antara Website Umum (/), Aplikasi User APK (Khusus HP), Dashboard Sekolah (/school/), dan Portal Enterprise (/enterprise/).',
      facts: [
        'Website Umum (/) hanya menampilkan showcase program, 1 kotak demo 3D tunggal (7 × 8 = 56), paket harga, FAQ, & formulir permintaan installer/konsultasi (tanpa link ke Aplikasi User).',
        'Aplikasi User Jarimatika 3D berbentuk installer APK khusus HP Android yang dikirimkan langsung oleh tim kepada user atau klien sesuai kebutuhan.',
        'Klien Sekolah & Yayasan menerima paket bundling lengkap: Dashboard SIM Sekolah (Web /school/) + Installer Aplikasi User (APK) untuk HP siswa & guru.',
        'Portal Sekolah (/school/) & Enterprise (/enterprise/) terisolasi penuh dengan kode lisensi institusi & RLS Supabase Postgres.',
      ],
    },
    {
      id: 'know-curr',
      domain: 'Kurikulum & Metode 3D',
      title: `Kurikulum Merdeka 5 Jenjang & ${builtinOpsCount + dynamicModules.length} Operasi (${publishedKb.length} KB)`,
      summary:
        'Cakupan materi terstruktur PAUD–SD–SMP–SMA–Umum lengkap dengan pelabelan kejujuran metode jari.',
      facts: [
        ...allOpsLabels,
        `Ditambah ${dynamicModules.length} modul kurikulum dinamis & ${BASE_JARIMATIKA_KNOWLEDGE.length}+ entri pengetahuan dasar.`,
        'Klasifikasi metode jujur: Jarimatika Kanonik Indonesia (1–100, ±, ×6–10/11–15/16–20, ÷), Metode Jari Teruji Internasional (Trigonometri 5 Jari, Jari Biner), dan Visualisasi Jari Kurikulum Merdeka (Aljabar, Sudut, Kalkulus).',
      ],
    },
    {
      id: 'know-ai',
      domain: 'Audio & AI Companion',
      title: 'Multi-Agen Kak Nara & Kak Raka + Brankas AI',
      summary:
        'Pendamping lembut (Kak Nara) dan pemandu gerakan jari 3D (Kak Raka) dengan 15 klip studio offline & Cloud Neural TTS.',
      facts: [
        'Kak Nara menyapa siswa dengan namanya terlebih dahulu sebelum soal dimulai agar bebas cemas matematika.',
        'Kak Raka membimbing gerakan ruas jari kiri & kanan dengan tempo pelan, kalem, atau normal.',
        'Siswa bisa mengetik soal matematika bebas (KABATAKU, pecahan, bilangan negatif, aljabar) di dalam Aplikasi User.',
        'Brankas Pakar AI menyimpan penangkapan soal di luar modul secara otonom untuk ditinjau & dirilis oleh Enterprise Admin.',
      ],
    },
    {
      id: 'know-sim',
      domain: 'SIM Sekolah & Rapor',
      title: 'Portal Manajemen Sekolah Terpadu (/school/)',
      summary:
        'Solusi administrasi kelas khusus sekolah & yayasan mitra berlangganan tanpa mencampur data dengan pengguna publik.',
      facts: [
        'Pengaturan identitas institusi: Kop Surat, Logo Sekolah, NPSN, Akreditasi, & Nama Kepala Sekolah.',
        'Master Data Guru, Siswa, Wali Murid, Kode Undangan Kelas, serta penetapan standar ketuntasan (KKM).',
        'Pengelolaan alur kurikulum berjenjang khusus sekolah & pembatasan otomatis jenjang siswa sesuai paket.',
        'Cetak Laporan & Rapor PDF A4 berkepala surat sekolah resmi + ekspor CSV.',
      ],
    },
    {
      id: 'know-price',
      domain: 'Harga, BOS & Pajak',
      title: `${activePlans.length} Paket Harga Aktif, Termin BOS & PPN 11%`,
      summary:
        'Harga transparan Personal dan B2B Sekolah/Yayasan dengan perhitungan DPP + PPN 11% serta cadangan COGS Cloud AI.',
      facts: activePlans.map((p) => {
        if (p.account_type === 'school') {
          const price =
            p.code === 'school_flat'
              ? `${formatIDR(p.annual_idr)}/tahun (160 kursi)`
              : `${formatIDR(p.per_seat_annual_idr)}/kursi/tahun (min. ${p.min_seats} kursi)`;
          return `${p.name}: ${price}`;
        }
        return `${p.name}: ${p.monthly_idr > 0 ? `${formatIDR(p.monthly_idr)}/bln atau ${formatIDR(p.annual_idr)}/thn` : 'Gratis / Trial 14 Hari'}`;
      }),
    },
  ];
}

function chooseRecommendedSchoolPlan(
  plans: PricingPlan[],
  seats: number | null,
  levels: string[],
  clientType: EnterpriseHostContext['clientType'],
): PricingPlan {
  const activeSchool = plans.filter((p) => p.account_type === 'school' && p.is_active);
  const ent = activeSchool.find((p) => p.code === 'school_enterprise');
  const flat = activeSchool.find((p) => p.code === 'school_flat');
  const sd = activeSchool.find((p) => p.code === 'school_sd');
  const sma = activeSchool.find((p) => p.code === 'school_sma');

  if ((seats && seats >= 450) || clientType === 'yayasan') {
    if (ent) return ent;
  }
  if (levels.includes('sma') || levels.includes('smp') || levels.includes('umum') || clientType === 'bimbel') {
    if (sma) return sma;
  }
  if (seats && seats > 180 && sd) {
    return sd;
  }
  if (seats && seats >= 120 && seats <= 180 && flat) {
    return flat;
  }
  if (seats && seats < 120 && sd) {
    return sd;
  }
  return flat || sd || activeSchool[0] || plans[0];
}

export function runEnterpriseMultiAgentHost(
  question: string,
  ctx: EnterpriseHostContext,
): EnterpriseHostReply {
  const q = question.trim();
  const lower = q.toLowerCase();
  const traces: HostMessageTrace[] = [];

  const detectedLevels = detectEducationLevels(q);
  const detectedSeats = detectSeatCount(q);
  const activePlans = ctx.pricingPlans.filter((p) => p.is_active);
  const escalation = detectHumanEscalation(q, ctx.clientType);

  const clientGreeting = ctx.clientName
    ? `${ctx.clientName}${ctx.clientOrg ? ` (${ctx.clientOrg})` : ''}`
    : ctx.clientOrg || 'Bapak/Ibu Mitra';

  // 1. Pricing & BOS Specialist Agent calculation
  const isPersonalClient =
    ctx.clientType === 'personal' ||
    /\b(pribadi|mandiri|anak saya|orang tua|keluarga|personal)\b/i.test(lower);

  const recPlan = isPersonalClient
    ? activePlans.find((p) =>
        detectedLevels.includes('sma') || detectedLevels.includes('smp') || detectedLevels.includes('umum')
          ? p.code === 'personal_sma'
          : p.code === 'personal_sd',
      ) || activePlans.find((p) => p.code === 'personal_family') || activePlans[0]
    : chooseRecommendedSchoolPlan(activePlans, detectedSeats, detectedLevels, ctx.clientType);

  const effectiveSeats =
    recPlan.code === 'school_flat'
      ? 1
      : detectedSeats
        ? Math.max(recPlan.min_seats, Math.min(recPlan.max_seats, detectedSeats))
        : recPlan.min_seats;

  const sampleChannel = ctx.paymentChannels.find((c) => c.is_active) ?? ctx.paymentChannels[0];
  const econ = calculateOrderEconomics(
    recPlan,
    recPlan.account_type === 'school' ? 'school_dp50' : 'annual',
    effectiveSeats,
    sampleChannel,
  );

  traces.push({
    agent: 'Agen Produk & Kurikulum',
    summary: `Memetakan pengetahuan 4-tier Jarimatika 3D, ${LEVELS.length} jenjang (${detectedLevels.length ? detectedLevels.join(', ').toUpperCase() : 'PAUD–Umum'}), & fitur SIM Sekolah.`,
  });

  if (/\b(harga|biaya|paket|tarif|bos|ppn|kursi|rab|proposal|penawaran|bayar|rekening|dp|termin|diskon|nego)\b/i.test(lower) || detectedSeats !== null) {
    traces.push({
      agent: 'Agen Harga, PPN & BOS',
      summary: `Paket optimal: ${recPlan.name} (${recPlan.code === 'school_flat' ? '160 kursi flat' : `${econ.seats} kursi`}) · DPP ${formatIDR(econ.dpp_idr)} + PPN ${formatIDR(econ.ppn_11_idr)} = ${formatIDR(econ.total_billed_idr)}.`,
    });
  }

  // 2. Human-in-the-Loop Escalation Gatekeeper
  if (escalation) {
    traces.push({
      agent: 'Agen Eskalasi HITL',
      summary: `Keputusan Manusia Diperlukan (${escalation.category} · prioritas ${escalation.priority}) -> meneruskan tiket ke Antrean Manajemen.`,
    });

    const discountMatch = lower.match(/(?:diskon|potongan|discount|nego)\s*(\d{1,3})\s*%?/);
    const reqDisc = discountMatch ? Math.min(90, parseInt(discountMatch[1], 10)) : 15;
    const simulatedDiscountDpp = Math.round(econ.dpp_idr * (1 - Math.min(reqDisc, 20) / 100));
    const safeMarginHint = simulatedDiscountDpp - econ.cogs_ai_reserve_idr - econ.gateway_fee_idr;

    const aiDraftReply =
      `Yth. ${clientGreeting}, terima kasih atas pertanyaan & minat kerja sama dengan Jarimatika 3D.\n\n` +
      `Menindaklanjuti kebutuhan Anda terkait "${q}", tim manajemen kami telah meninjau perhitungan untuk paket ${recPlan.name}` +
      `${recPlan.code === 'school_flat' ? ' (160 kursi)' : ` (${econ.seats} kursi)`}:\n` +
      `- Harga Katalog DPP: ${formatIDR(econ.dpp_idr)} (+ PPN 11% ${formatIDR(econ.ppn_11_idr)})\n` +
      (escalation.category === 'custom_pricing'
        ? `- Opsi Kebijakan Manajemen yang aman: diskon maksimal hingga 15%–20% untuk komitmen kontrak tahunan/multi-tahun (estimasi DPP setelah diskon 15%: ${formatIDR(Math.round(econ.dpp_idr * 0.85))}, proyeksi margin bersih internal tetap sehat di ${formatIDR(safeMarginHint)}).\n`
        : escalation.category === 'payment_terms'
          ? `- Opsi Kebijakan Termin: kami dapat menerbitkan SPK/Faktur Resmi BOS lebih dulu dengan skema pembayaran menunggu pencairan BOS (disertai surat pernyataan jadwal cair resmi dari sekolah/yayasan).\n`
          : escalation.category === 'legal_mou'
            ? `- Tim Legal & Pengadaan kami siap melampirkan draf MoU/PKS, profil perusahaan, dan dokumen kelengkapan administrasi pengadaan sekolah/yayasan.\n`
            : `- Tim Pimpinan kami siap menjadwalkan diskusi singkat 15 menit untuk menyepakati detail teknis & layanan.\n`) +
      `\nApakah Bapak/Ibu berkenan kami kirimkan dokumen Proposal Penawaran & RAB resminya hari ini?`;

    const holdingText =
      `Terima kasih ${clientGreeting}. Pertanyaan Anda mengenai hal di luar kebijakan standar (${escalation.reason}) **telah saya teruskan ke Tim Manajemen / Decision Maker Manusia** agar Anda mendapat keputusan resmi yang akurat.\n\n` +
      `Sementara menunggu persetujuan tim kami, sebagai gambaran awal dari katalog standar: paket yang paling sesuai adalah **${recPlan.name}** dengan estimasi DPP **${formatIDR(econ.dpp_idr)}** (+ PPN 11% = **${formatIDR(econ.total_billed_idr)}**). Tim manajemen kami akan segera memberikan konfirmasi final di sini.`;

    return {
      text: holdingText,
      requiresHuman: true,
      escalationCategory: escalation.category,
      priority: escalation.priority,
      aiReason: escalation.reason,
      aiDraftReply,
      recommendedPlanCode: recPlan.code,
      detectedSeats: recPlan.code === 'school_flat' ? 160 : econ.seats,
      detectedLevels: detectedLevels.length ? detectedLevels : ['sd'],
      suggestProposalAction: true,
      traces,
    };
  }

  // 3. Deterministic Full-Product Multi-Agent Answer Synthesis
  const sections: string[] = [];
  const wantsProposal = /\b(proposal|penawaran|rab|anggaran|rkas|bos)\b/i.test(lower);

  if (/\b(sim sekolah|rapor|kop surat|npsn|kkm|guru|wali|roster|kelas|portal sekolah)\b/i.test(lower)) {
    sections.push(
      `🏫 **SIM Pembelajaran Sekolah (/school/)**: Setiap sekolah mitra mendapatkan portal SIM terisolasi khusus institusi yang mencakup:\n` +
        `• Pengaturan **Kop Surat, Logo, NPSN, Akreditasi, Kepala Sekolah & KKM**;\n` +
        `• **Master Data Guru, Siswa, Wali Murid, serta Kode Undangan Kelas**;\n` +
        `• **Kurikulum Terstruktur & Pembatasan Jenjang Otomatis** agar siswa hanya mengakses materi sesuai paket sekolah;\n` +
        `• **Analitik Ketuntasan & Cetak Rapor PDF A4 Resmi** berkepala surat sekolah.`,
    );
  }

  if (/\b(kurikulum|materi|operasi|jenjang|paud|sd|smp|sma|umum|metode|asli|trigonometri|kalkulus|aljabar|kabataku)\b/i.test(lower)) {
    const targetLvls = detectedLevels.length
      ? LEVELS.filter((l) => detectedLevels.includes(l.id))
      : LEVELS;
    const opsSummary = targetLvls
      .map((l) => {
        const opNames = l.operations
          .slice(0, 5)
          .map((o) => {
            const val = getOperationValidation(o.id, o.templateKind);
            return `${o.label} [${val.tag === 'jarimatika_kanonik' ? 'Jarimatika Kanonik' : val.tag === 'metode_jari_teruji' ? 'Metode Jari Teruji' : 'Visualisasi Kurikulum Merdeka'}]`;
          })
          .join(', ');
        return `• **${l.name} (${l.fase})**: ${opNames}${l.operations.length > 5 ? `, +${l.operations.length - 5} modul lainnya` : ''}`;
      })
      .join('\n');

    sections.push(
      `🧭 **Cakupan Kurikulum Merdeka & Kejujuran Metode Jarimatika 3D**:\n${opsSummary}\n` +
        `Semua operasi disertai **model tangan 3D anatomis interaktif**, fallback 2D ringan, dan panduan suara langkah demi langkah.`,
    );
  }

  if (/\b(nara|raka|ai|suara|audio|tts|tutor|offline|pwa|install|apk|hp|android|ios)\b/i.test(lower)) {
    sections.push(
      `🤖 **Multi-Agen AI & Aplikasi User (Installer APK HP)**:\n` +
        `• **Kak Nara** (Pendamping Lembut) menyapa siswa dengan namanya sebelum pelajaran dimulai; **Kak Raka** memandu lipatan ruas jari kiri & kanan langkah demi langkah;\n` +
        `• Dilengkapi **18 klip audio studio neural offline**, **Cloud Neural TTS**, serta **AI Tutor Tanya Soal Bebas** (KABATAKU, pecahan, bilangan negatif, hingga kalkulus);\n` +
        `• **Aplikasi User hanya berbentuk installer APK khusus HP** (bukan di website) yang akan dikirimkan langsung oleh tim kami sesuai paket kebutuhan Anda — dan untuk klien sekolah sudah termasuk **Dashboard Sekolah + Aplikasi User APK**.`,
    );
  }

  if (/\b(trial|coba|uji coba|demo|login|website|beda|keamanan|isolasi|brankas)\b/i.test(lower)) {
    sections.push(
      `🔐 **Alur Uji Coba & Paket Distribusi 4-Tier**:\n` +
        `• **Website Umum (/)**: etalase program & **1 demo tangan 3D interaktif tunggal (7 × 8 = 56)**.\n` +
        `• **Aplikasi User (APK Khusus HP)**: tidak dibuka di website; installer APK dikirim langsung kepada user/klien sesuai paket atau uji coba yang disepakati.\n` +
        `• **Klien Sekolah**: memperoleh bundling **Dashboard Sekolah (/school/) + Installer Aplikasi User (APK)** dengan isolasi penuh RLS database Supabase.`,
    );
  }

  if (
    /\b(harga|biaya|paket|tarif|bos|ppn|kursi|rab|proposal|penawaran|bayar|rekening|dp|termin)\b/i.test(lower) ||
    detectedSeats !== null ||
    sections.length === 0
  ) {
    const chanLabels = ctx.paymentChannels
      .filter((c) => c.is_active)
      .map((c) => c.channel_name)
      .join(', ');

    if (recPlan.account_type === 'school') {
      sections.push(
        `💳 **Rekomendasi Paket & Estimasi Anggaran (${clientGreeting})**:\n` +
          `• **Paket Disarankan**: **${recPlan.name}** (${recPlan.code === 'school_flat' ? '160 kursi flat: 150 siswa + 10 guru' : `${econ.seats} kursi`})\n` +
          `• **DPP Tahunan**: ${formatIDR(econ.dpp_idr)} + **PPN 11%**: ${formatIDR(econ.ppn_11_idr)} = **Total ${formatIDR(econ.total_billed_idr)}/tahun**\n` +
          `• **Opsi Termin BOS**: Bisa **Lunas** atau **DP 50% (${formatIDR(econ.paid_now_idr)})** saat aktivasi & pelunasan **50% (${formatIDR(econ.receivable_due_idr)}) NET-30**.\n` +
          `• **Channel Resmi**: ${chanLabels || 'Transfer BCA, SeaBank, GoPay/QRIS'} — faktur resmi BOS & lisensi otomatis langsung aktif.\n` +
          `• Anda dapat langsung menekan tombol **"Buat Proposal & RAB dari Sesi Ini"** di sebelah untuk mencetak PDF A4 resmi!`,
      );
    } else {
      sections.push(
        `💳 **Paket Personal & Keluarga**:\n` +
          `• Tersedia **Trial Gratis 14 Hari** setelah daftar akun;\n` +
          `• **${recPlan.name}**: ${formatIDR(recPlan.monthly_idr)}/bulan atau hemat tahunan **${formatIDR(recPlan.annual_idr)}/tahun** (sudah termasuk PPN);\n` +
          `• Untuk multi-anak tersedia **Keluarga Pro (4 Akun Anak)** seharga **Rp 99.000/bulan** atau **Rp 890.000/tahun**.`,
      );
    }
  }

  traces.push({
    agent: 'Live Host Conductor (Sinta)',
    summary: `Menyusun jawaban lengkap siap presentasi / WhatsApp (${sections.length} blok informasi terverifikasi).`,
  });

  const opener = `Halo ${clientGreeting}! Saya **Sinta, Live Host Jarimatika 3D**. Berikut jawaban lengkap untuk pertanyaan Anda:\n\n`;
  const closing =
    `\n\nJika ada kebutuhan khusus seperti penyesuaian diskon institusi, termin pencairan BOS, atau MoU hukum, cukup tuliskan detailnya dan saya akan teruskan langsung ke Manajemen.`;

  return {
    text: `${opener}${sections.join('\n\n')}${closing}`,
    requiresHuman: false,
    priority: 'normal',
    recommendedPlanCode: recPlan.code,
    detectedSeats: recPlan.code === 'school_flat' ? 160 : econ.seats,
    detectedLevels: detectedLevels.length ? detectedLevels : ['sd'],
    suggestProposalAction:
      wantsProposal ||
      detectedSeats !== null ||
      recPlan.account_type === 'school' ||
      /\b(harga|paket|biaya|sim sekolah)\b/i.test(lower),
    traces,
  };
}
