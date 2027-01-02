import { useEffect, useMemo, useState } from 'react';
import type { ResolvedCurriculumUnit } from '../../lib/structuredCurriculum';
import type { SchoolClassroom, SchoolLicenseInfo, SchoolSettings } from '../../lib/schoolPanel';
import {
  LEARNING_PATTERNS,
  generateAutoCurriculumPackage,
  generateAutoStudentRapors,
  loadGeneratedCurriculumPackage,
  saveGeneratedCurriculumPackage,
  type AutoStudentRaporRow,
  type GeneratedCurriculumPackage,
  type LearningPatternId,
} from '../../lib/curriculumAutoGenerator';
import type { ParentMessageTemplateKind, ParentReportPayload } from '../../lib/parentMessaging';

export interface AutoCurriculumStudioProps {
  license: SchoolLicenseInfo;
  settings: SchoolSettings;
  curriculumUnits: ResolvedCurriculumUnit[];
  classrooms: SchoolClassroom[];
  students: Array<{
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
  }>;
  seedUnit?: ResolvedCurriculumUnit | null;
  teacherName?: string;
  onSimulateUnit?: (unit: ResolvedCurriculumUnit) => void;
  onApplyToUnit?: (
    unit: ResolvedCurriculumUnit,
    targetAccuracy: number,
    minPractice: number,
    notes: string,
  ) => Promise<void>;
  onPackageGenerated?: (pkg: GeneratedCurriculumPackage) => void;
  onOpenParentSend?: (
    targets: Array<{
      studentKey: string;
      payload: ParentReportPayload;
      defaultTemplate?: ParentMessageTemplateKind;
    }>,
  ) => void;
  onOpenPrintAutoRapor?: (pkg: GeneratedCurriculumPackage, rapors: AutoStudentRaporRow[]) => void;
}

type ResultViewTab = 'overview' | 'schedule' | 'groups' | 'rkh' | 'rapor';

