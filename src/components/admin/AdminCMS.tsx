import { useState } from 'react';
import type { CMSFeatureFlag, CMSMenu, SoftwareRelease } from '../../lib/enterpriseStore';

interface Props {
  menus: CMSMenu[];
  features: CMSFeatureFlag[];
  releases: SoftwareRelease[];
  onAddMenu: (menu: Omit<CMSMenu, 'id'>) => Promise<void>;
  onToggleMenu: (id: string, isActive: boolean) => Promise<void>;
  onToggleFeature: (id: string, enabled: boolean) => Promise<void>;
  onPublishRelease: (rel: Omit<SoftwareRelease, 'id' | 'released_at'>) => Promise<void>;
  onPreviewMenu?: (path: string) => void;
}

const ALL_ROLES = ['guest', 'student', 'parent', 'general', 'teacher', 'school_admin', 'enterprise_admin'];
const ALL_LEVELS = ['paud', 'sd', 'smp', 'sma', 'umum'];

export function AdminCMS({
  menus,
  features,
  releases,
  onAddMenu,
  onToggleMenu,
  onToggleFeature,
  onPublishRelease,
  onPreviewMenu,
}: Props) {
  const [subTab, setSubTab] = useState<'menus' | 'features' | 'releases'>('menus');

  // Menu form
  const [label, setLabel] = useState('');
  const [path, setPath] = useState('/learn');
  const [icon, setIcon] = useState('📘');
  const [menuRoles, setMenuRoles] = useState<string[]>([...ALL_ROLES]);
  const [menuLevels, setMenuLevels] = useState<string[]>([...ALL_LEVELS]);

  // Release form
  const [version, setVersion] = useState('v2.5.0');
  const [channel, setChannel] = useState<SoftwareRelease['channel']>('stable');
  const [relTitle, setRelTitle] = useState('');
  const [relNotes, setRelNotes] = useState('');
  const [rollout, setRollout] = useState(100);
  const [mandatory, setMandatory] = useState(false);

  function toggleArr(arr: string[], val: string, set: (v: string[]) => void) {
    set(arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val]);
  }

  async function submitMenu(e: React.FormEvent) {
    e.preventDefault();
    if (!label.trim() || !path.trim()) return;
    await onAddMenu({
      slug: label.toLowerCase().replace(/[^a-z0-9]+/g, '_') + '_' + Date.now().toString().slice(-3),
      label: label.trim(),
      path: path.startsWith('/') ? path.trim() : `/${path.trim()}`,
      icon: icon.trim() || '📌',
      allowed_roles: menuRoles.length ? menuRoles : ALL_ROLES,
      allowed_levels: menuLevels.length ? menuLevels : ALL_LEVELS,
      sort_order: menus.length + 1,
      is_active: true,
    });
    setLabel('');
  }

  async function submitRelease(e: React.FormEvent) {
    e.preventDefault();
    if (!version.trim() || !relTitle.trim()) return;
    const changelog = relNotes
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    await onPublishRelease({
      version: version.trim(),
      channel,
      title: relTitle.trim(),
      changelog: changelog.length ? changelog : ['Pembaruan stabilitas & peningkatan fitur'],
      rollout_percent: Number(rollout) || 100,
      is_mandatory: mandatory,
      status: 'Published',
    });
    setRelTitle('');
    setRelNotes('');
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">
            CMS — Menu Dinamis, Feature Flags & Update Software
          </h2>
          <p className="text-xs text-slate-400">
            Perubahan menu langsung sinkron ke NavBar aplikasi & kontrol rilis versi secara terpusat.
          </p>
        </div>

        <div className="flex gap-1.5 rounded-xl bg-slate-900/70 p-1">
          <button
            type="button"
            onClick={() => setSubTab('menus')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              subTab === 'menus' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300'
            }`}
          >
            🧭 Menu Navigasi
          </button>
          <button
            type="button"
            onClick={() => setSubTab('features')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              subTab === 'features' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300'
            }`}
          >
            🎛️ Feature Flags
          </button>
          <button
            type="button"
            onClick={() => setSubTab('releases')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              subTab === 'releases' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300'
            }`}
          >
            🚀 Update Software OTA
          </button>
        </div>
      </div>

      {subTab === 'menus' && (
        <div className="space-y-4">
          <form onSubmit={submitMenu} className="glass space-y-3 rounded-2xl p-4">
            <h3 className="text-sm font-bold text-white">+ Tambah Menu Aplikasi Baru</h3>
            <div className="grid gap-3 sm:grid-cols-4">
              <input
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Label Menu (mis. Ujian UTBK)"
                className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
              />
              <input
                required
                value={path}
                onChange={(e) => setPath(e.target.value)}
                placeholder="Path Rute (/learn, /practice)"
                className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
              />
              <input
                value={icon}
                onChange={(e) => setIcon(e.target.value)}
                placeholder="Ikon Emoji"
                className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
              />
              <button
                type="submit"
                className="rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400"
              >
                + Tambah ke NavBar
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-slate-400">Peran diizinkan:</span>
              {ALL_ROLES.map((r) => (
                <button
                  type="button"
                  key={r}
                  onClick={() => toggleArr(menuRoles, r, setMenuRoles)}
                  className={`rounded px-2 py-0.5 ${
                    menuRoles.includes(r) ? 'bg-cyan-500/25 text-cyan-200' : 'bg-white/5 text-slate-400'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-slate-400">Jenjang diizinkan:</span>
              {ALL_LEVELS.map((l) => (
                <button
                  type="button"
                  key={l}
                  onClick={() => toggleArr(menuLevels, l, setMenuLevels)}
                  className={`rounded px-2 py-0.5 uppercase ${
                    menuLevels.includes(l) ? 'bg-emerald-500/25 text-emerald-200' : 'bg-white/5 text-slate-400'
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>
          </form>

          <div className="glass divide-y divide-white/5 rounded-2xl">
            {menus.map((m) => (
              <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
                <div>
                  <span className="mr-2 text-base">{m.icon}</span>
                  <span className="font-bold text-white">{m.label}</span>
                  <span className="ml-2 font-mono text-slate-400">{m.path}</span>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {m.allowed_roles.map((r) => (
                      <span key={r} className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-slate-300">
                        {r}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {onPreviewMenu && (
                    <button
                      type="button"
                      onClick={() => onPreviewMenu(m.path)}
                      className="rounded-lg border border-cyan-400/35 bg-cyan-500/15 px-3 py-1 font-semibold text-cyan-200 hover:bg-cyan-500/25"
                    >
                      👁️ Lihat Tampilan
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onToggleMenu(m.id, !m.is_active)}
                    className={`rounded-lg px-3 py-1 font-semibold ${
                      m.is_active
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-slate-700 text-slate-300'
                    }`}
                  >
                    {m.is_active ? 'Aktif di NavBar' : 'Nonaktif'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'features' && (
        <div className="grid gap-3 md:grid-cols-2">
          {features.map((f) => (
            <div key={f.id} className="glass flex flex-col justify-between rounded-2xl p-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-[10px] text-cyan-300">
                    {f.feature_key}
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggleFeature(f.id, !f.enabled)}
                    className={`rounded-full px-3 py-0.5 text-[11px] font-bold ${
                      f.enabled
                        ? 'bg-emerald-500/25 text-emerald-200'
                        : 'bg-rose-500/20 text-rose-200'
                    }`}
                  >
                    {f.enabled ? 'ON' : 'OFF'}
                  </button>
                </div>
                <h4 className="mt-2 font-bold text-white">{f.name}</h4>
                <p className="mt-1 text-xs text-slate-400">{f.description}</p>
              </div>
              <div className="mt-3 flex flex-wrap gap-1">
                {f.allowed_roles.map((r) => (
                  <span key={r} className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-slate-300">
                    {r}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {subTab === 'releases' && (
        <div className="space-y-4">
          <form onSubmit={submitRelease} className="glass space-y-3 rounded-2xl p-4">
            <h3 className="text-sm font-bold text-white">🚀 Terbitkan Rilis & Update Software Baru</h3>
            <div className="grid gap-3 sm:grid-cols-4">
              <input
                required
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                placeholder="Versi (v2.5.0)"
                className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
              />
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value as SoftwareRelease['channel'])}
                className="rounded-lg border border-slate-600 bg-slate-900/80 px-3 py-2 text-xs text-white"
              >
                <option value="stable">Stable</option>
                <option value="enterprise">Enterprise</option>
                <option value="beta">Beta</option>
              </select>
              <input
                required
                value={relTitle}
                onChange={(e) => setRelTitle(e.target.value)}
                placeholder="Judul Rilis"
                className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white sm:col-span-2"
              />
            </div>
            <textarea
              rows={3}
              value={relNotes}
              onChange={(e) => setRelNotes(e.target.value)}
              placeholder="Catatan rilis / changelog (satu poin per baris)"
              className="w-full rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-4 text-xs text-slate-300">
                <label className="flex items-center gap-2">
                  Rollout:
                  <input
                    type="number"
                    min={5}
                    max={100}
                    value={rollout}
                    onChange={(e) => setRollout(Number(e.target.value))}
                    className="w-16 rounded border border-slate-600 bg-slate-900 px-2 py-1 text-white"
                  />
                  %
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={mandatory}
                    onChange={(e) => setMandatory(e.target.checked)}
                  />
                  Update Wajib (Mandatory)
                </label>
              </div>
              <button
                type="submit"
                className="rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400"
              >
                Publikasikan Rilis
              </button>
            </div>
          </form>

          <div className="space-y-3">
            {releases.map((r) => (
              <div key={r.id} className="glass rounded-2xl p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-cyan-500/20 px-2.5 py-0.5 font-mono text-xs font-bold text-cyan-200">
                      {r.version}
                    </span>
                    <span className="text-sm font-bold text-white">{r.title}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px]">
                    <span className="rounded bg-white/10 px-2 py-0.5 uppercase text-slate-300">
                      {r.channel}
                    </span>
                    <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-emerald-200">
                      {r.status} · {r.rollout_percent}%
                    </span>
                  </div>
                </div>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-300">
                  {r.changelog.map((c, idx) => (
                    <li key={idx}>{c}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
