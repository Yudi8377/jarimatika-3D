import { supabase } from './supabaseClient';
import {
  DEFAULT_CMS_FEATURES,
  DEFAULT_CMS_MENUS,
  DEFAULT_RELEASES,
  fetchPublicCMSConfig,
  type CMSFeatureFlag,
  type CMSMenu,
  type SoftwareRelease,
} from './cmsConfig';

export function isSuperAdminRole(role: string | null | undefined): boolean {
  return role === 'admin' || role === 'enterprise_admin';
}
import {
  DEFAULT_PAYMENT_CHANNEL_TEMPLATES,
  DEFAULT_PRICING_PLANS,
  type BillingOrder,
  type PaymentChannel,
  type PricingPlan,
} from './pricing';
import {
  DEFAULT_WEBSITE_SECTIONS,
  fetchAllWebsiteSectionsAdmin,
  fetchWebsiteInquiriesAdmin,
  type WebsiteInquiry,
  type WebsiteSection,
} from './websiteCms';

export type {
  BillingOrder,
  CMSFeatureFlag,
  CMSMenu,
  PaymentChannel,
  PricingPlan,
  SoftwareRelease,
  WebsiteInquiry,
  WebsiteSection,
};

// ---------------------------------------------------------------------------
// Enterprise Entity Interfaces (matching Supabase 0003_enterprise_admin.sql)
// ---------------------------------------------------------------------------

export interface CRMAccount {
  id: string;
  name: string;
  account_type: 'B2C' | 'B2B_School' | 'Yayasan' | 'Partner';
  education_level: 'paud' | 'sd' | 'smp' | 'sma' | 'umum';
  contact_name: string;
  contact_email: string;
  phone: string;
  stage: 'Prospek' | 'Demo' | 'Negosiasi' | 'Aktif' | 'Perpanjangan';
  seats: number;
  arr_idr: number;
  notes: string;
  created_at: string;
}

export interface ERPOperation {
  id: string;
  code: string;
  title: string;
  department: 'Operasional' | 'Infrastruktur AI' | 'Logistik' | 'Konten' | 'Support';
  category: 'Asset' | 'Project' | 'Procurement' | 'SLA_Ticket';
  status: 'Planned' | 'In Progress' | 'Completed' | 'Escalated';
  owner_name: string;
  budget_idr: number;
  due_date: string;
  notes: string;
  created_at: string;
}

export interface AccountingTransaction {
  id: string;
  tx_date: string;
  ref_no: string;
  tx_type: 'Revenue' | 'Expense' | 'Tax' | 'Payroll';
  category: string;
  description: string;
  amount_idr: number;
  tax_ppn_idr: number;
  invoice_status: 'Draft' | 'Sent' | 'Paid' | 'Overdue';
  account_name: string;
  created_at: string;
}

export interface LicenseRecord {
  id: string;
  license_key: string;
  holder_name: string;
  holder_email: string;
  plan: 'Trial' | 'Gratis' | 'Siswa Pro' | 'Sekolah' | 'Enterprise';
  education_levels: string[];
  max_seats: number;
  used_seats: number;
  status: 'Active' | 'Trial' | 'Suspended' | 'Expired';
  expires_at: string;
  entitlements: string[];
  created_at: string;
}

export interface HREmployee {
  id: string;
  emp_code: string;
  full_name: string;
  job_title: string;
  department: string;
  employment_type: 'Full-Time' | 'Part-Time' | 'Kontrak';
  status: 'Active' | 'Leave' | 'Inactive';
  base_salary_idr: number;
  allowance_idr: number;
  bpjs_pph_idr: number;
  join_date: string;
}

export interface HRPayrollRun {
  id: string;
  period_label: string;
  total_employees: number;
  gross_total_idr: number;
  deduction_total_idr: number;
  net_total_idr: number;
  status: 'Draft' | 'Approved' | 'Disbursed';
  processed_by: string;
  created_at: string;
}

export interface AdminUserAccount {
  id: string;
  display_name: string;
  account_type: 'school' | 'personal';
  role: 'student' | 'parent' | 'general' | 'teacher' | 'school_admin' | 'enterprise_admin';
  education_level: 'paud' | 'sd' | 'smp' | 'sma' | 'umum';
  organization: string;
  license_tier: 'free' | 'pro' | 'school' | 'enterprise';
  auth_provider_hint: string;
  school_license_code: string;
  last_active_at?: string | null;
  last_seen_path?: string | null;
  activity_count?: number;
  created_at: string;
}

export interface AdminUserAnalytics {
  total_users: number;
  active_today: number;
  active_7d: number;
  active_30d: number;
  inactive_users: number;
  school_users: number;
  personal_users: number;
  total_practice_attempts: number;
  correct_practice_attempts: number;
  accuracy_pct: number;
  avg_response_ms: number;
  level_breakdown?: Record<string, number>;
  tier_breakdown?: Record<string, number>;
}

export interface AuditLog {
  id: string;
  actor_email: string;
  module: string;
  action: string;
  target: string;
  created_at: string;
}

export interface HostMessageTrace {
  agent: string;
  summary: string;
}

export interface HostChatMessage {
  id: string;
  role: 'client' | 'ai_host' | 'human_admin';
  senderLabel: string;
  text: string;
  requiresHuman?: boolean;
  escalationId?: string;
  recommendedPlanCode?: string;
  traces?: HostMessageTrace[];
  timestamp: string;
}