export function AutoCurriculumStudio({
  license,
  settings,
  curriculumUnits,
  classrooms,
  students,
  seedUnit,
  teacherName,
  onSimulateUnit,
  onApplyToUnit,
  onPackageGenerated,
  onOpenParentSend,
  onOpenPrintAutoRapor,
}: AutoCurriculumStudioProps) {
  const defaultUnit =
    seedUnit ??
    curriculumUnits.find((u) => u.isEnabled) ??
    curriculumUnits[0] ??
    null;

  const [selectedUnitCode, setSelectedUnitCode] = useState<string>(
    defaultUnit?.unitCode ?? 'CUSTOM',
  );
  const [educationLevel, setEducationLevel] = useState<string>(
    defaultUnit?.educationLevel ?? license.education_levels[0] ?? 'paud',
  );
  const [targetObjective, setTargetObjective] = useState<string>(
    defaultUnit?.objective ||
      'Mengenal posisi nol (kepal) & berhitung jari tangan kanan 1–5 secara tepat minimal 75%',
  );
  const [learningPattern, setLearningPattern] = useState<LearningPatternId>(
    (defaultUnit?.educationLevel ?? license.education_levels[0]) === 'paud'
      ? 'rkh_tematik_harian'
      : 'mastery_3_step',
  );
  const [durationWeeks, setDurationWeeks] = useState<number>(4);
  const [sessionsPerWeek, setSessionsPerWeek] = useState<number>(3);
  const [targetAccuracy, setTargetAccuracy] = useState<number>(
    defaultUnit?.targetAccuracy ?? settings.kkm_threshold ?? 75,
  );
  const [minPractice, setMinPractice] = useState<number>(defaultUnit?.minPracticeCount ?? 3);
  const [classroomCodeFilter, setClassroomCodeFilter] = useState<string>('ALL');

  const [pkg, setPkg] = useState<GeneratedCurriculumPackage | null>(() =>
    loadGeneratedCurriculumPackage(license.license_key),
  );
  const [resultTab, setResultTab] = useState<ResultViewTab>('overview');
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  // When parent clicks "Auto-Generate Kurikulum & RKH" directly from a specific unit card (e.g. PAUD-01)
  useEffect(() => {
    if (!seedUnit) return;
    setSelectedUnitCode(seedUnit.unitCode);
    setEducationLevel(seedUnit.educationLevel);
    setTargetObjective(seedUnit.objective);
    const pat: LearningPatternId =
      seedUnit.educationLevel === 'paud' ? 'rkh_tematik_harian' : 'mastery_3_step';
    setLearningPattern(pat);
    setTargetAccuracy(seedUnit.targetAccuracy);
    setMinPractice(seedUnit.minPracticeCount);
    setSessionsPerWeek(seedUnit.educationLevel === 'paud' ? 3 : 2);

    const scopedStudents = students.filter(
      (s) =>
        (classroomCodeFilter === 'ALL' || s.classroom_code === classroomCodeFilter) &&
        s.education_level === seedUnit.educationLevel,
    );
    const generated = generateAutoCurriculumPackage({
      unit: seedUnit,
      educationLevel: seedUnit.educationLevel,
      targetObjective: seedUnit.objective,
      learningPattern: pat,
      durationWeeks,
      sessionsPerWeek: seedUnit.educationLevel === 'paud' ? 3 : 2,
      targetAccuracy: seedUnit.targetAccuracy,
      minPracticeCount: seedUnit.minPracticeCount,
      classroomName:
        classroomCodeFilter === 'ALL'
          ? `Semua Kelas ${seedUnit.educationLevel.toUpperCase()}`
          : classroomCodeFilter,
      students: scopedStudents.length ? scopedStudents : students,
    });
    setPkg(generated);
    saveGeneratedCurriculumPackage(license.license_key, generated);
    onPackageGenerated?.(generated);
    setResultTab('rkh');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seedUnit]);

  function handleSelectUnitDropdown(code: string) {
    setSelectedUnitCode(code);
    if (code === 'CUSTOM') return;
    const found = curriculumUnits.find((u) => u.unitCode === code);
    if (!found) return;
    setEducationLevel(found.educationLevel);
    setTargetObjective(found.objective);
    setTargetAccuracy(found.targetAccuracy);
    setMinPractice(found.minPracticeCount);
    setLearningPattern(found.educationLevel === 'paud' ? 'rkh_tematik_harian' : 'mastery_3_step');
    setSessionsPerWeek(found.educationLevel === 'paud' ? 3 : 2);
  }

  function handleGenerate(e?: React.FormEvent) {
    if (e) e.preventDefault();
    const matchedUnit =
      selectedUnitCode === 'CUSTOM'
        ? null
        : curriculumUnits.find((u) => u.unitCode === selectedUnitCode) ?? null;
    const scopedStudents = students.filter((s) => {
      const matchClass = classroomCodeFilter === 'ALL' || s.classroom_code === classroomCodeFilter;
      const matchLvl = !educationLevel || s.education_level === educationLevel;
      return matchClass && matchLvl;
    });

    const generated = generateAutoCurriculumPackage({
      unit: matchedUnit,
      educationLevel,
      targetObjective,
      learningPattern,
      durationWeeks,
      sessionsPerWeek,
      targetAccuracy,
      minPracticeCount: minPractice,
      classroomName:
        classroomCodeFilter === 'ALL'
          ? `Semua Kelas ${educationLevel.toUpperCase()}`
          : classrooms.find((c) => c.class_code === classroomCodeFilter)?.class_name ??
            classroomCodeFilter,
      students: scopedStudents.length ? scopedStudents : students,
    });

    setPkg(generated);
    saveGeneratedCurriculumPackage(license.license_key, generated);
    onPackageGenerated?.(generated);
    setSyncNotice(
      `Paket kurikulum "${generated.title}" (${generated.totalSessions} jadwal & RKH + Rapor Otomatis) berhasil dibuat!`,
    );
  }

  const rapors = useMemo(() => {
    if (!pkg) return [];
    const targetStudents = students.filter((s) => {
      const matchClass = classroomCodeFilter === 'ALL' || s.classroom_code === classroomCodeFilter;
      const matchLvl = s.education_level === pkg.educationLevel;
      return matchClass && (matchLvl || students.every((x) => x.education_level !== pkg.educationLevel));
    });
    return generateAutoStudentRapors({
      pkg,
      students: targetStudents.length ? targetStudents : students,
      curriculumUnits,
    });
  }, [pkg, students, classroomCodeFilter, curriculumUnits]);

  async function handleSyncUnitTargets() {
    if (!pkg || !onApplyToUnit) return;
    const matchedUnit = curriculumUnits.find((u) => u.unitCode === pkg.unitCode);
    if (!matchedUnit) {
      setSyncNotice('Paket kustom tersimpan di generator & siap digunakan untuk RKH dan Rapor Otomatis.');
      return;
    }
    setSyncing(true);
    try {
      const note = `Auto-Kurikulum (${pkg.patternLabel}, ${pkg.durationWeeks} pekan / ${pkg.totalSessions} RKH). ${pkg.homeGuideSummary}`;
      await onApplyToUnit(matchedUnit, pkg.targetAccuracy, pkg.minPracticeCount, note);
      setSyncNotice(
        `Target KKM (${pkg.targetAccuracy}%), Min. Latihan (${pkg.minPracticeCount} soal), & Catatan RKH diterapkan ke Unit ${matchedUnit.unitCode}.`,
      );
    } finally {
      setSyncing(false);
    }
  }

  function buildPayloadFromRapor(r: AutoStudentRaporRow): ParentReportPayload {
    return {
      schoolName: settings.school_name || license.holder_name,
      academicYear: settings.academic_year,
      semester: settings.semester,
      kkmThreshold: r.kkmTarget,
      principalName: settings.principal_name,
      teacherName: teacherName || 'Guru Pengampu Jarimatika 3D',
      studentName: r.studentName,
      nisn: r.nisn,
      classroomCode: r.classroomCode,
      educationLevel: r.educationLevel,
      guardianName: r.guardianName,
      guardianPhone: r.guardianPhone,
      totalAttempts: r.totalAttempts,
      correctAttempts: r.correctAttempts,
      accuracyPct: r.accuracyPct,
      rubricCode: r.rubricCode,
      rubricLabel: r.rubricLabel,
      narrativeText: r.autoNarrative,
      activeCurriculumTitle: pkg ? `${pkg.unitCode} · ${pkg.title}` : undefined,
      homeGuideTip: r.homeRecommendation,
    };
  }

  function printAutoPackageA4() {
    if (!pkg) return;
    const win = window.open('', '_blank', 'width=900,height=700');
    if (!win) {
      window.print();
      return;
    }
    const logoHtml = settings.logo_data_url
      ? `<img src="${settings.logo_data_url}" style="height:64px;width:64px;object-fit:contain;" />`
      : '';
    const rkhRows = pkg.rkhList
      .map(
        (r) => `
      <div style="border:1px solid #cbd5e1;border-radius:8px;padding:10px;margin-bottom:10px;break-inside:avoid;">
        <div style="display:flex;justify-content:space-between;font-weight:700;font-size:12px;border-bottom:1px solid #e2e8f0;padding-bottom:4px;margin-bottom:6px;">
          <span>${r.rkhCode} · ${r.dayLabel}</span>
          <span>${r.alokasiWaktu}</span>
        </div>
        <p style="margin:0 0 4px;font-weight:700;font-size:12px;">Topik: ${r.title}</p>
        <p style="margin:2px 0;font-size:11px;"><b>1. Pembukaan:</b> ${r.pembukaan}</p>
        <p style="margin:2px 0;font-size:11px;"><b>2. Kegiatan Inti 3D:</b> ${r.kegiatanInti3D}</p>
        <p style="margin:2px 0;font-size:11px;"><b>3. Asesmen:</b> ${r.asesmenFormatif}</p>
        <p style="margin:2px 0;font-size:11px;"><b>4. Penutup &amp; Orang Tua:</b> ${r.penutupDanRumah}</p>
      </div>`,
      )
      .join('');

    win.document.write(`<!DOCTYPE html>
<html lang="id"><head><meta charset="utf-8"><title>Paket Kurikulum & RKH - ${pkg.unitCode}</title>
<style>body{font-family:Arial,sans-serif;color:#0f172a;margin:20px;line-height:1.45;} table{width:100%;border-collapse:collapse;font-size:11px;margin-bottom:14px;} th,td{border:1px solid #94a3b8;padding:6px;text-align:left;} th{background:#f1f5f9;}</style>
</head><body>
  <div style="display:flex;align-items:center;gap:14px;border-bottom:3px double #0f172a;padding-bottom:10px;margin-bottom:14px;">
    ${logoHtml}
    <div style="flex:1;text-align:center;">
      <div style="font-size:11px;font-weight:700;text-transform:uppercase;">${settings.institution_foundation || 'YAYASAN / DINAS PENDIDIKAN'}</div>
      <div style="font-size:18px;font-weight:800;text-transform:uppercase;">${settings.school_name || license.holder_name}</div>
      <div style="font-size:10px;">${settings.address || ''} · TA ${settings.academic_year} (${settings.semester})</div>
    </div>
  </div>
  <h2 style="text-align:center;font-size:14px;margin:0 0 10px;">DOKUMEN KURIKULUM OTOMATIS, JADWAL, KELOMPOK &amp; RKH</h2>
  <p style="font-size:11px;"><b>Unit / Kode:</b> ${pkg.unitCode} (${pkg.faseLabel} · ${pkg.gradeLabel}) | <b>Pola:</b> ${pkg.patternLabel} | <b>KKM:</b> ${pkg.targetAccuracy}% (${pkg.minPracticeCount} soal)</p>
  <p style="font-size:11px;"><b>Target Pembelajaran:</b> ${pkg.targetObjective}</p>
  <h3 style="font-size:12px;margin-top:12px;">A. Jadwal Pembelajaran (${pkg.totalSessions} Pertemuan)</h3>
  <table><thead><tr><th>Sesi</th><th>Waktu</th><th>Fase</th><th>Topik Pembelajaran</th><th>Target</th></tr></thead>
  <tbody>${pkg.schedule
    .map(
      (s) =>
        `<tr><td>${s.sessionNumber}</td><td>${s.dayLabel}</td><td>${s.phaseType}</td><td>${s.topic}</td><td>${s.targetExerciseCount} soal (${s.durationMinutes} mnt)</td></tr>`,
    )
    .join('')}</tbody></table>
  <h3 style="font-size:12px;">B. Pengelompokan Diferensiasi &amp; Parameter Penilaian</h3>
  <table><thead><tr><th>Kelompok</th><th>Kriteria</th><th>Strategi</th><th>Siswa</th></tr></thead>
  <tbody>${pkg.groups
    .map(
      (g) =>
        `<tr><td><b>Kelompok ${g.groupCode}</b> (${g.name})</td><td>${g.badge}</td><td>${g.strategy}</td><td>${g.studentNames.join(', ') || 'Mengikuti observasi awal'}</td></tr>`,
    )
    .join('')}</tbody></table>
  <h3 style="font-size:12px;">C. Rencana Kegiatan Harian (RKH / Modul Ajar)</h3>
  ${rkhRows}
  <script>window.onload=function(){window.print();}</script>
</body></html>`);
    win.document.close();
  }

  return (
    <div className="space-y-5">
      {/* Builder Input Card */}
      <form
        onSubmit={handleGenerate}
        className="glass space-y-4 rounded-2xl border border-violet-400/35 bg-gradient-to-br from-violet-950/35 via-slate-900/80 to-cyan-950/30 p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-500/20 px-3 py-0.5 text-[11px] font-bold text-violet-200">
              ✨ Kurikulum Auto Generator · RKH · Pengelompokan · Auto-Rapor
            </span>
            <h3 className="mt-1.5 text-base font-extrabold text-white">
              Susun Kurikulum, Jadwal, Kelompok, RKH &amp; Rapor Otomatis dalam 1 Klik
            </h3>
            <p className="mt-0.5 text-xs text-slate-300">
              Masukkan <b>Target Pembelajaran</b> dan pilih <b>Pola Pembelajaran</b> — sistem
              otomatis menyusun jadwal pertemuan, pengelompokan diferensiasi siswa nyata,
              parameter penilaian, RKH harian siap mengajar 3D, sekaligus laporan rapor siswa.
            </p>
          </div>
          <button
            type="submit"
            className="rounded-xl bg-gradient-to-r from-violet-500 to-cyan-500 px-5 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg hover:brightness-110"
          >
            ⚡ Generate Kurikulum, RKH &amp; Rapor
          </button>
        </div>

        <div className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block font-semibold text-slate-300">
              Basis Unit Kurikulum (atau Kustom)
            </label>
            <select
              value={selectedUnitCode}
              onChange={(e) => handleSelectUnitDropdown(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-white"
            >
              {curriculumUnits.map((u) => (
                <option key={u.unitCode} value={u.unitCode}>
                  [{u.unitCode}] {u.gradeLabel} — {u.title}
                </option>
              ))}
              <option value="CUSTOM">✨ Buat Topik / Target Kustom Sendiri</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block font-semibold text-slate-300">Jenjang / Fase</label>
            <select
              value={educationLevel}
              onChange={(e) => setEducationLevel(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 uppercase text-white"
            >
              {license.education_levels.map((l) => (
                <option key={l} value={l}>
                  Jenjang {l.toUpperCase()}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block font-semibold text-slate-300">
              Pola Pembelajaran
            </label>
            <select
              value={learningPattern}
              onChange={(e) => setLearningPattern(e.target.value as LearningPatternId)}
              className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-white"
            >
              {LEARNING_PATTERNS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block font-semibold text-slate-300">
              Target Kelas / Rombel (Pengelompokan Siswa)
            </label>
            <select
              value={classroomCodeFilter}
              onChange={(e) => setClassroomCodeFilter(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-white"
            >
              <option value="ALL">Semua Kelas ({students.length} Siswa)</option>
              {classrooms.map((c) => (
                <option key={c.class_code} value={c.class_code}>
                  {c.class_name} ({c.class_code})
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2 lg:col-span-2">
            <label className="mb-1 block font-semibold text-slate-300">
              Target Pembelajaran (Isi Bebas / Sesuai Kebutuhan Guru)
            </label>
            <input
              required
              value={targetObjective}
              onChange={(e) => setTargetObjective(e.target.value)}
              placeholder="cth. Anak mengenal posisi kepal (0) dan mampu berhitung 1–5 akurat ≥75%"
              className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-white"
            />
          </div>

          <div className="grid grid-cols-4 gap-2 sm:col-span-2 lg:col-span-2">
            <div>
              <label className="mb-1 block font-semibold text-slate-300">Durasi (Pekan)</label>
              <input
                type="number"
                min={1}
                max={16}
                value={durationWeeks}
                onChange={(e) => setDurationWeeks(Number(e.target.value) || 4)}
                className="w-full rounded-xl border border-white/15 bg-slate-900 px-2.5 py-2 text-white"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-300">Sesi / Mgg</label>
              <input
                type="number"
                min={1}
                max={5}
                value={sessionsPerWeek}
                onChange={(e) => setSessionsPerWeek(Number(e.target.value) || 3)}
                className="w-full rounded-xl border border-white/15 bg-slate-900 px-2.5 py-2 text-white"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-300">KKM (%)</label>
              <input
                type="number"
                min={50}
                max={100}
                value={targetAccuracy}
                onChange={(e) => setTargetAccuracy(Number(e.target.value) || 75)}
                className="w-full rounded-xl border border-white/15 bg-slate-900 px-2.5 py-2 text-white"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-300">Min. Soal</label>
              <input
                type="number"
                min={2}
                max={30}
                value={minPractice}
                onChange={(e) => setMinPractice(Number(e.target.value) || 3)}
                className="w-full rounded-xl border border-white/15 bg-slate-900 px-2.5 py-2 text-white"
              />
            </div>
          </div>
        </div>

        {syncNotice && (
          <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3.5 py-2 text-xs text-emerald-100">
            ✅ {syncNotice}
          </div>
        )}
      </form>

      {/* Generated Output Suite */}
      {pkg && (
        <div className="glass space-y-4 rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div>
              <span className="rounded bg-cyan-500/20 px-2 py-0.5 font-mono text-[11px] font-bold text-cyan-200">
                {pkg.unitCode} · {pkg.faseLabel} · {pkg.gradeLabel}
              </span>
              <h4 className="mt-1 text-base font-extrabold text-white">{pkg.title}</h4>
              <p className="text-[11px] text-slate-300">
                Pola: <b>{pkg.patternLabel}</b> · {pkg.totalSessions} Sesi ({pkg.durationWeeks}{' '}
                Pekan × {pkg.sessionsPerWeek}x/mgg) · Target KKM{' '}
                <b className="text-emerald-300">{pkg.targetAccuracy}%</b> · Min.{' '}
                <b>{pkg.minPracticeCount} soal</b>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {onApplyToUnit && curriculumUnits.some((u) => u.unitCode === pkg.unitCode) && (
                <button
                  type="button"
                  disabled={syncing}
                  onClick={() => void handleSyncUnitTargets()}
                  className="rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-100 hover:bg-emerald-500/25"
                >
                  {syncing ? 'Menyimpan…' : '💾 Simpan Target ke Kurikulum'}
                </button>
              )}
              <button
                type="button"
                onClick={printAutoPackageA4}
                className="rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-bold text-cyan-100 hover:bg-cyan-500/25"
              >
                🖨️ Cetak Paket Kurikulum &amp; RKH (A4)
              </button>
            </div>
          </div>

          {/* Sub-navigation of Auto-Generated Artifacts */}
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['overview', '🎯 Target & Parameter Penilaian'],
                ['schedule', `📅 Jadwal (${pkg.schedule.length} Sesi)`],
                ['groups', '👥 Kelompok Siswa (A/B/C)'],
                ['rkh', `📝 RKH Harian Siap Ajar (${pkg.rkhList.length})`],
                ['rapor', `📄 Generator Rapor Otomatis (${rapors.length} Siswa)`],
              ] as Array<[ResultViewTab, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setResultTab(id)}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  resultTab === id
                    ? 'bg-cyan-500 text-slate-950'
                    : 'border border-white/10 bg-white/5 text-slate-200 hover:bg-white/10'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* 1. Target, Parameter Penilaian & Skala Rubrik */}
          {resultTab === 'overview' && (
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-3 rounded-2xl border border-white/10 bg-slate-900/60 p-4 text-xs">
                <h5 className="font-bold text-cyan-300">📊 Parameter &amp; Bobot Penilaian</h5>
                <div className="space-y-2.5">
                  {pkg.assessmentParameters.map((ap) => (
                    <div key={ap.aspect} className="rounded-xl border border-white/10 bg-white/5 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold text-white">{ap.aspect}</p>
                        <span className="rounded-full bg-cyan-500/20 px-2 py-0.5 font-mono text-[11px] font-bold text-cyan-200">
                          Bobot {ap.weightPct}%
                        </span>
                      </div>
                      <p className="mt-1 text-slate-300">{ap.indicator}</p>
                      <p className="mt-1 text-[11px] text-slate-400">
                        Instrumen: <i>{ap.instrument}</i>
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-3 rounded-2xl border border-white/10 bg-slate-900/60 p-4 text-xs">
                <h5 className="font-bold text-emerald-300">
                  🏅 Rubrik Ketuntasan ({pkg.educationLevel === 'paud' ? 'Skala Resmi PAUD BB–BSB' : 'Skala Predikat A–D'})
                </h5>
                <div className="space-y-2">
                  {pkg.rubricScale.map((rb) => (
                    <div key={rb.code} className="rounded-xl border border-white/10 bg-white/5 p-3">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-white">
                          <code className="mr-2 rounded bg-emerald-500/20 px-2 py-0.5 text-emerald-200">
                            {rb.code}
                          </code>
                          {rb.label}
                        </span>
                        <span className="font-mono text-[11px] text-slate-300">
                          {rb.minScore}–{rb.maxScore}%
                        </span>
                      </div>
                      <p className="mt-1 text-slate-300">{rb.descriptionTemplate}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 2. Jadwal Pembelajaran Otomatis */}
          {resultTab === 'schedule' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-[11px] uppercase text-slate-400">
                  <tr>
                    <th className="py-2 pr-3">Sesi</th>
                    <th className="py-2 pr-3">Jadwal</th>
                    <th className="py-2 pr-3">Fase Belajar</th>
                    <th className="py-2 pr-3">Topik &amp; Fokus Keterampilan</th>
                    <th className="py-2 pr-3">Durasi</th>
                    <th className="py-2">Target Latihan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {pkg.schedule.map((slot) => (
                    <tr key={slot.sessionNumber} className="hover:bg-white/[0.03]">
                      <td className="py-2.5 pr-3 font-mono font-bold text-cyan-300">
                        #{slot.sessionNumber}
                      </td>
                      <td className="py-2.5 pr-3 text-white">{slot.dayLabel}</td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            slot.phaseType === 'Asesmen Sumatif'
                              ? 'bg-amber-500/20 text-amber-200'
                              : slot.phaseType === 'Pengenalan'
                                ? 'bg-cyan-500/20 text-cyan-200'
                                : 'bg-emerald-500/20 text-emerald-200'
                          }`}
                        >
                          {slot.phaseType}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3">
                        <p className="font-semibold text-white">{slot.topic}</p>
                        <p className="text-[11px] text-slate-400">{slot.focusSkill}</p>
                      </td>
                      <td className="py-2.5 pr-3 text-slate-300">{slot.durationMinutes} mnt</td>
                      <td className="py-2.5 font-semibold text-emerald-300">
                        Min. {slot.targetExerciseCount} soal
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 3. Kelompok Siswa Otomatis */}
          {resultTab === 'groups' && (
            <div className="grid gap-4 md:grid-cols-3">
              {pkg.groups.map((grp) => (
                <div
                  key={grp.groupCode}
                  className="flex flex-col justify-between rounded-2xl border border-white/15 bg-slate-900/65 p-4 text-xs"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-lg bg-cyan-500/20 px-2.5 py-1 font-extrabold text-cyan-200">
                        Kelompok {grp.groupCode}
                      </span>
                      <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-slate-200">
                        {grp.badge}
                      </span>
                    </div>
                    <h5 className="mt-2 font-bold text-white">{grp.name}</h5>
                    <p className="mt-1 text-slate-300">{grp.strategy}</p>
                    <p className="mt-2 text-[11px] text-amber-200">
                      Target Sesi: <b>{grp.targetPracticePerSession} soal</b>
                    </p>
                  </div>
                  <div className="mt-3 border-t border-white/10 pt-2.5">
                    <p className="text-[10px] font-bold uppercase text-slate-400">
                      Anggota Otomatis ({grp.studentNames.length} siswa):
                    </p>
                    {grp.studentNames.length === 0 ? (
                      <p className="mt-1 italic text-slate-500">
                        Belum ada siswa pada rentang akurasi ini.
                      </p>
                    ) : (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {grp.studentNames.map((n) => (
                          <span
                            key={n}
                            className="rounded-md bg-white/10 px-2 py-0.5 text-[11px] text-white"
                          >
                            {n}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* 4. Penyusun RKH (Rencana Kegiatan Harian) */}
          {resultTab === 'rkh' && (
            <div className="space-y-3">
              {pkg.rkhList.map((r) => {
                const matchedUnit = curriculumUnits.find((u) => u.unitCode === pkg.unitCode);
                return (
                  <div
                    key={r.rkhCode}
                    className="rounded-2xl border border-white/15 bg-slate-900/65 p-4 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                      <div>
                        <span className="font-mono text-[11px] font-bold text-violet-300">
                          {r.rkhCode}
                        </span>
                        <span className="mx-2 text-slate-500">·</span>
                        <span className="font-semibold text-cyan-200">{r.dayLabel}</span>
                        <span className="mx-2 text-slate-500">·</span>
                        <span className="text-slate-300">{r.alokasiWaktu}</span>
                        <h5 className="mt-1 text-sm font-bold text-white">{r.title}</h5>
                      </div>
                      {onSimulateUnit && matchedUnit && (
                        <button
                          type="button"
                          onClick={() => onSimulateUnit(matchedUnit)}
                          className="rounded-xl bg-cyan-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-cyan-400"
                        >
                          🖐️ Jalankan di Studio Mengajar 3D
                        </button>
                      )}
                    </div>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <div className="rounded-xl bg-white/[0.04] p-3">
                        <p className="font-bold text-amber-200">1. Pembukaan &amp; Pemantik</p>
                        <p className="mt-1 leading-relaxed text-slate-200">{r.pembukaan}</p>
                      </div>
                      <div className="rounded-xl bg-white/[0.04] p-3">
                        <p className="font-bold text-cyan-200">2. Kegiatan Inti Jarimatika 3D</p>
                        <p className="mt-1 leading-relaxed text-slate-200">{r.kegiatanInti3D}</p>
                      </div>
                      <div className="rounded-xl bg-white/[0.04] p-3">
                        <p className="font-bold text-emerald-200">3. Asesmen Formatif</p>
                        <p className="mt-1 leading-relaxed text-slate-200">{r.asesmenFormatif}</p>
                      </div>
                      <div className="rounded-xl bg-white/[0.04] p-3">
                        <p className="font-bold text-violet-200">
                          4. Penutup &amp; Pesan Orang Tua
                        </p>
                        <p className="mt-1 leading-relaxed text-slate-200">{r.penutupDanRumah}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* 5. Generator Laporan Rapor Otomatis (Terkait langsung dengan Kurikulum Auto Generator!) */}
          {resultTab === 'rapor' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-3.5 text-xs">
                <div>
                  <p className="font-bold text-emerald-200">
                    📄 Generator Laporan Rapor Otomatis Berbasis Kurikulum {pkg.unitCode}
                  </p>
                  <p className="text-slate-200">
                    Setiap rapor siswa otomatis dihitung terhadap target KKM{' '}
                    <b>{pkg.targetAccuracy}%</b> dengan rubrik{' '}
                    <b>{pkg.educationLevel === 'paud' ? 'BB / MB / BSH / BSB' : 'Predikat A–D'}</b>{' '}
                    dan narasi deskriptif siap cetak A4 atau kirim WA/SMS ke orang tua.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {onOpenPrintAutoRapor && (
                    <button
                      type="button"
                      onClick={() => onOpenPrintAutoRapor(pkg, rapors)}
                      className="rounded-xl bg-cyan-500 px-3.5 py-2 font-extrabold text-slate-950 hover:bg-cyan-400"
                    >
                      🖨️ Cetak Semua Rapor A4 (Kop Surat)
                    </button>
                  )}
                  {onOpenParentSend && rapors.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenParentSend(
                          rapors.map((r) => ({
                            studentKey: r.studentKey,
                            payload: buildPayloadFromRapor(r),
                            defaultTemplate: 'auto_rapor',
                          })),
                        )
                      }
                      className="rounded-xl bg-emerald-500 px-3.5 py-2 font-extrabold text-slate-950 hover:bg-emerald-400"
                    >
                      💬 Kirim Massal WA/SMS ({rapors.length} Orang Tua)
                    </button>
                  )}
                </div>
              </div>

              {rapors.length === 0 ? (
                <p className="rounded-xl border border-white/10 bg-white/5 p-4 text-xs text-slate-300">
                  Belum ada siswa terdaftar di kelas/jenjang ini. Tambahkan siswa di tab{' '}
                  <b>Master Data → Data Siswa</b> untuk melihat pratinjau Rapor Otomatis mereka.
                </p>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {rapors.map((r) => (
                    <div
                      key={r.studentKey}
                      className="flex flex-col justify-between rounded-2xl border border-white/15 bg-slate-900/70 p-4 text-xs"
                    >
                      <div>
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-extrabold text-white">{r.studentName}</p>
                            <p className="text-[11px] text-slate-400">
                              NISN: {r.nisn} · Kelas {r.classroomCode} · Wali:{' '}
                              <b className="text-amber-200">{r.guardianName}</b>
                            </p>
                          </div>
                          <div className="text-right">
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                                r.isTuntas
                                  ? 'bg-emerald-500/20 text-emerald-200'
                                  : r.totalAttempts === 0
                                    ? 'bg-slate-700 text-slate-300'
                                    : 'bg-amber-500/20 text-amber-200'
                              }`}
                            >
                              {r.rubricCode} · {r.accuracyPct}%
                            </span>
                            <p className="mt-0.5 text-[10px] text-slate-400">
                              Kelompok {r.groupAssigned} · {r.correctAttempts}/{r.totalAttempts} soal
                            </p>
                          </div>
                        </div>

                        <p className="mt-2.5 rounded-xl border border-white/10 bg-white/[0.04] p-2.5 leading-relaxed text-slate-200">
                          {r.autoNarrative}
                        </p>
                        <p className="mt-1.5 text-[11px] text-cyan-200">
                          💡 <b>Saran Orang Tua:</b> {r.homeRecommendation}
                        </p>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1.5 border-t border-white/10 pt-2.5">
                        {onOpenParentSend && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                onOpenParentSend([
                                  {
                                    studentKey: r.studentKey,
                                    payload: buildPayloadFromRapor(r),
                                    defaultTemplate: 'auto_rapor',
                                  },
                                ])
                              }
                              className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/30"
                            >
                              💬 Kirim WA / SMS
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(
                              `${r.studentName} (${r.rubricCode} - ${r.accuracyPct}%)\n${r.autoNarrative}\nSaran: ${r.homeRecommendation}`,
                            );
                            setSyncNotice(`Narasi rapor ${r.studentName} disalin.`);
                          }}
                          className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-white/10"
                        >
                          📋 Salin Narasi
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
