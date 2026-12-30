import { useState } from 'react';
import { formatIDR } from '../../lib/rbac';
import { exportRowsToCSV, type ERPOperation } from '../../lib/enterpriseStore';

interface Props {
  operations: ERPOperation[];
  onAdd: (op: Omit<ERPOperation, 'id' | 'created_at'>) => Promise<void>;
  onStatusChange: (id: string, status: ERPOperation['status']) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const STATUSES: ERPOperation['status'][] = ['Planned', 'In Progress', 'Completed', 'Escalated'];

export function AdminERP({ operations, onAdd, onStatusChange, onDelete }: Props) {
  const [showForm, setShowForm] = useState(false);
  const [code, setCode] = useState(`ERP-OPS-${Math.floor(10 + Math.random() * 89)}`);
  const [title, setTitle] = useState('');
  const [department, setDepartment] = useState<ERPOperation['department']>('Operasional');
  const [category, setCategory] = useState<ERPOperation['category']>('Project');
  const [ownerName, setOwnerName] = useState('');
  const [budgetIdr, setBudgetIdr] = useState(5000000);
  const [dueDate, setDueDate] = useState('2027-01-30');
  const [notes, setNotes] = useState('');

  const totalBudget = operations.reduce((s, o) => s + (o.budget_idr || 0), 0);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    await onAdd({
      code: code.trim() || 'ERP-NEW',
      title: title.trim(),
      department,
      category,
      status: 'Planned',
      owner_name: ownerName.trim() || 'Tim Operasional',
      budget_idr: Number(budgetIdr) || 0,
      due_date: dueDate,
      notes: notes.trim(),
    });
    setTitle('');
    setNotes('');
    setShowForm(false);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">ERP — Operasional, Aset & Pengadaan</h2>
          <p className="text-xs text-slate-400">
            Total anggaran aktif: <b className="text-cyan-300">{formatIDR(totalBudget)}</b> across{' '}
            {operations.length} inisiatif & tiket SLA.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() =>
              exportRowsToCSV(
                'jarimatika-erp.csv',
                operations.map((o) => ({ ...o })),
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
            + Tambah Item ERP
          </button>
        </div>
      </div>

      {showForm && (
        <form onSubmit={submit} className="glass grid gap-3 rounded-2xl p-4 sm:grid-cols-3">
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Kode (ERP-XXX)"
            className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
          />
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Judul proyek / aset / pengadaan / SLA"
            className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white sm:col-span-2"
          />
          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value as ERPOperation['department'])}
            className="rounded-lg border border-slate-600 bg-slate-900/80 px-3 py-2 text-xs text-white"
          >
            <option value="Operasional">Operasional</option>
            <option value="Infrastruktur AI">Infrastruktur AI</option>
            <option value="Logistik">Logistik</option>
            <option value="Konten">Konten & Kurikulum</option>
            <option value="Support">Support / SLA</option>
          </select>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as ERPOperation['category'])}
            className="rounded-lg border border-slate-600 bg-slate-900/80 px-3 py-2 text-xs text-white"
          >
            <option value="Project">Project</option>
            <option value="Asset">Asset</option>
            <option value="Procurement">Procurement</option>
            <option value="SLA_Ticket">SLA Ticket</option>
          </select>
          <input
            value={ownerName}
            onChange={(e) => setOwnerName(e.target.value)}
            placeholder="Penanggung jawab (PIC)"
            className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
          />
          <input
            type="number"
            min={0}
            value={budgetIdr}
            onChange={(e) => setBudgetIdr(Number(e.target.value))}
            placeholder="Anggaran (IDR)"
            className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
          />
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
          />
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Catatan eksekusi"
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
              Simpan Item ERP
            </button>
          </div>
        </form>
      )}

      <div className="glass overflow-x-auto rounded-2xl">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-white/10 text-slate-400">
            <tr>
              <th className="px-4 py-3">Kode</th>
              <th className="px-4 py-3">Tugas / Aset / SLA</th>
              <th className="px-4 py-3">Departemen</th>
              <th className="px-4 py-3">PIC & Target</th>
              <th className="px-4 py-3">Anggaran</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {operations.map((op) => (
              <tr key={op.id} className="hover:bg-white/5">
                <td className="px-4 py-3 font-mono text-cyan-300">{op.code}</td>
                <td className="px-4 py-3">
                  <div className="font-semibold text-white">{op.title}</div>
                  <div className="text-[11px] text-slate-400">{op.notes || op.category}</div>
                </td>
                <td className="px-4 py-3 text-slate-300">{op.department}</td>
                <td className="px-4 py-3">
                  <div className="text-slate-200">{op.owner_name}</div>
                  <div className="text-[11px] text-slate-400">{op.due_date || '-'}</div>
                </td>
                <td className="px-4 py-3 font-semibold text-amber-300">{formatIDR(op.budget_idr)}</td>
                <td className="px-4 py-3">
                  <select
                    value={op.status}
                    onChange={(e) => onStatusChange(op.id, e.target.value as ERPOperation['status'])}
                    className="rounded-lg border border-slate-600 bg-slate-900 px-2 py-1 text-[11px] text-white"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => onDelete(op.id)}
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