export interface EnterpriseHostSession {
  id: string;
  client_name: string;
  client_org: string;
  client_email: string;
  client_phone: string;
  client_type: 'school' | 'yayasan' | 'bimbel' | 'personal' | 'partner';
  inquiry_id?: string | null;
  status: 'ai_active' | 'needs_human' | 'human_resolved' | 'closed';
  messages: HostChatMessage[];
  recommended_plan_code: string;
  last_agent_summary: string;
  created_at: string;
  updated_at: string;
}

export type EscalationCategory =
  | 'custom_pricing'
  | 'payment_terms'
  | 'custom_feature'
  | 'legal_mou'
  | 'complaint_sla'
  | 'strategic_partnership'
  | 'other';

export interface EnterpriseEscalation {
  id: string;
  session_id?: string | null;
  inquiry_id?: string | null;
  client_name: string;
  client_org: string;
  client_contact: string;
  category: EscalationCategory;
  client_question: string;
  ai_reason: string;
  ai_draft_reply: string;
  human_decision: string;
  human_reply: string;
  priority: 'normal' | 'high' | 'urgent';
  status: 'pending_human' | 'in_review' | 'answered' | 'dismissed';
  assigned_to: string;
  resolved_by: string;
  resolved_at?: string | null;
  created_at: string;
}

export interface RABLineItem {
  id: string;
  name: string;
  spec: string;
  qty: number;
  unit: string;
  unitPrice: number;
  bosAccount: string;
}

export interface EnterpriseProposal {
  id: string;
  proposal_no: string;
  title: string;
  client_name: string;
  client_org: string;
  client_email: string;
  client_phone: string;
  client_npsn: string;
  client_city: string;
  account_type: 'school' | 'personal';
  plan_code: string;
  selected_levels: string[];
  student_seats: number;
  teacher_seats: number;
  duration_years: number;
  payment_scheme: string;
  include_ppn: boolean;
  discount_percent: number;
  rab_items: RABLineItem[];
  dpp_idr: number;
  ppn_11_idr: number;
  total_idr: number;
  estimated_cost_idr: number;
  net_margin_idr: number;
  notes: string;
  status: 'Draft' | 'Sent' | 'Negotiation' | 'Approved' | 'Converted';
  requires_human_approval: boolean;
  valid_until: string;
  public_token?: string;
  proforma_no?: string;
  spk_no?: string;
  bast_no?: string;
  client_signed_by?: string;
  client_signed_role?: string;
  client_signed_at?: string | null;
  client_approval_note?: string;
  converted_order_id?: string | null;
  created_at: string;
  updated_at: string;
}

export interface EnterpriseRuntimeSettings {
  host_name: string;
  alert_webhook_url: string;
  webhook_provider: string;
  auto_notify_escalations: boolean;
  trial_warning_days: number;
  churn_inactive_days: number;
}

export interface EnterpriseSnapshot {
  mode: 'live_supabase' | 'sandbox_preview';
  crm: CRMAccount[];
  erp: ERPOperation[];
  accounting: AccountingTransaction[];
  licenses: LicenseRecord[];
  employees: HREmployee[];
  payrollRuns: HRPayrollRun[];
  menus: CMSMenu[];
  features: CMSFeatureFlag[];
  releases: SoftwareRelease[];
  users: AdminUserAccount[];
  pricingPlans: PricingPlan[];
  paymentChannels: PaymentChannel[];
  billingOrders: BillingOrder[];
  websiteSections: WebsiteSection[];
  websiteInquiries: WebsiteInquiry[];
  hostSessions: EnterpriseHostSession[];
  escalations: EnterpriseEscalation[];
  proposals: EnterpriseProposal[];
  runtimeSettings?: EnterpriseRuntimeSettings;
  userAnalytics?: AdminUserAnalytics | null;
  auditLogs: AuditLog[];
}

const SANDBOX_STORAGE_KEY = 'jarimatika_enterprise_sandbox_v2';

