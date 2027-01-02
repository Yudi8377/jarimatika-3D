import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabaseClient';
import type { AdminUserAccount, LicenseRecord } from '../../lib/enterpriseStore';
import type {
  SchoolClassroom,
  SchoolMemberProgress,
  SchoolOperationStat,
} from '../../lib/schoolPanel';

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
    school_license_code: 'JRM-SCH-2026-SMAN5B',
    teacher_name: 'Ibu Nadia Kusuma, S.Pd',
    class_name: 'Kelas 11 IPA · Trigonometri & Kalkulus',
    class_code: 'KLS-SMAN5-11A',
    education_level: 'sma',
    is_active: true,
    created_at: '2026-12-12T09:30:00Z',
  },
  {
    id: 'cls-preview-2',
    school_license_code: 'JRM-ENT-2026-ALZHR9',
    teacher_name: 'Ustadz Arif Rahman, S.Pd',
    class_name: 'Kelas 4A · Perkalian Jarimatika 6–10',
    class_code: 'KLS-ALZHR-4A',
    education_level: 'sd',
    is_active: true,
    created_at: '2026-12-14T08:15:00Z',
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

const PREVIEW_OP_STATS: Record<string, SchoolOperationStat[]> = {
  'JRM-SCH-2026-SMAN5B': [
    { operation: 'trig_finger', total: 48, correct: 42, avg_ms: 4100 },
    { operation: 'calculus_derivative', total: 35, correct: 28, avg_ms: 5400 },
    { operation: 'mixed_expression', total: 29, correct: 21, avg_ms: 6200 },
    { operation: 'binary_finger', total: 18, correct: 16, avg_ms: 3900 },
  ],
  'JRM-ENT-2026-ALZHR9': [
    { operation: 'multiplication', total: 96, correct: 84, avg_ms: 3400 },
    { operation: 'addition', total: 80, correct: 75, avg_ms: 2500 },
    { operation: 'subtraction', total: 64, correct: 55, avg_ms: 2900 },
    { operation: 'division', total: 42, correct: 31, avg_ms: 4300 },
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
  const [activeTab, setActiveTab] = useState<'teacher' | 'operator'>('teacher');
  const [liveClassrooms, setLiveClassrooms] = useState<SchoolClassroom[]>(PREVIEW_CLASSROOMS);
  const [liveMembers, setLiveMembers] = useState<SchoolMemberProgress[] | null>(null);
  const [liveOpStats, setLiveOpStats] = useState<SchoolOperationStat[] | null>(null);
  const [loadingLive, setLoadingLive] = useState(false);

  const [className, setClassName] = useState('');
  const [classLevel, setClassLevel] = useState('sd');
  const [creating, setCreating] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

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

  useEffect(() => {
    if (!activeLicense) return;
    setClassLevel(activeLicense.education_levels?.[0] ?? 'sd');

    if (!isLivePostgres) {
      setLiveMembers(null);
      setLiveOpStats(null);
      return;
    }

    let cancelled = false;
    setLoadingLive(true);
    (async () => {
      try {
        const [{ data: clsData }, { data: profData }] = await Promise.all([
          supabase
            .from('school_classrooms')
            .select('*')
            .ilike('school_license_code', activeLicense.license_key)
            .order('created_at', { ascending: false }),
          supabase
            .from('profiles')
            .select('id, display_name, role, education_level, classroom_code, created_at')
            .ilike('school_license_code', activeLicense.license_key)
            .order('created_at', { ascending: false }),
        ]);

        if (cancelled) return;
        if (Array.isArray(clsData)) {
          setLiveClassrooms(clsData as SchoolClassroom[]);
        }

        if (Array.isArray(profData)) {
          const ids = profData.map((p) => String(p.id));
          let progRows: Array<{
            user_id: string;
            operation: string;
            correct: boolean;
            answer_ms: number | null;
          }> = [];
          if (ids.length > 0) {
            const { data: prData } = await supabase
              .from('progress')
              .select('user_id, operation, correct, answer_ms')
              .in('user_id', ids)
              .limit(1000);
            if (Array.isArray(prData)) {
              progRows = prData as typeof progRows;
            }
          }

          if (cancelled) return;
          const mappedMembers: SchoolMemberProgress[] = profData.map((p) => {
            const mine = progRows.filter((r) => r.user_id === p.id);
            const corr = mine.filter((r) => r.correct).length;
            const msList = mine.map((r) => r.answer_ms).filter((v): v is number => typeof v === 'number');
            return {
              id: String(p.id),
              display_name: String(p.display_name || 'Anggota Sekolah'),
              role: String(p.role || 'student'),
              education_level: String(p.education_level || 'sd'),
              classroom_code: p.classroom_code ? String(p.classroom_code) : null,
              created_at: String(p.created_at || new Date().toISOString()),
              total_attempts: mine.length,
              correct_attempts: corr,
              avg_ms: msList.length
                ? Math.round(msList.reduce((a, b) => a + b, 0) / msList.length)
                : 0,
            };
          });
          setLiveMembers(mappedMembers);

          const opMap = new Map<string, { total: number; correct: number; msSum: number; msCount: number }>();
          for (const r of progRows) {
            const cur = opMap.get(r.operation) ?? { total: 0, correct: 0, msSum: 0, msCount: 0 };
            cur.total += 1;
            if (r.correct) cur.correct += 1;
            if (typeof r.answer_ms === 'number') {
              cur.msSum += r.answer_ms;
              cur.msCount += 1;
            }
            opMap.set(r.operation, cur);
          }
          setLiveOpStats(
            Array.from(opMap.entries()).map(([operation, v]) => ({
              operation,
              total: v.total,
              correct: v.correct,
              avg_ms: v.msCount ? Math.round(v.msSum / v.msCount) : 0,
            })),
          );
        }
      } finally {
        if (!cancelled) setLoadingLive(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeLicense, isLivePostgres]);

  const classrooms = useMemo(() => {
    if (!activeLicense) return [];
    return liveClassrooms.filter(
      (c) => c.school_license_code.toUpperCase() === activeLicense.license_key.toUpperCase(),
    );
  }, [liveClassrooms, activeLicense]);

  const members: SchoolMemberProgress[] = useMemo(() => {
    if (liveMembers !== null) return liveMembers;
    if (!activeLicense) return [];
    const matching = users.filter(
      (u) => u.school_license_code.toUpperCase() === activeLicense.license_key.toUpperCase(),
    );
    const defaultClassCode = classrooms[0]?.class_code ?? null;
    return matching.map((u, idx) => ({
      id: u.id,
      display_name: u.display_name,
      role: u.role,
      education_level: u.education_level,
      classroom_code: u.role === 'student' ? defaultClassCode : null,
      created_at: u.created_at,
      total_attempts: u.role === 'student' ? 42 + idx * 9 : 0,
      correct_attempts: u.role === 'student' ? 36 + idx * 7 : 0,
      avg_ms: u.role === 'student' ? 3800 : 0,
    }));
  }, [liveMembers, activeLicense, users, classrooms]);

  const opStats: SchoolOperationStat[] = useMemo(() => {
    if (liveOpStats !== null) return liveOpStats;
    if (!activeLicense) return [];
    return (
      PREVIEW_OP_STATS[activeLicense.license_key.toUpperCase()] ?? [
        { operation: 'multiplication', total: 24, correct: 20, avg_ms: 3600 },
        { operation: 'addition', total: 18, correct: 17, avg_ms: 2400 },
      ]
    );
  }, [liveOpStats, activeLicense]);

  const summary = useMemo(() => {
    const students = members.filter((m) => m.role === 'student');
    const teachers = members.filter((m) => m.role === 'teacher' || m.role === 'school_admin');
    const totalAttempts = students.reduce((s, m) => s + m.total_attempts, 0);
    const totalCorrect = students.reduce((s, m) => s + m.correct_attempts, 0);
    const avgAccuracy = totalAttempts ? Math.round((totalCorrect / totalAttempts) * 100) : 0;
    return {
      studentCount: students.length,
      teacherCount: teachers.length,
      totalAttempts,
      avgAccuracy,
    };
  }, [members]);

  async function handleCreateClassroom(e: React.FormEvent) {
    e.preventDefault();
    if (!activeLicense || !className.trim()) return;
    setCreating(true);
    setErr(null);
    setMsg(null);
    try {
      const codePrefix = activeLicense.license_key.replace(/[^A-Za-z0-9]/g, '').slice(0, 5);
      const randomSuffix = Math.random().toString(36).substring(2, 6).toUpperCase();
      const generatedCode = `KLS-${codePrefix}-${randomSuffix}`;
      let created: SchoolClassroom = {
        id: `cls-${Date.now()}`,
        school_license_code: activeLicense.license_key,
        teacher_name: 'Admin / Guru Sekolah',
        class_name: className.trim(),
        class_code: generatedCode,
        education_level: classLevel,
        is_active: true,
        created_at: new Date().toISOString(),
      };

      if (isLivePostgres) {
        const { data, error } = await supabase
          .from('school_classrooms')
          .insert({
            school_license_code: activeLicense.license_key,
            teacher_name: 'Enterprise Admin / Guru',
            class_name: className.trim(),
            class_code: generatedCode,
            education_level: classLevel,
          })
          .select()
          .single();
        if (error) throw error;
        if (data) created = data as SchoolClassroom;
      }

      setLiveClassrooms((prev) => [created, ...prev]);
      setClassName('');
      setMsg(`Kelas "${created.class_name}" dibuat! Kode gabung: ${created.class_code}`);
      await onAudit?.('Panel Sekolah', 'CREATE_CLASSROOM', `${created.class_code} (${activeLicense.license_key})`);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Gagal membuat ruang kelas.');
    } finally {
      setCreating(false);
    }
  }

  async function handleReleaseSeat(memberId: string, name: string) {
    setErr(null);
    setMsg(null);
    try {
      if (isLivePostgres) {
        const { error } = await supabase
          .from('profiles')
          .update({ school_license_code: null, classroom_code: null })
          .eq('id', memberId);
        if (error) throw error;
        setLiveMembers((prev) => (prev ? prev.filter((m) => m.id !== memberId) : null));
      } else if (onUpdateUser) {
        await onUpdateUser(memberId, { school_license_code: '' });
      }
      setMsg(`Kursi untuk "${name}" dilepas kembali ke kuota ${activeLicense?.license_key}.`);
      await onAudit?.('Panel Sekolah', 'RELEASE_SEAT', `${name} (${activeLicense?.license_key})`);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Gagal melepas kursi anggota.');
    }
  }

  function exportCSV() {
    if (!members.length || typeof document === 'undefined') return;
    const rows = members.map((m) => ({
      nama: m.display_name,
      peran: m.role,
      jenjang: m.education_level,
      kode_kelas: m.classroom_code || '-',
      total_latihan: m.total_attempts,
      benar: m.correct_attempts,
      akurasi_persen: m.total_attempts ? Math.round((m.correct_attempts / m.total_attempts) * 100) : 0,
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
    a.download = `rekap-sekolah-${activeLicense?.license_key || 'jarimatika'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const appSchoolRoute = useMemo(() => {
    if (typeof window === 'undefined') return '/school';
    const base = import.meta.env.BASE_URL || '/';
    if (base.includes('/enterprise')) {
      return `${window.location.origin}${base.replace(/\/enterprise\/?$/, '/school')}`;
    }
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      return `${window.location.protocol}//${window.location.hostname}:5173/school`;
    }
    return `${window.location.origin}/school`;
  }, []);

  if (!activeLicense) {
    return (
      <div className="glass rounded-2xl p-6 text-xs text-slate-300">
        Belum ada lisensi sekolah aktif. Terbitkan lisensi di tab Manajemen Lisensi untuk melihat Panel Sekolah (`/school`).
      </div>
    );
  }

  const seatPct = activeLicense.max_seats
    ? Math.min(100, Math.round((activeLicense.used_seats / activeLicense.max_seats) * 100))
    : 0;

  return (
    <div className="space-y-5">
      {/* Top School Selector & Preview Header */}
      <div className="glass flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-cyan-400/25 p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-cyan-500/20 px-2.5 py-0.5 text-[11px] font-bold text-cyan-200">
              🏫 Pratinjau &amp; Kontrol Rute /school
            </span>
            <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
              {isLivePostgres ? '🟢 Data Live Supabase' : '🟡 Preview Data Sekolah'}
            </span>
          </div>
          <h2 className="mt-2 text-xl font-extrabold text-white">
            Panel Sekolah — {activeLicense.holder_name}
          </h2>
          <p className="mt-0.5 text-xs text-slate-300">
            Inilah tampilan lengkap halaman <code>/school</code> (Panel Kelas Guru, Kode Gabung Kelas, Rekap Nilai Siswa, &amp; Manajemen Kuota Kursi Sekolah).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activeLicense.license_key}
            onChange={(e) => setSelectedKey(e.target.value)}
            className="rounded-xl border border-slate-600 bg-slate-900/90 px-3 py-2 text-xs font-semibold text-white"
          >
            {schoolLicenses.map((lic) => (
              <option key={lic.id} value={lic.license_key}>
                {lic.holder_name} ({lic.license_key})
              </option>
            ))}
          </select>
          <a
            href={appSchoolRoute}
            target="_blank"
            rel="noreferrer"
            className="rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3 py-2 text-xs font-bold text-cyan-100 hover:bg-cyan-500/25"
          >
            🌐 Buka /school App
          </a>
        </div>
      </div>

      {/* Mode Tabs matching /school */}
      <div className="flex flex-wrap items-center justify-between gap-3">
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
            🔑 Panel Kuota Lisensi Sekolah ({members.length} anggota)
          </button>
        </div>
        {loadingLive && (
          <span className="text-xs text-cyan-300">Menyinkronkan kelas &amp; progres siswa…</span>
        )}
      </div>

      {err && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-xs font-semibold text-rose-200">
          ⚠️ {err}
        </div>
      )}
      {msg && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-semibold text-emerald-200">
          ✅ {msg}
        </div>
      )}

      {/* KPI Summary */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="glass rounded-2xl p-4">
          <p className="text-xs text-slate-400">Kursi Lisensi Terpakai</p>
          <p className="mt-1 text-2xl font-black text-cyan-300">
            {activeLicense.used_seats} / {activeLicense.max_seats}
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
          <p className="mt-1 text-[11px] text-slate-400">Kode: {activeLicense.license_key}</p>
        </div>
        <div className="glass rounded-2xl p-4">
          <p className="text-xs text-slate-400">Total Latihan Kelas</p>
          <p className="mt-1 text-2xl font-black text-emerald-300">{summary.totalAttempts}</p>
          <p className="mt-1 text-[11px] text-slate-400">Tersinkronisasi dari aplikasi siswa</p>
        </div>
        <div className="glass rounded-2xl p-4">
          <p className="text-xs text-slate-400">Rata-Rata Ketepatan Kelas</p>
          <p className="mt-1 text-2xl font-black text-amber-300">{summary.avgAccuracy}%</p>
          <p className="mt-1 text-[11px] text-slate-400">Berlaku s.d. {activeLicense.expires_at}</p>
        </div>
      </div>

      {activeTab === 'teacher' && (
        <div className="space-y-5">
          <div className="grid gap-5 lg:grid-cols-[1fr_1.4fr]">
            <form onSubmit={handleCreateClassroom} className="glass space-y-3 rounded-2xl p-5">
              <h3 className="text-sm font-bold text-white">+ Buat Ruang Kelas Baru</h3>
              <p className="text-xs text-slate-400">
                Buat kode gabung kelas untuk sekolah ini agar siswa otomatis masuk ke daftar kelas.
              </p>
              <input
                required
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                placeholder="Contoh: Kelas 4B · Matematika Pagi"
                className="w-full rounded-xl border border-slate-600 bg-slate-900/70 px-3.5 py-2 text-xs text-white"
              />
              <select
                value={classLevel}
                onChange={(e) => setClassLevel(e.target.value)}
                className="w-full rounded-xl border border-slate-600 bg-slate-900/80 px-3.5 py-2 text-xs text-white"
              >
                <option value="paud">🧸 PAUD / TK</option>
                <option value="sd">🎒 SD (Fase A–C)</option>
                <option value="smp">📘 SMP (Fase D)</option>
                <option value="sma">🎓 SMA (Fase E–F)</option>
                <option value="umum">🌟 Umum</option>
              </select>
              <button
                type="submit"
                disabled={creating}
                className="w-full rounded-xl bg-emerald-500 py-2.5 text-xs font-black text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
              >
                {creating ? 'Membuat Kode Kelas…' : '+ Buat Kelas & Kode Gabung'}
              </button>
            </form>

            <div className="glass rounded-2xl p-5">
              <h3 className="text-sm font-bold text-white">Daftar Kelas Aktif</h3>
              {classrooms.length === 0 ? (
                <p className="mt-3 text-xs text-slate-400">
                  Belum ada ruang kelas untuk lisensi {activeLicense.license_key}. Buat kelas di sebelah kiri.
                </p>
              ) : (
                <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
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
                        <span className="font-mono font-bold text-emerald-300">{c.class_code}</span>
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

          <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
            <div className="glass overflow-x-auto rounded-2xl p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-white">Rekap Nilai &amp; Kecepatan Siswa</h3>
                <button
                  type="button"
                  onClick={exportCSV}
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
                        Belum ada siswa terhubung pada lisensi ini.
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
              <h3 className="mb-3 text-sm font-bold text-white">Analitik Materi Tersulit</h3>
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
            </div>
          </div>
        </div>
      )}

      {activeTab === 'operator' && (
        <div className="glass overflow-x-auto rounded-2xl p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-white">
                Manajemen Kuota Kursi &amp; Anggota Sekolah ({activeLicense.license_key})
              </h3>
              <p className="text-xs text-slate-400">
                Paket <b>{activeLicense.plan}</b> · Jenjang:{' '}
                {activeLicense.education_levels.join(', ').toUpperCase()} · Status:{' '}
                <b className="text-emerald-300">{activeLicense.status}</b>
              </p>
            </div>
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
              {members.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-6 text-center text-slate-400">
                    Belum ada anggota terhubung ke lisensi ini.
                  </td>
                </tr>
              ) : (
                members.map((m) => (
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
                      <button
                        type="button"
                        onClick={() => void handleReleaseSeat(m.id, m.display_name)}
                        className="rounded-lg border border-rose-500/40 px-2.5 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/15"
                      >
                        Lepas Kursi
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
