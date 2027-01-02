import { useMemo, useState } from 'react';
import {
  deleteSchoolGuardian,
  deleteSchoolRosterEntry,
  getSubscribedJarimatikaModules,
  upsertSchoolGuardian,
  upsertSchoolRosterEntry,
  type SchoolClassroom,
  type SchoolGuardian,
  type SchoolLicenseInfo,
  type SchoolMemberProgress,
  type SchoolOperationStat,
  type SchoolRosterEntry,
} from '../../lib/schoolPanel';

export interface SchoolWorkspaceProps {
  license: SchoolLicenseInfo;
  classrooms: SchoolClassroom[];
  members: SchoolMemberProgress[];
  operationStats: SchoolOperationStat[];
  guardians: SchoolGuardian[];
  rosterEntries: SchoolRosterEntry[];
  isLivePostgres?: boolean;
  canManageLicenseSeats?: boolean;
  canCreateClassroom?: boolean;
  onCreateClassroom?: (name: string, level: string) => Promise<void>;
  onReleaseMember?: (memberId: string, displayName: string) => Promise<void>;
  onRefresh?: () => Promise<void>;
  onAudit?: (module: string, action: string, target: string) => Promise<void>;
  initialTab?: 'classes' | 'master' | 'reports' | 'print' | 'license';
}

type MainTab = 'classes' | 'master' | 'reports' | 'print' | 'license';
type MasterSubTab = 'teachers' | 'students' | 'guardians' | 'modules';
type PrintMode = 'class_student_report' | 'master_roster_report' | 'subscribed_modules_report';

