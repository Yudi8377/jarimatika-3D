import { useEffect, useState } from 'react';
import { AdminDashboard } from './pages/AdminDashboard';
import { supabase } from './lib/supabaseClient';
import { fetchProfile, sendPasswordReset, updateUserPassword, useSession, type Profile } from './lib/auth';
import { isSuperAdminRole } from './lib/enterpriseStore';
import { PixarMenuIcon } from './components/PixarMenuIcon';

function resolvePublicWebsiteHref(): string {
  const base = import.meta.env.BASE_URL || '/';
  if (base.endsWith('/enterprise/')) return base.slice(0, -'enterprise/'.length);
  if (typeof window !== 'undefined' && window.location.pathname.includes('/jarimatika-3D')) {
    return '/jarimatika-3D/';
  }
  return '/';
}

export default function EnterpriseApp() {
  const { user, loading: authLoading, isRecoveryMode, clearRecoveryMode } = useSession();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const publicWebsiteUrl = resolvePublicWebsiteHref();

  useEffect(() => {
    if (!user) {
      setProfile(null);
      setProfileLoading(false);
      return;
    }
    let active = true;
    setProfileLoading(true);
    void fetchProfile(user.id).then((p) => {
      if (!active) return;
      setProfile(p);
      setProfileLoading(false);
    });
    return () => {
      active = false;
    };
  }, [user]);

  async function handleAdminSignIn(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErr(null);
    setMsg(null);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) {
        setErr(error.message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdateRecovery(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    if (password.length < 8) {
      setErr('Kata sandi baru minimal 8 karakter.');
      return;
    }
    if (password !== confirmPw) {
      setErr('Konfirmasi kata sandi tidak cocok.');
      return;
    }
    setSubmitting(true);
    try {
      await updateUserPassword(password);
      setMsg('Kata sandi Enterprise Admin diperbarui.');
      setPassword('');
      setConfirmPw('');
      setTimeout(() => clearRecoveryMode(), 1000);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Gagal memperbarui sandi.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReset() {
    if (!email.trim()) {
      setErr('Isi email admin terlebih dahulu.');
      return;
    }
    try {
      await sendPasswordReset(email.trim());
      setMsg('Link reset password dikirim ke email admin.');
      setErr(null);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Gagal mengirim reset password.');
    }
  }

  const isAuthorizedAdmin = Boolean(user && isSuperAdminRole(profile?.role));

  return (
    <div className="flex min-h-screen flex-col bg-[#070b14]">
      <header className="no-print sticky top-0 z-40 border-b border-cyan-500/20 bg-[#0b1220]/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <PixarMenuIcon name="enterprise" size={36} className="rounded-xl" alt="Enterprise" />
            <div>
              <span className="text-base font-extrabold text-white">
                Jarimatika<span className="text-cyan-300">Enterprise</span>
              </span>
              <span className="ml-2 rounded-full bg-cyan-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-cyan-200">
                Portal Pengembang &amp; Admin
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <a
              href={publicWebsiteUrl}
              className="rounded-lg border border-slate-700 px-3 py-1.5 font-semibold text-slate-300 hover:bg-white/5"
            >
              ← Website Umum
            </a>
            {user && (
              <>
                <span className="hidden text-slate-300 sm:inline">👤 {user.email}</span>
                <button
                  type="button"
                  onClick={() => void supabase.auth.signOut()}
                  className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 font-semibold text-rose-200 hover:bg-rose-500/25"
                >
                  Keluar
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {authLoading || (user && profileLoading) ? (
          <div className="grid min-h-[70vh] place-items-center text-slate-300">
            <div className="space-y-2 text-center">
              <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-cyan-400 border-t-transparent" />
              <p className="text-sm font-semibold">Memverifikasi sesi Enterprise Admin…</p>
            </div>
          </div>
        ) : isRecoveryMode ? (
          <div className="mx-auto mt-12 w-full max-w-md px-4">
            <form onSubmit={handleUpdateRecovery} className="glass space-y-3 rounded-2xl p-6 text-xs">
              <h2 className="text-base font-bold text-white">Buat Kata Sandi Admin Baru</h2>
              <div className="relative">
                <input
                  type={showPw ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Kata sandi baru (min. 8 karakter)"
                  className="w-full rounded-lg border border-slate-600 bg-slate-900/70 py-2.5 pl-3 pr-16 text-white"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded bg-white/10 px-2 py-0.5 text-[10px] text-slate-200"
                >
                  {showPw ? '🙈 Tutup' : '👁️ Lihat'}
                </button>
              </div>
              <div className="relative">
                <input
                  type={showConfirmPw ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={confirmPw}
                  onChange={(e) => setConfirmPw(e.target.value)}
                  placeholder="Konfirmasi kata sandi baru"
                  className="w-full rounded-lg border border-slate-600 bg-slate-900/70 py-2.5 pl-3 pr-16 text-white"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPw((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded bg-white/10 px-2 py-0.5 text-[10px] text-slate-200"
                >
                  {showConfirmPw ? '🙈 Tutup' : '👁️ Lihat'}
                </button>
              </div>
              {err && <p className="text-rose-300">⚠️ {err}</p>}
              {msg && <p className="text-emerald-300">✅ {msg}</p>}
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-cyan-500 py-2.5 font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
              >
                {submitting ? 'Menyimpan…' : 'Simpan Kata Sandi Baru'}
              </button>
            </form>
          </div>
        ) : !user ? (
          <div className="mx-auto mt-14 w-full max-w-md px-4">
            <div className="glass rounded-3xl border border-cyan-400/25 p-7 shadow-soft">
              <div className="mb-5 text-center">
                <span className="inline-block rounded-full bg-cyan-500/20 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-cyan-200">
                  🔐 Akses Privat Pengembang
                </span>
                <h1 className="mt-3 text-2xl font-extrabold text-white">
                  Portal Enterprise Admin
                </h1>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  Khusus pengembang &amp; pemilik Jarimatika 3D untuk mengelola CMS Website, analitik
                  pengguna, billing, lisensi, dan ERP.
                </p>
              </div>

              <form onSubmit={handleAdminSignIn} className="space-y-3.5 text-xs">
                <div>
                  <label className="mb-1 block text-slate-300">Email Enterprise Admin</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@jarimatika3d.id"
                    className="w-full rounded-xl border border-slate-600 bg-slate-900/70 px-3.5 py-2.5 text-sm text-white outline-none focus:border-cyan-400"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-300">Kata Sandi</label>
                  <div className="relative">
                    <input
                      type={showPw ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-xl border border-slate-600 bg-slate-900/70 py-2.5 pl-3.5 pr-16 text-sm text-white outline-none focus:border-cyan-400"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPw((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded bg-white/10 px-2 py-0.5 text-[10px] text-slate-200"
                    >
                      {showPw ? '🙈 Tutup' : '👁️ Lihat'}
                    </button>
                  </div>
                </div>

                {err && (
                  <p className="rounded-xl border border-rose-500/35 bg-rose-500/15 px-3 py-2 text-rose-200">
                    ⚠️ {err}
                  </p>
                )}
                {msg && (
                  <p className="rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-3 py-2 text-emerald-200">
                    ✅ {msg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-cyan-500 py-3 text-sm font-extrabold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-60"
                >
                  {submitting ? 'Memverifikasi…' : 'Masuk Enterprise Command Center →'}
                </button>

                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={handleReset}
                    className="text-amber-300 hover:underline"
                  >
                    Lupa kata sandi admin?
                  </button>
                  <a href={publicWebsiteUrl} className="text-slate-400 hover:text-white">
                    Bukan admin? Ke Website →
                  </a>
                </div>
              </form>
            </div>
          </div>
        ) : !isAuthorizedAdmin ? (
          <div className="mx-auto mt-14 w-full max-w-lg px-4">
            <div className="glass rounded-3xl border border-rose-500/35 p-8 text-center">
              <div className="text-4xl">⛔</div>
              <h1 className="mt-3 text-2xl font-extrabold text-white">
                403 · Akses Enterprise Ditolak
              </h1>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                Akun <b>{user.email}</b> terdaftar dengan peran{' '}
                <code className="rounded bg-white/10 px-1.5 py-0.5 text-cyan-200">
                  {profile?.role || 'umum'}
                </code>
                . Portal Enterprise hanya dapat dibuka oleh akun berstatus{' '}
                <b>Enterprise Admin / Pengembang</b>.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3 text-xs">
                <a
                  href={publicWebsiteUrl}
                  className="rounded-xl bg-cyan-500 px-4 py-2.5 font-bold text-slate-950 hover:bg-cyan-400"
                >
                  ← Kembali ke Website &amp; Aplikasi
                </a>
                <button
                  type="button"
                  onClick={() => void supabase.auth.signOut()}
                  className="rounded-xl border border-rose-400/40 bg-rose-500/15 px-4 py-2.5 font-bold text-rose-200 hover:bg-rose-500/25"
                >
                  Keluar &amp; Ganti Akun Admin
                </button>
              </div>
            </div>
          </div>
        ) : (
          <AdminDashboard />
        )}
      </main>
    </div>
  );
}
