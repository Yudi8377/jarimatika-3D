import { Suspense, lazy, useState } from 'react';
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';
import { NavBar } from './components/NavBar';
import { LandingAuth } from './pages/LandingAuth';
import { PublicWebsite } from './pages/PublicWebsite';
import { useSession } from './lib/auth';
import { useAppStore } from './store/useAppStore';

const Home = lazy(() => import('./pages/Home').then((m) => ({ default: m.Home })));
const Learn = lazy(() => import('./pages/Learn').then((m) => ({ default: m.Learn })));
const Practice = lazy(() => import('./pages/Practice').then((m) => ({ default: m.Practice })));
const Profile = lazy(() => import('./pages/Profile').then((m) => ({ default: m.Profile })));
const SchoolApp = lazy(() => import('./SchoolApp'));

function isStandaloneSchoolPath(): boolean {
  if (typeof window === 'undefined') return false;
  const p = window.location.pathname.replace(/\/+$/, '');
  return (
    p.endsWith('/school') ||
    p.includes('/school/') ||
    p.endsWith('/school-portal') ||
    p.includes('/school-portal/')
  );
}

export default function App() {
  const { user, loading, isRecoveryMode, clearRecoveryMode } = useSession();
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | 'license' | null>(null);
  const releases = useAppStore((s) => s.releases);
  const latest = releases.find((r) => r.status === 'Published') ?? releases[0];

  const isAuthenticated = Boolean(user && !isRecoveryMode);

  const routerBase =
    import.meta.env.BASE_URL && import.meta.env.BASE_URL !== '/'
      ? import.meta.env.BASE_URL.replace(/\/$/, '')
      : undefined;

  if (isStandaloneSchoolPath()) {
    return (
      <Suspense
        fallback={
          <div className="grid min-h-screen place-items-center bg-slate-950 text-sm text-slate-300">
            Memuat SIM Pembelajaran Sekolah Jarimatika 3D…
          </div>
        }
      >
        <SchoolApp />
      </Suspense>
    );
  }

  return (
    <BrowserRouter basename={routerBase}>
      <div className="flex min-h-screen flex-col">
        {isAuthenticated && <NavBar />}

        <main className="flex-1">
          {loading ? (
            <div className="grid min-h-[75vh] place-items-center">
              <div className="text-center">
                <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand-500 text-3xl shadow-soft">
                  ✋
                </div>
                <p className="mt-3 text-sm font-medium text-slate-300">
                  Menyiapkan Jarimatika 3D…
                </p>
              </div>
            </div>
          ) : isRecoveryMode ? (
            <LandingAuth
              isRecoveryMode={isRecoveryMode}
              onRecoveryDone={clearRecoveryMode}
              onOpenLegalModal={setLegalModal}
            />
          ) : !isAuthenticated ? (
            <Suspense
              fallback={
                <div className="mx-auto max-w-6xl px-4 py-16 text-center text-sm text-slate-400">
                  Memuat halaman…
                </div>
              }
            >
              <Routes>
                <Route path="/" element={<PublicWebsite onOpenLegalModal={setLegalModal} />} />
                <Route
                  path="/auth"
                  element={
                    <LandingAuth
                      isRecoveryMode={false}
                      onRecoveryDone={clearRecoveryMode}
                      onOpenLegalModal={setLegalModal}
                    />
                  }
                />
                <Route
                  path="/login"
                  element={
                    <LandingAuth
                      isRecoveryMode={false}
                      onRecoveryDone={clearRecoveryMode}
                      onOpenLegalModal={setLegalModal}
                    />
                  }
                />
                <Route path="/school/*" element={<SchoolApp />} />
                <Route path="/school-portal/*" element={<SchoolApp />} />
                <Route path="*" element={<PublicWebsite onOpenLegalModal={setLegalModal} />} />
              </Routes>
            </Suspense>
          ) : (
            <Suspense
              fallback={
                <div className="mx-auto max-w-6xl px-4 py-16 text-center text-sm text-slate-400">
                  Memuat halaman…
                </div>
              }
            >
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/learn" element={<Learn />} />
                <Route path="/practice" element={<Practice />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/school/*" element={<SchoolApp />} />
                <Route path="/school-portal/*" element={<SchoolApp />} />
                <Route path="*" element={<Home />} />
              </Routes>
            </Suspense>
          )}
        </main>

        <footer className="no-print border-t border-white/10 py-6 text-center text-xs text-slate-400">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4">
            <p>
              Jarimatika 3D {latest?.version ?? 'v2.4.0'} · Website Produk &amp; Aplikasi Belajar Kurikulum Merdeka
            </p>
            <div className="flex flex-wrap items-center gap-4">
              {isAuthenticated ? (
                <Link to="/learn" className="text-brand-300 hover:underline">
                  Belajar 3D
                </Link>
              ) : (
                <Link to="/auth" className="text-brand-300 hover:underline">
                  Masuk / Daftar
                </Link>
              )}
              <a href={`${import.meta.env.BASE_URL || '/'}school/`} className="text-cyan-300 hover:underline">
                Portal SIM Sekolah
              </a>
              <button
                type="button"
                onClick={() => setLegalModal('privacy')}
                className="hover:text-white"
              >
                Kebijakan Privasi
              </button>
              <button
                type="button"
                onClick={() => setLegalModal('terms')}
                className="hover:text-white"
              >
                Syarat &amp; Ketentuan
              </button>
              <button
                type="button"
                onClick={() => setLegalModal('license')}
                className="hover:text-white"
              >
                Atribusi Lisensi
              </button>
            </div>
          </div>
        </footer>

        {legalModal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
            onClick={() => setLegalModal(null)}
          >
            <div
              className="glass w-full max-w-lg rounded-2xl p-6 text-sm text-slate-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-white">
                  {legalModal === 'privacy'
                    ? 'Kebijakan Privasi & Perlindungan Anak'
                    : legalModal === 'terms'
                      ? 'Syarat & Ketentuan Layanan'
                      : 'Atribusi Lisensi Aset & Perangkat Lunak'}
                </h3>
                <button
                  type="button"
                  onClick={() => setLegalModal(null)}
                  className="text-slate-400 hover:text-white"
                >
                  ✕
                </button>
              </div>
              <div className="mt-3 space-y-2 text-xs leading-relaxed text-slate-300">
                {legalModal === 'privacy' && (
                  <>
                    <p>
                      Jarimatika 3D menyimpan data akun (Gmail/Sekolah), jenjang pendidikan, dan
                      riwayat latihan secara terisolasi per pengguna menggunakan Row Level Security
                      (RLS) pada PostgreSQL Supabase.
                    </p>
                    <p>
                      Untuk siswa usia PAUD/TK dan SD, pendaftaran dan penggunaan fitur daring
                      dilakukan dengan pengetahuan dan pendampingan orang tua, wali, atau guru
                      sesuai prinsip pelindungan data pribadi anak.
                    </p>
                  </>
                )}
                {legalModal === 'terms' && (
                  <>
                    <p>
                      Akses akun terbagi atas Akun Sekolah (terhubung dengan instansi/kode lisensi
                      sekolah) dan User Personal (siswa mandiri atau orang tua/wali).
                    </p>
                    <p>
                      Seluruh konten perhitungan Jarimatika disediakan sebagai alat bantu edukasi
                      interaktif Kurikulum Merdeka.
                    </p>
                  </>
                )}
                {legalModal === 'license' && (
                  <>
                    <p>
                      Model Tangan 3D Skeletal (<code>hand-left.glb</code>,{' '}
                      <code>hand-right.glb</code>): berasal dari{' '}
                      <code>@webxr-input-profiles/assets</code> (profiles/generic-hand) di bawah{' '}
                      <b>W3C Software and Document License</b>.
                    </p>
                    <p>
                      Dibangun dengan React, Three.js, React Three Fiber, Tailwind CSS, Zustand, dan
                      Supabase.
                    </p>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </BrowserRouter>
  );
}
