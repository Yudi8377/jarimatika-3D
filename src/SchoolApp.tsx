import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from './lib/supabaseClient';
import {
  fetchProfile,
  updateProfileSettings,
  useSession,
  verifySchoolLicense,
  type Profile,
} from './lib/auth';
import { isLicenseSubscriptionActive } from './lib/levelScope';
import {
  createSchoolClassroom,
  fetchSchoolPanelOverview,
  releaseSchoolMember,
  type SchoolPanelOverview,
} from './lib/schoolPanel';
import { SchoolWorkspace, type SchoolWorkspaceTab } from './components/school/SchoolWorkspace';
import {
  buildStructuredCurriculum,
  type ResolvedCurriculumUnit,
} from './lib/structuredCurriculum';
import { Scene3D } from './components/Scene3D';
import { StepPanel } from './components/StepPanel';
import { solve, type Operation } from './lib/jarimatika';
import { voiceDirector, type VoicePlaybackState } from './lib/agents/voiceDirector';
import { orchestrateStepTutorial } from './lib/agents/companionAgent';
import type { AgentContext, VoicePace } from './lib/agents/types';
import { useAppStore } from './store/useAppStore';
import { PixarMenuIcon } from './components/PixarMenuIcon';

type PortalMode = 'sim' | 'studio';

function resolvePublicWebsiteHref(): string {
  const base = import.meta.env.BASE_URL || '/';
  // When running as dist-school at /jarimatika-3D/school/, parent is /jarimatika-3D/
  if (base.endsWith('/school/')) return base.slice(0, -'school/'.length);
  if (typeof window !== 'undefined') {
    const p = window.location.pathname;
    if (p.includes('/jarimatika-3D')) return '/jarimatika-3D/';
  }
  return '/';
}

