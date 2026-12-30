import { supabase } from './supabaseClient';
import type { AccountType } from './rbac';

export type BillingCycle = 'monthly' | 'annual' | 'school_full' | 'school_dp50';

export interface PricingPlan {
  id: string;
  code: string;
  name: string;
  account_type: AccountType;
  education_level: 'paud' | 'sd' | 'smp' | 'sma' | 'umum' | 'all';
  monthly_idr: number;
  annual_idr: number;
  per_seat_annual_idr: number;
  min_seats: number;
  max_seats: number;
  cogs_ai_monthly_idr: number;
  ppn_included: boolean;
  features: string[];
  is_active: boolean;
  sort_order: number;
}

export interface PaymentChannel {
  id: string;
  channel_code: string;
  channel_name: string;
  provider_type: 'bank_transfer' | 'ewallet' | 'qris' | 'gateway';
  account_number: string;
  account_holder: string;
  contact_hint: string;
  mdr_percent: number;
  fixed_fee_idr: number;
  settlement_account: string;
  instructions: string;
  is_active: boolean;
  sort_order: number;
}

export interface BillingOrder {
  id: string;
  invoice_no: string;
  user_id?: string | null;
  buyer_name: string;
  buyer_email: string;
  organization?: string | null;
  account_type: AccountType;
  education_level: string;
  plan_code: string;
  billing_cycle: BillingCycle;
  seats: number;
  dpp_idr: number;
  ppn_11_idr: number;
  total_billed_idr: number;
  paid_now_idr: number;
  receivable_due_idr: number;
  gateway_fee_idr: number;
  cogs_ai_reserve_idr: number;
  sales_commission_idr: number;
  net_margin_idr: number;
  channel_code: string;
  payment_ref: string;
  status: 'Pending' | 'Waiting Verification' | 'DP Paid' | 'Paid' | 'Rejected';
  issued_license_key?: string | null;
  created_at: string;
}

