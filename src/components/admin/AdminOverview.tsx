import { formatIDR } from '../../lib/rbac';
import type { EnterpriseSnapshot } from '../../lib/enterpriseStore';
import { buildConversionPlaybook } from '../../lib/conversionPlaybook';
import type { DynamicCurriculumModule } from '../../lib/agents/curriculumUpdaterAgent';
import type { KnowledgeEntry } from '../../lib/agents/knowledgeBase';
import { LEVELS } from '../../lib/levels';

export type AdminTabId =
  | 'overview'
  | 'live_host'
  | 'proposal_rab'
  | 'users'
  | 'billing'
  | 'crm'
  | 'school_panel'
  | 'erp'
  | 'accounting'
  | 'licenses'
  | 'hrd'
  | 'cms'
  | 'operations'
  | 'knowledge';

interface Props {
  snapshot: EnterpriseSnapshot;
  dynamicModules: DynamicCurriculumModule[];
  knowledgeBase?: KnowledgeEntry[];
  onNavigate: (tab: AdminTabId) => void;
  onOpenKnowledge?: (filter: 'all' | 'vault_treasure' | 'autonomous_ai' | 'requested') => void;
}

export function AdminOverview({
  snapshot,
  dynamicModules,
  knowledgeBase = [],
  onNavigate,
  onOpenKnowledge,
}: Props) {
  const totalRevenue = snapshot.accounting
    .filter((t) => t.tx_type === 'Revenue')
    .reduce((acc, t) => acc + t.amount_idr, 0);
  const totalExpense = snapshot.accounting
    .filter((t) => t.tx_type !== 'Revenue')
    .reduce((acc, t) => acc + t.amount_idr, 0);
  const netProfit = totalRevenue - totalExpense;
  const totalPPN = snapshot.accounting.reduce((acc, t) => acc + (t.tax_ppn_idr || 0), 0);

  const activeLicenses = snapshot.licenses.filter((l) => l.status === 'Active');
  const totalSeats = activeLicenses.reduce((acc, l) => acc + l.max_seats, 0);
  const usedSeats = activeLicenses.reduce((acc, l) => acc + l.used_seats, 0);

  const totalPipelineARR = snapshot.crm.reduce((acc, c) => acc + c.arr_idr, 0);
  const activeEmployees = snapshot.employees.filter((e) => e.status === 'Active').length;
  const latestRelease = snapshot.releases.find((r) => r.status === 'Published') ?? snapshot.releases[0];
  const builtInOpsCount = LEVELS.reduce((s, l) => s + l.operations.length, 0);
  const kbPublished = knowledgeBase.filter((k) => k.is_active && (k.release_status ?? 'published') === 'published').length;
  const kbVault = knowledgeBase.filter((k) => k.release_status === 'vault_treasure').length;
  const kbAuto = knowledgeBase.filter((k) => k.source === 'autonomous_ai').length;
  const kbRequests = knowledgeBase.filter((k) => Boolean(k.module_requested)).length;

  const ua = snapshot.userAnalytics;
  const nowMs = Date.now();
  const computed7d =
    ua?.active_7d ??
    snapshot.users.filter((u) => {
      if (!u.last_active_at) return false;
      return nowMs - new Date(u.last_active_at).getTime() <= 7 * 86400_000;
    }).length;
  const computedInactive =
    ua?.inactive_users ??
    snapshot.users.filter((u) => {
      if (!u.last_active_at) return true;
      return nowMs - new Date(u.last_active_at).getTime() > 30 * 86400_000;
    }).length;
  const newLeadsCount = snapshot.websiteInquiries.filter((i) => i.status === 'New').length;

  const pendingEscalationsCount = (snapshot.escalations ?? []).filter(
    (e) => e.status === 'pending_human' || e.status === 'in_review',
  ).length;
  const hostSessionsCount = (snapshot.hostSessions ?? []).length;
  const proposalsCount = (snapshot.proposals ?? []).length;
  const playbookCount = buildConversionPlaybook(
    snapshot.users,
    snapshot.licenses,
    snapshot.runtimeSettings,
  ).length;

  return (
    <div className="space-y-6">
      {pendingEscalationsCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/50 bg-amber-500/15 px-5 py-3.5 text-xs text-amber-100">
          <div className="flex items-center gap-3">
            <span className="text-xl">🙋</span>
            <div>
              <p className="font-extrabold text-white">
                {pendingEscalationsCount} Pertanyaan Klien Menunggu Keputusan Manusia (Human-in-the-Loop)
              </p>
              <p className="text-[11px] text-amber-200">
                Multi-Agen AI Live Host menahan pertanyaan khusus (diskon/termin/MoU/fitur custom)
                agar disetujui Manajemen sebelum dijawab ke klien.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('live_host')}
            className="rounded-xl bg-amber-400 px-4 py-2 font-extrabold text-slate-950 hover:bg-amber-300"
          >
            Tinjau &amp; Jawab Sekarang →
          </button>
        </div>
      )}
      {/* Executive KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Pendapatan Tercatat"
          value={formatIDR(totalRevenue)}
          sub={`PPN Keluaran: ${formatIDR(totalPPN)}`}
          badge="Accounting"
          accent="emerald"
          onClick={() => onNavigate('accounting')}
        />
        <KpiCard
          title="Laba Bersih Operasional"
          value={formatIDR(netProfit)}
          sub={`Total Beban & Payroll: ${formatIDR(totalExpense)}`}
          badge="P&L Live"
          accent={netProfit >= 0 ? 'cyan' : 'rose'}
          onClick={() => onNavigate('accounting')}
        />
        <KpiCard
          title="Pipeline CRM & ARR"
          value={formatIDR(totalPipelineARR)}
          sub={`${snapshot.crm.length} akun sekolah & keluarga`}
          badge="CRM"
          accent="amber"
          onClick={() => onNavigate('crm')}
        />
        <KpiCard
          title="Lisensi & Kursi Aktif"
          value={`${usedSeats} / ${totalSeats}`}
          sub={`${activeLicenses.length} lisensi aktif · ${activeEmployees} SDM`}
          badge="Licenses"
          accent="violet"
          onClick={() => onNavigate('licenses')}
        />
      </div>

      {/* Live Service Quality & User Activity Telemetry */}
      <div className="glass rounded-2xl border border-cyan-400/25 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="rounded-full bg-cyan-500/20 px-2.5 py-0.5 text-[11px] font-bold text-cyan-200">
              📡 Telemetri Kualitas Layanan &amp; Aktivitas Pengguna
            </span>
            <h3 className="mt-1.5 text-base font-extrabold text-white">
              Monitoring Penggunaan Aplikasi &amp; Website Secara Langsung
            </h3>
          </div>
          <div className="flex flex-wrap gap-2">
            {newLeadsCount > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('cms')}
                className="rounded-xl bg-amber-500/20 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-500/30"
              >
                📩 {newLeadsCount} Pesan / Lead Baru
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('live_host')}
              className="rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25"
            >
              🎯 {playbookCount} Prospek Trial/Retensi →
            </button>
            <button
              type="button"
              onClick={() => onNavigate('users')}
              className="rounded-xl border border-cyan-400/35 bg-cyan-500/15 px-3 py-1.5 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25"
            >
              👥 Detail Pengguna Aktif &amp; Tidak Aktif →
            </button>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-xl border border-white/10 bg-slate-900/60 p-3">
            <div className="text-[11px] text-slate-400">Aktif Hari Ini (24 Jam)</div>
            <div className="mt-1 text-2xl font-black text-emerald-300">
              {ua?.active_today ?? 0}
            </div>
            <div className="text-[10px] text-slate-400">dari {ua?.total_users ?? snapshot.users.length} total akun</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-slate-900/60 p-3">
            <div className="text-[11px] text-slate-400">Aktif 7 Hari / 30 Hari</div>
            <div className="mt-1 text-2xl font-black text-cyan-300">
              {computed7d} <span className="text-sm text-slate-400">/ {ua?.active_30d ?? computed7d}</span>
            </div>
            <div className="text-[10px] text-slate-400">Retensi aktif mingguan &amp; bulanan</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-slate-900/60 p-3">
            <div className="text-[11px] text-slate-400">Pengguna Tidak Aktif</div>
            <div className="mt-1 text-2xl font-black text-rose-300">{computedInactive}</div>
            <div className="text-[10px] text-slate-400">&gt;30 hari atau belum buka aplikasi</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-slate-900/60 p-3">
            <div className="text-[11px] text-slate-400">Akurasi Latihan Global</div>
            <div className="mt-1 text-2xl font-black text-amber-300">
              {ua?.accuracy_pct ?? 0}%
            </div>
            <div className="text-[10px] text-slate-400">
              {ua?.total_practice_attempts ?? 0} soal dikerjakan
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-slate-900/60 p-3">
            <div className="text-[11px] text-slate-400">Kecepatan Jawab Rata-rata</div>
            <div className="mt-1 text-2xl font-black text-violet-300">
              {ua?.avg_response_ms ? `${(ua.avg_response_ms / 1000).toFixed(1)}d` : '—'}
            </div>
            <div className="text-[10px] text-slate-400">
              🏫 {ua?.school_users ?? snapshot.users.filter((u) => u.account_type === 'school').length} sekolah · 👤 {ua?.personal_users ?? snapshot.users.filter((u) => u.account_type === 'personal').length} personal
            </div>
          </div>
        </div>

        {ua?.level_breakdown && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3 text-[11px]">
            <span className="font-semibold text-slate-400">Sebaran Jenjang:</span>
            {Object.entries(ua.level_breakdown).map(([lvl, cnt]) => (
              <span key={lvl} className="rounded-full bg-white/10 px-2.5 py-0.5 font-semibold uppercase text-slate-200">
                {lvl}: <b className="text-cyan-300">{cnt}</b>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* AI Treasure Vault & Curriculum Command Spotlight */}
      <div className="glass rounded-2xl border border-amber-400/30 bg-gradient-to-r from-amber-500/10 via-slate-900/75 to-violet-500/10 p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
                💎 AI Treasure Vault &amp; R&amp;D Kurikulum
              </span>
              <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
                {kbPublished} Materi Publik
              </span>
              <span className="rounded-full bg-amber-500/25 px-2.5 py-0.5 text-[11px] font-bold text-amber-100">
                {kbVault} Skenario Brankas Privat
              </span>
              {kbAuto > 0 && (
                <span className="rounded-full bg-violet-500/25 px-2.5 py-0.5 text-[11px] font-bold text-violet-200">
                  🤖 {kbAuto} Tangkapan Otonom AI
                </span>
              )}
              {kbRequests > 0 && (
                <span className="rounded-full bg-rose-500/25 px-2.5 py-0.5 text-[11px] font-bold text-rose-200">
                  📩 {kbRequests} Permintaan Modul Baru
                </span>
              )}
            </div>
            <h3 className="mt-2 text-base font-extrabold text-white">
              Brankas Pakar AI (28 Skenario), Parser KABATAKU &amp; Promosi Modul 3D
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              Brankas menyimpan 28 metode lanjutan (Jarimatika 21–100, Chisanbop, Trachtenberg, Nikhilam, Jari Biner 0–1.023, Akar Kubik ∛, &amp; KABATAKU bertingkat seperti{' '}
              <code className="rounded bg-black/30 px-1 text-amber-200">-74 + 23 × 4/5 = -55,6</code>) secara privat untuk Kak Nara &amp; Kak Raka, menangkap pertanyaan luar-modul dari siswa, dan mempromosikannya 1-klik ke 4 template visual 3D baru.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                onOpenKnowledge ? onOpenKnowledge('vault_treasure') : onNavigate('knowledge')
              }
              className="rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 transition hover:bg-amber-300"
            >
              💎 Buka Brankas Pakar ({kbVault})
            </button>
            <button
              type="button"
              onClick={() =>
                onOpenKnowledge
                  ? onOpenKnowledge(kbRequests > 0 ? 'requested' : 'autonomous_ai')
                  : onNavigate('knowledge')
              }
              className="rounded-xl border border-violet-400/40 bg-violet-500/20 px-3.5 py-2 text-xs font-bold text-violet-100 transition hover:bg-violet-500/30"
            >
              🤖 Tangkapan &amp; Antrean ({kbAuto + kbRequests})
            </button>
            <button
              type="button"
              onClick={() => onNavigate('operations')}
              className="rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3.5 py-2 text-xs font-bold text-cyan-100 transition hover:bg-cyan-500/25"
            >
              🧮 Pratinjau 3D &amp; Kurikulum
            </button>
          </div>
        </div>
      </div>

      {/* System Status & Quick Module Shortcuts */}
      <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
        <div className="glass rounded-2xl p-5">
          <h3 className="text-base font-bold text-white">Ringkasan Modul Enterprise</h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <ModuleTile
              icon="🎙️"
              title="Live Host AI & Eskalasi HITL"
              stat={`${hostSessionsCount} Sesi · ${pendingEscalationsCount} Antrean Manusia`}
              desc="Multi-Agen AI penjawab produk & routing keputusan manusia."
              onClick={() => onNavigate('live_host')}
            />
            <ModuleTile
              icon="📄"
              title="Proposal & RAB Generator"
              stat={`${proposalsCount} Dokumen Tersimpan`}
              desc="Buat surat penawaran B2B, RAB BOS/PPN 11%, & cetak PDF A4."
              onClick={() => onNavigate('proposal_rab')}
            />
            <ModuleTile
              icon="🛡️"
              title="Pengguna APK & Hak Akses"
              stat={`${snapshot.users.length} Akun (${snapshot.users.filter((u) => u.account_type === 'school').length} Sekolah)`}
              desc="Kelola peran, jenjang, & lisensi user APK."
              onClick={() => onNavigate('users')}
            />
            <ModuleTile
              icon="💳"
              title="Harga, Billing & Rekening"
              stat={`${snapshot.billingOrders.filter((o) => o.status === 'Waiting Verification' || o.status === 'Pending').length} Menunggu · ${snapshot.paymentChannels.length} Channel`}
              desc="Verifikasi transfer BCA/SeaBank/GoPay, DP 50%, & auto-jurnal PPN."
              onClick={() => onNavigate('billing')}
            />
            <ModuleTile
              icon="🤝"
              title="CRM & Sekolah"
              stat={`${snapshot.crm.filter((c) => c.stage === 'Aktif').length} Aktif / ${snapshot.crm.length} Total`}
              desc="Kelola prospek sekolah B2B, demo, dan keluarga Pro."
              onClick={() => onNavigate('crm')}
            />
            <ModuleTile
              icon="🏫"
              title="Panel Sekolah (/school)"
              stat={`${snapshot.licenses.filter((l) => l.plan === 'Sekolah' || l.plan === 'Enterprise').length} Sekolah`}
              desc="Lihat tampilan /school: kelas guru, kode gabung, nilai siswa & kursi."
              onClick={() => onNavigate('school_panel')}
            />
            <ModuleTile
              icon="⚙️"
              title="ERP & Operasional"
              stat={`${snapshot.erp.filter((e) => e.status === 'In Progress').length} Berjalan`}
              desc="Proyek infrastruktur AI, pengadaan lab, & tiket SLA."
              onClick={() => onNavigate('erp')}
            />
            <ModuleTile
              icon="👥"
              title="HRD & Payroll"
              stat={`${activeEmployees} Pegawai · ${snapshot.payrollRuns.length} Run`}
              desc="Direktori tim, BPJS/PPh21, & pencairan gaji ke jurnal."
              onClick={() => onNavigate('hrd')}
            />
            <ModuleTile
              icon="🧩"
              title="CMS & Update Software"
              stat={`${snapshot.menus.filter((m) => m.is_active).length} Menu · ${latestRelease?.version ?? 'v2.4.0'}`}
              desc="Atur menu, feature flags, rilis OTA, & operasi bilangan."
              onClick={() => onNavigate('cms')}
            />
            <ModuleTile
              icon="🧮"
              title="Operasi Bilangan & Kurikulum"
              stat={`${builtInOpsCount} Bawaan + ${dynamicModules.length} Dinamis`}
              desc="Tambah operasi baru & pratinjau tangan 3D langsung."
              onClick={() => onNavigate('operations')}
            />
            <ModuleTile
              icon="🔑"
              title="Manajemen Lisensi"
              stat={`${activeLicenses.length} Kunci Aktif`}
              desc="Terbitkan kode lisensi sekolah, kuota kursi, & hak fitur."
              onClick={() => onNavigate('licenses')}
            />
            <ModuleTile
              icon="🧠"
              title="Brankas & Pengetahuan AI"
              stat={`${kbPublished} Publik · ${kbVault} Brankas${kbRequests ? ` · ${kbRequests} Request` : ''}`}
              desc="Kelola 28 skenario lanjutan, tangkapan otonom AI, & promosi ke Modul 3D."
              onClick={() => onNavigate('knowledge')}
            />
          </div>
        </div>

        {/* Recent Audit Logs */}
        <div className="glass rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-white">Jejak Audit Sistem</h3>
            <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] text-slate-300">
              {snapshot.auditLogs.length} aktivitas
            </span>
          </div>
          <div className="mt-4 max-h-80 space-y-2.5 overflow-y-auto pr-1">
            {snapshot.auditLogs.slice(0, 12).map((log) => (
              <div
                key={log.id}
                className="rounded-xl border border-white/10 bg-slate-900/50 px-3 py-2.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-cyan-300">
                    [{log.module}] {log.action}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {new Date(log.created_at).toLocaleString('id-ID')}
                  </span>
                </div>
                <p className="mt-1 text-slate-200">{log.target}</p>
                <p className="mt-0.5 text-[11px] text-slate-400">Oleh: {log.actor_email}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function KpiCard({
  title,
  value,
  sub,
  badge,
  accent,
  onClick,
}: {
  title: string;
  value: string;
  sub: string;
  badge: string;
  accent: 'emerald' | 'cyan' | 'amber' | 'violet' | 'rose';
  onClick: () => void;
}) {
  const ring = {
    emerald: 'border-emerald-400/30 bg-emerald-500/10',
    cyan: 'border-cyan-400/30 bg-cyan-500/10',
    amber: 'border-amber-400/30 bg-amber-500/10',
    violet: 'border-violet-400/30 bg-violet-500/10',
    rose: 'border-rose-400/30 bg-rose-500/10',
  }[accent];

  return (
    <button
      type="button"
      onClick={onClick}
      className={`card-hover rounded-2xl border p-4 text-left ${ring}`}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-300">{title}</span>
        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-white">
          {badge}
        </span>
      </div>
      <p className="mt-2 text-2xl font-extrabold text-white">{value}</p>
      <p className="mt-1 text-xs text-slate-300">{sub}</p>
    </button>
  );
}

function ModuleTile({
  icon,
  title,
  stat,
  desc,
  onClick,
}: {
  icon: string;
  title: string;
  stat: string;
  desc: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-xl border border-white/10 bg-slate-900/50 p-3.5 text-left transition hover:border-cyan-400/40 hover:bg-slate-900/80"
    >
      <div className="flex items-center justify-between">
        <span className="text-xl">{icon}</span>
        <span className="text-[11px] font-semibold text-cyan-300">{stat}</span>
      </div>
      <h4 className="mt-2 text-sm font-bold text-white">{title}</h4>
      <p className="mt-1 text-xs text-slate-400">{desc}</p>
    </button>
  );
}
