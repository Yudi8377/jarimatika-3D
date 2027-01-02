export type ParentMessageTemplateKind = 'auto_rapor' | 'daily_progress' | 'rkh_home_guide';

export interface ParentDeliveryLog {
  id: string;
  studentKey: string;
  studentName: string;
  guardianName: string;
  phone: string;
  channel: 'whatsapp' | 'sms' | 'clipboard';
  templateKind: ParentMessageTemplateKind;
  sentAt: string;
}

export interface ParentReportPayload {
  schoolName: string;
  academicYear: string;
  semester: string;
  kkmThreshold: number;
  principalName?: string;
  teacherName?: string;
  studentName: string;
  nisn?: string;
  classroomCode?: string;
  educationLevel: string;
  guardianName?: string;
  guardianPhone?: string;
  totalAttempts: number;
  correctAttempts: number;
  accuracyPct: number;
  rubricCode?: string;
  rubricLabel?: string;
  narrativeText?: string;
  activeCurriculumTitle?: string;
  homeGuideTip?: string;
}

export function normalizeIndonesianPhone(rawPhone: string): string {
  const digits = (rawPhone || '').replace(/[^\d+]/g, '');
  if (!digits) return '';
  if (digits.startsWith('+62')) return digits.slice(1);
  if (digits.startsWith('62')) return digits;
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits.replace(/^\+/, '');
}

export function formatSmsPhone(rawPhone: string): string {
  const wa = normalizeIndonesianPhone(rawPhone);
  return wa ? `+${wa}` : '';
}

export function buildWhatsAppUrl(rawPhone: string, message: string): string {
  const normalized = normalizeIndonesianPhone(rawPhone);
  const encoded = encodeURIComponent(message);
  if (!normalized) {
    return `https://wa.me/?text=${encoded}`;
  }
  return `https://wa.me/${normalized}?text=${encoded}`;
}

export function buildSmsUrl(rawPhone: string, message: string): string {
  const phone = formatSmsPhone(rawPhone);
  const encoded = encodeURIComponent(message);
  // Standard cross-platform iOS/Android SMS URI
  return `sms:${phone}?body=${encoded}`;
}

