import React, { useEffect, useMemo, useState } from 'react';
import {
  BillingCycle,
  BillingOrder,
  calculateOrderEconomics,
  DEFAULT_PAYMENT_CHANNEL_TEMPLATES,
  DEFAULT_PRICING_PLANS,
  fetchPaymentChannels,
  fetchPricingPlans,
  PaymentChannel,
  PricingPlan,
  submitOrderToSupabase,
} from '../lib/pricing';
import { claimPersonalTrial, type Profile } from '../lib/auth';
import type { AccountType, EducationLevelId } from '../lib/rbac';

const LEVEL_CHOICES: Array<{ id: EducationLevelId; label: string }> = [
  { id: 'paud', label: '🧸 PAUD' },
  { id: 'sd', label: '🎒 SD' },
  { id: 'smp', label: '📘 SMP' },
  { id: 'sma', label: '🎓 SMA' },
  { id: 'umum', label: '🌟 Umum' },
];

function getEligibleLevelsForPlan(planCode: string, eduLevel: string): EducationLevelId[] {
  if (planCode === 'personal_sd' || planCode === 'school_sd') return ['paud', 'sd'];
  if (planCode === 'personal_sma') return ['smp', 'sma', 'umum'];
  if (
    planCode === 'personal_family' ||
    planCode === 'school_sma' ||
    planCode === 'school_flat' ||
    planCode === 'school_enterprise' ||
    eduLevel === 'all'
  ) {
    return ['paud', 'sd', 'smp', 'sma', 'umum'];
  }
  if (['paud', 'sd', 'smp', 'sma', 'umum'].includes(eduLevel)) {
    return [eduLevel as EducationLevelId];
  }
  return ['sd'];
}

interface Props {
  open: boolean;
  onClose: () => void;
  profile?: Profile | null;
  userEmail?: string;
  onOrderCreated?: (order: BillingOrder) => void;
  onTrialClaimed?: (licenseKey: string) => void;
}

