import { useEffect, useState } from 'react';
import {
  buildParentReportMessage,
  buildSmsUrl,
  buildWhatsAppUrl,
  normalizeIndonesianPhone,
  type ParentMessageTemplateKind,
  type ParentReportPayload,
} from '../../lib/parentMessaging';

export interface ParentCommsTarget {
  studentKey: string;
  payload: ParentReportPayload;
  defaultTemplate?: ParentMessageTemplateKind;
}

interface ParentCommsModalProps {
  open: boolean;
  targets: ParentCommsTarget[];
  onClose: () => void;
  onSentLog: (entry: {
    studentKey: string;
    studentName: string;
    guardianName: string;
    phone: string;
    channel: 'whatsapp' | 'sms' | 'clipboard';
    templateKind: ParentMessageTemplateKind;
  }) => void;
}

export function ParentCommsModal({
  open,
  targets,
  onClose,
  onSentLog,
}: ParentCommsModalProps) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [templateKind, setTemplateKind] = useState<ParentMessageTemplateKind>('auto_rapor');
  const [phoneInput, setPhoneInput] = useState('');
  const [messageText, setMessageText] = useState('');
  const [sentKeys, setSentKeys] = useState<Record<string, string>>({});
  const [copiedNotice, setCopiedNotice] = useState(false);

  const current = targets[activeIdx] ?? targets[0] ?? null;

  useEffect(() => {
    if (!open) return;
    setActiveIdx(0);
    setSentKeys({});
    const first = targets[0];
    if (first) {
      const kind = first.defaultTemplate ?? 'auto_rapor';
      setTemplateKind(kind);
      setPhoneInput(first.payload.guardianPhone || '');
      setMessageText(buildParentReportMessage(first.payload, kind));
    }
  }, [open, targets]);

  useEffect(() => {
    if (!open || !current) return;
    setPhoneInput(current.payload.guardianPhone || '');
    setMessageText(buildParentReportMessage(current.payload, templateKind));
  }, [activeIdx, templateKind, open, current]);

  if (!open || !current) return null;

  const isBatch = targets.length > 1;
  const normalizedPhone = normalizeIndonesianPhone(phoneInput);

  function triggerSend(channel: 'whatsapp' | 'sms' | 'clipboard') {
    if (!current) return;
    const p = phoneInput.trim();
    if (channel === 'whatsapp') {
      const url = buildWhatsAppUrl(p, messageText);
      window.open(url, '_blank', 'noopener,noreferrer');
    } else if (channel === 'sms') {
      const url = buildSmsUrl(p, messageText);
      window.location.href = url;
    } else if (channel === 'clipboard') {
      navigator.clipboard?.writeText(messageText);
      setCopiedNotice(true);
      window.setTimeout(() => setCopiedNotice(false), 1800);
    }

    setSentKeys((prev) => ({
      ...prev,
      [current.studentKey]: channel.toUpperCase(),
    }));

    onSentLog({
      studentKey: current.studentKey,
      studentName: current.payload.studentName,
      guardianName: current.payload.guardianName || 'Orang Tua/Wali',
      phone: p || '-',
      channel,
      templateKind,
    });
  }

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="glass max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-emerald-400/35 p-5 shadow-2xl">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-0.5 text-[11px] font-bold text-emerald-200">
              {isBatch
                ? `📨 Siaran / Kirim Laporan Berurutan (${targets.length} Orang Tua)`
                : '📨 Kirim Laporan ke Orang Tua / Wali'}
            </span>
            <h3 className="mt-1.5 text-base font-extrabold text-white">
              {current.payload.studentName}{' '}
              <span className="text-xs font-normal text-slate-400">
                ({current.payload.classroomCode || current.payload.educationLevel.toUpperCase()})
              </span>
            </h3>
            <p className="text-xs text-slate-300">
              Wali Murid: <b className="text-amber-200">{current.payload.guardianName || 'Belum ditautkan'}</b>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-white/10"
          >
            ✕ Tutup
          </button>
        </div>

        {/* Batch Selector Queue */}
        {isBatch && (
          <div className="mt-3 rounded-2xl border border-white/10 bg-slate-900/60 p-3">
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Antrean Siswa ({Object.keys(sentKeys).length}/{targets.length} telah diproses)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {targets.map((t, idx) => {
                const status = sentKeys[t.studentKey];
                return (
                  <button
                    key={t.studentKey}
                    type="button"
                    onClick={() => setActiveIdx(idx)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                      idx === activeIdx
                        ? 'bg-cyan-500 text-slate-950'
                        : status
                          ? 'border border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                          : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {status ? `✓ ` : `${idx + 1}. `}
                    {t.payload.studentName}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Template Switcher & Phone Input */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-300">
              Jenis Pesan Laporan
            </label>
            <select
              value={templateKind}
              onChange={(e) => setTemplateKind(e.target.value as ParentMessageTemplateKind)}
              className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white"
            >
              <option value="auto_rapor">📄 Laporan Rapor Otomatis (Lengkap)</option>
              <option value="daily_progress">📊 Ringkasan Progres &amp; Akurasi Harian</option>
              <option value="rkh_home_guide">📌 Panduan Latihan Rumah (Dari RKH)</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-300">
              Nomor WhatsApp / HP Orang Tua
            </label>
            <input
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
              placeholder="cth. 081234567890"
              className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 font-mono text-xs text-white"
            />
            <p className="mt-1 text-[10px] text-slate-400">
              {normalizedPhone
                ? `Format internasional siap kirim: +${normalizedPhone}`
                : 'Jika nomor dikosongkan, WhatsApp akan membuka pemilih kontak secara manual.'}
            </p>
          </div>
        </div>

        {/* Editable Message Preview */}
        <div className="mt-3">
          <div className="mb-1 flex items-center justify-between">
            <label className="text-[11px] font-bold text-slate-300">
              Pratinjau &amp; Edit Pesan ke Orang Tua
            </label>
            <button
              type="button"
              onClick={() =>
                setMessageText(buildParentReportMessage(current.payload, templateKind))
              }
              className="text-[11px] font-semibold text-cyan-300 hover:underline"
            >
              ↻ Reset ke Template Otomatis
            </button>
          </div>
          <textarea
            rows={10}
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            className="w-full rounded-2xl border border-white/15 bg-slate-950/90 p-3 text-xs leading-relaxed text-slate-100"
          />
        </div>

        {/* Delivery Buttons */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => triggerSend('whatsapp')}
              className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-emerald-400"
            >
              💬 Kirim via WhatsApp
            </button>
            <button
              type="button"
              onClick={() => triggerSend('sms')}
              className="rounded-xl bg-cyan-500 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-cyan-400"
            >
              📱 Kirim via SMS
            </button>
            <button
              type="button"
              onClick={() => triggerSend('clipboard')}
              className="rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/10"
            >
              {copiedNotice ? '✓ Pesan Disalin!' : '📋 Salin Teks'}
            </button>
          </div>

          {isBatch && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={activeIdx <= 0}
                onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
                className="rounded-lg border border-white/15 px-3 py-1.5 text-xs text-slate-200 disabled:opacity-40"
              >
                ← Sebelumnya
              </button>
              <button
                type="button"
                disabled={activeIdx >= targets.length - 1}
                onClick={() => setActiveIdx((i) => Math.min(targets.length - 1, i + 1))}
                className="rounded-lg bg-brand-500 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40"
              >
                Siswa Berikutnya →
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
