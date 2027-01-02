import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabaseClient';
import type { AdminUserAccount, LicenseRecord } from '../../lib/enterpriseStore';
import {
  fetchSchoolPanelOverview,
  type SchoolClassroom,
  type SchoolGuardian,
  type SchoolLicenseInfo,
  type SchoolMemberProgress,
  type SchoolOperationStat,
  type SchoolRosterEntry,
  type SchoolSettings,
} from '../../lib/schoolPanel';
import type { SchoolCurriculumUnitOverride } from '../../lib/structuredCurriculum';
import { SchoolWorkspace } from '../school/SchoolWorkspace';

interface Props {
  licenses: LicenseRecord[];
  users: AdminUserAccount[];
  isLivePostgres: boolean;
  onAudit?: (module: string, action: string, target: string) => Promise<void>;
  onUpdateUser?: (
    id: string,
    patch: Partial<Pick<AdminUserAccount, 'school_license_code'>>,
  ) => Promise<void>;
}

const PREVIEW_CLASSROOMS: SchoolClassroom[] = [
  {
    id: 'cls-preview-1',
    school_license_code: 'JRM-ENT-2026-SDN01M',
    teacher_name: 'Ibu Ratna Sari, S.Pd',
    class_name: 'Kelas 4A · Jarimatika 6–10',
    class_code: 'KLS-SDN01-4A',
    education_level: 'sd',
    is_active: true,
    created_at: '2026-12-14T08:15:00Z',
  },
  {
    id: 'cls-preview-2',
    school_license_code: 'JRM-SCH-2026-SMAN5B',
    teacher_name: 'Ibu Nadia Kusuma, M.Pd',
    class_name: 'Kelas 11 IPA · Trigonometri & Kalkulus',
    class_code: 'KLS-SMAN5-11A',
    education_level: 'sma',
    is_active: true,
    created_at: '2026-12-12T09:30:00Z',
  },
  {
    id: 'cls-preview-3',
    school_license_code: 'JRM-TRL-2026-SDDEMO',
    teacher_name: 'Guru Uji Coba SD',
    class_name: 'Kelas 3 Demo · Penjumlahan & Pengurangan',
    class_code: 'KLS-SDDEMO-3',
    education_level: 'sd',
    is_active: true,
    created_at: '2026-12-30T03:10:00Z',
  },
];

const PREVIEW_GUARDIANS: SchoolGuardian[] = [
  {
    id: 'grd-preview-1',
    school_license_code: 'JRM-ENT-2026-SDN01M',
    full_name: 'Bapak Hendra Wijaya',
    relationship: 'Ayah',
    phone: '0812-3456-7801',
    email: 'hendra.wijaya@example.id',
    occupation: 'Wiraswasta',
    address: 'Jl. Mojopahit No. 14, Mojokerto',
    status: 'active',
    created_at: '2026-12-14T08:00:00Z',
  },
  {
    id: 'grd-preview-2',
    school_license_code: 'JRM-ENT-2026-SDN01M',
    full_name: 'Ibu Siti Rahmawati',
    relationship: 'Ibu',
    phone: '0813-5501-8892',
    email: 'siti.rahma@example.id',
    occupation: 'Pegawai Negeri Sipil',
    address: 'Jl. Gajah Mada No. 28, Mojokerto',
    status: 'active',
    created_at: '2026-12-14T08:05:00Z',
  },
  {
    id: 'grd-preview-3',
    school_license_code: 'JRM-SCH-2026-SMAN5B',
    full_name: 'Bapak Agus Santoso',
    relationship: 'Ayah',
    phone: '0821-4402-1190',
    email: 'agus.santoso@example.id',
    occupation: 'Guru SMP',
    address: 'Jl. Ahmad Yani No. 72, Bandung',
    status: 'active',
    created_at: '2026-12-12T08:00:00Z',
  },
];