export const UpgradeCheckoutModal: React.FC<Props> = ({
  open,
  onClose,
  profile,
  userEmail,
  onOrderCreated,
  onTrialClaimed,
}) => {
  const initialAccountType: AccountType =
    profile?.account_type === 'school' ? 'school' : 'personal';

  const [plans, setPlans] = useState<PricingPlan[]>(DEFAULT_PRICING_PLANS);
  const [channels, setChannels] = useState<PaymentChannel[]>(DEFAULT_PAYMENT_CHANNEL_TEMPLATES);
  const [accountTab, setAccountTab] = useState<AccountType>(initialAccountType);
  const [selectedPlanCode, setSelectedPlanCode] = useState<string>('personal_sd');
  const [cycle, setCycle] = useState<BillingCycle>('annual');
  const [seats, setSeats] = useState<number>(100);
  const [channelCode, setChannelCode] = useState<string>('BCA_TRANSFER');
  const [buyerName, setBuyerName] = useState<string>(profile?.display_name || '');
  const [organization, setOrganization] = useState<string>(profile?.organization || '');
  const [paymentRef, setPaymentRef] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [createdOrder, setCreatedOrder] = useState<BillingOrder | null>(null);
  const [claimingTrial, setClaimingTrial] = useState(false);
  const [trialResult, setTrialResult] = useState<{ key: string; expiresAt: string; seats: number } | null>(null);
  const [selectedLevels, setSelectedLevels] = useState<EducationLevelId[]>(['sd']);

  useEffect(() => {
    if (!open) return;
    setCreatedOrder(null);
    setTrialResult(null);
    setErrorMsg('');
    const nextAcct: AccountType = profile?.account_type === 'school' ? 'school' : 'personal';
    setAccountTab(nextAcct);
    setBuyerName(profile?.display_name || '');
    setOrganization(profile?.organization || '');

    void fetchPricingPlans().then((rows) => {
      setPlans(rows);
    });
    void fetchPaymentChannels().then((rows) => {
      setChannels(rows);
      if (rows.length && !rows.some((c) => c.channel_code === channelCode)) {
        setChannelCode(rows[0].channel_code);
      }
    });
  }, [open, profile?.id, profile?.account_type, profile?.display_name, profile?.organization]);

  const filteredPlans = useMemo(
    () => plans.filter((p) => p.account_type === accountTab && p.monthly_idr > 0),
    [plans, accountTab],
  );

  useEffect(() => {
    if (!filteredPlans.length) return;
    const matchEdu = filteredPlans.find((p) => p.education_level === profile?.education_level);
    const chosen =
      filteredPlans.find((p) => p.code === selectedPlanCode) || matchEdu || filteredPlans[0];
    setSelectedPlanCode(chosen.code);
    setSeats(chosen.min_seats);
    setCycle(accountTab === 'school' ? 'school_full' : 'annual');
  }, [accountTab, filteredPlans.length, profile?.education_level]);

  const activePlan = useMemo(
    () => filteredPlans.find((p) => p.code === selectedPlanCode) || filteredPlans[0],
    [filteredPlans, selectedPlanCode],
  );

  const eligibleLevels = useMemo(
    () => (activePlan ? getEligibleLevelsForPlan(activePlan.code, activePlan.education_level) : ['sd' as EducationLevelId]),
    [activePlan],
  );

  useEffect(() => {
    setSelectedLevels(eligibleLevels);
  }, [activePlan?.code, eligibleLevels]);

  const toggleLevel = (lvl: EducationLevelId) => {
    if (!eligibleLevels.includes(lvl)) return;
    setSelectedLevels((prev) => {
      if (prev.includes(lvl)) {
        return prev.length > 1 ? prev.filter((x) => x !== lvl) : prev;
      }
      return [...prev, lvl];
    });
  };

  const activeChannel = useMemo(
    () => channels.find((c) => c.channel_code === channelCode) || channels[0],
    [channels, channelCode],
  );

  const econ = useMemo(() => {
    if (!activePlan) return null;
    return calculateOrderEconomics(activePlan, cycle, seats, activeChannel);
  }, [activePlan, cycle, seats, activeChannel]);

  if (!open || !activePlan || !econ) return null;

  const formatRp = (val: number) => `Rp ${val.toLocaleString('id-ID')}`;

  const copyAccount = async (ch: PaymentChannel) => {
    try {
      await navigator.clipboard?.writeText(ch.account_number.replace(/\s+/g, ''));
      setCopiedId(ch.channel_code);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore clipboard permissions
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const order = await submitOrderToSupabase({
        planCode: activePlan.code,
        billingCycle: cycle,
        seats: econ.seats,
        channelCode: activeChannel.channel_code,
        buyerName: buyerName.trim() || profile?.display_name || userEmail || 'Pelajar Jarimatika',
        organization: organization.trim() || undefined,
        paymentRef: paymentRef.trim(),
        selectedLevels,
      });
      setCreatedOrder(order);
      onOrderCreated?.(order);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal membuat pesanan.';
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-slate-700/80 bg-slate-900 p-6 text-slate-100 shadow-2xl">
        <div className="mb-5 flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/20 px-3 py-1 text-xs font-bold text-indigo-300">
              💎 Paket Berlangganan &amp; Pembayaran Resmi
            </span>
            <h2 className="mt-2 text-xl font-extrabold text-white">
              Pilih Paket Sesuai Jenjang &amp; Selesaikan Pembayaran
            </h2>
            <p className="text-xs text-slate-400">
              Mendukung transfer Bank BCA, SeaBank, GoPay / QRIS Merchant, serta termin BOS/DP 50% untuk sekolah.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-sm font-bold text-slate-300 hover:bg-slate-700"
          >
            ✕ Tutup
          </button>
        </div>

        {trialResult ? (
          <div className="space-y-4 rounded-2xl border border-amber-400/40 bg-amber-950/30 p-5">
            <span className="inline-block rounded-full bg-amber-500/20 px-3 py-1 text-xs font-bold text-amber-300">
              🎁 Lisensi Trial 14 Hari Aktif
            </span>
            <h3 className="text-2xl font-black text-white font-mono">{trialResult.key}</h3>
            <p className="text-xs text-slate-200">
              Seluruh fitur Jarimatika 3D aktif untuk <b>{trialResult.seats} kursi</b> hingga{' '}
              <b>{trialResult.expiresAt}</b>.
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-black text-slate-950 hover:bg-amber-400"
              >
                Mulai Belajar Sekarang
              </button>
            </div>
          </div>
        ) : createdOrder ? (
          <div className="space-y-4 rounded-2xl border border-emerald-500/40 bg-emerald-950/30 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                  Invoice Berhasil Dibuat
                </p>
                <h3 className="text-2xl font-black text-white">{createdOrder.invoice_no}</h3>
              </div>
              <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-bold text-emerald-300">
                Status: {createdOrder.status}
              </span>
            </div>
            <div className="grid gap-3 rounded-xl bg-slate-950/60 p-4 text-sm sm:grid-cols-2">
              <div>
                <p className="text-xs text-slate-400">Paket Dipilih</p>
                <p className="font-bold text-white">
                  {activePlan.name} ({createdOrder.seats} kursi)
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Nominal Pembayaran Sekarang</p>
                <p className="text-lg font-extrabold text-emerald-400">
                  {formatRp(createdOrder.paid_now_idr)}
                </p>
                {createdOrder.receivable_due_idr > 0 && (
                  <p className="text-xs text-amber-300">
                    Sisa termin NET-30: {formatRp(createdOrder.receivable_due_idr)}
                  </p>
                )}
              </div>
              <div>
                <p className="text-xs text-slate-400">Channel Pembayaran</p>
                <p className="font-semibold text-slate-200">{activeChannel.channel_name}</p>
                <p className="font-mono text-xs text-cyan-300">
                  {activeChannel.account_number} ({activeChannel.account_holder})
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Referensi / Catatan Transfer</p>
                <p className="font-semibold text-slate-200">
                  {createdOrder.payment_ref || 'Menunggu konfirmasi'}
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-300">
              Setelah pembayaran diverifikasi, status paket dan kode lisensi Anda akan otomatis aktif di halaman{' '}
              <strong>Profil</strong>.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-400"
              >
                Selesai &amp; Cek Profil
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-12">
            {/* Self-Service 14-Day Trial Banner */}
            {(!profile || (profile.license_tier === 'free' && !profile.trial_claimed_at)) && (
              <div className="lg:col-span-12 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/35 bg-amber-500/10 px-4 py-3 text-xs">
                <div>
                  <span className="font-bold text-amber-200">
                    🎁 Ingin mencoba semua fitur lengkap dulu?
                  </span>
                  <p className="mt-0.5 text-slate-300">
                    Aktifkan <b>Lisensi Trial 14 Hari Gratis</b> (1 kursi Personal atau 30 kursi
                    Sekolah) langsung tanpa transfer.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={claimingTrial}
                  onClick={async () => {
                    setErrorMsg('');
                    setClaimingTrial(true);
                    const res = await claimPersonalTrial();
                    setClaimingTrial(false);
                    if (res.claimed && res.license_key) {
                      setTrialResult({
                        key: res.license_key,
                        expiresAt: res.expires_at || '14 hari',
                        seats: res.seats || 1,
                      });
                      onTrialClaimed?.(res.license_key);
                    } else {
                      setErrorMsg(res.reason || 'Gagal mengaktifkan trial.');
                    }
                  }}
                  className="rounded-xl bg-amber-500 px-4 py-2 font-black text-slate-950 hover:bg-amber-400 disabled:opacity-60"
                >
                  {claimingTrial ? 'Mengaktifkan…' : '🎁 Aktifkan Trial 14 Hari'}
                </button>
              </div>
            )}

            {/* Left: Plan Selection */}
            <div className="space-y-4 lg:col-span-7">
              <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-800 bg-slate-950 p-1.5">
                <button
                  type="button"
                  onClick={() => setAccountTab('personal')}
                  className={`rounded-xl py-2 text-xs font-bold transition ${
                    accountTab === 'personal'
                      ? 'bg-indigo-600 text-white shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  👤 User Personal &amp; Keluarga
                </button>
                <button
                  type="button"
                  onClick={() => setAccountTab('school')}
                  className={`rounded-xl py-2 text-xs font-bold transition ${
                    accountTab === 'school'
                      ? 'bg-amber-500 text-slate-950 shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  🏫 Sekolah / Yayasan (BOS)
                </button>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {filteredPlans.map((plan) => {
                  const selected = plan.code === activePlan.code;
                  return (
                    <button
                      type="button"
                      key={plan.code}
                      onClick={() => {
                        setSelectedPlanCode(plan.code);
                        setSeats(plan.min_seats);
                      }}
                      className={`rounded-2xl border p-3.5 text-left transition ${
                        selected
                          ? 'border-cyan-400 bg-cyan-500/10 ring-1 ring-cyan-400/50'
                          : 'border-slate-800 bg-slate-950/70 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-white">{plan.name}</span>
                        <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-bold uppercase text-cyan-300">
                          {plan.education_level}
                        </span>
                      </div>
                      <p className="mt-1.5 text-base font-extrabold text-emerald-400">
                        {plan.code === 'school_flat'
                          ? `${formatRp(plan.per_seat_annual_idr)} / sekolah / thn`
                          : plan.account_type === 'school'
                            ? `${formatRp(plan.per_seat_annual_idr)} / kursi / thn`
                            : `${formatRp(plan.monthly_idr)} / bln`}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {plan.code === 'school_flat'
                          ? 'Paket Flat 150 Siswa + 10 Guru • PPN 11%'
                          : plan.account_type === 'school'
                            ? `Min. ${plan.min_seats} kursi • PPN 11%`
                            : `Tahunan: ${formatRp(plan.annual_idr)} (Hemat ~25%)`}
                      </p>
                      <ul className="mt-2 space-y-0.5 text-[11px] text-slate-300">
                        {plan.features.slice(0, 2).map((f) => (
                          <li key={f}>✓ {f}</li>
                        ))}
                      </ul>
                    </button>
                  );
                })}
              </div>

              {/* Selected Education Levels (enforced on issued license) */}
              <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-bold text-slate-200">
                    Jenjang Pendidikan yang Dibuka dalam Lisensi
                  </label>
                  <span className="text-[11px] text-cyan-300">
                    Dipilih: {selectedLevels.map((l) => l.toUpperCase()).join(', ')}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  {accountTab === 'school'
                    ? 'Dashboard & SIM Sekolah otomatis dibatasi hanya untuk jenjang yang dipilih pada paket ini.'
                    : 'Aplikasi belajar fokus pada jenjang yang dipilih.'}
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {LEVEL_CHOICES.map((lvl) => {
                    const allowed = eligibleLevels.includes(lvl.id);
                    const checked = selectedLevels.includes(lvl.id);
                    return (
                      <button
                        key={lvl.id}
                        type="button"
                        disabled={!allowed}
                        onClick={() => toggleLevel(lvl.id)}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                          !allowed
                            ? 'cursor-not-allowed border-slate-800 bg-slate-900/40 text-slate-600'
                            : checked
                              ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100'
                              : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-white'
                        }`}
                      >
                        {checked ? '✓ ' : ''}
                        {lvl.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Cycle & Seats */}
              <div className="grid gap-3 rounded-2xl border border-slate-800 bg-slate-950/60 p-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-300">Skema Pembayaran</label>
                  {accountTab === 'personal' ? (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setCycle('monthly')}
                        className={`rounded-xl border px-3 py-2 text-xs font-bold ${
                          cycle === 'monthly'
                            ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                            : 'border-slate-700 text-slate-400'
                        }`}
                      >
                        Bulanan
                      </button>
                      <button
                        type="button"
                        onClick={() => setCycle('annual')}
                        className={`rounded-xl border px-3 py-2 text-xs font-bold ${
                          cycle === 'annual'
                            ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                            : 'border-slate-700 text-slate-400'
                        }`}
                      >
                        Tahunan (Hemat 17%)
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setCycle('school_full')}
                        className={`rounded-xl border px-3 py-2 text-xs font-bold ${
                          cycle === 'school_full'
                            ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                            : 'border-slate-700 text-slate-400'
                        }`}
                      >
                        Lunas 1 Tahun
                      </button>
                      <button
                        type="button"
                        onClick={() => setCycle('school_dp50')}
                        className={`rounded-xl border px-3 py-2 text-xs font-bold ${
                          cycle === 'school_dp50'
                            ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                            : 'border-slate-700 text-slate-400'
                        }`}
                      >
                        DP 50% + NET-30
                      </button>
                    </div>
                  )}
                </div>

                {accountTab === 'school' ? (
                  activePlan.code === 'school_flat' ? (
                    <div>
                      <label className="mb-1.5 block text-xs font-bold text-slate-300">
                        Kuota Paket Flat Sekolah
                      </label>
                      <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 px-3 py-2 text-xs font-bold text-emerald-200">
                        160 Kursi Tetap (150 Siswa + 10 Guru)
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label className="mb-1.5 block text-xs font-bold text-slate-300">
                        Jumlah Kursi ({activePlan.min_seats}–{activePlan.max_seats})
                      </label>
                      <input
                        type="number"
                        min={activePlan.min_seats}
                        max={activePlan.max_seats}
                        step={10}
                        value={seats}
                        onChange={(e) => setSeats(Number(e.target.value) || activePlan.min_seats)}
                        className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm font-bold text-white"
                      />
                    </div>
                  )
                ) : (
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-slate-300">Nama Pembeli / Siswa</label>
                    <input
                      type="text"
                      required
                      value={buyerName}
                      onChange={(e) => setBuyerName(e.target.value)}
                      placeholder="Nama lengkap..."
                      className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                    />
                  </div>
                )}

                {accountTab === 'school' && (
                  <>
                    <div>
                      <label className="mb-1.5 block text-xs font-bold text-slate-300">Nama PIC / Bendahara</label>
                      <input
                        type="text"
                        required
                        value={buyerName}
                        onChange={(e) => setBuyerName(e.target.value)}
                        placeholder="Nama lengkap..."
                        className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-bold text-slate-300">Nama Sekolah / Yayasan</label>
                      <input
                        type="text"
                        required
                        value={organization}
                        onChange={(e) => setOrganization(e.target.value)}
                        placeholder="Contoh: SDN 01 Mojokerto"
                        className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                      />
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Right: Payment Channels & Summary */}
            <div className="flex flex-col justify-between space-y-4 rounded-2xl border border-slate-800 bg-slate-950/90 p-4 lg:col-span-5">
              <div className="space-y-3">
                <h3 className="text-sm font-extrabold text-white">1. Pilih Channel Pembayaran</h3>
                <div className="space-y-2">
                  {channels.map((ch) => {
                    const selected = ch.channel_code === activeChannel?.channel_code;
                    return (
                      <div
                        key={ch.channel_code}
                        onClick={() => setChannelCode(ch.channel_code)}
                        className={`cursor-pointer rounded-xl border p-3 transition ${
                          selected
                            ? 'border-emerald-400 bg-emerald-500/10'
                            : 'border-slate-800 bg-slate-900/70 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-white">{ch.channel_name}</span>
                          <span className="text-[10px] font-semibold text-slate-400">
                            {ch.mdr_percent > 0 ? `MDR ${ch.mdr_percent}%` : 'Bebas Biaya'}
                          </span>
                        </div>
                        <div className="mt-1.5 flex items-center justify-between gap-2">
                          <div>
                            <p className="font-mono text-sm font-extrabold text-cyan-300">{ch.account_number}</p>
                            <p className="text-[11px] text-slate-400">a.n. {ch.account_holder}</p>
                          </div>
                          <button
                            type="button"
                            onClick={(ev) => {
                              ev.stopPropagation();
                              void copyAccount(ch);
                            }}
                            className="rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-slate-200 hover:bg-slate-700"
                          >
                            {copiedId === ch.channel_code ? '✓ Tersalin' : '📋 Salin'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-300">
                    No. Referensi / Catatan Transfer (opsional saat buat tagihan)
                  </label>
                  <input
                    type="text"
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    placeholder="Contoh: TRF-BCA-98213 / GoPay-0812..."
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div className="space-y-2 border-t border-slate-800 pt-3 text-xs">
                <div className="flex justify-between text-slate-400">
                  <span>DPP (Dasar Pengenaan)</span>
                  <span>{formatRp(econ.dpp_idr)}</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>PPN 11%</span>
                  <span>{formatRp(econ.ppn_11_idr)}</span>
                </div>
                <div className="flex justify-between font-semibold text-slate-200">
                  <span>Total Nilai Tagihan</span>
                  <span>{formatRp(econ.total_billed_idr)}</span>
                </div>
                {econ.receivable_due_idr > 0 && (
                  <div className="flex justify-between text-amber-300">
                    <span>Piutang Sisa Termin (50%)</span>
                    <span>{formatRp(econ.receivable_due_idr)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-slate-800 pt-2 text-base font-black text-emerald-400">
                  <span>Bayar Sekarang</span>
                  <span>{formatRp(econ.paid_now_idr)}</span>
                </div>

                {errorMsg && (
                  <p className="rounded-lg bg-rose-500/20 p-2 text-[11px] font-semibold text-rose-200">{errorMsg}</p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="mt-2 w-full rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 py-3 text-sm font-black text-slate-950 shadow-lg hover:brightness-110 disabled:opacity-60"
                >
                  {submitting ? 'Memproses Invoice...' : '💳 Buat Invoice & Konfirmasi Bayar'}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
