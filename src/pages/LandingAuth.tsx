import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import {
  sendPasswordReset,
  signInWithGoogleOAuth,
  updateUserPassword,
  verifySchoolLicense,
  type LicenseCheckResult,
} from '../lib/auth';
import {
  APK_ACCOUNT_CATEGORIES,
  EDUCATION_ACCESS_MATRIX,
  type AccountType,
  type EducationLevelId,
} from '../lib/rbac';
import { multiplyToFingers } from '../lib/jarimatika';
import { Scene3D } from '../components/Scene3D';

type AuthMode = 'signin' | 'signup' | 'forgot' | 'recovery';
type AuthProviderChoice = 'gmail' | 'school' | 'other';

interface Props {
  isRecoveryMode?: boolean;
  onRecoveryDone?: () => void;
  onOpenLegalModal?: (tab: 'privacy' | 'terms' | 'license') => void;
}

const SAVED_EMAIL_KEY = 'jarimatika_saved_email';

function evaluatePasswordStrength(pw: string): {
  score: number;
  label: string;
  barColor: string;
} {
  if (!pw) return { score: 0, label: 'Belum diisi', barColor: 'bg-slate-600' };
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 12) score += 1;

  if (score <= 1) return { score: 1, label: 'Lemah (gunakan min. 8 karakter + angka)', barColor: 'bg-rose-500' };
  if (score === 2) return { score: 2, label: 'Cukup (tambahkan huruf besar/simbol)', barColor: 'bg-amber-400' };
  if (score === 3) return { score: 3, label: 'Baik', barColor: 'bg-cyan-400' };
  return { score: 4, label: 'Sangat Kuat', barColor: 'bg-emerald-400' };
}