const PREVIEW_ROSTER: SchoolRosterEntry[] = [
  {
    id: 'rst-preview-1',
    school_license_code: 'JRM-ENT-2026-SDN01M',
    member_type: 'teacher',
    full_name: 'Ibu Ratna Sari, S.Pd',
    identity_number: '198604122010012011',
    education_level: 'sd',
    classroom_code: 'KLS-SDN01-4A',
    subject_focus: 'Wali Kelas 4A · Matematika & Jarimatika',
    gender: 'P',
    status: 'active',
    notes: '',
    created_at: '2026-12-14T08:00:00Z',
  },
  {
    id: 'rst-preview-2',
    school_license_code: 'JRM-ENT-2026-SDN01M',
    member_type: 'student',
    full_name: 'Ananda Rafi Wijaya',
    identity_number: '0154829101',
    education_level: 'sd',
    classroom_code: 'KLS-SDN01-4A',
    subject_focus: 'Kelas 4A',
    gender: 'L',
    guardian_id: 'grd-preview-1',
    guardian_name: 'Bapak Hendra Wijaya',
    guardian_phone: '0812-3456-7801',
    status: 'active',
    notes: '',
    created_at: '2026-12-14T08:10:00Z',
    total_attempts: 48,
    correct_attempts: 43,
    avg_ms: 3400,
  },
  {
    id: 'rst-preview-3',
    school_license_code: 'JRM-ENT-2026-SDN01M',
    member_type: 'student',
    full_name: 'Nabila Putri Rahma',
    identity_number: '0154829102',
    education_level: 'sd',
    classroom_code: 'KLS-SDN01-4A',
    subject_focus: 'Kelas 4A',
    gender: 'P',
    guardian_id: 'grd-preview-2',
    guardian_name: 'Ibu Siti Rahmawati',
    guardian_phone: '0813-5501-8892',
    status: 'active',
    notes: '',
    created_at: '2026-12-14T08:15:00Z',
    total_attempts: 36,
    correct_attempts: 31,
    avg_ms: 3900,
  },
  {
    id: 'rst-preview-4',
    school_license_code: 'JRM-SCH-2026-SMAN5B',
    member_type: 'teacher',
    full_name: 'Ibu Nadia Kusuma, M.Pd',
    identity_number: '198209202008012004',
    education_level: 'sma',
    classroom_code: 'KLS-SMAN5-11A',
    subject_focus: 'Matematika Tingkat Lanjut & Trigonometri',
    gender: 'P',
    status: 'active',
    notes: '',
    created_at: '2026-12-12T08:00:00Z',
  },
  {
    id: 'rst-preview-5',
    school_license_code: 'JRM-SCH-2026-SMAN5B',
    member_type: 'student',
    full_name: 'Fajar Nugroho Santoso',
    identity_number: '0089145210',
    education_level: 'sma',
    classroom_code: 'KLS-SMAN5-11A',
    subject_focus: 'Kelas 11 IPA 1',
    gender: 'L',
    guardian_id: 'grd-preview-3',
    guardian_name: 'Bapak Agus Santoso',
    guardian_phone: '0821-4402-1190',
    status: 'active',
    notes: '',
    created_at: '2026-12-12T08:15:00Z',
    total_attempts: 52,
    correct_attempts: 44,
    avg_ms: 4200,
  },
];

const PREVIEW_OP_STATS: Record<string, SchoolOperationStat[]> = {
  'JRM-SCH-2026-SMAN5B': [
    { operation: 'trig_finger', total: 48, correct: 42, avg_ms: 4100 },
    { operation: 'calculus_derivative', total: 35, correct: 28, avg_ms: 5400 },
    { operation: 'mixed_expression', total: 29, correct: 21, avg_ms: 6200 },
  ],
  'JRM-ENT-2026-SDN01M': [
    { operation: 'multiplication', total: 96, correct: 84, avg_ms: 3400 },
    { operation: 'addition', total: 80, correct: 75, avg_ms: 2500 },
    { operation: 'subtraction', total: 64, correct: 55, avg_ms: 2900 },
  ],
};

function isSchoolLicense(lic: LicenseRecord): boolean {
  return (
    lic.plan === 'Sekolah' ||
    lic.plan === 'Enterprise' ||
    lic.plan === 'Trial' ||
    lic.license_key.includes('-SCH-') ||
    lic.license_key.includes('-ENT-') ||
    lic.license_key.includes('-TRL-')
  );
}