export function buildParentReportMessage(
  payload: ParentReportPayload,
  kind: ParentMessageTemplateKind = 'auto_rapor',
): string {
  const guardian =
    payload.guardianName && payload.guardianName !== '—'
      ? `Bapak/Ibu ${payload.guardianName}`
      : 'Bapak/Ibu Orang Tua/Wali Murid';
  const statusTuntas =
    payload.totalAttempts === 0
      ? 'Belum Ada Latihan Tercatat'
      : payload.accuracyPct >= payload.kkmThreshold
        ? `TUNTAS (Memenuhi KKM ${payload.kkmThreshold}%)`
        : `PERLU PENDAMPINGAN (Di bawah KKM ${payload.kkmThreshold}%)`;
  const unitInfo = payload.activeCurriculumTitle
    ? `\n• Materi Fokus: ${payload.activeCurriculumTitle}`
    : '';
  const rubricLine = payload.rubricLabel
    ? `\n• Predikat / Capaian: ${payload.rubricCode ? `${payload.rubricCode} — ` : ''}${payload.rubricLabel}`
    : '';

  if (kind === 'daily_progress') {
    return (
      `Assalamu'alaikum / Salam hangat ${guardian},\n\n` +
      `Berikut ringkasan progres belajar *Jarimatika 3D* ananda *${payload.studentName}*` +
      `${payload.classroomCode && payload.classroomCode !== '—' ? ` (Kelas ${payload.classroomCode})` : ''} ` +
      `di *${payload.schoolName}*:\n` +
      `• Total Latihan: ${payload.correctAttempts}/${payload.totalAttempts} soal benar\n` +
      `• Akurasi: *${payload.accuracyPct}%* (${statusTuntas})${unitInfo}${rubricLine}\n\n` +
      `${payload.homeGuideTip ? `💡 Saran Pendampingan di Rumah: ${payload.homeGuideTip}\n\n` : ''}` +
      `Terima kasih atas kerja sama Bapak/Ibu.\n` +
      `— ${payload.teacherName || 'Guru Pengampu'} · ${payload.schoolName}`
    );
  }

  if (kind === 'rkh_home_guide') {
    return (
      `Salam hangat ${guardian},\n\n` +
      `Menginformasikan *Kegiatan Belajar Harian (RKH) Jarimatika 3D* untuk ananda *${payload.studentName}* ` +
      `(${payload.educationLevel.toUpperCase()} · ${payload.schoolName}):\n` +
      `${unitInfo ? `• Fokus Unit: ${payload.activeCurriculumTitle}\n` : ''}` +
      `• Target Ketuntasan: ${payload.kkmThreshold}%\n` +
      `• Capaian Saat Ini: ${payload.accuracyPct}% (${payload.correctAttempts}/${payload.totalAttempts} soal)\n\n` +
      `📌 *Panduan Latihan Singkat di Rumah (5–10 Menit)*:\n` +
      `${payload.homeGuideTip || 'Ajak ananda membuka Aplikasi APK Jarimatika 3D bersama Kak Nara & Kak Raka, ulangi pose jari tangan kanan-kiri 3–5 soal dengan santai.'}\n\n` +
      `Salam belajar menyenangkan,\n` +
      `${payload.teacherName || 'Guru Kelas'} · ${payload.schoolName}`
    );
  }

  // Default: 'auto_rapor'
  return (
    `LAPORAN RAPOR PERKEMBANGAN JARIMATIKA 3D\n` +
    `*${payload.schoolName}*\n` +
    `TA ${payload.academicYear} · Semester ${payload.semester}\n` +
    `────────────────────────\n` +
    `Yth. ${guardian},\n\n` +
    `Berikut laporan hasil capaian belajar ananda:\n` +
    `• Nama Siswa: *${payload.studentName}*\n` +
    `${payload.nisn && payload.nisn !== '—' ? `• NISN/NIS: ${payload.nisn}\n` : ''}` +
    `• Kelas / Jenjang: ${payload.classroomCode || '—'} (${payload.educationLevel.toUpperCase()})${unitInfo}\n` +
    `• Latihan Selesai: ${payload.correctAttempts} benar dari ${payload.totalAttempts} soal\n` +
    `• Nilai Akurasi: *${payload.accuracyPct}%*\n` +
    `• Status Ketuntasan: ${statusTuntas}${rubricLine}\n\n` +
    `📝 *Catatan Perkembangan (Auto-Rapor)*:\n` +
    `${payload.narrativeText || 'Ananda menunjukkan semangat belajar yang baik dengan media tangan 3D. Teruskan latihan rutin 5–10 menit di rumah.'}\n\n` +
    `Terima kasih atas dukungan Bapak/Ibu dalam mendampingi ananda.\n` +
    `Hormat kami,\n` +
    `${payload.teacherName || 'Guru Pengampu'}` +
    `${payload.principalName ? ` (Mengetahui: ${payload.principalName})` : ''}`
  );
}

const LOG_KEY_PREFIX = 'jrm_parent_delivery_logs_';

export function loadParentDeliveryLogs(licenseKey: string): ParentDeliveryLog[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(`${LOG_KEY_PREFIX}${licenseKey}`);
    return raw ? (JSON.parse(raw) as ParentDeliveryLog[]) : [];
  } catch {
    return [];
  }
}

export function appendParentDeliveryLog(
  licenseKey: string,
  log: Omit<ParentDeliveryLog, 'id' | 'sentAt'>,
): ParentDeliveryLog[] {
  const next: ParentDeliveryLog = {
    ...log,
    id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    sentAt: new Date().toISOString(),
  };
  const existing = loadParentDeliveryLogs(licenseKey);
  const updated = [next, ...existing].slice(0, 120);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(`${LOG_KEY_PREFIX}${licenseKey}`, JSON.stringify(updated));
    } catch {
      // ignore storage quota
    }
  }
  return updated;
}
