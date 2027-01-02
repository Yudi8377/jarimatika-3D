import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchProfile, useSession, verifySchoolLicense, updateProfileSettings, type Profile } from '../lib/auth';
import {
  createSchoolClassroom,
  fetchSchoolPanelOverview,
  releaseSchoolMember,
  type SchoolPanelOverview,
} from '../lib/schoolPanel';

export function SchoolPanel() {
  const { user, loading: authLoading } = useSession();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [overview, setOverview] = useState<SchoolPanelOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'teacher' | 'operator'>('teacher');

  // Link license shortcut if missing
  const [licenseInput, setLicenseInput] = useState('');
  const [linking, setLinking] = useState(false);

  // Create classroom form
  const [className, setClassName] = useState('');
  const [classLevel, setClassLevel] = useState('sd');
  const [creatingClass, setCreatingClass] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setErr(null);
    try {
      const p = await fetchProfile(user.id);
      setProfile(p);
      if (p?.role === 'school_admin' || p?.role === 'enterprise_admin') setActiveTab('operator');
      if (p?.role === 'teacher' || p?.role === 'school_admin' || p?.role === 'enterprise_admin') {
        const ov = await fetchSchoolPanelOverview();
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

  const members = overview?.members ?? [];
  const classrooms = overview?.classrooms ?? [];
  const opStats = overview?.operation_stats ?? [];
  const license = overview?.license;

  const summary = useMemo(() => {
    const students = members.filter((m) => m.role === 'student');
    const teachers = members.filter((m) => m.role === 'teacher' || m.role === 'school_admin');
    const totalAttempts = students.reduce((s, m) => s + (m.total_attempts || 0), 0);
    const totalCorrect = students.reduce((s, m) => s + (m.correct_attempts || 0), 0);
    const avgAccuracy = totalAttempts ? Math.round((totalCorrect / totalAttempts) * 100) : 0;
    return {
      studentCount: students.length,
      teacherCount: teachers.length,
      totalAttempts,
      avgAccuracy,
    };
  }, [members]);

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

  async function handleCreateClass(e: React.FormEvent) {
    e.preventDefault();
    if (!className.trim()) return;
    setCreatingClass(true);
    setErr(null);
    setMsg(null);
    try {
      const created = await createSchoolClassroom(className, classLevel);
      setClassName('');
      setMsg(`Kelas "${created.class_name}" dibuat! Bagikan kode ${created.class_code} ke siswa.`);
      await loadAll();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Gagal membuat kelas baru.');
    } finally {
      setCreatingClass(false);
    }
  }

  async function handleReleaseSeat(memberId: string, name: string) {
    setErr(null);
    setMsg(null);
    try {
      await releaseSchoolMember(memberId);
      setMsg(`Kursi untuk "${name}" telah dilepas kembali ke kuota sekolah.`);
      await loadAll();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Gagal melepas kursi anggota.');
    }
  }

  function exportStudentsCSV() {
    if (!members.length || typeof document === 'undefined') return;
    const rows = members.map((m) => ({
      nama: m.display_name,
      peran: m.role,
      jenjang: m.education_level,
      kode_kelas: m.classroom_code || '-',
      total_latihan: m.total_attempts,
      benar: m.correct_attempts,
      akurasi_persen: m.total_attempts
        ? Math.round((m.correct_attempts / m.total_attempts) * 100)
        : 0,
      rata_kecepatan_ms: m.avg_ms,
    }));
    const headers = Object.keys(rows[0]);
    const csv = [
      headers.join(','),
      ...rows.map((r) => headers.map((h) => `"${String((r as Record<string, unknown>)[h] ?? '')}"`).join(',')),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rekap-kelas-${license?.license_key || 'sekolah'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (authLoading || loading) {
    return (
      <div className="grid min-h-[60vh] place-items-center text-sm text-slate-300">
        Memuat Panel Guru &amp; Operator Sekolah…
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
            halaman Profil.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              to="/profile"
              className="rounded-xl bg-brand-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-400"
            >
              Atur Peran di Profil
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

  const isSchoolAdmin =
    profile.role === 'school_admin' || profile.role === 'enterprise_admin';
  const seatPct = license?.max_seats
    ? Math.min(100, Math.round((license.used_seats / license.max_seats) * 100))
    : 0;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      {/* Header */}
      <div className="glass flex flex-wrap items-center justify-between gap-4 rounded-3xl p-6">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500/20 px-3 py-1 text-xs font-bold text-cyan-200">
            🏫 {isSchoolAdmin ? 'Panel Operator Sekolah & Guru' : 'Panel Kelas Guru / Tutor'}
          </span>
          <h1 className="mt-2 text-2xl font-extrabold text-white">
            {license?.holder_name || profile.organization || 'Dasbor Sekolah Jarimatika 3D'}
          </h1>
          <p className="mt-1 text-xs text-slate-300">
            Pantau perkembangan berhitung siswa per kelas, buat kode kelas, dan kelola kuota kursi
            lisensi sekolah Anda.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('teacher')}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              activeTab === 'teacher'
                ? 'bg-emerald-500 text-slate-950'
                : 'border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
            }`}
          >
            👩‍🏫 Panel Kelas Guru ({classrooms.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('operator')}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              activeTab === 'operator'
                ? 'bg-cyan-500 text-slate-950'
                : 'border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
            }`}
          >
            🔑 Panel Kuota Lisensi Sekolah
          </button>
        </div>
      </div>

      {err && (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-xs font-semibold text-rose-200">
          ⚠️ {err}
        </div>
      )}
      {msg && (
        <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-xs font-semibold text-emerald-200">
          ✅ {msg}
        </div>
      )}

      {/* Missing School License Gate */}
      {!overview?.has_license && (
        <form onSubmit={handleLinkLicense} className="glass space-y-3 rounded-2xl p-6">
          <h2 className="text-base font-bold text-white">Hubungkan Kode Lisensi Sekolah</h2>
          <p className="text-xs text-slate-300">
            {overview?.reason ||
              'Masukkan Kode Lisensi Sekolah (contoh: JRM-SCH-2026-SMAN5B atau JRM-ENT-2026-SDN01M) untuk mengaktifkan ruang kelas dan memantau siswa.'}
          </p>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              required
              value={licenseInput}
              onChange={(e) => setLicenseInput(e.target.value.toUpperCase())}
              placeholder="Masukkan Kode Lisensi Sekolah…"
              className="min-w-[240px] flex-1 rounded-xl border border-slate-600 bg-slate-900/70 px-3.5 py-2.5 font-mono text-sm text-white"
            />
            <button
              type="submit"
              disabled={linking}
              className="rounded-xl bg-cyan-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
            >
              {linking ? 'Memverifikasi…' : 'Aktifkan Panel Sekolah'}
            </button>
          </div>
        </form>
      )}

      {/* Active Overview */}
      {overview?.has_license && (
        <>
          {/* KPI Summary */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="glass rounded-2xl p-4">
              <p className="text-xs text-slate-400">Kursi Lisensi Terpakai</p>
              <p className="mt-1 text-2xl font-black text-cyan-300">
                {license?.used_seats ?? 0} / {license?.max_seats ?? 0}
              </p>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-cyan-400" style={{ width: `${seatPct}%` }} />
              </div>
            </div>
            <div className="glass rounded-2xl p-4">
              <p className="text-xs text-slate-400">Siswa &amp; Pengajar Terhubung</p>
              <p className="mt-1 text-2xl font-black text-white">
                {summary.studentCount} Siswa · {summary.teacherCount} Guru
              </p>
              <p className="mt-1 text-[11px] text-slate-400">Kode: {license?.license_key}</p>
            </div>
            <div className="glass rounded-2xl p-4">
              <p className="text-xs text-slate-400">Total Latihan Kelas</p>
              <p className="mt-1 text-2xl font-black text-emerald-300">{summary.totalAttempts}</p>
              <p className="mt-1 text-[11px] text-slate-400">Tersinkronisasi otomatis dari HP siswa</p>
            </div>
            <div className="glass rounded-2xl p-4">
              <p className="text-xs text-slate-400">Rata-Rata Ketepatan Kelas</p>
              <p className="mt-1 text-2xl font-black text-amber-300">{summary.avgAccuracy}%</p>
              <p className="mt-1 text-[11px] text-slate-400">Berlaku s.d. {license?.expires_at}</p>
            </div>
          </div>

          {activeTab === 'teacher' && (
            <div className="space-y-6">
              {/* Create Classroom & Class Codes */}
              <div className="grid gap-5 lg:grid-cols-[1fr_1.4fr]">
                <form onSubmit={handleCreateClass} className="glass space-y-3 rounded-2xl p-5">
                  <h2 className="text-base font-bold text-white">Buat Ruang Kelas Baru</h2>
                  <p className="text-xs text-slate-400">
                    Bagikan kode kelas ke siswa agar progres mereka otomatis tercatat di kelas Anda.
                  </p>
                  <input
                    required
                    value={className}
                    onChange={(e) => setClassName(e.target.value)}
                    placeholder="Contoh: Kelas 4B · Matematika Pagi"
                    className="w-full rounded-xl border border-slate-600 bg-slate-900/70 px-3.5 py-2 text-sm text-white"
                  />
                  <select
                    value={classLevel}
                    onChange={(e) => setClassLevel(e.target.value)}
                    className="w-full rounded-xl border border-slate-600 bg-slate-900/80 px-3.5 py-2 text-sm text-white"
                  >
                    <option value="paud">🧸 PAUD / TK</option>
                    <option value="sd">🎒 SD (Fase A–C)</option>
                    <option value="smp">📘 SMP (Fase D)</option>
                    <option value="sma">🎓 SMA (Fase E–F)</option>
                    <option value="umum">🌟 Umum</option>
                  </select>
                  <button
                    type="submit"
                    disabled={creatingClass}
                    className="w-full rounded-xl bg-emerald-500 py-2.5 text-sm font-black text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                  >
                    {creatingClass ? 'Membuat Kode Kelas…' : '+ Buat Kelas & Kode Gabung'}
                  </button>
                </form>

                <div className="glass rounded-2xl p-5">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="text-base font-bold text-white">Daftar Kelas Aktif</h2>
                    <Link
                      to="/learn"
                      className="rounded-lg bg-brand-500/20 px-3 py-1 text-xs font-bold text-brand-200 hover:bg-brand-500/30"
                    >
                      🖐️ Mode Presentasi 3D →
                    </Link>
                  </div>
                  {classrooms.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      Belum ada kelas dibuat. Buat kelas pertama di sebelah kiri.
                    </p>
                  ) : (
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {classrooms.map((c) => (
                        <div
                          key={c.id}
                          className="rounded-xl border border-white/10 bg-slate-900/60 p-3.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-white">{c.class_name}</span>
                            <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] uppercase text-cyan-200">
                              {c.education_level}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] text-slate-400">Pengajar: {c.teacher_name}</p>
                          <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-slate-950/80 px-2.5 py-1.5">
                            <span className="font-mono font-bold text-emerald-300">
                              {c.class_code}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                void navigator.clipboard?.writeText(c.class_code);
                                setCopiedCode(c.class_code);
                                setTimeout(() => setCopiedCode(null), 1500);
                              }}
                              className="text-[11px] font-semibold text-cyan-300 hover:text-cyan-200"
                            >
                              {copiedCode === c.class_code ? '✓ Disalin' : '📋 Salin'}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Student Accuracy & Topic Difficulty */}
              <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
                <div className="glass overflow-x-auto rounded-2xl p-5">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-bold text-white">Rekap Nilai &amp; Kecepatan Siswa</h2>
                    <button
                      type="button"
                      onClick={exportStudentsCSV}
                      className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10"
                    >
                      📥 Ekspor Rekap CSV
                    </button>
                  </div>
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-white/10 text-slate-400">
                      <tr>
                        <th className="px-3 py-2">Nama</th>
                        <th className="px-3 py-2">Kelas</th>
                        <th className="px-3 py-2">Latihan</th>
                        <th className="px-3 py-2">Akurasi</th>
                        <th className="px-3 py-2">Kecepatan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {members.filter((m) => m.role === 'student').length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-3 py-6 text-center text-slate-400">
                            Belum ada siswa bergabung. Minta siswa memasukkan kode kelas di Profil.
                          </td>
                        </tr>
                      ) : (
                        members
                          .filter((m) => m.role === 'student')
                          .map((m) => {
                            const acc = m.total_attempts
                              ? Math.round((m.correct_attempts / m.total_attempts) * 100)
                              : 0;
                            return (
                              <tr key={m.id} className="hover:bg-white/5">
                                <td className="px-3 py-2.5 font-semibold text-white">
                                  {m.display_name}
                                </td>
                                <td className="px-3 py-2.5 font-mono text-[11px] text-cyan-300">
                                  {m.classroom_code || 'Umum Sekolah'}
                                </td>
                                <td className="px-3 py-2.5">
                                  {m.correct_attempts}/{m.total_attempts}
                                </td>
                                <td className="px-3 py-2.5 font-bold text-emerald-300">{acc}%</td>
                                <td className="px-3 py-2.5 text-slate-300">
                                  {m.avg_ms ? `${(m.avg_ms / 1000).toFixed(1)} dtk` : '—'}
                                </td>
                              </tr>
                            );
                          })
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="glass rounded-2xl p-5">
                  <h2 className="mb-3 text-base font-bold text-white">Analitik Materi Tersulit</h2>
                  {opStats.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      Statistik per operasi akan tampil setelah siswa menyelesaikan soal latihan.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {opStats.map((st) => {
                        const pct = st.total ? Math.round((st.correct / st.total) * 100) : 0;
                        return (
                          <div key={st.operation} className="text-xs">
                            <div className="mb-1 flex justify-between text-slate-200">
                              <span className="font-semibold">{st.operation}</span>
                              <span>
                                {st.correct}/{st.total} ({pct}%)
                              </span>
                            </div>
                            <div className="h-2 overflow-hidden rounded-full bg-white/10">
                              <div
                                className={`h-full rounded-full ${
                                  pct >= 75 ? 'bg-emerald-400' : pct >= 50 ? 'bg-amber-400' : 'bg-rose-400'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'operator' && (
            <div className="glass overflow-x-auto rounded-2xl p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-white">
                    Manajemen Kuota Kursi &amp; Anggota Sekolah ({license?.license_key})
                  </h2>
                  <p className="text-xs text-slate-400">
                    Paket <b>{license?.plan}</b> · Jenjang aktif:{' '}
                    {license?.education_levels?.join(', ').toUpperCase()} · Status:{' '}
                    <b className="text-emerald-300">{license?.status}</b>
                  </p>
                </div>
                {!isSchoolAdmin && (
                  <span className="rounded-lg bg-amber-500/15 px-3 py-1.5 text-[11px] font-semibold text-amber-200">
                    Mode Baca Guru (Hanya Operator Sekolah yang dapat melepas kursi)
                  </span>
                )}
              </div>

              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-slate-400">
                  <tr>
                    <th className="px-3 py-2.5">Nama Anggota</th>
                    <th className="px-3 py-2.5">Peran</th>
                    <th className="px-3 py-2.5">Jenjang</th>
                    <th className="px-3 py-2.5">Kode Kelas</th>
                    <th className="px-3 py-2.5">Aktivitas</th>
                    <th className="px-3 py-2.5 text-right">Kelola Kursi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {members.map((m) => (
                    <tr key={m.id} className="hover:bg-white/5">
                      <td className="px-3 py-2.5 font-bold text-white">{m.display_name}</td>
                      <td className="px-3 py-2.5">
                        <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-bold uppercase text-cyan-200">
                          {m.role}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 uppercase text-slate-300">{m.education_level}</td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-slate-300">
                        {m.classroom_code || '—'}
                      </td>
                      <td className="px-3 py-2.5 text-slate-300">{m.total_attempts} soal</td>
                      <td className="px-3 py-2.5 text-right">
                        {isSchoolAdmin && m.id !== user?.id ? (
                          <button
                            type="button"
                            onClick={() => handleReleaseSeat(m.id, m.display_name)}
                            className="rounded-lg border border-rose-500/40 px-2.5 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/15"
                          >
                            Lepas Kursi
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-500">
                            {m.id === user?.id ? 'Akun Anda' : 'Terlindungi'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