export function LandingAuth({
  isRecoveryMode = false,
  onRecoveryDone,
  onOpenLegalModal,
}: Props) {
  const [searchParams] = useSearchParams();
  const initialModeParam = searchParams.get('mode');
  const initialAccParam = searchParams.get('account');
  const nextRouteParam = searchParams.get('next');

  const [mode, setMode] = useState<AuthMode>(
    isRecoveryMode ? 'recovery' : initialModeParam === 'signup' ? 'signup' : 'signin',
  );
  const [accountType, setAccountType] = useState<AccountType>(
    initialAccParam === 'school' ? 'school' : 'personal',
  );
  const [providerChoice, setProviderChoice] = useState<AuthProviderChoice>(
    initialAccParam === 'school' ? 'school' : 'gmail',
  );

  const [email, setEmail] = useState(() => {
    try {
      return localStorage.getItem(SAVED_EMAIL_KEY) || '';
    } catch {
      return '';
    }
  });
  const [rememberEmail, setRememberEmail] = useState(true);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [name, setName] = useState('');
  const [role, setRole] = useState<'student' | 'parent' | 'general' | 'teacher' | 'school_admin'>('student');
  const [educationLevel, setEducationLevel] = useState<EducationLevelId>('sd');
  const [organization, setOrganization] = useState('');
  const [licenseCode, setLicenseCode] = useState('');
  const [licenseCheck, setLicenseCheck] = useState<LicenseCheckResult | null>(null);
  const [checkingLicense, setCheckingLicense] = useState(false);
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [parentGuardianOk, setParentGuardianOk] = useState(false);

  const [loading, setLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (isRecoveryMode) {
      setMode('recovery');
      setError(null);
      setMessage('Silakan buat kata sandi baru untuk akun Jarimatika 3D Anda.');
    }
  }, [isRecoveryMode]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  // Synchronize sensible defaults when switching between Sekolah & User Personal
  function handleAccountTypeChange(nextType: AccountType) {
    setAccountType(nextType);
    if (nextType === 'school') {
      if (role === 'parent' || role === 'general') setRole('student');
      if (providerChoice === 'gmail') setProviderChoice('school');
    } else {
      if (role === 'teacher' || role === 'school_admin') setRole('student');
      if (providerChoice === 'school') setProviderChoice('gmail');
    }
  }

  const strength = useMemo(() => evaluatePasswordStrength(password), [password]);
  const requiresParentNotice =
    educationLevel === 'paud' || educationLevel === 'sd';
  const heroLeft = useMemo(() => multiplyToFingers(7), []);
  const heroRight = useMemo(() => multiplyToFingers(8), []);

  async function handleGoogleLogin() {
    setError(null);
    setMessage(null);
    setOauthLoading(true);
    try {
      await signInWithGoogleOAuth();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In belum aktif.';
      if (msg.toLowerCase().includes('provider') || msg.toLowerCase().includes('unsupported')) {
        setError(
          'Login OAuth Google belum diaktifkan pada proyek Supabase. Gunakan tab Daftar dengan Akun Gmail (@gmail.com) + Kata Sandi di bawah — langsung aktif tanpa menunggu!',
        );
      } else {
        setError(msg);
      }
      setOauthLoading(false);
    }
  }

  async function handleCheckLicense() {
    if (!licenseCode.trim()) return;
    setCheckingLicense(true);
    setLicenseCheck(null);
    const res = await verifySchoolLicense(licenseCode);
    setLicenseCheck(res);
    if (res.valid) {
      if (res.holder_name && !organization.trim()) setOrganization(res.holder_name);
      if (res.education_levels?.length) {
        const firstLvl = res.education_levels[0] as EducationLevelId;
        if (['paud', 'sd', 'smp', 'sma', 'umum'].includes(firstLvl)) {
          setEducationLevel(firstLvl);
        }
      }
    }
    setCheckingLicense(false);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (mode === 'recovery') {
      if (password.length < 8) {
        setError('Kata sandi baru minimal 8 karakter.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Konfirmasi kata sandi baru tidak cocok.');
        return;
      }
      setLoading(true);
      try {
        await updateUserPassword(password);
        setMessage('Kata sandi berhasil diperbarui! Mengarahkan ke aplikasi…');
        setPassword('');
        setConfirmPassword('');
        setTimeout(() => onRecoveryDone?.(), 1000);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Gagal memperbarui kata sandi.');
      } finally {
        setLoading(false);
      }
      return;
    }

    if (mode === 'forgot') {
      if (!email.trim()) {
        setError('Masukkan email akun yang terdaftar.');
        return;
      }
      setLoading(true);
      try {
        await sendPasswordReset(email.trim());
        setResendCooldown(60);
        setMessage(
          `Tautan reset kata sandi telah dikirim ke ${email.trim()}. Periksa Kotak Masuk atau folder Spam Anda.`,
        );
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Gagal mengirim email reset password.');
      } finally {
        setLoading(false);
      }
      return;
    }

    if (mode === 'signin') {
      setLoading(true);
      try {
        try {
          if (rememberEmail && email.trim()) {
            localStorage.setItem(SAVED_EMAIL_KEY, email.trim());
          } else {
            localStorage.removeItem(SAVED_EMAIL_KEY);
          }
        } catch {
          // ignore storage errors
        }
        const { error: err } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (err) throw err;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Gagal masuk.';
        if (msg.toLowerCase().includes('invalid login')) {
          setError('Email atau kata sandi salah. Gunakan ikon mata untuk cek sandi atau klik Lupa Password.');
        } else {
          setError(msg);
        }
      } finally {
        setLoading(false);
      }
      return;
    }

    // SIGN UP validation
    const cleanEmail = email.trim().toLowerCase();
    if (providerChoice === 'gmail' && !cleanEmail.endsWith('@gmail.com') && !cleanEmail.endsWith('@googlemail.com')) {
      setError('Anda memilih pendaftaran Akun Gmail. Gunakan alamat @gmail.com atau ubah sumber akun ke Akun Sekolah / Email Lainnya.');
      return;
    }
    if (accountType === 'school' && !organization.trim()) {
      setError('Untuk Akun Sekolah, isi Nama Sekolah / Instansi Pendidikan terlebih dahulu.');
      return;
    }
    if (accountType === 'school' && licenseCode.trim()) {
      const lic = licenseCheck ?? (await verifySchoolLicense(licenseCode));
      setLicenseCheck(lic);
      if (!lic.valid) {
        setError(`Kode lisensi tidak valid atau kedaluwarsa: ${lic.reason || 'Hubungi admin sekolah.'}`);
        return;
      }
      if (lic.education_levels?.length && !lic.education_levels.includes(educationLevel)) {
        setError(
          `Lisensi sekolah Anda hanya berlaku untuk jenjang: ${lic.education_levels.map((l) => l.toUpperCase()).join(', ')}.`,
        );
        return;
      }
    }
    if (password.length < 8) {
      setError('Kata sandi minimal 8 karakter demi keamanan akun.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Kata sandi dan Konfirmasi kata sandi tidak sama.');
      return;
    }
    if (!agreedTerms) {
      setError('Centang persetujuan Syarat & Ketentuan serta Kebijakan Privasi.');
      return;
    }
    if (requiresParentNotice && !parentGuardianOk) {
      setError('Untuk jenjang PAUD/TK dan SD, centang konfirmasi pendampingan Orang Tua / Guru.');
      return;
    }

    setLoading(true);
    try {
      const { data, error: err } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: {
            display_name: name.trim() || cleanEmail.split('@')[0],
            role,
            education_level: educationLevel,
            organization: organization.trim() || null,
            account_type: accountType,
            auth_provider_hint: providerChoice === 'other' ? 'email' : providerChoice,
            school_license_code: licenseCode.trim() ? licenseCode.trim().toUpperCase() : null,
          },
        },
      });
      if (err) throw err;
      if (data.session) {
        setMessage('Pendaftaran berhasil! Membuka ruang belajar Jarimatika 3D…');
      } else {
        setMessage(
          'Akun berhasil dibuat! Cek email Anda untuk verifikasi lalu masuk ke aplikasi.',
        );
        setMode('signin');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal mendaftarkan akun.');
    } finally {
      setLoading(false);
    }
  }

  const activeCategorySpec =
    APK_ACCOUNT_CATEGORIES.find((c) => c.type === accountType) ?? APK_ACCOUNT_CATEGORIES[1];

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      {/* Top Onetel APK Header */}
      <div className="onetel-navbar mb-8 flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-[#d54ab6] text-xl font-black text-white">
            ✋
          </span>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xl font-black tracking-tight text-white">
                JARIMATIKA<span className="text-[#ffa500]">3D</span>
              </span>
              <span className="rounded-full bg-[#009988]/20 px-2.5 py-0.5 text-[10px] font-semibold tracking-wider text-[#5eead4]">
                Aplikasi Belajar
              </span>
            </div>
            <p className="text-xs text-[#9e9e9e]">
              Kurikulum Merdeka PAUD, SD, SMP, SMA &amp; Umum · AI Companion Kak Nara &amp; Kak Raka
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Link
            to="/"
            className="rounded-full bg-white/[0.06] px-4 py-2 font-semibold text-[#d4d4d4] transition hover:bg-white/[0.12] hover:text-white"
          >
            ← Beranda
          </Link>
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setError(null);
            }}
            className={`rounded-full px-4 py-2 font-semibold transition ${
              mode === 'signin'
                ? 'bg-[#009988] text-white'
                : 'bg-white/[0.06] text-white hover:bg-white/[0.12]'
            }`}
          >
            Masuk
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError(null);
            }}
            className={`rounded-full px-4 py-2 font-semibold transition ${
              mode === 'signup'
                ? 'bg-[#d54ab6] text-white'
                : 'bg-[#d54ab6]/20 text-[#f3a6e1] hover:bg-[#d54ab6] hover:text-white'
            }`}
          >
            Daftar Akun
          </button>
        </div>
      </div>

      {/* Main Auth + Hero Grid */}
      <div className="grid items-start gap-8 lg:grid-cols-[1.05fr_1fr]">
        {/* Left: Onboarding Value + Live 3D Hand Preview + Account Type Comparison */}
        <div className="space-y-5">
          <div>
            {nextRouteParam && (
              <div className="mb-3 rounded-xl border border-[#ffa500]/35 bg-[#ffa500]/10 px-3.5 py-2 text-xs text-[#ffe0a3]">
                🔐 Fitur aplikasi belajar, latihan, &amp; progres tersedia khusus untuk akun
                pengguna. Daftar akun sekarang untuk langsung mencoba <b>Trial Gratis 14 Hari</b>!
              </div>
            )}
            <span className="inline-block rounded-full border border-brand-400/30 bg-brand-500/15 px-3 py-1 text-xs font-semibold text-brand-200">
              🎁 Tersedia Trial Gratis 14 Hari Setelah Daftar
            </span>
            <h1 className="mt-3 text-3xl font-black leading-tight text-white sm:text-4xl">
              Belajar Matematika Pakai{' '}
              <span className="text-brand-300">Jari 3D Interaktif</span>
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              Masuk dengan <b>Akun Gmail</b> atau <b>Akun Sekolah</b> untuk mengakses seluruh
              studio belajar 3D, latihan adaptif, AI Companion Kak Nara, serta penyimpanan progres
              cloud sesuai jenjang pendidikan Anda.
            </p>
          </div>

          {/* 3D Teaser */}
          <div className="onetel-card p-4 shadow-onetel">
            <div className="mb-2 flex items-center justify-between text-xs text-[#d4d4d4]">
              <span>🖐️ Pratinjau Tangan 3D Jarimatika</span>
              <span className="rounded-full bg-[#009988]/20 px-2.5 py-0.5 text-[10px] font-bold text-[#5eead4]">
                7 × 8 = 56
              </span>
            </div>
            <div className="h-56 overflow-hidden rounded-xl bg-[#0b0b0b]">
              <Scene3D
                left={heroLeft}
                right={heroRight}
                leftLabel={7}
                rightLabel={8}
                leftTitle="Tangan Kiri (7)"
                rightTitle="Tangan Kanan (8)"
              />
            </div>
          </div>

          {/* Interactive Comparison: Sekolah vs User Personal */}
          <div className="onetel-card p-4">
            <h2 className="text-sm font-bold text-white">
              Pilih Jalur Akun: Sekolah vs User Personal
            </h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {APK_ACCOUNT_CATEGORIES.map((cat) => {
                const selected = accountType === cat.type;
                return (
                  <button
                    type="button"
                    key={cat.type}
                    onClick={() => {
                      handleAccountTypeChange(cat.type);
                      setMode('signup');
                    }}
                    className={`border p-3.5 text-left transition ${
                      selected
                        ? 'border-[#009988] bg-[#009988]/15'
                        : 'border-[#303030] bg-[#141414] hover:border-[#666]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-lg font-bold text-white">
                        {cat.emoji} {cat.title}
                      </span>
                      <span
                        className={`px-2 py-0.5 text-[10px] font-bold uppercase ${
                          selected ? 'bg-[#009988] text-white' : 'bg-[#252525] text-[#b8b8b8]'
                        }`}
                      >
                        {selected ? 'Dipilih' : 'Pilih'}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#b8b8b8]">{cat.subtitle}</p>
                    <ul className="mt-2.5 space-y-1 text-[11px] text-[#d4d4d4]">
                      {cat.highlights.map((h) => (
                        <li key={h} className="flex items-center gap-1.5">
                          <span className="text-[#009988]">✓</span>
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Auth Card (Sign In / Sign Up / Lupa Password / Recovery) */}
        <div className="onetel-card border-t-4 border-t-[#d54ab6] p-6 shadow-onetel">
          {/* Mode Tabs */}
          {mode !== 'recovery' && (
            <div className="mb-5 grid grid-cols-3 gap-1.5 border border-[#303030] bg-[#141414] p-1 text-xs font-bold uppercase tracking-wider">
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setError(null);
                  setMessage(null);
                }}
                className={`py-2 transition ${
                  mode === 'signin' ? 'bg-[#009988] text-white' : 'text-[#9e9e9e] hover:text-white'
                }`}
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setError(null);
                  setMessage(null);
                }}
                className={`py-2 transition ${
                  mode === 'signup' ? 'bg-[#d54ab6] text-white' : 'text-[#9e9e9e] hover:text-white'
                }`}
              >
                Daftar
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('forgot');
                  setError(null);
                  setMessage(null);
                }}
                className={`py-2 transition ${
                  mode === 'forgot' ? 'bg-[#ffa500] text-[#101010]' : 'text-[#9e9e9e] hover:text-white'
                }`}
              >
                Reset
              </button>
            </div>
          )}

          <h2 className="text-xl font-extrabold text-white">
            {mode === 'signin' && 'Masuk ke Jarimatika 3D'}
            {mode === 'signup' && 'Buat Akun Baru (Gmail / Sekolah)'}
            {mode === 'forgot' && 'Reset Kata Sandi'}
            {mode === 'recovery' && 'Buat Kata Sandi Baru'}
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            {mode === 'signin' && 'Gunakan Akun Gmail, Akun Sekolah, atau Email terdaftar Anda.'}
            {mode === 'signup' &&
              `Mendaftar sebagai ${activeCategorySpec.emoji} ${activeCategorySpec.title}.`}
            {mode === 'forgot' &&
              'Masukkan email Anda untuk menerima tautan pemulihan kata sandi.'}
            {mode === 'recovery' && 'Masukkan kata sandi baru minimal 8 karakter.'}
          </p>

          {/* Google / Gmail Quick Button on Sign In & Sign Up */}
          {(mode === 'signin' || mode === 'signup') && (
            <div className="mt-4">
              <button
                type="button"
                disabled={oauthLoading}
                onClick={handleGoogleLogin}
                className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-white/20 bg-white px-4 py-2.5 text-sm font-bold text-slate-900 transition hover:bg-slate-100 disabled:opacity-60"
              >
                <span className="text-base font-black text-rose-500">G</span>
                <span>
                  {oauthLoading
                    ? 'Menghubungkan ke Google…'
                    : mode === 'signin'
                      ? 'Masuk dengan Akun Gmail (Google)'
                      : 'Daftar Cepat dengan Akun Gmail (Google)'}
                </span>
              </button>
              <div className="my-4 flex items-center gap-3 text-[11px] text-slate-400">
                <div className="h-px flex-1 bg-white/10" />
                <span>atau gunakan formulir email</span>
                <div className="h-px flex-1 bg-white/10" />
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'signup' && (
              <>
                {/* Tipe Akun: Sekolah vs User Personal */}
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">
                    1. Tipe Akun &amp; Peran
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleAccountTypeChange('personal')}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        accountType === 'personal'
                          ? 'border-brand-400 bg-brand-500/20 text-white'
                          : 'border-slate-700 bg-slate-900/50 text-slate-300'
                      }`}
                    >
                      👤 User Personal
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAccountTypeChange('school')}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        accountType === 'school'
                          ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100'
                          : 'border-slate-700 bg-slate-900/50 text-slate-300'
                      }`}
                    >
                      🏫 Akun Sekolah
                    </button>
                  </div>
                </div>

                {/* Sumber Akun: Gmail / Sekolah / Email Lain */}
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">
                    2. Sumber Email Pendaftaran
                  </label>
                  <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setProviderChoice('gmail')}
                      className={`rounded-lg border px-2 py-1.5 font-semibold ${
                        providerChoice === 'gmail'
                          ? 'border-rose-400/60 bg-rose-500/15 text-rose-200'
                          : 'border-slate-700 bg-slate-900/50 text-slate-300'
                      }`}
                    >
                      📧 Akun Gmail
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProviderChoice('school');
                        handleAccountTypeChange('school');
                      }}
                      className={`rounded-lg border px-2 py-1.5 font-semibold ${
                        providerChoice === 'school'
                          ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
                          : 'border-slate-700 bg-slate-900/50 text-slate-300'
                      }`}
                    >
                      🏫 Akun Sekolah
                    </button>
                    <button
                      type="button"
                      onClick={() => setProviderChoice('other')}
                      className={`rounded-lg border px-2 py-1.5 font-semibold ${
                        providerChoice === 'other'
                          ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
                          : 'border-slate-700 bg-slate-900/50 text-slate-300'
                      }`}
                    >
                      ✉️ Email Lain
                    </button>
                  </div>
                </div>

                {/* Nama + Peran + Jenjang */}
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nama lengkap / panggilan"
                  className="w-full rounded-xl border border-slate-600 bg-slate-900/60 px-3.5 py-2.5 text-sm text-white outline-none focus:border-brand-400"
                />

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">Peran</label>
                    <select
                      value={role}
                      onChange={(e) => {
                        const nextRole = e.target.value as
                          | 'student'
                          | 'parent'
                          | 'general'
                          | 'teacher'
                          | 'school_admin';
                        setRole(nextRole);
                        if (nextRole === 'general') {
                          setEducationLevel('umum');
                        }
                      }}
                      className="w-full rounded-xl border border-slate-600 bg-slate-900/80 px-3 py-2 text-xs text-white outline-none focus:border-brand-400"
                    >
                      {activeCategorySpec.roles.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">
                      Jenjang Pendidikan
                    </label>
                    <select
                      value={educationLevel}
                      onChange={(e) => setEducationLevel(e.target.value as EducationLevelId)}
                      className="w-full rounded-xl border border-slate-600 bg-slate-900/80 px-3 py-2 text-xs text-white outline-none focus:border-brand-400"
                    >
                      {(!licenseCheck?.valid ||
                        !licenseCheck.education_levels?.length ||
                        licenseCheck.education_levels.includes('paud')) && (
                        <option value="paud">🧸 PAUD / TK</option>
                      )}
                      {(!licenseCheck?.valid ||
                        !licenseCheck.education_levels?.length ||
                        licenseCheck.education_levels.includes('sd')) && (
                        <option value="sd">🎒 SD (Fase A–C)</option>
                      )}
                      {(!licenseCheck?.valid ||
                        !licenseCheck.education_levels?.length ||
                        licenseCheck.education_levels.includes('smp')) && (
                        <option value="smp">📘 SMP (Fase D)</option>
                      )}
                      {(!licenseCheck?.valid ||
                        !licenseCheck.education_levels?.length ||
                        licenseCheck.education_levels.includes('sma')) && (
                        <option value="sma">🎓 SMA (Fase E–F)</option>
                      )}
                      {(!licenseCheck?.valid ||
                        !licenseCheck.education_levels?.length ||
                        licenseCheck.education_levels.includes('umum')) && (
                        <option value="umum">🌟 Umum</option>
                      )}
                    </select>
                  </div>
                </div>

                {/* School fields & License verifier */}
                {accountType === 'school' && (
                  <div className="space-y-2.5 rounded-xl border border-cyan-400/25 bg-cyan-950/20 p-3">
                    <input
                      type="text"
                      required
                      value={organization}
                      onChange={(e) => setOrganization(e.target.value)}
                      placeholder="Nama Sekolah / Yayasan (wajib untuk Akun Sekolah)"
                      className="w-full rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
                    />
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={licenseCode}
                        onChange={(e) => {
                          setLicenseCode(e.target.value.toUpperCase());
                          setLicenseCheck(null);
                        }}
                        placeholder="Kode Lisensi Sekolah / Trial (cth: JRM-TRL-2026-SDDEMO)"
                        className="flex-1 rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 font-mono text-xs text-white outline-none focus:border-cyan-400"
                      />
                      <button
                        type="button"
                        onClick={handleCheckLicense}
                        disabled={checkingLicense || !licenseCode.trim()}
                        className="rounded-lg bg-cyan-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
                      >
                        {checkingLicense ? 'Cek…' : 'Cek Kode'}
                      </button>
                    </div>
                    {licenseCheck && (
                      <div
                        className={`rounded-lg px-2.5 py-1.5 text-[11px] ${
                          licenseCheck.valid
                            ? 'bg-emerald-500/15 text-emerald-200'
                            : 'bg-rose-500/15 text-rose-200'
                        }`}
                      >
                        {licenseCheck.valid
                          ? `✅ Valid (${licenseCheck.is_trial ? 'TRIAL' : licenseCheck.plan_tier}): ${licenseCheck.holder_name} · Sisa ${licenseCheck.seats_remaining} kursi${licenseCheck.expires_at ? ` · s.d. ${licenseCheck.expires_at}` : ''}`
                          : `⚠️ ${licenseCheck.reason}`}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {/* Email Input */}
            {mode !== 'recovery' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  {mode === 'signup' && providerChoice === 'gmail'
                    ? 'Alamat Email Gmail'
                    : mode === 'signup' && providerChoice === 'school'
                      ? 'Email Sekolah (.sch.id / .ac.id / Gmail Sekolah)'
                      : 'Alamat Email'}
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={
                    providerChoice === 'gmail'
                      ? 'namaanda@gmail.com'
                      : providerChoice === 'school'
                        ? 'nama@sekolah.sch.id'
                        : 'nama@email.com'
                  }
                  className="w-full rounded-xl border border-slate-600 bg-slate-900/60 px-3.5 py-2.5 text-sm text-white outline-none focus:border-brand-400"
                />
              </div>
            )}

            {/* Password Input + View Password Toggle */}
            {mode !== 'forgot' && (
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-medium text-slate-300">
                    {mode === 'recovery' ? 'Kata Sandi Baru' : 'Kata Sandi'}
                  </label>
                  {mode === 'signin' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setError(null);
                        setMessage(null);
                      }}
                      className="text-xs font-medium text-amber-300 hover:underline"
                    >
                      Lupa password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={mode === 'signin' ? 6 : 8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      mode === 'signin'
                        ? 'Masukkan kata sandi'
                        : 'Minimal 8 karakter (huruf & angka)'
                    }
                    className="w-full rounded-xl border border-slate-600 bg-slate-900/60 py-2.5 pl-3.5 pr-16 text-sm text-white outline-none focus:border-brand-400"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-white/20"
                  >
                    {showPassword ? '🙈 Tutup' : '👁️ Lihat'}
                  </button>
                </div>

                {/* Password Strength Meter on Sign Up & Recovery */}
                {(mode === 'signup' || mode === 'recovery') && password.length > 0 && (
                  <div className="mt-1.5 space-y-1">
                    <div className="grid grid-cols-4 gap-1">
                      {[1, 2, 3, 4].map((lvl) => (
                        <div
                          key={lvl}
                          className={`h-1 rounded-full ${
                            strength.score >= lvl ? strength.barColor : 'bg-slate-700'
                          }`}
                        />
                      ))}
                    </div>
                    <p className="text-[11px] text-slate-400">Kekuatan sandi: {strength.label}</p>
                  </div>
                )}
              </div>
            )}

            {/* Confirm Password + View Password Toggle on Sign Up & Recovery */}
            {(mode === 'signup' || mode === 'recovery') && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Konfirmasi Kata Sandi
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Ulangi kata sandi"
                    className="w-full rounded-xl border border-slate-600 bg-slate-900/60 py-2.5 pl-3.5 pr-16 text-sm text-white outline-none focus:border-brand-400"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((v) => !v)}
                    aria-label={
                      showConfirmPassword ? 'Sembunyikan konfirmasi sandi' : 'Lihat konfirmasi sandi'
                    }
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-white/20"
                  >
                    {showConfirmPassword ? '🙈 Tutup' : '👁️ Lihat'}
                  </button>
                </div>
                {confirmPassword.length > 0 && confirmPassword !== password && (
                  <p className="mt-1 text-[11px] text-rose-300">
                    Konfirmasi kata sandi belum cocok.
                  </p>
                )}
              </div>
            )}

            {/* Remember email on Sign In */}
            {mode === 'signin' && (
              <label className="flex items-center gap-2 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={rememberEmail}
                  onChange={(e) => setRememberEmail(e.target.checked)}
                  className="rounded border-slate-500 bg-slate-900"
                />
                <span>Ingat alamat email saya di perangkat ini</span>
              </label>
            )}

            {/* Legal & Child Guardian Checkboxes on Sign Up */}
            {mode === 'signup' && (
              <div className="space-y-2 rounded-xl border border-white/10 bg-slate-900/40 p-3 text-[11px] text-slate-300">
                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    checked={agreedTerms}
                    onChange={(e) => setAgreedTerms(e.target.checked)}
                    className="mt-0.5 rounded border-slate-500 bg-slate-900"
                  />
                  <span>
                    Saya menyetujui{' '}
                    <button
                      type="button"
                      onClick={() => onOpenLegalModal?.('terms')}
                      className="text-cyan-300 underline"
                    >
                      Syarat &amp; Ketentuan
                    </button>{' '}
                    dan{' '}
                    <button
                      type="button"
                      onClick={() => onOpenLegalModal?.('privacy')}
                      className="text-cyan-300 underline"
                    >
                      Kebijakan Privasi
                    </button>
                    .
                  </span>
                </label>

                {requiresParentNotice && (
                  <label className="flex items-start gap-2 text-amber-200">
                    <input
                      type="checkbox"
                      checked={parentGuardianOk}
                      onChange={(e) => setParentGuardianOk(e.target.checked)}
                      className="mt-0.5 rounded border-slate-500 bg-slate-900"
                    />
                    <span>
                      Pendaftaran jenjang PAUD/TK atau SD dilakukan dengan pengetahuan &amp;
                      pendampingan Orang Tua, Wali, atau Guru.
                    </span>
                  </label>
                )}
              </div>
            )}

            {error && (
              <p className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                ⚠️ {error}
              </p>
            )}
            {message && (
              <p className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs text-emerald-200">
                ✅ {message}
              </p>
            )}

            <button
              type="submit"
              disabled={loading || (mode === 'forgot' && resendCooldown > 0)}
              className="w-full rounded-xl bg-brand-500 py-3 text-sm font-bold text-white shadow-soft transition hover:bg-brand-400 disabled:opacity-60"
            >
              {loading
                ? 'Memproses…'
                : mode === 'signin'
                  ? 'Masuk ke APK Belajar'
                  : mode === 'signup'
                    ? 'Daftar & Masuk ke APK'
                    : mode === 'forgot'
                      ? resendCooldown > 0
                        ? `Kirim ulang dalam ${resendCooldown}d`
                        : 'Kirim Tautan Reset Kata Sandi'
                      : 'Simpan Kata Sandi Baru'}
            </button>
          </form>
        </div>
      </div>

      {/* Detailed Role & Permissions Matrix: Sekolah vs User Personal */}
      <section className="mt-14 space-y-6">
        <div>
          <h2 className="text-2xl font-bold text-white">
            Hak &amp; Peran Pengguna di Dalam Aplikasi
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Rincian kewenangan antara akun <b>Sekolah</b> dan <b>User Personal</b> serta cakupan materi per jenjang pendidikan.
          </p>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          {APK_ACCOUNT_CATEGORIES.map((cat) => (
            <div key={cat.type} className="glass rounded-2xl p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-lg font-bold text-white">
                  {cat.emoji} {cat.title}
                </h3>
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] text-cyan-200">
                  {cat.loginMethods.join(' · ')}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-300">{cat.subtitle}</p>
              <div className="mt-4 space-y-3">
                {cat.roles.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-xl border border-white/10 bg-slate-900/50 p-3"
                  >
                    <div className="text-sm font-bold text-white">{r.label}</div>
                    <p className="mt-0.5 text-xs text-slate-400">{r.description}</p>
                    <ul className="mt-2 space-y-1 text-xs text-slate-200">
                      {r.rights.map((rt) => (
                        <li key={rt} className="flex items-center gap-1.5">
                          <span className="text-emerald-400">✓</span>
                          <span>{rt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Matriks Jenjang Pendidikan */}
        <div className="glass overflow-x-auto rounded-2xl">
          <div className="border-b border-white/10 px-5 py-3">
            <h3 className="text-sm font-bold text-white">
              Cakupan Materi Kurikulum Merdeka Sesuai Jenjang (PAUD – SMA &amp; Umum)
            </h3>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-slate-400">
              <tr>
                <th className="px-4 py-3">Jenjang</th>
                <th className="px-4 py-3">Peran Utama</th>
                <th className="px-4 py-3">Operasi Terbuka</th>
                <th className="px-4 py-3">Gaya Suara &amp; Keamanan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {EDUCATION_ACCESS_MATRIX.map((row) => (
                <tr key={row.levelId}>
                  <td className="px-4 py-3">
                    <div className="font-bold text-white">{row.levelName}</div>
                    <div className="text-[11px] text-slate-400">
                      {row.fase} · {row.ageRange}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-cyan-200">{row.primaryRole}</td>
                  <td className="px-4 py-3 text-slate-200">{row.unlockedOps}</td>
                  <td className="px-4 py-3 text-slate-300">
                    <div>{row.voiceStyle}</div>
                    <div className="text-[11px] text-emerald-300">{row.accessScope}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* FAQ / Panduan Masuk APK */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="glass rounded-2xl p-4 text-xs">
            <div className="font-bold text-white">📧 Akun Gmail vs Akun Sekolah</div>
            <p className="mt-1 text-slate-300">
              Siswa &amp; Orang Tua dapat langsung memakai alamat Gmail pribadi, sedangkan sekolah
              memakai email institusi &amp; Kode Lisensi untuk kuota kelas.
            </p>
          </div>
          <div className="glass rounded-2xl p-4 text-xs">
            <div className="font-bold text-white">🔑 Lupa Kata Sandi</div>
            <p className="mt-1 text-slate-300">
              Klik tab <b>Lupa Password</b> untuk mengirim tautan pemulihan ke email Anda, lalu
              buat kata sandi baru dengan tombol <b>Lihat</b> agar bebas salah ketik.
            </p>
          </div>
          <div className="glass rounded-2xl p-4 text-xs">
            <div className="font-bold text-white">🔊 Siap Belajar Offline Audio</div>
            <p className="mt-1 text-slate-300">
              15 audio studio Kak Nara &amp; Kak Raka serta fallback tangan 2D/3D berjalan mulus di
              ponsel maupun tablet sekolah.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
