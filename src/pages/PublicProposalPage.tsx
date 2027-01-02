import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { formatIDR } from '../lib/rbac';
import type { RABLineItem } from '../lib/enterpriseStore';

interface PublicChannel {
  channel_code: string;
  channel_name: string;
  provider_type: string;
  account_number: string;
  account_holder: string;
  instructions: string;
}

interface PublicProposalPayload {
  id: string;
  public_token: string;
  proposal_no: string;
  proforma_no: string;
  spk_no: string;
  bast_no: string;
  title: string;
  client_name: string;
  client_org: string;
  client_email: string;
  client_phone: string;
  client_npsn: string;
  client_city: string;
  account_type: 'school' | 'personal';
  plan_code: string;
  selected_levels: string[];
  student_seats: number;
  teacher_seats: number;
  duration_years: number;
  payment_scheme: string;
  include_ppn: boolean;
  discount_percent: number;
  rab_items: RABLineItem[];
  dpp_idr: number;
  ppn_11_idr: number;
  total_idr: number;
  notes: string;
  status: string;
  valid_until: string;
  client_signed_by: string;
  client_signed_role: string;
  client_signed_at: string | null;
  client_approval_note: string;
  created_at: string;
  payment_channels: PublicChannel[];
}

export function PublicProposalPage() {
  const { token: paramToken } = useParams<{ token: string }>();
  const [searchParams] = useSearchParams();
  const token = paramToken || searchParams.get('token') || '';
  const [loading, setLoading] = useState(true);
  const [proposal, setProposal] = useState<PublicProposalPayload | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Digital signature form
  const [signerName, setSignerName] = useState('');
  const [signerRole, setSignerRole] = useState('Kepala Sekolah / Pimpinan');
  const [channelCode, setChannelCode] = useState('BCA_TRANSFER');
  const [approvalNote, setApprovalNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [approvedInfo, setApprovedInfo] = useState<{
    invoiceNo: string;
    signedBy: string;
    signedAt: string;
  } | null>(null);

  async function loadProposal() {
    if (!token) {
      setErrorMsg('Tautan proposal tidak memiliki token.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const { data, error } = await supabase.rpc('get_public_proposal', { p_token: token });
      if (error) {
        setErrorMsg(error.message);
      } else if (!data) {
        setErrorMsg('Proposal tidak ditemukan atau sudah tidak berlaku.');
      } else {
        const p = data as PublicProposalPayload;
        setProposal(p);
        setSignerName((prev) => prev || p.client_signed_by || p.client_name || '');
        if (p.payment_channels?.[0]?.channel_code) {
          setChannelCode(p.payment_channels[0].channel_code);
        }
      }
    } catch {
      setErrorMsg('Gagal memuat dokumen proposal online.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadProposal();
  }, [token]);

  async function handleDigitalApprove(e: React.FormEvent) {
    e.preventDefault();
    if (!token || !signerName.trim()) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const { data, error } = await supabase.rpc('approve_public_proposal', {
        p_token: token,
        p_signer_name: signerName.trim(),
        p_signer_role: signerRole.trim() || 'Kepala Sekolah',
        p_channel_code: channelCode,
        p_note: approvalNote.trim(),
      });
      if (error) {
        setErrorMsg(error.message);
      } else if (data?.ok) {
        setApprovedInfo({
          invoiceNo: String(data.invoice_no || ''),
          signedBy: String(data.signed_by || signerName),
          signedAt: String(data.signed_at || new Date().toISOString()),
        });
        await loadProposal();
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-slate-950 text-xs text-slate-300">
        Memuat Surat Penawaran &amp; RAB Resmi Jarimatika 3D…
      </div>
    );
  }

  if (!proposal) {
    return (
      <div className="grid min-h-screen place-items-center bg-slate-950 px-4 text-center">
        <div className="max-w-md rounded-2xl border border-rose-500/30 bg-slate-900 p-7 text-xs text-slate-300">
          <div className="text-3xl">📄</div>
          <h1 className="mt-3 text-lg font-extrabold text-white">Proposal Tidak Ditemukan</h1>
          <p className="mt-2">{errorMsg || 'Periksa kembali tautan proposal dari tim Jarimatika 3D.'}</p>
          <Link
            to="/"
            className="mt-5 inline-block rounded-xl bg-teal-600 px-4 py-2 font-bold text-white"
          >
            ← Kembali ke Website Jarimatika 3D
          </Link>
        </div>
      </div>
    );
  }

  const isSplit =
    proposal.payment_scheme === 'school_dp50' || proposal.payment_scheme === 'bos_2_termin';
  const term1 = isSplit ? Math.round(proposal.total_idr * 0.5) : proposal.total_idr;
  const term2 = isSplit ? proposal.total_idr - term1 : 0;
  const isSigned = Boolean(proposal.client_signed_at || proposal.status === 'Approved' || proposal.status === 'Converted');

  return (
    <div className="min-h-screen bg-slate-950 px-4 py-8">
      {/* Top Non-Print Action Bar */}
      <div className="no-print mx-auto mb-6 flex max-w-4xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-slate-900/90 px-5 py-3.5 text-xs">
        <div className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-[#d54ab6] text-base text-white">
            ✋
          </span>
          <div>
            <p className="font-extrabold text-white">Portal Proposal Online · Jarimatika 3D</p>
            <p className="text-[11px] text-slate-400">
              {proposal.proposal_no} · {proposal.client_org}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-xl bg-cyan-500 px-4 py-2 font-bold text-slate-950 hover:bg-cyan-400"
          >
            🖨️ Cetak / Simpan PDF (A4)
          </button>
          <Link
            to="/"
            className="rounded-xl border border-white/15 px-3.5 py-2 font-semibold text-slate-200 hover:bg-white/5"
          >
            Website Umum
          </Link>
        </div>
      </div>

      {/* Printable Official Proposal & RAB Sheet */}
      <div className="print-sheet mx-auto max-w-4xl rounded-2xl bg-white p-8 text-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b-4 border-double border-slate-900 pb-4">
          <div className="flex items-center gap-3">
            <div className="grid h-12 w-12 place-items-center rounded-xl bg-slate-900 text-2xl text-white">
              ✋
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-teal-700">
                PT JARIMATIKA EDUKASI NUSANTARA · KURIKULUM MERDEKA 3D
              </p>
              <h1 className="text-xl font-black text-slate-900">JARIMATIKA 3D INDONESIA</h1>
              <p className="text-[11px] text-slate-600">
                Surat Penawaran &amp; Rencana Anggaran Biaya (RAB) Resmi Sekolah / Yayasan
              </p>
            </div>
          </div>
          <div className="text-right text-[11px] text-slate-700">
            <p className="font-mono font-bold text-slate-900">{proposal.proposal_no}</p>
            <p>Berlaku s.d.: {proposal.valid_until}</p>
            <p className="font-semibold text-teal-700">Status: {proposal.status}</p>
          </div>
        </div>

        <div className="mt-5 grid gap-4 text-xs sm:grid-cols-2">
          <div>
            <p className="text-[10px] font-bold uppercase text-slate-500">Kepada Yth.</p>
            <p className="mt-0.5 text-sm font-bold text-slate-900">{proposal.client_name}</p>
            <p className="font-semibold text-slate-800">{proposal.client_org}</p>
            {proposal.client_npsn && <p className="text-slate-600">NPSN: {proposal.client_npsn}</p>}
            {proposal.client_city && <p className="text-slate-600">{proposal.client_city}</p>}
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-[10px] font-bold uppercase text-slate-500">Ringkasan Paket</p>
            <p className="mt-0.5 font-bold text-slate-900">{proposal.title}</p>
            <p className="mt-1 text-[11px] text-slate-600">
              Kuota: <b>{proposal.student_seats} Siswa + {proposal.teacher_seats} Guru</b> · Jenjang{' '}
              <b>{proposal.selected_levels.map((l) => l.toUpperCase()).join(', ')}</b> ·{' '}
              <b>{proposal.duration_years} Tahun</b>
            </p>
          </div>
        </div>

        <div className="mt-6 text-xs">
          <h2 className="text-sm font-extrabold uppercase tracking-wide text-slate-900">
            Rincian Anggaran Biaya (RAB) Standar BOS / RKAS
          </h2>
          <table className="mt-2.5 w-full border-collapse text-[11px]">
            <thead>
              <tr className="bg-slate-100 text-slate-800">
                <th className="border border-slate-300 px-2.5 py-2 text-center">No</th>
                <th className="border border-slate-300 px-2.5 py-2 text-left">Komponen &amp; Spesifikasi</th>
                <th className="border border-slate-300 px-2.5 py-2 text-left">Akun BOS</th>
                <th className="border border-slate-300 px-2.5 py-2 text-center">Vol</th>
                <th className="border border-slate-300 px-2.5 py-2 text-right">Harga Satuan</th>
                <th className="border border-slate-300 px-2.5 py-2 text-right">Jumlah</th>
              </tr>
            </thead>
            <tbody>
              {(proposal.rab_items || []).map((item, idx) => (
                <tr key={item.id || idx}>
                  <td className="border border-slate-300 px-2.5 py-2 text-center">{idx + 1}</td>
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
                <td colSpan={5} className="border border-slate-300 px-2.5 py-1.5 text-right font-bold">
                  Dasar Pengenaan Pajak (DPP)
                </td>
                <td className="border border-slate-300 px-2.5 py-1.5 text-right font-bold">
                  {formatIDR(proposal.dpp_idr)}
                </td>
              </tr>
              <tr>
                <td colSpan={5} className="border border-slate-300 px-2.5 py-1.5 text-right">
                  {proposal.include_ppn ? 'PPN 11%' : 'PPN (Dikecualikan SKB/WAPU)'}
                </td>
                <td className="border border-slate-300 px-2.5 py-1.5 text-right font-semibold">
                  {formatIDR(proposal.ppn_11_idr)}
                </td>
              </tr>
              <tr className="bg-slate-200 text-slate-900">
                <td colSpan={5} className="border border-slate-400 px-2.5 py-2 text-right font-extrabold">
                  TOTAL NILAI PENAWARAN / RAB
                </td>
                <td className="border border-slate-400 px-2.5 py-2 text-right text-sm font-black">
                  {formatIDR(proposal.total_idr)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div className="mt-5 grid gap-4 text-[11px] sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 p-3">
            <p className="font-bold text-slate-900">Skema Pembayaran &amp; Referensi Dokumen</p>
            <p className="mt-1 text-slate-700">
              {isSplit
                ? `DP 50% (${formatIDR(term1)}) + Pelunasan 50% (${formatIDR(term2)})`
                : `Pembayaran Lunas (${formatIDR(proposal.total_idr)})`}
            </p>
            <p className="mt-1 text-[10px] text-slate-500">
              Proforma: {proposal.proforma_no} · SPK: {proposal.spk_no} · BAST: {proposal.bast_no}
            </p>
            {proposal.notes && <p className="mt-1 text-slate-600">{proposal.notes}</p>}
          </div>

          <div className="rounded-xl border border-slate-200 p-3">
            <p className="font-bold text-slate-900">Rekening Penerimaan Resmi</p>
            <ul className="mt-1 space-y-0.5 text-slate-700">
              {(proposal.payment_channels || []).map((c) => (
                <li key={c.channel_code}>
                  • <b>{c.channel_name}:</b> {c.account_number} (a.n. {c.account_holder})
                </li>
              ))}
            </ul>
          </div>
        </div>

        {isSigned && (
          <div className="mt-6 rounded-xl border-2 border-emerald-600 bg-emerald-50 p-4 text-xs">
            <p className="font-extrabold text-emerald-900">
              ✅ TELAH DISETUJUI SECARA DIGITAL OLEH PIHAK KLIEN / SEKOLAH
            </p>
            <p className="mt-1 text-emerald-800">
              Ditandatangani oleh: <b>{proposal.client_signed_by || approvedInfo?.signedBy}</b> (
              {proposal.client_signed_role || 'Pimpinan Sekolah'}) ·{' '}
              {new Date(
                proposal.client_signed_at || approvedInfo?.signedAt || Date.now(),
              ).toLocaleString('id-ID')}
            </p>
            {approvedInfo?.invoiceNo && (
              <p className="mt-1 font-mono font-bold text-emerald-900">
                No. Invoice Billing Terbit: {approvedInfo.invoiceNo}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Digital Signature / Approval Panel (Hidden on print) */}
      {!isSigned && (
        <div className="no-print mx-auto mt-6 max-w-4xl rounded-2xl border border-emerald-400/30 bg-slate-900 p-6 text-xs">
          <h2 className="text-base font-extrabold text-white">
            ✍️ Persetujuan Digital &amp; Penerbitan Invoice BOS Otomatis
          </h2>
          <p className="mt-1 text-slate-300">
            Jika rincian proposal dan RAB di atas sudah sesuai, silakan isi pengesahan di bawah ini
            untuk menerbitkan Invoice resmi serta antrean aktivasi lisensi sekolah Anda.
          </p>

          <form onSubmit={handleDigitalApprove} className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-slate-300">Nama Lengkap Penanda Tangan</label>
              <input
                required
                value={signerName}
                onChange={(e) => setSignerName(e.target.value)}
                placeholder="Nama Kepala Sekolah / Bendahara / PIC"
                className="w-full rounded-xl border border-slate-600 bg-slate-950 px-3 py-2.5 text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Jabatan</label>
              <input
                required
                value={signerRole}
                onChange={(e) => setSignerRole(e.target.value)}
                className="w-full rounded-xl border border-slate-600 bg-slate-950 px-3 py-2.5 text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Rencana Channel Pembayaran</label>
              <select
                value={channelCode}
                onChange={(e) => setChannelCode(e.target.value)}
                className="w-full rounded-xl border border-slate-600 bg-slate-950 px-3 py-2.5 text-white"
              >
                {(proposal.payment_channels || []).map((c) => (
                  <option key={c.channel_code} value={c.channel_code}>
                    {c.channel_name} ({c.account_number})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Catatan Tambahan (Opsional)</label>
              <input
                value={approvalNote}
                onChange={(e) => setApprovalNote(e.target.value)}
                placeholder="cth: Mohon lampirkan faktur pajak & jadwal pelatihan minggu depan"
                className="w-full rounded-xl border border-slate-600 bg-slate-950 px-3 py-2.5 text-white"
              />
            </div>

            {errorMsg && (
              <p className="sm:col-span-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-rose-200">
                ⚠️ {errorMsg}
              </p>
            )}

            <div className="sm:col-span-2 flex justify-end pt-1">
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-emerald-500 px-6 py-3 text-xs font-extrabold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
              >
                {submitting
                  ? 'Memproses Pengesahan…'
                  : '✅ Setujui Penawaran & Terbitkan Invoice Resmi →'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
