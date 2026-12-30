import { useState } from 'react';
import { formatIDR } from '../../lib/rbac';
import { exportRowsToCSV, type CRMAccount } from '../../lib/enterpriseStore';

interface Props {
  accounts: CRMAccount[];
  onAdd: (acc: Omit<CRMAccount, 'id' | 'created_at'>) => Promise<void>;
  onStageChange: (id: string, stage: CRMAccount['stage']) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const STAGES: CRMAccount['stage'][] = ['Prospek', 'Demo', 'Negosiasi', 'Aktif', 'Perpanjangan'];

export function AdminCRM({ accounts, onAdd, onStageChange, onDelete }: Props) {
  const [query, setQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<string>('ALL');
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState('');
  const [accountType, setAccountType] = useState<CRMAccount['account_type']>('B2B_School');
  const [eduLevel, setEduLevel] = useState<CRMAccount['education_level']>('sd');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [seats, setSeats] = useState(100);
  const [arrIdr, setArrIdr] = useState(18000000);
  const [notes, setNotes] = useState('');

  const filtered = accounts.filter((a) => {
    const matchesStage = stageFilter === 'ALL' || a.stage === stageFilter;
    const q = query.trim().toLowerCase();
    const matchesQ =
      !q ||
      a.name.toLowerCase().includes(q) ||
      a.contact_name.toLowerCase().includes(q) ||
      a.contact_email.toLowerCase().includes(q);
    return matchesStage && matchesQ;
  });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !contactName.trim() || !contactEmail.trim()) return;
    await onAdd({
      name: name.trim(),
      account_type: accountType,
      education_level: eduLevel,
      contact_name: contactName.trim(),
      contact_email: contactEmail.trim(),
      phone: phone.trim(),
      stage: 'Prospek',
      seats: Number(seats) || 1,
      arr_idr: Number(arrIdr) || 0,
      notes: notes.trim(),
    });
    setName('');
    setContactName('');
    setContactEmail('');
    setPhone('');
    setNotes('');
    setShowForm(false);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">CRM — Manajemen Sekolah & Pelanggan</h2>
          <p className="text-xs text-slate-400">
            Pipeline akuisisi sekolah B2B, yayasan pendidikan, & pelanggan keluarga Pro.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              exportRowsToCSV(
                'jarimatika-crm.csv',
                filtered.map((r) => ({ ...r })),
              )
            }
            className="rounded-lg border border-slate-600 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/5"
          >
            ⬇ Export CSV
          </button>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
          >
            + Tambah Akun CRM
          </button>
        </div>
      </div>

      {/* Stage summary pills */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setStageFilter('ALL')}
          className={`rounded-lg px-3 py-1 text-xs font-semibold ${
            stageFilter === 'ALL' ? 'bg-cyan-500 text-slate-950' : 'bg-white/5 text-slate-300'
          }`}
        >
          Semua ({accounts.length})
        </button>
        {STAGES.map((st) => (
          <button
            key={st}
            onClick={() => setStageFilter(st)}
            className={`rounded-lg px-3 py-1 text-xs font-semibold ${
              stageFilter === st ? 'bg-cyan-500 text-slate-950' : 'bg-white/5 text-slate-300'
            }`}
          >
            {st} ({accounts.filter((a) => a.stage === st).length})
          </button>
        ))}
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari sekolah / kontak / email…"
          className="ml-auto rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-1 text-xs text-white outline-none focus:border-cyan-400"
        />
      </div>

      {showForm && (
        <form onSubmit={submit} className="glass grid gap-3 rounded-2xl p-4 sm:grid-cols-3">
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nama sekolah / pelanggan"
            className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
          />
          <select
            value={accountType}
            onChange={(e) => setAccountType(e.target.value as CRMAccount['account_type'])}
            className="rounded-lg border border-slate-600 bg-slate-900/80 px-3 py-2 text-xs text-white"
          >
            <option value="B2B_School">Sekolah B2B</option>
            <option value="Yayasan">Yayasan Pendidikan</option>
            <option value="B2C">Pelanggan Keluarga (B2C)</option>
            <option value="Partner">Mitra Bimbel</option>
          </select>
          <select
            value={eduLevel}
            onChange={(e) => setEduLevel(e.target.value as CRMAccount['education_level'])}
            className="rounded-lg border border-slate-600 bg-slate-900/80 px-3 py-2 text-xs text-white"
          >
            <option value="paud">PAUD / TK</option>
            <option value="sd">SD</option>
            <option value="smp">SMP</option>
            <option value="sma">SMA</option>
            <option value="umum">Umum</option>
          </select>
          <input
            required
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            placeholder="Nama PIC / Kepala Sekolah"
            className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
          />
          <input
            required
            type="email"
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
            placeholder="Email kontak"
            className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
          />
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="No. WhatsApp / Telepon"
            className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
          />
          <input
            type="number"
            min={1}
            value={seats}
            onChange={(e) => setSeats(Number(e.target.value))}
            placeholder="Jumlah kursi"
            className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
          />
          <input
            type="number"
            min={0}
            value={arrIdr}
            onChange={(e) => setArrIdr(Number(e.target.value))}
            placeholder="Estimasi Nilai Kontrak/Tahun (IDR)"
            className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
          />
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Catatan tindak lanjut"
            className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
          />
          <div className="flex justify-end gap-2 sm:col-span-3">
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
              Simpan Akun CRM
            </button>
          </div>
        </form>
      )}

      {/* Table */}
      <div className="glass overflow-x-auto rounded-2xl">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-white/10 text-slate-400">
            <tr>
              <th className="px-4 py-3">Institusi / Akun</th>
              <th className="px-4 py-3">Jenjang</th>
              <th className="px-4 py-3">Kontak PIC</th>
              <th className="px-4 py-3">Kursi</th>
              <th className="px-4 py-3">Nilai Kontrak (ARR)</th>
              <th className="px-4 py-3">Tahap</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {filtered.map((acc) => (
              <tr key={acc.id} className="hover:bg-white/5">
                <td className="px-4 py-3">
                  <div className="font-semibold text-white">{acc.name}</div>
                  <div className="text-[11px] text-slate-400">{acc.notes || acc.account_type}</div>
                </td>
                <td className="px-4 py-3 uppercase text-slate-300">{acc.education_level}</td>
                <td className="px-4 py-3">
                  <div className="text-slate-200">{acc.contact_name}</div>
                  <div className="text-[11px] text-slate-400">{acc.contact_email}</div>
                </td>
                <td className="px-4 py-3 text-slate-200">{acc.seats}</td>
                <td className="px-4 py-3 font-semibold text-emerald-300">{formatIDR(acc.arr_idr)}</td>
                <td className="px-4 py-3">
                  <select
                    value={acc.stage}
                    onChange={(e) => onStageChange(acc.id, e.target.value as CRMAccount['stage'])}
                    className="rounded-lg border border-slate-600 bg-slate-900 px-2 py-1 text-[11px] text-white"
                  >
                    {STAGES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => onDelete(acc.id)}
                    className="text-rose-400 hover:text-rose-300"
                  >
                    Hapus
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