function createDefaultSandbox(): EnterpriseSnapshot {
  return {
    mode: 'sandbox_preview',
    crm: [
      {
        id: 'crm-1',
        name: 'SD Islam Al-Azhar Mojokerto',
        account_type: 'B2B_School',
        education_level: 'sd',
        contact_name: 'Hj. Ratna Sari, M.Pd',
        contact_email: 'kurikulum@alazhar-mjk.sch.id',
        phone: '0812-3401-8821',
        stage: 'Aktif',
        seats: 240,
        arr_idr: 36000000,
        notes: 'Implementasi Fase A–C + pelatihan 14 guru kelas.',
        created_at: '2026-11-12T08:00:00Z',
      },
      {
        id: 'crm-2',
        name: 'SMP Negeri 1 Surabaya',
        account_type: 'B2B_School',
        education_level: 'smp',
        contact_name: 'Drs. Bambang Hermawan',
        contact_email: 'bambang@smpn1sby.sch.id',
        phone: '0813-5520-1190',
        stage: 'Negosiasi',
        seats: 400,
        arr_idr: 54000000,
        notes: 'Fokus Fase D: bilangan bulat, aljabar linear, & perkalian 11–15.',
        created_at: '2026-12-04T10:00:00Z',
      },
      {
        id: 'crm-3',
        name: 'SMA Negeri 5 Bandung',
        account_type: 'B2B_School',
        education_level: 'sma',
        contact_name: 'Ibu Nadia Kusuma',
        contact_email: 'nadia.math@sman5bdg.sch.id',
        phone: '0811-2244-7765',
        stage: 'Aktif',
        seats: 320,
        arr_idr: 48000000,
        notes: 'Modul Trigonometri 5 Jari & Persiapan UTBK Kalkulus.',
        created_at: '2026-11-28T09:30:00Z',
      },
      {
        id: 'crm-4',
        name: 'Yayasan PAUD Bintang Ceria',
        account_type: 'Yayasan',
        education_level: 'paud',
        contact_name: 'Bunda Melati',
        contact_email: 'melati@bintangceria.id',
        phone: '0856-7788-9901',
        stage: 'Demo',
        seats: 90,
        arr_idr: 12000000,
        notes: 'Membutuhkan mode suara Kak Nara lambat untuk anak usia 4–6 tahun.',
        created_at: '2026-12-18T11:15:00Z',
      },
      {
        id: 'crm-5',
        name: 'Budi Santoso (Keluarga Pro)',
        account_type: 'B2C',
        education_level: 'sd',
        contact_name: 'Budi Santoso',
        contact_email: 'budi.santoso@gmail.com',
        phone: '0818-9902-3411',
        stage: 'Aktif',
        seats: 3,
        arr_idr: 588000,
        notes: 'Langganan tahunan keluarga (2 anak SD + 1 SMP).',
        created_at: '2026-12-22T14:20:00Z',
      },
    ],
    erp: [
      {
        id: 'erp-1',
        code: 'ERP-INF-01',
        title: 'Optimalisasi Edge Function & Cache Audio Studio CDN',
        department: 'Infrastruktur AI',
        category: 'Project',
        status: 'In Progress',
        owner_name: 'Dimas Wijaya',
        budget_idr: 14500000,
        due_date: '2027-01-15',
        notes: 'Menurunkan latensi pemutaran MP3 & TTS < 150ms di jaringan seluler.',
        created_at: '2026-12-10T08:00:00Z',
      },
      {
        id: 'erp-2',
        code: 'ERP-LOG-02',
        title: 'Pengadaan 25 Unit Kit Peraga Jarimatika & Tablet Lab SD',
        department: 'Logistik',
        category: 'Procurement',
        status: 'Completed',
        owner_name: 'Siti Rahmawati',
        budget_idr: 28000000,
        due_date: '2026-12-26',
        notes: 'Terkirim ke SD Al-Azhar Mojokerto & PAUD mitra.',
        created_at: '2026-12-01T08:00:00Z',
      },
      {
        id: 'erp-3',
        code: 'ERP-SLA-03',
        title: 'Tiket SLA #408 — Kalibrasi Fallback WebGL Chromebook Sekolah',
        department: 'Support',
        category: 'SLA_Ticket',
        status: 'Completed',
        owner_name: 'Dimas Wijaya',
        budget_idr: 0,
        due_date: '2026-12-29',
        notes: 'Selesai dengan aktivasi otomatis Mode Alternatif Canvas 2D.',
        created_at: '2026-12-28T07:00:00Z',
      },
      {
        id: 'erp-4',
        code: 'ERP-KNT-04',
        title: 'Produksi Modul Video & Audio Kurikulum Merdeka Fase E–F',
        department: 'Konten',
        category: 'Project',
        status: 'Planned',
        owner_name: 'Dr. Raka Pratama',
        budget_idr: 9500000,
        due_date: '2027-01-28',
        notes: 'Penambahan latihan integral tentu dan sudut radian.',
        created_at: '2026-12-27T08:00:00Z',
      },
    ],
    accounting: [
      {
        id: 'acc-1',
        tx_date: '2026-12-05',
        ref_no: 'INV-2026-1201',
        tx_type: 'Revenue',
        category: 'Lisensi B2B Sekolah',
        description: 'Kontrak Tahunan SD Islam Al-Azhar Mojokerto (240 kursi)',
        amount_idr: 36000000,
        tax_ppn_idr: 3960000,
        invoice_status: 'Paid',
        account_name: 'Bank Mandiri Operasional',
        created_at: '2026-12-05T09:00:00Z',
      },
      {
        id: 'acc-2',
        tx_date: '2026-12-12',
        ref_no: 'INV-2026-1208',
        tx_type: 'Revenue',
        category: 'Lisensi B2B Sekolah',
        description: 'Kontrak Tahunan SMA Negeri 5 Bandung (320 kursi)',
        amount_idr: 48000000,
        tax_ppn_idr: 5280000,
        invoice_status: 'Paid',
        account_name: 'Bank Mandiri Operasional',
        created_at: '2026-12-12T09:00:00Z',
      },
      {
        id: 'acc-3',
        tx_date: '2026-12-18',
        ref_no: 'INV-2026-1215',
        tx_type: 'Revenue',
        category: 'Langganan B2C Pro',
        description: 'Rekap Langganan Siswa Pro & Keluarga Desember (48 akun)',
        amount_idr: 14400000,
        tax_ppn_idr: 1584000,
        invoice_status: 'Paid',
        account_name: 'Midtrans Settlement VA',
        created_at: '2026-12-18T12:00:00Z',
      },
      {
        id: 'acc-4',
        tx_date: '2026-12-22',
        ref_no: 'BILL-2026-1204',
        tx_type: 'Expense',
        category: 'Cloud & AI Infrastructure',
        description: 'Supabase Cloud, Edge Compute & Multi-Provider AI Quota',
        amount_idr: 4850000,
        tax_ppn_idr: 0,
        invoice_status: 'Paid',
        account_name: 'Kartu Korporat Cloud',
        created_at: '2026-12-22T15:00:00Z',
      },
      {
        id: 'acc-5',
        tx_date: '2026-12-25',
        ref_no: 'PAY-2026-12',
        tx_type: 'Payroll',
        category: 'Gaji & Tunjangan Tim',
        description: 'Penggajian 5 Pegawai Inti Periode Desember 2026',
        amount_idr: 46750000,
        tax_ppn_idr: 0,
        invoice_status: 'Paid',
        account_name: 'Bank BCA Payroll',
        created_at: '2026-12-25T10:00:00Z',
      },
    ],
    licenses: [
      {
        id: 'lic-1',
        license_key: 'JRM-ENT-2026-ALZHR9',
        holder_name: 'SD Islam Al-Azhar Mojokerto',
        holder_email: 'kurikulum@alazhar-mjk.sch.id',
        plan: 'Enterprise',
        education_levels: ['paud', 'sd'],
        max_seats: 240,
        used_seats: 198,
        status: 'Active',
        expires_at: '2027-12-05',
        entitlements: ['3d_hands', 'ai_companion', 'ai_cloud_tts', 'curriculum_pro', 'parent_report'],
        created_at: '2026-12-05T09:00:00Z',
      },
      {
        id: 'lic-2',
        license_key: 'JRM-SCH-2026-SMAN5B',
        holder_name: 'SMA Negeri 5 Bandung',
        holder_email: 'nadia.math@sman5bdg.sch.id',
        plan: 'Sekolah',
        education_levels: ['sma'],
        max_seats: 320,
        used_seats: 276,
        status: 'Active',
        expires_at: '2027-12-12',
        entitlements: ['3d_hands', 'ai_companion', 'trigonometry_calc', 'curriculum_pro'],
        created_at: '2026-12-12T09:00:00Z',
      },
      {
        id: 'lic-3',
        license_key: 'JRM-PRO-2026-BUDI03',
        holder_name: 'Budi Santoso (Family)',
        holder_email: 'budi.santoso@gmail.com',
        plan: 'Siswa Pro',
        education_levels: ['sd', 'smp'],
        max_seats: 3,
        used_seats: 3,
        status: 'Active',
        expires_at: '2027-12-22',
        entitlements: ['3d_hands', 'ai_companion', 'parent_report'],
        created_at: '2026-12-22T14:20:00Z',
      },
      {
        id: 'lic-4',
        license_key: 'JRM-TRL-2026-SDDEMO',
        holder_name: 'Sekolah Uji Coba SD/PAUD (Trial 30 Hari)',
        holder_email: 'trial-sd@jarimatika3d.id',
        plan: 'Trial',
        education_levels: ['paud', 'sd'],
        max_seats: 30,
        used_seats: 2,
        status: 'Trial',
        expires_at: '2027-01-29',
        entitlements: ['3d_hands', 'ai_companion', 'curriculum_pro', 'parent_report'],
        created_at: '2026-12-30T03:00:00Z',
      },
    ],
    employees: [
      {
        id: 'emp-1',
        emp_code: 'EMP-001',
        full_name: 'Dr. Raka Pratama',
        job_title: 'Lead Curriculum & Math Tutor',
        department: 'Kurikulum & Pedagogi',
        employment_type: 'Full-Time',
        status: 'Active',
        base_salary_idr: 10500000,
        allowance_idr: 1500000,
        bpjs_pph_idr: 650000,
        join_date: '2025-03-01',
      },
      {
        id: 'emp-2',
        emp_code: 'EMP-002',
        full_name: 'Nara Putri, M.Psi',
        job_title: 'AI Companion & Child Pedagogy Lead',
        department: 'AI & Suara',
        employment_type: 'Full-Time',
        status: 'Active',
        base_salary_idr: 9500000,
        allowance_idr: 1250000,
        bpjs_pph_idr: 550000,
        join_date: '2025-04-15',
      },
      {
        id: 'emp-3',
        emp_code: 'EMP-003',
        full_name: 'Dimas Wijaya',
        job_title: 'Senior 3D WebGL & Fullstack Engineer',
        department: 'Engineering',
        employment_type: 'Full-Time',
        status: 'Active',
        base_salary_idr: 12000000,
        allowance_idr: 1500000,
        bpjs_pph_idr: 800000,
        join_date: '2025-02-10',
      },
      {
        id: 'emp-4',
        emp_code: 'EMP-004',
        full_name: 'Siti Rahmawati',
        job_title: 'Enterprise B2B School Partnerships',
        department: 'Sales & CRM',
        employment_type: 'Full-Time',
        status: 'Active',
        base_salary_idr: 7500000,
        allowance_idr: 1500000,
        bpjs_pph_idr: 400000,
        join_date: '2025-06-01',
      },
      {
        id: 'emp-5',
        emp_code: 'EMP-005',
        full_name: 'Hendro Kusuma, Ak',
        job_title: 'Finance, Tax & Accounting Lead',
        department: 'Finance',
        employment_type: 'Full-Time',
        status: 'Active',
        base_salary_idr: 8000000,
        allowance_idr: 1000000,
        bpjs_pph_idr: 450000,
        join_date: '2025-05-12',
      },
    ],
    payrollRuns: [
      {
        id: 'pr-1',
        period_label: 'Desember 2026',
        total_employees: 5,
        gross_total_idr: 54250000,
        deduction_total_idr: 2850000,
        net_total_idr: 51400000,
        status: 'Disbursed',
        processed_by: 'Hendro Kusuma, Ak',
        created_at: '2026-12-25T10:00:00Z',
      },
    ],
    menus: DEFAULT_CMS_MENUS,
    features: DEFAULT_CMS_FEATURES,
    releases: DEFAULT_RELEASES,
    users: [
      {
        id: 'usr-1',
        display_name: 'Ibu Nadia Kusuma, S.Pd',
        account_type: 'school',
        role: 'school_admin',
        education_level: 'sma',
        organization: 'SMA Negeri 5 Bandung',
        license_tier: 'school',
        auth_provider_hint: 'school',
        school_license_code: 'JRM-SCH-2026-SMAN5B',
        created_at: '2026-12-12T09:00:00Z',
      },
      {
        id: 'usr-2',
        display_name: 'Pak Arif Rahman (Guru Kelas 4)',
        account_type: 'school',
        role: 'teacher',
        education_level: 'sd',
        organization: 'SDN 01 Menteng Jakarta',
        license_tier: 'enterprise',
        auth_provider_hint: 'gmail',
        school_license_code: 'JRM-ENT-2026-SDN01M',
        created_at: '2026-12-15T10:20:00Z',
      },
      {
        id: 'usr-3',
        display_name: 'Rafi Pratama (Siswa Kelas 11)',
        account_type: 'school',
        role: 'student',
        education_level: 'sma',
        organization: 'SMA Negeri 5 Bandung',
        license_tier: 'school',
        auth_provider_hint: 'school',
        school_license_code: 'JRM-SCH-2026-SMAN5B',
        created_at: '2026-12-18T11:30:00Z',
      },
      {
        id: 'usr-4',
        display_name: 'Budi Santoso (Wali Murid)',
        account_type: 'personal',
        role: 'parent',
        education_level: 'sd',
        organization: 'Personal / Keluarga',
        license_tier: 'pro',
        auth_provider_hint: 'gmail',
        school_license_code: '',
        created_at: '2026-12-22T14:25:00Z',
      },
      {
        id: 'usr-5',
        display_name: 'Alya Putri (Belajar Mandiri)',
        account_type: 'personal',
        role: 'student',
        education_level: 'paud',
        organization: 'Personal / Keluarga',
        license_tier: 'free',
        auth_provider_hint: 'gmail',
        school_license_code: '',
        created_at: '2026-12-27T08:40:00Z',
      },
    ],
    auditLogs: [
      {
        id: 'aud-1',
        actor_email: 'admin@jarimatika3d.id',
        module: 'CMS Releases',
        action: 'PUBLISH_RELEASE',
        target: 'v2.4.0',
        created_at: '2026-12-29T08:00:00Z',
      },
      {
        id: 'aud-2',
        actor_email: 'hendro@jarimatika3d.id',
        module: 'HRD & Payroll',
        action: 'DISBURSE_PAYROLL',
        target: 'Desember 2026 (5 pegawai)',
        created_at: '2026-12-25T10:05:00Z',
      },
    ],
    pricingPlans: DEFAULT_PRICING_PLANS,
    paymentChannels: DEFAULT_PAYMENT_CHANNEL_TEMPLATES,
    billingOrders: [
      {
        id: 'ord-1',
        invoice_no: 'INV-20261229-SDN01',
        buyer_name: 'Ibu Sari Wijayanti (Bendahara BOS)',
        buyer_email: 'bendahara@sdn01mojokerto.sch.id',
        organization: 'SDN 01 Mojokerto',
        account_type: 'school',
        education_level: 'sd',
        plan_code: 'school_sd',
        billing_cycle: 'school_dp50',
        seats: 120,
        dpp_idr: 18000000,
        ppn_11_idr: 1980000,
        total_billed_idr: 19980000,
        paid_now_idr: 9990000,
        receivable_due_idr: 9990000,
        gateway_fee_idr: 0,
        cogs_ai_reserve_idr: 2160000,
        sales_commission_idr: 900000,
        net_margin_idr: 14940000,
        channel_code: 'BCA_TRANSFER',
        payment_ref: 'TRF-BCA-BOS-88412',
        status: 'Waiting Verification',
        created_at: '2026-12-29T07:45:00Z',
      },
      {
        id: 'ord-2',
        invoice_no: 'INV-20261229-UMUM02',
        buyer_name: 'Nadia Putri',
        buyer_email: 'nadia.umum@gmail.com',
        organization: 'Pengguna Umum / SNBT',
        account_type: 'personal',
        education_level: 'umum',
        plan_code: 'personal_sma',
        billing_cycle: 'annual',
        seats: 1,
        dpp_idr: 531532,
        ppn_11_idr: 58468,
        total_billed_idr: 590000,
        paid_now_idr: 590000,
        receivable_due_idr: 0,
        gateway_fee_idr: 4130,
        cogs_ai_reserve_idr: 60000,
        sales_commission_idr: 0,
        net_margin_idr: 467402,
        channel_code: 'GOPAY_QRIS',
        payment_ref: 'QRIS-GP-991042',
        status: 'Waiting Verification',
        created_at: '2026-12-29T08:15:00Z',
      },
    ],
    websiteSections: DEFAULT_WEBSITE_SECTIONS,
    websiteInquiries: [],
    hostSessions: [
      {
        id: 'hs-seed-1',
        client_name: 'Drs. H. Ahmad Fauzi, M.Pd',
        client_org: 'Yayasan Pendidikan Al-Hikmah Jawa Timur',
        client_email: 'pengadaan@alhikmah-jatim.sch.id',
        client_phone: '0812-3400-8899',
        client_type: 'yayasan',
        status: 'needs_human',
        recommended_plan_code: 'school_enterprise',
        last_agent_summary:
          'Eskalasi Human Approval: permintaan diskon multi-tahun 25% & termin pencairan BOS tahap 2 tanpa DP.',
        created_at: '2026-12-29T07:30:00Z',
        updated_at: '2026-12-29T07:35:08Z',
        messages: [
          {
            id: 'msg-seed-1',
            role: 'client',
            senderLabel: 'Drs. H. Ahmad Fauzi, M.Pd',
            text: 'Halo, kami dari Yayasan Al-Hikmah berencana berlangganan Jarimatika 3D untuk 650 kursi SD, SMP, dan SMA. Apakah tersedia rapor A4 ber-Kop Yayasan?',
            timestamp: '2026-12-29T07:30:00Z',
          },
          {
            id: 'msg-seed-2',
            role: 'ai_host',
            senderLabel: 'Sinta · Live Host Multi-Agen AI',
            text: 'Selamat datang Bapak Ahmad Fauzi! Untuk 650 kursi SD–SMA, kami rekomendasikan paket Yayasan / Dinas Multi-Sekolah (Rp 72.000/kursi/tahun, min. 500 kursi). SIM Sekolah sudah memiliki pengaturan Kop Yayasan/Sekolah, Logo, NPSN, KKM, & Cetak Rapor PDF A4.',
            recommendedPlanCode: 'school_enterprise',
            traces: [
              { agent: 'Agen Produk & Kurikulum', summary: 'Menjelaskan SIM Sekolah, Kop Yayasan, & Rapor PDF A4' },
              { agent: 'Agen Harga & BOS', summary: '650 kursi x Rp 72.000 = DPP Rp 46.800.000 + PPN 11% = Rp 51.948.000/tahun' },
            ],
            timestamp: '2026-12-29T07:30:05Z',
          },
          {
            id: 'msg-seed-3',
            role: 'client',
            senderLabel: 'Drs. H. Ahmad Fauzi, M.Pd',
            text: 'Jika kami kontrak 2 tahun dan minta diskon khusus 25% serta bayar menunggu pencairan BOS tahap 2 tanpa DP dulu, apakah bisa?',
            timestamp: '2026-12-29T07:35:00Z',
          },
          {
            id: 'msg-seed-4',
            role: 'ai_host',
            senderLabel: 'Sinta · Gatekeeper Eskalasi Manusia',
            text: 'Terima kasih atas rencana komitmen 2 tahun Yayasan Al-Hikmah. Permintaan diskon khusus 25% dan pembayaran tanpa DP menunggu BOS tahap 2 memerlukan otorisasi Tim Manajemen. Pertanyaan Anda telah kami teruskan ke pengambil keputusan manusia untuk balasan resmi.',
            requiresHuman: true,
            escalationId: 'esc-seed-1',
            traces: [
              { agent: 'Agen Eskalasi HITL', summary: 'Terdeteksi negosiasi diskon >10% & termin khusus -> eskalasi manusia' },
            ],
            timestamp: '2026-12-29T07:35:08Z',
          },
        ],
      },
    ],
    escalations: [
      {
        id: 'esc-seed-1',
        session_id: 'hs-seed-1',
        client_name: 'Drs. H. Ahmad Fauzi, M.Pd',
        client_org: 'Yayasan Pendidikan Al-Hikmah Jawa Timur',
        client_contact: 'pengadaan@alhikmah-jatim.sch.id · 0812-3400-8899',
        category: 'custom_pricing',
        client_question:
          'Jika kami kontrak 2 tahun dan minta diskon khusus 25% serta bayar menunggu pencairan BOS tahap 2 tanpa DP dulu, apakah bisa?',
        ai_reason:
          'Diskon 25% melebihi batas standar katalog (maks 10%) serta permintaan termin non-standar tanpa DP.',
        ai_draft_reply:
          'Yth. Bapak Ahmad Fauzi (Yayasan Al-Hikmah), terima kasih atas rencana kontrak 2 tahun untuk 650 kursi. Manajemen menyetujui diskon khusus multi-tahun 15% + fasilitas SPK resmi menunggu pencairan BOS Tahap 2 dengan surat komitmen yayasan. Apakah berkenan kami kirimkan Proposal & RAB final?',
        human_decision: '',
        human_reply: '',
        priority: 'urgent',
        status: 'pending_human',
        assigned_to: 'Direktur & Finance Lead',
        resolved_by: '',
        created_at: '2026-12-29T07:35:08Z',
      },
    ],
    proposals: [
      {
        id: 'prop-seed-1',
        proposal_no: 'PROP/JRM/2026/001',
        public_token: 'f11268bf3d21cd5ae1479fff8210120e',
        proforma_no: 'INV-PF/JRM/2026/001',
        spk_no: 'SPK/JRM/2026/001',
        bast_no: 'BAST/JRM/2026/001',
        title: 'Proposal Implementasi Jarimatika 3D & SIM Pembelajaran Matematika (160 Kursi)',
        client_name: 'Ibu Sari Wijayanti (Kepala Sekolah)',
        client_org: 'SDN 01 Mojokerto',
        client_email: 'kepsek@sdn01mojokerto.sch.id',
        client_phone: '0813-5500-1122',
        client_npsn: '20534101',
        client_city: 'Kota Mojokerto, Jawa Timur',
        account_type: 'school',
        plan_code: 'school_flat',
        selected_levels: ['paud', 'sd'],
        student_seats: 150,
        teacher_seats: 10,
        duration_years: 1,
        payment_scheme: 'school_dp50',
        include_ppn: true,
        discount_percent: 0,
        rab_items: [
          {
            id: 'rab-1',
            name: 'Lisensi Paket Sekolah Flat Jarimatika 3D (150 Siswa + 10 Guru)',
            spec: 'Akses APK Tangan 3D, Audio Kak Nara/Raka, & Portal SIM Sekolah (/school/) 12 bulan',
            qty: 1,
            unit: 'Paket/Tahun',
            unitPrice: 12000000,
            bosAccount: '5.1.02.01 Belanja Jasa Pendidikan / Platform Digital BOS',
          },
          {
            id: 'rab-2',
            name: 'Setup Awal Kop Surat Sekolah, Master Roster & Pelatihan Guru Online (1x)',
            spec: 'Konfigurasi NPSN, kelas, & bimbingan teknis guru Matematika',
            qty: 1,
            unit: 'Sesi',
            unitPrice: 0,
            bosAccount: 'Bundled Gratis',
          },
        ],
        dpp_idr: 12000000,
        ppn_11_idr: 1320000,
        total_idr: 13320000,
        estimated_cost_idr: 1920000,
        net_margin_idr: 10080000,
        notes: 'Faktur resmi BOS tersedia; skema DP 50% saat aktivasi lisensi dan pelunasan 50% NET-30.',
        status: 'Sent',
        requires_human_approval: false,
        valid_until: '2027-01-28',
        created_at: '2026-12-29T07:00:00Z',
        updated_at: '2026-12-29T07:00:00Z',
      },
    ],
    runtimeSettings: {
      host_name: 'Sinta',
      alert_webhook_url: '',
      webhook_provider: 'auto',
      auto_notify_escalations: true,
      trial_warning_days: 5,
      churn_inactive_days: 14,
    },
    userAnalytics: null,
  };
}

