import { formatIDR } from './rbac';
import { calculateOrderEconomics, type PaymentChannel, type PricingPlan } from './pricing';
import type { EnterpriseProposal, RABLineItem } from './enterpriseStore';

export interface ProposalBuilderInput {
  proposalNo: string;
  title: string;
  clientName: string;
  clientOrg: string;
  clientEmail: string;
  clientPhone: string;
  clientNpsn: string;
  clientCity: string;
  plan: PricingPlan;
  selectedLevels: string[];
  studentSeats: number;
  teacherSeats: number;
  durationYears: number;
  paymentScheme: 'school_full' | 'school_dp50' | 'bos_2_termin' | 'annual';
  includePpn: boolean;
  discountPercent: number;
  includeTeacherTrainingOnsite: boolean;
  onsiteTrainingPriceIdr: number;
  includeCustomBrandingSetup: boolean;
  customBrandingPriceIdr: number;
  notes: string;
  channel?: PaymentChannel | null;
}

export interface CalculatedProposalResult {
  rabItems: RABLineItem[];
  grossDppIdr: number;
  discountIdr: number;
  dppIdr: number;
  ppn11Idr: number;
  totalIdr: number;
  firstTermIdr: number;
  secondTermIdr: number;
  estimatedCostIdr: number;
  netMarginIdr: number;
  marginPercent: number;
  requiresHumanApproval: boolean;
  approvalReason: string;
}

export function generateProposalNumber(existingCount = 0): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const seq = String(existingCount + 1).padStart(3, '0');
  return `PROP/JRM/${y}/${m}-${seq}`;
}

export function buildProposalAndRAB(input: ProposalBuilderInput): CalculatedProposalResult {
  const totalSeats = Math.max(1, (input.studentSeats || 0) + (input.teacherSeats || 0));
  const years = Math.max(1, Math.min(5, input.durationYears || 1));
  const isFlat = input.plan.code === 'school_flat';
  const effectiveSeatsForPlan = isFlat
    ? 1
    : Math.max(input.plan.min_seats, Math.min(input.plan.max_seats, totalSeats));

  const unitAnnualDpp =
    input.plan.account_type === 'school'
      ? input.plan.per_seat_annual_idr
      : Math.round(input.plan.annual_idr / 1.11);

  const rabItems: RABLineItem[] = [];

  if (isFlat) {
    rabItems.push({
      id: 'rab-core-flat',
      name: `${input.plan.name} — Jenjang ${input.selectedLevels.map((l) => l.toUpperCase()).join(', ')}`,
      spec: `Lisensi Aplikasi Belajar Jari 3D, Multi-Agen AI Kak Nara & Raka, & Portal SIM Sekolah (/school/) untuk maks. 160 akun aktif`,
      qty: years,
      unit: 'Paket / Tahun',
      unitPrice: input.plan.annual_idr,
      bosAccount: '5.1.02.01 Belanja Jasa Pendidikan / Platform Digital BOS',
    });
  } else if (input.plan.account_type === 'school') {
    rabItems.push({
      id: 'rab-core-seats',
      name: `Lisensi ${input.plan.name} (${effectiveSeatsForPlan} Kursi · ${years} Tahun)`,
      spec: `Terdiri dari ${input.studentSeats} akun siswa + ${input.teacherSeats} akun guru/operator · Jenjang ${input.selectedLevels.map((l) => l.toUpperCase()).join(', ')} · SIM Sekolah & Rapor PDF A4`,
      qty: effectiveSeatsForPlan * years,
      unit: 'Kursi-Tahun',
      unitPrice: unitAnnualDpp,
      bosAccount: '5.1.02.01 Belanja Jasa Pendidikan / Langganan Sistem Sekolah',
    });
  } else {
    rabItems.push({
      id: 'rab-core-personal',
      name: `Lisensi ${input.plan.name} (${years} Tahun)`,
      spec: `Akses penuh Studio 3D, Latihan Adaptif, & AI Companion Kak Nara/Raka`,
      qty: years,
      unit: 'Tahun',
      unitPrice: unitAnnualDpp,
      bosAccount: 'Pembelian Personal / Keluarga',
    });
  }

  // Included free onboarding item
  rabItems.push({
    id: 'rab-onboarding-free',
    name: 'Aktivasi Kode Lisensi, Setup Kop Surat Sekolah, & 1x Sesi Pelatihan Guru Online',
    spec: 'Pendampingan awal upload roster kelas, NPSN, KKM, & panduan penggunaan di kelas',
    qty: 1,
    unit: 'Paket',
    unitPrice: 0,
    bosAccount: 'Termasuk dalam Paket (Gratis)',
  });

  if (input.includeTeacherTrainingOnsite && input.onsiteTrainingPriceIdr >= 0) {
    rabItems.push({
      id: 'rab-onsite-training',
      name: 'Workshop & Pelatihan Guru Tatap Muka / TOT Jarimatika 3D di Lokasi Sekolah',
      spec: 'Sertifikat pelatihan guru, simulasi mengajar di kelas, & modul pegangan guru',
      qty: 1,
      unit: 'Kegiatan',
      unitPrice: input.onsiteTrainingPriceIdr,
      bosAccount: '5.1.02.01 Belanja Pengembangan Kompetensi Pendidik BOS',
    });
  }

  if (input.includeCustomBrandingSetup && input.customBrandingPriceIdr >= 0) {
    rabItems.push({
      id: 'rab-custom-setup',
      name: 'Konfigurasi Kurikulum Khusus Sekolah, Template Rapor & Migrasi Data Siswa',
      spec: 'Penyesuaian alur unit Kurikulum Merdeka sekolah & impor massal akun siswa',
      qty: 1,
      unit: 'Paket',
      unitPrice: input.customBrandingPriceIdr,
      bosAccount: '5.1.02.02 Belanja Jasa Konfigurasi Sistem Informasi',
    });
  }

  const grossDppIdr = rabItems.reduce((sum, item) => sum + item.qty * item.unitPrice, 0);
  const clampedDiscount = Math.max(0, Math.min(50, Number(input.discountPercent) || 0));
  const discountIdr = Math.round(grossDppIdr * (clampedDiscount / 100));
  const dppIdr = Math.max(0, grossDppIdr - discountIdr);
  const ppn11Idr = input.includePpn ? Math.round(dppIdr * 0.11) : 0;
  const totalIdr = dppIdr + ppn11Idr;

  const isSplit = input.paymentScheme === 'school_dp50' || input.paymentScheme === 'bos_2_termin';
  const firstTermIdr = isSplit ? Math.round(totalIdr * 0.5) : totalIdr;
  const secondTermIdr = isSplit ? totalIdr - firstTermIdr : 0;

  // Internal unit economics calculation
  const baseEcon = calculateOrderEconomics(
    input.plan,
    input.plan.account_type === 'school' ? 'school_full' : 'annual',
    effectiveSeatsForPlan,
    input.channel,
    0.05, // 5% internal sales reserve
  );
  const annualAiCost = baseEcon.cogs_ai_reserve_idr * years;
  const gatewayFee =
    Math.round(totalIdr * ((input.channel?.mdr_percent ?? 0) / 100)) +
    (input.channel?.fixed_fee_idr ?? 0);
  const trainingDirectCost = input.includeTeacherTrainingOnsite
    ? Math.round(input.onsiteTrainingPriceIdr * 0.45)
    : 0;
  const setupDirectCost = input.includeCustomBrandingSetup
    ? Math.round(input.customBrandingPriceIdr * 0.35)
    : 0;
  const salesCommission = Math.round(dppIdr * 0.05);
  const estimatedCostIdr =
    annualAiCost + gatewayFee + trainingDirectCost + setupDirectCost + salesCommission;
  const netMarginIdr = dppIdr - estimatedCostIdr;
  const marginPercent = dppIdr > 0 ? Math.round((netMarginIdr / dppIdr) * 100) : 0;

  const approvalReasons: string[] = [];
  if (clampedDiscount > 10) {
    approvalReasons.push(`Diskon ${clampedDiscount}% melebihi batas standar (maks. 10%)`);
  }
  if (input.paymentScheme === 'bos_2_termin') {
    approvalReasons.push('Termin cair dana BOS membutuhkan verifikasi SPK dari Finance Lead');
  }
  if (!input.includePpn && input.plan.account_type === 'school') {
    approvalReasons.push('Pengecualian PPN memerlukan lampiran SKB / WAPU Bendahara');
  }
  if (dppIdr > 0 && marginPercent < 45) {
    approvalReasons.push(`Margin bersih ${marginPercent}% di bawah guardrail 45%`);
  }

  return {
    rabItems,
    grossDppIdr,
    discountIdr,
    dppIdr,
    ppn11Idr,
    totalIdr,
    firstTermIdr,
    secondTermIdr,
    estimatedCostIdr,
    netMarginIdr,
    marginPercent,
    requiresHumanApproval: approvalReasons.length > 0,
    approvalReason: approvalReasons.join(' · '),
  };
}

