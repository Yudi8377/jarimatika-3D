import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  useSession,
  claimPersonalTrial,
  fetchActiveUserLicense,
  fetchProfile,
  fetchProgress,
  joinSchoolClassroom,
  updateProfileSettings,
  updateUserPassword,
  verifySchoolLicense,
  type Profile,
  type ProgressRow,
  type LicenseCheckResult,
} from '../lib/auth';
import {
  ALL_EDUCATION_LEVELS,
  isLicenseSubscriptionActive,
  type ScopedLicenseInfo,
} from '../lib/levelScope';
import { useAppStore } from '../store/useAppStore';
import { getRoleMeta, type AccountType } from '../lib/rbac';
import { UpgradeCheckoutModal } from '../components/UpgradeCheckoutModal';
import { fetchMyBillingOrders, type BillingOrder } from '../lib/pricing';
import { clearGuestProgress, loadGuestProgress } from '../lib/guestProgress';

const OP_LABEL: Record<string, string> = {
  counting: 'Menghitung (1–100)',
  addition: 'Penjumlahan',
  subtraction: 'Pengurangan',
  multiplication: 'Perkalian 6–10',
  multiplication_11_15: 'Perkalian 11–15',
  multiplication_16_20: 'Perkalian 16–20',
  division: 'Pembagian',
  kpk_fpb: 'KPK & FPB',
  fraction_percent: 'Pecahan & Persen',
  angle_classify: 'Jenis Sudut',
  integers: 'Bilangan Bulat (±)',
  power_root: 'Pangkat & Akar',
  linear_algebra: 'Aljabar Linear',
  angle_geometry: 'Sudut Penyiku/Pelurus',
  trig_finger: 'Trigonometri 5 Jari',
  exponent_log: 'Eksponen & Logaritma',
  calculus_derivative: 'Kalkulus: Turunan',
  calculus_integral: 'Kalkulus: Integral',
  ai_radian_deg: 'Sudut Radian ↔ Derajat',
  ai_limit_poly: 'Kalkulus: Limit Fungsi',
  ai_factorial_perm: 'Faktorial & Peluang',
  ai_arith_seq: 'Barisan Aritmatika',
  ai_percent_discount: 'Diskon & Aritmatika Sosial',
};

