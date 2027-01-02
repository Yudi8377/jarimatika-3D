import { useEffect, useMemo, useState } from 'react';
import {
  defaultSchoolSettings,
  deleteSchoolGuardian,
  deleteSchoolRosterEntry,
  getSubscribedJarimatikaModules,
  upsertSchoolCurriculumUnit,
  upsertSchoolGuardian,
  upsertSchoolRosterEntry,
  upsertSchoolSettings,
  type SchoolClassroom,
  type SchoolGuardian,
  type SchoolLicenseInfo,
  type SchoolMemberProgress,
  type SchoolOperationStat,
  type SchoolRosterEntry,
  type SchoolSettings,
} from '../../lib/schoolPanel';
import {
  buildStructuredCurriculum,
  type ResolvedCurriculumUnit,
  type SchoolCurriculumUnitOverride,
} from '../../lib/structuredCurriculum';
import {
  generateAutoCurriculumPackage,
  generateAutoStudentRapors,
  loadGeneratedCurriculumPackage,
  type GeneratedCurriculumPackage,
} from '../../lib/curriculumAutoGenerator';
import {
  appendParentDeliveryLog,
  loadParentDeliveryLogs,
  type ParentDeliveryLog,
  type ParentMessageTemplateKind,
  type ParentReportPayload,
} from '../../lib/parentMessaging';
import { AutoCurriculumStudio } from './AutoCurriculumStudio';
import { ParentCommsModal, type ParentCommsTarget } from './ParentCommsModal';
import { PixarMenuIcon, type PixarIconName } from '../PixarMenuIcon';

export type SchoolWorkspaceTab =
  | 'classes'
  | 'curriculum'
  | 'master'
  | 'reports'
  | 'print'
  | 'settings'
  | 'license';

export interface SchoolWorkspaceProps {
  license: SchoolLicenseInfo;
  classrooms: SchoolClassroom[];
  members: SchoolMemberProgress[];
  operationStats: SchoolOperationStat[];
  guardians: SchoolGuardian[];
  rosterEntries: SchoolRosterEntry[];
  settings?: SchoolSettings | null;
  curriculumUnits?: SchoolCurriculumUnitOverride[];
  isLivePostgres?: boolean;
  canManageLicenseSeats?: boolean;
  canCreateClassroom?: boolean;
  onCreateClassroom?: (name: string, level: string) => Promise<void>;
  onReleaseMember?: (memberId: string, displayName: string) => Promise<void>;
  onSimulateUnit?: (unit: ResolvedCurriculumUnit) => void;
  onRefresh?: () => Promise<void>;
  onAudit?: (module: string, action: string, target: string) => Promise<void>;
  initialTab?: SchoolWorkspaceTab;
}

type MainTab = SchoolWorkspaceTab;
type MasterSubTab = 'teachers' | 'students' | 'guardians' | 'modules';
type PrintMode =
  | 'class_student_report'
  | 'auto_rapor_report'
  | 'master_roster_report'
  | 'subscribed_modules_report';

