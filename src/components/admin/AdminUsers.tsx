import { useMemo, useState } from 'react';
import { exportRowsToCSV, type AdminUserAccount, type AdminUserAnalytics } from '../../lib/enterpriseStore';

interface Props {
  users: AdminUserAccount[];
  analytics?: AdminUserAnalytics | null;
  onUpdateUser: (
    id: string,
    patch: Partial<
      Pick<
        AdminUserAccount,
        'account_type' | 'role' | 'education_level' | 'license_tier' | 'school_license_code'
      >
    >,
  ) => Promise<void>;
}

type ActivityBucket = 'active_7d' | 'warm_30d' | 'inactive';

function classifyActivity(lastActiveAt?: string | null): ActivityBucket {
  if (!lastActiveAt) return 'inactive';
  const diffDays = (Date.now() - new Date(lastActiveAt).getTime()) / 86_400_000;
  if (diffDays <= 7) return 'active_7d';
  if (diffDays <= 30) return 'warm_30d';
  return 'inactive';
}

function formatLastSeen(lastActiveAt?: string | null): string {
  if (!lastActiveAt) return 'Belum pernah aktif';
  const diffMs = Date.now() - new Date(lastActiveAt).getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 5) return 'Baru saja';
  if (mins < 60) return `${mins} mnt lalu`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days <= 30) return `${days} hari lalu`;
  return new Date(lastActiveAt).toLocaleDateString('id-ID');
}