export function Profile() {
  const { user, loading } = useSession();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [progress, setProgress] = useState<ProgressRow[]>([]);
  const [name, setName] = useState('');
  const [accountType, setAccountType] = useState<AccountType>('personal');
  const [role, setRole] = useState('student');
  const [educationLevel, setEducationLevel] = useState('sd');
  const [organization, setOrganization] = useState('');
  const [licenseCode, setLicenseCode] = useState('');
  const [licenseStatus, setLicenseStatus] = useState<LicenseCheckResult | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  // Change password section
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmNewPw, setShowConfirmNewPw] = useState(false);
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [pwErr, setPwErr] = useState<string | null>(null);
  const [pwSaving, setPwSaving] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [orders, setOrders] = useState<BillingOrder[]>([]);
  const [activeLicense, setActiveLicense] = useState<ScopedLicenseInfo | null>(null);
  const [classCodeInput, setClassCodeInput] = useState('');
  const [classJoinMsg, setClassJoinMsg] = useState<string | null>(null);
  const setAppLevel = useAppStore((s) => s.setLevel);

  useEffect(() => {
    if (!user) {
      setProfile(null);
      setActiveLicense(null);
      setProgress(loadGuestProgress());
      return;
    }
    let active = true;
    fetchProfile(user.id).then(async (p) => {
      if (!active) return;
      setProfile(p);
      setName(p?.display_name ?? '');
      setAccountType(p?.account_type === 'school' ? 'school' : 'personal');
      setRole(p?.role ?? 'student');
      setEducationLevel(p?.education_level ?? 'sd');
      setOrganization(p?.organization ?? '');
      setLicenseCode(p?.school_license_code ?? '');
      if (p) {
        const lic = await fetchActiveUserLicense(p, user.email);
        if (active) setActiveLicense(lic);
      }
    });
    fetchProgress(user.id).then((rows) => active && setProgress(rows));
    fetchMyBillingOrders(user.id).then((rows) => active && setOrders(rows));
    return () => {
      active = false;
    };
  }, [user]);

  const stats = useMemo(() => {
    const total = progress.length;
    const correct = progress.filter((p) => p.correct).length;
    const accuracy = total ? Math.round((correct / total) * 100) : 0;

    const byOp: Record<string, { total: number; correct: number }> = {};
    for (const p of progress) {
      byOp[p.operation] = byOp[p.operation] || { total: 0, correct: 0 };
      byOp[p.operation].total += 1;
      if (p.correct) byOp[p.operation].correct += 1;
    }
    return { total, correct, accuracy, byOp };
  }, [progress]);

  if (loading) {
    return <Centered>Memuat…</Centered>;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10">
        <div className="onetel-card p-6 sm:p-8">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#009988]/15 px-3.5 py-1 text-xs font-semibold text-[#5eead4]">
            📊 Progres Mode Umum (Tanpa Akun)
          </div>
          <h1 className="mt-3 text-2xl font-extrabold text-white sm:text-3xl">
            Progres Latihan Lokal &amp; Akun Belajar
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#b8b8b8]">
            Anda dapat mencoba pengenalan dasar di <b className="text-white">Belajar 3D</b> dan
            mengerjakan soal di <b className="text-white">Latihan Dasar</b> tanpa login. Namun,{' '}
            <strong className="text-white">Progres &amp; Profil Cloud</strong> serta kurikulum
            lengkap 5 jenjang (PAUD–SD–SMP–SMA–Umum) memerlukan akun agar riwayat nilai tersimpan
            permanen lintas perangkat, bisa dipantau orang tua/guru, dan terhubung dengan kelas
            sekolah.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/auth" className="onetel-btn-magenta px-6 py-2.5">
              Masuk dengan Akun
            </Link>
            <Link to="/auth?mode=signup" className="onetel-btn px-6 py-2.5">
              Daftar Gratis (Gmail / Sekolah)
            </Link>
            <Link
              to="/practice"
              className="rounded-full bg-white/[0.06] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#009988]"
            >
              Lanjut Latihan →
            </Link>
          </div>
        </div>

        {/* Local Guest Session Stats */}
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <Stat label="Soal Latihan (Browser Ini)" value={stats.total} />
          <Stat label="Jawaban Benar" value={stats.correct} />
          <Stat label="Akurasi Sesi" value={`${stats.accuracy}%`} />
        </div>

        <div className="onetel-card mt-6 p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold text-white">Riwayat Latihan Sementara (Perangkat Ini)</h2>
            {progress.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  clearGuestProgress();
                  setProgress([]);
                }}
                className="rounded-full bg-white/[0.06] px-3 py-1 text-[11px] font-medium text-neutral-300 hover:bg-rose-500/20 hover:text-rose-200"
              >
                Bersihkan Skor Lokal
              </button>
            )}
          </div>
          {progress.length === 0 ? (
            <p className="text-sm text-[#9e9e9e]">
              Belum ada latihan yang dikerjakan di perangkat ini. Yuk coba kerjakan soal di menu{' '}
              <Link to="/practice" className="font-semibold text-[#ffa500] hover:underline">
                Latihan
              </Link>
              !
            </p>
          ) : (
            <div className="thin-scroll max-h-72 space-y-2 overflow-y-auto pr-1">
              {progress.slice(0, 20).map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-xl bg-white/[0.04] px-3.5 py-2 text-sm"
                >
                  <span className="text-neutral-200">
                    {OP_LABEL[p.operation] ?? p.operation}: <b>{p.problem}</b>
                  </span>
                  <span className={p.correct ? 'text-emerald-300' : 'text-rose-300'}>
                    {p.correct ? '✓ Benar' : `✗ ${p.given_answer ?? '—'}`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  async function saveProfile() {
    if (!user) return;
    setSaving(true);
    setSaveMsg(null);
    try {
      await updateProfileSettings(user.id, {
        display_name: name.trim(),
        account_type: accountType,
        role,
        education_level: educationLevel,
        organization: organization.trim() || undefined,
        school_license_code: licenseCode.trim() ? licenseCode.trim().toUpperCase() : null,
      });
      const p = await fetchProfile(user.id);
      setProfile(p);
      if (p) {
        setAppLevel(p.education_level);
        const lic = await fetchActiveUserLicense(p, user.email);
        setActiveLicense(lic);
      }
      setSaveMsg('Pengaturan profil, peran & jenjang tersimpan.');
      setTimeout(() => setSaveMsg(null), 3000);
    } catch (e) {
      console.warn(e);
    } finally {
      setSaving(false);
    }
  }

  async function handleVerifyLicense() {
    if (!licenseCode.trim()) return;
    const res = await verifySchoolLicense(licenseCode);
    setLicenseStatus(res);
    if (res.valid && res.holder_name && !organization.trim()) {
      setOrganization(res.holder_name);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwErr(null);
    setPwMsg(null);
    if (newPassword.length < 8) {
      setPwErr('Kata sandi baru minimal 8 karakter.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPwErr('Konfirmasi kata sandi tidak cocok.');
      return;
    }
    setPwSaving(true);
    try {
      await updateUserPassword(newPassword);
      setNewPassword('');
      setConfirmNewPassword('');
      setPwMsg('Kata sandi akun berhasil diperbarui.');
    } catch (err: unknown) {
      setPwErr(err instanceof Error ? err.message : 'Gagal mengubah kata sandi.');
    } finally {
      setPwSaving(false);
    }
  }

  async function handleJoinClass() {
    if (!user || !classCodeInput.trim()) return;
    setClassJoinMsg(null);
    const res = await joinSchoolClassroom(classCodeInput);
    if (res.joined) {
      const p = await fetchProfile(user.id);
      setProfile(p);
      setAccountType(p?.account_type === 'school' ? 'school' : 'personal');
      setOrganization(p?.organization ?? '');
      setLicenseCode(p?.school_license_code ?? '');
      if (p) {
        setEducationLevel(p.education_level);
        setAppLevel(p.education_level);
        const lic = await fetchActiveUserLicense(p, user.email);
        setActiveLicense(lic);
      }
      setClassJoinMsg(`Berhasil masuk kelas "${res.class_name}" (${res.school_name}).`);
      setClassCodeInput('');
    } else {
      setClassJoinMsg(`⚠️ ${res.reason}`);
    }
  }

  const roleMeta = getRoleMeta(profile?.role ?? role);
  const licStatus = activeLicense ? isLicenseSubscriptionActive(activeLicense) : null;
  const selectableLevels = useMemo(() => {
    if (accountType === 'school' && activeLicense?.education_levels?.length) {
      const valid = ALL_EDUCATION_LEVELS.filter((l) =>
        activeLicense.education_levels.includes(l),
      );
      if (valid.length) return valid;
    }
    return ALL_EDUCATION_LEVELS;
  }, [accountType, activeLicense?.education_levels]);
  const isClassLockedLevel = Boolean(
    profile?.account_type === 'school' &&
      profile?.role === 'student' &&
      profile?.classroom_code,
  );
  const baseUrl = import.meta.env.BASE_URL || '/';

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="text-3xl font-extrabold text-white">Profil, Peran &amp; Progres</h1>

      {/* Identity & Role card */}
      <div className="glass mt-6 space-y-4 rounded-2xl p-5">
        <div className="flex flex-wrap items-center gap-4">
          <div className="grid h-16 w-16 place-items-center rounded-full bg-brand-500 text-3xl font-black text-white">
            {(profile?.display_name || user.email || 'U').charAt(0).toUpperCase()}
          </div>
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-white">
                {accountType === 'school' ? '🏫 Akun Sekolah' : '👤 User Personal'}
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${roleMeta.accentClass}`}
              >
                {roleMeta.emoji} {roleMeta.label}
              </span>
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs uppercase text-slate-300">
                Paket: {profile?.license_tier ?? 'free'}
              </span>
              {activeLicense && licStatus && (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    licStatus.active
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-rose-500/20 text-rose-300'
                  }`}
                >
                  {licStatus.active
                    ? `✓ Lisensi Aktif${activeLicense.expires_at ? ` s.d. ${activeLicense.expires_at}` : ''}`
                    : `⚠️ ${licStatus.reason}`}
                </span>
              )}
            </div>
            <p className="mt-1 text-sm text-slate-400">{user.email}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {profile?.license_tier === 'free' && !profile?.trial_claimed_at && (
              <button
                type="button"
                onClick={async () => {
                  const res = await claimPersonalTrial();
                  if (res.claimed && user) {
                    const p = await fetchProfile(user.id);
                    setProfile(p);
                    if (p?.school_license_code) setLicenseCode(p.school_license_code);
                    setSaveMsg(
                      `Trial 14 hari aktif! Kunci: ${res.license_key} (s.d. ${res.expires_at})`,
                    );
                  } else {
                    setSaveMsg(res.reason || 'Gagal mengaktifkan trial.');
                  }
                }}
                className="rounded-lg border border-emerald-400/50 bg-emerald-500/20 px-4 py-2 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/30"
              >
                🎁 Aktifkan Trial 14 Hari
              </button>
            )}
            <button
              type="button"
              onClick={() => setCheckoutOpen(true)}
              className="rounded-lg border border-amber-400/50 bg-amber-500/20 px-4 py-2 text-xs font-bold text-amber-200 transition hover:bg-amber-500/30"
            >
              💎 Upgrade / Bayar Paket
            </button>
            <button
              onClick={saveProfile}
              disabled={saving}
              className="rounded-lg bg-brand-500 px-5 py-2 font-semibold text-white transition hover:bg-brand-400 disabled:opacity-60"
            >
              {saving ? 'Menyimpan…' : 'Simpan Profil'}
            </button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nama panggilan"
            className="rounded-lg border border-slate-600 bg-slate-900/60 px-3 py-2 text-sm text-white outline-none focus:border-brand-400"
          />
          <select
            value={accountType}
            onChange={(e) => {
              const next = e.target.value as AccountType;
              setAccountType(next);
              if (next === 'school' && (role === 'parent' || role === 'general')) setRole('student');
              if (next === 'personal' && (role === 'teacher' || role === 'school_admin')) {
                setRole('student');
              }
            }}
            className="rounded-lg border border-slate-600 bg-slate-900/80 px-3 py-2 text-sm text-white outline-none focus:border-brand-400"
          >
            <option value="personal">👤 User Personal</option>
            <option value="school">🏫 Akun Sekolah</option>
          </select>
          <select
            value={role}
            onChange={(e) => {
              const nextRole = e.target.value;
              setRole(nextRole);
              if (nextRole === 'general') setEducationLevel('umum');
            }}
            className="rounded-lg border border-slate-600 bg-slate-900/80 px-3 py-2 text-sm text-white outline-none focus:border-brand-400"
          >
            {accountType === 'school' ? (
              <>
                <option value="student">🎓 Siswa Sekolah</option>
                <option value="teacher">👩‍🏫 Guru / Tutor</option>
                <option value="school_admin">🏫 Admin Sekolah</option>
              </>
            ) : (
              <>
                <option value="student">🎓 Pelajar Mandiri</option>
                <option value="parent">👨‍👩‍👧 Orang Tua / Wali</option>
                <option value="general">🌟 Pengguna Umum / Dewasa</option>
              </>
            )}
          </select>
          <select
            value={educationLevel}
            disabled={isClassLockedLevel}
            title={
              isClassLockedLevel
                ? 'Jenjang diatur sesuai kelas & lisensi sekolah Anda'
                : 'Pilih jenjang pendidikan aktif'
            }
            onChange={(e) => setEducationLevel(e.target.value)}
            className="rounded-lg border border-slate-600 bg-slate-900/80 px-3 py-2 text-sm text-white outline-none focus:border-brand-400 disabled:cursor-not-allowed disabled:opacity-65"
          >
            {selectableLevels.includes('paud') && <option value="paud">🧸 PAUD / TK</option>}
            {selectableLevels.includes('sd') && <option value="sd">🎒 SD (Fase A–C)</option>}
            {selectableLevels.includes('smp') && <option value="smp">📘 SMP (Fase D)</option>}
            {selectableLevels.includes('sma') && <option value="sma">🎓 SMA (Fase E–F)</option>}
            {selectableLevels.includes('umum') && <option value="umum">🌟 Umum</option>}
          </select>
          <input
            value={organization}
            onChange={(e) => setOrganization(e.target.value)}
            placeholder="Sekolah / Instansi"
            className="rounded-lg border border-slate-600 bg-slate-900/60 px-3 py-2 text-sm text-white outline-none focus:border-brand-400"
          />
        </div>
        {isClassLockedLevel && (
          <p className="text-[11px] text-cyan-200/85">
            🔒 Jenjang Anda terkunci mengikuti kelas sekolah ({profile?.classroom_code}) dan lisensi institusi.
          </p>
        )}

        {accountType === 'school' && (
          <div className="space-y-2 rounded-xl border border-cyan-400/20 bg-cyan-950/20 p-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={licenseCode}
                onChange={(e) => setLicenseCode(e.target.value.toUpperCase())}
                placeholder="Kode Lisensi Sekolah (mis. JRM-SCH-2026-SMAN5B)"
                className="flex-1 rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-1.5 font-mono text-white"
              />
              <button
                type="button"
                onClick={handleVerifyLicense}
                className="rounded-lg bg-cyan-500 px-3 py-1.5 font-bold text-slate-950 hover:bg-cyan-400"
              >
                Verifikasi Kode
              </button>
              {(role === 'teacher' || role === 'school_admin') && (
                <a
                  href={`${baseUrl}school/`}
                  className="rounded-lg bg-emerald-500 px-3 py-1.5 font-bold text-slate-950 hover:bg-emerald-400"
                >
                  🏫 Buka Panel SIM Sekolah →
                </a>
              )}
              {licenseStatus && (
                <span className={licenseStatus.valid ? 'text-emerald-300' : 'text-rose-300'}>
                  {licenseStatus.valid
                    ? `✅ ${licenseStatus.holder_name} (${licenseStatus.plan_tier})`
                    : `⚠️ ${licenseStatus.reason}`}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Gabung Kelas Guru untuk Siswa */}
        {role === 'student' && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-slate-900/50 p-3 text-xs">
            <input
              value={classCodeInput}
              onChange={(e) => setClassCodeInput(e.target.value.toUpperCase())}
              placeholder="Punya Kode Kelas dari Guru? (cth: KLS-SDN01-4A)"
              className="flex-1 rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-1.5 font-mono text-white"
            />
            <button
              type="button"
              onClick={handleJoinClass}
              className="rounded-lg bg-brand-500 px-3 py-1.5 font-bold text-white hover:bg-brand-400"
            >
              Gabung Kelas Guru
            </button>
            {profile?.classroom_code && (
              <span className="text-emerald-300">✓ Terdaftar di kelas: {profile.classroom_code}</span>
            )}
            {classJoinMsg && <span className="text-cyan-200">{classJoinMsg}</span>}
          </div>
        )}

        {saveMsg && <p className="text-xs font-semibold text-emerald-300">✅ {saveMsg}</p>}
      </div>

      {/* Password Security Card */}
      <form onSubmit={handleChangePassword} className="glass mt-6 space-y-3 rounded-2xl p-5">
        <h2 className="font-bold text-white">Keamanan &amp; Ubah Kata Sandi</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="relative">
            <input
              type={showNewPw ? 'text' : 'password'}
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Kata sandi baru (min. 8 karakter)"
              className="w-full rounded-lg border border-slate-600 bg-slate-900/60 py-2 pl-3 pr-16 text-sm text-white outline-none focus:border-brand-400"
            />
            <button
              type="button"
              onClick={() => setShowNewPw((v) => !v)}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded bg-white/10 px-2 py-0.5 text-[11px] text-slate-200 hover:bg-white/20"
            >
              {showNewPw ? '🙈 Tutup' : '👁️ Lihat'}
            </button>
          </div>
          <div className="relative">
            <input
              type={showConfirmNewPw ? 'text' : 'password'}
              minLength={8}
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
              placeholder="Konfirmasi kata sandi baru"
              className="w-full rounded-lg border border-slate-600 bg-slate-900/60 py-2 pl-3 pr-16 text-sm text-white outline-none focus:border-brand-400"
            />
            <button
              type="button"
              onClick={() => setShowConfirmNewPw((v) => !v)}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded bg-white/10 px-2 py-0.5 text-[11px] text-slate-200 hover:bg-white/20"
            >
              {showConfirmNewPw ? '🙈 Tutup' : '👁️ Lihat'}
            </button>
          </div>
        </div>
        {pwErr && <p className="text-xs text-rose-300">⚠️ {pwErr}</p>}
        {pwMsg && <p className="text-xs text-emerald-300">✅ {pwMsg}</p>}
        <button
          type="submit"
          disabled={pwSaving || !newPassword}
          className="rounded-lg border border-white/15 bg-white/10 px-4 py-1.5 text-xs font-semibold text-white hover:bg-white/20 disabled:opacity-50"
        >
          {pwSaving ? 'Menyimpan…' : 'Perbarui Kata Sandi'}
        </button>
      </form>

      {/* Summary stats */}
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Stat label="Total Latihan" value={stats.total} />
        <Stat label="Jawaban Benar" value={stats.correct} />
        <Stat label="Ketepatan" value={`${stats.accuracy}%`} />
      </div>

      {/* Per-operation */}
      <div className="glass mt-6 rounded-2xl p-5">
        <h2 className="mb-3 font-bold text-white">Ketepatan per Operasi</h2>
        {Object.keys(stats.byOp).length === 0 ? (
          <p className="text-sm text-slate-400">
            Belum ada data. Coba Mode Latihan untuk mulai mengumpulkan progres!
          </p>
        ) : (
          <div className="space-y-3">
            {Object.entries(stats.byOp).map(([op, s]) => {
              const pct = s.total ? Math.round((s.correct / s.total) * 100) : 0;
              return (
                <div key={op}>
                  <div className="mb-1 flex justify-between text-sm text-slate-300">
                    <span>{OP_LABEL[op] ?? op}</span>
                    <span>
                      {s.correct}/{s.total} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full bg-emerald-400" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Recent activity */}
      <div className="glass mt-6 rounded-2xl p-5">
        <h2 className="mb-3 font-bold text-white">Aktivitas Terakhir</h2>
        {progress.length === 0 ? (
          <p className="text-sm text-slate-400">Belum ada aktivitas.</p>
        ) : (
          <div className="thin-scroll max-h-72 space-y-2 overflow-y-auto pr-1">
            {progress.slice(0, 30).map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2 text-sm"
              >
                <span className="text-slate-200">
                  {OP_LABEL[p.operation] ?? p.operation}: <b>{p.problem}</b>
                </span>
                <span className={p.correct ? 'text-emerald-300' : 'text-rose-300'}>
                  {p.correct ? '✓ Benar' : `✗ ${p.given_answer ?? '—'}`}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Billing & Invoice History */}
      <div className="glass mt-6 rounded-2xl p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold text-white">Riwayat Tagihan, Pembayaran &amp; Lisensi</h2>
          <button
            type="button"
            onClick={() => setCheckoutOpen(true)}
            className="rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-bold text-emerald-200 hover:bg-emerald-500/30"
          >
            + Buat Tagihan Baru
          </button>
        </div>
        {orders.length === 0 ? (
          <p className="text-sm text-slate-400">
            Belum ada pesanan berbayar. Klik &ldquo;Upgrade / Bayar Paket&rdquo; untuk memilih paket sesuai jenjang.
          </p>
        ) : (
          <div className="space-y-2.5">
            {orders.map((ord) => (
              <div
                key={ord.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-slate-900/50 p-3 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-white">{ord.invoice_no}</span>
                    <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase text-cyan-300">
                      {ord.plan_code}
                    </span>
                  </div>
                  <p className="mt-0.5 text-slate-400">
                    {ord.seats} kursi · Channel {ord.channel_code} · Ref: {ord.payment_ref || '—'}
                  </p>
                  {ord.issued_license_key && (
                    <p className="mt-1 font-mono text-[11px] font-bold text-emerald-300">
                      🔑 Lisensi Aktif: {ord.issued_license_key}
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <div className="font-extrabold text-white">
                    Rp {ord.paid_now_idr.toLocaleString('id-ID')}
                  </div>
                  {ord.receivable_due_idr > 0 && (
                    <div className="text-[11px] text-amber-300">
                      Sisa termin: Rp {ord.receivable_due_idr.toLocaleString('id-ID')}
                    </div>
                  )}
                  <span className="mt-1 inline-block rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                    {ord.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <UpgradeCheckoutModal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        profile={profile}
        userEmail={user.email}
        onOrderCreated={(newOrd) => setOrders((prev) => [newOrd, ...prev])}
        onTrialClaimed={() => {
          void fetchProfile(user.id).then((p) => {
            if (p) setProfile(p);
          });
        }}
      />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="glass rounded-2xl p-5 text-center">
      <div className="text-3xl font-extrabold text-white">{value}</div>
      <div className="mt-1 text-sm text-slate-400">{label}</div>
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="grid min-h-[60vh] place-items-center text-slate-300">{children}</div>;
}