export function SchoolWorkspace({
  license,
  classrooms,
  members,
  operationStats,
  guardians,
  rosterEntries,
  settings: initialSettings,
  curriculumUnits = [],
  isLivePostgres = true,
  canManageLicenseSeats = true,
  canCreateClassroom = true,
  onCreateClassroom,
  onReleaseMember,
  onSimulateUnit,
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
  const [localCurriculumOverrides, setLocalCurriculumOverrides] =
    useState<SchoolCurriculumUnitOverride[]>(curriculumUnits);

  const [settingsForm, setSettingsForm] = useState<SchoolSettings>(() => ({
    ...defaultSchoolSettings(license),
    ...(initialSettings ?? {}),
    school_license_code: license.license_key,
  }));

  useEffect(() => {
    setSettingsForm({
      ...defaultSchoolSettings(license),
      ...(initialSettings ?? {}),
      school_license_code: license.license_key,
    });
  }, [license.license_key, license.holder_name, initialSettings]);

  useEffect(() => {
    setLocalCurriculumOverrides(curriculumUnits);
  }, [curriculumUnits]);

  const [selectedCurrLevel, setSelectedCurrLevel] = useState<string>(
    license.education_levels?.[0] ?? 'sd',
  );
  const [curriculumSubView, setCurriculumSubView] = useState<'units' | 'autogen'>('units');
  const [autoSeedUnit, setAutoSeedUnit] = useState<ResolvedCurriculumUnit | null>(null);
  const [autoPkg, setAutoPkg] = useState<GeneratedCurriculumPackage | null>(() =>
    loadGeneratedCurriculumPackage(license.license_key),
  );
  const [parentCommsOpen, setParentCommsOpen] = useState(false);
  const [parentCommsTargets, setParentCommsTargets] = useState<ParentCommsTarget[]>([]);
  const [deliveryLogs, setDeliveryLogs] = useState<ParentDeliveryLog[]>(() =>
    loadParentDeliveryLogs(license.license_key),
  );
  const [printRaporStudentKey, setPrintRaporStudentKey] = useState<string>('ALL');

  const [classLevel, setClassLevel] = useState(license.education_levels?.[0] ?? 'sd');
  const [rLevel, setRLevel] = useState(license.education_levels?.[0] ?? 'sd');

  useEffect(() => {
    const allowed = license.education_levels?.length ? license.education_levels : ['sd'];
    if (!allowed.includes(selectedCurrLevel)) setSelectedCurrLevel(allowed[0]);
    if (!allowed.includes(classLevel)) setClassLevel(allowed[0]);
    if (!allowed.includes(rLevel)) setRLevel(allowed[0]);
  }, [license.license_key, license.education_levels, selectedCurrLevel, classLevel, rLevel]);
  const [editingUnit, setEditingUnit] = useState<ResolvedCurriculumUnit | null>(null);
  const [uTargetAcc, setUTargetAcc] = useState(75);
  const [uMinPractice, setUMinPractice] = useState(5);
  const [uEnabled, setUEnabled] = useState(true);
  const [uNotes, setUNotes] = useState('');

  const effectiveGuardians = isLivePostgres ? guardians : localGuardians;
  const effectiveRoster = isLivePostgres ? rosterEntries : localRoster;
  const activeSettings = settingsForm;
  const kkmThreshold = activeSettings.kkm_threshold || 75;

  const resolvedCurriculum = useMemo(
    () =>
      buildStructuredCurriculum({
        educationLevels: license.education_levels,
        entitlements: license.entitlements,
        overrides: isLivePostgres ? curriculumUnits : localCurriculumOverrides,
        defaultKkm: kkmThreshold,
      }),
    [
      license.education_levels,
      license.entitlements,
      isLivePostgres,
      curriculumUnits,
      localCurriculumOverrides,
      kkmThreshold,
    ],
  );

  const levelFilteredCurriculum = useMemo(
    () => resolvedCurriculum.filter((u) => u.educationLevel === selectedCurrLevel),
    [resolvedCurriculum, selectedCurrLevel],
  );

  // Create Classroom state
  const [className, setClassName] = useState('');

  // Roster Form Modal/Drawer state (Guru / Siswa)
  const [rosterFormOpen, setRosterFormOpen] = useState(false);
  const [editingRosterId, setEditingRosterId] = useState<string | undefined>(undefined);
  const [rType, setRType] = useState<'teacher' | 'student'>('student');
  const [rName, setRName] = useState('');
  const [rIdentity, setRIdentity] = useState('');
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

  // Active Auto-Curriculum package (either explicitly generated by teacher or default baseline unit)
  const effectiveAutoPkg = useMemo(() => {
    if (autoPkg) return autoPkg;
    const baseUnit =
      resolvedCurriculum.find((u) => u.isEnabled) ?? resolvedCurriculum[0] ?? null;
    const lvl = baseUnit?.educationLevel ?? license.education_levels[0] ?? 'sd';
    return generateAutoCurriculumPackage({
      unit: baseUnit,
      educationLevel: lvl,
      targetObjective:
        baseUnit?.objective ??
        `Mencapai ketuntasan belajar Jarimatika 3D jenjang ${lvl.toUpperCase()} minimal ${kkmThreshold}%`,
      learningPattern: lvl === 'paud' ? 'rkh_tematik_harian' : 'mastery_3_step',
      durationWeeks: 4,
      sessionsPerWeek: lvl === 'paud' ? 3 : 2,
      targetAccuracy: baseUnit?.targetAccuracy ?? kkmThreshold,
      minPracticeCount: baseUnit?.minPracticeCount ?? 3,
      students: studentReportRows,
    });
  }, [autoPkg, resolvedCurriculum, license.education_levels, kkmThreshold, studentReportRows]);

  const autoRapors = useMemo(
    () =>
      generateAutoStudentRapors({
        pkg: effectiveAutoPkg,
        students: filteredReportStudents,
        curriculumUnits: resolvedCurriculum,
      }),
    [effectiveAutoPkg, filteredReportStudents, resolvedCurriculum],
  );

  const displayedPrintRapors = useMemo(() => {
    if (printRaporStudentKey === 'ALL') return autoRapors;
    return autoRapors.filter((r) => r.studentKey === printRaporStudentKey);
  }, [autoRapors, printRaporStudentKey]);

  const latestDeliveryByStudent = useMemo(() => {
    const map = new Map<string, ParentDeliveryLog>();
    for (const log of deliveryLogs) {
      if (!map.has(log.studentKey)) map.set(log.studentKey, log);
    }
    return map;
  }, [deliveryLogs]);

  function openParentCommsForStudents(
    rows: typeof studentReportRows,
    defaultTemplate: ParentMessageTemplateKind = 'auto_rapor',
  ) {
    const targets: ParentCommsTarget[] = rows.map((s) => {
      const rapor = autoRapors.find((r) => r.studentKey === s.key);
      const acc = s.total_attempts
        ? Math.round((s.correct_attempts / s.total_attempts) * 100)
        : 0;
      const payload: ParentReportPayload = {
        schoolName: activeSettings.school_name || license.holder_name,
        academicYear: activeSettings.academic_year,
        semester: activeSettings.semester,
        kkmThreshold: rapor?.kkmTarget ?? kkmThreshold,
        principalName: activeSettings.principal_name,
        teacherName: teachers[0]?.full_name || 'Guru Pengampu Jarimatika 3D',
        studentName: s.name,
        nisn: s.nisn,
        classroomCode: s.classroom_code,
        educationLevel: s.education_level,
        guardianName: s.guardian_name,
        guardianPhone: s.guardian_phone,
        totalAttempts: s.total_attempts,
        correctAttempts: s.correct_attempts,
        accuracyPct: acc,
        rubricCode: rapor?.rubricCode,
        rubricLabel: rapor?.rubricLabel,
        narrativeText: rapor?.autoNarrative,
        activeCurriculumTitle: `${effectiveAutoPkg.unitCode} · ${effectiveAutoPkg.title}`,
        homeGuideTip: rapor?.homeRecommendation ?? effectiveAutoPkg.homeGuideSummary,
      };
      return {
        studentKey: s.key,
        payload,
        defaultTemplate,
      };
    });
    if (!targets.length) return;
    setParentCommsTargets(targets);
    setParentCommsOpen(true);
  }

  function openParentCommsForGuardian(g: SchoolGuardian) {
    const linkedStudent = studentReportRows.find(
      (s) =>
        s.guardian_name.trim().toLowerCase() === g.full_name.trim().toLowerCase() ||
        (g.phone && s.guardian_phone === g.phone),
    );
    if (linkedStudent) {
      openParentCommsForStudents(
        [{ ...linkedStudent, guardian_phone: g.phone || linkedStudent.guardian_phone }],
        'daily_progress',
      );
      return;
    }
    const payload: ParentReportPayload = {
      schoolName: activeSettings.school_name || license.holder_name,
      academicYear: activeSettings.academic_year,
      semester: activeSettings.semester,
      kkmThreshold,
      principalName: activeSettings.principal_name,
      teacherName: teachers[0]?.full_name || 'Guru Pengampu Jarimatika 3D',
      studentName: 'Putra/Putri Bapak/Ibu',
      classroomCode: classrooms[0]?.class_code || '—',
      educationLevel: license.education_levels[0] || 'sd',
      guardianName: g.full_name,
      guardianPhone: g.phone,
      totalAttempts: 0,
      correctAttempts: 0,
      accuracyPct: 0,
      activeCurriculumTitle: `${effectiveAutoPkg.unitCode} · ${effectiveAutoPkg.title}`,
      homeGuideTip: effectiveAutoPkg.homeGuideSummary,
    };
    setParentCommsTargets([
      {
        studentKey: `guardian-${g.id}`,
        payload,
        defaultTemplate: 'rkh_home_guide',
      },
    ]);
    setParentCommsOpen(true);
  }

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

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      if (isLivePostgres) {
        const saved = await upsertSchoolSettings({
          ...settingsForm,
          school_license_code: license.license_key,
        });
        setSettingsForm(saved);
        await onRefresh?.();
      }
      await onAudit?.(
        'Kop Surat & Identitas',
        'Simpan Identitas Sekolah',
        `${settingsForm.school_name} (${license.license_key})`,
      );
      setMsg(
        `Identitas & Kop Surat "${settingsForm.school_name}" berhasil disimpan dan otomatis diterapkan ke dokumen cetak.`,
      );
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Gagal menyimpan pengaturan sekolah.');
    } finally {
      setBusy(false);
    }
  }

  function handleLogoUpload(file?: File) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 180;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          setSettingsForm((prev) => ({
            ...prev,
            logo_data_url: canvas.toDataURL('image/png'),
          }));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  }

  function openUnitEditor(u: ResolvedCurriculumUnit) {
    setEditingUnit(u);
    setUTargetAcc(u.targetAccuracy);
    setUMinPractice(u.minPracticeCount);
    setUEnabled(u.isEnabled);
    setUNotes(u.teacherNotes);
  }

  async function handleSaveCurriculumUnit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingUnit) return;
    setBusy(true);
    setErr(null);
    setMsg(null);
    const payload: SchoolCurriculumUnitOverride & { school_license_code?: string } = {
      school_license_code: license.license_key,
      unit_code: editingUnit.unitCode,
      education_level: editingUnit.educationLevel,
      fase_label: editingUnit.faseLabel,
      grade_label: editingUnit.gradeLabel,
      order_index: editingUnit.orderIndex,
      title: editingUnit.title,
      operation_id: editingUnit.operationId,
      problem_variant: editingUnit.problemVariant ?? '',
      prerequisite_unit_code: editingUnit.prerequisiteUnitCode ?? '',
      target_accuracy: uTargetAcc,
      min_practice_count: uMinPractice,
      teacher_notes: uNotes.trim(),
      is_enabled: uEnabled,
    };
    try {
      if (isLivePostgres) {
        await upsertSchoolCurriculumUnit(payload);
        await onRefresh?.();
      } else {
        setLocalCurriculumOverrides((prev) => {
          const exists = prev.some((x) => x.unit_code === payload.unit_code);
          return exists
            ? prev.map((x) => (x.unit_code === payload.unit_code ? payload : x))
            : [...prev, payload];
        });
      }
      await onAudit?.(
        'Kurikulum Sekolah',
        'Sesuaikan Unit Kurikulum',
        `${editingUnit.unitCode} (${license.license_key})`,
      );
      setEditingUnit(null);
      setMsg(`Unit kurikulum ${editingUnit.unitCode} (${editingUnit.title}) diperbarui.`);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Gagal memperbarui unit kurikulum.');
    } finally {
      setBusy(false);
    }
  }

  async function quickToggleUnit(u: ResolvedCurriculumUnit) {
    setBusy(true);
    setErr(null);
    const payload: SchoolCurriculumUnitOverride & { school_license_code?: string } = {
      school_license_code: license.license_key,
      unit_code: u.unitCode,
      education_level: u.educationLevel,
      fase_label: u.faseLabel,
      grade_label: u.gradeLabel,
      order_index: u.orderIndex,
      title: u.title,
      operation_id: u.operationId,
      problem_variant: u.problemVariant ?? '',
      prerequisite_unit_code: u.prerequisiteUnitCode ?? '',
      target_accuracy: u.targetAccuracy,
      min_practice_count: u.minPracticeCount,
      teacher_notes: u.teacherNotes,
      is_enabled: !u.isEnabled,
    };
    try {
      if (isLivePostgres) {
        await upsertSchoolCurriculumUnit(payload);
        await onRefresh?.();
      } else {
        setLocalCurriculumOverrides((prev) => {
          const exists = prev.some((x) => x.unit_code === payload.unit_code);
          return exists
            ? prev.map((x) => (x.unit_code === payload.unit_code ? payload : x))
            : [...prev, payload];
        });
      }
      setMsg(`Unit ${u.unitCode} sekarang ${!u.isEnabled ? 'diaktifkan' : 'dinonaktifkan'}.`);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Gagal mengubah status unit kurikulum.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="no-print glass flex flex-wrap items-center justify-between gap-4 rounded-2xl border-cyan-400/30 p-5">
        <div className="flex items-center gap-3.5">
          {activeSettings.logo_data_url ? (
            <img
              src={activeSettings.logo_data_url}
              alt="Logo Sekolah"
              className="h-14 w-14 rounded-xl border border-white/15 bg-white object-contain p-1"
            />
          ) : (
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-cyan-400/30 bg-cyan-500/15 text-2xl">
              🏫
            </div>
          )}
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500/15 px-3 py-0.5 text-[11px] font-bold text-cyan-200">
              {license.plan} · {license.status} · TA {activeSettings.academic_year} (
              {activeSettings.semester}) · KKM {kkmThreshold}%
            </span>
            <h2 className="mt-1.5 text-xl font-extrabold text-white">
              {activeSettings.school_name || license.holder_name}
            </h2>
            <p className="mt-0.5 text-xs text-slate-300">
              {activeSettings.npsn ? (
                <>
                  NPSN: <b className="text-white">{activeSettings.npsn}</b> ·{' '}
                </>
              ) : null}
              Lisensi: <code className="font-bold text-cyan-300">{license.license_key}</code> ·
              Jenjang: <b>{license.education_levels.map((l) => l.toUpperCase()).join(', ')}</b> ·
              Berlaku s.d. {new Date(license.expires_at).toLocaleDateString('id-ID')}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab('settings')}
            className="rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3.5 py-2 text-xs font-bold text-cyan-100 hover:bg-cyan-500/25"
          >
            🏛️ Kop Surat &amp; Sekolah
          </button>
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
            ['classes', `Kelas & Progres (${classrooms.length})`, 'school'],
            ['curriculum', `Kurikulum & Alur Belajar (${resolvedCurriculum.filter((u) => u.isEnabled).length})`, 'program'],
            ['master', `Master Data (${teachers.length + students.length + effectiveGuardians.length})`, 'dashboard'],
            ['reports', `Laporan Analitik (${studentReportRows.length})`, 'progress'],
            ['print', 'Cetak Laporan Resmi (PDF)', 'practice'],
            ['settings', 'Kop Surat & Identitas Sekolah', 'home'],
            ['license', `Kuota Lisensi (${license.used_seats}/${license.max_seats})`, 'enterprise'],
          ] as Array<readonly [MainTab, string, PixarIconName]>
        ).map(([id, label, iconName]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`group flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              tab === id
                ? 'bg-brand-500 text-white shadow-soft'
                : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            <PixarMenuIcon name={iconName} size={20} />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* TAB: KURIKULUM TERSTRUKTUR PER JENJANG + AUTO GENERATOR */}
      {tab === 'curriculum' && (
        <div className="space-y-4">
          <div className="glass flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-400/25 p-3.5 text-xs">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setCurriculumSubView('units')}
                className={`rounded-xl px-4 py-2 font-bold transition ${
                  curriculumSubView === 'units'
                    ? 'bg-cyan-500 text-slate-950'
                    : 'border border-white/10 bg-white/5 text-slate-200 hover:bg-white/10'
                }`}
              >
                🗺️ Daftar Unit Kurikulum ({levelFilteredCurriculum.length})
              </button>
              <button
                type="button"
                onClick={() => setCurriculumSubView('autogen')}
                className={`rounded-xl px-4 py-2 font-bold transition ${
                  curriculumSubView === 'autogen'
                    ? 'bg-gradient-to-r from-violet-500 to-cyan-500 text-slate-950 shadow-lg'
                    : 'border border-violet-400/35 bg-violet-500/15 text-violet-100 hover:bg-violet-500/25'
                }`}
              >
                ✨ Auto Generator Kurikulum, Jadwal, Kelompok, RKH &amp; Rapor
              </button>
            </div>
            <span className="text-[11px] text-slate-300">
              {autoPkg
                ? `Paket Aktif: ${autoPkg.unitCode} · ${autoPkg.totalSessions} RKH & Rapor Siap`
                : 'Klik unit atau tab Auto Generator untuk membuat RKH & Rapor otomatis'}
            </span>
          </div>

          {curriculumSubView === 'autogen' ? (
            <AutoCurriculumStudio
              license={license}
              settings={activeSettings}
              curriculumUnits={resolvedCurriculum}
              classrooms={classrooms}
              students={studentReportRows}
              seedUnit={autoSeedUnit}
              teacherName={teachers[0]?.full_name}
              onSimulateUnit={onSimulateUnit}
              onPackageGenerated={(generated) => {
                setAutoPkg(generated);
              }}
              onApplyToUnit={async (unit, targetAcc, minPrac, notes) => {
                const payload: SchoolCurriculumUnitOverride & { school_license_code?: string } = {
                  school_license_code: license.license_key,
                  unit_code: unit.unitCode,
                  education_level: unit.educationLevel,
                  fase_label: unit.faseLabel,
                  grade_label: unit.gradeLabel,
                  order_index: unit.orderIndex,
                  title: unit.title,
                  operation_id: unit.operationId,
                  problem_variant: unit.problemVariant ?? '',
                  prerequisite_unit_code: unit.prerequisiteUnitCode ?? '',
                  target_accuracy: targetAcc,
                  min_practice_count: minPrac,
                  teacher_notes: notes,
                  is_enabled: true,
                };
                if (isLivePostgres) {
                  await upsertSchoolCurriculumUnit(payload);
                  await onRefresh?.();
                } else {
                  setLocalCurriculumOverrides((prev) => {
                    const exists = prev.some((x) => x.unit_code === payload.unit_code);
                    return exists
                      ? prev.map((x) => (x.unit_code === payload.unit_code ? payload : x))
                      : [...prev, payload];
                  });
                }
              }}
              onOpenParentSend={(targets) => {
                setParentCommsTargets(targets);
                setParentCommsOpen(true);
              }}
              onOpenPrintAutoRapor={(generated) => {
                setAutoPkg(generated);
                setPrintMode('auto_rapor_report');
                setPrintRaporStudentKey('ALL');
                setTab('print');
              }}
            />
          ) : (
            <div className="glass rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-extrabold text-white">
                    🗺️ Kurikulum Terstruktur &amp; Alur Pembelajaran Sekolah
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-300">
                    Disusun berjenjang sesuai Kurikulum Merdeka (Fase → Kelas → Prasyarat → Target KKM{' '}
                    {kkmThreshold}%) khusus jenjang langganan sekolah ini:{' '}
                    <b className="text-cyan-300">
                      {license.education_levels.map((l) => l.toUpperCase()).join(', ')}
                    </b>
                    .
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {license.education_levels.map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setSelectedCurrLevel(lvl)}
                      className={`rounded-lg px-3.5 py-1.5 text-xs font-bold uppercase transition ${
                        selectedCurrLevel === lvl
                          ? 'bg-cyan-500 text-slate-950'
                          : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      Jenjang {lvl}
                    </button>
                  ))}
                </div>
              </div>

              {editingUnit && (
                <form
                  onSubmit={handleSaveCurriculumUnit}
                  className="grid gap-3 rounded-xl border border-cyan-400/40 bg-cyan-500/10 p-4 text-xs sm:grid-cols-4"
                >
                  <div className="sm:col-span-4 flex items-center justify-between">
                    <p className="font-bold text-cyan-200">
                      ✏️ Pengaturan Unit {editingUnit.unitCode}: {editingUnit.title} ({editingUnit.gradeLabel})
                    </p>
                    <button
                      type="button"
                      onClick={() => setEditingUnit(null)}
                      className="text-slate-400 hover:text-white"
                    >
                      ✕ Tutup
                    </button>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-300">Target KKM Unit (%)</label>
                    <input
                      type="number"
                      min={50}
                      max={100}
                      value={uTargetAcc}
                      onChange={(e) => setUTargetAcc(Number(e.target.value))}
                      className="w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-1.5 text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-300">Min. Latihan Tuntas</label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={uMinPractice}
                      onChange={(e) => setUMinPractice(Number(e.target.value))}
                      className="w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-1.5 text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-300">Status Unit untuk Siswa</label>
                    <select
                      value={uEnabled ? 'enabled' : 'disabled'}
                      onChange={(e) => setUEnabled(e.target.value === 'enabled')}
                      className="w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-1.5 text-white"
                    >
                      <option value="enabled">Aktif di Jalur Belajar</option>
                      <option value="disabled">Disembunyikan / Nonaktif</option>
                    </select>
                  </div>
                  <div className="sm:col-span-4">
                    <label className="mb-1 block text-[11px] text-slate-300">Catatan / Instruksi Guru Pengampu</label>
                    <input
                      value={uNotes}
                      onChange={(e) => setUNotes(e.target.value)}
                      placeholder="cth. Wajib didampingi peraga tangan kanan-kiri selama 10 menit awal kelas…"
                      className="w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-1.5 text-white"
                    />
                  </div>
                  <div className="sm:col-span-4 flex justify-end">
                    <button
                      type="submit"
                      disabled={busy}
                      className="rounded-lg bg-cyan-500 px-4 py-1.5 font-bold text-slate-950 hover:bg-cyan-400"
                    >
                      {busy ? 'Menyimpan…' : 'Simpan Pengaturan Unit'}
                    </button>
                  </div>
                </form>
              )}

              {/* Sequential Timeline Cards */}
              <div className="space-y-3">
                {levelFilteredCurriculum.map((u, idx) => (
                  <div
                    key={u.unitCode}
                    className={`relative rounded-2xl border p-4 transition ${
                      u.isEnabled
                        ? 'border-white/15 bg-slate-900/65 hover:border-cyan-400/35'
                        : 'border-white/5 bg-white/[0.02] opacity-60'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cyan-500/20 font-mono text-xs font-extrabold text-cyan-200">
                          {idx + 1}
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span className="rounded bg-brand-500/20 px-2 py-0.5 font-bold text-brand-200">
                              {u.faseLabel} · {u.gradeLabel}
                            </span>
                            <span className="font-mono text-slate-400">{u.unitCode}</span>
                            {u.prerequisiteUnitCode ? (
                              <span className="rounded bg-amber-500/15 px-2 py-0.5 text-amber-200">
                                Prasyarat: {u.prerequisiteUnitCode}
                              </span>
                            ) : (
                              <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-200">
                                Unit Pembuka
                              </span>
                            )}
                            <span className="rounded bg-slate-800 px-2 py-0.5 text-cyan-200">
                              {u.validation.badge}
                            </span>
                          </div>
                          <h4 className="mt-1.5 text-sm font-bold text-white">{u.title}</h4>
                          <p className="mt-0.5 text-xs text-slate-300">{u.objective}</p>
                          <p className="mt-1.5 text-[11px] text-slate-400">
                            Target Ketuntasan: <b className="text-emerald-300">{u.targetAccuracy}%</b> ·
                            Min. Latihan: <b className="text-white">{u.minPracticeCount} soal</b> ·
                            Operasi: <code className="text-cyan-300">{u.operationId}</code>
                          </p>
                          {u.teacherNotes && (
                            <p className="mt-1.5 rounded-lg border border-amber-400/25 bg-amber-500/10 px-2.5 py-1 text-[11px] text-amber-100">
                              📝 Catatan Guru: {u.teacherNotes}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setAutoSeedUnit(u);
                            setCurriculumSubView('autogen');
                          }}
                          className="rounded-lg border border-violet-400/45 bg-violet-500/20 px-3 py-1.5 text-xs font-bold text-violet-100 hover:bg-violet-500/30"
                        >
                          ✨ Auto-Generate Kurikulum &amp; RKH
                        </button>
                        {onSimulateUnit && (
                          <button
                            type="button"
                            onClick={() => onSimulateUnit(u)}
                            className="rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400"
                          >
                            🖐️ Simulasikan 3D
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openUnitEditor(u)}
                          className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/10"
                        >
                          ✏️ Atur KKM &amp; Catatan
                        </button>
                        <button
                          type="button"
                          onClick={() => quickToggleUnit(u)}
                          className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${
                            u.isEnabled
                              ? 'bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                              : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                          }`}
                        >
                          {u.isEnabled ? '✓ Aktif' : 'Nonaktif'}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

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
                            onClick={() => openParentCommsForGuardian(g)}
                            className="mr-2 rounded bg-emerald-500/20 px-2 py-0.5 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/30"
                            title="Kirim Laporan via WhatsApp atau SMS"
                          >
                            💬 WA / SMS
                          </button>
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

      {/* TAB 3: LAPORAN ANALITIK (PER KELAS & PER SISWA + KIRIM WA/SMS + RAPOR) */}
      {tab === 'reports' && (
        <div className="space-y-5">
          {/* Laporan Per Kelas */}
          <div className="glass rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white">📊 Rekap Performa Per Kelas</h3>
              {deliveryLogs.length > 0 && (
                <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-200">
                  ✓ {deliveryLogs.length} Laporan Orang Tua Terkirim
                </span>
              )}
            </div>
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
                    <th className="py-2 pr-3">Kecepatan</th>
                    <th className="py-2 text-right">Kirim Ortu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {classReportRows.map((c) => {
                    const clsRows = studentReportRows.filter(
                      (s) => s.classroom_code === c.class_code,
                    );
                    return (
                      <tr key={c.class_code}>
                        <td className="py-2.5 pr-3 font-semibold text-white">{c.class_name}</td>
                        <td className="py-2.5 pr-3 font-mono text-cyan-300">{c.class_code}</td>
                        <td className="py-2.5 pr-3 text-slate-300">{c.teacher_name}</td>
                        <td className="py-2.5 pr-3 text-white">{c.student_count}</td>
                        <td className="py-2.5 pr-3 text-slate-200">{c.total_attempts}</td>
                        <td className="py-2.5 pr-3 font-bold text-emerald-300">{c.accuracy_pct}%</td>
                        <td className="py-2.5 pr-3 text-slate-400">
                          {c.avg_ms ? `${(c.avg_ms / 1000).toFixed(1)} dtk` : '—'}
                        </td>
                        <td className="py-2.5 text-right">
                          <button
                            type="button"
                            disabled={clsRows.length === 0}
                            onClick={() => openParentCommsForStudents(clsRows, 'auto_rapor')}
                            className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/30 disabled:opacity-40"
                          >
                            💬 Siaran Kelas ({clsRows.length})
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Laporan Per Siswa */}
          <div className="glass rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white">
                🎓 Laporan Kemajuan, Ketuntasan &amp; Kirim Laporan ke Orang Tua
              </h3>
              <div className="flex flex-wrap gap-2">
                {filteredReportStudents.length > 0 && (
                  <button
                    type="button"
                    onClick={() => openParentCommsForStudents(filteredReportStudents, 'auto_rapor')}
                    className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-emerald-400"
                  >
                    💬 Kirim Massal WA / SMS ({filteredReportStudents.length})
                  </button>
                )}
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
                    <th className="py-2 pr-3">Wali Murid &amp; HP</th>
                    <th className="py-2 pr-3">Latihan</th>
                    <th className="py-2 pr-3">Akurasi</th>
                    <th className="py-2 pr-3">Ketuntasan (KKM {kkmThreshold}%)</th>
                    <th className="py-2 text-right">WA / SMS / Rapor</th>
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
                        : acc >= kkmThreshold
                          ? 'Tuntas (Baik)'
                          : 'Perlu Bimbingan';
                    const lastLog = latestDeliveryByStudent.get(s.key);
                    return (
                      <tr key={s.key}>
                        <td className="py-2.5 pr-3 font-semibold text-white">{s.name}</td>
                        <td className="py-2.5 pr-3 font-mono text-slate-300">{s.nisn}</td>
                        <td className="py-2.5 pr-3 font-mono text-cyan-300">{s.classroom_code}</td>
                        <td className="py-2.5 pr-3 text-slate-300">
                          <div>{s.guardian_name}</div>
                          {s.guardian_phone && (
                            <div className="font-mono text-[10px] text-cyan-300">
                              {s.guardian_phone}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 text-slate-200">
                          {s.correct_attempts}/{s.total_attempts}
                        </td>
                        <td className="py-2.5 pr-3 font-bold text-emerald-300">{acc}%</td>
                        <td className="py-2.5 pr-3">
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
                          {lastLog && (
                            <div className="mt-1 text-[10px] text-emerald-300">
                              ✓ Terkirim ({lastLog.channel.toUpperCase()})
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex flex-wrap justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => openParentCommsForStudents([s], 'auto_rapor')}
                              className="rounded-lg bg-emerald-500/20 px-2 py-1 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/30"
                              title="Kirim Laporan ke Orang Tua via WhatsApp atau SMS"
                            >
                              💬 WA / 📱 SMS
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setPrintMode('auto_rapor_report');
                                setPrintRaporStudentKey(s.key);
                                setTab('print');
                              }}
                              className="rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-2 py-1 text-[11px] font-bold text-cyan-200 hover:bg-cyan-500/25"
                              title="Lihat & Cetak Rapor Otomatis A4"
                            >
                              📄 Rapor
                            </button>
                          </div>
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

      {/* TAB 4: CETAK LAPORAN RESMI & RAPOR OTOMATIS (PRINT / PDF) */}
      {tab === 'print' && (
        <div className="space-y-4">
          <div className="no-print glass flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-white">Jenis Dokumen Cetak:</span>
              <select
                value={printMode}
                onChange={(e) => setPrintMode(e.target.value as PrintMode)}
                className="rounded-lg border border-white/15 bg-slate-900 px-3 py-1.5 text-white"
              >
                <option value="class_student_report">Laporan Rekap Kelas &amp; Progres Siswa</option>
                <option value="auto_rapor_report">
                  📄 Rapor Perkembangan Otomatis per Siswa (A4)
                </option>
                <option value="master_roster_report">Laporan Master Data Guru, Siswa &amp; Wali</option>
                <option value="subscribed_modules_report">Laporan Modul Jarimatika Langganan</option>
              </select>

              {printMode === 'auto_rapor_report' && (
                <select
                  value={printRaporStudentKey}
                  onChange={(e) => setPrintRaporStudentKey(e.target.value)}
                  className="rounded-lg border border-cyan-400/40 bg-slate-900 px-3 py-1.5 text-cyan-200"
                >
                  <option value="ALL">Semua Siswa ({autoRapors.length} Lembar A4)</option>
                  {autoRapors.map((r) => (
                    <option key={r.studentKey} value={r.studentKey}>
                      {r.studentName} ({r.rubricCode} · {r.accuracyPct}%)
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {printMode === 'auto_rapor_report' && displayedPrintRapors.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const matched = filteredReportStudents.filter((s) =>
                      displayedPrintRapors.some((r) => r.studentKey === s.key),
                    );
                    openParentCommsForStudents(matched, 'auto_rapor');
                  }}
                  className="rounded-xl bg-emerald-500 px-3.5 py-2 font-extrabold text-slate-950 hover:bg-emerald-400"
                >
                  💬 Kirim Rapor via WA / SMS ({displayedPrintRapors.length})
                </button>
              )}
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

          {printMode === 'auto_rapor_report' ? (
            <div className="space-y-6">
              {displayedPrintRapors.length === 0 ? (
                <div className="glass rounded-2xl p-6 text-center text-xs text-slate-300">
                  Belum ada data siswa yang sesuai filter untuk dicetak rapornya.
                </div>
              ) : (
                displayedPrintRapors.map((r, rIdx) => (
                  <div
                    key={r.studentKey}
                    className={`print-sheet rounded-2xl bg-white p-8 text-slate-900 shadow-xl ${
                      rIdx < displayedPrintRapors.length - 1 ? 'print-page-break' : ''
                    }`}
                  >
                    {/* Kop Surat Sekolah */}
                    <div className="flex items-center gap-4 border-b-4 border-double border-slate-900 pb-4">
                      {activeSettings.logo_data_url ? (
                        <img
                          src={activeSettings.logo_data_url}
                          alt="Logo Sekolah"
                          className="h-20 w-20 shrink-0 object-contain"
                        />
                      ) : (
                        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg border-2 border-slate-300 text-3xl">
                          🏫
                        </div>
                      )}
                      <div className="flex-1 text-center">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                          {activeSettings.institution_foundation ||
                            'DINAS PENDIDIKAN / YAYASAN PENYELENGGARA'}
                        </p>
                        <h2 className="mt-0.5 text-2xl font-extrabold uppercase text-slate-900">
                          {activeSettings.school_name || license.holder_name}
                        </h2>
                        <p className="mt-0.5 text-[11px] text-slate-700">
                          {activeSettings.address ||
                            'Alamat sekolah belum diatur di Pengaturan Sekolah'}
                        </p>
                        <p className="mt-0.5 text-[10px] text-slate-600">
                          {activeSettings.npsn ? `NPSN: ${activeSettings.npsn} · ` : ''}
                          {activeSettings.accreditation
                            ? `Akreditasi: ${activeSettings.accreditation} · `
                            : ''}
                          {activeSettings.phone ? `Telp: ${activeSettings.phone}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 text-center">
                      <p className="text-sm font-extrabold uppercase tracking-wide text-slate-900">
                        RAPOR CAPAIAN PERKEMBANGAN JARIMATIKA 3D
                      </p>
                      <p className="text-[11px] text-slate-600">
                        Kurikulum Terstruktur: <b>{effectiveAutoPkg.unitCode}</b> (
                        {effectiveAutoPkg.faseLabel} · {effectiveAutoPkg.gradeLabel}) · TA{' '}
                        <b>{activeSettings.academic_year}</b> Semester{' '}
                        <b>{activeSettings.semester}</b>
                      </p>
                    </div>

                    {/* Identitas Siswa */}
                    <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-slate-300 p-3 text-xs">
                      <div>
                        <p>
                          Nama Peserta Didik: <b>{r.studentName}</b>
                        </p>
                        <p>
                          NISN / NIS: <b>{r.nisn}</b>
                        </p>
                        <p>
                          Kelas / Jenjang: <b>{r.classroomCode}</b> ({r.educationLevel.toUpperCase()})
                        </p>
                      </div>
                      <div>
                        <p>
                          Orang Tua / Wali: <b>{r.guardianName}</b>
                        </p>
                        <p>
                          Kelompok Diferensiasi: <b>Kelompok {r.groupAssigned}</b>
                        </p>
                        <p>
                          Predikat Capaian:{' '}
                          <b>
                            {r.rubricCode} — {r.rubricLabel} ({r.accuracyPct}%)
                          </b>
                        </p>
                      </div>
                    </div>

                    {/* Tabel Nilai Unit Terkait */}
                    <div className="mt-4">
                      <h3 className="mb-1.5 text-xs font-bold uppercase text-slate-800">
                        A. Rekap Capaian Unit Kurikulum ({effectiveAutoPkg.patternLabel})
                      </h3>
                      <table className="w-full border-collapse text-xs">
                        <thead>
                          <tr className="bg-slate-100">
                            <th className="border border-slate-300 p-2 text-left">Kode Unit</th>
                            <th className="border border-slate-300 p-2 text-left">Materi / Fokus</th>
                            <th className="border border-slate-300 p-2 text-center">KKM</th>
                            <th className="border border-slate-300 p-2 text-center">Capaian</th>
                            <th className="border border-slate-300 p-2 text-center">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {r.unitScores.map((us) => (
                            <tr key={us.unitCode}>
                              <td className="border border-slate-300 p-2 font-mono">{us.unitCode}</td>
                              <td className="border border-slate-300 p-2">{us.title}</td>
                              <td className="border border-slate-300 p-2 text-center">
                                {us.targetPct}%
                              </td>
                              <td className="border border-slate-300 p-2 text-center font-bold">
                                {us.estimatedScore}%
                              </td>
                              <td className="border border-slate-300 p-2 text-center font-semibold">
                                {us.status}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Narasi Deskriptif Auto-Rapor */}
                    <div className="mt-4 space-y-2 rounded-lg border border-slate-300 p-3 text-xs">
                      <p className="font-bold uppercase text-slate-800">
                        B. Deskripsi Perkembangan Belajar Otomatis
                      </p>
                      <p className="leading-relaxed text-slate-800">{r.autoNarrative}</p>
                      <p className="border-t border-slate-200 pt-2 text-slate-700">
                        <b>Rekomendasi Pendampingan di Rumah:</b> {r.homeRecommendation}
                      </p>
                    </div>

                    {/* 3-Kolom Tanda Tangan Resmi */}
                    <div className="mt-8 grid grid-cols-3 gap-4 text-center text-xs print-no-break">
                      <div>
                        <p>Mengetahui,</p>
                        <p className="font-bold">Orang Tua / Wali Murid</p>
                        <div className="mx-auto mt-14 w-44 border-t border-slate-700 pt-1">
                          <p className="font-semibold">
                            {r.guardianName !== '—'
                              ? r.guardianName
                              : '( ............................ )'}
                          </p>
                        </div>
                      </div>
                      <div>
                        <p>Mengetahui,</p>
                        <p className="font-bold">Kepala Sekolah</p>
                        <div className="mx-auto mt-14 w-44 border-t border-slate-700 pt-1">
                          <p className="font-semibold">
                            {activeSettings.principal_name || '( ............................ )'}
                          </p>
                          <p className="text-[10px] text-slate-500">
                            {activeSettings.principal_nip
                              ? `NIP. ${activeSettings.principal_nip}`
                              : 'NIP. ........................'}
                          </p>
                        </div>
                      </div>
                      <div>
                        <p>
                          {activeSettings.report_city || 'Indonesia'}, {todayFormatted}
                        </p>
                        <p className="font-bold">Guru Pengampu Jarimatika 3D</p>
                        <div className="mx-auto mt-14 w-44 border-t border-slate-700 pt-1">
                          <p className="font-semibold">
                            {teachers[0]?.full_name ?? '( ............................ )'}
                          </p>
                          <p className="text-[10px] text-slate-500">
                            {teachers[0]?.identity_number
                              ? `NIP. ${teachers[0].identity_number}`
                              : `Lisensi: ${license.license_key}`}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            /* Printable Institutional Paper Sheet */
            <div className="print-sheet rounded-2xl bg-white p-8 text-slate-900 shadow-xl">
            <div className="flex items-center gap-4 border-b-4 border-double border-slate-900 pb-4">
              {activeSettings.logo_data_url ? (
                <img
                  src={activeSettings.logo_data_url}
                  alt="Logo Sekolah"
                  className="h-20 w-20 shrink-0 object-contain"
                />
              ) : (
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg border-2 border-slate-300 text-3xl">
                  🏫
                </div>
              )}
              <div className="flex-1 text-center">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  {activeSettings.institution_foundation ||
                    'DINAS PENDIDIKAN / YAYASAN PENYELENGGARA'}
                </p>
                <h2 className="mt-0.5 text-2xl font-extrabold uppercase text-slate-900">
                  {activeSettings.school_name || license.holder_name}
                </h2>
                <p className="mt-0.5 text-[11px] text-slate-700">
                  {activeSettings.address || 'Alamat sekolah belum diatur di Pengaturan Sekolah'}
                </p>
                <p className="mt-0.5 text-[10px] text-slate-600">
                  {activeSettings.npsn ? `NPSN: ${activeSettings.npsn} · ` : ''}
                  {activeSettings.accreditation ? `Akreditasi: ${activeSettings.accreditation} · ` : ''}
                  {activeSettings.phone ? `Telp: ${activeSettings.phone} · ` : ''}
                  {activeSettings.email ? `Email: ${activeSettings.email} · ` : ''}
                  {activeSettings.website ? activeSettings.website : ''}
                </p>
              </div>
            </div>

            <div className="mt-3 text-center">
              <p className="text-sm font-extrabold uppercase tracking-wide text-slate-900">
                LAPORAN RESMI PROGRAM PEMBELAJARAN JARIMATIKA 3D
              </p>
              <p className="text-[11px] text-slate-600">
                Tahun Ajaran <b>{activeSettings.academic_year}</b> · Semester{' '}
                <b>{activeSettings.semester}</b> · KKM <b>{kkmThreshold}%</b> · Lisensi{' '}
                <b>{license.license_key}</b> · Jenjang{' '}
                <b>{license.education_levels.map((l) => l.toUpperCase()).join(', ')}</b>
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
                <p className="font-bold">Kepala Sekolah</p>
                <div className="mx-auto mt-14 w-56 border-t border-slate-700 pt-1">
                  <p className="font-semibold">
                    {activeSettings.principal_name || '( ........................................ )'}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {activeSettings.principal_nip
                      ? `NIP. ${activeSettings.principal_nip}`
                      : 'NIP. ..................................'}
                  </p>
                </div>
              </div>
              <div>
                <p>
                  {activeSettings.report_city || 'Indonesia'}, {todayFormatted}
                </p>
                <p className="font-bold">Operator / Guru Pengampu Jarimatika 3D</p>
                <div className="mx-auto mt-14 w-56 border-t border-slate-700 pt-1">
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
            {activeSettings.footer_note && (
              <p className="mt-6 border-t border-slate-200 pt-2 text-center text-[10px] text-slate-500">
                {activeSettings.footer_note}
              </p>
            )}
          </div>
          )}
        </div>
      )}

      {/* TAB: PENGATURAN IDENTITAS SEKOLAH & KOP SURAT */}
      {tab === 'settings' && (
        <div className="grid gap-5 lg:grid-cols-5">
          <form
            onSubmit={handleSaveSettings}
            className="glass space-y-3.5 rounded-2xl p-5 text-xs lg:col-span-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-extrabold text-white">
                  🏛️ Pengaturan Kop Surat &amp; Identitas Sekolah
                </h3>
                <p className="text-[11px] text-slate-400">
                  Data di bawah otomatis tampil pada portal SIM Sekolah dan kop surat cetak laporan
                  resmi A4.
                </p>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-emerald-500 px-4 py-2 font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
              >
                {busy ? 'Menyimpan…' : '💾 Simpan Kop Surat'}
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-slate-300">
                  Instansi Induk / Dinas Pendidikan / Yayasan (Baris 1 Kop Surat)
                </label>
                <input
                  value={settingsForm.institution_foundation}
                  onChange={(e) =>
                    setSettingsForm((p) => ({ ...p, institution_foundation: e.target.value }))
                  }
                  placeholder="cth. PEMERINTAH KOTA MOJOKERTO · DINAS PENDIDIKAN"
                  className="w-full rounded-lg border border-white/15 bg-slate-900/75 px-3 py-2 text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-slate-300">
                  Nama Resmi Sekolah (Baris Utama Kop Surat)
                </label>
                <input
                  required
                  value={settingsForm.school_name}
                  onChange={(e) => setSettingsForm((p) => ({ ...p, school_name: e.target.value }))}
                  placeholder="cth. SD NEGERI 01 MOJOKERTO"
                  className="w-full rounded-lg border border-white/15 bg-slate-900/75 px-3 py-2 text-white font-semibold"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-300">NPSN</label>
                <input
                  value={settingsForm.npsn}
                  onChange={(e) => setSettingsForm((p) => ({ ...p, npsn: e.target.value }))}
                  placeholder="8 digit NPSN"
                  className="w-full rounded-lg border border-white/15 bg-slate-900/75 px-3 py-2 text-white font-mono"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-300">Akreditasi</label>
                <input
                  value={settingsForm.accreditation}
                  onChange={(e) =>
                    setSettingsForm((p) => ({ ...p, accreditation: e.target.value }))
                  }
                  placeholder="A (Unggul) / B"
                  className="w-full rounded-lg border border-white/15 bg-slate-900/75 px-3 py-2 text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-slate-300">Alamat Lengkap Sekolah</label>
                <input
                  value={settingsForm.address}
                  onChange={(e) => setSettingsForm((p) => ({ ...p, address: e.target.value }))}
                  placeholder="Jl. Pendidikan No. 10, Kec..., Kota..., Kode Pos"
                  className="w-full rounded-lg border border-white/15 bg-slate-900/75 px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-300">Telepon</label>
                <input
                  value={settingsForm.phone}
                  onChange={(e) => setSettingsForm((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="(0321) 321456"
                  className="w-full rounded-lg border border-white/15 bg-slate-900/75 px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-300">Email Resmi</label>
                <input
                  value={settingsForm.email}
                  onChange={(e) => setSettingsForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="tu@sekolah.sch.id"
                  className="w-full rounded-lg border border-white/15 bg-slate-900/75 px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-300">Website Sekolah</label>
                <input
                  value={settingsForm.website}
                  onChange={(e) => setSettingsForm((p) => ({ ...p, website: e.target.value }))}
                  placeholder="https://sekolah.sch.id"
                  className="w-full rounded-lg border border-white/15 bg-slate-900/75 px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-300">Kota Penandatanganan Laporan</label>
                <input
                  value={settingsForm.report_city}
                  onChange={(e) => setSettingsForm((p) => ({ ...p, report_city: e.target.value }))}
                  placeholder="Mojokerto"
                  className="w-full rounded-lg border border-white/15 bg-slate-900/75 px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-300">Nama Kepala Sekolah</label>
                <input
                  value={settingsForm.principal_name}
                  onChange={(e) =>
                    setSettingsForm((p) => ({ ...p, principal_name: e.target.value }))
                  }
                  placeholder="Nama lengkap & gelar"
                  className="w-full rounded-lg border border-white/15 bg-slate-900/75 px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-300">NIP Kepala Sekolah</label>
                <input
                  value={settingsForm.principal_nip}
                  onChange={(e) =>
                    setSettingsForm((p) => ({ ...p, principal_nip: e.target.value }))
                  }
                  placeholder="196905141994032005"
                  className="w-full rounded-lg border border-white/15 bg-slate-900/75 px-3 py-2 text-white font-mono"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-300">Tahun Ajaran</label>
                <input
                  value={settingsForm.academic_year}
                  onChange={(e) =>
                    setSettingsForm((p) => ({ ...p, academic_year: e.target.value }))
                  }
                  placeholder="2026/2027"
                  className="w-full rounded-lg border border-white/15 bg-slate-900/75 px-3 py-2 text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-slate-300">Semester</label>
                  <select
                    value={settingsForm.semester}
                    onChange={(e) =>
                      setSettingsForm((p) => ({
                        ...p,
                        semester: e.target.value as 'Ganjil' | 'Genap',
                      }))
                    }
                    className="w-full rounded-lg border border-white/15 bg-slate-900/75 px-2.5 py-2 text-white"
                  >
                    <option value="Ganjil">Ganjil</option>
                    <option value="Genap">Genap</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-slate-300">KKM (%)</label>
                  <input
                    type="number"
                    min={50}
                    max={100}
                    value={settingsForm.kkm_threshold}
                    onChange={(e) =>
                      setSettingsForm((p) => ({ ...p, kkm_threshold: Number(e.target.value) || 75 }))
                    }
                    className="w-full rounded-lg border border-white/15 bg-slate-900/75 px-2.5 py-2 text-white"
                  />
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-slate-300">Upload Logo Sekolah (PNG/JPG)</label>
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleLogoUpload(e.target.files?.[0])}
                    className="text-xs text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-cyan-500/20 file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-cyan-200 hover:file:bg-cyan-500/30"
                  />
                  {settingsForm.logo_data_url && (
                    <button
                      type="button"
                      onClick={() => setSettingsForm((p) => ({ ...p, logo_data_url: '' }))}
                      className="rounded-lg border border-rose-400/40 px-2.5 py-1 text-[11px] text-rose-200"
                    >
                      Hapus Logo
                    </button>
                  )}
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-slate-300">Catatan Kaki Dokumen Cetak</label>
                <input
                  value={settingsForm.footer_note}
                  onChange={(e) =>
                    setSettingsForm((p) => ({ ...p, footer_note: e.target.value }))
                  }
                  className="w-full rounded-lg border border-white/15 bg-slate-900/75 px-3 py-2 text-white"
                />
              </div>
            </div>
          </form>

          {/* Live Preview Kop Surat */}
          <div className="space-y-3 lg:col-span-2">
            <div className="glass rounded-2xl p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                👁️ Pratinjau Langsung Kop Surat Resmi
              </p>
              <div className="mt-3 rounded-xl bg-white p-5 text-slate-900 shadow-lg">
                <div className="flex items-center gap-3 border-b-4 border-double border-slate-900 pb-3">
                  {settingsForm.logo_data_url ? (
                    <img
                      src={settingsForm.logo_data_url}
                      alt="Preview Logo"
                      className="h-14 w-14 shrink-0 object-contain"
                    />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded border border-slate-300 text-2xl">
                      🏫
                    </div>
                  )}
                  <div className="flex-1 text-center">
                    <p className="text-[9px] font-bold uppercase tracking-wider text-slate-600">
                      {settingsForm.institution_foundation || 'INSTANSI INDUK'}
                    </p>
                    <p className="text-sm font-extrabold uppercase text-slate-900">
                      {settingsForm.school_name || 'NAMA SEKOLAH'}
                    </p>
                    <p className="text-[9px] text-slate-700">{settingsForm.address || 'Alamat sekolah'}</p>
                    <p className="text-[8px] text-slate-500">
                      NPSN: {settingsForm.npsn || '—'} · Akreditasi {settingsForm.accreditation || 'A'}
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between text-[10px] text-slate-600">
                  <span>TA {settingsForm.academic_year} ({settingsForm.semester})</span>
                  <span>KKM {settingsForm.kkm_threshold}%</span>
                </div>
                <div className="mt-6 flex justify-between text-center text-[9px] text-slate-700">
                  <div>
                    <p>Kepala Sekolah,</p>
                    <p className="mt-6 font-bold underline">
                      {settingsForm.principal_name || '..........................'}
                    </p>
                    <p>NIP. {settingsForm.principal_nip || '..............'}</p>
                  </div>
                  <div>
                    <p>{settingsForm.report_city || 'Indonesia'}, {todayFormatted}</p>
                    <p className="mt-6 font-bold underline">Operator / Guru</p>
                    <p>{license.license_key}</p>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTab('print')}
                className="mt-3 w-full rounded-xl border border-cyan-400/40 bg-cyan-500/15 py-2 text-xs font-bold text-cyan-100 hover:bg-cyan-500/25"
              >
                🖨️ Buka Cetak Laporan Lengkap (A4) →
              </button>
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

      {/* Modal Pengiriman Laporan Orang Tua (WhatsApp / SMS) */}
      <ParentCommsModal
        open={parentCommsOpen}
        targets={parentCommsTargets}
        onClose={() => setParentCommsOpen(false)}
        onSentLog={(entry) => {
          const updated = appendParentDeliveryLog(license.license_key, entry);
          setDeliveryLogs(updated);
          void onAudit?.(
            'Komunikasi Orang Tua',
            `Kirim ${entry.channel.toUpperCase()}`,
            `${entry.studentName} -> ${entry.guardianName} (${entry.phone})`,
          );
          setMsg(
            `Laporan untuk ${entry.studentName} disiapkan & dicatat terkirim via ${entry.channel.toUpperCase()}.`,
          );
        }}
      />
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