export const DEFAULT_PRICING_PLANS: PricingPlan[] = [
  {
    id: 'plan-free',
    code: 'personal_free',
    name: 'Gratis (Uji Coba)',
    account_type: 'personal',
    education_level: 'all',
    monthly_idr: 0,
    annual_idr: 0,
    per_seat_annual_idr: 0,
    min_seats: 1,
    max_seats: 1,
    cogs_ai_monthly_idr: 0,
    ppn_included: true,
    features: ['Tangan 3D interaktif', 'Berhitung 1–10 & 1 operasi dasar', 'Audio Studio Kak Nara & Raka'],
    is_active: true,
    sort_order: 1,
  },
  {
    id: 'plan-paud',
    code: 'personal_paud',
    name: 'Personal PAUD / TK',
    account_type: 'personal',
    education_level: 'paud',
    monthly_idr: 19000,
    annual_idr: 190000,
    per_seat_annual_idr: 190000,
    min_seats: 1,
    max_seats: 1,
    cogs_ai_monthly_idr: 1000,
    ppn_included: true,
    features: ['Fase Fondasi lengkap', 'Mode suara lembut & lambat', 'Kontrol pendampingan Orang Tua'],
    is_active: true,
    sort_order: 2,
  },
  {
    id: 'plan-sd',
    code: 'personal_sd',
    name: 'Personal SD (Fase A–C)',
    account_type: 'personal',
    education_level: 'sd',
    monthly_idr: 29000,
    annual_idr: 290000,
    per_seat_annual_idr: 290000,
    min_seats: 1,
    max_seats: 1,
    cogs_ai_monthly_idr: 1500,
    ppn_included: true,
    features: ['Kali 6–10, Bagi, KPK/FPB, Pecahan, Sudut', 'Pelacakan akurasi & kecepatan', 'Audio Studio step-by-step'],
    is_active: true,
    sort_order: 3,
  },
  {
    id: 'plan-smp',
    code: 'personal_smp',
    name: 'Personal SMP (Fase D)',
    account_type: 'personal',
    education_level: 'smp',
    monthly_idr: 39000,
    annual_idr: 390000,
    per_seat_annual_idr: 390000,
    min_seats: 1,
    max_seats: 1,
    cogs_ai_monthly_idr: 2500,
    ppn_included: true,
    features: ['Kali 11–15, Bilangan Bulat, Aljabar Linear', 'AI Companion tanya-jawab konsep', 'Diagnostik kelemahan materi'],
    is_active: true,
    sort_order: 4,
  },
  {
    id: 'plan-sma',
    code: 'personal_sma',
    name: 'Personal SMA & Umum',
    account_type: 'personal',
    education_level: 'sma',
    monthly_idr: 49000,
    annual_idr: 490000,
    per_seat_annual_idr: 490000,
    min_seats: 1,
    max_seats: 1,
    cogs_ai_monthly_idr: 4000,
    ppn_included: true,
    features: ['Kali 16–20, Trigonometri 5 Jari, Kalkulus', 'Persiapan SNBT/UTBK', 'Cloud Neural AI Companion'],
    is_active: true,
    sort_order: 5,
  },
  {
    id: 'plan-family',
    code: 'personal_family',
    name: 'Keluarga Pro (4 Anak)',
    account_type: 'personal',
    education_level: 'all',
    monthly_idr: 69000,
    annual_idr: 690000,
    per_seat_annual_idr: 172500,
    min_seats: 4,
    max_seats: 4,
    cogs_ai_monthly_idr: 6000,
    ppn_included: true,
    features: ['Hingga 4 akun anak lintas PAUD–SMA', 'Dasbor pantau Orang Tua', 'Akses penuh seluruh jenjang'],
    is_active: true,
    sort_order: 6,
  },
  {
    id: 'plan-sch-paud',
    code: 'school_paud',
    name: 'Sekolah PAUD / TK Mitra',
    account_type: 'school',
    education_level: 'paud',
    monthly_idr: 10000,
    annual_idr: 100000,
    per_seat_annual_idr: 100000,
    min_seats: 50,
    max_seats: 500,
    cogs_ai_monthly_idr: 800,
    ppn_included: false,
    features: ['Min. 50 kursi siswa + akun guru', 'Kode Lisensi Sekolah otomatis', 'Faktur resmi + PPN 11%'],
    is_active: true,
    sort_order: 7,
  },
  {
    id: 'plan-sch-sd',
    code: 'school_sd',
    name: 'Sekolah SD (Fase A–C)',
    account_type: 'school',
    education_level: 'sd',
    monthly_idr: 12500,
    annual_idr: 125000,
    per_seat_annual_idr: 125000,
    min_seats: 100,
    max_seats: 1000,
    cogs_ai_monthly_idr: 1000,
    ppn_included: false,
    features: ['Min. 100 kursi siswa + guru SD', 'Dasbor kelas & ekspor progres', 'Mendukung dana BOS / termin DP 50%'],
    is_active: true,
    sort_order: 8,
  },
  {
    id: 'plan-sch-smp',
    code: 'school_smp',
    name: 'Sekolah SMP (Fase D)',
    account_type: 'school',
    education_level: 'smp',
    monthly_idr: 14000,
    annual_idr: 140000,
    per_seat_annual_idr: 140000,
    min_seats: 150,
    max_seats: 1500,
    cogs_ai_monthly_idr: 1500,
    ppn_included: false,
    features: ['Min. 150 kursi siswa + guru Matematika', 'Aljabar, Sudut & Akar Pangkat 3D', 'Agen Kurikulum AI untuk Guru'],
    is_active: true,
    sort_order: 9,
  },
  {
    id: 'plan-sch-sma',
    code: 'school_sma',
    name: 'Sekolah SMA / SMK (Fase E–F)',
    account_type: 'school',
    education_level: 'sma',
    monthly_idr: 15000,
    annual_idr: 150000,
    per_seat_annual_idr: 150000,
    min_seats: 200,
    max_seats: 2000,
    cogs_ai_monthly_idr: 2200,
    ppn_included: false,
    features: ['Min. 200 kursi siswa + guru', 'Trigonometri 5 Jari, Kalkulus & SNBT', 'Cloud AI kuota institusi'],
    is_active: true,
    sort_order: 10,
  },
  {
    id: 'plan-sch-ent',
    code: 'school_enterprise',
    name: 'Yayasan / Dinas Enterprise',
    account_type: 'school',
    education_level: 'all',
    monthly_idr: 9500,
    annual_idr: 95000,
    per_seat_annual_idr: 95000,
    min_seats: 500,
    max_seats: 10000,
    cogs_ai_monthly_idr: 1200,
    ppn_included: false,
    features: ['Min. 500 kursi lintas PAUD–SMA', 'Termin DP 50% / NET-30', 'Pelatihan guru & SLA prioritas'],
    is_active: true,
    sort_order: 11,
  },
];

// Clean fallback templates when database channels are unavailable (real merchant accounts live in Supabase RLS)
export const DEFAULT_PAYMENT_CHANNEL_TEMPLATES: PaymentChannel[] = [
  {
    id: 'ch-bca',
    channel_code: 'BCA_TRANSFER',
    channel_name: 'Bank BCA (Transfer / VA)',
    provider_type: 'bank_transfer',
    account_number: 'Tersedia saat login online',
    account_holder: 'Merchant Terdaftar',
    contact_hint: '',
    mdr_percent: 0,
    fixed_fee_idr: 0,
    settlement_account: 'Bank BCA Operasional',
    instructions: 'Transfer sesuai nominal tagihan lalu masukkan nomor referensi transfer.',
    is_active: true,
    sort_order: 1,
  },
  {
    id: 'ch-seabank',
    channel_code: 'SEABANK_TRANSFER',
    channel_name: 'SeaBank Indonesia',
    provider_type: 'bank_transfer',
    account_number: 'Tersedia saat login online',
    account_holder: 'Merchant Terdaftar',
    contact_hint: '',
    mdr_percent: 0,
    fixed_fee_idr: 0,
    settlement_account: 'SeaBank Operasional',
    instructions: 'Transfer instan bebas biaya admin via SeaBank atau BI-FAST.',
    is_active: true,
    sort_order: 2,
  },
  {
    id: 'ch-gopay',
    channel_code: 'GOPAY_QRIS',
    channel_name: 'GoPay / QRIS GoPay Merchant',
    provider_type: 'ewallet',
    account_number: 'Tersedia saat login online',
    account_holder: 'Merchant Terdaftar',
    contact_hint: '',
    mdr_percent: 0.7,
    fixed_fee_idr: 0,
    settlement_account: 'GoPay Merchant',
    instructions: 'Bayar lewat GoPay atau QRIS GoPay Merchant (MDR 0,7%).',
    is_active: true,
    sort_order: 3,
  },
];

