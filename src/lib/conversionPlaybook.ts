import type {
  AdminUserAccount,
  CRMAccount,
  EnterpriseRuntimeSettings,
  LicenseRecord,
} from './enterpriseStore';

export type PlaybookSegment = 'trial_hot' | 'school_champion' | 'churn_rescue';

export interface ConversionPlaybookLead {
  id: string;
  userId: string;
  displayName: string;
  organization: string;
  accountType: 'personal' | 'school';
  role: string;
  educationLevel: AdminUserAccount['education_level'];
  licenseTier: string;
  segment: PlaybookSegment;
  priorityScore: number;
  reason: string;
  daysInactive: number;
  activityCount: number;
  recommendedPlanCode: string;
  estimatedArrIdr: number;
  whatsappPitch: string;
}

export function buildConversionPlaybook(
  users: AdminUserAccount[],
  licenses: LicenseRecord[],
  settings?: Partial<EnterpriseRuntimeSettings>,
): ConversionPlaybookLead[] {
  const nowMs = Date.now();
  const churnThreshold = settings?.churn_inactive_days ?? 14;
  const trialWarnDays = settings?.trial_warning_days ?? 5;
  const out: ConversionPlaybookLead[] = [];

  for (const u of users) {
    if (u.role === 'enterprise_admin') continue;
    const lastActiveMs = u.last_active_at ? new Date(u.last_active_at).getTime() : 0;
    const createdMs = new Date(u.created_at).getTime();
    const daysInactive = lastActiveMs
      ? Math.max(0, Math.floor((nowMs - lastActiveMs) / 86400_000))
      : Math.max(1, Math.floor((nowMs - createdMs) / 86400_000));
    const daysSinceSignup = Math.max(0, Math.floor((nowMs - createdMs) / 86400_000));

    const matchedLic = licenses.find(
      (l) =>
        (u.school_license_code && l.license_key === u.school_license_code) ||
        l.holder_name.toLowerCase() === u.organization.toLowerCase(),
    );

    const actCount = u.activity_count ?? 0;
    const isTrial = u.license_tier === 'free' || matchedLic?.status === 'Trial';

    // 1. Hot Trial Conversion Candidate (active trial or >= 5 activity sessions or near end of 14-day trial)
    if (isTrial && daysInactive <= churnThreshold && (actCount >= 5 || daysSinceSignup >= 14 - trialWarnDays)) {
      const isSchoolCandidate = u.account_type === 'school' || u.role === 'teacher' || u.role === 'school_admin';
      const recPlan = isSchoolCandidate
        ? 'school_flat'
        : u.education_level === 'sma' || u.education_level === 'smp' || u.education_level === 'umum'
          ? 'personal_sma'
          : 'personal_sd';
      const estArr = isSchoolCandidate ? 12000000 : recPlan === 'personal_sma' ? 590000 : 390000;
      const daysLeft = Math.max(0, 14 - daysSinceSignup);

      out.push({
        id: `pb-trial-${u.id}`,
        userId: u.id,
        displayName: u.display_name,
        organization: u.organization && u.organization !== '—' ? u.organization : 'Akun Mandiri',
        accountType: u.account_type,
        role: u.role,
        educationLevel: u.education_level,
        licenseTier: u.license_tier,
        segment: 'trial_hot',
        priorityScore: 90 + Math.min(10, actCount),
        reason:
          daysLeft <= trialWarnDays
            ? `Masa Trial 14 Hari tersisa ~${daysLeft} hari · sudah ${actCount} sesi aktif`
            : `Engagement Trial tinggi (${actCount} sesi di jenjang ${u.education_level.toUpperCase()}) — siap ditawari paket tahunan`,
        daysInactive,
        activityCount: actCount,
        recommendedPlanCode: recPlan,
        estimatedArrIdr: estArr,
        whatsappPitch: isSchoolCandidate
          ? `Halo ${u.display_name} (${u.organization}), tim Jarimatika 3D melihat kelas uji coba di jenjang ${u.education_level.toUpperCase()} aktif sekali (${actCount} sesi). Kami siapkan Paket Sekolah Flat Rp 12 juta/thn untuk 160 kursi (150 siswa + 10 guru) lengkap dengan SIM Sekolah & Rapor PDF A4. Mau kami kirimkan Proposal & RAB resminya?`
          : `Halo ${u.display_name}, senang melihat aktivitas belajar Jarimatika 3D jenjang ${u.education_level.toUpperCase()} (${actCount} sesi) berjalan lancar! Agar progres dan AI Kak Nara/Raka tetap terbuka penuh setelah Trial 14 Hari, tersedia paket hemat mulai Rp 39.000/bulan atau tahunan. Mau kami bantu aktivasi?`,
      });
      continue;
    }

    // 2. School / Power Champion Expansion Candidate
    if (
      (u.account_type === 'school' || u.role === 'teacher' || u.role === 'school_admin' || actCount >= 25) &&
      daysInactive <= 10
    ) {
      out.push({
        id: `pb-champ-${u.id}`,
        userId: u.id,
        displayName: u.display_name,
        organization: u.organization && u.organization !== '—' ? u.organization : 'Champion Sekolah',
        accountType: u.account_type,
        role: u.role,
        educationLevel: u.education_level,
        licenseTier: u.license_tier,
        segment: 'school_champion',
        priorityScore: 75 + Math.min(15, Math.round(actCount / 2)),
        reason: `Pengguna Champion (${actCount} sesi, aktif ${daysInactive === 0 ? 'hari ini' : `${daysInactive} hari lalu`}) — cocok untuk ekspansi kursi / multi-jenjang`,
        daysInactive,
        activityCount: actCount,
        recommendedPlanCode: u.account_type === 'school' ? 'school_enterprise' : 'personal_family',
        estimatedArrIdr: u.account_type === 'school' ? 18000000 : 890000,
        whatsappPitch: `Halo ${u.display_name}, terima kasih telah menjadi pengguna aktif Jarimatika 3D (${actCount} sesi). Jika ingin menambah kuota kelas lintas jenjang atau mengaktifkan paket Keluarga/Sekolah Multi-Jenjang dengan laporan Rapor A4, tim kami siap bantu buatkan rincian anggarannya.`,
      });
      continue;
    }

    // 3. Churn Rescue Candidate (inactive >= churnThreshold days)
    if (daysInactive >= churnThreshold) {
      out.push({
        id: `pb-churn-${u.id}`,
        userId: u.id,
        displayName: u.display_name,
        organization: u.organization && u.organization !== '—' ? u.organization : 'Akun Mandiri',
        accountType: u.account_type,
        role: u.role,
        educationLevel: u.education_level,
        licenseTier: u.license_tier,
        segment: 'churn_rescue',
        priorityScore: Math.min(88, 50 + daysInactive),
        reason: `Tidak aktif ${daysInactive} hari (terakhir ${u.last_seen_path || 'login awal'}) — perlu sapaan re-aktivasi Kak Nara`,
        daysInactive,
        activityCount: actCount,
        recommendedPlanCode: u.account_type === 'school' ? 'school_sd' : 'personal_sd',
        estimatedArrIdr: u.account_type === 'school' ? 9000000 : 390000,
        whatsappPitch: `Halo ${u.display_name}, apa kabar? Kak Nara & Kak Raka di Jarimatika 3D kangen menemani latihan berhitung 3D di jenjang ${u.education_level.toUpperCase()} nih. Jika ada kendala akses atau ingin panduan onboarding singkat 10 menit untuk siswa/guru, balas pesan ini ya!`,
      });
    }
  }

  return out.sort((a, b) => b.priorityScore - a.priorityScore);
}

export function playbookLeadToCRM(lead: ConversionPlaybookLead): Omit<CRMAccount, 'id' | 'created_at'> {
  return {
    name: lead.organization !== 'Akun Mandiri' ? lead.organization : lead.displayName,
    account_type: lead.accountType === 'school' ? 'B2B_School' : 'B2C',
    education_level: lead.educationLevel,
    contact_name: lead.displayName,
    contact_email: '',
    phone: '',
    stage: lead.segment === 'trial_hot' ? 'Demo' : lead.segment === 'school_champion' ? 'Negosiasi' : 'Prospek',
    seats: lead.accountType === 'school' ? 160 : 1,
    arr_idr: lead.estimatedArrIdr,
    notes: `[Playbook ${lead.segment}] ${lead.reason}`,
  };
}
