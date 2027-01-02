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

export function SchoolPanel() {
  const { user, loading: authLoading } = useSession();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [overview, setOverview] = useState<SchoolPanelOverview | null>(null);
  const [loading, setLoading] = useState(true);

  const [licenseInput, setLicenseInput] = useState('');
  const [linking, setLinking] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setErr(null);
    try {
      const p = await fetchProfile(user.id);
      setProfile(p);
      if (
        p?.role === 'teacher' ||
        p?.role === 'school_admin' ||
        p?.role === 'enterprise_admin'
      ) {
        const ov = await fetchSchoolPanelOverview(p.school_license_code || undefined);
        setOverview(ov);
      }
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Gagal memuat panel sekolah.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleLinkLicense(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !licenseInput.trim()) return;
    setLinking(true);
    setErr(null);
    setMsg(null);
    try {
      const check = await verifySchoolLicense(licenseInput);
      if (!check.valid) {
        setErr(check.reason || 'Kode lisensi sekolah tidak valid.');
        return;
      }
      await updateProfileSettings(user.id, {
        account_type: 'school',
        school_license_code: licenseInput.trim().toUpperCase(),
        organization: check.holder_name || profile?.organization || undefined,
      });
      setMsg(`Kode lisensi ${licenseInput.trim().toUpperCase()} terhubung ke sekolah Anda.`);
      await loadAll();
    } finally {
      setLinking(false);
    }
  }

  if (authLoading || loading) {
    return (
      <div className="grid min-h-[60vh] place-items-center text-sm text-slate-300">
        Memuat Panel Sekolah Jarimatika 3D…
      </div>
    );
  }

  if (
    !profile ||
    (profile.role !== 'teacher' &&
      profile.role !== 'school_admin' &&
      profile.role !== 'enterprise_admin')
  ) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="glass rounded-3xl p-8">
          <div className="text-4xl">🏫</div>
          <h1 className="mt-3 text-xl font-extrabold text-white">
            Khusus Guru &amp; Operator Sekolah
          </h1>
          <p className="mt-2 text-sm text-slate-300">
            Halaman ini tersedia untuk akun berstatus <b>Guru / Tutor</b> atau{' '}
            <b>Admin / Operator Sekolah</b>. Anda dapat mengatur peran dan kode lisensi sekolah di
            halaman Profil atau membuka Portal Sekolah Terpisah.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              to="/profile"
              className="rounded-xl bg-brand-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-400"
            >
              Atur Peran di Profil
            </Link>
            <Link
              to="/school-portal"
              className="rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-5 py-2.5 text-sm font-bold text-cyan-200 hover:bg-cyan-500/25"
            >
              🏫 Buka Portal Sekolah
            </Link>
            <Link
              to="/"
              className="rounded-xl border border-white/15 px-5 py-2.5 text-sm font-semibold text-slate-200 hover:bg-white/5"
            >
              Kembali ke Beranda
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const isSchoolAdmin = profile.role === 'school_admin' || profile.role === 'enterprise_admin';
  const licCheck = overview?.license
    ? isLicenseSubscriptionActive({
        license_key: overview.license.license_key,
        education_levels: overview.license.education_levels,
        status: overview.license.status,
        expires_at: overview.license.expires_at,
      })
    : { active: false, reason: overview?.reason };
  const isActiveSchool = Boolean(overview?.has_license && overview.license && licCheck.active);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500/20 px-3 py-1 text-xs font-bold text-cyan-200">
            🏫 {isSchoolAdmin ? 'Panel Operator Sekolah & Guru' : 'Panel Kelas Guru / Tutor'}
          </span>
          <h1 className="mt-2 text-2xl font-extrabold text-white">
            Dasbor Sekolah · Master Data &amp; Laporan
          </h1>
        </div>
        <Link
          to="/school-portal"
          className="rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-4 py-2 text-xs font-bold text-cyan-200 transition hover:bg-cyan-500/25"
        >
          ↗ Buka Mode Portal Sekolah Mandiri
        </Link>
      </div>

      {err && (
        <div className="rounded-xl border border-rose-400/40 bg-rose-500/15 px-4 py-2.5 text-xs text-rose-100">
          ⚠️ {err}
        </div>
      )}
      {msg && (
        <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-2.5 text-xs text-emerald-100">
          ✅ {msg}
        </div>
      )}

      {!isActiveSchool || !overview?.license ? (
        <div className="glass rounded-3xl p-6">
          <h2 className="text-lg font-bold text-white">
            {overview?.license && !licCheck.active
              ? 'Lisensi Sekolah Berakhir / Nonaktif'
              : 'Hubungkan Kode Lisensi Sekolah'}
          </h2>
          <p className="mt-1 text-sm text-slate-300">
            {licCheck.reason ||
              overview?.reason ||
              'Masukkan kode lisensi sekolah aktif (mis. JRM-ENT-2026-SDN01M atau JRM-TRL-2026-SDDEMO) untuk membuka Master Data Guru, Siswa, Wali Murid, dan Laporan Cetak.'}
          </p>
          <form onSubmit={handleLinkLicense} className="mt-4 flex flex-wrap gap-3">
            <input
              value={licenseInput}
              onChange={(e) => setLicenseInput(e.target.value)}
              placeholder="Contoh: JRM-ENT-2026-SDN01M"
              required
              className="min-w-[260px] flex-1 rounded-xl border border-slate-600 bg-slate-900/70 px-4 py-2.5 text-sm text-white"
            />
            <button
              type="submit"
              disabled={linking}
              className="rounded-xl bg-cyan-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
            >
              {linking ? 'Menghubungkan…' : 'Aktifkan Lisensi Sekolah'}
            </button>
          </form>
        </div>
      ) : (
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
          canManageLicenseSeats={isSchoolAdmin}
          onCreateClassroom={async (name, lvl) => {
            await createSchoolClassroom(name, lvl);
            await loadAll();
          }}
          onReleaseMember={async (id) => {
            await releaseSchoolMember(id);
            await loadAll();
          }}
          onRefresh={loadAll}
        />
      )}
    </div>
  );
}