export interface OrderEconomics {
  seats: number;
  dpp_idr: number;
  ppn_11_idr: number;
  total_billed_idr: number;
  paid_now_idr: number;
  receivable_due_idr: number;
  gateway_fee_idr: number;
  cogs_ai_reserve_idr: number;
  sales_commission_idr: number;
  net_margin_idr: number;
}

export function calculateOrderEconomics(
  plan: PricingPlan,
  cycle: BillingCycle,
  seatsInput: number,
  channel?: PaymentChannel | null,
  salesCommissionRate = 0,
): OrderEconomics {
  const seats = Math.max(plan.min_seats, Math.min(plan.max_seats, seatsInput || plan.min_seats));

  let dpp = 0;
  let ppn = 0;
  let total = 0;
  let paidNow = 0;
  let receivable = 0;
  let cogs = 0;

  if (plan.account_type === 'school') {
    dpp = plan.per_seat_annual_idr * seats;
    ppn = Math.round(dpp * 0.11);
    total = dpp + ppn;
    if (cycle === 'school_dp50') {
      paidNow = Math.round(total * 0.5);
      receivable = total - paidNow;
    } else {
      paidNow = total;
      receivable = 0;
    }
    cogs = plan.cogs_ai_monthly_idr * seats * 12;
  } else {
    total = cycle === 'monthly' ? plan.monthly_idr : plan.annual_idr;
    cogs = cycle === 'monthly' ? plan.cogs_ai_monthly_idr : plan.cogs_ai_monthly_idr * 12;
    dpp = Math.round(total / 1.11);
    ppn = total - dpp;
    paidNow = total;
    receivable = 0;
  }

  const mdrPct = channel?.mdr_percent ?? 0;
  const fixedFee = channel?.fixed_fee_idr ?? 0;
  const gatewayFee = paidNow > 0 ? Math.round(paidNow * (mdrPct / 100)) + fixedFee : 0;
  const commission = Math.round(dpp * salesCommissionRate);
  const netMargin = dpp - gatewayFee - cogs - commission;

  return {
    seats,
    dpp_idr: dpp,
    ppn_11_idr: ppn,
    total_billed_idr: total,
    paid_now_idr: paidNow,
    receivable_due_idr: receivable,
    gateway_fee_idr: gatewayFee,
    cogs_ai_reserve_idr: cogs,
    sales_commission_idr: commission,
    net_margin_idr: netMargin,
  };
}

export async function fetchPricingPlans(): Promise<PricingPlan[]> {
  try {
    const { data, error } = await supabase
      .from('pricing_plans')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });
    if (error || !data?.length) return DEFAULT_PRICING_PLANS;
    return data as PricingPlan[];
  } catch {
    return DEFAULT_PRICING_PLANS;
  }
}

export async function fetchPaymentChannels(): Promise<PaymentChannel[]> {
  try {
    const { data, error } = await supabase
      .from('payment_channels')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });
    if (error || !data?.length) return DEFAULT_PAYMENT_CHANNEL_TEMPLATES;
    return data as PaymentChannel[];
  } catch {
    return DEFAULT_PAYMENT_CHANNEL_TEMPLATES;
  }
}

export async function fetchMyBillingOrders(userId: string): Promise<BillingOrder[]> {
  try {
    const { data, error } = await supabase
      .from('billing_orders')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(50);
    if (error || !data) return [];
    return data as BillingOrder[];
  } catch {
    return [];
  }
}

export async function submitOrderToSupabase(params: {
  planCode: string;
  billingCycle: BillingCycle;
  seats: number;
  channelCode: string;
  buyerName: string;
  organization?: string;
  paymentRef?: string;
}): Promise<BillingOrder> {
  const { data, error } = await supabase.rpc('submit_billing_order', {
    p_plan_code: params.planCode,
    p_billing_cycle: params.billingCycle,
    p_seats: params.seats,
    p_channel_code: params.channelCode,
    p_buyer_name: params.buyerName,
    p_organization: params.organization || null,
    p_payment_ref: params.paymentRef || '',
  });
  if (error) throw error;
  return data as BillingOrder;
}
