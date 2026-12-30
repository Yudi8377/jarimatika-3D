import { useState } from 'react';
import { generateLicenseKey, type LicenseRecord } from '../../lib/enterpriseStore';

interface Props {
  licenses: LicenseRecord[];
  onAdd: (lic: Omit<LicenseRecord, 'id' | 'created_at'>) => Promise<void>;
  onStatusChange: (id: string, status: LicenseRecord['status']) => Promise<void>;
}

const ALL_LEVELS = ['paud', 'sd', 'smp', 'sma', 'umum'];
const ENTITLEMENTS = [
  '3d_hands',
  'ai_companion',
  'ai_cloud_tts',
  'curriculum_pro',
  'trigonometry_calc',
  'parent_report',
];

export function AdminLicenses({ licenses, onAdd, onStatusChange }: Props) {
  const [showForm, setShowForm] = useState(false);
  const [holderName, setHolderName] = useState('');
  const [holderEmail, setHolderEmail] = useState('');
  const [plan, setPlan] = useState<LicenseRecord['plan']>('Sekolah');
  const [maxSeats, setMaxSeats] = useState(100);
  const [expiresAt, setExpiresAt] = useState('2027-12-31');
  const [levels, setLevels] = useState<string[]>(['paud', 'sd', 'smp', 'sma']);
  const [entitlements, setEntitlements] = useState<string[]>([
    '3d_hands',
    'ai_companion',
    'curriculum_pro',
  ]);

  function toggleItem(list: string[], item: string, setter: (v: string[]) => void) {
    setter(list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!holderName.trim() || !holderEmail.trim()) return;
    await onAdd({
      license_key: generateLicenseKey(plan),
      holder_name: holderName.trim(),
      holder_email: holderEmail.trim(),
      plan,
      education_levels: levels.length ? levels : ['sd'],
      max_seats: Number(maxSeats) || 1,
      used_seats: 0,
      status: 'Active',
      expires_at: expiresAt,
      entitlements,
    });
    setHolderName('');
    setHolderEmail('');
    setShowForm(false);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">License Management & Entitlements</h2>
          <p className="text-xs text-slate-400">
            Terbitkan kunci lisensi sekolah/individu, kuota kursi, masa aktif, & hak fitur per jenjang.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
        >
          + Terbitkan Lisensi Baru
        </button>
      </div>

      {showForm && (
        <form onSubmit={submit} className="glass space-y-3 rounded-2xl p-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              required
              value={holderName}
              onChange={(e) => setHolderName(e.target.value)}
              placeholder="Nama sekolah / pemegang lisensi"
              className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
            />
            <input
              required
              type="email"
              value={holderEmail}
              onChange={(e) => setHolderEmail(e.target.value)}
              placeholder="Email penerima kunci"
              className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
            />
            <select
              value={plan}
              onChange={(e) => setPlan(e.target.value as LicenseRecord['plan'])}
              className="rounded-lg border border-slate-600 bg-slate-900/80 px-3 py-2 text-xs text-white"
            >
              <option value="Gratis">Gratis</option>
              <option value="Siswa Pro">Siswa Pro</option>
              <option value="Sekolah">Sekolah / Yayasan</option>
              <option value="Enterprise">Enterprise</option>
            </select>
            <input
              type="number"
              min={1}
              value={maxSeats}
              onChange={(e) => setMaxSeats(Number(e.target.value))}
              placeholder="Maks. kursi"
              className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
            />
            <input
              type="date"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-400">Jenjang diizinkan:</span>
            {ALL_LEVELS.map((lvl) => (
              <button
                type="button"
                key={lvl}
                onClick={() => toggleItem(levels, lvl, setLevels)}
                className={`rounded-md px-2 py-0.5 uppercase ${
                  levels.includes(lvl) ? 'bg-cyan-500 text-slate-950 font-semibold' : 'bg-white/5 text-slate-300'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-400">Entitlements:</span>
            {ENTITLEMENTS.map((ent) => (
              <button
                type="button"
                key={ent}
                onClick={() => toggleItem(entitlements, ent, setEntitlements)}
                className={`rounded-md px-2 py-0.5 font-mono text-[11px] ${
                  entitlements.includes(ent)
                    ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/40'
                    : 'bg-white/5 text-slate-400'
                }`}
              >
                {ent}
              </button>
            ))}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-slate-600 px-3 py-1.5 text-xs text-slate-300"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-lg bg-cyan-500 px-4 py-1.5 text-xs font-semibold text-slate-950"
            >
              Generate & Aktifkan Lisensi
            </button>
          </div>
        </form>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {licenses.map((lic) => {
          const pct = Math.min(100, Math.round((lic.used_seats / Math.max(1, lic.max_seats)) * 100));
          return (
            <div key={lic.id} className="glass rounded-2xl p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-sm font-bold text-cyan-300">{lic.license_key}</span>
                  <h4 className="mt-1 font-bold text-white">{lic.holder_name}</h4>
                  <p className="text-xs text-slate-400">{lic.holder_email}</p>
                </div>
                <select
                  value={lic.status}
                  onChange={(e) => onStatusChange(lic.id, e.target.value as LicenseRecord['status'])}
                  className={`rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                    lic.status === 'Active'
                      ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                      : 'border-rose-400/40 bg-rose-500/15 text-rose-200'
                  }`}
                >
                  <option value="Active">Active</option>
                  <option value="Suspended">Suspended</option>
                  <option value="Expired">Expired</option>
                </select>
              </div>

              <div className="mt-3">
                <div className="flex justify-between text-[11px] text-slate-300">
                  <span>Paket: <b>{lic.plan}</b> · Exp: {lic.expires_at || '-'}</span>
                  <span>Kursi: {lic.used_seats} / {lic.max_seats} ({pct}%)</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-800">
                  <div className="h-full bg-cyan-400" style={{ width: `${pct}%` }} />
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {lic.education_levels.map((l) => (
                  <span key={l} className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] uppercase text-slate-200">
                    {l}
                  </span>
                ))}
                {lic.entitlements.map((e) => (
                  <span key={e} className="rounded bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[10px] text-cyan-200">
                    {e}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