export function formatProposalWhatsAppText(p: EnterpriseProposal): string {
  const lines = [
    `*PENAWARAN RESMI JARIMATIKA 3D*`,
    `No. Surat: ${p.proposal_no}`,
    `Kepada Yth: *${p.client_name}* (${p.client_org})`,
    ``,
    `Berikut ringkasan Rencana Anggaran Biaya (RAB) implementasi Jarimatika 3D:`,
    `• Paket: *${p.title}*`,
    `• Kapasitas: *${p.student_seats} Siswa + ${p.teacher_seats} Guru* (${p.duration_years} Tahun)`,
    `• Jenjang: *${p.selected_levels.map((l) => l.toUpperCase()).join(', ')}*`,
    ``,
    `*Rincian Biaya:*`,
    `• DPP${p.discount_percent > 0 ? ` (setelah diskon ${p.discount_percent}%)` : ''}: ${formatIDR(p.dpp_idr)}`,
    p.include_ppn
      ? `• PPN 11%: ${formatIDR(p.ppn_11_idr)}`
      : `• PPN: Dikecualikan / Ditanggung Pemerintah (sesuai SKB/WAPU)`,
    `• *Total Penawaran: ${formatIDR(p.total_idr)}*`,
    ``,
    `• Skema Bayar: ${p.payment_scheme === 'school_dp50' ? 'DP 50% saat aktivasi + 50% NET-30' : p.payment_scheme === 'bos_2_termin' ? 'Termin BOS 2 Tahap (SPK Resmi)' : 'Lunas'}`,
    `• Berlaku s.d.: ${p.valid_until}`,
    ``,
    `Dokumen Proposal & RAB lengkap berformat A4 siap kami kirimkan dalam bentuk PDF. Terima kasih!`,
  ];
  return lines.join('\n');
}
