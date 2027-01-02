import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  fetchProfile,
  updateProfileSettings,
  useSession,
  verifySchoolLicense,
  type Profile,
} from '../lib/auth';
import {
  createSchoolClassroom,
  fetchSchoolPanelOverview,
  releaseSchoolMember,
  type SchoolClassroom,
  type SchoolGuardian,
  type SchoolLicenseInfo,
  type SchoolMemberProgress,
  type SchoolOperationStat,
  type SchoolPanelOverview,
  type SchoolRosterEntry,
} from '../lib/schoolPanel';
import { SchoolWorkspace } from '../components/school/SchoolWorkspace';

const DEMO_SCHOOL_PORTAL_DATA: Record<
  string,
  {
    license: SchoolLicenseInfo;
    classrooms: SchoolClassroom[];
    members: SchoolMemberProgress[];
    operation_stats: SchoolOperationStat[];
    guardians: SchoolGuardian[];
    roster_entries: SchoolRosterEntry[];
  }
> = {
  'JRM-ENT-2026-SDN01M': {
    license: {
      license_key: 'JRM-ENT-2026-SDN01M',
      holder_name: 'SDN 01 Mojokerto (Portal Sekolah)',
      plan: 'Enterprise',
      education_levels: ['paud', 'sd'],
      entitlements: ['3d_hands', 'ai_companion', 'ai_cloud_tts', 'curriculum_pro', 'parent_report'],
      max_seats: 240,
      used_seats: 198,
      status: 'Aktif',
      expires_at: '2027-06-30T00:00:00Z',
    },
    classrooms: [
      {
        id: 'portal-cls-1',
        school_license_code: 'JRM-ENT-2026-SDN01M',
        teacher_name: 'Ibu Ratna Sari, S.Pd',
        class_name: 'Kelas 4A · Jarimatika Dasar & Lanjut',
        class_code: 'KLS-SDN01-4A',
        education_level: 'sd',
        is_active: true,
        created_at: '2026-12-14T08:00:00Z',
      },
      {
        id: 'portal-cls-2',
        school_license_code: 'JRM-ENT-2026-SDN01M',
        teacher_name: 'Bapak Dimas Pratama, S.Pd',
        class_name: 'Kelas 1B / PAUD · Berhitung 1–100',
        class_code: 'KLS-SDN01-1B',
        education_level: 'paud',
        is_active: true,
        created_at: '2026-12-14T08:30:00Z',
      },
    ],
    members: [],
    operation_stats: [
      { operation: 'counting', total: 120, correct: 112, avg_ms: 2100 },
      { operation: 'multiplication', total: 96, correct: 84, avg_ms: 3400 },
      { operation: 'addition', total: 80, correct: 75, avg_ms: 2500 },
    ],
    guardians: [
      {
        id: 'portal-g-1',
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
        id: 'portal-g-2',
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
    ],
    roster_entries: [
      {
        id: 'portal-r-1',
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
        id: 'portal-r-2',
        school_license_code: 'JRM-ENT-2026-SDN01M',
        member_type: 'teacher',
        full_name: 'Bapak Dimas Pratama, S.Pd',
        identity_number: '199107152019031008',
        education_level: 'paud',
        classroom_code: 'KLS-SDN01-1B',
        subject_focus: 'Guru Kelas 1B & PAUD Fondasi',
        gender: 'L',
        status: 'active',
        notes: '',
        created_at: '2026-12-14T08:00:00Z',
      },
      {
        id: 'portal-r-3',
        school_license_code: 'JRM-ENT-2026-SDN01M',
        member_type: 'student',
        full_name: 'Ananda Rafi Wijaya',
        identity_number: '0154829101',
        education_level: 'sd',
        classroom_code: 'KLS-SDN01-4A',
        subject_focus: 'Kelas 4A',
        gender: 'L',
        guardian_id: 'portal-g-1',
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
        id: 'portal-r-4',
        school_license_code: 'JRM-ENT-2026-SDN01M',
        member_type: 'student',
        full_name: 'Nabila Putri Rahma',
        identity_number: '0154829102',
        education_level: 'sd',
        classroom_code: 'KLS-SDN01-4A',
        subject_focus: 'Kelas 4A',
        gender: 'P',
        guardian_id: 'portal-g-2',
        guardian_name: 'Ibu Siti Rahmawati',
        guardian_phone: '0813-5501-8892',
        status: 'active',
        notes: '',
        created_at: '2026-12-14T08:15:00Z',
        total_attempts: 36,
        correct_attempts: 31,
        avg_ms: 3900,
      },
    ],
  },
};

export function SchoolPortal() {
  const { user, loading: authLoading } = useSession();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [overview, setOverview] = useState<SchoolPanelOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [licenseInput, setLicenseInput] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [linking, setLinking] = useState(false);

  const loadPortal = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      if (!user) {
        setProfile(null);
        setOverview(null);
        return;
      }
      const p = await fetchProfile(user.id);
      setProfile(p);
      if (
        p &&
        (p.role === 'teacher' || p.role === 'school_admin' || p.role === 'enterprise_admin')
      ) {
        const ov = await fetchSchoolPanelOverview(p.school_license_code || undefined);
        setOverview(ov);
      }
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Gagal memuat Portal Sekolah.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadPortal();
  }, [loadPortal]);

  async function handleConnectSchoolLicense(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !licenseInput.trim()) return;
    setLinking(true);
    setErr(null);
    setMsg(null);
    try {
      const check = await verifySchoolLicense(licenseInput);
      if (!check.valid) {
        setErr(check.reason || 'Kode lisensi tidak ditemukan.');
        return;
      }
      await updateProfileSettings(user.id, {
        account_type: 'school',
        school_license_code: licenseInput.trim().toUpperCase(),
        organization: check.holder_name || profile?.organization || undefined,
      });
      setMsg(`Lisensi ${licenseInput.trim().toUpperCase()} terhubung ke Portal Sekolah.`);
      await loadPortal();
    } finally {
      setLinking(false);
    }
  }

  const demoData = DEMO_SCHOOL_PORTAL_DATA['JRM-ENT-2026-SDN01M'];
  const isStaff =
    profile &&
    (profile.role === 'teacher' ||
      profile.role === 'school_admin' ||
      profile.role === 'enterprise_admin');

  return (
    <div className="min-h-screen bg-[#070b14]">
      <header className="no-print sticky top-0 z-40 border-b border-cyan-500/20 bg-[#0b1220]/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-cyan-500 text-lg font-black text-slate-950">
              🏫
            </span>
            <div>
              <span className="text-base font-extrabold text-white">
                Portal Sekolah <span className="text-cyan-300">Jarimatika 3D</span>
              </span>
              <p className="text-[11px] text-slate-400">
                Master Data Guru · Siswa · Wali Murid · Modul Langganan · Cetak Laporan Resmi
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Link
              to="/"
              className="rounded-lg border border-white/15 px-3 py-1.5 font-semibold text-slate-200 hover:bg-white/5"
            >
              ← Beranda
            </Link>
            {user && isStaff && (
              <Link
                to="/school"
                className="rounded-lg bg-brand-500 px-3 py-1.5 font-bold text-white hover:bg-brand-400"
              >
                Panel Sekolah Terintegrasi
              </Link>
            )}
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
        {err && (
          <div className="no-print rounded-xl border border-rose-400/40 bg-rose-500/15 px-4 py-2.5 text-xs text-rose-100">
            ⚠️ {err}
          </div>
        )}
        {msg && (
          <div className="no-print rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-2.5 text-xs text-emerald-100">
            ✅ {msg}
          </div>
        )}

        {authLoading || loading ? (
          <div className="glass rounded-3xl p-10 text-center text-sm text-slate-300">
            Menyiapkan Portal Sekolah Jarimatika 3D…
          </div>
        ) : user && isStaff && overview?.has_license && overview.license ? (
          <SchoolWorkspace
            license={overview.license}
            classrooms={overview.classrooms ?? []}
            members={overview.members ?? []}
            operationStats={overview.operation_stats ?? []}
            guardians={overview.guardians ?? []}
            rosterEntries={overview.roster_entries ?? []}
            isLivePostgres
            canCreateClassroom
            canManageLicenseSeats={
              profile.role === 'school_admin' || profile.role === 'enterprise_admin'
            }
            onCreateClassroom={async (name, lvl) => {
              await createSchoolClassroom(name, lvl);
              await loadPortal();
            }}
            onReleaseMember={async (id) => {
              await releaseSchoolMember(id);
              await loadPortal();
            }}
            onRefresh={loadPortal}
            initialTab="master"
          />
        ) : (
          <>
            <div className="no-print glass flex flex-wrap items-center justify-between gap-4 rounded-2xl border-amber-400/35 bg-amber-500/10 p-5 text-xs">
              <div>
                <h2 className="text-sm font-extrabold text-amber-200">
                  {user
                    ? 'Mode Pratinjau Portal Sekolah (Akun belum terhubung sebagai Admin/Guru Sekolah)'
                    : 'Pratinjau Interaktif Portal Sekolah Resmi'}
                </h2>
                <p className="mt-1 text-slate-200">
                  {user
                    ? 'Masukkan kode lisensi sekolah Anda di samping untuk membuka data langsung dari PostgreSQL Supabase sekolah Anda.'
                    : 'Masuk dengan akun Guru / Operator Sekolah untuk menyinkronkan data sekolah Anda ke PostgreSQL Supabase, atau jelajahi contoh lengkap Master Data & Cetak Laporan di bawah ini.'}
                </p>
              </div>
              {user ? (
                <form onSubmit={handleConnectSchoolLicense} className="flex flex-wrap gap-2">
                  <input
                    value={licenseInput}
                    onChange={(e) => setLicenseInput(e.target.value)}
                    placeholder="Kode Lisensi (mis. JRM-ENT-2026-SDN01M)"
                    required
                    className="rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-white"
                  />
                  <button
                    type="submit"
                    disabled={linking}
                    className="rounded-lg bg-cyan-500 px-4 py-2 font-bold text-slate-950 hover:bg-cyan-400"
                  >
                    {linking ? 'Menghubungkan…' : 'Hubungkan Lisensi'}
                  </button>
                </form>
              ) : (
                <Link
                  to="/auth"
                  className="rounded-xl bg-cyan-500 px-4 py-2 font-bold text-slate-950 hover:bg-cyan-400"
                >
                  🔐 Masuk Akun Sekolah
                </Link>
              )}
            </div>

            <SchoolWorkspace
              license={demoData.license}
              classrooms={demoData.classrooms}
              members={demoData.members}
              operationStats={demoData.operation_stats}
              guardians={demoData.guardians}
              rosterEntries={demoData.roster_entries}
              isLivePostgres={false}
              canCreateClassroom={false}
              canManageLicenseSeats={false}
              initialTab="master"
            />
          </>
        )}
      </div>
    </div>
  );
}
