import { useMemo, useState } from 'react';
import { exportRowsToCSV, type AdminUserAccount } from '../../lib/enterpriseStore';

interface Props {
  users: AdminUserAccount[];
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

export function AdminUsers({ users, onUpdateUser }: Props) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'school' | 'personal'>('all');
  const [levelFilter, setLevelFilter] = useState<string>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (typeFilter !== 'all' && u.account_type !== typeFilter) return false;
      if (levelFilter !== 'all' && u.education_level !== levelFilter) return false;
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
  }, [users, search, typeFilter, levelFilter]);

  const schoolCount = users.filter((u) => u.account_type === 'school').length;
  const personalCount = users.filter((u) => u.account_type === 'personal').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">
            Manajemen Pengguna APK &amp; Hak Akses
          </h2>
          <p className="text-xs text-slate-400">
            Kelola akun 🏫 Sekolah &amp; 👤 User Personal yang mendaftar melalui aplikasi belajar, atur peran, jenjang, dan paket lisensi.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            exportRowsToCSV(
              'jarimatika-users-rbac.csv',
              filtered as unknown as Array<Record<string, unknown>>,
            )
          }
          className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10"
        >
          📥 Ekspor CSV Pengguna
        </button>
      </div>

      {/* Summary Chips */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="glass rounded-xl p-3.5 text-xs">
          <div className="text-slate-400">Total Akun Terdaftar</div>
          <div className="mt-1 text-2xl font-extrabold text-white">{users.length}</div>
        </div>
        <div className="glass rounded-xl p-3.5 text-xs">
          <div className="text-slate-400">🏫 Akun Sekolah</div>
          <div className="mt-1 text-2xl font-extrabold text-cyan-300">{schoolCount}</div>
        </div>
        <div className="glass rounded-xl p-3.5 text-xs">
          <div className="text-slate-400">👤 User Personal</div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-300">{personalCount}</div>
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
                <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                  Belum ada akun sesuai filter pencarian.
                </td>
              </tr>
            ) : (
              filtered.map((u) => (
                <tr key={u.id} className="hover:bg-white/5">
                  <td className="px-4 py-3">
                    <div className="font-bold text-white">{u.display_name}</div>
                    <div className="text-[11px] text-slate-400">
                      {u.organization} · via {u.auth_provider_hint}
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
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