export function loadSandboxSnapshot(): EnterpriseSnapshot {
  try {
    const raw = localStorage.getItem(SANDBOX_STORAGE_KEY);
    if (!raw) return createDefaultSandbox();
    const parsed = JSON.parse(raw) as Partial<EnterpriseSnapshot>;
    const def = createDefaultSandbox();
    return {
      ...def,
      ...parsed,
      mode: 'sandbox_preview',
      menus: parsed.menus?.length ? parsed.menus : def.menus,
      features: parsed.features?.length ? parsed.features : def.features,
      releases: parsed.releases?.length ? parsed.releases : def.releases,
      users: parsed.users?.length ? parsed.users : def.users,
      pricingPlans: parsed.pricingPlans?.length ? parsed.pricingPlans : def.pricingPlans,
      paymentChannels: parsed.paymentChannels?.length ? parsed.paymentChannels : def.paymentChannels,
      billingOrders: parsed.billingOrders?.length ? parsed.billingOrders : def.billingOrders,
      websiteSections: parsed.websiteSections?.length ? parsed.websiteSections : def.websiteSections,
      websiteInquiries: parsed.websiteInquiries ?? def.websiteInquiries,
      hostSessions: parsed.hostSessions?.length ? parsed.hostSessions : def.hostSessions,
      escalations: parsed.escalations?.length ? parsed.escalations : def.escalations,
      proposals: parsed.proposals?.length ? parsed.proposals : def.proposals,
    };
  } catch {
    return createDefaultSandbox();
  }
}