export function AdminUsers({ users, analytics, onUpdateUser }: Props) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'school' | 'personal'>('all');
  const [levelFilter, setLevelFilter] = useState<string>('all');
  const [activityFilter, setActivityFilter] = useState<'all' | ActivityBucket>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (typeFilter !== 'all' && u.account_type !== typeFilter) return false;
      if (levelFilter !== 'all' && u.education_level !== levelFilter) return false;
      if (activityFilter !== 'all' && classifyActivity(u.last_active_at) !== activityFilter) {
        return false;
      }
      if (
        q &&
        !u.display_name.toLowerCase().includes(q) &&
        !u.organization.toLowerCase().includes(q) &&
        !u.school_license_code.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [users, search, typeFilter, levelFilter, activityFilter]);

  const schoolCount = users.filter((u) => u.account_type === 'school').length;
  const personalCount = users.filter((u) => u.account_type === 'personal').length;
  const active7dCount = users.filter((u) => classifyActivity(u.last_active_at) === 'active_7d').length;
  const inactiveCount = users.filter((u) => classifyActivity(u.last_active_at) === 'inactive').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">
            Manajemen Pengguna APK, Aktivitas &amp; Hak Akses
          </h2>
          <p className="text-xs text-slate-400">
            Pantau pengguna aktif &amp; tidak aktif secara langsung, kelola akun 🏫 Sekolah &amp; 👤 User Personal, peran, jenjang, dan paket lisensi.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            exportRowsToCSV(
              'jarimatika-users-activity.csv',
              filtered as unknown as Array<Record<string, unknown>>,
            )
          }
          className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10"
        >
          📥 Ekspor CSV Pengguna
        </button>
      </div>

      {/* Summary Chips */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="glass rounded-xl p-3.5 text-xs">
          <div className="text-slate-400">Total Akun Terdaftar</div>
          <div className="mt-1 text-2xl font-extrabold text-white">{users.length}</div>
        </div>
        <div className="glass rounded-xl p-3.5 text-xs">
          <div className="text-slate-400">🟢 Aktif (≤7 Hari)</div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-300">
            {analytics?.active_7d ?? active7dCount}
          </div>
          <div className="text-[10px] text-slate-400">
            Hari ini: {analytics?.active_today ?? 0} akun
          </div>
        </div>
        <div className="glass rounded-xl p-3.5 text-xs">
          <div className="text-slate-400">⚫ Tidak Aktif (&gt;30 Hari)</div>
          <div className="mt-1 text-2xl font-extrabold text-rose-300">
            {analytics?.inactive_users ?? inactiveCount}
          </div>
          <div className="text-[10px] text-slate-400">Perlu pengingat / re-aktivasi</div>
        </div>
        <div className="glass rounded-xl p-3.5 text-xs">
          <div className="text-slate-400">🏫 Sekolah / 👤 Personal</div>
          <div className="mt-1 text-2xl font-extrabold text-cyan-300">
            {schoolCount} <span className="text-sm text-slate-400">/ {personalCount}</span>
          </div>
        </div>
        <div className="glass rounded-xl p-3.5 text-xs">
          <div className="text-slate-400">🎯 Akurasi Latihan Global</div>
          <div className="mt-1 text-2xl font-extrabold text-amber-300">
            {analytics?.accuracy_pct ?? 0}%
          </div>
          <div className="text-[10px] text-slate-400">
            {analytics?.total_practice_attempts ?? 0} soal dikerjakan
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="glass flex flex-wrap items-center gap-3 rounded-2xl p-4 text-xs">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama, sekolah, atau kode lisensi…"
          className="min-w-[210px] flex-1 rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-white"
        />
        <select
          value={activityFilter}
          onChange={(e) => setActivityFilter(e.target.value as 'all' | ActivityBucket)}
          className="rounded-lg border border-slate-600 bg-slate-900/80 px-3 py-2 text-white"
        >
          <option value="all">Semua Status Aktivitas</option>
          <option value="active_7d">🟢 Aktif (≤7 hari)</option>
          <option value="warm_30d">🟡 Hangat (8–30 hari)</option>
          <option value="inactive">⚫ Tidak Aktif (&gt;30 hari / belum aktif)</option>
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'all' | 'school' | 'personal')}
          className="rounded-lg border border-slate-600 bg-slate-900/80 px-3 py-2 text-white"
        >
          <option value="all">Semua Tipe Akun</option>
          <option value="school">🏫 Sekolah</option>
          <option value="personal">👤 User Personal</option>
        </select>
        <select
          value={levelFilter}
          onChange={(e) => setLevelFilter(e.target.value)}
          className="rounded-lg border border-slate-600 bg-slate-900/80 px-3 py-2 text-white"
        >
          <option value="all">Semua Jenjang</option>
          <option value="paud">🧸 PAUD / TK</option>
          <option value="sd">🎒 SD</option>
          <option value="smp">📘 SMP</option>
          <option value="sma">🎓 SMA</option>
          <option value="umum">🌟 Umum</option>
        </select>
      </div>

      {/* User Table */}
      <div className="glass overflow-x-auto rounded-2xl">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-white/10 text-slate-400">
            <tr>
              <th className="px-4 py-3">Pengguna &amp; Instansi</th>
              <th className="px-4 py-3">Status &amp; Aktivitas</th>
              <th className="px-4 py-3">Tipe</th>
              <th className="px-4 py-3">Peran</th>
              <th className="px-4 py-3">Jenjang</th>
              <th className="px-4 py-3">Tier Lisensi</th>
              <th className="px-4 py-3">Kode Lisensi Sekolah</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                  Belum ada akun sesuai filter pencarian.
                </td>
              </tr>
            ) : (
              filtered.map((u) => {
                const bucket = classifyActivity(u.last_active_at);
                const badgeStyle =
                  bucket === 'active_7d'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : bucket === 'warm_30d'
                      ? 'bg-amber-500/20 text-amber-200'
                      : 'bg-rose-500/20 text-rose-300';
                const badgeLabel =
                  bucket === 'active_7d'
                    ? '🟢 Aktif'
                    : bucket === 'warm_30d'
                      ? '🟡 Hangat'
                      : '⚫ Tidak Aktif';
                return (
                  <tr key={u.id} className="hover:bg-white/5">
                    <td className="px-4 py-3">
                      <div className="font-bold text-white">{u.display_name}</div>
                      <div className="text-[11px] text-slate-400">
                        {u.organization} · via {u.auth_provider_hint}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${badgeStyle}`}>
                          {badgeLabel}
                        </span>
                        <span className="text-[11px] text-slate-200">
                          {formatLastSeen(u.last_active_at)}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[10px] text-slate-400">
                        {u.activity_count ?? 0} aksi{u.last_seen_path ? ` · ${u.last_seen_path}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={u.account_type}
                        onChange={(e) =>
                          onUpdateUser(u.id, {
                            account_type: e.target.value as AdminUserAccount['account_type'],
                          })
                        }
                        className="rounded border border-slate-600 bg-slate-900 px-2 py-1 text-[11px] text-white"
                      >
                        <option value="school">🏫 Sekolah</option>
                        <option value="personal">👤 Personal</option>
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={u.role}
                        onChange={(e) =>
                          onUpdateUser(u.id, {
                            role: e.target.value as AdminUserAccount['role'],
                          })
                        }
                        className="rounded border border-slate-600 bg-slate-900 px-2 py-1 text-[11px] text-cyan-200"
                      >
                        <option value="student">Siswa / Pelajar</option>
                        <option value="parent">Orang Tua</option>
                        <option value="general">Umum / Dewasa</option>
                        <option value="teacher">Guru / Tutor</option>
                        <option value="school_admin">Admin Sekolah</option>
                        <option value="enterprise_admin">Enterprise Admin</option>
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={u.education_level}
                        onChange={(e) =>
                          onUpdateUser(u.id, {
                            education_level: e.target.value as AdminUserAccount['education_level'],
                          })
                        }
                        className="rounded border border-slate-600 bg-slate-900 px-2 py-1 text-[11px] uppercase text-white"
                      >
                        <option value="paud">PAUD</option>
                        <option value="sd">SD</option>
                        <option value="smp">SMP</option>
                        <option value="sma">SMA</option>
                        <option value="umum">Umum</option>
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={u.license_tier}
                        onChange={(e) =>
                          onUpdateUser(u.id, {
                            license_tier: e.target.value as AdminUserAccount['license_tier'],
                          })
                        }
                        className="rounded border border-slate-600 bg-slate-900 px-2 py-1 text-[11px] uppercase text-emerald-300"
                      >
                        <option value="free">Free</option>
                        <option value="pro">Pro</option>
                        <option value="school">School</option>
                        <option value="enterprise">Enterprise</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-300">
                      {u.school_license_code || '—'}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
