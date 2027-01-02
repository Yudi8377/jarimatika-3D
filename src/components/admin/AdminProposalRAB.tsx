import { useEffect, useMemo, useState } from 'react';
import { formatIDR } from '../../lib/rbac';
import {
  buildProposalAndRAB,
  formatProposalWhatsAppText,
  generateProposalNumber,
} from '../../lib/proposalGenerator';
import type {
  CRMAccount,
  EnterpriseProposal,
  PaymentChannel,
  PricingPlan,
  RABLineItem,
  WebsiteInquiry,
} from '../../lib/enterpriseStore';
import type { HostProposalPrefill } from './AdminLiveHost';

interface Props {
  proposals: EnterpriseProposal[];
  plans: PricingPlan[];
  channels: PaymentChannel[];
  crmAccounts: CRMAccount[];
  inquiries: WebsiteInquiry[];
  prefill: HostProposalPrefill | null;
  onClearPrefill: () => void;
  onSaveProposal: (
    proposal: Omit<EnterpriseProposal, 'id' | 'created_at' | 'updated_at'> & { id?: string },
  ) => Promise<void>;
  onUpdateProposalStatus: (id: string, status: EnterpriseProposal['status']) => Promise<void>;
  onPushToCRM: (proposal: EnterpriseProposal) => Promise<void>;
  onConvertProposalToOrder: (proposalId: string, channelCode?: string) => Promise<void>;
  onCreateApprovalEscalation: (proposal: EnterpriseProposal, reason: string) => Promise<void>;
  onNotify: (msg: string) => void;
}

const ALL_LEVELS: Array<{ id: string; label: string }> = [
  { id: 'paud', label: 'PAUD/TK' },
  { id: 'sd', label: 'SD (Fase A–C)' },
  { id: 'smp', label: 'SMP (Fase D)' },
  { id: 'sma', label: 'SMA (Fase E–F)' },
  { id: 'umum', label: 'Umum / Bimbel' },
];

