import { useState } from 'react';
import { formatIDR } from '../../lib/rbac';
import { exportRowsToCSV, type AccountingTransaction } from '../../lib/enterpriseStore';

interface Props {
  transactions: AccountingTransaction[];
  onAdd: (tx: Omit<AccountingTransaction, 'id' | 'created_at'>) => Promise<void>;
  onInvoiceStatus: (id: string, status: AccountingTransaction['invoice_status']) => Promise<void>;
}

export function AdminAccounting({ transactions, onAdd, onInvoiceStatus }: Props) {
  const [showForm, setShowForm] = useState(false);
  const [txDate, setTxDate] = useState(new Date().toISOString().slice(0, 10));
  const [refNo, setRefNo] = useState(`INV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 8999)}`);
  const [txType, setTxType] = useState<AccountingTransaction['tx_type']>('Revenue');
  const [category, setCategory] = useState('Lisensi B2B Sekolah');
  const [description, setDescription] = useState('');
  const [amountIdr, setAmountIdr] = useState(12000000);
  const [applyPPN, setApplyPPN] = useState(true);
  const [accountName, setAccountName] = useState('Bank Mandiri Operasional');

  const totalRev = transactions
    .filter((t) => t.tx_type === 'Revenue')
    .reduce((s, t) => s + t.amount_idr, 0);
  const totalExp = transactions
    .filter((t) => t.tx_type !== 'Revenue')
    .reduce((s, t) => s + t.amount_idr, 0);
  const totalPPN = transactions.reduce((s, t) => s + (t.tax_ppn_idr || 0), 0);
  const netProfit = totalRev - totalExp;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!description.trim()) return;
    const amt = Number(amountIdr) || 0;
    const ppn = applyPPN && txType === 'Revenue' ? Math.round(amt * 0.11) : 0;
    await onAdd({
      tx_date: txDate,
      ref_no: refNo.trim() || 'JRN-001',
      tx_type: txType,
      category: category.trim(),
      description: description.trim(),
      amount_idr: amt,
      tax_ppn_idr: ppn,
      invoice_status: txType === 'Revenue' ? 'Sent' : 'Paid',
      account_name: accountName,
    });
    setDescription('');
    setShowForm(false);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">Accounting, Buku Besar & Invoicing</h2>
          <p className="text-xs text-slate-400">
            Laporan laba rugi, jurnal transaksi, status faktur, & perhitungan PPN 11%.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() =>
              exportRowsToCSV(
                'jarimatika-accounting.csv',
                transactions.map((t) => ({ ...t })),
              )
            }
            className="rounded-lg border border-slate-600 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/5"
          >
            ⬇ Export Buku Besar CSV
          </button>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
          >
            + Catat Jurnal / Invoice
          </button>
        </div>
      </div>

      {/* P&L Summary */}
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="glass rounded-xl border-emerald-400/25 p-3.5">
          <p className="text-[11px] text-slate-400">Total Pendapatan</p>
          <p className="mt-1 text-lg font-extrabold text-emerald-300">{formatIDR(totalRev)}</p>
        </div>
        <div className="glass rounded-xl border-rose-400/25 p-3.5">
          <p className="text-[11px] text-slate-400">Beban & Payroll</p>
          <p className="mt-1 text-lg font-extrabold text-rose-300">{formatIDR(totalExp)}</p>
        </div>
        <div className="glass rounded-xl border-amber-400/25 p-3.5">
          <p className="text-[11px] text-slate-400">PPN Keluaran (11%)</p>
          <p className="mt-1 text-lg font-extrabold text-amber-300">{formatIDR(totalPPN)}</p>
        </div>
        <div className="glass rounded-xl border-cyan-400/30 p-3.5">
          <p className="text-[11px] text-slate-400">Laba Bersih</p>
          <p className="mt-1 text-lg font-extrabold text-cyan-300">{formatIDR(netProfit)}</p>
        </div>
      </div>

      {showForm && (
        <form onSubmit={submit} className="glass grid gap-3 rounded-2xl p-4 sm:grid-cols-3">
          <input
            type="date"
            value={txDate}
            onChange={(e) => setTxDate(e.target.value)}
            className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
          />
          <input
            value={refNo}
            onChange={(e) => setRefNo(e.target.value)}
            placeholder="No. Referensi / Invoice"
            className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
          />
          <select
            value={txType}
            onChange={(e) => setTxType(e.target.value as AccountingTransaction['tx_type'])}
            className="rounded-lg border border-slate-600 bg-slate-900/80 px-3 py-2 text-xs text-white"
          >
            <option value="Revenue">Pendapatan (Revenue)</option>
            <option value="Expense">Beban Operasional (Expense)</option>
            <option value="Payroll">Beban Gaji (Payroll)</option>
            <option value="Tax">Setoran Pajak (Tax)</option>
          </select>
          <input
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="Kategori akun"
            className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
          />
          <input
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Uraian transaksi / nama klien"
            className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white sm:col-span-2"
          />
          <input
            type="number"
            min={0}
            value={amountIdr}
            onChange={(e) => setAmountIdr(Number(e.target.value))}
            placeholder="Nominal (IDR)"
            className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
          />
          <input
            value={accountName}
            onChange={(e) => setAccountName(e.target.value)}
            placeholder="Akun Kas / Bank"
            className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
          />
          <label className="flex items-center gap-2 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={applyPPN}
              onChange={(e) => setApplyPPN(e.target.checked)}
            />
            Hitung PPN 11% otomatis (untuk Revenue)
          </label>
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
              Posting Jurnal
            </button>
          </div>
        </form>
      )}

      <div className="glass overflow-x-auto rounded-2xl">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-white/10 text-slate-400">
            <tr>
              <th className="px-4 py-3">Tanggal & Ref</th>
              <th className="px-4 py-3">Tipe</th>
              <th className="px-4 py-3">Uraian & Akun</th>
              <th className="px-4 py-3">Nominal</th>
              <th className="px-4 py-3">PPN 11%</th>
              <th className="px-4 py-3">Status Invoice</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {transactions.map((tx) => (
              <tr key={tx.id} className="hover:bg-white/5">
                <td className="px-4 py-3">
                  <div className="font-mono text-slate-200">{tx.ref_no}</div>
                  <div className="text-[11px] text-slate-400">{tx.tx_date}</div>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      tx.tx_type === 'Revenue'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {tx.tx_type}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="font-medium text-white">{tx.description}</div>
                  <div className="text-[11px] text-slate-400">
                    {tx.category} · {tx.account_name}
                  </div>
                </td>
                <td
                  className={`px-4 py-3 font-semibold ${
                    tx.tx_type === 'Revenue' ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {tx.tx_type === 'Revenue' ? '+' : '−'}
                  {formatIDR(tx.amount_idr)}
                </td>
                <td className="px-4 py-3 text-amber-200">{formatIDR(tx.tax_ppn_idr)}</td>
                <td className="px-4 py-3">
                  <select
                    value={tx.invoice_status}
                    onChange={(e) =>
                      onInvoiceStatus(
                        tx.id,
                        e.target.value as AccountingTransaction['invoice_status'],
                      )
                    }
                    className="rounded-lg border border-slate-600 bg-slate-900 px-2 py-1 text-[11px] text-white"
                  >
                    <option value="Draft">Draft</option>
                    <option value="Sent">Sent</option>
                    <option value="Paid">Paid</option>
                    <option value="Overdue">Overdue</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