export function SchoolWorkspace({
  license,
  classrooms,
  members,
  operationStats,
  guardians,
  rosterEntries,
  isLivePostgres = true,
  canManageLicenseSeats = true,
  canCreateClassroom = true,
  onCreateClassroom,
  onReleaseMember,
  onRefresh,
  onAudit,
  initialTab = 'classes',
}: SchoolWorkspaceProps) {
  const [tab, setTab] = useState<MainTab>(initialTab);
  const [masterSub, setMasterSub] = useState<MasterSubTab>('teachers');
  const [searchTerm, setSearchTerm] = useState('');
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [printMode, setPrintMode] = useState<PrintMode>('class_student_report');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Local mirror for non-DB offline preview fallback
  const [localGuardians, setLocalGuardians] = useState<SchoolGuardian[]>(guardians);
  const [localRoster, setLocalRoster] = useState<SchoolRosterEntry[]>(rosterEntries);

  const effectiveGuardians = isLivePostgres ? guardians : localGuardians;
  const effectiveRoster = isLivePostgres ? rosterEntries : localRoster;

  // Create Classroom state
  const [className, setClassName] = useState('');
  const [classLevel, setClassLevel] = useState(license.education_levels?.[0] ?? 'sd');

  // Roster Form Modal/Drawer state (Guru / Siswa)
  const [rosterFormOpen, setRosterFormOpen] = useState(false);
  const [editingRosterId, setEditingRosterId] = useState<string | undefined>(undefined);
  const [rType, setRType] = useState<'teacher' | 'student'>('student');
  const [rName, setRName] = useState('');
  const [rIdentity, setRIdentity] = useState('');
  const [rLevel, setRLevel] = useState(license.education_levels?.[0] ?? 'sd');
  const [rClass, setRClass] = useState('');
  const [rFocus, setRFocus] = useState('');
  const [rGender, setRGender] = useState<'L' | 'P'>('L');
  const [rGuardianId, setRGuardianId] = useState('');
  const [rStatus, setRStatus] = useState<'active' | 'inactive' | 'graduated'>('active');

  // Guardian Form state
  const [guardianFormOpen, setGuardianFormOpen] = useState(false);
  const [editingGuardianId, setEditingGuardianId] = useState<string | undefined>(undefined);
  const [gName, setGName] = useState('');
  const [gRel, setGRel] = useState('Orang Tua');
  const [gPhone, setGPhone] = useState('');
  const [gEmail, setGEmail] = useState('');
  const [gJob, setGJob] = useState('');
  const [gAddr, setGAddr] = useState('');

  // Subscribed Jarimatika modules resolved from license levels + entitlements
  const subscribedModules = useMemo(
    () => getSubscribedJarimatikaModules(license.education_levels, license.entitlements),
    [license.education_levels, license.entitlements],
  );
  const unlockedModules = useMemo(
    () => subscribedModules.filter((m) => m.unlocked),
    [subscribedModules],
  );

  // Split roster into Guru & Siswa
  const teachers = useMemo(
    () => effectiveRoster.filter((r) => r.member_type === 'teacher'),
    [effectiveRoster],
  );
  const students = useMemo(
    () => effectiveRoster.filter((r) => r.member_type === 'student'),
    [effectiveRoster],
  );

  // Unified student report rows: combine registered student members + roster students
  const studentReportRows = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        name: string;
        nisn: string;
        classroom_code: string;
        education_level: string;
        guardian_name: string;
        guardian_phone: string;
        total_attempts: number;
        correct_attempts: number;
        avg_ms: number;
        source: 'Terdaftar' | 'Master Data';
      }
    >();

    for (const s of students) {
      const matchedMember =
        members.find((m) => m.id === s.profile_id) ??
        members.find(
          (m) =>
            m.role === 'student' &&
            m.display_name.trim().toLowerCase() === s.full_name.trim().toLowerCase(),
        );
      const total = matchedMember?.total_attempts ?? s.total_attempts ?? 0;
      const correct = matchedMember?.correct_attempts ?? s.correct_attempts ?? 0;
      const avgMs = matchedMember?.avg_ms ?? s.avg_ms ?? 0;
      map.set(`roster-${s.id}`, {
        key: `roster-${s.id}`,
        name: s.full_name,
        nisn: s.identity_number || '—',
        classroom_code: s.classroom_code || '—',
        education_level: s.education_level,
        guardian_name:
          s.guardian_name ||
          effectiveGuardians.find((g) => g.id === s.guardian_id)?.full_name ||
          '—',
        guardian_phone:
          s.guardian_phone ||
          effectiveGuardians.find((g) => g.id === s.guardian_id)?.phone ||
          '',
        total_attempts: total,
        correct_attempts: correct,
        avg_ms: avgMs,
        source: matchedMember ? 'Terdaftar' : 'Master Data',
      });
    }

    for (const m of members) {
      if (m.role !== 'student') continue;
      const alreadyLinked = Array.from(map.values()).some(
        (row) => row.name.trim().toLowerCase() === m.display_name.trim().toLowerCase(),
      );
      if (!alreadyLinked) {
        map.set(`mem-${m.id}`, {
          key: `mem-${m.id}`,
          name: m.display_name,
          nisn: 'Akun Siswa',
          classroom_code: m.classroom_code || '—',
          education_level: m.education_level,
          guardian_name: '—',
          guardian_phone: '',
          total_attempts: m.total_attempts,
          correct_attempts: m.correct_attempts,
          avg_ms: m.avg_ms,
          source: 'Terdaftar',
        });
      }
    }

    return Array.from(map.values());
  }, [students, members, effectiveGuardians]);

  // Per-class aggregated report
  const classReportRows = useMemo(() => {
    const classCodes = new Set<string>(classrooms.map((c) => c.class_code));
    studentReportRows.forEach((s) => {
      if (s.classroom_code && s.classroom_code !== '—') classCodes.add(s.classroom_code);
    });

    return Array.from(classCodes).map((code) => {
      const cls = classrooms.find((c) => c.class_code === code);
      const clsStudents = studentReportRows.filter((s) => s.classroom_code === code);
      const totalAttempts = clsStudents.reduce((acc, s) => acc + s.total_attempts, 0);
      const totalCorrect = clsStudents.reduce((acc, s) => acc + s.correct_attempts, 0);
      const avgAcc = totalAttempts ? Math.round((totalCorrect / totalAttempts) * 100) : 0;
      const withMs = clsStudents.filter((s) => s.avg_ms > 0);
      const avgMs = withMs.length
        ? Math.round(withMs.reduce((acc, s) => acc + s.avg_ms, 0) / withMs.length)
        : 0;
      return {
        class_code: code,
        class_name: cls?.class_name ?? code,
        teacher_name:
          cls?.teacher_name ??
          teachers.find((t) => t.classroom_code === code)?.full_name ??
          'Guru Pengampu',
        education_level: cls?.education_level ?? clsStudents[0]?.education_level ?? 'sd',
        student_count: clsStudents.length,
        total_attempts: totalAttempts,
        total_correct: totalCorrect,
        accuracy_pct: avgAcc,
        avg_ms: avgMs,
      };
    });
  }, [classrooms, studentReportRows, teachers]);

  const filteredReportStudents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return studentReportRows.filter((r) => {
      const matchClass = classFilter === 'ALL' || r.classroom_code === classFilter;
      const matchSearch =
        !q ||
        r.name.toLowerCase().includes(q) ||
        r.nisn.toLowerCase().includes(q) ||
        r.guardian_name.toLowerCase().includes(q);
      return matchClass && matchSearch;
    });
  }, [studentReportRows, classFilter, searchTerm]);

  const summary = useMemo(() => {
    const totalAttempts = studentReportRows.reduce((s, m) => s + m.total_attempts, 0);
    const totalCorrect = studentReportRows.reduce((s, m) => s + m.correct_attempts, 0);
    const avgAccuracy = totalAttempts ? Math.round((totalCorrect / totalAttempts) * 100) : 0;
    const seatRatio = Math.min(
      100,
      Math.round((license.used_seats / Math.max(1, license.max_seats)) * 100),
    );
    return {
      teacherCount: Math.max(
        teachers.length,
        members.filter((m) => m.role === 'teacher' || m.role === 'school_admin').length,
      ),
      studentCount: studentReportRows.length,
      guardianCount: effectiveGuardians.length,
      unlockedModuleCount: unlockedModules.length,
      totalAttempts,
      avgAccuracy,
      seatRatio,
    };
  }, [
    studentReportRows,
    teachers.length,
    members,
    effectiveGuardians.length,
    unlockedModules.length,
    license.used_seats,
    license.max_seats,
  ]);

  function openNewRoster(type: 'teacher' | 'student') {
    setEditingRosterId(undefined);
    setRType(type);
    setRName('');
    setRIdentity('');
    setRLevel(license.education_levels?.[0] ?? 'sd');
    setRClass(classrooms[0]?.class_code ?? '');
    setRFocus(type === 'teacher' ? 'Matematika & Jarimatika' : classrooms[0]?.class_name ?? '');
    setRGender('L');
    setRGuardianId(effectiveGuardians[0]?.id ?? '');
    setRStatus('active');
    setRosterFormOpen(true);
  }

  function openEditRoster(entry: SchoolRosterEntry) {
    setEditingRosterId(entry.id);
    setRType(entry.member_type);
    setRName(entry.full_name);
    setRIdentity(entry.identity_number);
    setRLevel(entry.education_level);
    setRClass(entry.classroom_code);
    setRFocus(entry.subject_focus);
    setRGender(entry.gender);
    setRGuardianId(entry.guardian_id ?? '');
    setRStatus(entry.status);
    setRosterFormOpen(true);
  }

  function openNewGuardian() {
    setEditingGuardianId(undefined);
    setGName('');
    setGRel('Orang Tua');
    setGPhone('');
    setGEmail('');
    setGJob('');
    setGAddr('');
    setGuardianFormOpen(true);
  }

  function openEditGuardian(g: SchoolGuardian) {
    setEditingGuardianId(g.id);
    setGName(g.full_name);
    setGRel(g.relationship);
    setGPhone(g.phone);
    setGEmail(g.email);
    setGJob(g.occupation);
    setGAddr(g.address);
    setGuardianFormOpen(true);
  }

  async function handleSaveRoster(e: React.FormEvent) {
    e.preventDefault();
    if (!rName.trim()) return;
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      if (isLivePostgres) {
        await upsertSchoolRosterEntry({
          id: editingRosterId,
          school_license_code: license.license_key,
          member_type: rType,
          full_name: rName.trim(),
          identity_number: rIdentity.trim(),
          education_level: rLevel,
          classroom_code: rClass.trim(),
          subject_focus: rFocus.trim(),
          gender: rGender,
          guardian_id: rType === 'student' && rGuardianId ? rGuardianId : null,
          status: rStatus,
        });
        await onRefresh?.();
      } else {
        const gObj = effectiveGuardians.find((g) => g.id === rGuardianId);
        const item: SchoolRosterEntry = {
          id: editingRosterId ?? `local-r-${Date.now()}`,
          school_license_code: license.license_key,
          member_type: rType,
          full_name: rName.trim(),
          identity_number: rIdentity.trim(),
          education_level: rLevel,
          classroom_code: rClass.trim(),
          subject_focus: rFocus.trim(),
          gender: rGender,
          guardian_id: rType === 'student' && rGuardianId ? rGuardianId : null,
          guardian_name: gObj?.full_name ?? null,
          guardian_phone: gObj?.phone ?? null,
          guardian_relationship: gObj?.relationship ?? null,
          status: rStatus,
          notes: '',
          created_at: new Date().toISOString(),
        };
        setLocalRoster((prev) =>
          editingRosterId ? prev.map((x) => (x.id === editingRosterId ? item : x)) : [item, ...prev],
        );
      }
      await onAudit?.(
        'Panel Sekolah',
        editingRosterId ? `Update ${rType}` : `Tambah ${rType}`,
        `${rName.trim()} (${license.license_key})`,
      );
      setRosterFormOpen(false);
      setMsg(`Data ${rType === 'teacher' ? 'Guru' : 'Siswa'} "${rName.trim()}" tersimpan.`);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Gagal menyimpan data master.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteRoster(entry: SchoolRosterEntry) {
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      if (isLivePostgres) {
        await deleteSchoolRosterEntry(entry.id, license.license_key);
        await onRefresh?.();
      } else {
        setLocalRoster((prev) => prev.filter((x) => x.id !== entry.id));
      }
      await onAudit?.('Panel Sekolah', 'Hapus Master Data', entry.full_name);
      setMsg(`Data "${entry.full_name}" dihapus.`);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Gagal menghapus data master.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveGuardian(e: React.FormEvent) {
    e.preventDefault();
    if (!gName.trim()) return;
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      if (isLivePostgres) {
        await upsertSchoolGuardian({
          id: editingGuardianId,
          school_license_code: license.license_key,
          full_name: gName.trim(),
          relationship: gRel.trim() || 'Orang Tua',
          phone: gPhone.trim(),
          email: gEmail.trim(),
          occupation: gJob.trim(),
          address: gAddr.trim(),
        });
        await onRefresh?.();
      } else {
        const gItem: SchoolGuardian = {
          id: editingGuardianId ?? `local-g-${Date.now()}`,
          school_license_code: license.license_key,
          full_name: gName.trim(),
          relationship: gRel.trim() || 'Orang Tua',
          phone: gPhone.trim(),
          email: gEmail.trim(),
          occupation: gJob.trim(),
          address: gAddr.trim(),
          status: 'active',
          created_at: new Date().toISOString(),
        };
        setLocalGuardians((prev) =>
          editingGuardianId
            ? prev.map((x) => (x.id === editingGuardianId ? gItem : x))
            : [gItem, ...prev],
        );
      }
      await onAudit?.('Panel Sekolah', 'Simpan Wali Murid', gName.trim());
      setGuardianFormOpen(false);
      setMsg(`Data Wali Murid "${gName.trim()}" tersimpan.`);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Gagal menyimpan data wali murid.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteGuardian(g: SchoolGuardian) {
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      if (isLivePostgres) {
        await deleteSchoolGuardian(g.id, license.license_key);
        await onRefresh?.();
      } else {
        setLocalGuardians((prev) => prev.filter((x) => x.id !== g.id));
      }
      await onAudit?.('Panel Sekolah', 'Hapus Wali Murid', g.full_name);
      setMsg(`Wali murid "${g.full_name}" dihapus.`);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Gagal menghapus wali murid.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateClassSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!className.trim() || !onCreateClassroom) return;
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      await onCreateClassroom(className.trim(), classLevel);
      setClassName('');
      setMsg(`Kelas "${className.trim()}" berhasil dibuat.`);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Gagal membuat kelas.');
    } finally {
      setBusy(false);
    }
  }

  function exportReportCSV() {
    if (typeof document === 'undefined') return;
    const rows = filteredReportStudents.map((s) => ({
      sekolah: license.holder_name,
      kode_lisensi: license.license_key,
      nama_siswa: s.name,
      nisn: s.nisn,
      kelas: s.classroom_code,
      jenjang: s.education_level.toUpperCase(),
      wali_murid: s.guardian_name,
      no_hp_wali: s.guardian_phone,
      total_latihan: s.total_attempts,
      jawaban_benar: s.correct_attempts,
      akurasi_persen: s.total_attempts
        ? Math.round((s.correct_attempts / s.total_attempts) * 100)
        : 0,
      rata_kecepatan_ms: s.avg_ms,
    }));
    const safeRows = rows.length
      ? rows
      : [
          {
            sekolah: license.holder_name,
            kode_lisensi: license.license_key,
            nama_siswa: 'Belum ada data siswa',
            nisn: '-',
            kelas: '-',
            jenjang: '-',
            wali_murid: '-',
            no_hp_wali: '-',
            total_latihan: 0,
            jawaban_benar: 0,
            akurasi_persen: 0,
            rata_kecepatan_ms: 0,
          },
        ];
    const headers = Object.keys(safeRows[0]);
    const csv = [
      headers.join(','),
      ...safeRows.map((r) =>
        headers.map((h) => `"${String((r as Record<string, unknown>)[h] ?? '')}"`).join(','),
      ),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `laporan-sekolah-${license.license_key}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const todayFormatted = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'long',
  }).format(new Date());

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="no-print glass flex flex-wrap items-center justify-between gap-4 rounded-2xl border-cyan-400/30 p-5">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500/15 px-3 py-0.5 text-[11px] font-bold text-cyan-200">
            🏫 {license.plan} · {license.status} · Berlaku s.d.{' '}
            {new Date(license.expires_at).toLocaleDateString('id-ID')}
          </span>
          <h2 className="mt-2 text-xl font-extrabold text-white">{license.holder_name}</h2>
          <p className="mt-0.5 text-xs text-slate-300">
            Kode Lisensi: <code className="font-bold text-cyan-300">{license.license_key}</code> ·
            Jenjang: <b>{license.education_levels.map((l) => l.toUpperCase()).join(', ')}</b> · Hak
            Akses: {(license.entitlements ?? ['3d_hands', 'ai_companion']).join(', ')}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab('print')}
            className="rounded-xl bg-cyan-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400"
          >
            🖨️ Cetak Laporan Resmi
          </button>
          <button
            type="button"
            onClick={exportReportCSV}
            className="rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-bold text-emerald-100 hover:bg-emerald-500/25"
          >
            ⬇️ Unduh CSV
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="no-print grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <KpiCard label="Guru Pengampu" value={String(summary.teacherCount)} tone="text-cyan-300" />
        <KpiCard label="Siswa Terdata" value={String(summary.studentCount)} tone="text-white" />
        <KpiCard label="Wali Murid" value={String(summary.guardianCount)} tone="text-amber-300" />
        <KpiCard
          label="Modul Langganan"
          value={`${summary.unlockedModuleCount}/${subscribedModules.length}`}
          tone="text-emerald-300"
        />
        <KpiCard
          label="Akurasi Rata-rata"
          value={`${summary.avgAccuracy}%`}
          tone="text-brand-300"
        />
        <KpiCard
          label="Kursi Lisensi"
          value={`${license.used_seats}/${license.max_seats}`}
          tone="text-slate-100"
        />
      </div>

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

      {/* Primary Workspace Tabs */}
      <div className="no-print flex flex-wrap gap-2">
        {(
          [
            ['classes', `👩‍🏫 Kelas & Progres (${classrooms.length})`],
            ['master', `🗂️ Master Data (${teachers.length + students.length + effectiveGuardians.length})`],
            ['reports', `📊 Laporan Analitik (${studentReportRows.length})`],
            ['print', '🖨️ Cetak Laporan Resmi (PDF)'],
            ['license', `🔑 Kuota Lisensi (${license.used_seats}/${license.max_seats})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              tab === id
                ? 'bg-brand-500 text-white shadow-soft'
                : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: KELAS & PROGRES */}
      {tab === 'classes' && (
        <div className="grid gap-5 lg:grid-cols-3">
          {canCreateClassroom && onCreateClassroom && (
            <form onSubmit={handleCreateClassSubmit} className="glass space-y-3 rounded-2xl p-5">
              <h3 className="text-sm font-bold text-white">➕ Buat Kelas &amp; Kode Undangan</h3>
              <div>
                <label className="mb-1 block text-xs text-slate-400">Nama Kelas / Rombel</label>
                <input
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  required
                  placeholder="cth. Kelas 4A Jarimatika"
                  className="w-full rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">Jenjang Kurikulum</label>
                <select
                  value={classLevel}
                  onChange={(e) => setClassLevel(e.target.value)}
                  className="w-full rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
                >
                  {license.education_levels.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl.toUpperCase()}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-xl bg-brand-500 py-2 text-xs font-bold text-white hover:bg-brand-400 disabled:opacity-50"
              >
                {busy ? 'Membuat…' : 'Buat Kelas Baru'}
              </button>
            </form>
          )}

          <div className={`${canCreateClassroom && onCreateClassroom ? 'lg:col-span-2' : 'lg:col-span-3'} glass rounded-2xl p-5`}>
            <h3 className="text-sm font-bold text-white">
              🏫 Daftar Kelas &amp; Kode Undangan Siswa
            </h3>
            {classrooms.length === 0 ? (
              <p className="mt-3 text-xs text-slate-400">
                Belum ada kelas dibuat. Buat kelas pertama untuk membagikan kode undangan siswa.
              </p>
            ) : (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {classrooms.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl border border-white/10 bg-slate-900/60 p-3.5 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-white">{c.class_name}</p>
                        <p className="text-[11px] text-slate-400">
                          {c.education_level.toUpperCase()} · {c.teacher_name}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(c.class_code);
                          setCopiedCode(c.class_code);
                          setTimeout(() => setCopiedCode(null), 1500);
                        }}
                        className="rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-2.5 py-1 font-mono text-[11px] font-bold text-cyan-200 hover:bg-cyan-500/25"
                      >
                        {copiedCode === c.class_code ? '✓ Disalin' : c.class_code}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Operation Mastery Bars */}
            {operationStats.length > 0 && (
              <div className="mt-5 border-t border-white/10 pt-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Ketuntasan Materi Sekolah
                </h4>
                <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                  {operationStats.slice(0, 6).map((op) => {
                    const pct = op.total ? Math.round((op.correct / op.total) * 100) : 0;
                    return (
                      <div key={op.operation} className="rounded-xl bg-white/5 p-2.5 text-xs">
                        <div className="flex justify-between font-semibold text-white">
                          <span>{op.operation}</span>
                          <span className="text-emerald-300">
                            {pct}% ({op.correct}/{op.total})
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className="h-full rounded-full bg-emerald-400"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: MASTER DATA (GURU, SISWA, WALI MURID, MODUL LANGGANAN) */}
      {tab === 'master' && (
        <div className="glass rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['teachers', `👩‍🏫 Data Guru (${teachers.length})`],
                  ['students', `🎓 Data Siswa (${students.length})`],
                  ['guardians', `👨‍👩‍👧 Wali Murid (${effectiveGuardians.length})`],
                  ['modules', `📚 Modul Jarimatika Langganan (${unlockedModules.length}/${subscribedModules.length})`],
                ] as const
              ).map(([sub, label]) => (
                <button
                  key={sub}
                  type="button"
                  onClick={() => setMasterSub(sub)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    masterSub === sub
                      ? 'bg-cyan-500 text-slate-950'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Cari nama / NIP / NISN / kelas…"
                className="rounded-lg border border-white/15 bg-slate-900/70 px-3 py-1.5 text-xs text-white placeholder-slate-500"
              />
              {masterSub === 'teachers' && (
                <button
                  type="button"
                  onClick={() => openNewRoster('teacher')}
                  className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                >
                  + Tambah Guru
                </button>
              )}
              {masterSub === 'students' && (
                <button
                  type="button"
                  onClick={() => openNewRoster('student')}
                  className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                >
                  + Tambah Siswa
                </button>
              )}
              {masterSub === 'guardians' && (
                <button
                  type="button"
                  onClick={openNewGuardian}
                  className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                >
                  + Tambah Wali Murid
                </button>
              )}
            </div>
          </div>

          {/* Inline Roster Add/Edit Form */}
          {rosterFormOpen && (masterSub === 'teachers' || masterSub === 'students') && (
            <form
              onSubmit={handleSaveRoster}
              className="mt-4 grid gap-3 rounded-xl border border-emerald-400/35 bg-emerald-500/10 p-4 text-xs sm:grid-cols-3"
            >
              <div className="sm:col-span-3 flex items-center justify-between">
                <h4 className="font-bold text-emerald-200">
                  {editingRosterId ? '✏️ Edit' : '➕ Tambah'} Data{' '}
                  {rType === 'teacher' ? 'Guru' : 'Siswa'}
                </h4>
                <button
                  type="button"
                  onClick={() => setRosterFormOpen(false)}
                  className="text-slate-400 hover:text-white"
                >
                  ✕ Tutup
                </button>
              </div>
              <input
                required
                value={rName}
                onChange={(e) => setRName(e.target.value)}
                placeholder={rType === 'teacher' ? 'Nama Lengkap & Gelar Guru' : 'Nama Lengkap Siswa'}
                className="rounded-lg border border-white/15 bg-slate-900/80 px-3 py-2 text-white"
              />
              <input
                value={rIdentity}
                onChange={(e) => setRIdentity(e.target.value)}
                placeholder={rType === 'teacher' ? 'NIP / NUPTK' : 'NISN / NIS'}
                className="rounded-lg border border-white/15 bg-slate-900/80 px-3 py-2 text-white"
              />
              <select
                value={rGender}
                onChange={(e) => setRGender(e.target.value as 'L' | 'P')}
                className="rounded-lg border border-white/15 bg-slate-900/80 px-3 py-2 text-white"
              >
                <option value="L">Laki-laki (L)</option>
                <option value="P">Perempuan (P)</option>
              </select>
              <select
                value={rLevel}
                onChange={(e) => setRLevel(e.target.value)}
                className="rounded-lg border border-white/15 bg-slate-900/80 px-3 py-2 text-white"
              >
                {license.education_levels.map((l) => (
                  <option key={l} value={l}>
                    Jenjang {l.toUpperCase()}
                  </option>
                ))}
              </select>
              <input
                value={rClass}
                onChange={(e) => setRClass(e.target.value)}
                placeholder="Kode Kelas (cth KLS-SDN01-4A)"
                className="rounded-lg border border-white/15 bg-slate-900/80 px-3 py-2 text-white"
              />
              <input
                value={rFocus}
                onChange={(e) => setRFocus(e.target.value)}
                placeholder={rType === 'teacher' ? 'Mata Pelajaran / Jabatan' : 'Rombel (cth Kelas 4A)'}
                className="rounded-lg border border-white/15 bg-slate-900/80 px-3 py-2 text-white"
              />
              {rType === 'student' && (
                <select
                  value={rGuardianId}
                  onChange={(e) => setRGuardianId(e.target.value)}
                  className="rounded-lg border border-white/15 bg-slate-900/80 px-3 py-2 text-white sm:col-span-2"
                >
                  <option value="">— Pilih Wali Murid Tertaut —</option>
                  {effectiveGuardians.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.full_name} ({g.relationship} · {g.phone || 'tanpa HP'})
                    </option>
                  ))}
                </select>
              )}
              <select
                value={rStatus}
                onChange={(e) => setRStatus(e.target.value as 'active' | 'inactive' | 'graduated')}
                className="rounded-lg border border-white/15 bg-slate-900/80 px-3 py-2 text-white"
              >
                <option value="active">Aktif</option>
                <option value="inactive">Nonaktif</option>
                {rType === 'student' && <option value="graduated">Lulus</option>}
              </select>
              <div className="sm:col-span-3 flex justify-end gap-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-emerald-500 px-4 py-2 font-bold text-slate-950 hover:bg-emerald-400"
                >
                  {busy ? 'Menyimpan…' : 'Simpan Data'}
                </button>
              </div>
            </form>
          )}

          {/* Inline Guardian Form */}
          {guardianFormOpen && masterSub === 'guardians' && (
            <form
              onSubmit={handleSaveGuardian}
              className="mt-4 grid gap-3 rounded-xl border border-amber-400/35 bg-amber-500/10 p-4 text-xs sm:grid-cols-3"
            >
              <div className="sm:col-span-3 flex items-center justify-between">
                <h4 className="font-bold text-amber-200">
                  {editingGuardianId ? '✏️ Edit' : '➕ Tambah'} Data Wali Murid
                </h4>
                <button
                  type="button"
                  onClick={() => setGuardianFormOpen(false)}
                  className="text-slate-400 hover:text-white"
                >
                  ✕ Tutup
                </button>
              </div>
              <input
                required
                value={gName}
                onChange={(e) => setGName(e.target.value)}
                placeholder="Nama Lengkap Orang Tua / Wali"
                className="rounded-lg border border-white/15 bg-slate-900/80 px-3 py-2 text-white"
              />
              <select
                value={gRel}
                onChange={(e) => setGRel(e.target.value)}
                className="rounded-lg border border-white/15 bg-slate-900/80 px-3 py-2 text-white"
              >
                <option value="Ayah">Ayah</option>
                <option value="Ibu">Ibu</option>
                <option value="Wali">Wali</option>
                <option value="Orang Tua">Orang Tua</option>
              </select>
              <input
                value={gPhone}
                onChange={(e) => setGPhone(e.target.value)}
                placeholder="No. HP / WhatsApp"
                className="rounded-lg border border-white/15 bg-slate-900/80 px-3 py-2 text-white"
              />
              <input
                value={gEmail}
                onChange={(e) => setGEmail(e.target.value)}
                placeholder="Email Wali"
                className="rounded-lg border border-white/15 bg-slate-900/80 px-3 py-2 text-white"
              />
              <input
                value={gJob}
                onChange={(e) => setGJob(e.target.value)}
                placeholder="Pekerjaan"
                className="rounded-lg border border-white/15 bg-slate-900/80 px-3 py-2 text-white"
              />
              <input
                value={gAddr}
                onChange={(e) => setGAddr(e.target.value)}
                placeholder="Alamat Domisili"
                className="rounded-lg border border-white/15 bg-slate-900/80 px-3 py-2 text-white"
              />
              <div className="sm:col-span-3 flex justify-end">
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-amber-500 px-4 py-2 font-bold text-slate-950 hover:bg-amber-400"
                >
                  {busy ? 'Menyimpan…' : 'Simpan Wali Murid'}
                </button>
              </div>
            </form>
          )}

          {/* MASTER SUBTAB: TEACHERS */}
          {masterSub === 'teachers' && (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-[11px] uppercase text-slate-400">
                  <tr>
                    <th className="py-2 pr-3">Nama Guru</th>
                    <th className="py-2 pr-3">NIP / NUPTK</th>
                    <th className="py-2 pr-3">Mapel / Jabatan</th>
                    <th className="py-2 pr-3">Kelas</th>
                    <th className="py-2 pr-3">Jenjang</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {teachers
                    .filter((t) => {
                      const q = searchTerm.trim().toLowerCase();
                      return (
                        !q ||
                        t.full_name.toLowerCase().includes(q) ||
                        t.identity_number.toLowerCase().includes(q) ||
                        t.subject_focus.toLowerCase().includes(q)
                      );
                    })
                    .map((t) => (
                      <tr key={t.id} className="hover:bg-white/[0.03]">
                        <td className="py-2.5 pr-3 font-semibold text-white">
                          {t.full_name} <span className="text-slate-400">({t.gender})</span>
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-slate-300">
                          {t.identity_number || '—'}
                        </td>
                        <td className="py-2.5 pr-3 text-slate-300">{t.subject_focus || '—'}</td>
                        <td className="py-2.5 pr-3 font-mono text-cyan-300">
                          {t.classroom_code || '—'}
                        </td>
                        <td className="py-2.5 pr-3 uppercase text-slate-300">{t.education_level}</td>
                        <td className="py-2.5 pr-3">
                          <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                            {t.status}
                          </span>
                        </td>
                        <td className="py-2.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openEditRoster(t)}
                            className="mr-2 text-cyan-300 hover:underline"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteRoster(t)}
                            className="text-rose-300 hover:underline"
                          >
                            Hapus
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}

          {/* MASTER SUBTAB: STUDENTS */}
          {masterSub === 'students' && (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-[11px] uppercase text-slate-400">
                  <tr>
                    <th className="py-2 pr-3">Nama Siswa</th>
                    <th className="py-2 pr-3">NISN / NIS</th>
                    <th className="py-2 pr-3">Rombel / Kelas</th>
                    <th className="py-2 pr-3">Wali Murid</th>
                    <th className="py-2 pr-3">Jenjang</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {students
                    .filter((s) => {
                      const q = searchTerm.trim().toLowerCase();
                      return (
                        !q ||
                        s.full_name.toLowerCase().includes(q) ||
                        s.identity_number.toLowerCase().includes(q) ||
                        (s.guardian_name ?? '').toLowerCase().includes(q)
                      );
                    })
                    .map((s) => (
                      <tr key={s.id} className="hover:bg-white/[0.03]">
                        <td className="py-2.5 pr-3 font-semibold text-white">
                          {s.full_name} <span className="text-slate-400">({s.gender})</span>
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-slate-300">
                          {s.identity_number || '—'}
                        </td>
                        <td className="py-2.5 pr-3 text-slate-200">
                          {s.subject_focus || '—'}{' '}
                          <span className="font-mono text-[10px] text-cyan-300">
                            {s.classroom_code}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3 text-amber-200">
                          {s.guardian_name ||
                            effectiveGuardians.find((g) => g.id === s.guardian_id)?.full_name ||
                            '—'}
                        </td>
                        <td className="py-2.5 pr-3 uppercase text-slate-300">{s.education_level}</td>
                        <td className="py-2.5 pr-3">
                          <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                            {s.status}
                          </span>
                        </td>
                        <td className="py-2.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openEditRoster(s)}
                            className="mr-2 text-cyan-300 hover:underline"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteRoster(s)}
                            className="text-rose-300 hover:underline"
                          >
                            Hapus
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}

          {/* MASTER SUBTAB: GUARDIANS (WALI MURID) */}
          {masterSub === 'guardians' && (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-[11px] uppercase text-slate-400">
                  <tr>
                    <th className="py-2 pr-3">Nama Wali Murid</th>
                    <th className="py-2 pr-3">Hubungan</th>
                    <th className="py-2 pr-3">No. HP / WA</th>
                    <th className="py-2 pr-3">Pekerjaan</th>
                    <th className="py-2 pr-3">Alamat</th>
                    <th className="py-2 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {effectiveGuardians
                    .filter((g) => {
                      const q = searchTerm.trim().toLowerCase();
                      return (
                        !q ||
                        g.full_name.toLowerCase().includes(q) ||
                        g.phone.toLowerCase().includes(q)
                      );
                    })
                    .map((g) => (
                      <tr key={g.id} className="hover:bg-white/[0.03]">
                        <td className="py-2.5 pr-3 font-semibold text-white">{g.full_name}</td>
                        <td className="py-2.5 pr-3 text-amber-200">{g.relationship}</td>
                        <td className="py-2.5 pr-3 font-mono text-cyan-300">{g.phone || '—'}</td>
                        <td className="py-2.5 pr-3 text-slate-300">{g.occupation || '—'}</td>
                        <td className="py-2.5 pr-3 text-slate-400">{g.address || '—'}</td>
                        <td className="py-2.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openEditGuardian(g)}
                            className="mr-2 text-cyan-300 hover:underline"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteGuardian(g)}
                            className="text-rose-300 hover:underline"
                          >
                            Hapus
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}

          {/* MASTER SUBTAB: MODUL JARIMATIKA LANGGANAN */}
          {masterSub === 'modules' && (
            <div className="mt-4 space-y-3">
              <div className="rounded-xl border border-cyan-400/25 bg-cyan-500/10 px-4 py-2.5 text-xs text-cyan-100">
                Modul di bawah otomatis disesuaikan dengan paket langganan <b>{license.plan}</b>{' '}
                (Jenjang: <b>{license.education_levels.map((l) => l.toUpperCase()).join(', ')}</b>
                ). Setiap modul juga menampilkan status validasi metodenya.
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {subscribedModules.map((m) => (
                  <div
                    key={`${m.levelId}-${m.operationId}`}
                    className={`rounded-xl border p-3.5 text-xs ${
                      m.unlocked
                        ? 'border-emerald-400/30 bg-emerald-500/10'
                        : 'border-white/10 bg-white/[0.02] opacity-65'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-bold uppercase text-slate-400">
                          {m.levelName} · {m.fase}
                        </span>
                        <p className="mt-0.5 font-bold text-white">
                          {m.symbol} {m.label}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          m.unlocked
                            ? 'bg-emerald-500/25 text-emerald-200'
                            : 'bg-slate-700 text-slate-300'
                        }`}
                      >
                        {m.unlocked ? '✓ Aktif' : '🔒 Terkunci'}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] text-cyan-200">{m.validation.badge}</p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      {m.unlocked ? m.hint : m.lockReason}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: LAPORAN ANALITIK (PER KELAS & PER SISWA) */}
      {tab === 'reports' && (
        <div className="space-y-5">
          {/* Laporan Per Kelas */}
          <div className="glass rounded-2xl p-5">
            <h3 className="text-sm font-bold text-white">📊 Rekap Performa Per Kelas</h3>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-[11px] uppercase text-slate-400">
                  <tr>
                    <th className="py-2 pr-3">Kelas</th>
                    <th className="py-2 pr-3">Kode</th>
                    <th className="py-2 pr-3">Guru Pengampu</th>
                    <th className="py-2 pr-3">Siswa</th>
                    <th className="py-2 pr-3">Total Soal</th>
                    <th className="py-2 pr-3">Akurasi</th>
                    <th className="py-2">Kecepatan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {classReportRows.map((c) => (
                    <tr key={c.class_code}>
                      <td className="py-2.5 pr-3 font-semibold text-white">{c.class_name}</td>
                      <td className="py-2.5 pr-3 font-mono text-cyan-300">{c.class_code}</td>
                      <td className="py-2.5 pr-3 text-slate-300">{c.teacher_name}</td>
                      <td className="py-2.5 pr-3 text-white">{c.student_count}</td>
                      <td className="py-2.5 pr-3 text-slate-200">{c.total_attempts}</td>
                      <td className="py-2.5 pr-3 font-bold text-emerald-300">{c.accuracy_pct}%</td>
                      <td className="py-2.5 text-slate-400">
                        {c.avg_ms ? `${(c.avg_ms / 1000).toFixed(1)} dtk` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Laporan Per Siswa */}
          <div className="glass rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white">
                🎓 Laporan Kemajuan &amp; Ketuntasan Per Siswa
              </h3>
              <div className="flex flex-wrap gap-2">
                <select
                  value={classFilter}
                  onChange={(e) => setClassFilter(e.target.value)}
                  className="rounded-lg border border-white/15 bg-slate-900/70 px-2.5 py-1.5 text-xs text-white"
                >
                  <option value="ALL">Semua Kelas</option>
                  {classReportRows.map((c) => (
                    <option key={c.class_code} value={c.class_code}>
                      {c.class_name}
                    </option>
                  ))}
                </select>
                <input
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Cari nama siswa / NISN…"
                  className="rounded-lg border border-white/15 bg-slate-900/70 px-2.5 py-1.5 text-xs text-white"
                />
              </div>
            </div>

            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-[11px] uppercase text-slate-400">
                  <tr>
                    <th className="py-2 pr-3">Nama Siswa</th>
                    <th className="py-2 pr-3">NISN</th>
                    <th className="py-2 pr-3">Kelas</th>
                    <th className="py-2 pr-3">Wali Murid</th>
                    <th className="py-2 pr-3">Latihan</th>
                    <th className="py-2 pr-3">Akurasi</th>
                    <th className="py-2">Ketuntasan (KKM 75%)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {filteredReportStudents.map((s) => {
                    const acc = s.total_attempts
                      ? Math.round((s.correct_attempts / s.total_attempts) * 100)
                      : 0;
                    const ketuntasan =
                      s.total_attempts === 0
                        ? 'Belum Latihan'
                        : acc >= 75
                          ? 'Tuntas (Baik)'
                          : 'Perlu Bimbingan';
                    return (
                      <tr key={s.key}>
                        <td className="py-2.5 pr-3 font-semibold text-white">{s.name}</td>
                        <td className="py-2.5 pr-3 font-mono text-slate-300">{s.nisn}</td>
                        <td className="py-2.5 pr-3 font-mono text-cyan-300">{s.classroom_code}</td>
                        <td className="py-2.5 pr-3 text-slate-300">{s.guardian_name}</td>
                        <td className="py-2.5 pr-3 text-slate-200">
                          {s.correct_attempts}/{s.total_attempts}
                        </td>
                        <td className="py-2.5 pr-3 font-bold text-emerald-300">{acc}%</td>
                        <td className="py-2.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              ketuntasan === 'Tuntas (Baik)'
                                ? 'bg-emerald-500/20 text-emerald-200'
                                : ketuntasan === 'Perlu Bimbingan'
                                  ? 'bg-amber-500/20 text-amber-200'
                                  : 'bg-slate-700 text-slate-300'
                            }`}
                          >
                            {ketuntasan}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: CETAK LAPORAN RESMI (PRINT / PDF) */}
      {tab === 'print' && (
        <div className="space-y-4">
          <div className="no-print glass flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-white">Jenis Laporan Cetak:</span>
              <select
                value={printMode}
                onChange={(e) => setPrintMode(e.target.value as PrintMode)}
                className="rounded-lg border border-white/15 bg-slate-900 px-3 py-1.5 text-white"
              >
                <option value="class_student_report">Laporan Rekap Kelas &amp; Progres Siswa</option>
                <option value="master_roster_report">Laporan Master Data Guru, Siswa &amp; Wali</option>
                <option value="subscribed_modules_report">Laporan Modul Jarimatika Langganan</option>
              </select>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={exportReportCSV}
                className="rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3.5 py-2 font-bold text-emerald-100 hover:bg-emerald-500/25"
              >
                ⬇️ Unduh CSV
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="rounded-xl bg-cyan-500 px-4 py-2 font-bold text-slate-950 hover:bg-cyan-400"
              >
                🖨️ Cetak / Simpan PDF (A4)
              </button>
            </div>
          </div>

          {/* Printable Institutional Paper Sheet */}
          <div className="print-sheet rounded-2xl bg-white p-8 text-slate-900 shadow-xl">
            <div className="border-b-2 border-slate-800 pb-4 text-center">
              <p className="text-xs font-bold uppercase tracking-widest text-slate-500">
                Laporan Resmi Program Pembelajaran Jarimatika 3D · Kurikulum Merdeka
              </p>
              <h2 className="mt-1 text-2xl font-extrabold uppercase text-slate-900">
                {license.holder_name}
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                Kode Lisensi: <b>{license.license_key}</b> · Paket: <b>{license.plan}</b> ·
                Jenjang: <b>{license.education_levels.map((l) => l.toUpperCase()).join(', ')}</b> ·
                Tanggal Cetak: <b>{todayFormatted}</b>
              </p>
            </div>

            <div className="mt-4 grid grid-cols-4 gap-3 text-center text-xs">
              <div className="rounded-lg border border-slate-300 p-2.5">
                <p className="text-slate-500">Jumlah Guru</p>
                <p className="text-lg font-extrabold">{summary.teacherCount}</p>
              </div>
              <div className="rounded-lg border border-slate-300 p-2.5">
                <p className="text-slate-500">Jumlah Siswa</p>
                <p className="text-lg font-extrabold">{summary.studentCount}</p>
              </div>
              <div className="rounded-lg border border-slate-300 p-2.5">
                <p className="text-slate-500">Modul Aktif</p>
                <p className="text-lg font-extrabold">{summary.unlockedModuleCount}</p>
              </div>
              <div className="rounded-lg border border-slate-300 p-2.5">
                <p className="text-slate-500">Rata-rata Akurasi</p>
                <p className="text-lg font-extrabold">{summary.avgAccuracy}%</p>
              </div>
            </div>

            {printMode === 'class_student_report' && (
              <div className="mt-5 space-y-5">
                <div>
                  <h3 className="mb-2 text-sm font-bold uppercase text-slate-800">
                    A. Rekapitulasi Per Kelas
                  </h3>
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100">
                        <th className="border border-slate-300 p-2 text-left">Kelas</th>
                        <th className="border border-slate-300 p-2 text-left">Guru Pengampu</th>
                        <th className="border border-slate-300 p-2 text-center">Siswa</th>
                        <th className="border border-slate-300 p-2 text-center">Total Soal</th>
                        <th className="border border-slate-300 p-2 text-center">Akurasi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {classReportRows.map((c) => (
                        <tr key={c.class_code}>
                          <td className="border border-slate-300 p-2 font-semibold">
                            {c.class_name} ({c.class_code})
                          </td>
                          <td className="border border-slate-300 p-2">{c.teacher_name}</td>
                          <td className="border border-slate-300 p-2 text-center">
                            {c.student_count}
                          </td>
                          <td className="border border-slate-300 p-2 text-center">
                            {c.total_attempts}
                          </td>
                          <td className="border border-slate-300 p-2 text-center font-bold">
                            {c.accuracy_pct}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div>
                  <h3 className="mb-2 text-sm font-bold uppercase text-slate-800">
                    B. Rekapitulasi Nilai &amp; Ketuntasan Siswa
                  </h3>
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100">
                        <th className="border border-slate-300 p-2 text-left">No</th>
                        <th className="border border-slate-300 p-2 text-left">Nama Siswa / NISN</th>
                        <th className="border border-slate-300 p-2 text-left">Kelas</th>
                        <th className="border border-slate-300 p-2 text-left">Wali Murid</th>
                        <th className="border border-slate-300 p-2 text-center">Benar / Soal</th>
                        <th className="border border-slate-300 p-2 text-center">Nilai Akurasi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredReportStudents.map((s, idx) => {
                        const acc = s.total_attempts
                          ? Math.round((s.correct_attempts / s.total_attempts) * 100)
                          : 0;
                        return (
                          <tr key={s.key}>
                            <td className="border border-slate-300 p-2">{idx + 1}</td>
                            <td className="border border-slate-300 p-2">
                              <b>{s.name}</b>
                              <br />
                              <span className="text-[10px] text-slate-500">NISN: {s.nisn}</span>
                            </td>
                            <td className="border border-slate-300 p-2">{s.classroom_code}</td>
                            <td className="border border-slate-300 p-2">{s.guardian_name}</td>
                            <td className="border border-slate-300 p-2 text-center">
                              {s.correct_attempts}/{s.total_attempts}
                            </td>
                            <td className="border border-slate-300 p-2 text-center font-bold">
                              {acc}%
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {printMode === 'master_roster_report' && (
              <div className="mt-5 space-y-5">
                <div>
                  <h3 className="mb-2 text-sm font-bold uppercase text-slate-800">
                    A. Master Data Guru Pengampu
                  </h3>
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100">
                        <th className="border border-slate-300 p-2 text-left">No</th>
                        <th className="border border-slate-300 p-2 text-left">Nama Guru</th>
                        <th className="border border-slate-300 p-2 text-left">NIP</th>
                        <th className="border border-slate-300 p-2 text-left">Mapel / Jabatan</th>
                        <th className="border border-slate-300 p-2 text-left">Kelas</th>
                      </tr>
                    </thead>
                    <tbody>
                      {teachers.map((t, i) => (
                        <tr key={t.id}>
                          <td className="border border-slate-300 p-2">{i + 1}</td>
                          <td className="border border-slate-300 p-2 font-semibold">{t.full_name}</td>
                          <td className="border border-slate-300 p-2">{t.identity_number || '—'}</td>
                          <td className="border border-slate-300 p-2">{t.subject_focus || '—'}</td>
                          <td className="border border-slate-300 p-2">{t.classroom_code || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div>
                  <h3 className="mb-2 text-sm font-bold uppercase text-slate-800">
                    B. Master Data Wali Murid
                  </h3>
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100">
                        <th className="border border-slate-300 p-2 text-left">No</th>
                        <th className="border border-slate-300 p-2 text-left">Nama Wali Murid</th>
                        <th className="border border-slate-300 p-2 text-left">Hubungan</th>
                        <th className="border border-slate-300 p-2 text-left">No. HP / WA</th>
                        <th className="border border-slate-300 p-2 text-left">Alamat</th>
                      </tr>
                    </thead>
                    <tbody>
                      {effectiveGuardians.map((g, i) => (
                        <tr key={g.id}>
                          <td className="border border-slate-300 p-2">{i + 1}</td>
                          <td className="border border-slate-300 p-2 font-semibold">{g.full_name}</td>
                          <td className="border border-slate-300 p-2">{g.relationship}</td>
                          <td className="border border-slate-300 p-2">{g.phone || '—'}</td>
                          <td className="border border-slate-300 p-2">{g.address || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {printMode === 'subscribed_modules_report' && (
              <div className="mt-5">
                <h3 className="mb-2 text-sm font-bold uppercase text-slate-800">
                  Daftar Modul Jarimatika Aktif Sesuai Paket Langganan ({license.plan})
                </h3>
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="border border-slate-300 p-2 text-left">Jenjang / Fase</th>
                      <th className="border border-slate-300 p-2 text-left">Modul / Operasi</th>
                      <th className="border border-slate-300 p-2 text-left">Validasi Metode</th>
                      <th className="border border-slate-300 p-2 text-center">Status Akses</th>
                    </tr>
                  </thead>
                  <tbody>
                    {unlockedModules.map((m) => (
                      <tr key={`${m.levelId}-${m.operationId}`}>
                        <td className="border border-slate-300 p-2">
                          {m.levelName} ({m.fase})
                        </td>
                        <td className="border border-slate-300 p-2 font-semibold">
                          {m.symbol} {m.label}
                        </td>
                        <td className="border border-slate-300 p-2">{m.validation.badge}</td>
                        <td className="border border-slate-300 p-2 text-center font-bold">
                          Aktif
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Official Signature Lines */}
            <div className="mt-10 grid grid-cols-2 gap-8 text-center text-xs">
              <div>
                <p>Mengetahui,</p>
                <p className="font-bold">Kepala Sekolah / Koordinator Kurikulum</p>
                <div className="mx-auto mt-14 w-48 border-t border-slate-700 pt-1">
                  <p className="font-semibold">( ........................................ )</p>
                  <p className="text-[11px] text-slate-500">NIP. ..................................</p>
                </div>
              </div>
              <div>
                <p>{todayFormatted}</p>
                <p className="font-bold">Operator / Guru Pengampu Jarimatika 3D</p>
                <div className="mx-auto mt-14 w-48 border-t border-slate-700 pt-1">
                  <p className="font-semibold">
                    {teachers[0]?.full_name ?? '( ........................................ )'}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {teachers[0]?.identity_number
                      ? `NIP. ${teachers[0].identity_number}`
                      : 'Kode Lisensi: ' + license.license_key}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: KUOTA LISENSI & KURSI */}
      {tab === 'license' && (
        <div className="glass rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white">🔑 Manajemen Kuota Kursi Lisensi</h3>
              <p className="text-xs text-slate-400">
                Terpakai {license.used_seats} dari {license.max_seats} kursi aktif ({summary.seatRatio}
                %).
              </p>
            </div>
            <div className="h-2.5 w-48 overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-cyan-400"
                style={{ width: `${summary.seatRatio}%` }}
              />
            </div>
          </div>

          {members.length === 0 ? (
            <p className="text-xs text-slate-400">
              Belum ada akun pengguna terdaftar yang menautkan kode lisensi {license.license_key}.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-[11px] uppercase text-slate-400">
                  <tr>
                    <th className="py-2 pr-3">Nama Akun</th>
                    <th className="py-2 pr-3">Peran</th>
                    <th className="py-2 pr-3">Jenjang</th>
                    <th className="py-2 pr-3">Kelas</th>
                    <th className="py-2 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {members.map((m) => (
                    <tr key={m.id}>
                      <td className="py-2.5 pr-3 font-semibold text-white">{m.display_name}</td>
                      <td className="py-2.5 pr-3 text-cyan-300">{m.role}</td>
                      <td className="py-2.5 pr-3 uppercase text-slate-300">{m.education_level}</td>
                      <td className="py-2.5 pr-3 font-mono text-slate-300">
                        {m.classroom_code || '—'}
                      </td>
                      <td className="py-2.5 text-right">
                        {canManageLicenseSeats && onReleaseMember ? (
                          <button
                            type="button"
                            onClick={() => onReleaseMember(m.id, m.display_name)}
                            className="rounded border border-rose-400/40 bg-rose-500/15 px-2.5 py-1 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/25"
                          >
                            Lepas Kursi
                          </button>
                        ) : (
                          <span className="text-slate-500">Aktif</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function KpiCard({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="glass rounded-xl p-3.5">
      <p className="text-[11px] text-slate-400">{label}</p>
      <p className={`mt-1 text-xl font-extrabold ${tone}`}>{value}</p>
    </div>
  );
}
