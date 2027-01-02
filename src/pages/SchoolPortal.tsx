import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  fetchProfile,
  updateProfileSettings,
  useSession,
  verifySchoolLicense,
  type Profile,
} from '../lib/auth';
import { isLicenseSubscriptionActive } from '../lib/levelScope';
import {
  createSchoolClassroom,
  fetchSchoolPanelOverview,
  releaseSchoolMember,
  type SchoolPanelOverview,
} from '../lib/schoolPanel';
import { SchoolWorkspace } from '../components/school/SchoolWorkspace';

export function SchoolPortal() {
  const { user, loading: authLoading } = useSession();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [overview, setOverview] = useState<SchoolPanelOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [licenseInput, setLicenseInput] = useState('');
  const [linking, setLinking] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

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
        (p.role === 'teacher' ||
          p.role === 'school_admin' ||
          p.role === 'enterprise_admin' ||
          p.role === 'admin')
      ) {
        const ov = await fetchSchoolPanelOverview(p.school_license_code || undefined);
        setOverview(ov);
      } else {
        setOverview(null);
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
        setErr(check.reason || 'Kode lisensi tidak ditemukan atau kedaluwarsa.');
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

  const isStaff =
    profile &&
    (profile.role === 'teacher' ||
      profile.role === 'school_admin' ||
      profile.role === 'enterprise_admin' ||
      profile.role === 'admin');

  const licCheck = overview?.license
    ? isLicenseSubscriptionActive({
        license_key: overview.license.license_key,
        education_levels: overview.license.education_levels,
        status: overview.license.status,
        expires_at: overview.license.expires_at,
      })
    : { active: false, reason: overview?.reason };

  const isActiveSchool = Boolean(
    user && isStaff && overview?.has_license && overview.license && licCheck.active,
  );
  const baseUrl = import.meta.env.BASE_URL || '/';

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
            <a
              href={`${baseUrl}school/`}
              className="rounded-lg bg-cyan-500 px-3 py-1.5 font-bold text-slate-950 hover:bg-cyan-400"
            >
              🏫 Buka Aplikasi SIM Sekolah
            </a>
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
        ) : isActiveSchool && overview?.license ? (
          <SchoolWorkspace
            license={overview.license}
            classrooms={overview.classrooms ?? []}
            members={overview.members ?? []}
            operationStats={overview.operation_stats ?? []}
            guardians={overview.guardians ?? []}
            rosterEntries={overview.roster_entries ?? []}
            settings={overview.settings}
            curriculumUnits={overview.curriculum_units ?? []}
            isLivePostgres
            canCreateClassroom
            canManageLicenseSeats={
              profile?.role === 'school_admin' ||
              profile?.role === 'enterprise_admin' ||
              profile?.role === 'admin'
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
          <div className="mx-auto max-w-2xl glass rounded-3xl border-amber-400/35 bg-amber-500/5 p-8 text-center">
            <div className="text-4xl">🔐</div>
            <h2 className="mt-3 text-xl font-extrabold text-white">
              {user
                ? 'Langganan Sekolah Aktif Diperlukan'
                : 'Portal Sekolah Khusus Pelanggan Institusi'}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              {user
                ? licCheck.reason ||
                  overview?.reason ||
                  'Masukkan kode lisensi sekolah aktif Anda untuk membuka Master Data Guru, Siswa, Wali Murid, dan Laporan Cetak A4.'
                : 'Demi keamanan data siswa, guru, wali murid, dan rapor sekolah, masuk dengan akun Guru / Operator Sekolah berlangganan aktif untuk membuka Portal SIM Sekolah.'}
            </p>
            {user && isStaff ? (
              <form
                onSubmit={handleConnectSchoolLicense}
                className="mt-6 flex flex-wrap justify-center gap-2 text-xs"
              >
                <input
                  value={licenseInput}
                  onChange={(e) => setLicenseInput(e.target.value.toUpperCase())}
                  placeholder="Kode Lisensi (mis. JRM-ENT-2026-SDN01M)"
                  required
                  className="min-w-[240px] rounded-xl border border-white/15 bg-slate-900 px-3.5 py-2.5 font-mono text-white"
                />
                <button
                  type="submit"
                  disabled={linking}
                  className="rounded-xl bg-cyan-500 px-4 py-2.5 font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
                >
                  {linking ? 'Menghubungkan…' : 'Aktifkan Lisensi'}
                </button>
              </form>
            ) : (
              <div className="mt-6 flex flex-wrap justify-center gap-3 text-xs">
                <a
                  href={`${baseUrl}school/`}
                  className="rounded-xl bg-cyan-500 px-5 py-2.5 font-bold text-slate-950 hover:bg-cyan-400"
                >
                  🏫 Masuk Aplikasi SIM Sekolah →
                </a>
                <Link
                  to="/auth?mode=signup&account=school"
                  className="rounded-xl border border-white/15 px-5 py-2.5 font-semibold text-white hover:bg-white/10"
                >
                  Daftar Akun Sekolah
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