export function AdminSchoolPanel({
  licenses,
  users,
  isLivePostgres,
  onAudit,
  onUpdateUser,
}: Props) {
  const schoolLicenses = useMemo(() => {
    const filtered = licenses.filter(isSchoolLicense);
    return filtered.length > 0 ? filtered : licenses;
  }, [licenses]);

  const [selectedKey, setSelectedKey] = useState<string>(
    () => schoolLicenses[0]?.license_key ?? '',
  );
  const [liveOverview, setLiveOverview] = useState<{
    license: SchoolLicenseInfo;
    classrooms: SchoolClassroom[];
    members: SchoolMemberProgress[];
    operation_stats: SchoolOperationStat[];
    guardians: SchoolGuardian[];
    roster_entries: SchoolRosterEntry[];
    settings?: SchoolSettings | null;
    curriculum_units?: SchoolCurriculumUnitOverride[];
  } | null>(null);
  const [previewClassrooms, setPreviewClassrooms] =
    useState<SchoolClassroom[]>(PREVIEW_CLASSROOMS);
  const [loadingLive, setLoadingLive] = useState(false);

  const activeLicense = useMemo(
    () =>
      schoolLicenses.find((l) => l.license_key === selectedKey) ?? schoolLicenses[0] ?? null,
    [schoolLicenses, selectedKey],
  );

  useEffect(() => {
    if (!activeLicense && schoolLicenses[0]) {
      setSelectedKey(schoolLicenses[0].license_key);
    }
  }, [activeLicense, schoolLicenses]);

  const loadSelectedSchool = useCallback(async () => {
    if (!activeLicense || !isLivePostgres) {
      setLiveOverview(null);
      return;
    }
    setLoadingLive(true);
    try {
      const ov = await fetchSchoolPanelOverview(activeLicense.license_key);
      if (ov.has_license && ov.license) {
        setLiveOverview({
          license: ov.license,
          classrooms: ov.classrooms ?? [],
          members: ov.members ?? [],
          operation_stats: ov.operation_stats ?? [],
          guardians: ov.guardians ?? [],
          roster_entries: ov.roster_entries ?? [],
          settings: ov.settings ?? null,
          curriculum_units: ov.curriculum_units ?? [],
        });
      } else {
        setLiveOverview(null);
      }
    } finally {
      setLoadingLive(false);
    }
  }, [activeLicense, isLivePostgres]);

  useEffect(() => {
    void loadSelectedSchool();
  }, [loadSelectedSchool]);

  if (!activeLicense) {
    return (
      <div className="glass rounded-2xl p-6 text-sm text-slate-300">
        Belum ada lisensi sekolah aktif. Buat lisensi baru di tab{' '}
        <b>🔑 Lisensi &amp; Institusi</b> terlebih dahulu.
      </div>
    );
  }

  const effectiveLicense: SchoolLicenseInfo = liveOverview?.license ?? {
    license_key: activeLicense.license_key,
    holder_name: activeLicense.holder_name,
    plan: activeLicense.plan,
    education_levels: activeLicense.education_levels,
    entitlements: activeLicense.entitlements,
    max_seats: activeLicense.max_seats,
    used_seats: activeLicense.used_seats,
    status: activeLicense.status,
    expires_at: activeLicense.expires_at,
  };

  const effectiveClassrooms =
    liveOverview?.classrooms ??
    previewClassrooms.filter(
      (c) => c.school_license_code.toUpperCase() === activeLicense.license_key.toUpperCase(),
    );

  const effectiveMembers: SchoolMemberProgress[] =
    liveOverview?.members ??
    users
      .filter((u) => u.school_license_code.toUpperCase() === activeLicense.license_key.toUpperCase())
      .map((u, idx) => ({
        id: u.id,
        display_name: u.display_name,
        role: u.role,
        education_level: u.education_level,
        classroom_code: effectiveClassrooms[0]?.class_code ?? null,
        created_at: u.created_at,
        total_attempts: u.role === 'student' ? 42 + idx * 9 : 0,
        correct_attempts: u.role === 'student' ? 36 + idx * 7 : 0,
        avg_ms: u.role === 'student' ? 3800 : 0,
      }));

  const effectiveGuardians =
    liveOverview?.guardians ??
    PREVIEW_GUARDIANS.filter(
      (g) => g.school_license_code.toUpperCase() === activeLicense.license_key.toUpperCase(),
    );

  const effectiveRoster =
    liveOverview?.roster_entries ??
    PREVIEW_ROSTER.filter(
      (r) => r.school_license_code.toUpperCase() === activeLicense.license_key.toUpperCase(),
    );

  const effectiveOpStats =
    liveOverview?.operation_stats ??
    PREVIEW_OP_STATS[activeLicense.license_key] ??
    [
      { operation: 'counting', total: 40, correct: 37, avg_ms: 2100 },
      { operation: 'multiplication', total: 35, correct: 30, avg_ms: 3300 },
    ];

  return (
    <div className="space-y-5">
      {/* Enterprise Multi-School Selector Bar */}
      <div className="no-print glass flex flex-wrap items-center justify-between gap-3 rounded-2xl border-cyan-400/30 p-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
            🏫 Kontrol Terpusat Panel Sekolah (/school &amp; /school-portal)
          </p>
          <p className="text-xs text-slate-300">
            Pilih instansi sekolah di bawah untuk mengelola Master Data Guru, Siswa, Wali Murid,
            Modul Langganan, &amp; Cetak Laporan Resmi.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activeLicense.license_key}
            onChange={(e) => setSelectedKey(e.target.value)}
            className="rounded-xl border border-cyan-400/40 bg-slate-900 px-3 py-2 text-xs font-bold text-white"
          >
            {schoolLicenses.map((l) => (
              <option key={l.license_key} value={l.license_key}>
                {l.holder_name} ({l.license_key} · {l.used_seats}/{l.max_seats})
              </option>
            ))}
          </select>
          <a
            href={`${(import.meta.env.BASE_URL || '/').replace(/enterprise\/?$/, '')}school/`}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold text-cyan-200 hover:bg-white/10"
          >
            ↗ SIM Sekolah Mandiri (/school/)
          </a>
          {loadingLive && <span className="text-[11px] text-cyan-300">Menyinkronkan…</span>}
        </div>
      </div>

      <SchoolWorkspace
        key={activeLicense.license_key}
        license={effectiveLicense}
        classrooms={effectiveClassrooms}
        members={effectiveMembers}
        operationStats={effectiveOpStats}
        guardians={effectiveGuardians}
        rosterEntries={effectiveRoster}
        settings={liveOverview?.settings}
        curriculumUnits={liveOverview?.curriculum_units ?? []}
        isLivePostgres={isLivePostgres && Boolean(liveOverview)}
        canCreateClassroom
        canManageLicenseSeats
        onAudit={onAudit}
        onRefresh={loadSelectedSchool}
        onCreateClassroom={async (name, lvl) => {
          const cleanCode = `KLS-${activeLicense.license_key.replace(/[^A-Za-z0-9]/g, '').slice(0, 5)}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
          if (isLivePostgres) {
            const { error } = await supabase.from('school_classrooms').insert({
              school_license_code: activeLicense.license_key,
              teacher_name: 'Admin Enterprise / Guru Sekolah',
              class_name: name,
              class_code: cleanCode,
              education_level: lvl,
              is_active: true,
            });
            if (error) throw error;
            await loadSelectedSchool();
          } else {
            setPreviewClassrooms((prev) => [
              {
                id: `cls-${Date.now()}`,
                school_license_code: activeLicense.license_key,
                teacher_name: 'Admin Enterprise',
                class_name: name,
                class_code: cleanCode,
                education_level: lvl,
                is_active: true,
                created_at: new Date().toISOString(),
              },
              ...prev,
            ]);
          }
          await onAudit?.('Panel Sekolah', 'Buat Kelas Baru', `${name} (${cleanCode})`);
        }}
        onReleaseMember={async (memberId, displayName) => {
          if (isLivePostgres && onUpdateUser) {
            await onUpdateUser(memberId, { school_license_code: '' });
            await loadSelectedSchool();
          }
          await onAudit?.('Panel Sekolah', 'Lepas Kursi Sekolah', displayName);
        }}
      />
    </div>
  );
}
