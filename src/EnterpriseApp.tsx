import { useState } from 'react';
import { AdminDashboard } from './pages/AdminDashboard';
import { supabase } from './lib/supabaseClient';
import { sendPasswordReset, updateUserPassword, useSession } from './lib/auth';

export default function EnterpriseApp() {
  const { user, isRecoveryMode, clearRecoveryMode } = useSession();
  const [loginOpen, setLoginOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function handleAdminSignIn(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      setErr(error.message);
      return;
    }
    setLoginOpen(false);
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
    try {
      await updateUserPassword(password);
      setMsg('Kata sandi Enterprise Admin diperbarui.');
      setPassword('');
      setConfirmPw('');
      setTimeout(() => clearRecoveryMode(), 1000);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Gagal memperbarui sandi.');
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

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-cyan-500/20 bg-[#0b1220]/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-cyan-500 text-lg font-black text-slate-950">
              🏢
            </span>
            <div>
              <span className="text-base font-extrabold text-white">
                Jarimatika<span className="text-cyan-300">Enterprise</span>
              </span>
              <span className="ml-2 rounded-full bg-cyan-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-cyan-200">
                Web Management Portal
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            {user ? (
              <>
                <span className="hidden text-slate-300 sm:inline">👤 {user.email}</span>
                <button
                  type="button"
                  onClick={() => supabase.auth.signOut()}
                  className="rounded-lg border border-slate-600 px-3 py-1.5 font-semibold text-slate-200 hover:bg-white/5"
                >
                  Keluar Admin
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setLoginOpen((v) => !v)}
                className="rounded-lg bg-cyan-500 px-3.5 py-1.5 font-bold text-slate-950 hover:bg-cyan-400"
              >
                🔐 Masuk Enterprise Admin
              </button>
            )}
          </div>
        </div>
      </header>

      {isRecoveryMode && (
        <div className="mx-auto mt-4 w-full max-w-md px-4">
          <form onSubmit={handleUpdateRecovery} className="glass space-y-3 rounded-2xl p-5 text-xs">
            <h2 className="text-sm font-bold text-white">Buat Kata Sandi Admin Baru</h2>
            <div className="relative">
              <input
                type={showPw ? 'text' : 'password'}
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Kata sandi baru (min. 8 karakter)"
                className="w-full rounded-lg border border-slate-600 bg-slate-900/70 py-2 pl-3 pr-16 text-white"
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
                className="w-full rounded-lg border border-slate-600 bg-slate-900/70 py-2 pl-3 pr-16 text-white"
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
              className="w-full rounded-lg bg-cyan-500 py-2 font-bold text-slate-950 hover:bg-cyan-400"
            >
              Simpan Kata Sandi Baru
            </button>
          </form>
        </div>
      )}

      {loginOpen && !user && !isRecoveryMode && (
        <div className="mx-auto mt-4 w-full max-w-md px-4">
          <form onSubmit={handleAdminSignIn} className="glass space-y-3 rounded-2xl p-5 text-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white">Login Administrator Web</h2>
              <button
                type="button"
                onClick={() => setLoginOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                ✕
              </button>
            </div>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email Enterprise Admin"
              className="w-full rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-white"
            />
            <div className="relative">
              <input
                type={showPw ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Kata sandi"
                className="w-full rounded-lg border border-slate-600 bg-slate-900/70 py-2 pl-3 pr-16 text-white"
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded bg-white/10 px-2 py-0.5 text-[10px] text-slate-200"
              >
                {showPw ? '🙈 Tutup' : '👁️ Lihat'}
              </button>
            </div>
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={handleReset}
                className="text-amber-300 hover:underline"
              >
                Lupa password?
              </button>
              <button
                type="submit"
                className="rounded-lg bg-cyan-500 px-4 py-1.5 font-bold text-slate-950 hover:bg-cyan-400"
              >
                Masuk
              </button>
            </div>
            {err && <p className="text-rose-300">⚠️ {err}</p>}
            {msg && <p className="text-emerald-300">✅ {msg}</p>}
          </form>
        </div>
      )}

      <main className="flex-1">
        <AdminDashboard />
      </main>
    </div>
  );
}