export default function SchoolApp() {
  const { session, user, loading: authLoading } = useSession();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [overview, setOverview] = useState<SchoolPanelOverview | null>(null);
  const [loading, setLoading] = useState(true);

  // Auth / School Subscription Gate state
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [schoolOrg, setSchoolOrg] = useState('');
  const [licenseInput, setLicenseInput] = useState('');
  const [staffRole, setStaffRole] = useState<'school_admin' | 'teacher'>('school_admin');
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  // Multi-school override when enterprise_admin views a specific school
  const [adminLicenseCode, setAdminLicenseCode] = useState('');

  // Portal View Mode: SIM Sekolah vs Studio Mengajar 3D
  const [portalMode, setPortalMode] = useState<PortalMode>('sim');
  const [workspaceTab, setWorkspaceTab] = useState<SchoolWorkspaceTab>('classes');
  const [activeUnit, setActiveUnit] = useState<ResolvedCurriculumUnit | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [simA, setSimA] = useState(7);
  const [simB, setSimB] = useState(8);
  const [autoPlaying, setAutoPlaying] = useState(false);
  const [autoVoiceGuide, setAutoVoiceGuide] = useState(true);
  const [playbackNonce, setPlaybackNonce] = useState(0);
  const [voiceState, setVoiceState] = useState<VoicePlaybackState>(() => voiceDirector.getState());
  const suppressCleanupStopRef = useRef(false);

  const voiceMode = useAppStore((s) => s.voiceMode);
  const voicePace = useAppStore((s) => s.voicePace);
  const setVoicePace = useAppStore((s) => s.setVoicePace);
  const cloudConfig = useAppStore((s) => s.cloudConfig);

  useEffect(() => voiceDirector.subscribe(setVoiceState), []);

  const publicWebsiteUrl = resolvePublicWebsiteHref();

  const loadSchoolContext = useCallback(
    async (explicitCode?: string) => {
      if (!user) {
        setProfile(null);
        setOverview(null);
        setLoading(false);
        return;
      }
      setLoading(true);
      setErr(null);
      try {
        const p = await fetchProfile(user.id);
        setProfile(p);
        if (
          p &&
          (p.role === 'teacher' ||
            p.role === 'school_admin' ||
            p.role === 'enterprise_admin' ||
            p.role === 'admin')
        ) {
          const code = explicitCode ?? (adminLicenseCode || p.school_license_code || undefined);
          const ov = await fetchSchoolPanelOverview(code);
          setOverview(ov);
        } else {
          setOverview(null);
        }
      } catch (e: unknown) {
        setErr(e instanceof Error ? e.message : 'Gagal memuat SIM Pembelajaran Sekolah.');
      } finally {
        setLoading(false);
      }
    },
    [user, adminLicenseCode],
  );

  useEffect(() => {
    if (!authLoading) {
      void loadSchoolContext();
    }
  }, [authLoading, loadSchoolContext]);

  const schoolCurriculum = useMemo(() => {
    if (!overview?.license) return [];
    return buildStructuredCurriculum({
      educationLevels: overview.license.education_levels,
      entitlements: overview.license.entitlements,
      overrides: overview.curriculum_units,
      defaultKkm: overview.settings?.kkm_threshold ?? 75,
    });
  }, [overview]);

  const selectedStudioUnit = useMemo(
    () => activeUnit ?? schoolCurriculum[0] ?? null,
    [activeUnit, schoolCurriculum],
  );

  const studioSolution = useMemo(() => {
    if (!selectedStudioUnit) {
      return solve('multiplication', simA, simB);
    }
    return solve(
      selectedStudioUnit.operationId as Operation,
      simA,
      simB,
      selectedStudioUnit.problemVariant,
      selectedStudioUnit.templateKind,
    );
  }, [selectedStudioUnit, simA, simB]);

  const safeStepIdx = Math.min(stepIdx, Math.max(0, studioSolution.steps.length - 1));

  const studioAgentContext: AgentContext = useMemo(() => {
    const opId = (selectedStudioUnit?.operationId as Operation) || 'multiplication';
    const lvlId = selectedStudioUnit?.educationLevel || 'sd';
    const lvlName = selectedStudioUnit
      ? `${selectedStudioUnit.educationLevel.toUpperCase()} · ${selectedStudioUnit.faseLabel}`
      : 'SD';
    return {
      levelId: lvlId,
      levelName: lvlName,
      opId,
      problem: {
        a: simA,
        b: simB,
        variant: selectedStudioUnit?.problemVariant,
        templateKind: selectedStudioUnit?.templateKind,
      },
      solution: studioSolution,
      stepIndex: safeStepIdx,
      step: studioSolution.steps[safeStepIdx] ?? studioSolution.steps[0],
      sessionScore: { correct: 0, total: 0 },
      streakWrong: 0,
      streakCorrect: 0,
      progressHistory: [],
      userName: profile?.display_name || null,
    };
  }, [selectedStudioUnit, simA, simB, studioSolution, safeStepIdx, profile?.display_name]);

  // Lockstep synchronized auto-play for Studio Mengajar 3D:
  // 1) Settle 3D Hand pose lerp (~280ms) -> 2) Kak Raka narrates current pose -> 3) Breath pause -> 4) Advance step
  useEffect(() => {
    if (!autoPlaying || portalMode !== 'studio') return;
    let cancelled = false;
    const startStopSeq = voiceDirector.getStopSeq();

    const runStep = async () => {
      if (autoVoiceGuide) {
        await new Promise<void>((r) => window.setTimeout(r, 280));
        if (cancelled || voiceDirector.getStopSeq() !== startStopSeq) return;
        const narration = orchestrateStepTutorial(studioAgentContext, voicePace);
        await voiceDirector.playNarration(narration, {
          voiceMode,
          pace: voicePace,
          cloudConfig,
          preferStudioClip: false,
        });
        if (cancelled) return;
        if (voiceDirector.getStopSeq() !== startStopSeq) {
          setAutoPlaying(false);
          return;
        }
        const afterVoiceMs = voicePace === 'slow' ? 550 : voicePace === 'normal' ? 250 : 380;
        await new Promise<void>((r) => window.setTimeout(r, afterVoiceMs));
      } else {
        const paceBase = voicePace === 'slow' ? 2800 : voicePace === 'normal' ? 1400 : 2100;
        const delayMs =
          safeStepIdx === 0
            ? paceBase + 250
            : studioAgentContext.opId === 'counting'
              ? paceBase - 250
              : paceBase;
        await new Promise<void>((r) => window.setTimeout(r, delayMs));
      }

      if (cancelled) return;
      if (voiceDirector.getStopSeq() !== startStopSeq) {
        setAutoPlaying(false);
        return;
      }
      if (safeStepIdx < studioSolution.steps.length - 1) {
        setStepIdx((prev) => Math.min(studioSolution.steps.length - 1, prev + 1));
      } else {
        setAutoPlaying(false);
      }
    };

    void runStep();
    return () => {
      cancelled = true;
      if (suppressCleanupStopRef.current) {
        suppressCleanupStopRef.current = false;
      } else {
        voiceDirector.stop();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    autoPlaying,
    portalMode,
    safeStepIdx,
    autoVoiceGuide,
    studioSolution.steps.length,
    simA,
    simB,
    selectedStudioUnit?.unitCode,
    playbackNonce,
    voiceMode,
    voicePace,
    cloudConfig,
  ]);

  function launchUnitSimulation(unit: ResolvedCurriculumUnit) {
    voiceDirector.stop();
    setActiveUnit(unit);
    setSimA(unit.initialA);
    setSimB(unit.initialB);
    setStepIdx(0);
    setAutoPlaying(false);
    setPortalMode('studio');
  }

  function handleToggleStudioAutoPlay() {
    if (autoPlaying) {
      voiceDirector.stop();
      setAutoPlaying(false);
      return;
    }
    voiceDirector.stop();
    if (safeStepIdx >= studioSolution.steps.length - 1) {
      setStepIdx(0);
    }
    setAutoPlaying(true);
    setPlaybackNonce((n) => n + 1);
  }

  function handleSpeakStudioCurrentStep() {
    setAutoPlaying(false);
    voiceDirector.stop();
    const narration = orchestrateStepTutorial(studioAgentContext, voicePace);
    void voiceDirector.playNarration(narration, {
      voiceMode,
      pace: voicePace,
      cloudConfig,
      preferStudioClip: false,
    });
  }

  async function handleSchoolLogin(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErr(null);
    setMsg(null);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) throw error;
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Login SIM Sekolah gagal. Periksa email dan sandi.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSchoolRegister(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErr(null);
    setMsg(null);
    try {
      const licCode = licenseInput.trim().toUpperCase();
      const check = await verifySchoolLicense(licCode);
      if (!check.valid) {
        setErr(
          check.reason ||
            'Kode Lisensi Sekolah tidak valid atau belum berlangganan aktif. Hubungi admin atau pilih paket sekolah di Website Umum.',
        );
        return;
      }
      const { data: signUpData, error: signUpErr } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            display_name: displayName.trim(),
            role: staffRole,
            account_type: 'school',
            organization: schoolOrg.trim() || check.holder_name || 'Sekolah Mitra',
            education_level: (check.education_levels?.[0] as Profile['education_level']) || 'sd',
            school_license_code: licCode,
          },
        },
      });
      if (signUpErr) throw signUpErr;
      if (signUpData.session) {
        setMsg(`Selamat datang! Akun SIM Sekolah terhubung ke lisensi ${licCode}.`);
      } else {
        setMsg(
          'Pendaftaran berhasil! Cek email untuk konfirmasi lalu masuk menggunakan akun sekolah Anda.',
        );
        setAuthTab('login');
      }
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Gagal mendaftarkan akun sekolah.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleActivateSchoolLicense(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !licenseInput.trim()) return;
    setSubmitting(true);
    setErr(null);
    setMsg(null);
    try {
      const licCode = licenseInput.trim().toUpperCase();
      const check = await verifySchoolLicense(licCode);
      if (!check.valid) {
        setErr(check.reason || 'Kode lisensi sekolah tidak valid atau tidak aktif.');
        return;
      }
      await updateProfileSettings(user.id, {
        role:
          profile?.role === 'enterprise_admin' || profile?.role === 'admin'
            ? profile.role
            : staffRole,
        account_type: 'school',
        organization: check.holder_name || profile?.organization || undefined,
        school_license_code: licCode,
      });
      setMsg(`Lisensi sekolah ${licCode} (${check.holder_name ?? ''}) berhasil diaktifkan!`);
      await loadSchoolContext(licCode);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Gagal mengaktifkan lisensi sekolah.');
    } finally {
      setSubmitting(false);
    }
  }

  // Loading state
  if (authLoading || (session && loading)) {
    return (
      <div className="grid min-h-screen place-items-center bg-slate-950 text-slate-200">
        <div className="space-y-2 text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-cyan-400 border-t-transparent" />
          <p className="text-sm font-semibold">
            Memuat SIM Pembelajaran Sekolah Jarimatika 3D…
          </p>
        </div>
      </div>
    );
  }

  // 1. UNAUTHENTICATED GATE: STRICTLY SCHOOL SIM LOGIN (NEVER FALLS BACK TO PUBLIC WEBSITE)
  if (!session || !user) {
    return (
      <div className="min-h-screen bg-[#101010] text-[#d4d4d4]">
        <div className="no-print px-3 pt-4 sm:px-4">
          <header className="onetel-navbar mx-auto max-w-6xl">
            <div className="flex items-center justify-between px-5 py-3.5">
              <div className="flex items-center gap-3">
                <PixarMenuIcon name="school" size={40} className="rounded-full" alt="SIM Sekolah" />
                <div>
                  <p className="text-sm font-extrabold uppercase tracking-wide text-white">
                    SIM Pembelajaran <span className="text-[#ffa500]">Jarimatika 3D</span>
                  </p>
                  <p className="text-[11px] text-[#5eead4]">
                    Aplikasi Portal Khusus Sekolah Berlangganan
                  </p>
                </div>
              </div>
              <a
                href={publicWebsiteUrl}
                className="onetel-btn px-4 py-2"
              >
                ← Website Umum
              </a>
            </div>
          </header>
        </div>

        <main className="mx-auto grid max-w-5xl gap-8 px-4 py-12 lg:grid-cols-5 lg:items-start">
          <div className="space-y-5 lg:col-span-2">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#009988]/20 px-3.5 py-1 text-[11px] font-semibold tracking-wider text-[#5eead4]">
              🔐 Portal Sekolah Terpisah · Langganan Institusi
            </span>
            <h1 className="text-3xl font-extrabold leading-tight text-white">
              Sistem Informasi Manajemen Pembelajaran Sekolah
            </h1>
            <p className="text-sm leading-relaxed text-[#b8b8b8]">
              Aplikasi khusus untuk sekolah mitra berlangganan Jarimatika 3D. Terpisah sepenuhnya
              dari website publik agar data guru, siswa, wali murid, kop surat sekolah, dan rapor
              digital terjaga aman.
            </p>
            <div className="onetel-card space-y-2.5 p-5 text-xs text-[#d4d4d4]">
              <p className="font-bold uppercase tracking-wider text-[#ffa500]">
                Modul Tersedia untuk Sekolah Berlangganan:
              </p>
              <p className="flex items-center gap-2">
                <PixarMenuIcon name="home" size={18} />
                <span>Pengaturan Kop Surat, Logo, NPSN, Kepala Sekolah &amp; KKM</span>
              </p>
              <p className="flex items-center gap-2">
                <PixarMenuIcon name="program" size={18} />
                <span>
                  Kurikulum Auto Generator: Jadwal, Kelompok, RKH Harian &amp; Rapor Otomatis
                </span>
              </p>
              <p className="flex items-center gap-2">
                <PixarMenuIcon name="dashboard" size={18} />
                <span>Master Data Guru, Siswa, Wali Murid &amp; Kode Undangan Kelas</span>
              </p>
              <p className="flex items-center gap-2">
                <PixarMenuIcon name="progress" size={18} />
                <span>
                  Rapor Perkembangan A4 Otomatis &amp; Kirim via WhatsApp / SMS ke Orang Tua
                </span>
              </p>
              <p className="flex items-center gap-2">
                <PixarMenuIcon name="demo3d" size={18} />
                <span>Studio Mengajar 3D Sinkron Suara Kak Raka &amp; Pose Tangan</span>
              </p>
            </div>
          </div>

          <div className="onetel-card border-t-4 border-t-[#009988] p-6 sm:p-8 lg:col-span-3">
            <div className="mb-5 flex gap-1.5 rounded-full bg-white/[0.04] p-1">
              <button
                type="button"
                onClick={() => {
                  setAuthTab('login');
                  setErr(null);
                  setMsg(null);
                }}
                className={`flex-1 rounded-full py-2.5 text-xs font-semibold transition ${
                  authTab === 'login' ? 'bg-[#009988] text-white' : 'text-[#9e9e9e] hover:text-white'
                }`}
              >
                Masuk Operator / Guru Sekolah
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthTab('register');
                  setErr(null);
                  setMsg(null);
                }}
                className={`flex-1 rounded-full py-2.5 text-xs font-semibold transition ${
                  authTab === 'register' ? 'bg-[#d54ab6] text-white' : 'text-[#9e9e9e] hover:text-white'
                }`}
              >
                Aktivasi Akun + Lisensi Sekolah
              </button>
            </div>

            {err && (
              <div className="mb-4 rounded-xl border border-rose-400/40 bg-rose-500/15 px-4 py-2.5 text-xs text-rose-100">
                ⚠️ {err}
              </div>
            )}
            {msg && (
              <div className="mb-4 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-2.5 text-xs text-emerald-100">
                ✅ {msg}
              </div>
            )}

            {authTab === 'login' ? (
              <form onSubmit={handleSchoolLogin} className="space-y-4 text-xs">
                <div>
                  <label className="mb-1 block text-slate-300">Email Sekolah / Operator / Guru</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="operator@sekolah.sch.id"
                    className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2.5 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-300">Kata Sandi</label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2.5 text-sm text-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-cyan-500 py-3 text-sm font-extrabold text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
                >
                  {submitting ? 'Memverifikasi Akses…' : 'Masuk ke SIM Sekolah →'}
                </button>
                <p className="text-center text-[11px] text-slate-400">
                  Belum berlangganan lisensi sekolah?{' '}
                  <a href={publicWebsiteUrl} className="font-semibold text-cyan-300 hover:underline">
                    Lihat Paket Sekolah di Website Utama
                  </a>
                </p>
              </form>
            ) : (
              <form onSubmit={handleSchoolRegister} className="grid gap-3.5 text-xs sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-cyan-200 font-bold">
                    Kode Lisensi Langganan Sekolah (Wajib)
                  </label>
                  <input
                    required
                    value={licenseInput}
                    onChange={(e) => setLicenseInput(e.target.value.toUpperCase())}
                    placeholder="cth. JRM-ENT-2026-SDN01M"
                    className="w-full rounded-xl border border-cyan-400/50 bg-slate-900/80 px-3.5 py-2.5 font-mono text-sm text-cyan-200"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-300">Nama Lengkap Operator / Guru</label>
                  <input
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Ibu Ratna Sari, S.Pd"
                    className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2.5 text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-300">Peran di Sekolah</label>
                  <select
                    value={staffRole}
                    onChange={(e) => setStaffRole(e.target.value as 'school_admin' | 'teacher')}
                    className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2.5 text-white"
                  >
                    <option value="school_admin">Operator / Admin Sekolah</option>
                    <option value="teacher">Guru / Wali Kelas</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-slate-300">Nama Sekolah / Institusi</label>
                  <input
                    required
                    value={schoolOrg}
                    onChange={(e) => setSchoolOrg(e.target.value)}
                    placeholder="SD Negeri 01 Mojokerto"
                    className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2.5 text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-300">Email Resmi Sekolah</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="guru@sekolah.sch.id"
                    className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2.5 text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-300">Buat Kata Sandi</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2.5 text-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-xl bg-emerald-500 py-3 text-sm font-extrabold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
                  >
                    {submitting ? 'Memverifikasi Lisensi…' : 'Aktifkan SIM Sekolah & Masuk →'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </main>
      </div>
    );
  }

  const isStaff =
    profile?.role === 'teacher' ||
    profile?.role === 'school_admin' ||
    profile?.role === 'enterprise_admin' ||
    profile?.role === 'admin';

  const lic = overview?.license;
  const licCheck = lic
    ? isLicenseSubscriptionActive({
        license_key: lic.license_key,
        education_levels: lic.education_levels,
        status: lic.status,
        expires_at: lic.expires_at,
      })
    : { active: false, reason: overview?.reason };
  const isSubscriptionActive = Boolean(overview?.has_license && lic && licCheck.active);

  const headerSchoolName =
    overview?.settings?.school_name || lic?.holder_name || profile?.organization || 'SIM Sekolah Jarimatika 3D';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Standalone SIM Sekolah Top Navigation */}
      <header className="no-print sticky top-0 z-40 border-b border-white/10 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            {overview?.settings?.logo_data_url ? (
              <img
                src={overview.settings.logo_data_url}
                alt="Logo Sekolah"
                className="h-10 w-10 rounded-xl bg-white object-contain p-1"
              />
            ) : (
              <PixarMenuIcon name="school" size={40} className="rounded-xl" alt="SIM Sekolah" />
            )}
            <div>
              <p className="text-sm font-extrabold text-white">{headerSchoolName}</p>
              <p className="text-[11px] text-cyan-300">
                SIM Pembelajaran Jarimatika 3D
                {overview?.settings?.npsn ? ` · NPSN ${overview.settings.npsn}` : ''}
                {overview?.settings?.academic_year
                  ? ` · TA ${overview.settings.academic_year} (${overview.settings.semester})`
                  : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isSubscriptionActive && (
              <>
                <button
                  type="button"
                  onClick={() => setPortalMode('sim')}
                  className={`group flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                    portalMode === 'sim'
                      ? 'bg-cyan-500 text-slate-950'
                      : 'border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                  }`}
                >
                  <PixarMenuIcon name="dashboard" size={18} />
                  <span>Dasbor SIM Sekolah</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPortalMode('studio')}
                  className={`group flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                    portalMode === 'studio'
                      ? 'bg-brand-500 text-white'
                      : 'border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                  }`}
                >
                  <PixarMenuIcon name="demo3d" size={18} />
                  <span>Studio Mengajar 3D</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPortalMode('sim');
                    setWorkspaceTab('settings');
                  }}
                  className="group flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-cyan-200 hover:bg-white/10"
                >
                  <PixarMenuIcon name="home" size={18} />
                  <span>Kop Surat</span>
                </button>
              </>
            )}
            {(profile?.role === 'enterprise_admin' || profile?.role === 'admin') && (
              <input
                value={adminLicenseCode}
                onChange={(e) => setAdminLicenseCode(e.target.value.toUpperCase())}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void loadSchoolContext(adminLicenseCode);
                }}
                placeholder="Ganti Kode Lisensi Sekolah"
                className="w-44 rounded-xl border border-cyan-400/35 bg-slate-900 px-3 py-1.5 font-mono text-xs text-white"
              />
            )}
            <a
              href={publicWebsiteUrl}
              className="rounded-xl border border-white/15 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-white/10"
            >
              Website Umum
            </a>
            <button
              type="button"
              onClick={() => void supabase.auth.signOut()}
              className="rounded-xl border border-rose-400/35 bg-rose-500/15 px-3 py-2 text-xs font-bold text-rose-200 hover:bg-rose-500/25"
            >
              Keluar
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6">
        {err && (
          <div className="mb-4 rounded-xl border border-rose-400/40 bg-rose-500/15 px-4 py-2.5 text-xs text-rose-100">
            ⚠️ {err}
          </div>
        )}
        {msg && (
          <div className="mb-4 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-2.5 text-xs text-emerald-100">
            ✅ {msg}
          </div>
        )}

        {/* 2. SUBSCRIPTION / ROLE GATES */}
        {(!isStaff || !isSubscriptionActive) && (
          <div className="mx-auto max-w-2xl glass rounded-3xl border-amber-400/35 p-8 text-center">
            <div className="text-4xl">{!isStaff ? '🔒' : '🏫'}</div>
            <h1 className="mt-3 text-2xl font-extrabold text-white">
              {!isStaff
                ? 'Akses Terbatas: Khusus Sekolah Berlangganan'
                : 'Aktifkan Lisensi Langganan Sekolah'}
            </h1>
            <p className="mt-2 text-sm text-slate-300">
              {!isStaff
                ? `Akun Anda (${profile?.display_name || user.email}) saat ini berstatus "${profile?.role || 'umum'}". SIM Pembelajaran Sekolah hanya dapat dibuka oleh akun Operator Sekolah / Guru dengan Kode Lisensi Sekolah aktif.`
                : licCheck.reason ||
                  overview?.reason ||
                  'Masukkan Kode Lisensi Sekolah aktif Anda untuk membuka seluruh fitur SIM Pembelajaran Sekolah Jarimatika 3D.'}
            </p>

            <form onSubmit={handleActivateSchoolLicense} className="mt-6 space-y-3 text-left text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-slate-300">Kode Lisensi Sekolah</label>
                  <input
                    required
                    value={licenseInput}
                    onChange={(e) => setLicenseInput(e.target.value.toUpperCase())}
                    placeholder="cth. JRM-ENT-2026-SDN01M"
                    className="w-full rounded-xl border border-cyan-400/40 bg-slate-900 px-3.5 py-2.5 font-mono text-sm text-cyan-200"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-300">Peran Pengelola</label>
                  <select
                    value={staffRole}
                    onChange={(e) => setStaffRole(e.target.value as 'school_admin' | 'teacher')}
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-white"
                  >
                    <option value="school_admin">Operator / Admin Sekolah</option>
                    <option value="teacher">Guru Pengampu</option>
                  </select>
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-cyan-500 py-3 text-sm font-extrabold text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
              >
                {submitting ? 'Memverifikasi Langganan…' : 'Verifikasi & Buka SIM Sekolah'}
              </button>
            </form>

            <div className="mt-5 flex flex-wrap justify-center gap-3 text-xs">
              <a
                href={publicWebsiteUrl}
                className="rounded-xl border border-white/15 px-4 py-2 text-slate-300 hover:bg-white/10"
              >
                ← Kembali ke Website Umum
              </a>
            </div>
          </div>
        )}

        {/* 3. ACTIVE SUBSCRIBED SCHOOL DASHBOARD */}
        {isStaff && isSubscriptionActive && lic && portalMode === 'sim' && (
          <SchoolWorkspace
            key={`${lic.license_key}-${workspaceTab}`}
            license={lic}
            classrooms={overview?.classrooms ?? []}
            members={overview?.members ?? []}
            operationStats={overview?.operation_stats ?? []}
            guardians={overview?.guardians ?? []}
            rosterEntries={overview?.roster_entries ?? []}
            settings={overview?.settings}
            curriculumUnits={overview?.curriculum_units ?? []}
            initialTab={workspaceTab}
            isLivePostgres
            canCreateClassroom
            canManageLicenseSeats={
              profile?.role === 'school_admin' ||
              profile?.role === 'enterprise_admin' ||
              profile?.role === 'admin'
            }
            onSimulateUnit={launchUnitSimulation}
            onCreateClassroom={async (name, lvl) => {
              await createSchoolClassroom(name, lvl);
              await loadSchoolContext();
            }}
            onReleaseMember={async (id) => {
              await releaseSchoolMember(id);
              await loadSchoolContext();
            }}
            onRefresh={() => loadSchoolContext()}
          />
        )}

        {/* 4. BUILT-IN CLASSROOM 3D TEACHING STUDIO (INSIDE SCHOOL PORTAL) */}
        {isStaff && isSubscriptionActive && lic && portalMode === 'studio' && (
          <div className="space-y-4">
            <div className="glass flex flex-wrap items-center justify-between gap-3 rounded-2xl border-cyan-400/30 p-4 text-xs">
              <div>
                <p className="font-bold text-cyan-300">
                  🖐️ Studio Peraga Mengajar 3D Sekolah · {headerSchoolName}
                </p>
                <p className="text-slate-300">
                  {selectedStudioUnit
                    ? `${selectedStudioUnit.faseLabel} (${selectedStudioUnit.gradeLabel}) — ${selectedStudioUnit.title}`
                    : 'Pilih unit kurikulum di samping untuk diperagakan di kelas.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedStudioUnit?.unitCode ?? ''}
                  onChange={(e) => {
                    const found = schoolCurriculum.find((u) => u.unitCode === e.target.value);
                    if (found) launchUnitSimulation(found);
                  }}
                  className="rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white"
                >
                  {schoolCurriculum
                    .filter((u) => u.isEnabled)
                    .map((u) => (
                      <option key={u.unitCode} value={u.unitCode}>
                        [{u.educationLevel.toUpperCase()} · {u.gradeLabel}] {u.title}
                      </option>
                    ))}
                </select>
                <button
                  type="button"
                  onClick={() => setPortalMode('sim')}
                  className="rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 font-bold text-white hover:bg-white/10"
                >
                  ← Kembali ke SIM Sekolah
                </button>
              </div>
            </div>

            <div className="grid gap-5 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-7">
                <div className="glass overflow-hidden rounded-3xl p-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-3 py-2 text-[11px]">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-bold ${
                        autoPlaying || voiceState.playing
                          ? 'bg-emerald-500/20 text-emerald-200'
                          : 'bg-white/10 text-slate-300'
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          autoPlaying || voiceState.playing
                            ? 'animate-pulse bg-emerald-400'
                            : 'bg-slate-400'
                        }`}
                      />
                      {autoPlaying
                        ? `Sinkron 3D & Suara Kak Raka · Langkah ${safeStepIdx + 1}/${studioSolution.steps.length}`
                        : voiceState.playing
                          ? `Kak Raka Menjelaskan Pose Langkah ${safeStepIdx + 1}`
                          : `Siap Peraga · Langkah ${safeStepIdx + 1}/${studioSolution.steps.length}`}
                    </span>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setAutoVoiceGuide((v) => !v)}
                        className={`rounded-lg border px-2.5 py-1 font-semibold transition ${
                          autoVoiceGuide
                            ? 'border-cyan-400/45 bg-cyan-500/15 text-cyan-200'
                            : 'border-white/15 bg-white/5 text-slate-400'
                        }`}
                      >
                        {autoVoiceGuide ? '🔊 Suara Otomatis: AKTIF' : '🔇 Suara Otomatis: MATI'}
                      </button>
                      <select
                        value={voicePace}
                        onChange={(e) => setVoicePace(e.target.value as VoicePace)}
                        className="rounded-lg border border-white/15 bg-slate-900 px-2 py-1 text-[11px] text-white"
                      >
                        <option value="slow">Tempo Pelan (PAUD/TK)</option>
                        <option value="calm">Tempo Kalem (Standar)</option>
                        <option value="normal">Tempo Normal</option>
                      </select>
                    </div>
                  </div>

                  <div className="h-[400px] w-full">
                    <Scene3D
                      left={studioSolution.steps[safeStepIdx]?.left ?? [false, false, false, false, false]}
                      right={
                        studioSolution.steps[safeStepIdx]?.right ?? [false, false, false, false, false]
                      }
                      leftLabel={studioSolution.steps[safeStepIdx]?.leftLabel ?? ''}
                      rightLabel={studioSolution.steps[safeStepIdx]?.rightLabel ?? ''}
                      leftHighlight={
                        studioSolution.steps[safeStepIdx]?.highlight === 'left' ||
                        studioSolution.steps[safeStepIdx]?.highlight === 'both'
                      }
                      rightHighlight={
                        studioSolution.steps[safeStepIdx]?.highlight === 'right' ||
                        studioSolution.steps[safeStepIdx]?.highlight === 'both'
                      }
                    />
                  </div>

                  {voiceState.activeClause && (
                    <div className="border-t border-cyan-400/20 bg-slate-900/90 px-4 py-2 text-center text-xs font-medium text-cyan-100">
                      🎙️ <b className="text-cyan-300">Kak Raka:</b> &ldquo;{voiceState.activeClause}&rdquo;
                    </div>
                  )}
                </div>

                <div className="glass flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 text-xs">
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-2 text-slate-300">
                      Nilai A:
                      <input
                        type="number"
                        value={simA}
                        onChange={(e) => {
                          voiceDirector.stop();
                          setAutoPlaying(false);
                          setSimA(Number(e.target.value));
                          setStepIdx(0);
                        }}
                        className="w-20 rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1 text-white"
                      />
                    </label>
                    <label className="flex items-center gap-2 text-slate-300">
                      Nilai B:
                      <input
                        type="number"
                        value={simB}
                        onChange={(e) => {
                          voiceDirector.stop();
                          setAutoPlaying(false);
                          setSimB(Number(e.target.value));
                          setStepIdx(0);
                        }}
                        className="w-20 rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1 text-white"
                      />
                    </label>
                    {selectedStudioUnit && (
                      <span className="rounded-lg bg-cyan-500/15 px-2.5 py-1 text-[11px] font-semibold text-cyan-200">
                        {selectedStudioUnit.validation.badge}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={safeStepIdx <= 0}
                      onClick={() => {
                        voiceDirector.stop();
                        setStepIdx((i) => Math.max(0, i - 1));
                      }}
                      className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 font-semibold text-slate-200 hover:bg-white/10 disabled:opacity-40"
                    >
                      ← Sebelumnya
                    </button>
                    <button
                      type="button"
                      disabled={safeStepIdx >= studioSolution.steps.length - 1}
                      onClick={() => {
                        voiceDirector.stop();
                        setStepIdx((i) => Math.min(studioSolution.steps.length - 1, i + 1));
                      }}
                      className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 font-semibold text-slate-200 hover:bg-white/10 disabled:opacity-40"
                    >
                      Berikutnya →
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        voiceDirector.stop();
                        setStepIdx(0);
                        setAutoPlaying(true);
                        setPlaybackNonce((n) => n + 1);
                      }}
                      className="rounded-lg bg-emerald-500 px-3 py-1 font-extrabold text-slate-950 hover:bg-emerald-400"
                    >
                      ↺ Putar Sinkron dari Awal
                    </button>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5">
                <StepPanel
                  steps={studioSolution.steps}
                  current={safeStepIdx}
                  onSelect={(i) => {
                    voiceDirector.stop();
                    setStepIdx(i);
                    if (autoPlaying) {
                      setPlaybackNonce((n) => n + 1);
                    }
                  }}
                  isAutoPlaying={autoPlaying}
                  onToggleAutoPlay={handleToggleStudioAutoPlay}
                  onSpeakCurrent={handleSpeakStudioCurrentStep}
                />
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
