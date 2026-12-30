import { useState } from 'react';
import { formatIDR } from '../../lib/rbac';
import { exportRowsToCSV, type HREmployee, type HRPayrollRun } from '../../lib/enterpriseStore';

interface Props {
  employees: HREmployee[];
  payrollRuns: HRPayrollRun[];
  onAddEmployee: (emp: Omit<HREmployee, 'id'>) => Promise<void>;
  onRunPayroll: (periodLabel: string) => Promise<void>;
}

export function AdminHRD({ employees, payrollRuns, onAddEmployee, onRunPayroll }: Props) {
  const [showForm, setShowForm] = useState(false);
  const [empCode, setEmpCode] = useState(`EMP-00${employees.length + 1}`);
  const [fullName, setFullName] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [department, setDepartment] = useState('Kurikulum & Pedagogi');
  const [empType, setEmpType] = useState<HREmployee['employment_type']>('Full-Time');
  const [baseSalary, setBaseSalary] = useState(8000000);
  const [allowance, setAllowance] = useState(1000000);
  const [deduction, setDeduction] = useState(450000);
  const [periodLabel, setPeriodLabel] = useState('Januari 2027');
  const [payrollDoneMsg, setPayrollDoneMsg] = useState<string | null>(null);

  const activeEmps = employees.filter((e) => e.status === 'Active');
  const monthlyGross = activeEmps.reduce((s, e) => s + e.base_salary_idr + e.allowance_idr, 0);
  const monthlyDed = activeEmps.reduce((s, e) => s + e.bpjs_pph_idr, 0);
  const monthlyNet = monthlyGross - monthlyDed;

  async function submitEmployee(e: React.FormEvent) {
    e.preventDefault();
    if (!fullName.trim() || !jobTitle.trim()) return;
    await onAddEmployee({
      emp_code: empCode.trim() || `EMP-${Date.now()}`,
      full_name: fullName.trim(),
      job_title: jobTitle.trim(),
      department: department.trim(),
      employment_type: empType,
      status: 'Active',
      base_salary_idr: Number(baseSalary) || 0,
      allowance_idr: Number(allowance) || 0,
      bpjs_pph_idr: Number(deduction) || 0,
      join_date: new Date().toISOString().slice(0, 10),
    });
    setFullName('');
    setJobTitle('');
    setShowForm(false);
  }

  async function handlePayroll() {
    if (!periodLabel.trim()) return;
    await onRunPayroll(periodLabel.trim());
    setPayrollDoneMsg(
      `Penggajian "${periodLabel.trim()}" berhasil diproses (${activeEmps.length} pegawai) dan dicatat otomatis ke Buku Besar Accounting!`,
    );
    setTimeout(() => setPayrollDoneMsg(null), 5000);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">HRD & Payroll Engine</h2>
          <p className="text-xs text-slate-400">
            Data SDM, gaji pokok, tunjangan, potongan BPJS/PPh 21, & pencairan gaji terintegrasi ke Accounting.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() =>
              exportRowsToCSV(
                'jarimatika-payroll-employees.csv',
                employees.map((e) => ({ ...e })),
              )
            }
            className="rounded-lg border border-slate-600 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/5"
          >
            ⬇ Export SDM CSV
          </button>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
          >
            + Tambah Pegawai
          </button>
        </div>
      </div>

      {/* Payroll Runner Bar */}
      <div className="glass flex flex-wrap items-center justify-between gap-4 rounded-2xl border-emerald-400/25 p-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-300">
            Siklus Penggajian Bulanan ({activeEmps.length} Pegawai Aktif)
          </p>
          <p className="text-sm text-slate-200">
            Gross: <b>{formatIDR(monthlyGross)}</b> · Potongan BPJS/PPh21:{' '}
            <b>{formatIDR(monthlyDed)}</b> · Take-Home Net:{' '}
            <b className="text-emerald-300">{formatIDR(monthlyNet)}</b>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            value={periodLabel}
            onChange={(e) => setPeriodLabel(e.target.value)}
            placeholder="Periode (mis. Januari 2027)"
            className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-1.5 text-xs text-white"
          />
          <button
            type="button"
            onClick={handlePayroll}
            className="rounded-lg bg-emerald-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
          >
            💸 Proses Payroll → Accounting
          </button>
        </div>
      </div>

      {payrollDoneMsg && (
        <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-semibold text-emerald-200">
          ✅ {payrollDoneMsg}
        </div>
      )}

      {showForm && (
        <form onSubmit={submitEmployee} className="glass grid gap-3 rounded-2xl p-4 sm:grid-cols-3">
          <input
            value={empCode}
            onChange={(e) => setEmpCode(e.target.value)}
            placeholder="NIP / Kode Pegawai"
            className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
          />
          <input
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Nama lengkap"
            className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
          />
          <input
            required
            value={jobTitle}
            onChange={(e) => setJobTitle(e.target.value)}
            placeholder="Jabatan"
            className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
          />
          <input
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            placeholder="Departemen"
            className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
          />
          <select
            value={empType}
            onChange={(e) => setEmpType(e.target.value as HREmployee['employment_type'])}
            className="rounded-lg border border-slate-600 bg-slate-900/80 px-3 py-2 text-xs text-white"
          >
            <option value="Full-Time">Full-Time</option>
            <option value="Part-Time">Part-Time</option>
            <option value="Kontrak">Kontrak</option>
          </select>
          <input
            type="number"
            value={baseSalary}
            onChange={(e) => setBaseSalary(Number(e.target.value))}
            placeholder="Gaji Pokok (IDR)"
            className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
          />
          <input
            type="number"
            value={allowance}
            onChange={(e) => setAllowance(Number(e.target.value))}
            placeholder="Tunjangan (IDR)"
            className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
          />
          <input
            type="number"
            value={deduction}
            onChange={(e) => setDeduction(Number(e.target.value))}
            placeholder="Potongan BPJS & PPh21 (IDR)"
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
              Simpan Pegawai
            </button>
          </div>
        </form>
      )}

      {/* Employee Directory */}
      <div className="glass overflow-x-auto rounded-2xl">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-white/10 text-slate-400">
            <tr>
              <th className="px-4 py-3">NIP & Nama</th>
              <th className="px-4 py-3">Jabatan & Divisi</th>
              <th className="px-4 py-3">Gaji Pokok</th>
              <th className="px-4 py-3">Tunjangan</th>
              <th className="px-4 py-3">BPJS / PPh21</th>
              <th className="px-4 py-3">Take-Home Pay</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {employees.map((e) => {
              const net = e.base_salary_idr + e.allowance_idr - e.bpjs_pph_idr;
              return (
                <tr key={e.id} className="hover:bg-white/5">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-white">{e.full_name}</div>
                    <div className="font-mono text-[11px] text-cyan-300">{e.emp_code} · {e.employment_type}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-slate-200">{e.job_title}</div>
                    <div className="text-[11px] text-slate-400">{e.department}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-200">{formatIDR(e.base_salary_idr)}</td>
                  <td className="px-4 py-3 text-slate-300">{formatIDR(e.allowance_idr)}</td>
                  <td className="px-4 py-3 text-rose-300">−{formatIDR(e.bpjs_pph_idr)}</td>
                  <td className="px-4 py-3 font-bold text-emerald-300">{formatIDR(net)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Payroll History */}
      <div className="glass rounded-2xl p-4">
        <h3 className="text-sm font-bold text-white">Riwayat Pencairan Payroll</h3>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {payrollRuns.map((pr) => (
            <div
              key={pr.id}
              className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-900/50 px-3.5 py-2.5 text-xs"
            >
              <div>
                <p className="font-bold text-white">{pr.period_label}</p>
                <p className="text-[11px] text-slate-400">
                  {pr.total_employees} pegawai · Diproses oleh {pr.processed_by}
                </p>
              </div>
              <div className="text-right">
                <p className="font-bold text-emerald-300">{formatIDR(pr.net_total_idr)}</p>
                <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] text-emerald-200">
                  {pr.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
