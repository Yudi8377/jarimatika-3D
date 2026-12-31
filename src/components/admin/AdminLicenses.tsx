import { useMemo, useState } from 'react';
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

function addDaysISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function daysRemaining(dateStr: string): number | null {
  if (!dateStr) return null;
  const diff = Math.ceil((new Date(dateStr).getTime() - Date.now()) / 86400000);
  return diff;
}

export function AdminLicenses({ licenses, onAdd, onStatusChange }: Props) {
  const [showForm, setShowForm] = useState(false);
  const [isTrialPreset, setIsTrialPreset] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'Active' | 'Trial' | 'Inactive'>('all');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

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

  const filtered = useMemo(() => {
    if (statusFilter === 'all') return licenses;
    if (statusFilter === 'Inactive') {
      return licenses.filter((l) => l.status === 'Suspended' || l.status === 'Expired');
    }
    return licenses.filter((l) => l.status === statusFilter);
  }, [licenses, statusFilter]);

  function openPaidForm() {
    setIsTrialPreset(false);
    setPlan('Sekolah');
    setMaxSeats(100);
    setExpiresAt(addDaysISO(365));
    setShowForm(true);
  }

  function openTrialForm(days = 14) {
    setIsTrialPreset(true);
    setPlan('Trial');
    setMaxSeats(30);
    setExpiresAt(addDaysISO(days));
    setLevels(['paud', 'sd', 'smp', 'sma', 'umum']);
    setEntitlements(['3d_hands', 'ai_companion', 'ai_cloud_tts', 'curriculum_pro', 'parent_report']);
    setShowForm(true);
  }

  function toggleItem(list: string[], item: string, setter: (v: string[]) => void) {
    setter(list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!holderName.trim() || !holderEmail.trim()) return;
    const isTrial = plan === 'Trial' || isTrialPreset;
    await onAdd({
      license_key: generateLicenseKey(isTrial ? 'Trial' : plan),
      holder_name: holderName.trim(),
      holder_email: holderEmail.trim(),
      plan: isTrial ? 'Trial' : plan,
      education_levels: levels.length ? levels : ['sd'],
      max_seats: Number(maxSeats) || 1,
      used_seats: 0,
      status: isTrial ? 'Trial' : 'Active',
      expires_at: expiresAt,
      entitlements,
    });
    setHolderName('');
    setHolderEmail('');
    setShowForm(false);
    setIsTrialPreset(false);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">License Management &amp; Penerbitan Trial</h2>
          <p className="text-xs text-slate-400">
            Terbitkan kunci lisensi berbayar maupun kunci <b>Trial Sekolah/Personal (7–30 hari)</b> untuk prospek uji coba tanpa perlu akun dummy.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => openTrialForm(14)}
            className="rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
          >
            🎁 Terbitkan Lisensi Trial
          </button>
          <button
            type="button"
            onClick={openPaidForm}
            className="rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
          >
            + Terbitkan Lisensi Aktif
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2 text-xs">
        {(['all', 'Active', 'Trial', 'Inactive'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setStatusFilter(tab)}
            className={`rounded-xl px-3.5 py-1.5 font-semibold transition ${
              statusFilter === tab
                ? 'bg-cyan-500 text-slate-950'
                : 'bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            {tab === 'all'
              ? `Semua (${licenses.length})`
              : tab === 'Trial'
                ? `Trial (${licenses.filter((l) => l.status === 'Trial').length})`
                : tab === 'Active'
                  ? `Active (${licenses.filter((l) => l.status === 'Active').length})`
                  : 'Suspended / Expired'}
          </button>
        ))}
      </div>

      {showForm && (
        <form
          onSubmit={submit}
          className={`glass space-y-3 rounded-2xl p-4 ${
            isTrialPreset ? 'border-amber-400/40 bg-amber-500/5' : ''
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white">
              {isTrialPreset
                ? '🎁 Formulir Penerbitan Lisensi Trial (Uji Coba Prospek / Sekolah)'
                : '🔑 Formulir Penerbitan Lisensi Berbayar'}
            </h3>
            {isTrialPreset && (
              <div className="flex gap-1.5 text-[11px]">
                {[7, 14, 30].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setExpiresAt(addDaysISO(d))}
                    className="rounded-md border border-amber-400/40 bg-amber-500/20 px-2.5 py-1 font-bold text-amber-200 hover:bg-amber-500/30"
                  >
                    Durasi {d} Hari
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <input
              required
              value={holderName}
              onChange={(e) => setHolderName(e.target.value)}
              placeholder={isTrialPreset ? 'Nama sekolah / peserta trial' : 'Nama sekolah / pemegang lisensi'}
              className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
            />
            <input
              required
              type="email"
              value={holderEmail}
              onChange={(e) => setHolderEmail(e.target.value)}
              placeholder="Email PIC / penerima kunci"
              className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
            />
            <select
              value={plan}
              onChange={(e) => {
                const next = e.target.value as LicenseRecord['plan'];
                setPlan(next);
                setIsTrialPreset(next === 'Trial');
              }}
              className="rounded-lg border border-slate-600 bg-slate-900/80 px-3 py-2 text-xs text-white"
            >
              <option value="Trial">🎁 Trial (Uji Coba Terbatas)</option>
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
                  levels.includes(lvl)
                    ? 'bg-cyan-500 font-semibold text-slate-950'
                    : 'bg-white/5 text-slate-300'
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
              className={`rounded-lg px-4 py-1.5 text-xs font-semibold text-slate-950 ${
                isTrialPreset ? 'bg-amber-500 hover:bg-amber-400' : 'bg-cyan-500 hover:bg-cyan-400'
              }`}
            >
              {isTrialPreset ? '🎁 Terbitkan Kunci Trial' : 'Generate & Aktifkan Lisensi'}
            </button>
          </div>
        </form>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {filtered.map((lic) => {
          const pct = Math.min(100, Math.round((lic.used_seats / Math.max(1, lic.max_seats)) * 100));
          const remDays = daysRemaining(lic.expires_at);
          return (
            <div
              key={lic.id}
              className={`glass rounded-2xl p-4 ${
                lic.status === 'Trial' ? 'border-amber-400/35 bg-amber-500/5' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-cyan-300">
                      {lic.license_key}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(lic.license_key);
                        setCopiedKey(lic.license_key);
                        setTimeout(() => setCopiedKey(null), 1500);
                      }}
                      className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-bold text-slate-200 hover:bg-white/20"
                    >
                      {copiedKey === lic.license_key ? '✓ Disalin' : '📋 Salin'}
                    </button>
                  </div>
                  <h4 className="mt-1 font-bold text-white">{lic.holder_name}</h4>
                  <p className="text-xs text-slate-400">{lic.holder_email}</p>
                </div>
                <select
                  value={lic.status}
                  onChange={(e) => onStatusChange(lic.id, e.target.value as LicenseRecord['status'])}
                  className={`rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                    lic.status === 'Active'
                      ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                      : lic.status === 'Trial'
                        ? 'border-amber-400/40 bg-amber-500/15 text-amber-200'
                        : 'border-rose-400/40 bg-rose-500/15 text-rose-200'
                  }`}
                >
                  <option value="Active">Active</option>
                  <option value="Trial">Trial</option>
                  <option value="Suspended">Suspended</option>
                  <option value="Expired">Expired</option>
                </select>
              </div>

              <div className="mt-3">
                <div className="flex justify-between text-[11px] text-slate-300">
                  <span>
                    Paket: <b>{lic.plan}</b> · Exp: {lic.expires_at || '-'}
                    {lic.status === 'Trial' && remDays !== null && (
                      <span className="ml-1.5 text-amber-300">
                        ({remDays > 0 ? `Sisa ${remDays} hari` : 'Habis'})
                      </span>
                    )}
                  </span>
                  <span>
                    Kursi: {lic.used_seats} / {lic.max_seats} ({pct}%)
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full ${lic.status === 'Trial' ? 'bg-amber-400' : 'bg-cyan-400'}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {lic.education_levels.map((l) => (
                  <span
                    key={l}
                    className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] uppercase text-slate-200"
                  >
                    {l}
                  </span>
                ))}
                {lic.entitlements.map((e) => (
                  <span
                    key={e}
                    className="rounded bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[10px] text-cyan-200"
                  >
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