export function resetSandboxSnapshot(): EnterpriseSnapshot {
  const fresh = createDefaultSandbox();
  saveSandboxSnapshot(fresh);
  return fresh;
}

export function saveSandboxSnapshot(snap: EnterpriseSnapshot) {
  try {
    localStorage.setItem(SANDBOX_STORAGE_KEY, JSON.stringify(snap));
  } catch {
    // ignore storage quota errors
  }
}

export { fetchPublicCMSConfig };

// Load full Enterprise Snapshot: Live Postgres for verified enterprise_admin, Sandbox Preview otherwise
export async function loadEnterpriseSnapshot(role: string | null | undefined): Promise<EnterpriseSnapshot> {
  const local = loadSandboxSnapshot();
  if (!isSuperAdminRole(role)) {
    const pub = await fetchPublicCMSConfig();
    return { ...local, ...pub, mode: 'sandbox_preview' };
  }

  try {
    const [
      crm,
      erp,
      acc,
      lic,
      emp,
      pr,
      menus,
      feats,
      rels,
      logs,
      profs,
      plansRes,
      chansRes,
      ordersRes,
      analyticsRes,
      webSections,
      webInquiries,
      hostSessionsRes,
      escalationsRes,
      proposalsRes,
      runtimeCfgRes,
    ] = await Promise.all([
      supabase.from('crm_accounts').select('*').order('created_at', { ascending: false }),
      supabase.from('erp_operations').select('*').order('created_at', { ascending: false }),
      supabase.from('accounting_transactions').select('*').order('tx_date', { ascending: false }),
      supabase.from('licenses').select('*').order('created_at', { ascending: false }),
      supabase.from('hr_employees').select('*').order('emp_code', { ascending: true }),
      supabase.from('hr_payroll_runs').select('*').order('created_at', { ascending: false }),
      supabase.from('cms_menus').select('*').order('sort_order', { ascending: true }),
      supabase.from('cms_features').select('*').order('feature_key', { ascending: true }),
      supabase.from('software_releases').select('*').order('released_at', { ascending: false }),
      supabase.from('admin_audit_logs').select('*').order('created_at', { ascending: false }).limit(40),
      supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(300),
      supabase.from('pricing_plans').select('*').order('sort_order', { ascending: true }),
      supabase.from('payment_channels').select('*').order('sort_order', { ascending: true }),
      supabase.from('billing_orders').select('*').order('created_at', { ascending: false }).limit(100),
      supabase.rpc('get_admin_user_analytics'),
      fetchAllWebsiteSectionsAdmin(),
      fetchWebsiteInquiriesAdmin(),
      supabase.from('enterprise_host_sessions').select('*').order('updated_at', { ascending: false }).limit(50),
      supabase.from('enterprise_escalations').select('*').order('created_at', { ascending: false }).limit(100),
      supabase.from('enterprise_proposals').select('*').order('created_at', { ascending: false }).limit(100),
      supabase
        .from('enterprise_runtime_config')
        .select('config_value')
        .eq('config_key', 'live_host_settings')
        .maybeSingle(),
    ]);

    const mappedUsers: AdminUserAccount[] = (profs.data ?? []).map((p: Record<string, unknown>) => ({
      id: String(p.id),
      display_name: String(p.display_name || 'Pengguna APK'),
      account_type: p.account_type === 'school' ? 'school' : 'personal',
      role: (p.role as AdminUserAccount['role']) || 'student',
      education_level: (p.education_level as AdminUserAccount['education_level']) || 'sd',
      organization: String(p.organization || '—'),
      license_tier: (p.license_tier as AdminUserAccount['license_tier']) || 'free',
      auth_provider_hint: String(p.auth_provider_hint || 'email'),
      school_license_code: String(p.school_license_code || ''),
      last_active_at: (p.last_active_at as string | null | undefined) ?? null,
      last_seen_path: (p.last_seen_path as string | null | undefined) ?? null,
      activity_count: Number(p.activity_count ?? 0),
      created_at: String(p.created_at || new Date().toISOString()),
    }));

    return {
      mode: 'live_supabase',
      crm: (crm.data as CRMAccount[]) ?? [],
      erp: (erp.data as ERPOperation[]) ?? [],
      accounting: (acc.data as AccountingTransaction[]) ?? [],
      licenses: (lic.data as LicenseRecord[]) ?? [],
      employees: (emp.data as HREmployee[]) ?? [],
      payrollRuns: (pr.data as HRPayrollRun[]) ?? [],
      menus: menus.data?.length ? (menus.data as CMSMenu[]) : local.menus,
      features: feats.data?.length ? (feats.data as CMSFeatureFlag[]) : local.features,
      releases: rels.data?.length ? (rels.data as SoftwareRelease[]) : local.releases,
      users: mappedUsers,
      pricingPlans: plansRes.data?.length ? (plansRes.data as PricingPlan[]) : local.pricingPlans,
      paymentChannels: chansRes.data?.length
        ? (chansRes.data as PaymentChannel[])
        : local.paymentChannels,
      billingOrders: (ordersRes.data as BillingOrder[]) ?? [],
      websiteSections: webSections.length ? webSections : DEFAULT_WEBSITE_SECTIONS,
      websiteInquiries: webInquiries,
      hostSessions: (hostSessionsRes.data as EnterpriseHostSession[]) ?? [],
      escalations: (escalationsRes.data as EnterpriseEscalation[]) ?? [],
      proposals: (proposalsRes.data as EnterpriseProposal[]) ?? [],
      runtimeSettings: {
        host_name: String((runtimeCfgRes.data?.config_value as Record<string, unknown> | undefined)?.host_name || 'Sinta'),
        alert_webhook_url: String((runtimeCfgRes.data?.config_value as Record<string, unknown> | undefined)?.alert_webhook_url || ''),
        webhook_provider: String((runtimeCfgRes.data?.config_value as Record<string, unknown> | undefined)?.webhook_provider || 'auto'),
        auto_notify_escalations: Boolean((runtimeCfgRes.data?.config_value as Record<string, unknown> | undefined)?.auto_notify_escalations ?? true),
        trial_warning_days: Number((runtimeCfgRes.data?.config_value as Record<string, unknown> | undefined)?.trial_warning_days ?? 5),
        churn_inactive_days: Number((runtimeCfgRes.data?.config_value as Record<string, unknown> | undefined)?.churn_inactive_days ?? 14),
      },
      userAnalytics: (analyticsRes.data as AdminUserAnalytics | null) ?? null,
      auditLogs: (logs.data as AuditLog[]) ?? [],
    };
  } catch {
    return local;
  }
}

export function generateLicenseKey(plan: LicenseRecord['plan']): string {
  const prefix =
    plan === 'Enterprise'
      ? 'JRM-ENT'
      : plan === 'Sekolah'
        ? 'JRM-SCH'
        : plan === 'Trial'
          ? 'JRM-TRL'
          : plan === 'Siswa Pro'
            ? 'JRM-PRO'
            : 'JRM-FRE';
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${prefix}-2026-${rand}`;
}

export function exportRowsToCSV(filename: string, rows: Array<Record<string, unknown>>) {
  if (!rows.length || typeof document === 'undefined') return;
  const headers = Object.keys(rows[0]);
  const lines = [
    headers.join(','),
    ...rows.map((r) =>
      headers
        .map((h) => {
          const val = r[h];
          const str = Array.isArray(val) ? val.join('|') : String(val ?? '');
          return `"${str.replace(/"/g, '""')}"`;
        })
        .join(','),
    ),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