export function AdminProposalRAB({
  proposals,
  plans,
  channels,
  crmAccounts,
  inquiries,
  prefill,
  onClearPrefill,
  onSaveProposal,
  onUpdateProposalStatus,
  onPushToCRM,
  onConvertProposalToOrder,
  onCreateApprovalEscalation,
  onNotify,
}: Props) {
  const activePlans = useMemo(() => plans.filter((p) => p.is_active), [plans]);
  const schoolPlans = useMemo(
    () => activePlans.filter((p) => p.account_type === 'school'),
    [activePlans],
  );

  const [docView, setDocView] = useState<'full' | 'rab' | 'procurement' | 'saved'>('full');
  const [editingId, setEditingId] = useState<string | undefined>(undefined);

  // Builder Inputs
  const [proposalNo, setProposalNo] = useState(() => generateProposalNumber(proposals.length));
  const [title, setTitle] = useState(
    'Proposal Implementasi Jarimatika 3D & SIM Pembelajaran Matematika Sekolah',
  );
  const [clientName, setClientName] = useState('Ibu/Bapak Kepala Sekolah');
  const [clientOrg, setClientOrg] = useState('SDN / Yayasan Mitra');
  const [clientEmail, setClientEmail] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientNpsn, setClientNpsn] = useState('');
  const [clientCity, setClientCity] = useState('');
  const [planCode, setPlanCode] = useState(
    schoolPlans.find((p) => p.code === 'school_flat')?.code || activePlans[0]?.code || 'school_flat',
  );
  const [selectedLevels, setSelectedLevels] = useState<string[]>(['paud', 'sd']);
  const [studentSeats, setStudentSeats] = useState(150);
  const [teacherSeats, setTeacherSeats] = useState(10);
  const [durationYears, setDurationYears] = useState(1);
  const [paymentScheme, setPaymentScheme] = useState<
    'school_full' | 'school_dp50' | 'bos_2_termin' | 'annual'
  >('school_dp50');
  const [includePpn, setIncludePpn] = useState(true);
  const [discountPercent, setDiscountPercent] = useState(0);
  const [includeOnsite, setIncludeOnsite] = useState(false);
  const [onsitePrice, setOnsitePrice] = useState(2500000);
  const [includeCustomSetup, setIncludeCustomSetup] = useState(false);
  const [customSetupPrice, setCustomSetupPrice] = useState(1500000);
  const [notes, setNotes] = useState(
    'Faktur resmi Dana BOS / RKAS tersedia. Harga berlaku 30 hari sejak tanggal terbit surat.',
  );

  // Custom editable RAB override items
  const [customItems, setCustomItems] = useState<RABLineItem[] | null>(null);
  const [saving, setSaving] = useState(false);

  // Apply prefill when redirected from Live Host / Escalation
  useEffect(() => {
    if (!prefill) return;
    setEditingId(undefined);
    setCustomItems(null);
    setProposalNo(generateProposalNumber(proposals.length));
    setClientName(prefill.clientName || 'Kepala Sekolah / Pimpinan');
    setClientOrg(prefill.clientOrg || 'Instansi Pendidikan');
    setClientEmail(prefill.clientEmail || '');
    setClientPhone(prefill.clientPhone || '');
    if (prefill.planCode && activePlans.some((p) => p.code === prefill.planCode)) {
      setPlanCode(prefill.planCode);
    }
    if (prefill.seats && prefill.seats > 1) {
      const tSeats = Math.max(2, Math.round(prefill.seats * 0.08));
      setTeacherSeats(tSeats);
      setStudentSeats(Math.max(10, prefill.seats - tSeats));
    }
    if (prefill.levels?.length) {
      setSelectedLevels(prefill.levels);
    }
    if (prefill.notes) {
      setNotes(prefill.notes);
    }
    setDocView('full');
    onClearPrefill();
  }, [prefill, activePlans, proposals.length, onClearPrefill]);

  const selectedPlan = useMemo(
    () => activePlans.find((p) => p.code === planCode) ?? activePlans[0],
    [activePlans, planCode],
  );

  const primaryChannel = useMemo(
    () => channels.find((c) => c.is_active) ?? channels[0] ?? null,
    [channels],
  );

  const calc = useMemo(
    () =>
      buildProposalAndRAB({
        proposalNo,
        title,
        clientName,
        clientOrg,
        clientEmail,
        clientPhone,
        clientNpsn,
        clientCity,
        plan: selectedPlan,
        selectedLevels,
        studentSeats,
        teacherSeats,
        durationYears,
        paymentScheme,
        includePpn,
        discountPercent,
        includeTeacherTrainingOnsite: includeOnsite,
        onsiteTrainingPriceIdr: onsitePrice,
        includeCustomBrandingSetup: includeCustomSetup,
        customBrandingPriceIdr: customSetupPrice,
        notes,
        channel: primaryChannel,
      }),
    [
      proposalNo,
      title,
      clientName,
      clientOrg,
      clientEmail,
      clientPhone,
      clientNpsn,
      clientCity,
      selectedPlan,
      selectedLevels,
      studentSeats,
      teacherSeats,
      durationYears,
      paymentScheme,
      includePpn,
      discountPercent,
      includeOnsite,
      onsitePrice,
      includeCustomSetup,
      customSetupPrice,
      notes,
      primaryChannel,
    ],
  );

  const activeRabItems = customItems ?? calc.rabItems;
  const effectiveGross = activeRabItems.reduce((s, r) => s + r.qty * r.unitPrice, 0);
  const clampedDisc = Math.max(0, Math.min(50, Number(discountPercent) || 0));
  const effectiveDiscount = Math.round(effectiveGross * (clampedDisc / 100));
  const effectiveDpp = Math.max(0, effectiveGross - effectiveDiscount);
  const effectivePpn = includePpn ? Math.round(effectiveDpp * 0.11) : 0;
  const effectiveTotal = effectiveDpp + effectivePpn;
  const isSplit = paymentScheme === 'school_dp50' || paymentScheme === 'bos_2_termin';
  const effectiveTerm1 = isSplit ? Math.round(effectiveTotal * 0.5) : effectiveTotal;
  const effectiveTerm2 = isSplit ? effectiveTotal - effectiveTerm1 : 0;
  const effectiveNetMargin = effectiveDpp - calc.estimatedCostIdr;
  const effectiveMarginPct =
    effectiveDpp > 0 ? Math.round((effectiveNetMargin / effectiveDpp) * 100) : 0;

  function buildDraftEntity(): EnterpriseProposal {
    const validUntilDate = new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10);
    return {
      id: editingId || `prop-preview-${Date.now()}`,
      proposal_no: proposalNo.trim() || generateProposalNumber(proposals.length),
      title: title.trim() || `Proposal Jarimatika 3D — ${clientOrg}`,
      client_name: clientName.trim(),
      client_org: clientOrg.trim(),
      client_email: clientEmail.trim(),
      client_phone: clientPhone.trim(),
      client_npsn: clientNpsn.trim(),
      client_city: clientCity.trim(),
      account_type: selectedPlan.account_type,
      plan_code: selectedPlan.code,
      selected_levels: selectedLevels.length ? selectedLevels : ['sd'],
      student_seats: studentSeats,
      teacher_seats: teacherSeats,
      duration_years: durationYears,
      payment_scheme: paymentScheme,
      include_ppn: includePpn,
      discount_percent: clampedDisc,
      rab_items: activeRabItems,
      dpp_idr: effectiveDpp,
      ppn_11_idr: effectivePpn,
      total_idr: effectiveTotal,
      estimated_cost_idr: calc.estimatedCostIdr,
      net_margin_idr: effectiveNetMargin,
      notes: notes.trim(),
      status: 'Draft',
      requires_human_approval: calc.requiresHumanApproval || effectiveMarginPct < 45,
      valid_until: validUntilDate,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
  }

  async function handleSave() {
    if (!clientOrg.trim() || !clientName.trim()) {
      onNotify('Nama PIC dan Instansi wajib diisi sebelum menyimpan proposal.');
      return;
    }
    setSaving(true);
    try {
      const entity = buildDraftEntity();
      await onSaveProposal({
        ...entity,
        id: editingId,
      });
    } finally {
      setSaving(false);
    }
  }

  function handleLoadCRM(id: string) {
    const acc = crmAccounts.find((c) => c.id === id);
    if (!acc) return;
    setEditingId(undefined);
    setCustomItems(null);
    setClientName(acc.contact_name);
    setClientOrg(acc.name);
    setClientEmail(acc.contact_email);
    setClientPhone(acc.phone);
    setSelectedLevels([acc.education_level]);
    const tSeats = Math.max(2, Math.round(acc.seats * 0.08));
    setTeacherSeats(tSeats);
    setStudentSeats(Math.max(10, acc.seats - tSeats));
    if (acc.seats >= 450 || acc.account_type === 'Yayasan') {
      setPlanCode('school_enterprise');
    } else if (acc.seats <= 170) {
      setPlanCode('school_flat');
    } else if (acc.education_level === 'sma' || acc.education_level === 'smp') {
      setPlanCode('school_sma');
    } else {
      setPlanCode('school_sd');
    }
    onNotify(`Data "${acc.name}" dimuat ke Proposal & RAB Generator.`);
  }

  function handleLoadInquiry(id: string) {
    const inq = inquiries.find((i) => i.id === id);
    if (!inq) return;
    setEditingId(undefined);
    setCustomItems(null);
    setClientName(inq.sender_name || 'Bapak/Ibu Pimpinan');
    setClientOrg(inq.organization || 'Calon Mitra Sekolah');
    setClientEmail(inq.sender_email);
    if (inq.message) setNotes(inq.message);
    onNotify(`Data lead "${inq.sender_email}" dimuat ke builder.`);
  }

  function handleLoadSavedProposal(p: EnterpriseProposal) {
    setEditingId(p.id);
    setProposalNo(p.proposal_no);
    setTitle(p.title);
    setClientName(p.client_name);
    setClientOrg(p.client_org);
    setClientEmail(p.client_email);
    setClientPhone(p.client_phone);
    setClientNpsn(p.client_npsn);
    setClientCity(p.client_city);
    setPlanCode(p.plan_code);
    setSelectedLevels(p.selected_levels);
    setStudentSeats(p.student_seats);
    setTeacherSeats(p.teacher_seats);
    setDurationYears(p.duration_years);
    setPaymentScheme((p.payment_scheme as typeof paymentScheme) || 'school_dp50');
    setIncludePpn(p.include_ppn);
    setDiscountPercent(p.discount_percent);
    setNotes(p.notes);
    setCustomItems(p.rab_items?.length ? p.rab_items : null);
    setDocView('full');
  }

  function updateCustomRabRow(idx: number, patch: Partial<RABLineItem>) {
    const base = [...activeRabItems];
    base[idx] = { ...base[idx], ...patch };
    setCustomItems(base);
  }

  function addCustomRabRow() {
    setCustomItems([
      ...activeRabItems,
      {
        id: `rab-custom-${Date.now()}`,
        name: 'Item Layanan Tambahan',
        spec: 'Spesifikasi layanan / pelatihan tambahan',
        qty: 1,
        unit: 'Paket',
        unitPrice: 500000,
        bosAccount: '5.1.02.01 Belanja Jasa Pendidikan',
      },
    ]);
  }

  function removeCustomRabRow(idx: number) {
    const next = activeRabItems.filter((_, i) => i !== idx);
    setCustomItems(next);
  }

  function toggleLevel(lvl: string) {
    setSelectedLevels((prev) =>
      prev.includes(lvl) ? (prev.length > 1 ? prev.filter((x) => x !== lvl) : prev) : [...prev, lvl],
    );
  }

  const todayFormatted = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const activeSavedProposal = useMemo(
    () => proposals.find((p) => p.id === editingId || p.proposal_no === proposalNo) ?? null,
    [proposals, editingId, proposalNo],
  );

  const proformaNo =
    activeSavedProposal?.proforma_no || proposalNo.replace(/^PROP\//, 'INV-PF/');
  const spkNo = activeSavedProposal?.spk_no || proposalNo.replace(/^PROP\//, 'SPK/');
  const bastNo = activeSavedProposal?.bast_no || proposalNo.replace(/^PROP\//, 'BAST/');

  function buildPublicProposalLink(token?: string) {
    if (!token) return '';
    const baseRoot = import.meta.env.BASE_URL.replace(/enterprise\/?$/, '');
    const cleanRoot = baseRoot.endsWith('/') ? baseRoot : `${baseRoot}/`;
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return `${origin}${cleanRoot}proposal/?token=${token}`;
  }

  function handleCopyPublicLink(p?: EnterpriseProposal | null) {
    const token = p?.public_token || activeSavedProposal?.public_token;
    if (!token) {
      onNotify('Simpan proposal ke DB terlebih dahulu untuk menerbitkan link proposal online.');
      return;
    }
    const url = buildPublicProposalLink(token);
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(url);
      onNotify(`Link Proposal Online disalin: ${url}`);
    }
  }

  return (
    <div className="space-y-5">
      {/* Top Action Header (hidden when printing PDF) */}
      <div className="no-print glass flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-400/25 p-5">
        <div>
          <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
            📄 Proposal Penawaran B2B &amp; RAB Generator Standar BOS / RKAS
          </span>
          <h2 className="mt-1.5 text-xl font-extrabold text-white">
            Generator Proposal Resmi &amp; Rincian Anggaran Biaya (RAB)
          </h2>
          <p className="mt-0.5 text-xs text-slate-300">
            Susun surat penawaran lengkap, tabel RAB berkode rekening BOS, kalkulasi otomatis PPN 11%,
            margin bersih internal, &amp; cetak PDF A4 siap tanda tangan.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          <button
            type="button"
            onClick={() => setDocView('full')}
            className={`rounded-xl px-3.5 py-2 font-bold ${
              docView === 'full' ? 'bg-cyan-500 text-slate-950' : 'bg-white/5 text-slate-300'
            }`}
          >
            📄 Surat Proposal + RAB
          </button>
          <button
            type="button"
            onClick={() => setDocView('rab')}
            className={`rounded-xl px-3.5 py-2 font-bold ${
              docView === 'rab' ? 'bg-cyan-500 text-slate-950' : 'bg-white/5 text-slate-300'
            }`}
          >
            📊 Lampiran RAB Saja
          </button>
          <button
            type="button"
            onClick={() => setDocView('procurement')}
            className={`rounded-xl px-3.5 py-2 font-bold ${
              docView === 'procurement' ? 'bg-emerald-400 text-slate-950' : 'bg-white/5 text-slate-300'
            }`}
          >
            📦 Berkas BOS (Proforma·SPK·BAST·SKL)
          </button>
          <button
            type="button"
            onClick={() => setDocView('saved')}
            className={`rounded-xl px-3.5 py-2 font-bold ${
              docView === 'saved' ? 'bg-amber-400 text-slate-950' : 'bg-white/5 text-slate-300'
            }`}
          >
            🗂️ Tersimpan ({proposals.length})
          </button>
        </div>
      </div>

      {/* SAVED PROPOSALS LIST */}
      {docView === 'saved' ? (
        <div className="no-print glass overflow-x-auto rounded-2xl p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">Arsip Proposal Penawaran &amp; RAB</h3>
            <button
              type="button"
              onClick={() => {
                setEditingId(undefined);
                setCustomItems(null);
                setProposalNo(generateProposalNumber(proposals.length));
                setDocView('full');
              }}
              className="rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400"
            >
              + Buat Proposal Baru
            </button>
          </div>

          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-slate-400">
              <tr>
                <th className="px-3 py-2.5">No. Proposal &amp; Tanggal</th>
                <th className="px-3 py-2.5">Instansi / Klien</th>
                <th className="px-3 py-2.5">Paket &amp; Kursi</th>
                <th className="px-3 py-2.5">Total RAB (DPP + PPN)</th>
                <th className="px-3 py-2.5">Margin Bersih</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {proposals.map((p) => (
                <tr key={p.id} className="hover:bg-white/5">
                  <td className="px-3 py-3">
                    <div className="font-mono font-bold text-white">{p.proposal_no}</div>
                    <div className="text-[11px] text-slate-400">Berlaku s.d. {p.valid_until}</div>
                  </td>
                  <td className="px-3 py-3">
                    <div className="font-bold text-slate-100">{p.client_org}</div>
                    <div className="text-[11px] text-slate-400">{p.client_name}</div>
                  </td>
                  <td className="px-3 py-3">
                    <div className="font-semibold text-cyan-300">{p.plan_code}</div>
                    <div className="text-[11px] text-slate-400">
                      {p.student_seats} siswa + {p.teacher_seats} guru ({p.duration_years} thn)
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <div className="font-bold text-white">{formatIDR(p.total_idr)}</div>
                    <div className="text-[10px] text-slate-400">DPP {formatIDR(p.dpp_idr)}</div>
                  </td>
                  <td className="px-3 py-3 font-semibold text-emerald-300">
                    {formatIDR(p.net_margin_idr)}
                  </td>
                  <td className="px-3 py-3">
                    <select
                      value={p.status}
                      onChange={(e) =>
                        void onUpdateProposalStatus(
                          p.id,
                          e.target.value as EnterpriseProposal['status'],
                        )
                      }
                      className="rounded-lg border border-slate-600 bg-slate-900 px-2 py-1 text-[11px] text-white"
                    >
                      <option value="Draft">Draft</option>
                      <option value="Sent">Sent</option>
                      <option value="Negotiation">Negotiation</option>
                      <option value="Approved">Approved</option>
                      <option value="Converted">Converted</option>
                    </select>
                  </td>
                  <td className="px-3 py-3 text-right">
                    <div className="flex flex-wrap justify-end gap-1.5">
                      {p.public_token && (
                        <button
                          type="button"
                          onClick={() => handleCopyPublicLink(p)}
                          className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 font-semibold text-slate-200 hover:bg-white/15"
                        >
                          🔗 Link
                        </button>
                      )}
                      {p.status !== 'Converted' && (
                        <button
                          type="button"
                          onClick={() => void onConvertProposalToOrder(p.id)}
                          className="rounded-lg bg-emerald-500/20 px-2.5 py-1 font-bold text-emerald-200 hover:bg-emerald-500/35"
                        >
                          ⚡ Konversi Order
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleLoadSavedProposal(p)}
                        className="rounded-lg bg-cyan-500/20 px-3 py-1 font-bold text-cyan-200 hover:bg-cyan-500/35"
                      >
                        Buka / PDF →
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[430px_1fr] print:block">
          {/* LEFT BUILDER PANEL (NO-PRINT) */}
          <div className="no-print space-y-4 text-xs">
            {/* Quick Import */}
            <div className="glass space-y-2.5 rounded-2xl p-4">
              <h3 className="font-bold text-white">1. Muat Cepat Data Klien (Opsional)</h3>
              <div className="grid gap-2 sm:grid-cols-2">
                <select
                  defaultValue=""
                  onChange={(e) => e.target.value && handleLoadCRM(e.target.value)}
                  className="rounded-lg border border-slate-600 bg-slate-900 px-2.5 py-2 text-white"
                >
                  <option value="">-- Pilih dari CRM ({crmAccounts.length}) --</option>
                  {crmAccounts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.seats} kursi)
                    </option>
                  ))}
                </select>
                <select
                  defaultValue=""
                  onChange={(e) => e.target.value && handleLoadInquiry(e.target.value)}
                  className="rounded-lg border border-slate-600 bg-slate-900 px-2.5 py-2 text-white"
                >
                  <option value="">-- Pilih Lead Website ({inquiries.length}) --</option>
                  {inquiries.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.sender_name || i.sender_email}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Client & Letter Meta */}
            <div className="glass space-y-2.5 rounded-2xl p-4">
              <h3 className="font-bold text-white">2. Identitas Sekolah / Klien &amp; Surat</h3>
              <div className="grid gap-2 sm:grid-cols-2">
                <div>
                  <label className="mb-0.5 block text-slate-400">Nomor Proposal</label>
                  <input
                    value={proposalNo}
                    onChange={(e) => setProposalNo(e.target.value)}
                    className="w-full rounded-lg border border-slate-600 bg-slate-900 px-2.5 py-1.5 font-mono text-white"
                  />
                </div>
                <div>
                  <label className="mb-0.5 block text-slate-400">NPSN (Opsional)</label>
                  <input
                    value={clientNpsn}
                    onChange={(e) => setClientNpsn(e.target.value)}
                    placeholder="cth. 20534101"
                    className="w-full rounded-lg border border-slate-600 bg-slate-900 px-2.5 py-1.5 text-white"
                  />
                </div>
              </div>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Judul Proposal"
                className="w-full rounded-lg border border-slate-600 bg-slate-900 px-2.5 py-1.5 text-white"
              />
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  value={clientOrg}
                  onChange={(e) => setClientOrg(e.target.value)}
                  placeholder="Nama Sekolah / Yayasan"
                  className="rounded-lg border border-slate-600 bg-slate-900 px-2.5 py-1.5 text-white"
                />
                <input
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Nama PIC / Kepala Sekolah"
                  className="rounded-lg border border-slate-600 bg-slate-900 px-2.5 py-1.5 text-white"
                />
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                <input
                  value={clientCity}
                  onChange={(e) => setClientCity(e.target.value)}
                  placeholder="Kota / Kab."
                  className="rounded-lg border border-slate-600 bg-slate-900 px-2.5 py-1.5 text-white"
                />
                <input
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  placeholder="Email"
                  className="rounded-lg border border-slate-600 bg-slate-900 px-2.5 py-1.5 text-white"
                />
                <input
                  value={clientPhone}
                  onChange={(e) => setClientPhone(e.target.value)}
                  placeholder="No. WhatsApp"
                  className="rounded-lg border border-slate-600 bg-slate-900 px-2.5 py-1.5 text-white"
                />
              </div>
            </div>

            {/* Pricing & RAB Config */}
            <div className="glass space-y-3 rounded-2xl p-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-white">3. Konfigurasi Paket &amp; RAB</h3>
                {customItems && (
                  <button
                    type="button"
                    onClick={() => setCustomItems(null)}
                    className="text-[11px] text-amber-300 hover:underline"
                  >
                    ↺ Sinkronkan Ulang Item Otomatis
                  </button>
                )}
              </div>

              <div>
                <label className="mb-1 block text-slate-400">Paket Katalog Resmi</label>
                <select
                  value={planCode}
                  onChange={(e) => {
                    setCustomItems(null);
                    setPlanCode(e.target.value);
                  }}
                  className="w-full rounded-lg border border-slate-600 bg-slate-900 px-2.5 py-2 text-white"
                >
                  {activePlans.map((p) => (
                    <option key={p.code} value={p.code}>
                      {p.name} (
                      {p.account_type === 'school'
                        ? p.code === 'school_flat'
                          ? `${formatIDR(p.annual_idr)}/thn`
                          : `${formatIDR(p.per_seat_annual_idr)}/kursi/thn`
                        : `${formatIDR(p.annual_idr)}/thn`}
                      )
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-slate-400">Jenjang Kurikulum Merdeka</label>
                <div className="flex flex-wrap gap-1.5">
                  {ALL_LEVELS.map((l) => (
                    <button
                      type="button"
                      key={l.id}
                      onClick={() => {
                        setCustomItems(null);
                        toggleLevel(l.id);
                      }}
                      className={`rounded-lg px-2.5 py-1 font-semibold ${
                        selectedLevels.includes(l.id)
                          ? 'bg-cyan-500 text-slate-950'
                          : 'bg-white/5 text-slate-300'
                      }`}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-0.5 block text-slate-400">Kursi Siswa</label>
                  <input
                    type="number"
                    min={1}
                    value={studentSeats}
                    onChange={(e) => {
                      setCustomItems(null);
                      setStudentSeats(Number(e.target.value));
                    }}
                    className="w-full rounded-lg border border-slate-600 bg-slate-900 px-2.5 py-1.5 text-white"
                  />
                </div>
                <div>
                  <label className="mb-0.5 block text-slate-400">Akun Guru</label>
                  <input
                    type="number"
                    min={1}
                    value={teacherSeats}
                    onChange={(e) => {
                      setCustomItems(null);
                      setTeacherSeats(Number(e.target.value));
                    }}
                    className="w-full rounded-lg border border-slate-600 bg-slate-900 px-2.5 py-1.5 text-white"
                  />
                </div>
                <div>
                  <label className="mb-0.5 block text-slate-400">Durasi (Thn)</label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={durationYears}
                    onChange={(e) => {
                      setCustomItems(null);
                      setDurationYears(Number(e.target.value));
                    }}
                    className="w-full rounded-lg border border-slate-600 bg-slate-900 px-2.5 py-1.5 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-0.5 block text-slate-400">Skema Pembayaran</label>
                  <select
                    value={paymentScheme}
                    onChange={(e) =>
                      setPaymentScheme(e.target.value as typeof paymentScheme)
                    }
                    className="w-full rounded-lg border border-slate-600 bg-slate-900 px-2 py-1.5 text-white"
                  >
                    <option value="school_dp50">DP 50% + Pelunasan NET-30</option>
                    <option value="school_full">Lunas Penuh (100%)</option>
                    <option value="bos_2_termin">Termin BOS 2 Tahap (SPK)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-0.5 block text-slate-400">Diskon Khusus (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={discountPercent}
                    onChange={(e) => setDiscountPercent(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-600 bg-slate-900 px-2.5 py-1.5 text-white"
                  />
                </div>
              </div>

              <div className="space-y-2 border-t border-white/10 pt-2">
                <label className="flex items-center gap-2 text-slate-200">
                  <input
                    type="checkbox"
                    checked={includePpn}
                    onChange={(e) => setIncludePpn(e.target.checked)}
                  />
                  Tambahkan PPN 11% pada Faktur / RAB
                </label>

                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2 text-slate-200">
                    <input
                      type="checkbox"
                      checked={includeOnsite}
                      onChange={(e) => {
                        setCustomItems(null);
                        setIncludeOnsite(e.target.checked);
                      }}
                    />
                    Add-On Workshop Guru Tatap Muka
                  </label>
                  {includeOnsite && (
                    <input
                      type="number"
                      value={onsitePrice}
                      onChange={(e) => {
                        setCustomItems(null);
                        setOnsitePrice(Number(e.target.value));
                      }}
                      className="w-28 rounded border border-slate-600 bg-slate-900 px-2 py-1 text-right text-white"
                    />
                  )}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2 text-slate-200">
                    <input
                      type="checkbox"
                      checked={includeCustomSetup}
                      onChange={(e) => {
                        setCustomItems(null);
                        setIncludeCustomSetup(e.target.checked);
                      }}
                    />
                    Add-On Kustom Kurikulum &amp; Migrasi
                  </label>
                  {includeCustomSetup && (
                    <input
                      type="number"
                      value={customSetupPrice}
                      onChange={(e) => {
                        setCustomItems(null);
                        setCustomSetupPrice(Number(e.target.value));
                      }}
                      className="w-28 rounded border border-slate-600 bg-slate-900 px-2 py-1 text-right text-white"
                    />
                  )}
                </div>
              </div>

              <div>
                <label className="mb-0.5 block text-slate-400">Catatan Proposal / Syarat BOS</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-lg border border-slate-600 bg-slate-900 px-2.5 py-1.5 text-white"
                />
              </div>

              {/* Editable RAB rows mini manager */}
              <div className="space-y-1.5 border-t border-white/10 pt-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-300">
                    Baris Item RAB ({activeRabItems.length})
                  </span>
                  <button
                    type="button"
                    onClick={addCustomRabRow}
                    className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-bold text-cyan-200 hover:bg-white/20"
                  >
                    + Tambah Baris
                  </button>
                </div>
                {activeRabItems.map((row, idx) => (
                  <div
                    key={row.id}
                    className="grid grid-cols-[1fr_54px_92px_24px] items-center gap-1 rounded-lg bg-slate-900/70 p-1.5"
                  >
                    <input
                      value={row.name}
                      onChange={(e) => updateCustomRabRow(idx, { name: e.target.value })}
                      className="truncate rounded bg-transparent px-1 text-[11px] text-white outline-none focus:bg-slate-800"
                    />
                    <input
                      type="number"
                      min={1}
                      value={row.qty}
                      onChange={(e) => updateCustomRabRow(idx, { qty: Number(e.target.value) })}
                      className="rounded bg-slate-800 px-1.5 py-0.5 text-right text-[11px] text-white"
                    />
                    <input
                      type="number"
                      min={0}
                      value={row.unitPrice}
                      onChange={(e) =>
                        updateCustomRabRow(idx, { unitPrice: Number(e.target.value) })
                      }
                      className="rounded bg-slate-800 px-1.5 py-0.5 text-right text-[11px] text-white"
                    />
                    <button
                      type="button"
                      onClick={() => removeCustomRabRow(idx)}
                      className="text-rose-400 hover:text-rose-200"
                      title="Hapus item"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Internal Margin Guardrail Box (Not Printed to Client) */}
            <div className="glass rounded-2xl border border-emerald-400/25 p-4">
              <div className="flex items-center justify-between">
                <span className="font-bold text-emerald-200">
                  🔒 Guardrail Margin Internal (Non-Cetak)
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    effectiveMarginPct >= 45
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-rose-500/25 text-rose-200'
                  }`}
                >
                  Margin {effectiveMarginPct}%
                </span>
              </div>
              <div className="mt-2 space-y-1 text-[11px] text-slate-300">
                <div className="flex justify-between">
                  <span>DPP Bersih (Setelah Diskon):</span>
                  <b className="text-white">{formatIDR(effectiveDpp)}</b>
                </div>
                <div className="flex justify-between">
                  <span>Estimasi COGS AI + MDR + Komisi + Biaya:</span>
                  <span className="text-rose-300">−{formatIDR(calc.estimatedCostIdr)}</span>
                </div>
                <div className="flex justify-between border-t border-white/10 pt-1 text-xs">
                  <span className="font-bold text-emerald-200">Proyeksi Laba Bersih:</span>
                  <b className="text-emerald-300">{formatIDR(effectiveNetMargin)}</b>
                </div>
              </div>

              {(calc.requiresHumanApproval || effectiveMarginPct < 45) && (
                <div className="mt-3 rounded-xl border border-amber-400/40 bg-amber-500/15 p-2.5 text-[11px] text-amber-100">
                  ⚠️ <b>Butuh Persetujuan Manusia:</b>{' '}
                  {calc.approvalReason || `Margin ${effectiveMarginPct}% di bawah guardrail 45%.`}
                  <button
                    type="button"
                    onClick={() =>
                      void onCreateApprovalEscalation(
                        buildDraftEntity(),
                        calc.approvalReason || `Margin ${effectiveMarginPct}% di bawah standar 45%.`,
                      )
                    }
                    className="mt-2 block w-full rounded-lg bg-amber-400 py-1.5 text-center font-bold text-slate-950 hover:bg-amber-300"
                  >
                    🙋 Ajukan Persetujuan Manajemen (HITL)
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT PREVIEW & PRINTABLE A4 DOCUMENT */}
          <div className="space-y-4">
            {/* Action Toolbar (No-Print) */}
            <div className="no-print glass flex flex-wrap items-center justify-between gap-2 rounded-2xl p-3.5 text-xs">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave()}
                  className="rounded-xl bg-emerald-500 px-4 py-2 font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
                >
                  {saving ? 'Menyimpan…' : editingId ? '💾 Update Proposal' : '💾 Simpan ke DB'}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="rounded-xl bg-cyan-500 px-4 py-2 font-bold text-slate-950 hover:bg-cyan-400"
                >
                  🖨️ Cetak / Simpan PDF (A4)
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {activeSavedProposal?.public_token && (
                  <button
                    type="button"
                    onClick={() => handleCopyPublicLink(activeSavedProposal)}
                    className="rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3.5 py-2 font-bold text-cyan-200 hover:bg-cyan-500/25"
                  >
                    🔗 Salin Link Proposal Online
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const txt = formatProposalWhatsAppText(buildDraftEntity());
                    if (typeof navigator !== 'undefined' && navigator.clipboard) {
                      void navigator.clipboard.writeText(txt);
                      onNotify('Teks penawaran WhatsApp/Email berhasil disalin!');
                    }
                  }}
                  className="rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 font-semibold text-white hover:bg-white/10"
                >
                  📋 Salin Draft WA / Email
                </button>
                <button
                  type="button"
                  onClick={() => void onPushToCRM(buildDraftEntity())}
                  className="rounded-xl border border-amber-400/40 bg-amber-500/15 px-3.5 py-2 font-bold text-amber-200 hover:bg-amber-500/25"
                >
                  🤝 Push ke CRM
                </button>
                {activeSavedProposal && activeSavedProposal.status !== 'Converted' && (
                  <button
                    type="button"
                    onClick={() => void onConvertProposalToOrder(activeSavedProposal.id)}
                    className="rounded-xl bg-emerald-400 px-3.5 py-2 font-extrabold text-slate-950 hover:bg-emerald-300"
                  >
                    ⚡ Konversi ke Billing &amp; Lisensi
                  </button>
                )}
              </div>
            </div>

            {activeSavedProposal?.client_signed_at && (
              <div className="no-print rounded-2xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-3 text-xs text-emerald-100">
                ✅ <b>Sudah Ditandatangani Digital oleh Klien:</b>{' '}
                {activeSavedProposal.client_signed_by} ({activeSavedProposal.client_signed_role}) pada{' '}
                {new Date(activeSavedProposal.client_signed_at).toLocaleString('id-ID')}
                {activeSavedProposal.client_approval_note
                  ? ` — Catatan: "${activeSavedProposal.client_approval_note}"`
                  : ''}
              </div>
            )}

            {/* PROCUREMENT BUNDLE (PROFORMA + SPK + BAST + SKL) OR PROPOSAL/RAB SHEET */}
            {docView === 'procurement' ? (
              <div className="space-y-6">
                {/* DOC 1: INVOICE PROFORMA BOS */}
                <div className="print-sheet rounded-2xl bg-white p-8 text-slate-900 shadow-2xl" style={{ pageBreakAfter: 'always' }}>
                  <div className="flex items-center justify-between border-b-4 border-double border-slate-900 pb-4">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-widest text-teal-700">
                        PT JARIMATIKA EDUKASI NUSANTARA
                      </p>
                      <h2 className="text-xl font-black text-slate-900">INVOICE PROFORMA BOS / RKAS</h2>
                      <p className="text-[11px] text-slate-600">Tagihan Resmi Pengadaan Platform Pembelajaran Digital</p>
                    </div>
                    <div className="text-right text-[11px]">
                      <p className="font-mono font-bold text-slate-900">{proformaNo}</p>
                      <p>Ref. Proposal: {proposalNo}</p>
                      <p>Tanggal: {todayFormatted}</p>
                    </div>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-4 text-xs">
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-500">Ditagihkan Kepada</p>
                      <p className="font-bold text-slate-900">{clientOrg}</p>
                      <p>{clientName}</p>
                      {clientNpsn && <p className="text-slate-600">NPSN: {clientNpsn}</p>}
                    </div>
                    <div className="rounded-lg border border-slate-200 p-2.5 text-[11px]">
                      <p className="font-bold">Tagihan Termin Awal / Proforma</p>
                      <p className="mt-1 text-base font-black text-slate-900">{formatIDR(effectiveTerm1)}</p>
                      <p className="text-slate-600">
                        {isSplit ? `Dari total kontrak ${formatIDR(effectiveTotal)} (DP 50%)` : 'Pembayaran penuh 100%'}
                      </p>
                    </div>
                  </div>
                  <table className="mt-4 w-full border-collapse text-[11px]">
                    <thead>
                      <tr className="bg-slate-100">
                        <th className="border border-slate-300 px-2.5 py-2 text-left">Uraian Barang / Jasa</th>
                        <th className="border border-slate-300 px-2.5 py-2 text-center">Qty</th>
                        <th className="border border-slate-300 px-2.5 py-2 text-right">Harga</th>
                        <th className="border border-slate-300 px-2.5 py-2 text-right">Subtotal</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeRabItems.map((it) => (
                        <tr key={it.id}>
                          <td className="border border-slate-300 px-2.5 py-1.5">{it.name}</td>
                          <td className="border border-slate-300 px-2.5 py-1.5 text-center">{it.qty} {it.unit}</td>
                          <td className="border border-slate-300 px-2.5 py-1.5 text-right">{formatIDR(it.unitPrice)}</td>
                          <td className="border border-slate-300 px-2.5 py-1.5 text-right">{formatIDR(it.qty * it.unitPrice)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr>
                        <td colSpan={3} className="border border-slate-300 px-2.5 py-1.5 text-right font-bold">DPP</td>
                        <td className="border border-slate-300 px-2.5 py-1.5 text-right font-bold">{formatIDR(effectiveDpp)}</td>
                      </tr>
                      <tr>
                        <td colSpan={3} className="border border-slate-300 px-2.5 py-1.5 text-right">PPN 11%</td>
                        <td className="border border-slate-300 px-2.5 py-1.5 text-right">{formatIDR(effectivePpn)}</td>
                      </tr>
                      <tr className="bg-slate-200">
                        <td colSpan={3} className="border border-slate-400 px-2.5 py-2 text-right font-black">TOTAL PROFORMA</td>
                        <td className="border border-slate-400 px-2.5 py-2 text-right font-black">{formatIDR(effectiveTotal)}</td>
                      </tr>
                    </tfoot>
                  </table>
                  <div className="mt-4 rounded-xl border border-slate-200 p-3 text-[11px]">
                    <p className="font-bold">Transfer Resmi ke Rekening Perusahaan:</p>
                    {channels.filter((c) => c.is_active).slice(0, 3).map((c) => (
                      <p key={c.channel_code}>• {c.channel_name}: <b>{c.account_number}</b> (a.n. {c.account_holder})</p>
                    ))}
                  </div>
                </div>

                {/* DOC 2: SURAT PERINTAH KERJA (SPK) */}
                <div className="print-sheet rounded-2xl bg-white p-8 text-slate-900 shadow-2xl" style={{ pageBreakAfter: 'always' }}>
                  <div className="border-b-4 border-double border-slate-900 pb-3 text-center">
                    <h2 className="text-lg font-black uppercase">SURAT PERINTAH KERJA (SPK) PENGADAAN PLATFORM DIGITAL</h2>
                    <p className="font-mono text-xs font-bold">Nomor: {spkNo}</p>
                  </div>
                  <div className="mt-4 space-y-2.5 text-xs leading-relaxed">
                    <p>Pada tanggal <b>{todayFormatted}</b>, bertindak sebagai Pejabat Pembuat Komitmen / Kepala Sekolah <b>{clientOrg}</b> ({clientNpsn ? `NPSN ${clientNpsn}` : 'Mitra Sekolah'}) memberi perintah kerja kepada <b>PT Jarimatika Edukasi Nusantara</b> untuk melaksanakan:</p>
                    <ul className="list-disc space-y-1 pl-5">
                      <li>Penyediaan &amp; aktivasi lisensi <b>Jarimatika 3D</b> ({studentSeats} Kursi Siswa + {teacherSeats} Akun Guru) untuk jenjang <b>{selectedLevels.map((l) => l.toUpperCase()).join(', ')}</b> selama <b>{durationYears} Tahun</b>.</li>
                      <li>Setup portal <b>SIM Sekolah (/school/)</b> berkop surat resmi sekolah, master roster kelas, serta akses aplikasi 3D &amp; Multi-Agen AI Kak Nara / Kak Raka.</li>
                      <li>Nilai total pekerjaan sebesar <b>{formatIDR(effectiveTotal)}</b> ({includePpn ? 'termasuk PPN 11%' : 'bebas PPN sesuai aturan'}).</li>
                    </ul>
                  </div>
                  <div className="mt-8 grid grid-cols-2 gap-8 text-center text-xs">
                    <div>
                      <p>PIHAK PERTAMA ({clientOrg})</p>
                      <div className="h-14" />
                      <p className="font-bold underline">{clientName}</p>
                    </div>
                    <div>
                      <p>PIHAK KEDUA (PT Jarimatika Edukasi Nusantara)</p>
                      <div className="h-14" />
                      <p className="font-bold underline">Direktur / Kemitraan Sekolah</p>
                    </div>
                  </div>
                </div>

                {/* DOC 3: BERITA ACARA SERAH TERIMA (BAST) */}
                <div className="print-sheet rounded-2xl bg-white p-8 text-slate-900 shadow-2xl" style={{ pageBreakAfter: 'always' }}>
                  <div className="border-b-4 border-double border-slate-900 pb-3 text-center">
                    <h2 className="text-lg font-black uppercase">BERITA ACARA SERAH TERIMA (BAST) LISENSI &amp; PORTAL SIM SEKOLAH</h2>
                    <p className="font-mono text-xs font-bold">Nomor: {bastNo}</p>
                  </div>
                  <div className="mt-4 space-y-2.5 text-xs leading-relaxed">
                    <p>Dengan ini dinyatakan bahwa <b>PT Jarimatika Edukasi Nusantara</b> telah menyerahkan akses penuh dan diterima dalam kondisi baik &amp; aktif oleh <b>{clientOrg}</b>:</p>
                    <ol className="list-decimal space-y-1 pl-5">
                      <li>Lisensi Aktif Jarimatika 3D ({studentSeats + teacherSeats} Kursi) beserta hak akses Android/PWA APK &amp; Web.</li>
                      <li>Portal Manajemen SIM Sekolah (/school/) terisolasi milik sekolah termasuk pengaturan KKM &amp; cetak rapor PDF A4.</li>
                      <li>Dokumentasi panduan guru serta sesi bimbingan teknis penggunaan awal.</li>
                    </ol>
                  </div>
                  <div className="mt-8 grid grid-cols-2 gap-8 text-center text-xs">
                    <div>
                      <p>Yang Menerima ({clientOrg})</p>
                      <div className="h-14" />
                      <p className="font-bold underline">{clientName}</p>
                    </div>
                    <div>
                      <p>Yang Menyerahkan (PT Jarimatika Edukasi Nusantara)</p>
                      <div className="h-14" />
                      <p className="font-bold underline">Tim Implementasi Sekolah</p>
                    </div>
                  </div>
                </div>

                {/* DOC 4: SURAT KETERANGAN KEASLIAN PRODUK & LISENSI (SKL) */}
                <div className="print-sheet rounded-2xl bg-white p-8 text-slate-900 shadow-2xl">
                  <div className="border-b-4 border-double border-slate-900 pb-3 text-center">
                    <h2 className="text-lg font-black uppercase">SURAT KETERANGAN KEASLIAN PRODUK &amp; LISENSI RESMI (SKL)</h2>
                    <p className="font-mono text-xs font-bold">Ref: {proposalNo}</p>
                  </div>
                  <div className="mt-4 space-y-2.5 text-xs leading-relaxed">
                    <p>PT Jarimatika Edukasi Nusantara menerangkan bahwa perangkat lunak pembelajaran interaktif <b>Jarimatika 3D</b> (Model Tangan 3D WebGL, Multi-Agen AI Pendamping Kak Nara &amp; Kak Raka, serta Portal SIM Sekolah) yang diadakan oleh <b>{clientOrg}</b> merupakan produk perangkat lunak asli karya anak bangsa berlisensi resmi dan terlindungi hak cipta.</p>
                    <p>Dokumen ini sah dipergunakan sebagai lampiran kelengkapan administrasi pengadaan Dana BOS / RKAS / SIPLah / Yayasan.</p>
                  </div>
                  <div className="mt-8 text-right text-xs">
                    <p>Diterbitkan di Indonesia, {todayFormatted}</p>
                    <p className="font-bold">PT Jarimatika Edukasi Nusantara</p>
                    <div className="h-14" />
                    <p className="font-bold underline">Direktur Utama / Penanggung Jawab Lisensi</p>
                  </div>
                </div>
              </div>
            ) : (
            <div className="print-sheet rounded-2xl bg-white p-8 text-slate-900 shadow-2xl">
              {/* Official Letterhead */}
              <div className="flex items-center justify-between border-b-4 border-double border-slate-900 pb-4">
                <div className="flex items-center gap-3">
                  <div className="grid h-12 w-12 place-items-center rounded-xl bg-slate-900 text-2xl text-white">
                    ✋
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-teal-700">
                      PT JARIMATIKA EDUKASI NUSANTARA · KURIKULUM MERDEKA 3D
                    </p>
                    <h2 className="text-xl font-black tracking-tight text-slate-900">
                      JARIMATIKA 3D INDONESIA
                    </h2>
                    <p className="text-[11px] text-slate-600">
                      Platform Hitung Jari 3D, Multi-Agen AI Pendamping &amp; SIM Pembelajaran Sekolah
                    </p>
                  </div>
                </div>
                <div className="text-right text-[11px] text-slate-700">
                  <p className="font-mono font-bold text-slate-900">{proposalNo}</p>
                  <p>Tanggal: {todayFormatted}</p>
                  <p>hello@jarimatika3d.id</p>
                </div>
              </div>

              {docView === 'full' && (
                <>
                  {/* Recipient & Subject */}
                  <div className="mt-5 grid gap-4 text-xs sm:grid-cols-2">
                    <div>
                      <p className="text-[11px] font-bold uppercase text-slate-500">Kepada Yth.</p>
                      <p className="mt-0.5 text-sm font-bold text-slate-900">{clientName}</p>
                      <p className="font-semibold text-slate-800">{clientOrg}</p>
                      {clientNpsn && <p className="text-slate-600">NPSN: {clientNpsn}</p>}
                      {clientCity && <p className="text-slate-600">{clientCity}</p>}
                      {(clientEmail || clientPhone) && (
                        <p className="text-slate-600">
                          {[clientEmail, clientPhone].filter(Boolean).join(' · ')}
                        </p>
                      )}
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <p className="text-[10px] font-bold uppercase text-slate-500">
                        Perihal Penawaran
                      </p>
                      <p className="mt-0.5 font-bold text-slate-900">{title}</p>
                      <p className="mt-1 text-[11px] text-slate-600">
                        Kapasitas: <b>{studentSeats} Siswa + {teacherSeats} Guru</b> · Durasi{' '}
                        <b>{durationYears} Tahun</b>
                      </p>
                    </div>
                  </div>

                  {/* Executive Summary */}
                  <div className="mt-5 space-y-2 text-xs leading-relaxed text-slate-800">
                    <h3 className="text-sm font-extrabold uppercase tracking-wide text-slate-900">
                      1. Ringkasan Eksekutif &amp; Nilai Tambah bagi Sekolah
                    </h3>
                    <p>
                      Dengan hormat, bersama surat ini kami mengajukan penawaran implementasi{' '}
                      <b>Jarimatika 3D</b> — platform pembelajaran matematika Kurikulum Merdeka yang
                      memadukan <b>model tangan 3D anatomis interaktif</b>,{' '}
                      <b>Multi-Agen AI Pendamping (Kak Nara &amp; Kak Raka)</b> dengan suara bahasa
                      Indonesia lembut, serta <b>Sistem Informasi Manajemen Pembelajaran Sekolah (/school/)</b>{' '}
                      yang terisolasi khusus untuk {clientOrg}.
                    </p>
                    <div className="grid gap-2 pt-1 sm:grid-cols-2">
                      <div className="rounded-lg border border-slate-200 p-2.5">
                        <p className="font-bold text-slate-900">🖐️ Studio 3D &amp; Kejujuran Metode</p>
                        <p className="mt-0.5 text-[11px] text-slate-600">
                          Berhitung 1–100, ±, ×6–20 &amp; ÷ memakai metode Jarimatika Kanonik Indonesia,
                          didukung Trigonometri 5 Jari, Aljabar, &amp; Kalkulus sesuai jenjang{' '}
                          {selectedLevels.map((l) => l.toUpperCase()).join(', ')}.
                        </p>
                      </div>
                      <div className="rounded-lg border border-slate-200 p-2.5">
                        <p className="font-bold text-slate-900">🏫 Portal SIM Sekolah &amp; Rapor A4</p>
                        <p className="mt-0.5 text-[11px] text-slate-600">
                          Pengaturan Kop Surat, Logo, NPSN, KKM, Master Data Guru/Siswa/Wali Murid,
                          Kode Undangan Kelas, &amp; Cetak Rapor Resmi A4.
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Implementation Timeline */}
                  <div className="mt-5 text-xs">
                    <h3 className="text-sm font-extrabold uppercase tracking-wide text-slate-900">
                      2. Jadwal Implementasi Cepat (Go-Live &lt; 7 Hari Kerja)
                    </h3>
                    <div className="mt-2 grid gap-2 sm:grid-cols-4 text-[11px]">
                      <div className="rounded border border-slate-200 p-2">
                        <b>Hari 1–2: Aktivasi</b>
                        <p className="text-slate-600">Penerbitan kode lisensi &amp; setup Kop/NPSN.</p>
                      </div>
                      <div className="rounded border border-slate-200 p-2">
                        <b>Hari 3–4: Roster</b>
                        <p className="text-slate-600">Impor data guru, kelas, siswa &amp; wali murid.</p>
                      </div>
                      <div className="rounded border border-slate-200 p-2">
                        <b>Hari 5: Pelatihan</b>
                        <p className="text-slate-600">Sesi bimbingan teknis guru Matematika.</p>
                      </div>
                      <div className="rounded border border-slate-200 p-2">
                        <b>Hari 6+: Monitoring</b>
                        <p className="text-slate-600">Siswa belajar di APK &amp; laporan KKM live.</p>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {/* RAB Table */}
              <div className="mt-6 text-xs">
                <h3 className="text-sm font-extrabold uppercase tracking-wide text-slate-900">
                  {docView === 'full'
                    ? '3. Rincian Anggaran Biaya (RAB) Standar BOS / RKAS'
                    : `Rincian Anggaran Biaya (RAB) — ${clientOrg}`}
                </h3>
                <table className="mt-2.5 w-full border-collapse text-[11px]">
                  <thead>
                    <tr className="bg-slate-100 text-slate-800">
                      <th className="border border-slate-300 px-2.5 py-2 text-center">No</th>
                      <th className="border border-slate-300 px-2.5 py-2 text-left">
                        Komponen Belanja &amp; Spesifikasi
                      </th>
                      <th className="border border-slate-300 px-2.5 py-2 text-left">
                        Referensi Akun BOS / RKAS
                      </th>
                      <th className="border border-slate-300 px-2.5 py-2 text-center">Vol</th>
                      <th className="border border-slate-300 px-2.5 py-2 text-right">
                        Harga Satuan
                      </th>
                      <th className="border border-slate-300 px-2.5 py-2 text-right">Jumlah (Rp)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeRabItems.map((item, i) => (
                      <tr key={item.id}>
                        <td className="border border-slate-300 px-2.5 py-2 text-center">{i + 1}</td>
                        <td className="border border-slate-300 px-2.5 py-2">
                          <div className="font-bold text-slate-900">{item.name}</div>
                          {item.spec && <div className="text-[10px] text-slate-600">{item.spec}</div>}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-2 text-[10px] text-slate-700">
                          {item.bosAccount}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-2 text-center">
                          {item.qty} {item.unit}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-2 text-right">
                          {item.unitPrice === 0 ? 'Gratis' : formatIDR(item.unitPrice)}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-2 text-right font-semibold">
                          {item.unitPrice === 0 ? 'Rp 0' : formatIDR(item.qty * item.unitPrice)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={5} className="border border-slate-300 px-2.5 py-1.5 text-right">
                        Subtotal Bruto
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5 text-right font-semibold">
                        {formatIDR(effectiveGross)}
                      </td>
                    </tr>
                    {effectiveDiscount > 0 && (
                      <tr>
                        <td colSpan={5} className="border border-slate-300 px-2.5 py-1.5 text-right">
                          Potongan / Diskon Komersial ({clampedDisc}%)
                        </td>
                        <td className="border border-slate-300 px-2.5 py-1.5 text-right font-semibold text-emerald-700">
                          −{formatIDR(effectiveDiscount)}
                        </td>
                      </tr>
                    )}
                    <tr>
                      <td colSpan={5} className="border border-slate-300 px-2.5 py-1.5 text-right font-bold">
                        Dasar Pengenaan Pajak (DPP)
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5 text-right font-bold">
                        {formatIDR(effectiveDpp)}
                      </td>
                    </tr>
                    <tr>
                      <td colSpan={5} className="border border-slate-300 px-2.5 py-1.5 text-right">
                        {includePpn
                          ? 'PPN 11%'
                          : 'PPN (Dibebaskan / Ditanggung Pemerintah sesuai SKB/WAPU)'}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5 text-right font-semibold">
                        {formatIDR(effectivePpn)}
                      </td>
                    </tr>
                    <tr className="bg-slate-200 text-slate-900">
                      <td colSpan={5} className="border border-slate-400 px-2.5 py-2 text-right font-extrabold">
                        TOTAL NILAI PENAWARAN / RAB
                      </td>
                      <td className="border border-slate-400 px-2.5 py-2 text-right text-sm font-black">
                        {formatIDR(effectiveTotal)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Payment Schedule & Official Accounts */}
              <div className="mt-5 grid gap-4 text-[11px] sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 p-3">
                  <p className="font-bold text-slate-900">Skema Pembayaran &amp; Catatan</p>
                  <p className="mt-1 text-slate-700">
                    {paymentScheme === 'school_dp50'
                      ? `DP 50% (${formatIDR(effectiveTerm1)}) saat aktivasi lisensi + Pelunasan 50% (${formatIDR(effectiveTerm2)}) NET-30.`
                      : paymentScheme === 'bos_2_termin'
                        ? `Termin BOS 2 Tahap: Tahap 1 (${formatIDR(effectiveTerm1)}) + Tahap 2 (${formatIDR(effectiveTerm2)}) sesuai jadwal cair BOS.`
                        : `Pembayaran Lunas 100% (${formatIDR(effectiveTotal)}) saat penerbitan faktur resmi.`}
                  </p>
                  {notes && <p className="mt-1.5 text-slate-600">{notes}</p>}
                </div>

                <div className="rounded-xl border border-slate-200 p-3">
                  <p className="font-bold text-slate-900">Rekening Penerimaan Resmi</p>
                  <ul className="mt-1 space-y-0.5 text-slate-700">
                    {channels
                      .filter((c) => c.is_active)
                      .slice(0, 3)
                      .map((c) => (
                        <li key={c.channel_code}>
                          • <b>{c.channel_name}:</b> {c.account_number} (a.n. {c.account_holder})
                        </li>
                      ))}
                  </ul>
                </div>
              </div>

              {/* Signature Block */}
              <div className="mt-8 grid grid-cols-2 gap-8 text-center text-xs">
                <div>
                  <p className="text-slate-600">Hormat kami,</p>
                  <p className="font-bold text-slate-900">Jarimatika 3D Indonesia</p>
                  <div className="h-14" />
                  <p className="font-bold underline">Tim Manajemen &amp; Kemitraan Sekolah</p>
                </div>
                <div>
                  <p className="text-slate-600">Disetujui oleh,</p>
                  <p className="font-bold text-slate-900">{clientOrg}</p>
                  <div className="h-14" />
                  <p className="font-bold underline">{clientName}</p>
                </div>
              </div>
            </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
