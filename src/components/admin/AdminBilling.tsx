import React, { useMemo, useState } from 'react';
import { formatIDR } from '../../lib/rbac';
import {
  calculateOrderEconomics,
  type BillingOrder,
  type PaymentChannel,
  type PricingPlan,
} from '../../lib/pricing';

interface Props {
  orders: BillingOrder[];
  channels: PaymentChannel[];
  plans: PricingPlan[];
  isLivePostgres: boolean;
  onApproveOrder: (orderId: string) => Promise<void>;
  onRejectOrder: (orderId: string) => Promise<void>;
  onSaveChannel: (channel: PaymentChannel) => Promise<void>;
  onSavePlan: (plan: PricingPlan) => Promise<void>;
}

export const AdminBilling: React.FC<Props> = ({
  orders,
  channels,
  plans,
  isLivePostgres,
  onApproveOrder,
  onRejectOrder,
  onSaveChannel,
  onSavePlan,
}) => {
  const [subTab, setSubTab] = useState<'orders' | 'channels' | 'plans'>('orders');
  const [busyId, setBusyId] = useState<string | null>(null);

  // Channel edit/create state
  const [editingChannel, setEditingChannel] = useState<PaymentChannel | null>(null);
  const [newChannelOpen, setNewChannelOpen] = useState(false);
  const [chForm, setChForm] = useState<Omit<PaymentChannel, 'id' | 'sort_order'>>({
    channel_code: '',
    channel_name: '',
    provider_type: 'bank_transfer',
    account_number: '',
    account_holder: '',
    contact_hint: '',
    mdr_percent: 0,
    fixed_fee_idr: 0,
    settlement_account: '',
    instructions: '',
    is_active: true,
  });

  // Plan edit state
  const [editingPlan, setEditingPlan] = useState<PricingPlan | null>(null);

  const summary = useMemo(() => {
    const waiting = orders.filter(
      (o) => o.status === 'Waiting Verification' || o.status === 'Pending',
    );
    const totalPaid = orders
      .filter((o) => o.status === 'Paid' || o.status === 'DP Paid')
      .reduce((s, o) => s + o.paid_now_idr, 0);
    const totalReceivable = orders
      .filter((o) => o.status !== 'Rejected')
      .reduce((s, o) => s + (o.status === 'Paid' ? 0 : o.receivable_due_idr), 0);
    const totalMargin = orders
      .filter((o) => o.status !== 'Rejected')
      .reduce((s, o) => s + o.net_margin_idr, 0);
    return {
      waitingCount: waiting.length,
      totalPaid,
      totalReceivable,
      totalMargin,
    };
  }, [orders]);

  async function runAction(id: string, fn: () => Promise<void>) {
    setBusyId(id);
    try {
      await fn();
    } finally {
      setBusyId(null);
    }
  }

  async function handleSubmitNewChannel(e: React.FormEvent) {
    e.preventDefault();
    if (!chForm.channel_code.trim() || !chForm.account_number.trim()) return;
    await onSaveChannel({
      ...chForm,
      id: `ch-${Date.now()}`,
      channel_code: chForm.channel_code.trim().toUpperCase(),
      sort_order: channels.length + 1,
    });
    setNewChannelOpen(false);
    setChForm({
      channel_code: '',
      channel_name: '',
      provider_type: 'bank_transfer',
      account_number: '',
      account_holder: '',
      contact_hint: '',
      mdr_percent: 0,
      fixed_fee_idr: 0,
      settlement_account: '',
      instructions: '',
      is_active: true,
    });
  }

  return (
    <div className="space-y-6">
      {/* Header & Summary */}
      <div className="glass rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-extrabold text-white">
              💳 Harga Berjenjang, Billing, Rekening &amp; Unit Economics
            </h2>
            <p className="mt-1 text-xs text-slate-300">
              Verifikasi pembayaran masuk (BCA, SeaBank, GoPay/QRIS) → otomatis menerbitkan kode lisensi,
              memperbarui paket akun pengguna, dan memposting jurnal Revenue + PPN 11% + COGS Cloud AI + MDR ke Accounting.
            </p>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-[11px] font-bold ${
              isLivePostgres
                ? 'bg-emerald-500/20 text-emerald-200'
                : 'bg-amber-500/20 text-amber-200'
            }`}
          >
            {isLivePostgres
              ? '🔐 Rekening Real Terhubung ke Supabase RLS'
              : '🟡 Preview Lokal (Masuk sebagai Enterprise Admin untuk rekening asli)'}
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-amber-400/25 bg-amber-500/10 p-3.5">
            <p className="text-[11px] text-amber-200">Antrean Verifikasi</p>
            <p className="mt-1 text-2xl font-black text-white">{summary.waitingCount} Order</p>
          </div>
          <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 p-3.5">
            <p className="text-[11px] text-emerald-200">Kas Diterima (Lunas/DP)</p>
            <p className="mt-1 text-xl font-black text-white">{formatIDR(summary.totalPaid)}</p>
          </div>
          <div className="rounded-xl border border-cyan-400/25 bg-cyan-500/10 p-3.5">
            <p className="text-[11px] text-cyan-200">Piutang Termin BOS (NET-30)</p>
            <p className="mt-1 text-xl font-black text-white">{formatIDR(summary.totalReceivable)}</p>
          </div>
          <div className="rounded-xl border border-indigo-400/25 bg-indigo-500/10 p-3.5">
            <p className="text-[11px] text-indigo-200">Proyeksi Margin Bersih (Setelah AI &amp; MDR)</p>
            <p className="mt-1 text-xl font-black text-white">{formatIDR(summary.totalMargin)}</p>
          </div>
        </div>

        {/* Sub-tab Switcher */}
        <div className="mt-5 flex flex-wrap gap-2 border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={() => setSubTab('orders')}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              subTab === 'orders'
                ? 'bg-cyan-500 text-slate-950'
                : 'bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            📥 Verifikasi Order &amp; Termin ({orders.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('channels')}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              subTab === 'channels'
                ? 'bg-cyan-500 text-slate-950'
                : 'bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            🏦 Rekening Penerimaan &amp; MDR ({channels.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('plans')}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              subTab === 'plans'
                ? 'bg-cyan-500 text-slate-950'
                : 'bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            🏷️ Katalog Harga &amp; Margin per Jenjang ({plans.length})
          </button>
        </div>
      </div>

      {/* Sub-tab 1: Billing Orders */}
      {subTab === 'orders' && (
        <div className="glass overflow-x-auto rounded-2xl p-5">
          <h3 className="mb-3 text-sm font-bold text-white">
            Daftar Pesanan Masuk (Personal &amp; Sekolah)
          </h3>
          {orders.length === 0 ? (
            <p className="text-sm text-slate-400">Belum ada pesanan masuk.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-slate-400">
                <tr>
                  <th className="px-3 py-2.5">Invoice &amp; Pembeli</th>
                  <th className="px-3 py-2.5">Paket &amp; Kursi</th>
                  <th className="px-3 py-2.5">DPP + PPN 11%</th>
                  <th className="px-3 py-2.5">Kas Masuk / Piutang</th>
                  <th className="px-3 py-2.5">COGS AI &amp; MDR → Margin</th>
                  <th className="px-3 py-2.5">Status / Lisensi</th>
                  <th className="px-3 py-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {orders.map((ord) => {
                  const canApprove =
                    ord.status === 'Pending' || ord.status === 'Waiting Verification';
                  return (
                    <tr key={ord.id} className="hover:bg-white/5">
                      <td className="px-3 py-3">
                        <div className="font-mono font-bold text-white">{ord.invoice_no}</div>
                        <div className="text-slate-200">{ord.buyer_name}</div>
                        <div className="text-[11px] text-slate-400">
                          {ord.organization || ord.buyer_email}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-bold text-cyan-300">{ord.plan_code}</div>
                        <div className="text-[11px] text-slate-300">
                          {ord.seats} kursi · {ord.billing_cycle}
                        </div>
                        {ord.selected_levels && ord.selected_levels.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {ord.selected_levels.map((lvl) => (
                              <span
                                key={lvl}
                                className="rounded bg-cyan-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-cyan-200"
                              >
                                {lvl}
                              </span>
                            ))}
                          </div>
                        )}
                        <div className="text-[11px] text-slate-400">
                          Via {ord.channel_code} ({ord.payment_ref || 'tanpa ref'})
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-semibold text-white">{formatIDR(ord.dpp_idr)}</div>
                        <div className="text-[11px] text-slate-400">
                          +PPN {formatIDR(ord.ppn_11_idr)}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-bold text-emerald-300">{formatIDR(ord.paid_now_idr)}</div>
                        {ord.receivable_due_idr > 0 && (
                          <div className="text-[11px] text-amber-300">
                            Piutang: {formatIDR(ord.receivable_due_idr)}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <div className="text-[11px] text-rose-300">
                          AI: {formatIDR(ord.cogs_ai_reserve_idr)} · MDR: {formatIDR(ord.gateway_fee_idr)}
                        </div>
                        <div className="font-bold text-cyan-200">
                          Net: {formatIDR(ord.net_margin_idr)}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            ord.status === 'Paid'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : ord.status === 'DP Paid'
                                ? 'bg-amber-500/20 text-amber-300'
                                : ord.status === 'Rejected'
                                  ? 'bg-rose-500/20 text-rose-300'
                                  : 'bg-cyan-500/20 text-cyan-200'
                          }`}
                        >
                          {ord.status}
                        </span>
                        {ord.issued_license_key && (
                          <div className="mt-1 font-mono text-[10px] text-emerald-300">
                            🔑 {ord.issued_license_key}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right">
                        {canApprove ? (
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={busyId === ord.id}
                              onClick={() => runAction(ord.id, () => onApproveOrder(ord.id))}
                              className="rounded-lg bg-emerald-500 px-2.5 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                            >
                              {busyId === ord.id ? '...' : '✅ Verifikasi & Terbitkan'}
                            </button>
                            <button
                              type="button"
                              disabled={busyId === ord.id}
                              onClick={() => runAction(ord.id, () => onRejectOrder(ord.id))}
                              className="rounded-lg border border-rose-500/40 px-2 py-1.5 text-[11px] font-bold text-rose-300 hover:bg-rose-500/15"
                            >
                              Tolak
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-500">Selesai</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Sub-tab 2: Payment Channels */}
      {subTab === 'channels' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">
              Channel Pembayaran &amp; Rekening Penerimaan Aktif
            </h3>
            <button
              type="button"
              onClick={() => setNewChannelOpen((v) => !v)}
              className="rounded-xl bg-cyan-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400"
            >
              {newChannelOpen ? '✕ Tutup Form' : '+ Tambah Rekening / Channel'}
            </button>
          </div>

          {newChannelOpen && (
            <form
              onSubmit={handleSubmitNewChannel}
              className="glass grid gap-3 rounded-2xl p-4 sm:grid-cols-3"
            >
              <input
                required
                placeholder="Kode (cth: MANDIRI_VA)"
                value={chForm.channel_code}
                onChange={(e) => setChForm({ ...chForm, channel_code: e.target.value })}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              />
              <input
                required
                placeholder="Nama Channel (cth: Bank Mandiri)"
                value={chForm.channel_name}
                onChange={(e) => setChForm({ ...chForm, channel_name: e.target.value })}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              />
              <select
                value={chForm.provider_type}
                onChange={(e) =>
                  setChForm({
                    ...chForm,
                    provider_type: e.target.value as PaymentChannel['provider_type'],
                  })
                }
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              >
                <option value="bank_transfer">Transfer Bank</option>
                <option value="ewallet">E-Wallet / GoPay</option>
                <option value="qris">QRIS Merchant</option>
                <option value="gateway">Payment Gateway</option>
              </select>
              <input
                required
                placeholder="No. Rekening / ID Merchant"
                value={chForm.account_number}
                onChange={(e) => setChForm({ ...chForm, account_number: e.target.value })}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              />
              <input
                required
                placeholder="Nama Pemilik Rekening"
                value={chForm.account_holder}
                onChange={(e) => setChForm({ ...chForm, account_holder: e.target.value })}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              />
              <input
                type="number"
                step="0.1"
                placeholder="MDR % (misal 0.7)"
                value={chForm.mdr_percent}
                onChange={(e) => setChForm({ ...chForm, mdr_percent: Number(e.target.value) || 0 })}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              />
              <input
                placeholder="Akun Kas di Akunting (cth: Bank Mandiri Kas)"
                value={chForm.settlement_account}
                onChange={(e) => setChForm({ ...chForm, settlement_account: e.target.value })}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white sm:col-span-2"
              />
              <button
                type="submit"
                className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
              >
                Simpan Channel Baru
              </button>
            </form>
          )}

          <div className="grid gap-4 md:grid-cols-3">
            {channels.map((ch) => {
              const isEditing = editingChannel?.channel_code === ch.channel_code;
              const draft = isEditing && editingChannel ? editingChannel : ch;
              return (
                <div key={ch.channel_code} className="glass rounded-2xl p-4 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-[10px] font-bold text-cyan-300">
                      {ch.channel_code}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      MDR {ch.mdr_percent}% + {formatIDR(ch.fixed_fee_idr)}
                    </span>
                  </div>

                  {isEditing ? (
                    <div className="mt-3 space-y-2">
                      <input
                        value={draft.channel_name}
                        onChange={(e) =>
                          setEditingChannel({ ...draft, channel_name: e.target.value })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white"
                      />
                      <input
                        value={draft.account_number}
                        onChange={(e) =>
                          setEditingChannel({ ...draft, account_number: e.target.value })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-white"
                      />
                      <input
                        value={draft.account_holder}
                        onChange={(e) =>
                          setEditingChannel({ ...draft, account_holder: e.target.value })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white"
                      />
                      <div className="flex gap-2 pt-1">
                        <button
                          type="button"
                          onClick={async () => {
                            await onSaveChannel(draft);
                            setEditingChannel(null);
                          }}
                          className="rounded-lg bg-emerald-500 px-3 py-1.5 font-bold text-slate-950"
                        >
                          Simpan
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingChannel(null)}
                          className="rounded-lg border border-slate-700 px-3 py-1.5 text-slate-300"
                        >
                          Batal
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <h4 className="mt-2 text-sm font-extrabold text-white">{ch.channel_name}</h4>
                      <p className="mt-1 font-mono text-base font-black text-emerald-300">
                        {ch.account_number}
                      </p>
                      <p className="text-slate-300">a.n. {ch.account_holder}</p>
                      {ch.contact_hint && (
                        <p className="text-[11px] text-slate-400">Kontak: {ch.contact_hint}</p>
                      )}
                      <p className="mt-2 text-[11px] text-slate-400">
                        Posting Akunting: <b className="text-slate-200">{ch.settlement_account}</b>
                      </p>
                      <div className="mt-3 flex justify-between">
                        <button
                          type="button"
                          onClick={() => setEditingChannel(ch)}
                          className="rounded-lg bg-white/10 px-3 py-1 text-[11px] font-bold text-white hover:bg-white/20"
                        >
                          ✏️ Ubah Rekening
                        </button>
                        <button
                          type="button"
                          onClick={() => onSaveChannel({ ...ch, is_active: !ch.is_active })}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                            ch.is_active
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-rose-500/20 text-rose-300'
                          }`}
                        >
                          {ch.is_active ? 'Aktif' : 'Nonaktif'}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Sub-tab 3: Pricing Catalog & Unit Economics */}
      {subTab === 'plans' && (
        <div className="glass overflow-x-auto rounded-2xl p-5">
          <h3 className="mb-3 text-sm font-bold text-white">
            Katalog Harga Resmi per Jenjang &amp; Simulasi Unit Economics
          </h3>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-slate-400">
              <tr>
                <th className="px-3 py-2.5">Paket &amp; Jenjang</th>
                <th className="px-3 py-2.5">Harga Bulanan</th>
                <th className="px-3 py-2.5">Tahunan / Kursi</th>
                <th className="px-3 py-2.5">Min. Kursi</th>
                <th className="px-3 py-2.5">Cadangan AI / Bln</th>
                <th className="px-3 py-2.5">Est. Margin Tahunan</th>
                <th className="px-3 py-2.5 text-right">Ubah</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {plans.map((p) => {
                const isEditing = editingPlan?.code === p.code;
                const row = isEditing && editingPlan ? editingPlan : p;
                const econ = calculateOrderEconomics(
                  row,
                  row.account_type === 'school' ? 'school_full' : 'annual',
                  row.min_seats,
                  channels[0],
                );
                return (
                  <tr key={p.code} className="hover:bg-white/5">
                    <td className="px-3 py-3">
                      <div className="font-bold text-white">{p.name}</div>
                      <div className="text-[11px] text-slate-400">
                        {p.account_type === 'school' ? '🏫 Sekolah' : '👤 Personal'} ·{' '}
                        {p.education_level.toUpperCase()} ({p.code})
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      {isEditing ? (
                        <input
                          type="number"
                          value={row.monthly_idr}
                          onChange={(e) =>
                            setEditingPlan({ ...row, monthly_idr: Number(e.target.value) || 0 })
                          }
                          className="w-24 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-white"
                        />
                      ) : (
                        formatIDR(p.monthly_idr)
                      )}
                    </td>
                    <td className="px-3 py-3">
                      {isEditing ? (
                        <input
                          type="number"
                          value={
                            row.account_type === 'school' ? row.per_seat_annual_idr : row.annual_idr
                          }
                          onChange={(e) => {
                            const val = Number(e.target.value) || 0;
                            setEditingPlan(
                              row.account_type === 'school'
                                ? { ...row, per_seat_annual_idr: val }
                                : { ...row, annual_idr: val },
                            );
                          }}
                          className="w-28 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-white"
                        />
                      ) : p.code === 'school_flat' ? (
                        `${formatIDR(p.per_seat_annual_idr)}/sekolah`
                      ) : p.account_type === 'school' ? (
                        `${formatIDR(p.per_seat_annual_idr)}/kursi`
                      ) : (
                        formatIDR(p.annual_idr)
                      )}
                    </td>
                    <td className="px-3 py-3">
                      {p.code === 'school_flat' ? '160 (Flat)' : p.min_seats}
                    </td>
                    <td className="px-3 py-3">
                      {isEditing ? (
                        <input
                          type="number"
                          value={row.cogs_ai_monthly_idr}
                          onChange={(e) =>
                            setEditingPlan({
                              ...row,
                              cogs_ai_monthly_idr: Number(e.target.value) || 0,
                            })
                          }
                          className="w-24 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-white"
                        />
                      ) : p.code === 'school_flat' ? (
                        `${formatIDR(p.cogs_ai_monthly_idr)}/sekolah`
                      ) : (
                        `${formatIDR(p.cogs_ai_monthly_idr)}/kursi`
                      )}
                    </td>
                    <td className="px-3 py-3 font-bold text-emerald-300">
                      {formatIDR(econ.net_margin_idr)}
                    </td>
                    <td className="px-3 py-3 text-right">
                      {isEditing ? (
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              await onSavePlan(row);
                              setEditingPlan(null);
                            }}
                            className="rounded bg-emerald-500 px-2.5 py-1 font-bold text-slate-950"
                          >
                            Simpan
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingPlan(null)}
                            className="rounded border border-slate-700 px-2 py-1 text-slate-300"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setEditingPlan(p)}
                          className="rounded bg-white/10 px-2.5 py-1 font-semibold text-white hover:bg-white/20"
                        >
                          Edit
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
